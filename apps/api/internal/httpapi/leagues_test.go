package httpapi

import (
	"encoding/json"
	"errors"
	"net/http"
	"slices"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jameshschuler/bop/apps/api/internal/auth"
	"github.com/jameshschuler/bop/apps/api/internal/db"
)

const testInviteCode = "K3J7Q2M9XW4TB6RZ5NHC8DFPLY"

var (
	testLeagueID = uuid.MustParse("0b6e3d1a-5c2f-4e8b-9a7d-3f1e2c4b6a8d")
	testGuest    = auth.User{ID: uuid.MustParse("9d2c4e6a-1b3f-4a5c-8e7d-2f4a6c8e0b1d"), Anonymous: true}
)

func TestCreateLeague(t *testing.T) {
	store := &fakeStore{}
	srv := newTestServer(t, store)

	status, body := do(t, http.MethodPost, srv.URL+"/api/v1/leagues", `{"name":" Friday  Bangers ","picksPerPlayer":2,"votesPerPlayer":5,"pointsPerVote":1,"podiumPoints":[3,2,1],"allowGuests":true}`)

	if status != http.StatusCreated {
		t.Fatalf("status = %d, want 201 (body %s)", status, body)
	}
	if want := `{"id":"0b6e3d1a-5c2f-4e8b-9a7d-3f1e2c4b6a8d"}`; body != want {
		t.Errorf("body = %s, want %s", body, want)
	}
	if len(store.created) != 1 {
		t.Fatalf("created %d leagues, want 1", len(store.created))
	}
	got := store.created[0]
	if got.Name != "Friday Bangers" || got.OwnerID != testUser.ID || got.PicksPerPlayer != 2 || got.VotesPerPlayer != 5 || got.PointsPerVote != 1 || !slices.Equal(got.PodiumPoints, []int32{3, 2, 1}) {
		t.Errorf("created = %+v, want Friday Bangers owned by the player, 2 songs, 5 votes, scored 1 and [3 2 1]", got)
	}
	if !got.AllowGuests {
		t.Error("AllowGuests = false, want true")
	}
	if got.InviteCode == "" {
		t.Error("invite code is empty")
	}
}

func TestCreateLeagueRejectsGuests(t *testing.T) {
	tests := []struct {
		name string
		body string
	}{
		{"valid league", `{"name":"Road Trip","picksPerPlayer":1,"votesPerPlayer":3,"pointsPerVote":1,"podiumPoints":[3,2,1]}`},
		{"bad body", `{"title":"Road Trip"}`},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			store := &fakeStore{}
			srv := newTestServerAs(t, store, testGuest)

			status, body := do(t, http.MethodPost, srv.URL+"/api/v1/leagues", tt.body)

			if status != http.StatusForbidden {
				t.Errorf("status = %d, want 403", status)
			}
			if want := `{"error":"add your email before you start a league"}`; body != want {
				t.Errorf("body = %s, want %s", body, want)
			}
			if len(store.created) != 0 {
				t.Errorf("created %d leagues, want 0", len(store.created))
			}
		})
	}
}

func TestCreateLeagueRejects(t *testing.T) {
	tests := []struct {
		name       string
		body       string
		wantStatus int
		wantBody   string
	}{
		{"blank name", `{"name":" ","picksPerPlayer":1,"votesPerPlayer":3,"pointsPerVote":1,"podiumPoints":[3,2,1]}`, http.StatusBadRequest, `{"error":"name is required"}`},
		{"no votes", `{"name":"Road Trip","picksPerPlayer":1,"pointsPerVote":1,"podiumPoints":[3,2,1]}`, http.StatusBadRequest, `{"error":"votes per player must be between 1 and 10"}`},
		{"bad podium", `{"name":"Road Trip","picksPerPlayer":1,"votesPerPlayer":3,"pointsPerVote":1,"podiumPoints":[1,2]}`, http.StatusBadRequest, `{"error":"a lower place can't get more podium points than a higher one"}`},
		{"fractional points", `{"name":"Road Trip","picksPerPlayer":1,"votesPerPlayer":3,"pointsPerVote":1.5,"podiumPoints":[3,2,1]}`, http.StatusBadRequest, `{"error":"invalid request body"}`},
		{"unknown field", `{"title":"Road Trip"}`, http.StatusBadRequest, `{"error":"invalid request body"}`},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			store := &fakeStore{}
			srv := newTestServer(t, store)

			status, body := do(t, http.MethodPost, srv.URL+"/api/v1/leagues", tt.body)

			if status != tt.wantStatus {
				t.Errorf("status = %d, want %d", status, tt.wantStatus)
			}
			if body != tt.wantBody {
				t.Errorf("body = %s, want %s", body, tt.wantBody)
			}
			if len(store.created) != 0 {
				t.Errorf("created %d leagues, want 0", len(store.created))
			}
		})
	}
}

