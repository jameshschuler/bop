package httpapi

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"slices"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jameshschuler/bop/apps/api/internal/applemusic"
	"github.com/jameshschuler/bop/apps/api/internal/db"
)

const testSongID = "1440833098"

var (
	testMixtapeID = uuid.MustParse("5a8c1e3f-7b2d-4f6a-9c1e-3b5d7f9a1c3e")
	testPickID    = uuid.MustParse("c4e6a8b0-2d4f-4a6c-8e0b-2d4f6a8c0e2b")
	testArtwork   = "https://is1-ssl.mzstatic.com/image/thumb/Music/300x300bb.jpg"
	testISRC      = "USSM10703546"
	testSongs     = map[string]applemusic.Song{
		testSongID: {ID: testSongID, Title: "Time to Pretend", Artist: "MGMT", ArtworkURL: &testArtwork, ISRC: &testISRC},
	}
)

func mixtapeBody(theme string, picksIn, votesIn time.Duration) string {
	now := time.Now()
	return fmt.Sprintf(`{"theme":%q,"picksCloseAt":%q,"votesCloseAt":%q}`, theme, now.Add(picksIn).Format(time.RFC3339), now.Add(votesIn).Format(time.RFC3339))
}

func pickingMixtape(status db.MixtapeStatus) *db.GetMixtapeForPlayerRow {
	return &db.GetMixtapeForPlayerRow{ID: testMixtapeID, LeagueID: testLeagueID, OwnerID: testUser.ID, Theme: "Road trip", PicksPerPlayer: 2, Status: status, MyPicks: json.RawMessage(`[]`), Ballot: json.RawMessage(`[]`), Results: json.RawMessage(`[]`)}
}

func TestStartMixtape(t *testing.T) {
	store := &fakeStore{mixtapeStart: &db.GetMixtapeStartRow{OwnerID: testUser.ID}}
	srv := newTestServer(t, store)

	status, body := do(t, http.MethodPost, srv.URL+"/api/v1/leagues/"+testLeagueID.String()+"/mixtapes", mixtapeBody("  Road  trip ", 72*time.Hour, 120*time.Hour))

	if status != http.StatusCreated {
		t.Fatalf("status = %d, want 201 (body %s)", status, body)
	}
	if want := `{"id":"5a8c1e3f-7b2d-4f6a-9c1e-3b5d7f9a1c3e"}`; body != want {
		t.Errorf("body = %s, want %s", body, want)
	}
	if len(store.mixtapes) != 1 || store.mixtapes[0].Theme != "Road trip" || store.mixtapes[0].LeagueID != testLeagueID {
		t.Errorf("mixtapes = %+v, want one tidied Road trip", store.mixtapes)
	}
}

func TestStartMixtapeRejects(t *testing.T) {
	tests := []struct {
		name       string
		start      *db.GetMixtapeStartRow
		leagueID   string
		body       string
		wantStatus int
		wantBody   string
	}{
		{"not in the league", nil, testLeagueID.String(), mixtapeBody("Road trip", time.Hour, 2*time.Hour), http.StatusNotFound, `{"error":"league not found"}`},
		{"bad league id", nil, "friday-bangers", mixtapeBody("Road trip", time.Hour, 2*time.Hour), http.StatusNotFound, `{"error":"league not found"}`},
		{"not the owner", &db.GetMixtapeStartRow{OwnerID: uuid.New()}, testLeagueID.String(), mixtapeBody("Road trip", time.Hour, 2*time.Hour), http.StatusForbidden, `{"error":"only the league owner can start a mixtape"}`},
		{"one already open", &db.GetMixtapeStartRow{OwnerID: testUser.ID, HasOpenMixtape: true}, testLeagueID.String(), mixtapeBody("Road trip", time.Hour, 2*time.Hour), http.StatusConflict, `{"error":"finish the current mixtape before starting another"}`},
		{"voting before picking", &db.GetMixtapeStartRow{OwnerID: testUser.ID}, testLeagueID.String(), mixtapeBody("Road trip", 2*time.Hour, time.Hour), http.StatusBadRequest, `{"error":"voting must close after picking"}`},
		{"no times", &db.GetMixtapeStartRow{OwnerID: testUser.ID}, testLeagueID.String(), `{"theme":"Road trip"}`, http.StatusBadRequest, `{"error":"picking must close in the future"}`},
		{"bad body", &db.GetMixtapeStartRow{OwnerID: testUser.ID}, testLeagueID.String(), `{"theme":"Road trip","picksCloseAt":"friday"}`, http.StatusBadRequest, `{"error":"invalid request body"}`},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			store := &fakeStore{mixtapeStart: tt.start}
			srv := newTestServer(t, store)

			status, body := do(t, http.MethodPost, srv.URL+"/api/v1/leagues/"+tt.leagueID+"/mixtapes", tt.body)

			if status != tt.wantStatus {
				t.Errorf("status = %d, want %d", status, tt.wantStatus)
			}
			if body != tt.wantBody {
				t.Errorf("body = %s, want %s", body, tt.wantBody)
			}
			if len(store.mixtapes) != 0 {
				t.Errorf("started %d mixtapes, want 0", len(store.mixtapes))
			}
		})
	}
}

