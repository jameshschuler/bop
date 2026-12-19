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
	GetMixtapeStart(ctx context.Context, arg db.GetMixtapeStartParams) (db.GetMixtapeStartRow, error)
	CreateMixtape(ctx context.Context, arg db.CreateMixtapeParams) (uuid.UUID, error)
	GetMixtapeForPlayer(ctx context.Context, arg db.GetMixtapeForPlayerParams) (db.GetMixtapeForPlayerRow, error)
	AddPick(ctx context.Context, arg db.AddPickParams) (db.AddPickRow, error)
	RemovePick(ctx context.Context, arg db.RemovePickParams) (int64, error)
	EndPicking(ctx context.Context, id uuid.UUID) (int64, error)
	EndVoting(ctx context.Context, id uuid.UUID) (int64, error)
	GetVoteTarget(ctx context.Context, arg db.GetVoteTargetParams) (db.GetVoteTargetRow, error)
	AddVote(ctx context.Context, arg db.AddVoteParams) (int64, error)
	RemoveVote(ctx context.Context, arg db.RemoveVoteParams) error
	ListMixtapesToScore(ctx context.Context, leagueID uuid.UUID) ([]db.ListMixtapesToScoreRow, error)
	ScoreMixtape(ctx context.Context, m db.ListMixtapesToScoreRow, score func(db.ListMixtapesToScoreRow, []db.ListTalliesRow) []db.AddResultParams) (bool, error)
}

type Server struct {
	store Store
	songs Songs
}

func NewHandler(store Store, songs Songs, authenticate func(http.Handler) http.Handler, allowedOrigins []string) http.Handler {
	s := &Server{store: store, songs: songs}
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
			r.Post("/leagues/{leagueID}/mixtapes", handle(s.startMixtape))
			r.Get("/mixtapes/{mixtapeID}", handle(s.getMixtape))
			r.Post("/mixtapes/{mixtapeID}/picks", handle(s.addPick))
			r.Delete("/mixtapes/{mixtapeID}/picks/{pickID}", handle(s.removePick))
			r.Post("/mixtapes/{mixtapeID}/end-stage", handle(s.endStage))
			r.Put("/mixtapes/{mixtapeID}/votes/{pickID}", handle(s.addVote))
			r.Delete("/mixtapes/{mixtapeID}/votes/{pickID}", handle(s.removeVote))
			r.Get("/songs", handle(s.searchSongs))
		})
	})

	return router
}

func health(w http.ResponseWriter, _ *http.Request) {
	httpjson.Write(w, http.StatusOK, map[string]string{"status": "ok"})
}