func TestCreateLeagueStoreErrors(t *testing.T) {
	tests := []struct {
		name       string
		err        error
		wantStatus int
		wantBody   string
	}{
		{"player has no name", &pgconn.PgError{Code: "23503", ConstraintName: "leagues_owner_id_fkey"}, http.StatusConflict, `{"error":"pick a name first"}`},
		{"owner has no name", &pgconn.PgError{Code: "23503", ConstraintName: "league_players_user_id_fkey"}, http.StatusConflict, `{"error":"pick a name first"}`},
		{"other foreign key", &pgconn.PgError{Code: "23503", ConstraintName: "something_else_fkey"}, http.StatusInternalServerError, `{"error":"internal server error"}`},
		{"database down", errors.New("connection reset"), http.StatusInternalServerError, `{"error":"internal server error"}`},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			srv := newTestServer(t, &fakeStore{createErr: tt.err})

			status, body := do(t, http.MethodPost, srv.URL+"/api/v1/leagues", `{"name":"Road Trip","picksPerPlayer":1,"votesPerPlayer":3,"pointsPerVote":1,"podiumPoints":[3,2,1]}`)

			if status != tt.wantStatus {
				t.Errorf("status = %d, want %d", status, tt.wantStatus)
			}
			if body != tt.wantBody {
				t.Errorf("body = %s, want %s", body, tt.wantBody)
			}
		})
	}
}

func TestListLeagues(t *testing.T) {
	tests := []struct {
		name     string
		leagues  []db.ListLeaguesForPlayerRow
		wantBody string
	}{
		{"none", []db.ListLeaguesForPlayerRow{}, `[]`},
		{
			"one",
			[]db.ListLeaguesForPlayerRow{{ID: testLeagueID, Name: "Friday Bangers", OwnerID: testUser.ID, PlayerCount: 4}},
			`[{"id":"0b6e3d1a-5c2f-4e8b-9a7d-3f1e2c4b6a8d","name":"Friday Bangers","ownerId":"6f1c2a4e-8d3b-4c5a-9e7f-1a2b3c4d5e6f","playerCount":4}]`,
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			srv := newTestServer(t, &fakeStore{leagues: tt.leagues})

			status, body := do(t, http.MethodGet, srv.URL+"/api/v1/leagues", "")

			if status != http.StatusOK {
				t.Fatalf("status = %d, want 200 (body %s)", status, body)
			}
			if body != tt.wantBody {
				t.Errorf("body = %s, want %s", body, tt.wantBody)
			}
		})
	}
}

func TestGetLeague(t *testing.T) {
	store := &fakeStore{
		league: &db.GetLeagueForPlayerRow{
			ID: testLeagueID, Name: "Friday Bangers", OwnerID: testUser.ID,
			InviteCode: testInviteCode, PicksPerPlayer: 1, VotesPerPlayer: 3, PointsPerVote: 1, PodiumPoints: []int32{3, 2, 1}, AllowGuests: true,
			Players:  json.RawMessage(`[{"userId":"6f1c2a4e-8d3b-4c5a-9e7f-1a2b3c4d5e6f","displayName":"Sam","joinedAt":"2026-12-01T18:30:00+00:00"}]`),
			Mixtapes: json.RawMessage(`[{"id":"5a8c1e3f-7b2d-4f6a-9c1e-3b5d7f9a1c3e","theme":"Road trip","picksCloseAt":"2026-12-20T20:00:00+00:00","votesCloseAt":"2026-12-22T20:00:00+00:00","status":"picking"}]`),
		},
	}
	srv := newTestServer(t, store)

	status, body := do(t, http.MethodGet, srv.URL+"/api/v1/leagues/"+testLeagueID.String(), "")

	if status != http.StatusOK {
		t.Fatalf("status = %d, want 200 (body %s)", status, body)
	}
	want := `{"id":"0b6e3d1a-5c2f-4e8b-9a7d-3f1e2c4b6a8d","name":"Friday Bangers","ownerId":"6f1c2a4e-8d3b-4c5a-9e7f-1a2b3c4d5e6f",` +
		`"inviteCode":"K3J7Q2M9XW4TB6RZ5NHC8DFPLY","picksPerPlayer":1,"votesPerPlayer":3,"pointsPerVote":1,"podiumPoints":[3,2,1],"allowGuests":true,` +
		`"players":[{"userId":"6f1c2a4e-8d3b-4c5a-9e7f-1a2b3c4d5e6f","displayName":"Sam","joinedAt":"2026-12-01T18:30:00+00:00"}],` +
		`"mixtapes":[{"id":"5a8c1e3f-7b2d-4f6a-9c1e-3b5d7f9a1c3e","theme":"Road trip","picksCloseAt":"2026-12-20T20:00:00+00:00","votesCloseAt":"2026-12-22T20:00:00+00:00","status":"picking"}],"hasMixtapeToScore":false}`
	if body != want {
		t.Errorf("body = %s, want %s", body, want)
	}
}

