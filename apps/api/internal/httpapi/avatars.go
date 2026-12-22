package httpapi

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jameshschuler/bop/apps/api/internal/auth"
	"github.com/jameshschuler/bop/apps/api/internal/avatar"
	"github.com/jameshschuler/bop/apps/api/internal/db"
	"github.com/jameshschuler/bop/apps/api/internal/gravatar"
	"github.com/jameshschuler/bop/apps/api/internal/httpjson"
)

type Gravatars interface {
	Image(ctx context.Context, email string) ([]byte, error)
}

type avatarResponse struct {
	AvatarURL *string `json:"avatarUrl"`
}

func (s *Server) getAvatar(w http.ResponseWriter, r *http.Request) error {
	userID, err := uuid.Parse(chi.URLParam(r, "userID"))
	if err != nil {
		return notFound("avatar not found")
	}
	found, err := s.store.GetAvatar(r.Context(), userID)
	if errors.Is(err, pgx.ErrNoRows) {
		return notFound("avatar not found")
	}
	if err != nil {
		return fmt.Errorf("get avatar: %w", err)
	}
	w.Header().Set("Content-Type", found.ContentType)
	if r.URL.Query().Get("v") == found.Version.String() {
		w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	} else {
		w.Header().Set("Cache-Control", "no-cache")
	}
	w.Header().Set("X-Content-Type-Options", "nosniff")
	_, err = w.Write(found.Image)
	return err
}

func (s *Server) setAvatar(w http.ResponseWriter, r *http.Request) error {
	img, err := io.ReadAll(http.MaxBytesReader(w, r.Body, avatar.MaxBytes))
	if _, ok := errors.AsType[*http.MaxBytesError](err); ok {
		return tooLarge(avatar.ErrTooLarge.Error())
	}
	if err != nil {
		return badRequest("invalid request body")
	}
	contentType, err := avatar.Check(img)
	if err != nil {
		return badRequest(err.Error())
	}
	return s.saveAvatar(w, r, img, contentType, "upload")
}

func (s *Server) useGravatar(w http.ResponseWriter, r *http.Request) error {
	user := auth.FromContext(r.Context())
	if user.Email == "" {
		return badRequest("add an email to use your Gravatar")
	}
	img, err := s.gravatars.Image(r.Context(), user.Email)
	if errors.Is(err, gravatar.ErrNotFound) {
		return notFound("there's no Gravatar for your email")
	}
	if err != nil {
		return fmt.Errorf("get gravatar: %w", err)
	}
	contentType, err := avatar.Check(img)
	if err != nil {
		return badRequest("your Gravatar can't be used here, so upload a JPEG or PNG instead")
	}
	return s.saveAvatar(w, r, img, contentType, "gravatar")
}

func (s *Server) saveAvatar(w http.ResponseWriter, r *http.Request, img []byte, contentType, source string) error {
	url, err := s.store.SetAvatar(r.Context(), db.SetAvatarParams{
		UserID:      auth.FromContext(r.Context()).ID,
		Image:       img,
		ContentType: contentType,
		Source:      source,
	})
	if isForeignKeyViolation(err, db.AvatarPlayerKey) {
		return conflict("pick a name before adding an avatar")
	}
	if err != nil {
		return fmt.Errorf("set avatar: %w", err)
	}
	httpjson.Write(w, http.StatusOK, avatarResponse{AvatarURL: &url})
	return nil
}

func (s *Server) removeAvatar(w http.ResponseWriter, r *http.Request) error {
	if err := s.store.DeleteAvatar(r.Context(), auth.FromContext(r.Context()).ID); err != nil {
		return fmt.Errorf("delete avatar: %w", err)
	}
	httpjson.Write(w, http.StatusOK, avatarResponse{})
	return nil
}
