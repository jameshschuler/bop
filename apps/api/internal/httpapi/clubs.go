package httpapi

import (
	"errors"
	"fmt"
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jameshschuler/bop/apps/api/internal/auth"
	"github.com/jameshschuler/bop/apps/api/internal/club"
	"github.com/jameshschuler/bop/apps/api/internal/db"
	"github.com/jameshschuler/bop/apps/api/internal/httpjson"
)

const needsNameMessage = "pick a name first"

type createdClub struct {
	ID uuid.UUID `json:"id"`
}

func (s *Server) createClub(w http.ResponseWriter, r *http.Request) error {
	user := auth.FromContext(r.Context())
	if err := club.CanStart(user.Anonymous); err != nil {
		return forbidden(err.Error())
	}
	settings, err := decodeClubSettings(w, r)
	if err != nil {
		return err
	}
	id, err := s.store.CreateClub(r.Context(), db.CreateClubParams{
		Name:           settings.Name,
		OwnerID:        user.ID,
		InviteCode:     club.NewInviteCode(),
		PicksPerPlayer: settings.PicksPerPlayer,
		VotesPerPlayer: settings.VotesPerPlayer,
		PointsPerVote:  settings.PointsPerVote,
		PodiumPoints:   settings.PodiumPoints,
		AllowGuests:    settings.AllowGuests,
	})
	if isForeignKeyViolation(err, db.ClubOwnerKey) || isForeignKeyViolation(err, db.ClubPlayerUserKey) {
		return conflict(needsNameMessage)
	}
	if err != nil {
		return fmt.Errorf("create club: %w", err)
	}
	httpjson.Write(w, http.StatusCreated, createdClub{ID: id})
	return nil
}

func (s *Server) listClubs(w http.ResponseWriter, r *http.Request) error {
	clubs, err := s.store.ListClubsForPlayer(r.Context(), auth.FromContext(r.Context()).ID)
	if err != nil {
		return fmt.Errorf("list clubs: %w", err)
	}
	httpjson.Write(w, http.StatusOK, clubs)
	return nil
}

func (s *Server) getClub(w http.ResponseWriter, r *http.Request) error {
	id, err := uuid.Parse(chi.URLParam(r, "clubID"))
	if err != nil {
		return notFound("club not found")
	}
	found, err := s.clubForPlayer(r, id)
	if err != nil {
		return err
	}
	if found.HasMixToScore {
		if err := s.scoreClub(r.Context(), id); err != nil {
			return err
		}
		if found, err = s.clubForPlayer(r, id); err != nil {
			return err
		}
	}
	httpjson.Write(w, http.StatusOK, found)
	return nil
}

func (s *Server) clubForPlayer(r *http.Request, id uuid.UUID) (db.GetClubForPlayerRow, error) {
	found, err := s.store.GetClubForPlayer(r.Context(), db.GetClubForPlayerParams{ID: id, UserID: auth.FromContext(r.Context()).ID})
	if errors.Is(err, pgx.ErrNoRows) {
		return db.GetClubForPlayerRow{}, notFound("club not found")
	}
	if err != nil {
		return db.GetClubForPlayerRow{}, fmt.Errorf("get club: %w", err)
	}
	return found, nil
}

func (s *Server) getInvite(w http.ResponseWriter, r *http.Request) error {
	invite, err := s.store.GetInvite(r.Context(), chi.URLParam(r, "code"))
	if errors.Is(err, pgx.ErrNoRows) {
		return notFound("invite not found")
	}
	if err != nil {
		return fmt.Errorf("get invite: %w", err)
	}
	httpjson.Write(w, http.StatusOK, invite)
	return nil
}

func (s *Server) joinClub(w http.ResponseWriter, r *http.Request) error {
	user := auth.FromContext(r.Context())
	invite, err := s.store.GetInvite(r.Context(), chi.URLParam(r, "code"))
	if errors.Is(err, pgx.ErrNoRows) {
		return notFound("invite not found")
	}
	if err != nil {
		return fmt.Errorf("get invite: %w", err)
	}
	if err := club.CanJoin(user.Anonymous, invite.AllowGuests); err != nil {
		return forbidden(err.Error())
	}
	err = s.store.AddClubPlayer(r.Context(), db.AddClubPlayerParams{ClubID: invite.ID, UserID: user.ID})
	if isForeignKeyViolation(err, db.ClubPlayerUserKey) {
		return conflict(needsNameMessage)
	}
	if err != nil {
		return fmt.Errorf("join club: %w", err)
	}
	httpjson.Write(w, http.StatusOK, createdClub{ID: invite.ID})
	return nil
}

func (s *Server) updateClub(w http.ResponseWriter, r *http.Request) error {
	id, err := s.ownedClub(r)
	if err != nil {
		return err
	}
	settings, err := decodeClubSettings(w, r)
	if err != nil {
		return err
	}
	err = s.store.UpdateClub(r.Context(), db.UpdateClubParams{
		ID:             id,
		Name:           settings.Name,
		PicksPerPlayer: settings.PicksPerPlayer,
		VotesPerPlayer: settings.VotesPerPlayer,
		PointsPerVote:  settings.PointsPerVote,
		PodiumPoints:   settings.PodiumPoints,
		AllowGuests:    settings.AllowGuests,
	})
	if err != nil {
		return fmt.Errorf("update club: %w", err)
	}
	w.WriteHeader(http.StatusNoContent)
	return nil
}

func (s *Server) deleteClub(w http.ResponseWriter, r *http.Request) error {
	id, err := s.ownedClub(r)
	if err != nil {
		return err
	}
	if err := s.store.DeleteClub(r.Context(), id); err != nil {
		return fmt.Errorf("delete club: %w", err)
	}
	w.WriteHeader(http.StatusNoContent)
	return nil
}

func (s *Server) ownedClub(r *http.Request) (uuid.UUID, error) {
	id, err := uuid.Parse(chi.URLParam(r, "clubID"))
	if err != nil {
		return uuid.Nil, notFound("club not found")
	}
	userID := auth.FromContext(r.Context()).ID
	ownerID, err := s.store.GetClubOwner(r.Context(), db.GetClubOwnerParams{ID: id, UserID: userID})
	if errors.Is(err, pgx.ErrNoRows) {
		return uuid.Nil, notFound("club not found")
	}
	if err != nil {
		return uuid.Nil, fmt.Errorf("get club owner: %w", err)
	}
	if err := club.CanManage(ownerID == userID); err != nil {
		return uuid.Nil, forbidden(err.Error())
	}
	return id, nil
}

func decodeClubSettings(w http.ResponseWriter, r *http.Request) (club.Settings, error) {
	var body struct {
		Name           string  `json:"name"`
		PicksPerPlayer int32   `json:"picksPerPlayer"`
		VotesPerPlayer int32   `json:"votesPerPlayer"`
		PointsPerVote  int32   `json:"pointsPerVote"`
		PodiumPoints   []int32 `json:"podiumPoints"`
		AllowGuests    bool    `json:"allowGuests"`
	}
	if err := decodeJSON(w, r, &body); err != nil {
		return club.Settings{}, err
	}
	settings, err := club.NewSettings(club.Settings(body))
	if err != nil {
		return club.Settings{}, badRequest(err.Error())
	}
	return settings, nil
}
