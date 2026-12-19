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
	"github.com/jameshschuler/bop/apps/api/internal/mixtape"
)

type Songs interface {
	Search(ctx context.Context, query string) ([]applemusic.Song, error)
	Song(ctx context.Context, id string) (applemusic.Song, error)
}

type createdMixtape struct {
	ID uuid.UUID `json:"id"`
}

func (s *Server) startMixtape(w http.ResponseWriter, r *http.Request) error {
	leagueID, err := uuid.Parse(chi.URLParam(r, "leagueID"))
	if err != nil {
		return notFound("league not found")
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
	start, err := s.store.GetMixtapeStart(r.Context(), db.GetMixtapeStartParams{LeagueID: leagueID, UserID: user.ID})
	if errors.Is(err, pgx.ErrNoRows) {
		return notFound("league not found")
	}
	if err != nil {
		return fmt.Errorf("get mixtape start: %w", err)
	}
	switch err := mixtape.CanStart(start.OwnerID == user.ID, start.HasOpenMixtape); {
	case errors.Is(err, mixtape.ErrNotOwner):
		return forbidden(err.Error())
	case err != nil:
		return conflict(err.Error())
	}
	settings, err := mixtape.NewSettings(mixtape.Settings(body), time.Now())
	if err != nil {
		return badRequest(err.Error())
	}
	id, err := s.store.CreateMixtape(r.Context(), db.CreateMixtapeParams{
		LeagueID:     leagueID,
		Theme:        settings.Theme,
		PicksCloseAt: settings.PicksCloseAt,
		VotesCloseAt: settings.VotesCloseAt,
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return conflict(mixtape.ErrMixtapeOpen.Error())
	}
	if err != nil {
		return fmt.Errorf("create mixtape: %w", err)
	}
	httpjson.Write(w, http.StatusCreated, createdMixtape{ID: id})
	return nil
}

func (s *Server) getMixtape(w http.ResponseWriter, r *http.Request) error {
	found, err := s.mixtapeForPlayer(r)
	if err != nil {
		return err
	}
	if found.Status == db.BopMixtapeStatusScoring {
		if err := s.scoreLeague(r.Context(), found.LeagueID); err != nil {
			return err
		}
		if found, err = s.mixtapeForPlayer(r); err != nil {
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
	found, err := s.mixtapeForPlayer(r)
	if err != nil {
		return err
	}
	if err := mixtape.CanChangePicks(found.Status); err != nil {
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
		MixtapeID:      found.ID,
		UserID:         auth.FromContext(r.Context()).ID,
		AppleMusicID:   song.ID,
		ISRC:           song.ISRC,
		Title:          song.Title,
		Artist:         song.Artist,
		ArtworkURL:     song.ArtworkURL,
		PicksPerPlayer: found.PicksPerPlayer,
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return conflict("you've picked all your songs, so remove one first")
	}
	if isUniqueViolation(err, "picks_mixtape_id_apple_music_id_key") || isUniqueViolation(err, "picks_mixtape_id_isrc_key") {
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
	found, err := s.mixtapeForPlayer(r)
	if err != nil {
		return err
	}
	if err := mixtape.CanChangePicks(found.Status); err != nil {
		return conflict(err.Error())
	}
	removed, err := s.store.RemovePick(r.Context(), db.RemovePickParams{ID: pickID, MixtapeID: found.ID, UserID: auth.FromContext(r.Context()).ID})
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
	found, err := s.mixtapeForPlayer(r)
	if err != nil {
		return err
	}
	switch err := mixtape.CanEndStage(found.OwnerID == auth.FromContext(r.Context()).ID, found.Status); {
	case errors.Is(err, mixtape.ErrNotOwnerToEnd):
		return forbidden(err.Error())
	case err != nil:
		return conflict(err.Error())
	}
	end := s.store.EndVoting
	if found.Status == db.BopMixtapeStatusPicking {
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

func (s *Server) mixtapeForPlayer(r *http.Request) (db.GetMixtapeForPlayerRow, error) {
	id, err := uuid.Parse(chi.URLParam(r, "mixtapeID"))
	if err != nil {
		return db.GetMixtapeForPlayerRow{}, notFound("mixtape not found")
	}
	found, err := s.store.GetMixtapeForPlayer(r.Context(), db.GetMixtapeForPlayerParams{ID: id, UserID: auth.FromContext(r.Context()).ID})
	if errors.Is(err, pgx.ErrNoRows) {
		return db.GetMixtapeForPlayerRow{}, notFound("mixtape not found")
	}
	if err != nil {
		return db.GetMixtapeForPlayerRow{}, fmt.Errorf("get mixtape: %w", err)
	}
	return found, nil
}
