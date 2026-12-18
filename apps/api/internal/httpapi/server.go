package httpapi

import (
	"context"
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/cors"
	"github.com/google/uuid"
	"github.com/jameshschuler/bop/apps/api/internal/db"
	"github.com/jameshschuler/bop/apps/api/internal/httpjson"
)

type Store interface {
	GetPlayerName(ctx context.Context, userID uuid.UUID) (string, error)
	SetPlayerName(ctx context.Context, arg db.SetPlayerNameParams) (string, error)
	CreateLeague(ctx context.Context, arg db.CreateLeagueParams) (uuid.UUID, error)
	ListLeaguesForPlayer(ctx context.Context, userID uuid.UUID) ([]db.ListLeaguesForPlayerRow, error)
	GetLeagueForPlayer(ctx context.Context, arg db.GetLeagueForPlayerParams) (db.GetLeagueForPlayerRow, error)
	GetInvite(ctx context.Context, inviteCode string) (db.GetInviteRow, error)
	AddLeaguePlayer(ctx context.Context, arg db.AddLeaguePlayerParams) error
}

type Server struct {
	store Store
}

func NewHandler(store Store, authenticate func(http.Handler) http.Handler, allowedOrigins []string) http.Handler {
	s := &Server{store: store}
	router := chi.NewRouter()
	router.Use(middleware.RequestID, middleware.Recoverer)
	router.Use(cors.Handler(cors.Options{
		AllowedOrigins: allowedOrigins,
		AllowedMethods: []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"},
		AllowedHeaders: []string{"Authorization", "Content-Type"},
		MaxAge:         300,
	}))

	router.Get("/health", health)

	router.Route("/api/v1", func(r chi.Router) {
		r.Get("/invites/{code}", handle(s.getInvite))

		r.Group(func(r chi.Router) {
			r.Use(authenticate)
			r.Get("/me", handle(s.getMe))
			r.Put("/me/name", handle(s.setName))
			r.Get("/leagues", handle(s.listLeagues))
			r.Post("/leagues", handle(s.createLeague))
			r.Get("/leagues/{leagueID}", handle(s.getLeague))
			r.Post("/invites/{code}/join", handle(s.joinLeague))
		})
	})

	return router
}

func health(w http.ResponseWriter, _ *http.Request) {
	httpjson.Write(w, http.StatusOK, map[string]string{"status": "ok"})
}
