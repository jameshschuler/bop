package httpapi

import (
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jameshschuler/bop/apps/api/internal/auth"
	"github.com/jameshschuler/bop/apps/api/internal/db"
)

const allowedOrigin = "http://localhost:3100"

var testUser = auth.User{ID: uuid.MustParse("6f1c2a4e-8d3b-4c5a-9e7f-1a2b3c4d5e6f")}

type fakeStore struct {
	names   map[uuid.UUID]string
	saveErr error

	created   []db.CreateLeagueParams
	createErr error
	leagues   []db.ListLeaguesForPlayerRow
	league    *db.GetLeagueForPlayerRow
	invite    *db.GetInviteRow
	inviteErr error
	joined    []db.AddLeaguePlayerParams
	joinErr   error
}

func (f *fakeStore) GetPlayerName(_ context.Context, userID uuid.UUID) (string, error) {
	name, ok := f.names[userID]
	if !ok {
		return "", pgx.ErrNoRows
	}
	return name, nil
}

func (f *fakeStore) SetPlayerName(_ context.Context, arg db.SetPlayerNameParams) (string, error) {
	if f.saveErr != nil {
		return "", f.saveErr
	}
	if f.names == nil {
		f.names = map[uuid.UUID]string{}
	}
	f.names[arg.UserID] = arg.DisplayName
	return arg.DisplayName, nil
}

func (f *fakeStore) CreateLeague(_ context.Context, arg db.CreateLeagueParams) (uuid.UUID, error) {
	if f.createErr != nil {
		return uuid.Nil, f.createErr
	}
	f.created = append(f.created, arg)
	return testLeagueID, nil
}

func (f *fakeStore) ListLeaguesForPlayer(context.Context, uuid.UUID) ([]db.ListLeaguesForPlayerRow, error) {
	return f.leagues, nil
}

func (f *fakeStore) GetLeagueForPlayer(_ context.Context, arg db.GetLeagueForPlayerParams) (db.GetLeagueForPlayerRow, error) {
	if f.league == nil || f.league.ID != arg.ID || arg.UserID != testUser.ID {
		return db.GetLeagueForPlayerRow{}, pgx.ErrNoRows
	}
	return *f.league, nil
}

func (f *fakeStore) GetInvite(_ context.Context, inviteCode string) (db.GetInviteRow, error) {
	if f.inviteErr != nil {
		return db.GetInviteRow{}, f.inviteErr
	}
	if f.invite == nil || inviteCode != testInviteCode {
		return db.GetInviteRow{}, pgx.ErrNoRows
	}
	return *f.invite, nil
}

func (f *fakeStore) AddLeaguePlayer(_ context.Context, arg db.AddLeaguePlayerParams) error {
	if f.joinErr != nil {
		return f.joinErr
	}
	f.joined = append(f.joined, arg)
	return nil
}

func signedInAs(user auth.User) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			next.ServeHTTP(w, r.WithContext(auth.WithUser(r.Context(), user)))
		})
	}
}

func newTestServerAs(t *testing.T, store *fakeStore, user auth.User) *httptest.Server {
	t.Helper()
	srv := httptest.NewServer(NewHandler(store, signedInAs(user), []string{allowedOrigin}))
	t.Cleanup(srv.Close)
	return srv
}

func newTestServer(t *testing.T, store *fakeStore) *httptest.Server {
	t.Helper()
	return newTestServerAs(t, store, testUser)
}

func do(t *testing.T, method, url, body string) (int, string) {
	t.Helper()
	req, err := http.NewRequest(method, url, strings.NewReader(body))
	if err != nil {
		t.Fatal(err)
	}
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = res.Body.Close() }()
	got, err := io.ReadAll(res.Body)
	if err != nil {
		t.Fatal(err)
	}
	return res.StatusCode, strings.TrimSpace(string(got))
}

func TestRoutes(t *testing.T) {
	tests := []struct {
		name       string
		method     string
		path       string
		wantStatus int
		wantBody   string
	}{
		{"health", http.MethodGet, "/health", http.StatusOK, `{"status":"ok"}`},
		{"health wrong method", http.MethodPost, "/health", http.StatusMethodNotAllowed, ""},
		{"unknown path", http.MethodGet, "/nope", http.StatusNotFound, "404 page not found"},
	}

	srv := newTestServer(t, &fakeStore{})
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			status, body := do(t, tt.method, srv.URL+tt.path, "")
			if status != tt.wantStatus {
				t.Errorf("status = %d, want %d", status, tt.wantStatus)
			}
			if body != tt.wantBody {
				t.Errorf("body = %s, want %s", body, tt.wantBody)
			}
		})
	}
}

func TestAPIRequiresAuthentication(t *testing.T) {
	reject := func(http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
			w.WriteHeader(http.StatusUnauthorized)
		})
	}
	srv := httptest.NewServer(NewHandler(&fakeStore{}, reject, []string{allowedOrigin}))
	t.Cleanup(srv.Close)

	tests := []struct {
		method     string
		path       string
		wantStatus int
	}{
		{http.MethodGet, "/api/v1/me", http.StatusUnauthorized},
		{http.MethodGet, "/api/v1/leagues", http.StatusUnauthorized},
		{http.MethodPost, "/api/v1/invites/" + testInviteCode + "/join", http.StatusUnauthorized},
		{http.MethodGet, "/api/v1/invites/" + testInviteCode, http.StatusNotFound},
	}
	for _, tt := range tests {
		t.Run(tt.method+" "+tt.path, func(t *testing.T) {
			status, _ := do(t, tt.method, srv.URL+tt.path, "")
			if status != tt.wantStatus {
				t.Errorf("status = %d, want %d", status, tt.wantStatus)
			}
		})
	}
}

func TestCORS(t *testing.T) {
	srv := newTestServer(t, &fakeStore{})
	req, err := http.NewRequest(http.MethodOptions, srv.URL+"/api/v1/me", nil)
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("Origin", allowedOrigin)
	req.Header.Set("Access-Control-Request-Method", http.MethodGet)
	req.Header.Set("Access-Control-Request-Headers", "Authorization")

	res, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	_ = res.Body.Close()

	if got := res.Header.Get("Access-Control-Allow-Origin"); got != allowedOrigin {
		t.Errorf("Access-Control-Allow-Origin = %q, want %q", got, allowedOrigin)
	}
}
