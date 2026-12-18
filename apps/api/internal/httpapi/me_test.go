package httpapi

import (
	"errors"
	"net/http"
	"strings"
	"testing"

	"github.com/google/uuid"
)

func TestGetMe(t *testing.T) {
	tests := []struct {
		name     string
		names    map[uuid.UUID]string
		wantBody string
	}{
		{"no name yet", nil, `{"id":"6f1c2a4e-8d3b-4c5a-9e7f-1a2b3c4d5e6f","displayName":null}`},
		{"named", map[uuid.UUID]string{testUser.ID: "Sam"}, `{"id":"6f1c2a4e-8d3b-4c5a-9e7f-1a2b3c4d5e6f","displayName":"Sam"}`},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			srv := newTestServer(t, &fakeStore{names: tt.names})

			status, body := do(t, http.MethodGet, srv.URL+"/api/v1/me", "")

			if status != http.StatusOK {
				t.Fatalf("status = %d, want 200 (body %s)", status, body)
			}
			if body != tt.wantBody {
				t.Errorf("body = %s, want %s", body, tt.wantBody)
			}
		})
	}
}

func TestSetName(t *testing.T) {
	store := &fakeStore{}
	srv := newTestServer(t, store)

	status, body := do(t, http.MethodPut, srv.URL+"/api/v1/me/name", `{"displayName":"  Sam   Rivera "}`)

	if status != http.StatusOK {
		t.Fatalf("status = %d, want 200 (body %s)", status, body)
	}
	if want := `{"id":"6f1c2a4e-8d3b-4c5a-9e7f-1a2b3c4d5e6f","displayName":"Sam Rivera"}`; body != want {
		t.Errorf("body = %s, want %s", body, want)
	}
	if got := store.names[testUser.ID]; got != "Sam Rivera" {
		t.Errorf("saved name = %q, want %q", got, "Sam Rivera")
	}
}

func TestSetNameRejects(t *testing.T) {
	tests := []struct {
		name       string
		body       string
		wantStatus int
		wantBody   string
	}{
		{"blank", `{"displayName":"   "}`, http.StatusBadRequest, `{"error":"name is required"}`},
		{"too long", `{"displayName":"` + strings.Repeat("a", 51) + `"}`, http.StatusBadRequest, `{"error":"name must be 50 characters or fewer"}`},
		{"not json", `Sam`, http.StatusBadRequest, `{"error":"invalid request body"}`},
		{"unknown field", `{"name":"Sam"}`, http.StatusBadRequest, `{"error":"invalid request body"}`},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			srv := newTestServer(t, &fakeStore{})

			status, body := do(t, http.MethodPut, srv.URL+"/api/v1/me/name", tt.body)

			if status != tt.wantStatus {
				t.Errorf("status = %d, want %d", status, tt.wantStatus)
			}
			if body != tt.wantBody {
				t.Errorf("body = %s, want %s", body, tt.wantBody)
			}
		})
	}
}

func TestSetNameAllowsFiftyCharacters(t *testing.T) {
	srv := newTestServer(t, &fakeStore{})

	status, body := do(t, http.MethodPut, srv.URL+"/api/v1/me/name", `{"displayName":"`+strings.Repeat("é", 50)+`"}`)

	if status != http.StatusOK {
		t.Errorf("status = %d, want 200 (body %s)", status, body)
	}
}

func TestSetNameStoreFails(t *testing.T) {
	srv := newTestServer(t, &fakeStore{saveErr: errors.New("connection reset")})

	status, body := do(t, http.MethodPut, srv.URL+"/api/v1/me/name", `{"displayName":"Sam"}`)

	if status != http.StatusInternalServerError {
		t.Errorf("status = %d, want 500", status)
	}
	if want := `{"error":"internal server error"}`; body != want {
		t.Errorf("body = %s, want %s", body, want)
	}
}
