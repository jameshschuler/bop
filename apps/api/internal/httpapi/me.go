package httpapi

import (
	"errors"
	"fmt"
	"net/http"
	"strings"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
	"github.com/jameshschuler/bop/apps/api/internal/auth"
	"github.com/jameshschuler/bop/apps/api/internal/db"
	"github.com/jameshschuler/bop/apps/api/internal/httpjson"
)

const maxDisplayNameLength = 50

type meResponse struct {
	ID          string  `json:"id"`
	DisplayName *string `json:"displayName"`
	AvatarURL   *string `json:"avatarUrl"`
}

func newMeResponse(user auth.User, displayName, avatarURL string) meResponse {
	me := meResponse{ID: user.ID.String(), DisplayName: &displayName}
	if avatarURL != "" {
		me.AvatarURL = &avatarURL
	}
	return me
}

func (s *Server) getMe(w http.ResponseWriter, r *http.Request) error {
	user := auth.FromContext(r.Context())
	player, err := s.store.GetPlayer(r.Context(), user.ID)
	if errors.Is(err, pgx.ErrNoRows) {
		httpjson.Write(w, http.StatusOK, meResponse{ID: user.ID.String()})
		return nil
	}
	if err != nil {
		return fmt.Errorf("get player: %w", err)
	}
	httpjson.Write(w, http.StatusOK, newMeResponse(user, player.DisplayName, player.AvatarURL))
	return nil
}

func (s *Server) setName(w http.ResponseWriter, r *http.Request) error {
	var body struct {
		DisplayName string `json:"displayName"`
	}
	if err := decodeJSON(w, r, &body); err != nil {
		return err
	}
	name := strings.Join(strings.Fields(body.DisplayName), " ")
	if name == "" {
		return badRequest("name is required")
	}
	if utf8.RuneCountInString(name) > maxDisplayNameLength {
		return badRequest("name must be 50 characters or fewer")
	}
	user := auth.FromContext(r.Context())
	saved, err := s.store.SetPlayerName(r.Context(), db.SetPlayerNameParams{UserID: user.ID, DisplayName: name})
	if err != nil {
		return fmt.Errorf("set player name: %w", err)
	}
	httpjson.Write(w, http.StatusOK, newMeResponse(user, saved.DisplayName, saved.AvatarURL))
	return nil
}

func (s *Server) getStats(w http.ResponseWriter, r *http.Request) error {
	stats, err := s.store.GetPlayerStats(r.Context(), auth.FromContext(r.Context()).ID)
	if err != nil {
		return fmt.Errorf("get player stats: %w", err)
	}
	httpjson.Write(w, http.StatusOK, stats)
	return nil
}
