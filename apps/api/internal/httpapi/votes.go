package httpapi

import (
	"errors"
	"fmt"
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jameshschuler/bop/apps/api/internal/auth"
	"github.com/jameshschuler/bop/apps/api/internal/db"
	"github.com/jameshschuler/bop/apps/api/internal/mixtape"
)

func (s *Server) addVote(w http.ResponseWriter, r *http.Request) error {
	pickID, err := uuid.Parse(chi.URLParam(r, "pickID"))
	if err != nil {
		return notFound("pick not found")
	}
	found, err := s.mixtapeForPlayer(r)
	if err != nil {
		return err
	}
	voterID := auth.FromContext(r.Context()).ID
	target, err := s.store.GetVoteTarget(r.Context(), db.GetVoteTargetParams{PickID: pickID, MixtapeID: found.ID, VoterID: voterID})
	if errors.Is(err, pgx.ErrNoRows) {
		return notFound("pick not found")
	}
	if err != nil {
		return fmt.Errorf("get vote target: %w", err)
	}
	switch err := mixtape.CanVote(found.Status, found.Picked, target.OwnerID == voterID, target.Voted, found.VotesUsed, found.VotesAllowed); {
	case errors.Is(err, mixtape.ErrOwnPick), errors.Is(err, mixtape.ErrDidNotPick):
		return forbidden(err.Error())
	case err != nil:
		return conflict(err.Error())
	}
	if target.Voted {
		w.WriteHeader(http.StatusNoContent)
		return nil
	}
	added, err := s.store.AddVote(r.Context(), db.AddVoteParams{VoterID: voterID, PickID: pickID, MixtapeID: found.ID})
	if err != nil {
		return fmt.Errorf("add vote: %w", err)
	}
	if added == 0 {
		return conflict("your vote didn't save, so try again")
	}
	w.WriteHeader(http.StatusNoContent)
	return nil
}

func (s *Server) removeVote(w http.ResponseWriter, r *http.Request) error {
	pickID, err := uuid.Parse(chi.URLParam(r, "pickID"))
	if err != nil {
		return notFound("pick not found")
	}
	found, err := s.mixtapeForPlayer(r)
	if err != nil {
		return err
	}
	if err := mixtape.CanChangeVotes(found.Status); err != nil {
		return conflict(err.Error())
	}
	err = s.store.RemoveVote(r.Context(), db.RemoveVoteParams{VoterID: auth.FromContext(r.Context()).ID, PickID: pickID, MixtapeID: found.ID})
	if err != nil {
		return fmt.Errorf("remove vote: %w", err)
	}
	w.WriteHeader(http.StatusNoContent)
	return nil
}
