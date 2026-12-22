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
	GetPlayer(ctx context.Context, userID uuid.UUID) (db.GetPlayerRow, error)
	SetPlayerName(ctx context.Context, arg db.SetPlayerNameParams) (db.SetPlayerNameRow, error)
	GetPlayerStats(ctx context.Context, userID uuid.UUID) (db.GetPlayerStatsRow, error)
	SetAvatar(ctx context.Context, arg db.SetAvatarParams) (string, error)
	GetAvatar(ctx context.Context, userID uuid.UUID) (db.GetAvatarRow, error)
	DeleteAvatar(ctx context.Context, userID uuid.UUID) error
	CreateClub(ctx context.Context, arg db.CreateClubParams) (uuid.UUID, error)
	ListClubsForPlayer(ctx context.Context, userID uuid.UUID) ([]db.ListClubsForPlayerRow, error)
	GetClubForPlayer(ctx context.Context, arg db.GetClubForPlayerParams) (db.GetClubForPlayerRow, error)
	GetInvite(ctx context.Context, inviteCode string) (db.GetInviteRow, error)
	AddClubPlayer(ctx context.Context, arg db.AddClubPlayerParams) error
	GetMixStart(ctx context.Context, arg db.GetMixStartParams) (db.GetMixStartRow, error)
	CreateMix(ctx context.Context, arg db.CreateMixParams) (uuid.UUID, error)
	GetMixForPlayer(ctx context.Context, arg db.GetMixForPlayerParams) (db.GetMixForPlayerRow, error)
	AddPick(ctx context.Context, arg db.AddPickParams) (db.AddPickRow, error)
	RemovePick(ctx context.Context, arg db.RemovePickParams) (int64, error)
	EndPicking(ctx context.Context, id uuid.UUID) (int64, error)
	EndVoting(ctx context.Context, id uuid.UUID) (int64, error)
	GetVoteTarget(ctx context.Context, arg db.GetVoteTargetParams) (db.GetVoteTargetRow, error)
	AddVote(ctx context.Context, arg db.AddVoteParams) (int64, error)
	RemoveVote(ctx context.Context, arg db.RemoveVoteParams) error
	ListMixesToScore(ctx context.Context, clubID uuid.UUID) ([]db.ListMixesToScoreRow, error)
	GetClubOwner(ctx context.Context, arg db.GetClubOwnerParams) (uuid.UUID, error)
	UpdateClub(ctx context.Context, arg db.UpdateClubParams) error
	DeleteClub(ctx context.Context, id uuid.UUID) error
	UpdateMix(ctx context.Context, arg db.UpdateMixParams) (int64, error)
	DeleteMix(ctx context.Context, id uuid.UUID) error
	ScoreMix(ctx context.Context, m db.ListMixesToScoreRow, score func(db.ListMixesToScoreRow, []db.ListTalliesRow) []db.AddResultParams) (bool, error)
}

type Server struct {
	store     Store
	songs     Songs
	gravatars Gravatars
}

func NewHandler(store Store, songs Songs, gravatars Gravatars, authenticate func(http.Handler) http.Handler, allowedOrigins []string) http.Handler {
	s := &Server{store: store, songs: songs, gravatars: gravatars}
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
		r.Get("/avatars/{userID}", handle(s.getAvatar))

		r.Group(func(r chi.Router) {
			r.Use(authenticate)
			r.Get("/me", handle(s.getMe))
			r.Put("/me/name", handle(s.setName))
			r.Get("/me/stats", handle(s.getStats))
			r.Put("/me/avatar", handle(s.setAvatar))
			r.Post("/me/avatar/gravatar", handle(s.useGravatar))
			r.Delete("/me/avatar", handle(s.removeAvatar))
			r.Get("/clubs", handle(s.listClubs))
			r.Post("/clubs", handle(s.createClub))
			r.Get("/clubs/{clubID}", handle(s.getClub))
			r.Patch("/clubs/{clubID}", handle(s.updateClub))
			r.Delete("/clubs/{clubID}", handle(s.deleteClub))
			r.Post("/invites/{code}/join", handle(s.joinClub))
			r.Post("/clubs/{clubID}/mixes", handle(s.startMix))
			r.Get("/mixes/{mixID}", handle(s.getMix))
			r.Patch("/mixes/{mixID}", handle(s.updateMix))
			r.Delete("/mixes/{mixID}", handle(s.deleteMix))
			r.Post("/mixes/{mixID}/picks", handle(s.addPick))
			r.Delete("/mixes/{mixID}/picks/{pickID}", handle(s.removePick))
			r.Post("/mixes/{mixID}/end-stage", handle(s.endStage))
			r.Put("/mixes/{mixID}/votes/{pickID}", handle(s.addVote))
			r.Delete("/mixes/{mixID}/votes/{pickID}", handle(s.removeVote))
			r.Get("/songs", handle(s.searchSongs))
		})
	})

	return router
}

func health(w http.ResponseWriter, _ *http.Request) {
	httpjson.Write(w, http.StatusOK, map[string]string{"status": "ok"})
}
