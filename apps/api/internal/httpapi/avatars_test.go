package httpapi

import (
	"bytes"
	"errors"
	"image"
	"image/png"
	"net/http"
	"strings"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jameshschuler/bop/apps/api/internal/auth"
	"github.com/jameshschuler/bop/apps/api/internal/db"
	"github.com/jameshschuler/bop/apps/api/internal/gravatar"
)

const testAvatarURL = `{"avatarUrl":"/api/v1/avatars/6f1c2a4e-8d3b-4c5a-9e7f-1a2b3c4d5e6f?v=3b8f2c1d-9a4e-4f6b-8c2d-7e1a5b9c0d3f"}`

func testPNG(t *testing.T, side int) string {
	t.Helper()
	var buf bytes.Buffer
	if err := png.Encode(&buf, image.NewRGBA(image.Rect(0, 0, side, side))); err != nil {
		t.Fatal(err)
	}
	return buf.String()
}

func TestSetAvatar(t *testing.T) {
	store := &fakeStore{}
	srv := newTestServer(t, store)
	img := testPNG(t, 256)

	status, body := do(t, http.MethodPut, srv.URL+"/api/v1/me/avatar", img)

	if status != http.StatusOK || body != testAvatarURL {
		t.Fatalf("status = %d, body = %s, want 200 with the new avatar URL", status, body)
	}
	saved := store.avatars[testUser.ID]
	if string(saved.Image) != img || saved.ContentType != "image/png" || saved.Source != "upload" {
		t.Errorf("saved %s %s with %d bytes, want the uploaded PNG", saved.Source, saved.ContentType, len(saved.Image))
	}
}

func TestSetAvatarRejects(t *testing.T) {
	fkErr := &pgconn.PgError{Code: foreignKeyViolation, ConstraintName: db.AvatarPlayerKey}
	tests := []struct {
		name       string
		store      *fakeStore
		body       string
		wantStatus int
		wantBody   string
	}{
		{"not an image", &fakeStore{}, "hello", http.StatusBadRequest, `{"error":"avatar must be a JPEG or PNG image"}`},
		{"too small", &fakeStore{}, testPNG(t, 16), http.StatusBadRequest, `{"error":"avatar must be between 32 and 1024 pixels on each side"}`},
		{"too large", &fakeStore{}, strings.Repeat("a", 256<<10+1), http.StatusRequestEntityTooLarge, `{"error":"avatar must be 256 KB or smaller"}`},
		{"no name yet", &fakeStore{avatarErr: fkErr}, testPNG(t, 64), http.StatusConflict, `{"error":"pick a name before adding an avatar"}`},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			srv := newTestServer(t, tt.store)

			status, body := do(t, http.MethodPut, srv.URL+"/api/v1/me/avatar", tt.body)

			if status != tt.wantStatus || body != tt.wantBody {
				t.Errorf("status = %d, body = %s, want %d %s", status, body, tt.wantStatus, tt.wantBody)
			}
		})
	}
}

func TestUseGravatar(t *testing.T) {
	signedIn := auth.User{ID: testUser.ID, Email: "sam@example.com"}
	img := testPNG(t, 256)
	tests := []struct {
		name       string
		user       auth.User
		gravatars  fakeGravatars
		wantStatus int
		wantBody   string
	}{
		{"saves a copy", signedIn, fakeGravatars{image: []byte(img)}, http.StatusOK, testAvatarURL},
		{"no email", testUser, fakeGravatars{image: []byte(img)}, http.StatusBadRequest, `{"error":"add an email to use your Gravatar"}`},
		{"no gravatar", signedIn, fakeGravatars{err: gravatar.ErrNotFound}, http.StatusNotFound, `{"error":"there's no Gravatar for your email"}`},
		{"gravatar down", signedIn, fakeGravatars{err: errors.New("gravatar returned 502")}, http.StatusInternalServerError, `{"error":"internal server error"}`},
		{"not a jpeg or png", signedIn, fakeGravatars{image: []byte("GIF89a")}, http.StatusBadRequest, `{"error":"your Gravatar can't be used here, so upload a JPEG or PNG instead"}`},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			store := &fakeStore{}
			srv := newServer(t, store, fakeSongs{}, tt.gravatars, tt.user)

			status, body := do(t, http.MethodPost, srv.URL+"/api/v1/me/avatar/gravatar", "")

			if status != tt.wantStatus || body != tt.wantBody {
				t.Fatalf("status = %d, body = %s, want %d %s", status, body, tt.wantStatus, tt.wantBody)
			}
			if saved, ok := store.avatars[testUser.ID]; ok != (status == http.StatusOK) || (ok && saved.Source != "gravatar") {
				t.Errorf("saved = %+v, want a gravatar copy only when it succeeds", saved)
			}
		})
	}
}

