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
	"github.com/jameshschuler/bop/apps/api/internal/applemusic"
	"github.com/jameshschuler/bop/apps/api/internal/auth"
	"github.com/jameshschuler/bop/apps/api/internal/db"
)

const allowedOrigin = "http://localhost:3100"

var testAvatarVersion = uuid.MustParse("3b8f2c1d-9a4e-4f6b-8c2d-7e1a5b9c0d3f")

var testUser = auth.User{ID: uuid.MustParse("6f1c2a4e-8d3b-4c5a-9e7f-1a2b3c4d5e6f")}

type fakeStore struct {
	names   map[uuid.UUID]string
	saveErr error

	avatars   map[uuid.UUID]db.SetAvatarParams
	avatarErr error
	stats     db.GetPlayerStatsRow
	statsErr  error

	created   []db.CreateClubParams
	createErr error
	clubs     []db.ListClubsForPlayerRow
	club      *db.GetClubForPlayerRow
	invite    *db.GetInviteRow
	inviteErr error
	joined    []db.AddClubPlayerParams
	joinErr   error

	mixStart     *db.GetMixStartRow
	mixes        []db.CreateMixParams
	mix          *db.GetMixForPlayerRow
	picks        []db.AddPickParams
	pickErr      error
	removed      []db.RemovePickParams
	ended        []string
	endedNothing bool
	voteTargets  map[uuid.UUID]db.GetVoteTargetRow
	voteRefused  bool
	votes        []db.AddVoteParams
	unvotes      []db.RemoveVoteParams
	mixErr       error

	toScore map[uuid.UUID][]db.ListMixesToScoreRow

	clubOwner    *uuid.UUID
	clubUpdates  []db.UpdateClubParams
	deletedClubs []uuid.UUID
	mixUpdates   []db.UpdateMixParams
	mixMovedOn   bool
	deletedMixes []uuid.UUID
	tallies      map[uuid.UUID][]db.ListTalliesRow
	scored       map[uuid.UUID][]db.AddResultParams
	scoreErr     error
}

func (f *fakeStore) ListMixesToScore(_ context.Context, clubID uuid.UUID) ([]db.ListMixesToScoreRow, error) {
	if f.scoreErr != nil {
		return nil, f.scoreErr
	}
	return f.toScore[clubID], nil
}

func (f *fakeStore) ScoreMix(_ context.Context, m db.ListMixesToScoreRow, score func(db.ListMixesToScoreRow, []db.ListTalliesRow) []db.AddResultParams) (bool, error) {
	if _, ok := f.scored[m.ID]; ok {
		return false, nil
	}
	if f.scored == nil {
		f.scored = map[uuid.UUID][]db.AddResultParams{}
	}
	f.scored[m.ID] = score(m, f.tallies[m.ID])
	if f.mix != nil && f.mix.ID == m.ID {
		f.mix.Status = db.BopMixStatusDone
	}
	return true, nil
}

func (f *fakeStore) GetVoteTarget(_ context.Context, arg db.GetVoteTargetParams) (db.GetVoteTargetRow, error) {
	target, ok := f.voteTargets[arg.PickID]
	if !ok {
		return db.GetVoteTargetRow{}, pgx.ErrNoRows
	}
	return target, nil
}

func (f *fakeStore) AddVote(_ context.Context, arg db.AddVoteParams) (int64, error) {
	if f.voteRefused {
		return 0, nil
	}
	f.votes = append(f.votes, arg)
	return 1, nil
}

func (f *fakeStore) RemoveVote(_ context.Context, arg db.RemoveVoteParams) error {
	f.unvotes = append(f.unvotes, arg)
	return nil
}

func (f *fakeStore) EndPicking(context.Context, uuid.UUID) (int64, error) {
	return f.end("picking")
}

func (f *fakeStore) EndVoting(context.Context, uuid.UUID) (int64, error) {
	return f.end("voting")
}

func (f *fakeStore) end(stage string) (int64, error) {
	if f.endedNothing {
		return 0, nil
	}
	f.ended = append(f.ended, stage)
	return 1, nil
}

func (f *fakeStore) GetMixStart(_ context.Context, arg db.GetMixStartParams) (db.GetMixStartRow, error) {
	if f.mixStart == nil || arg.ClubID != testClubID {
		return db.GetMixStartRow{}, pgx.ErrNoRows
	}
	return *f.mixStart, nil
}

