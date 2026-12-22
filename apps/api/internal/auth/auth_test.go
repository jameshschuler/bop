package auth

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/google/uuid"
)

const (
	testKey   = "sb_publishable_test"
	goodToken = "good-token"
)

var (
	testUserID = uuid.MustParse("6f1c2a4e-8d3b-4c5a-9e7f-1a2b3c4d5e6f")
	player     = map[string]any{"id": testUserID, "email": "sam@example.com"}
	guest      = map[string]any{"id": testUserID, "is_anonymous": true}
)

func fakeSupabase(t *testing.T, status int, user map[string]any) *httptest.Server {
	t.Helper()
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/auth/v1/user" || r.Header.Get("apikey") != testKey {
			http.Error(w, "bad request to fake supabase", http.StatusTeapot)
			return
		}
		if status != http.StatusOK {
			w.WriteHeader(status)
			return
		}
		if r.Header.Get("Authorization") != "Bearer "+goodToken {
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		_ = json.NewEncoder(w).Encode(user)
	}))
	t.Cleanup(srv.Close)
	return srv
}

func TestMiddleware(t *testing.T) {
	tests := []struct {
		name           string
		supabaseStatus int
		supabaseUser   map[string]any
		authorization  string
		wantStatus     int
		wantUser       User
	}{
		{"valid token", http.StatusOK, player, "Bearer " + goodToken, http.StatusOK, User{ID: testUserID, Email: "sam@example.com"}},
		{"guest", http.StatusOK, guest, "Bearer " + goodToken, http.StatusOK, User{ID: testUserID, Anonymous: true}},
		{"no header", http.StatusOK, player, "", http.StatusUnauthorized, User{}},
		{"wrong scheme", http.StatusOK, player, "Basic " + goodToken, http.StatusUnauthorized, User{}},
		{"empty token", http.StatusOK, player, "Bearer ", http.StatusUnauthorized, User{}},
		{"rejected token", http.StatusOK, player, "Bearer expired-token", http.StatusUnauthorized, User{}},
		{"supabase forbids", http.StatusForbidden, player, "Bearer " + goodToken, http.StatusUnauthorized, User{}},
		{"supabase down", http.StatusServiceUnavailable, player, "Bearer " + goodToken, http.StatusBadGateway, User{}},
		{"supabase user without id", http.StatusOK, map[string]any{}, "Bearer " + goodToken, http.StatusBadGateway, User{}},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			supabase := NewSupabase(fakeSupabase(t, tt.supabaseStatus, tt.supabaseUser).URL+"/", testKey)

			var got User
			next := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				got = FromContext(r.Context())
			})

			req := httptest.NewRequest(http.MethodGet, "/api/v1/me", nil)
			if tt.authorization != "" {
				req.Header.Set("Authorization", tt.authorization)
			}
			rec := httptest.NewRecorder()
			supabase.Middleware(next).ServeHTTP(rec, req)

			if rec.Code != tt.wantStatus {
				t.Fatalf("status = %d, want %d", rec.Code, tt.wantStatus)
			}
			if tt.wantStatus != http.StatusOK {
				return
			}
			if got != tt.wantUser {
				t.Errorf("user = %+v, want %+v", got, tt.wantUser)
			}
		})
	}
}

func TestMiddlewareClientCanceled(t *testing.T) {
	supabase := NewSupabase(fakeSupabase(t, http.StatusOK, player).URL, testKey)
	next := http.HandlerFunc(func(http.ResponseWriter, *http.Request) {
		t.Error("next handler called for a canceled request")
	})

	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	req := httptest.NewRequest(http.MethodGet, "/api/v1/me", nil).WithContext(ctx)
	req.Header.Set("Authorization", "Bearer "+goodToken)
	rec := httptest.NewRecorder()
	supabase.Middleware(next).ServeHTTP(rec, req)

	if rec.Body.Len() != 0 {
		t.Errorf("body = %q, want no response for a canceled request", rec.Body.String())
	}
}