func TestRemoveAvatar(t *testing.T) {
	store := &fakeStore{avatars: map[uuid.UUID]db.SetAvatarParams{testUser.ID: {UserID: testUser.ID}}}
	srv := newTestServer(t, store)

	status, body := do(t, http.MethodDelete, srv.URL+"/api/v1/me/avatar", "")

	if status != http.StatusOK || body != `{"avatarUrl":null}` {
		t.Fatalf("status = %d, body = %s, want 200 with no avatar", status, body)
	}
	if _, ok := store.avatars[testUser.ID]; ok {
		t.Error("avatar still saved, want it removed")
	}
}

func TestGetAvatar(t *testing.T) {
	img := testPNG(t, 64)
	store := &fakeStore{avatars: map[uuid.UUID]db.SetAvatarParams{testUser.ID: {Image: []byte(img), ContentType: "image/png"}}}
	srv := newTestServer(t, store)
	base := srv.URL + "/api/v1/avatars/" + testUser.ID.String()

	tests := []struct {
		name      string
		url       string
		wantCache string
	}{
		{"current version is cached for good", base + "?v=" + testAvatarVersion.String(), "public, max-age=31536000, immutable"},
		{"old version is checked every time", base + "?v=0a1b2c3d-0000-4000-8000-000000000000", "no-cache"},
		{"no version is checked every time", base, "no-cache"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			res, err := http.Get(tt.url)
			if err != nil {
				t.Fatal(err)
			}
			defer func() { _ = res.Body.Close() }()
			var got bytes.Buffer
			if _, err := got.ReadFrom(res.Body); err != nil {
				t.Fatal(err)
			}
			if res.StatusCode != http.StatusOK || got.String() != img {
				t.Fatalf("status = %d with %d bytes, want 200 with the saved image", res.StatusCode, got.Len())
			}
			for header, want := range map[string]string{
				"Content-Type":           "image/png",
				"Cache-Control":          tt.wantCache,
				"X-Content-Type-Options": "nosniff",
			} {
				if got := res.Header.Get(header); got != want {
					t.Errorf("%s = %q, want %q", header, got, want)
				}
			}
		})
	}
}

func TestGetAvatarNotFound(t *testing.T) {
	srv := newTestServer(t, &fakeStore{})
	for _, path := range []string{"/api/v1/avatars/" + testUser.ID.String(), "/api/v1/avatars/not-a-uuid"} {
		status, body := do(t, http.MethodGet, srv.URL+path, "")
		if status != http.StatusNotFound || body != `{"error":"avatar not found"}` {
			t.Errorf("GET %s = %d %s, want 404", path, status, body)
		}
	}
}

func TestGetMeWithAvatar(t *testing.T) {
	store := &fakeStore{names: map[uuid.UUID]string{testUser.ID: "Sam"}, avatars: map[uuid.UUID]db.SetAvatarParams{testUser.ID: {}}}
	srv := newTestServer(t, store)

	_, body := do(t, http.MethodGet, srv.URL+"/api/v1/me", "")

	if want := `{"id":"6f1c2a4e-8d3b-4c5a-9e7f-1a2b3c4d5e6f","displayName":"Sam","avatarUrl":"/api/v1/avatars/6f1c2a4e-8d3b-4c5a-9e7f-1a2b3c4d5e6f?v=3b8f2c1d-9a4e-4f6b-8c2d-7e1a5b9c0d3f"}`; body != want {
		t.Errorf("body = %s, want %s", body, want)
	}
}