func (f *fakeStore) CreateMix(_ context.Context, arg db.CreateMixParams) (uuid.UUID, error) {
	if f.mixErr != nil {
		return uuid.Nil, f.mixErr
	}
	f.mixes = append(f.mixes, arg)
	return testMixID, nil
}

func (f *fakeStore) GetMixForPlayer(_ context.Context, arg db.GetMixForPlayerParams) (db.GetMixForPlayerRow, error) {
	if f.mix == nil || f.mix.ID != arg.ID {
		return db.GetMixForPlayerRow{}, pgx.ErrNoRows
	}
	return *f.mix, nil
}

func (f *fakeStore) AddPick(_ context.Context, arg db.AddPickParams) (db.AddPickRow, error) {
	if f.pickErr != nil {
		return db.AddPickRow{}, f.pickErr
	}
	f.picks = append(f.picks, arg)
	return db.AddPickRow{ID: testPickID, AppleMusicID: arg.AppleMusicID, Title: arg.Title, Artist: arg.Artist, ArtworkURL: arg.ArtworkURL, PreviewURL: arg.PreviewURL}, nil
}

func (f *fakeStore) RemovePick(_ context.Context, arg db.RemovePickParams) (int64, error) {
	if arg.ID != testPickID {
		return 0, nil
	}
	f.removed = append(f.removed, arg)
	return 1, nil
}

type fakeSongs struct {
	songs map[string]applemusic.Song
	err   error
}

func (f fakeSongs) Search(context.Context, string) ([]applemusic.Song, error) {
	if f.err != nil {
		return nil, f.err
	}
	songs := []applemusic.Song{}
	for _, song := range f.songs {
		songs = append(songs, song)
	}
	return songs, nil
}

func (f fakeSongs) Song(_ context.Context, id string) (applemusic.Song, error) {
	if f.err != nil {
		return applemusic.Song{}, f.err
	}
	song, ok := f.songs[id]
	if !ok {
		return applemusic.Song{}, applemusic.ErrNotFound
	}
	return song, nil
}

func (f *fakeStore) GetPlayer(_ context.Context, userID uuid.UUID) (db.GetPlayerRow, error) {
	name, ok := f.names[userID]
	if !ok {
		return db.GetPlayerRow{}, pgx.ErrNoRows
	}
	return db.GetPlayerRow{DisplayName: name, AvatarURL: f.avatarURL(userID)}, nil
}

func (f *fakeStore) SetPlayerName(_ context.Context, arg db.SetPlayerNameParams) (db.SetPlayerNameRow, error) {
	if f.saveErr != nil {
		return db.SetPlayerNameRow{}, f.saveErr
	}
	if f.names == nil {
		f.names = map[uuid.UUID]string{}
	}
	f.names[arg.UserID] = arg.DisplayName
	return db.SetPlayerNameRow{DisplayName: arg.DisplayName, AvatarURL: f.avatarURL(arg.UserID)}, nil
}

func (f *fakeStore) GetPlayerStats(context.Context, uuid.UUID) (db.GetPlayerStatsRow, error) {
	return f.stats, f.statsErr
}

func (f *fakeStore) avatarURL(userID uuid.UUID) string {
	if _, ok := f.avatars[userID]; !ok {
		return ""
	}
	return "/api/v1/avatars/" + userID.String() + "?v=" + testAvatarVersion.String()
}

func (f *fakeStore) SetAvatar(_ context.Context, arg db.SetAvatarParams) (string, error) {
	if f.avatarErr != nil {
		return "", f.avatarErr
	}
	if f.avatars == nil {
		f.avatars = map[uuid.UUID]db.SetAvatarParams{}
	}
	f.avatars[arg.UserID] = arg
	return f.avatarURL(arg.UserID), nil
}

func (f *fakeStore) GetAvatar(_ context.Context, userID uuid.UUID) (db.GetAvatarRow, error) {
	saved, ok := f.avatars[userID]
	if !ok {
		return db.GetAvatarRow{}, pgx.ErrNoRows
	}
	return db.GetAvatarRow{Image: saved.Image, ContentType: saved.ContentType, Version: testAvatarVersion}, nil
}

func (f *fakeStore) DeleteAvatar(_ context.Context, userID uuid.UUID) error {
	delete(f.avatars, userID)
	return nil
}

type fakeGravatars struct {
	image []byte
	err   error
}