func TestGetMixtape(t *testing.T) {
	mixtape := pickingMixtape(db.BopMixtapeStatusPicking)
	mixtape.LeagueName = "Friday Bangers"
	mixtape.PicksCloseAt = time.Date(2026, 12, 20, 20, 0, 0, 0, time.UTC)
	mixtape.VotesCloseAt = time.Date(2026, 12, 22, 20, 0, 0, 0, time.UTC)
	mixtape.VotesPerPlayer = 3
	mixtape.Players = json.RawMessage(`[{"userId":"6f1c2a4e-8d3b-4c5a-9e7f-1a2b3c4d5e6f","displayName":"Sam","picks":1}]`)
	srv := newTestServer(t, &fakeStore{mixtape: mixtape})

	status, body := do(t, http.MethodGet, srv.URL+"/api/v1/mixtapes/"+testMixtapeID.String(), "")

	if status != http.StatusOK {
		t.Fatalf("status = %d, want 200 (body %s)", status, body)
	}
	want := `{"id":"5a8c1e3f-7b2d-4f6a-9c1e-3b5d7f9a1c3e","leagueId":"0b6e3d1a-5c2f-4e8b-9a7d-3f1e2c4b6a8d","leagueName":"Friday Bangers","ownerId":"6f1c2a4e-8d3b-4c5a-9e7f-1a2b3c4d5e6f","theme":"Road trip",` +
		`"picksCloseAt":"2026-12-20T20:00:00Z","votesCloseAt":"2026-12-22T20:00:00Z","picksPerPlayer":2,"votesPerPlayer":3,"status":"picking","players":[{"userId":"6f1c2a4e-8d3b-4c5a-9e7f-1a2b3c4d5e6f","displayName":"Sam","picks":1}],"myPicks":[],"ballot":[],"picked":false,"votesUsed":0,"votesAllowed":0,"results":[]}`
	if body != want {
		t.Errorf("body = %s, want %s", body, want)
	}
}

func TestStartMixtapeLosesARace(t *testing.T) {
	store := &fakeStore{mixtapeStart: &db.GetMixtapeStartRow{OwnerID: testUser.ID}, mixtapeErr: pgx.ErrNoRows}
	srv := newTestServer(t, store)

	status, body := do(t, http.MethodPost, srv.URL+"/api/v1/leagues/"+testLeagueID.String()+"/mixtapes", mixtapeBody("Road trip", time.Hour, 2*time.Hour))

	if status != http.StatusConflict || body != `{"error":"finish the current mixtape before starting another"}` {
		t.Errorf("status = %d, body = %s, want 409", status, body)
	}
}

func TestGetMixtapeScoresIt(t *testing.T) {
	store := &fakeStore{
		mixtape: pickingMixtape(db.BopMixtapeStatusScoring),
		toScore: map[uuid.UUID][]db.ListMixtapesToScoreRow{testLeagueID: {{ID: testMixtapeID, PointsPerVote: 1, PodiumPoints: []int32{3, 2, 1}}}},
		tallies: map[uuid.UUID][]db.ListTalliesRow{testMixtapeID: {{UserID: testUser.ID, Votes: 2, Voted: true}}},
	}
	srv := newTestServer(t, store)

	status, body := do(t, http.MethodGet, srv.URL+"/api/v1/mixtapes/"+testMixtapeID.String(), "")

	if status != http.StatusOK {
		t.Fatalf("status = %d, want 200 (body %s)", status, body)
	}
	var got struct{ Status string }
	if err := json.Unmarshal([]byte(body), &got); err != nil {
		t.Fatal(err)
	}
	if got.Status != "done" {
		t.Errorf("status = %q, want done", got.Status)
	}
	want := []db.AddResultParams{{MixtapeID: testMixtapeID, UserID: testUser.ID, Rank: 1, Votes: 2, Voted: true, Points: 5}}
	if !slices.Equal(store.scored[testMixtapeID], want) {
		t.Errorf("scored = %+v, want %+v", store.scored[testMixtapeID], want)
	}
}