func TestGetLeagueScoresClosedMixtapes(t *testing.T) {
	store := &fakeStore{
		league:  &db.GetLeagueForPlayerRow{ID: testLeagueID, Players: json.RawMessage(`[]`), Mixtapes: json.RawMessage(`[]`), HasMixtapeToScore: true},
		toScore: map[uuid.UUID][]db.ListMixtapesToScoreRow{testLeagueID: {{ID: testMixtapeID, PointsPerVote: 2, PodiumPoints: []int32{3}}}},
		tallies: map[uuid.UUID][]db.ListTalliesRow{testMixtapeID: {{UserID: testUser.ID, Votes: 1, Voted: true}}},
	}
	srv := newTestServer(t, store)

	status, body := do(t, http.MethodGet, srv.URL+"/api/v1/leagues/"+testLeagueID.String(), "")

	if status != http.StatusOK {
		t.Fatalf("status = %d, want 200 (body %s)", status, body)
	}
	want := []db.AddResultParams{{MixtapeID: testMixtapeID, UserID: testUser.ID, Rank: 1, Votes: 1, Voted: true, Points: 5}}
	if !slices.Equal(store.scored[testMixtapeID], want) {
		t.Errorf("scored = %+v, want %+v", store.scored[testMixtapeID], want)
	}
}

func TestGetLeagueScoringFails(t *testing.T) {
	srv := newTestServer(t, &fakeStore{league: &db.GetLeagueForPlayerRow{ID: testLeagueID, HasMixtapeToScore: true}, scoreErr: errors.New("connection reset")})

	status, _ := do(t, http.MethodGet, srv.URL+"/api/v1/leagues/"+testLeagueID.String(), "")

	if status != http.StatusInternalServerError {
		t.Errorf("status = %d, want 500", status)
	}
}

func TestGetLeagueScoresOnlyWhenNeeded(t *testing.T) {
	toScore := map[uuid.UUID][]db.ListMixtapesToScoreRow{testLeagueID: {{ID: testMixtapeID, PodiumPoints: []int32{3}}}}
	tests := []struct {
		name       string
		league     *db.GetLeagueForPlayerRow
		wantStatus int
	}{
		{"not in the league", nil, http.StatusNotFound},
		{"nothing waiting", &db.GetLeagueForPlayerRow{ID: testLeagueID, Players: json.RawMessage(`[]`), Mixtapes: json.RawMessage(`[]`)}, http.StatusOK},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			store := &fakeStore{league: tt.league, toScore: toScore}
			srv := newTestServer(t, store)

			status, _ := do(t, http.MethodGet, srv.URL+"/api/v1/leagues/"+testLeagueID.String(), "")

			if status != tt.wantStatus {
				t.Errorf("status = %d, want %d", status, tt.wantStatus)
			}
			if len(store.scored) != 0 {
				t.Errorf("scored %d mixtapes, want 0", len(store.scored))
			}
		})
	}
}

func TestGetLeagueNotFound(t *testing.T) {
	tests := []struct {
		name string
		path string
	}{
		{"not a player in it", "/api/v1/leagues/" + uuid.NewString()},
		{"bad id", "/api/v1/leagues/friday-bangers"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			srv := newTestServer(t, &fakeStore{league: &db.GetLeagueForPlayerRow{ID: testLeagueID}})

			status, body := do(t, http.MethodGet, srv.URL+tt.path, "")

			if status != http.StatusNotFound {
				t.Errorf("status = %d, want 404", status)
			}
			if want := `{"error":"league not found"}`; body != want {
				t.Errorf("body = %s, want %s", body, want)
			}
		})
	}
}

