package gravatar

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestImage(t *testing.T) {
	const want = "/avatar/973dfe463ec85785f5f95af5ba3906eedb2d931c24e69824a89ea65dba4e813b"
	var gotPath, gotQuery string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		gotPath, gotQuery = r.URL.Path, r.URL.RawQuery
		_, _ = w.Write([]byte("image bytes"))
	}))
	t.Cleanup(srv.Close)

	img, err := New(srv.URL, 1024).Image(context.Background(), "  Test@Example.com ")
	if err != nil {
		t.Fatal(err)
	}
	if string(img) != "image bytes" {
		t.Errorf("image = %q, want the server's bytes", img)
	}
	if gotPath != want || gotQuery != "s=256&d=404" {
		t.Errorf("request = %s?%s, want %s?s=256&d=404 for the trimmed, lowercased email", gotPath, gotQuery, want)
	}
}

func TestImageErrors(t *testing.T) {
	tests := []struct {
		name    string
		status  int
		wantErr error
	}{
		{"no gravatar", http.StatusNotFound, ErrNotFound},
		{"gravatar down", http.StatusBadGateway, nil},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
				w.WriteHeader(tt.status)
			}))
			t.Cleanup(srv.Close)

			_, err := New(srv.URL, 1024).Image(context.Background(), "test@example.com")
			if err == nil {
				t.Fatal("err = nil, want an error")
			}
			if tt.wantErr != nil && !errors.Is(err, tt.wantErr) {
				t.Errorf("err = %v, want %v", err, tt.wantErr)
			}
		})
	}
}

func TestImageStopsReadingPastTheLimit(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		_, _ = w.Write(make([]byte, 100))
	}))
	t.Cleanup(srv.Close)

	img, err := New(srv.URL, 10).Image(context.Background(), "test@example.com")
	if err != nil {
		t.Fatal(err)
	}
	if len(img) != 11 {
		t.Errorf("read %d bytes, want 11 so the caller can tell it's too large", len(img))
	}
}