func TestGetMixtapeScoringFails(t *testing.T) {
	srv := newTestServer(t, &fakeStore{mixtape: pickingMixtape(db.BopMixtapeStatusScoring), scoreErr: errors.New("connection reset")})

	status, _ := do(t, http.MethodGet, srv.URL+"/api/v1/mixtapes/"+testMixtapeID.String(), "")

	if status != http.StatusInternalServerError {
		t.Errorf("status = %d, want 500", status)
	}
}

func TestGetMixtapeNotFound(t *testing.T) {
	for _, id := range []string{uuid.NewString(), "road-trip"} {
		srv := newTestServer(t, &fakeStore{mixtape: pickingMixtape(db.BopMixtapeStatusPicking)})

		status, body := do(t, http.MethodGet, srv.URL+"/api/v1/mixtapes/"+id, "")

		if status != http.StatusNotFound || body != `{"error":"mixtape not found"}` {
			t.Errorf("%s: status = %d, body = %s, want 404", id, status, body)
		}
	}
}

func TestSearchSongs(t *testing.T) {
	srv := newTestServer(t, &fakeStore{})

	status, body := do(t, http.MethodGet, srv.URL+"/api/v1/songs?q=mgmt", "")

	if status != http.StatusOK {
		t.Fatalf("status = %d, want 200 (body %s)", status, body)
	}
	if want := `[{"id":"1440833098","title":"Time to Pretend","artist":"MGMT","artworkUrl":"https://is1-ssl.mzstatic.com/image/thumb/Music/300x300bb.jpg"}]`; body != want {
		t.Errorf("body = %s, want %s", body, want)
	}
}

func TestSearchSongsFails(t *testing.T) {
	srv := newTestServerWith(t, &fakeStore{}, fakeSongs{err: errors.New("apple music returned 503")}, testUser)

	status, _ := do(t, http.MethodGet, srv.URL+"/api/v1/songs?q=mgmt", "")

	if status != http.StatusInternalServerError {
		t.Errorf("status = %d, want 500", status)
	}
}

func TestAddPick(t *testing.T) {
	store := &fakeStore{mixtape: pickingMixtape(db.BopMixtapeStatusPicking)}
	srv := newTestServer(t, store)

	status, body := do(t, http.MethodPost, srv.URL+"/api/v1/mixtapes/"+testMixtapeID.String()+"/picks", `{"appleMusicId":"`+testSongID+`"}`)

	if status != http.StatusCreated {
		t.Fatalf("status = %d, want 201 (body %s)", status, body)
	}
	if want := `{"id":"c4e6a8b0-2d4f-4a6c-8e0b-2d4f6a8c0e2b","appleMusicId":"1440833098","title":"Time to Pretend","artist":"MGMT","artworkUrl":"https://is1-ssl.mzstatic.com/image/thumb/Music/300x300bb.jpg"}`; body != want {
		t.Errorf("body = %s, want %s", body, want)
	}
	if len(store.picks) != 1 {
		t.Fatalf("picked %d songs, want 1", len(store.picks))
	}
	if got := store.picks[0]; got.UserID != testUser.ID || got.MixtapeID != testMixtapeID || got.PicksPerPlayer != 2 {
		t.Errorf("pick = %+v, want the player's pick in the mixtape, limited to 2", got)
	}
	if got := store.picks[0]; got.Title != "Time to Pretend" || got.ISRC == nil || *got.ISRC != testISRC {
		t.Errorf("pick = %+v, want the song's details from Apple Music", got)
	}
}

func TestAddPickRejects(t *testing.T) {
	tests := []struct {
		name       string
		status     db.MixtapeStatus
		trackID    string
		pickErr    error
		wantStatus int
		wantBody   string
	}{
		{"picking closed", db.BopMixtapeStatusVoting, testSongID, nil, http.StatusConflict, `{"error":"picking has closed"}`},
		{"unknown song", db.BopMixtapeStatusPicking, "999", nil, http.StatusBadRequest, `{"error":"song not found"}`},
		{"all songs picked", db.BopMixtapeStatusPicking, testSongID, pgx.ErrNoRows, http.StatusConflict, `{"error":"you've picked all your songs, so remove one first"}`},
		{"song taken", db.BopMixtapeStatusPicking, testSongID, &pgconn.PgError{Code: "23505", ConstraintName: "picks_mixtape_id_apple_music_id_key"}, http.StatusConflict, `{"error":"that song is already picked"}`},
		{"same recording taken", db.BopMixtapeStatusPicking, testSongID, &pgconn.PgError{Code: "23505", ConstraintName: "picks_mixtape_id_isrc_key"}, http.StatusConflict, `{"error":"that song is already picked"}`},
		{"database down", db.BopMixtapeStatusPicking, testSongID, errors.New("connection reset"), http.StatusInternalServerError, `{"error":"internal server error"}`},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			srv := newTestServer(t, &fakeStore{mixtape: pickingMixtape(tt.status), pickErr: tt.pickErr})

			status, body := do(t, http.MethodPost, srv.URL+"/api/v1/mixtapes/"+testMixtapeID.String()+"/picks", `{"appleMusicId":"`+tt.trackID+`"}`)

			if status != tt.wantStatus {
				t.Errorf("status = %d, want %d", status, tt.wantStatus)
			}
			if body != tt.wantBody {
				t.Errorf("body = %s, want %s", body, tt.wantBody)
			}
		})
	}
}