func (f fakeGravatars) Image(context.Context, string) ([]byte, error) {
	return f.image, f.err
}

func (f *fakeStore) CreateClub(_ context.Context, arg db.CreateClubParams) (uuid.UUID, error) {
	if f.createErr != nil {
		return uuid.Nil, f.createErr
	}
	f.created = append(f.created, arg)
	return testClubID, nil
}

func (f *fakeStore) ListClubsForPlayer(context.Context, uuid.UUID) ([]db.ListClubsForPlayerRow, error) {
	return f.clubs, nil
}

func (f *fakeStore) GetClubForPlayer(_ context.Context, arg db.GetClubForPlayerParams) (db.GetClubForPlayerRow, error) {
	if f.club == nil || f.club.ID != arg.ID || arg.UserID != testUser.ID {
		return db.GetClubForPlayerRow{}, pgx.ErrNoRows
	}
	return *f.club, nil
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

func (f *fakeStore) AddClubPlayer(_ context.Context, arg db.AddClubPlayerParams) error {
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

func newTestServerWith(t *testing.T, store *fakeStore, songs fakeSongs, user auth.User) *httptest.Server {
	t.Helper()
	return newServer(t, store, songs, fakeGravatars{}, user)
}

func newServer(t *testing.T, store *fakeStore, songs fakeSongs, gravatars fakeGravatars, user auth.User) *httptest.Server {
	t.Helper()
	srv := httptest.NewServer(NewHandler(store, songs, gravatars, signedInAs(user), []string{allowedOrigin}))
	t.Cleanup(srv.Close)
	return srv
}

func newTestServerAs(t *testing.T, store *fakeStore, user auth.User) *httptest.Server {
	t.Helper()
	return newTestServerWith(t, store, fakeSongs{songs: testSongs}, user)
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
	return doRequest(t, req)
}

func doRequest(t *testing.T, req *http.Request) (int, string) {
	t.Helper()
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
	srv := httptest.NewServer(NewHandler(&fakeStore{}, fakeSongs{}, fakeGravatars{}, reject, []string{allowedOrigin}))
	t.Cleanup(srv.Close)

	tests := []struct {
		method     string
		path       string
		wantStatus int
	}{
		{http.MethodGet, "/api/v1/me", http.StatusUnauthorized},
		{http.MethodGet, "/api/v1/clubs", http.StatusUnauthorized},
		{http.MethodGet, "/api/v1/songs?q=mgmt", http.StatusUnauthorized},
		{http.MethodGet, "/api/v1/mixes/" + testMixID.String(), http.StatusUnauthorized},
		{http.MethodPost, "/api/v1/invites/" + testInviteCode + "/join", http.StatusUnauthorized},
		{http.MethodGet, "/api/v1/invites/" + testInviteCode, http.StatusNotFound},
		{http.MethodGet, "/api/v1/me/stats", http.StatusUnauthorized},
		{http.MethodPut, "/api/v1/me/avatar", http.StatusUnauthorized},
		{http.MethodPost, "/api/v1/me/avatar/gravatar", http.StatusUnauthorized},
		{http.MethodDelete, "/api/v1/me/avatar", http.StatusUnauthorized},
		{http.MethodGet, "/api/v1/avatars/" + testUser.ID.String(), http.StatusNotFound},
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

func (f *fakeStore) GetClubOwner(_ context.Context, arg db.GetClubOwnerParams) (uuid.UUID, error) {
	if f.clubOwner == nil || arg.ID != testClubID {
		return uuid.Nil, pgx.ErrNoRows
	}
	return *f.clubOwner, nil
}

func (f *fakeStore) UpdateClub(_ context.Context, arg db.UpdateClubParams) error {
	f.clubUpdates = append(f.clubUpdates, arg)
	return nil
}

func (f *fakeStore) DeleteClub(_ context.Context, id uuid.UUID) error {
	f.deletedClubs = append(f.deletedClubs, id)
	return nil
}

func (f *fakeStore) UpdateMix(_ context.Context, arg db.UpdateMixParams) (int64, error) {
	if f.mixMovedOn {
		return 0, nil
	}
	f.mixUpdates = append(f.mixUpdates, arg)
	return 1, nil
}

func (f *fakeStore) DeleteMix(_ context.Context, id uuid.UUID) error {
	f.deletedMixes = append(f.deletedMixes, id)
	return nil
}
