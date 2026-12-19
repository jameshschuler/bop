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
	"github.com/jameshschuler/bop/apps/api/internal/httpjson"
	"github.com/jameshschuler/bop/apps/api/internal/league"
)

const needsNameMessage = "pick a name first"

type createdLeague struct {
	ID uuid.UUID `json:"id"`
}

func (s *Server) createLeague(w http.ResponseWriter, r *http.Request) error {
	user := auth.FromContext(r.Context())
	if err := league.CanStart(user.Anonymous); err != nil {
		return forbidden(err.Error())
	}
	var body struct {
		Name           string  `json:"name"`
		PicksPerPlayer int32   `json:"picksPerPlayer"`
		VotesPerPlayer int32   `json:"votesPerPlayer"`
		PointsPerVote  int32   `json:"pointsPerVote"`
		PodiumPoints   []int32 `json:"podiumPoints"`
		AllowGuests    bool    `json:"allowGuests"`
	}
	if err := decodeJSON(w, r, &body); err != nil {
		return err
	}
	settings, err := league.NewSettings(league.Settings(body))
	if err != nil {
		return badRequest(err.Error())
	}
	id, err := s.store.CreateLeague(r.Context(), db.CreateLeagueParams{
		Name:           settings.Name,
		OwnerID:        user.ID,
		InviteCode:     league.NewInviteCode(),
		PicksPerPlayer: settings.PicksPerPlayer,
		VotesPerPlayer: settings.VotesPerPlayer,
		PointsPerVote:  settings.PointsPerVote,
		PodiumPoints:   settings.PodiumPoints,
		AllowGuests:    settings.AllowGuests,
	})
	if isForeignKeyViolation(err, "leagues_owner_id_fkey") || isForeignKeyViolation(err, "league_players_user_id_fkey") {
		return conflict(needsNameMessage)
	}
	if err != nil {
		return fmt.Errorf("create league: %w", err)
	}
	httpjson.Write(w, http.StatusCreated, createdLeague{ID: id})
	return nil
}

func (s *Server) listLeagues(w http.ResponseWriter, r *http.Request) error {
	leagues, err := s.store.ListLeaguesForPlayer(r.Context(), auth.FromContext(r.Context()).ID)
	if err != nil {
		return fmt.Errorf("list leagues: %w", err)
	}
	httpjson.Write(w, http.StatusOK, leagues)
	return nil
}

func (s *Server) getLeague(w http.ResponseWriter, r *http.Request) error {
	id, err := uuid.Parse(chi.URLParam(r, "leagueID"))
	if err != nil {
		return notFound("league not found")
	}
	found, err := s.leagueForPlayer(r, id)
	if err != nil {
		return err
	}
	if found.HasMixtapeToScore {
		if err := s.scoreLeague(r.Context(), id); err != nil {
			return err
		}
		if found, err = s.leagueForPlayer(r, id); err != nil {
			return err
		}
	}
	httpjson.Write(w, http.StatusOK, found)
	return nil
}

func (s *Server) leagueForPlayer(r *http.Request, id uuid.UUID) (db.GetLeagueForPlayerRow, error) {
	found, err := s.store.GetLeagueForPlayer(r.Context(), db.GetLeagueForPlayerParams{ID: id, UserID: auth.FromContext(r.Context()).ID})
	if errors.Is(err, pgx.ErrNoRows) {
		return db.GetLeagueForPlayerRow{}, notFound("league not found")
	}
	if err != nil {
		return db.GetLeagueForPlayerRow{}, fmt.Errorf("get league: %w", err)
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

func (s *Server) joinLeague(w http.ResponseWriter, r *http.Request) error {
	user := auth.FromContext(r.Context())
	invite, err := s.store.GetInvite(r.Context(), chi.URLParam(r, "code"))
	if errors.Is(err, pgx.ErrNoRows) {
		return notFound("invite not found")
	}
	if err != nil {
		return fmt.Errorf("get invite: %w", err)
	}
	if err := league.CanJoin(user.Anonymous, invite.AllowGuests); err != nil {
		return forbidden(err.Error())
	}
	err = s.store.AddLeaguePlayer(r.Context(), db.AddLeaguePlayerParams{LeagueID: invite.ID, UserID: user.ID})
	if isForeignKeyViolation(err, "league_players_user_id_fkey") {
		return conflict(needsNameMessage)
	}
	if err != nil {
		return fmt.Errorf("join league: %w", err)
	}
	httpjson.Write(w, http.StatusOK, createdLeague{ID: invite.ID})
	return nil
}
