package applemusic

import (
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"errors"
	"math/big"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

const searchBody = `{"results":{"songs":{"data":[
	{"id":"1440833098","attributes":{"name":"Time to Pretend","artistName":"MGMT","isrc":"USSM10703546",
	 "artwork":{"url":"https://is1-ssl.mzstatic.com/image/thumb/Music/{w}x{h}bb.jpg"},
	 "previews":[{"url":"https://audio-ssl.itunes.apple.com/preview.m4a"}]}},
	{"id":"1435546528","attributes":{"name":"Midnight City","artistName":"M83","artwork":{}}}
]}}}`

type fakeApple struct {
	status    int
	body      string
	lastPath  string
	lastQuery string
}

func testKey(t *testing.T) (*ecdsa.PrivateKey, string) {
	t.Helper()
	key, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	der, err := x509.MarshalPKCS8PrivateKey(key)
	if err != nil {
		t.Fatal(err)
	}
	return key, string(pem.EncodeToMemory(&pem.Block{Type: "PRIVATE KEY", Bytes: der}))
}

func newClient(t *testing.T, f *fakeApple) *Client {
	t.Helper()
	key, keyPEM := testKey(t)
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		token, _ := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
		if err := verifyToken(token, &key.PublicKey); err != nil {
			w.WriteHeader(http.StatusUnauthorized)
			_, _ = w.Write([]byte(err.Error()))
			return
		}
		f.lastPath, f.lastQuery = r.URL.Path, r.URL.RawQuery
		w.WriteHeader(f.status)
		_, _ = w.Write([]byte(f.body))
	}))
	t.Cleanup(srv.Close)
	c, err := New("TEAM123456", "KEY1234567", keyPEM, "gb")
	if err != nil {
		t.Fatal(err)
	}
	c.apiURL = srv.URL + "/v1"
	return c
}

func verifyToken(token string, key *ecdsa.PublicKey) error {
	parts := strings.Split(token, ".")
	if len(parts) != 3 {
		return errors.New("token needs 3 parts")
	}
	var header map[string]string
	var claims struct {
		Iss string `json:"iss"`
		Iat int64  `json:"iat"`
		Exp int64  `json:"exp"`
	}
	if err := decodePart(parts[0], &header); err != nil {
		return err
	}
	if err := decodePart(parts[1], &claims); err != nil {
		return err
	}
	if header["alg"] != "ES256" || header["kid"] != "KEY1234567" || claims.Iss != "TEAM123456" || claims.Exp <= claims.Iat {
		return errors.New("wrong header or claims")
	}
	signature, err := base64.RawURLEncoding.DecodeString(parts[2])
	if err != nil || len(signature) != 64 {
		return errors.New("bad signature encoding")
	}
	hash := sha256.Sum256([]byte(parts[0] + "." + parts[1]))
	r, s := new(big.Int).SetBytes(signature[:32]), new(big.Int).SetBytes(signature[32:])
	if !ecdsa.Verify(key, hash[:], r, s) {
		return errors.New("signature doesn't verify")
	}
	return nil
}

func decodePart(part string, dst any) error {
	raw, err := base64.RawURLEncoding.DecodeString(part)
	if err != nil {
		return err
	}
	return json.Unmarshal(raw, dst)
}

func TestSearch(t *testing.T) {
	f := &fakeApple{status: http.StatusOK, body: searchBody}

	songs, err := newClient(t, f).Search(context.Background(), " time to pretend ")
	if err != nil {
		t.Fatalf("error = %v", err)
	}
	if len(songs) != 2 {
		t.Fatalf("got %d songs, want 2", len(songs))
	}
	first := songs[0]
	if first.ID != "1440833098" || first.Title != "Time to Pretend" || first.Artist != "MGMT" {
		t.Errorf("first = %+v", first)
	}
	if first.ArtworkURL == nil || *first.ArtworkURL != "https://is1-ssl.mzstatic.com/image/thumb/Music/300x300bb.jpg" {
		t.Errorf("artwork = %v, want the 300px image", first.ArtworkURL)
	}
	if first.PreviewURL == nil || *first.PreviewURL != "https://audio-ssl.itunes.apple.com/preview.m4a" {
		t.Errorf("preview = %v, want the first preview clip", first.PreviewURL)
	}
	if first.ISRC == nil || *first.ISRC != "USSM10703546" {
		t.Errorf("isrc = %v, want USSM10703546", first.ISRC)
	}
	if second := songs[1]; second.ArtworkURL != nil || second.PreviewURL != nil || second.ISRC != nil {
		t.Errorf("second = %+v, want no artwork, preview or ISRC", second)
	}
	if f.lastPath != "/v1/catalog/gb/search" {
		t.Errorf("path = %s, want the gb catalog", f.lastPath)
	}
	if want := "limit=10&term=time+to+pretend&types=songs"; f.lastQuery != want {
		t.Errorf("query = %s, want %s", f.lastQuery, want)
	}
}