func TestRemovePick(t *testing.T) {
	tests := []struct {
		name       string
		status     db.MixtapeStatus
		pickID     string
		wantStatus int
		wantBody   string
	}{
		{"removed", db.BopMixtapeStatusPicking, testPickID.String(), http.StatusNoContent, ""},
		{"not their pick", db.BopMixtapeStatusPicking, uuid.NewString(), http.StatusNotFound, `{"error":"pick not found"}`},
		{"bad pick id", db.BopMixtapeStatusPicking, "time-to-pretend", http.StatusNotFound, `{"error":"pick not found"}`},
		{"picking closed", db.BopMixtapeStatusVoting, testPickID.String(), http.StatusConflict, `{"error":"picking has closed"}`},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			store := &fakeStore{mixtape: pickingMixtape(tt.status)}
			srv := newTestServer(t, store)

			status, body := do(t, http.MethodDelete, srv.URL+"/api/v1/mixtapes/"+testMixtapeID.String()+"/picks/"+tt.pickID, "")

			if status != tt.wantStatus {
				t.Errorf("status = %d, want %d", status, tt.wantStatus)
			}
			if body != tt.wantBody {
				t.Errorf("body = %s, want %s", body, tt.wantBody)
			}
			if tt.wantStatus == http.StatusNoContent && (len(store.removed) != 1 || store.removed[0].UserID != testUser.ID) {
				t.Errorf("removed = %+v, want the player's pick", store.removed)
			}
		})
	}
}

func TestEndStage(t *testing.T) {
	tests := []struct {
		name       string
		status     db.MixtapeStatus
		owner      uuid.UUID
		nothing    bool
		wantStatus int
		wantBody   string
		wantEnded  []string
	}{
		{"owner ends picking", db.BopMixtapeStatusPicking, testUser.ID, false, http.StatusNoContent, "", []string{"picking"}},
		{"owner ends voting", db.BopMixtapeStatusVoting, testUser.ID, false, http.StatusNoContent, "", []string{"voting"}},
		{"player can't", db.BopMixtapeStatusPicking, uuid.New(), false, http.StatusForbidden, `{"error":"only the league owner can end picking or voting"}`, nil},
		{"nothing left to end", db.BopMixtapeStatusScoring, testUser.ID, false, http.StatusConflict, `{"error":"picking and voting are already over"}`, nil},
		{"ended a moment ago", db.BopMixtapeStatusPicking, testUser.ID, true, http.StatusConflict, `{"error":"that stage has already ended"}`, nil},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			mixtape := pickingMixtape(tt.status)
			mixtape.OwnerID = tt.owner
			store := &fakeStore{mixtape: mixtape, endedNothing: tt.nothing}
			srv := newTestServer(t, store)

			status, body := do(t, http.MethodPost, srv.URL+"/api/v1/mixtapes/"+testMixtapeID.String()+"/end-stage", "")

			if status != tt.wantStatus {
				t.Errorf("status = %d, want %d", status, tt.wantStatus)
			}
			if body != tt.wantBody {
				t.Errorf("body = %s, want %s", body, tt.wantBody)
			}
			if !slices.Equal(store.ended, tt.wantEnded) {
				t.Errorf("ended = %v, want %v", store.ended, tt.wantEnded)
			}
		})
	}
}

func TestEndStageNotFound(t *testing.T) {
	srv := newTestServer(t, &fakeStore{mixtape: pickingMixtape(db.BopMixtapeStatusPicking)})

	status, _ := do(t, http.MethodPost, srv.URL+"/api/v1/mixtapes/"+uuid.NewString()+"/end-stage", "")

	if status != http.StatusNotFound {
		t.Errorf("status = %d, want 404", status)
	}
}
