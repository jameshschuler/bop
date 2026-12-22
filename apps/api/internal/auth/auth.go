package auth

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jameshschuler/bop/apps/api/internal/httpjson"
)

type User struct {
	ID        uuid.UUID
	Email     string
	Anonymous bool
}

type contextKey struct{}

// ErrInvalidToken means Supabase rejected the token: it is malformed, expired or signed out.
var ErrInvalidToken = errors.New("invalid token")

type Supabase struct {
	authURL        string
	publishableKey string
	client         *http.Client
}

func NewSupabase(supabaseURL, publishableKey string) *Supabase {
	return &Supabase{
		authURL:        strings.TrimRight(supabaseURL, "/") + "/auth/v1",
		publishableKey: publishableKey,
		client:         &http.Client{Timeout: 5 * time.Second},
	}
}

func (s *Supabase) Middleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		token, ok := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
		if !ok || token == "" {
			httpjson.Error(w, http.StatusUnauthorized, "unauthorized")
			return
		}

		user, err := s.Verify(r.Context(), token)
		if errors.Is(err, context.Canceled) {
			return
		}
		if errors.Is(err, ErrInvalidToken) {
			httpjson.Error(w, http.StatusUnauthorized, "unauthorized")
			return
		}
		if err != nil {
			slog.Error("verify token", "err", err)
			httpjson.Error(w, http.StatusBadGateway, "could not verify session")
			return
		}

		next.ServeHTTP(w, r.WithContext(WithUser(r.Context(), user)))
	})
}

func (s *Supabase) Verify(ctx context.Context, token string) (User, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, s.authURL+"/user", nil)
	if err != nil {
		return User{}, err
	}
	req.Header.Set("apikey", s.publishableKey)
	req.Header.Set("Authorization", "Bearer "+token)

	res, err := s.client.Do(req)
	if err != nil {
		return User{}, fmt.Errorf("call supabase: %w", err)
	}
	defer func() { _ = res.Body.Close() }()

	switch res.StatusCode {
	case http.StatusOK:
	case http.StatusUnauthorized, http.StatusForbidden:
		return User{}, ErrInvalidToken
	default:
		return User{}, fmt.Errorf("supabase returned %d", res.StatusCode)
	}

	var body struct {
		ID          uuid.UUID `json:"id"`
		Email       string    `json:"email"`
		IsAnonymous bool      `json:"is_anonymous"`
	}
	if err := json.NewDecoder(res.Body).Decode(&body); err != nil {
		return User{}, fmt.Errorf("decode supabase user: %w", err)
	}
	if body.ID == uuid.Nil {
		return User{}, errors.New("supabase user has no id")
	}
	return User{ID: body.ID, Email: body.Email, Anonymous: body.IsAnonymous}, nil
}

func WithUser(ctx context.Context, user User) context.Context {
	return context.WithValue(ctx, contextKey{}, user)
}

func FromContext(ctx context.Context) User {
	user, _ := ctx.Value(contextKey{}).(User)
	return user
}