func TestGetInvite(t *testing.T) {
	invite := &db.GetInviteRow{ID: testLeagueID, Name: "Friday Bangers", OwnerName: "Sam", PlayerCount: 4, AllowGuests: true}
	tests := []struct {
		name       string
		code       string
		wantStatus int
		wantBody   string
	}{
		{"found", testInviteCode, http.StatusOK, `{"id":"0b6e3d1a-5c2f-4e8b-9a7d-3f1e2c4b6a8d","name":"Friday Bangers","ownerName":"Sam","playerCount":4,"allowGuests":true}`},
		{"unknown code", "NOPE", http.StatusNotFound, `{"error":"invite not found"}`},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			srv := newTestServer(t, &fakeStore{invite: invite})

			status, body := do(t, http.MethodGet, srv.URL+"/api/v1/invites/"+tt.code, "")

			if status != tt.wantStatus {
				t.Errorf("status = %d, want %d", status, tt.wantStatus)
			}
			if body != tt.wantBody {
				t.Errorf("body = %s, want %s", body, tt.wantBody)
			}
		})
	}
}

func TestJoinLeague(t *testing.T) {
	store := &fakeStore{invite: &db.GetInviteRow{ID: testLeagueID, AllowGuests: false}}
	srv := newTestServer(t, store)

	status, body := do(t, http.MethodPost, srv.URL+"/api/v1/invites/"+testInviteCode+"/join", "")

	if status != http.StatusOK {
		t.Fatalf("status = %d, want 200 (body %s)", status, body)
	}
	if want := `{"id":"0b6e3d1a-5c2f-4e8b-9a7d-3f1e2c4b6a8d"}`; body != want {
		t.Errorf("body = %s, want %s", body, want)
	}
	if want := []db.AddLeaguePlayerParams{{LeagueID: testLeagueID, UserID: testUser.ID}}; !slices.Equal(store.joined, want) {
		t.Errorf("joined = %+v, want %+v", store.joined, want)
	}
}

func TestJoinLeagueAsGuest(t *testing.T) {
	tests := []struct {
		name        string
		allowGuests bool
		wantStatus  int
		wantBody    string
		wantJoined  int
	}{
		{"league allows guests", true, http.StatusOK, `{"id":"0b6e3d1a-5c2f-4e8b-9a7d-3f1e2c4b6a8d"}`, 1},
		{"league needs an email", false, http.StatusForbidden, `{"error":"add your email to join this league"}`, 0},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			store := &fakeStore{invite: &db.GetInviteRow{ID: testLeagueID, AllowGuests: tt.allowGuests}}
			srv := newTestServerAs(t, store, testGuest)

			status, body := do(t, http.MethodPost, srv.URL+"/api/v1/invites/"+testInviteCode+"/join", "")

			if status != tt.wantStatus {
				t.Errorf("status = %d, want %d", status, tt.wantStatus)
			}
			if body != tt.wantBody {
				t.Errorf("body = %s, want %s", body, tt.wantBody)
			}
			if len(store.joined) != tt.wantJoined {
				t.Errorf("joined %d times, want %d", len(store.joined), tt.wantJoined)
			}
		})
	}
}

func TestJoinLeagueFails(t *testing.T) {
	tests := []struct {
		name       string
		code       string
		inviteErr  error
		joinErr    error
		wantStatus int
		wantBody   string
	}{
		{"unknown code", "NOPE", nil, nil, http.StatusNotFound, `{"error":"invite not found"}`},
		{"invite lookup fails", testInviteCode, errors.New("connection reset"), nil, http.StatusInternalServerError, `{"error":"internal server error"}`},
		{"player has no name", testInviteCode, nil, &pgconn.PgError{Code: "23503", ConstraintName: "league_players_user_id_fkey"}, http.StatusConflict, `{"error":"pick a name first"}`},
		{"database down", testInviteCode, nil, errors.New("connection reset"), http.StatusInternalServerError, `{"error":"internal server error"}`},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			srv := newTestServer(t, &fakeStore{invite: &db.GetInviteRow{ID: testLeagueID}, inviteErr: tt.inviteErr, joinErr: tt.joinErr})

			status, body := do(t, http.MethodPost, srv.URL+"/api/v1/invites/"+tt.code+"/join", "")

			if status != tt.wantStatus {
				t.Errorf("status = %d, want %d", status, tt.wantStatus)
			}
			if body != tt.wantBody {
				t.Errorf("body = %s, want %s", body, tt.wantBody)
			}
		})
	}
}
