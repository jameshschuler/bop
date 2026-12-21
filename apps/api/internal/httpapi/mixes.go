package httpapi

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jameshschuler/bop/apps/api/internal/applemusic"
	"github.com/jameshschuler/bop/apps/api/internal/auth"
	"github.com/jameshschuler/bop/apps/api/internal/db"
	"github.com/jameshschuler/bop/apps/api/internal/httpjson"
	"github.com/jameshschuler/bop/apps/api/internal/mix"
)

type Songs interface {
	Search(ctx context.Context, query string) ([]applemusic.Song, error)
	Song(ctx context.Context, id string) (applemusic.Song, error)
}

type createdMix struct {
	ID uuid.UUID `json:"id"`
}

func (s *Server) startMix(w http.ResponseWriter, r *http.Request) error {
	clubID, err := uuid.Parse(chi.URLParam(r, "clubID"))
	if err != nil {
		return notFound("club not found")
	}
	var body struct {
		Theme        string    `json:"theme"`
		PicksCloseAt time.Time `json:"picksCloseAt"`
		VotesCloseAt time.Time `json:"votesCloseAt"`
	}
	if err := decodeJSON(w, r, &body); err != nil {
		return err
	}
	user := auth.FromContext(r.Context())
	start, err := s.store.GetMixStart(r.Context(), db.GetMixStartParams{ClubID: clubID, UserID: user.ID})
	if errors.Is(err, pgx.ErrNoRows) {
		return notFound("club not found")
	}
	if err != nil {
		return fmt.Errorf("get mix start: %w", err)
	}
	switch err := mix.CanStart(start.OwnerID == user.ID, start.HasOpenMix); {
	case errors.Is(err, mix.ErrNotOwner):
		return forbidden(err.Error())
	case err != nil:
		return conflict(err.Error())
	}
	settings, err := mix.NewSettings(mix.Settings(body), time.Now())
	if err != nil {
		return badRequest(err.Error())
	}
	id, err := s.store.CreateMix(r.Context(), db.CreateMixParams{
		ClubID:       clubID,
		Theme:        settings.Theme,
		PicksCloseAt: settings.PicksCloseAt,
		VotesCloseAt: settings.VotesCloseAt,
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return conflict(mix.ErrMixOpen.Error())
	}
	if err != nil {
		return fmt.Errorf("create mix: %w", err)
	}
	httpjson.Write(w, http.StatusCreated, createdMix{ID: id})
	return nil
}

func (s *Server) getMix(w http.ResponseWriter, r *http.Request) error {
	found, err := s.mixForPlayer(r)
	if err != nil {
		return err
	}
	if found.Status == db.BopMixStatusScoring {
		if err := s.scoreClub(r.Context(), found.ClubID); err != nil {
			return err
		}
		if found, err = s.mixForPlayer(r); err != nil {
			return err
		}
	}
	httpjson.Write(w, http.StatusOK, found)
	return nil
}

func (s *Server) searchSongs(w http.ResponseWriter, r *http.Request) error {
	songs, err := s.songs.Search(r.Context(), r.URL.Query().Get("q"))
	if err != nil {
		return fmt.Errorf("search songs: %w", err)
	}
	httpjson.Write(w, http.StatusOK, songs)
	return nil
}

func (s *Server) addPick(w http.ResponseWriter, r *http.Request) error {
	var body struct {
		AppleMusicID string `json:"appleMusicId"`
	}
	if err := decodeJSON(w, r, &body); err != nil {
		return err
	}
	found, err := s.mixForPlayer(r)
	if err != nil {
		return err
	}
	if err := mix.CanChangePicks(found.Status); err != nil {
		return conflict(err.Error())
	}
	song, err := s.songs.Song(r.Context(), body.AppleMusicID)
	if errors.Is(err, applemusic.ErrNotFound) {
		return badRequest(err.Error())
	}
	if err != nil {
		return fmt.Errorf("get song: %w", err)
	}
	pick, err := s.store.AddPick(r.Context(), db.AddPickParams{
		MixID:          found.ID,
		UserID:         auth.FromContext(r.Context()).ID,
		AppleMusicID:   song.ID,
		ISRC:           song.ISRC,
		Title:          song.Title,
		Artist:         song.Artist,
		ArtworkURL:     song.ArtworkURL,
		PreviewURL:     song.PreviewURL,
		PicksPerPlayer: found.PicksPerPlayer,
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return conflict("you've picked all your songs, so remove one first")
	}
	if isUniqueViolation(err, db.PickSongKey) || isUniqueViolation(err, db.PickISRCKey) {
		return conflict("that song is already picked")
	}
	if err != nil {
		return fmt.Errorf("add pick: %w", err)
	}
	httpjson.Write(w, http.StatusCreated, pick)
	return nil
}

func (s *Server) removePick(w http.ResponseWriter, r *http.Request) error {
	pickID, err := uuid.Parse(chi.URLParam(r, "pickID"))
	if err != nil {
		return notFound("pick not found")
	}
	found, err := s.mixForPlayer(r)
	if err != nil {
		return err
	}
	if err := mix.CanChangePicks(found.Status); err != nil {
		return conflict(err.Error())
	}
	removed, err := s.store.RemovePick(r.Context(), db.RemovePickParams{ID: pickID, MixID: found.ID, UserID: auth.FromContext(r.Context()).ID})
	if err != nil {
		return fmt.Errorf("remove pick: %w", err)
	}
	if removed == 0 {
		return notFound("pick not found")
	}
	w.WriteHeader(http.StatusNoContent)
	return nil
}

func (s *Server) endStage(w http.ResponseWriter, r *http.Request) error {
	found, err := s.mixForPlayer(r)
	if err != nil {
		return err
	}
	switch err := mix.CanEndStage(found.OwnerID == auth.FromContext(r.Context()).ID, found.Status); {
	case errors.Is(err, mix.ErrNotOwnerToEnd):
		return forbidden(err.Error())
	case err != nil:
		return conflict(err.Error())
	}
	end := s.store.EndVoting
	if found.Status == db.BopMixStatusPicking {
		end = s.store.EndPicking
	}
	ended, err := end(r.Context(), found.ID)
	if err != nil {
		return fmt.Errorf("end stage: %w", err)
	}
	if ended == 0 {
		return conflict("that stage has already ended")
	}
	w.WriteHeader(http.StatusNoContent)
	return nil
}

func (s *Server) mixForPlayer(r *http.Request) (db.GetMixForPlayerRow, error) {
	id, err := uuid.Parse(chi.URLParam(r, "mixID"))
	if err != nil {
		return db.GetMixForPlayerRow{}, notFound("mix not found")
	}
	found, err := s.store.GetMixForPlayer(r.Context(), db.GetMixForPlayerParams{ID: id, UserID: auth.FromContext(r.Context()).ID})
	if errors.Is(err, pgx.ErrNoRows) {
		return db.GetMixForPlayerRow{}, notFound("mix not found")
	}
	if err != nil {
		return db.GetMixForPlayerRow{}, fmt.Errorf("get mix: %w", err)
	}
	return found, nil
}

func (s *Server) updateMix(w http.ResponseWriter, r *http.Request) error {
	found, err := s.mixForPlayer(r)
	if err != nil {
		return err
	}
	if err := mix.CanManage(found.OwnerID == auth.FromContext(r.Context()).ID); err != nil {
		return forbidden(err.Error())
	}
	var body struct {
		Theme        string    `json:"theme"`
		PicksCloseAt time.Time `json:"picksCloseAt"`
		VotesCloseAt time.Time `json:"votesCloseAt"`
	}
	if err := decodeJSON(w, r, &body); err != nil {
		return err
	}
	current := mix.Settings{Theme: found.Theme, PicksCloseAt: found.PicksCloseAt, VotesCloseAt: found.VotesCloseAt}
	settings, err := mix.EditSettings(found.Status, current, mix.Settings(body), time.Now())
	if errors.Is(err, mix.ErrMixFinished) {
		return conflict(err.Error())
	}
	if err != nil {
		return badRequest(err.Error())
	}
	updated, err := s.store.UpdateMix(r.Context(), db.UpdateMixParams{
		ID:           found.ID,
		Status:       found.Status,
		Theme:        settings.Theme,
		PicksCloseAt: settings.PicksCloseAt,
		VotesCloseAt: settings.VotesCloseAt,
	})
	if err != nil {
		return fmt.Errorf("update mix: %w", err)
	}
	if updated == 0 {
		return conflict("this mix just moved on, so reload and try again")
	}
	w.WriteHeader(http.StatusNoContent)
	return nil
}

func (s *Server) deleteMix(w http.ResponseWriter, r *http.Request) error {
	found, err := s.mixForPlayer(r)
	if err != nil {
		return err
	}
	if err := mix.CanManage(found.OwnerID == auth.FromContext(r.Context()).ID); err != nil {
		return forbidden(err.Error())
	}
	if err := s.store.DeleteMix(r.Context(), found.ID); err != nil {
		return fmt.Errorf("delete mix: %w", err)
	}
	w.WriteHeader(http.StatusNoContent)
	return nil
}