func TestSearchNoResults(t *testing.T) {
	f := &fakeApple{status: http.StatusOK, body: `{"results":{}}`}
	songs, err := newClient(t, f).Search(context.Background(), "zzzzqqqq")
	if err != nil || songs == nil || len(songs) != 0 {
		t.Errorf("songs = %v, err = %v, want an empty list", songs, err)
	}
}

func TestSearchBlankQuery(t *testing.T) {
	f := &fakeApple{status: http.StatusOK, body: searchBody}
	songs, err := newClient(t, f).Search(context.Background(), "   ")
	if err != nil || len(songs) != 0 {
		t.Errorf("songs = %v, err = %v, want none", songs, err)
	}
	if f.lastPath != "" {
		t.Error("called Apple Music for a blank query")
	}
}

func TestSearchCutsLongQueries(t *testing.T) {
	f := &fakeApple{status: http.StatusOK, body: `{"results":{}}`}
	if _, err := newClient(t, f).Search(context.Background(), strings.Repeat("é", maxQueryLength+5)); err != nil {
		t.Fatalf("error = %v", err)
	}
	if want := "term=" + strings.Repeat("%C3%A9", maxQueryLength) + "&"; !strings.Contains(f.lastQuery, want) {
		t.Errorf("query = %s, want %d characters", f.lastQuery, maxQueryLength)
	}
}

func TestSong(t *testing.T) {
	f := &fakeApple{status: http.StatusOK, body: `{"data":[{"id":"1440833098","attributes":{"name":"Time to Pretend","artistName":"MGMT","artwork":{"url":"https://x/{w}x{h}.jpg"}}}]}`}

	song, err := newClient(t, f).Song(context.Background(), "1440833098")
	if err != nil {
		t.Fatalf("error = %v", err)
	}
	if song.Title != "Time to Pretend" || song.ArtworkURL == nil || *song.ArtworkURL != "https://x/300x300.jpg" {
		t.Errorf("song = %+v", song)
	}
	if f.lastPath != "/v1/catalog/gb/songs/1440833098" {
		t.Errorf("path = %s", f.lastPath)
	}
}

func TestSongErrors(t *testing.T) {
	tests := []struct {
		name         string
		id           string
		status       int
		body         string
		wantNotFound bool
	}{
		{"bad id", "../me", http.StatusOK, `{}`, true},
		{"unknown id", "123", http.StatusNotFound, `{}`, true},
		{"empty data", "123", http.StatusOK, `{"data":[]}`, true},
		{"apple down", "123", http.StatusServiceUnavailable, `{"errors":[{"title":"Service Unavailable"}]}`, false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			f := &fakeApple{status: tt.status, body: tt.body}
			_, err := newClient(t, f).Song(context.Background(), tt.id)
			if err == nil {
				t.Fatal("error = nil")
			}
			if got := errors.Is(err, ErrNotFound); got != tt.wantNotFound {
				t.Errorf("error = %v, not found = %v, want %v", err, got, tt.wantNotFound)
			}
		})
	}
}

func TestErrorsIncludeApplesReason(t *testing.T) {
	f := &fakeApple{status: http.StatusForbidden, body: `{"errors":[{"title":"Forbidden"}]}`}

	_, err := newClient(t, f).Search(context.Background(), "mgmt")

	if err == nil || err.Error() != `apple music returned 403: {"errors":[{"title":"Forbidden"}]}` {
		t.Errorf("error = %v, want the 403 with Apple's reason", err)
	}
}

func TestNewAcceptsKeyOnOneLine(t *testing.T) {
	_, keyPEM := testKey(t)
	oneLine := strings.ReplaceAll(strings.TrimSpace(keyPEM), "\n", `\n`)
	if _, err := New("TEAM123456", "KEY1234567", oneLine, "us"); err != nil {
		t.Errorf("error = %v", err)
	}
}

func TestNewRejectsBadKeys(t *testing.T) {
	rsaLike := string(pem.EncodeToMemory(&pem.Block{Type: "PRIVATE KEY", Bytes: []byte("not a key")}))
	for name, key := range map[string]string{"empty": "", "not PEM": "abc", "not PKCS8": rsaLike} {
		if _, err := New("TEAM123456", "KEY1234567", key, "us"); err == nil {
			t.Errorf("%s: error = nil", name)
		}
	}
}

func TestDeveloperTokenExpires(t *testing.T) {
	c := newClient(t, &fakeApple{})
	now := time.Date(2026, 12, 17, 18, 0, 0, 0, time.UTC)
	token, err := c.developerToken(now)
	if err != nil {
		t.Fatal(err)
	}
	var claims struct {
		Iat int64 `json:"iat"`
		Exp int64 `json:"exp"`
	}
	if err := decodePart(strings.Split(token, ".")[1], &claims); err != nil {
		t.Fatal(err)
	}
	if claims.Iat != now.Unix() || claims.Exp != now.Add(time.Hour).Unix() {
		t.Errorf("claims = %+v, want an hour from now", claims)
	}
}
