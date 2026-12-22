package db_test

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"reflect"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/jameshschuler/bop/apps/api/internal/db"
	"github.com/jameshschuler/bop/apps/api/internal/mix"
)

// These tests run against a throwaway Postgres with the migrations applied, as bop_api like the API.
// The admin login only adds users to auth.users. CI sets both URLs in the migrations job; without them
// the tests are skipped.

const racers = 8

type testDB struct {
	store *db.Store
	pool  *pgxpool.Pool
	admin *pgxpool.Pool
}

func newTestDB(t *testing.T) testDB {
	t.Helper()
	url, adminURL := os.Getenv("BOP_TEST_DATABASE_URL"), os.Getenv("BOP_TEST_ADMIN_DATABASE_URL")
	if url == "" || adminURL == "" {
		t.Skip("BOP_TEST_DATABASE_URL and BOP_TEST_ADMIN_DATABASE_URL are not set")
	}
	admin, err := pgxpool.New(context.Background(), adminURL)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(admin.Close)
	config, err := pgxpool.ParseConfig(url)
	if err != nil {
		t.Fatal(err)
	}
	config.MaxConns = racers
	config.MinConns = racers
	pool, err := pgxpool.NewWithConfig(context.Background(), config)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)
	if err := pool.Ping(context.Background()); err != nil {
		t.Fatal(err)
	}
	return testDB{store: db.NewStore(pool), pool: pool, admin: admin}
}

func (d testDB) scan(t *testing.T, dest any, sql string, args ...any) {
	t.Helper()
	if err := d.pool.QueryRow(context.Background(), sql, args...).Scan(dest); err != nil {
		t.Fatal(err)
	}
}

func (d testDB) newPlayer(t *testing.T, name string) uuid.UUID {
	t.Helper()
	var id uuid.UUID
	if err := d.admin.QueryRow(context.Background(), "insert into auth.users default values returning id").Scan(&id); err != nil {
		t.Fatal(err)
	}
	d.scan(t, &id, "insert into bop.players (user_id, display_name) values ($1, $2) returning user_id", id, name)
	return id
}

// newClub makes a club owned by the first player, with every player in it, and one song per
// player and one vote each.
func (d testDB) newClub(t *testing.T, players ...uuid.UUID) uuid.UUID {
	t.Helper()
	var id uuid.UUID
	d.scan(t, &id, `insert into bop.clubs (name, owner_id, invite_code, picks_per_player, votes_per_player, points_per_vote, podium_points)
		values ('Friday Bangers', $1, $2, 1, 1, 1, '{3,2,1}') returning id`, players[0], uuid.NewString())
	for _, player := range players {
		if _, err := d.pool.Exec(context.Background(), "insert into bop.club_players (club_id, user_id) values ($1, $2)", id, player); err != nil {
			t.Fatal(err)
		}
	}
	return id
}

func (d testDB) newMix(t *testing.T, club uuid.UUID, picksIn, votesIn time.Duration) uuid.UUID {
	t.Helper()
	now := time.Now()
	id, err := d.store.Queries.CreateMix(context.Background(), db.CreateMixParams{
		ClubID: club, Theme: "Songs for a road trip", PicksCloseAt: now.Add(picksIn), VotesCloseAt: now.Add(votesIn),
	})
	if err != nil {
		t.Fatal(err)
	}
	return id
}

func (d testDB) newPick(t *testing.T, mix, player uuid.UUID) uuid.UUID {
	t.Helper()
	var id uuid.UUID
	d.scan(t, &id, `insert into bop.picks (mix_id, user_id, apple_music_id, title, artist)
		values ($1, $2, $3, 'Time to Pretend', 'MGMT') returning id`, mix, player, uuid.NewString())
	return id
}

func (d testDB) vote(t *testing.T, mix, voter, pick uuid.UUID) {
	t.Helper()
	if _, err := d.pool.Exec(context.Background(), "insert into bop.votes (mix_id, voter_id, pick_id) values ($1, $2, $3)", mix, voter, pick); err != nil {
		t.Fatal(err)
	}
}

// race starts fn from several goroutines at the same moment and counts how many succeeded. Any error
// other than the refusal it expects fails the test.
func race(t *testing.T, refused func(error) bool, fn func(i int) (bool, error)) int {
	t.Helper()
	var (
		wg    sync.WaitGroup
		mu    sync.Mutex
		wins  int
		errs  []error
		ready sync.WaitGroup
	)
	start := make(chan struct{})
	ready.Add(racers)
	for i := range racers {
		wg.Go(func() {
			ready.Done()
			<-start
			won, err := fn(i)
			mu.Lock()
			defer mu.Unlock()
			switch {
			case err != nil && !refused(err):
				errs = append(errs, err)
			case won:
				wins++
			}
		})
	}
	ready.Wait()
	close(start)
	wg.Wait()
	if err := errors.Join(errs...); err != nil {
		t.Fatal(err)
	}
	return wins
}

func isNoRows(err error) bool {
	return errors.Is(err, pgx.ErrNoRows)
}

func TestCreateMixStartsOneAtATime(t *testing.T) {
	d := newTestDB(t)
	club := d.newClub(t, d.newPlayer(t, "Ana"))
	now := time.Now()

	wins := race(t, isNoRows, func(i int) (bool, error) {
		_, err := d.store.CreateMix(context.Background(), db.CreateMixParams{
			ClubID: club, Theme: fmt.Sprintf("Theme %d", i), PicksCloseAt: now.Add(time.Hour), VotesCloseAt: now.Add(2 * time.Hour),
		})
		return err == nil, err
	})

	if wins != 1 {
		t.Errorf("started %d mixes, want 1", wins)
	}
}

func TestAddPickKeepsTheLimit(t *testing.T) {
	d := newTestDB(t)
	ana := d.newPlayer(t, "Ana")
	mix := d.newMix(t, d.newClub(t, ana), time.Hour, 2*time.Hour)

	wins := race(t, isNoRows, func(i int) (bool, error) {
		_, err := d.store.AddPick(context.Background(), db.AddPickParams{
			MixID: mix, UserID: ana, AppleMusicID: fmt.Sprint(1440833098 + i), Title: "Kids", Artist: "MGMT", PicksPerPlayer: 1,
		})
		return err == nil, err
	})

	if wins != 1 {
		t.Errorf("saved %d picks, want 1", wins)
	}
}

func TestAddVoteKeepsTheLimit(t *testing.T) {
	d := newTestDB(t)
	ana := d.newPlayer(t, "Ana")
	players := []uuid.UUID{ana}
	for i := range racers {
		players = append(players, d.newPlayer(t, fmt.Sprintf("Player %d", i)))
	}
	mix := d.newMix(t, d.newClub(t, players...), time.Hour, 2*time.Hour)
	picks := make([]uuid.UUID, racers)
	for i := range racers {
		picks[i] = d.newPick(t, mix, players[i+1])
	}
	d.newPick(t, mix, ana)
	if _, err := d.store.EndPicking(context.Background(), mix); err != nil {
		t.Fatal(err)
	}

	wins := race(t, isNoRows, func(i int) (bool, error) {
		added, err := d.store.AddVote(context.Background(), db.AddVoteParams{MixID: mix, VoterID: ana, PickID: picks[i]})
		return added == 1, err
	})

	if wins != 1 {
		t.Errorf("saved %d votes, want 1", wins)
	}
}

func TestListTallies(t *testing.T) {
	d := newTestDB(t)
	ana, bo, cy := d.newPlayer(t, "Ana"), d.newPlayer(t, "Bo"), d.newPlayer(t, "Cy")
	mix := d.newMix(t, d.newClub(t, ana, bo, cy), time.Hour, 2*time.Hour)
	anaPick, boPick := d.newPick(t, mix, ana), d.newPick(t, mix, bo)
	d.newPick(t, mix, cy)
	d.vote(t, mix, bo, anaPick)
	d.vote(t, mix, cy, anaPick)
	d.vote(t, mix, ana, boPick)

	tallies, err := d.store.ListTallies(context.Background(), mix)
	if err != nil {
		t.Fatal(err)
	}

	got := map[uuid.UUID]db.ListTalliesRow{}
	for _, tally := range tallies {
		got[tally.UserID] = tally
	}
	want := map[uuid.UUID]db.ListTalliesRow{
		ana: {UserID: ana, Votes: 2, Voted: true},
		bo:  {UserID: bo, Votes: 1, Voted: true},
		cy:  {UserID: cy, Votes: 0, Voted: true},
	}
	if len(got) != len(want) {
		t.Fatalf("tallies = %+v, want %+v", tallies, want)
	}
	for user, tally := range want {
		if got[user] != tally {
			t.Errorf("tally for %s = %+v, want %+v", user, got[user], tally)
		}
	}
}

func scoringRow(mixID uuid.UUID) db.ListMixesToScoreRow {
	return db.ListMixesToScoreRow{ID: mixID, PointsPerVote: 1, PodiumPoints: []int32{3, 2, 1}}
}

func TestScoreMixOnce(t *testing.T) {
	d := newTestDB(t)
	ana, bo := d.newPlayer(t, "Ana"), d.newPlayer(t, "Bo")
	closed := d.newMix(t, d.newClub(t, ana, bo), -2*time.Hour, -time.Hour)
	d.vote(t, closed, bo, d.newPick(t, closed, ana))

	scored := race(t, func(error) bool { return false }, func(int) (bool, error) {
		return d.store.ScoreMix(context.Background(), scoringRow(closed), mix.Score)
	})

	if scored != 1 {
		t.Errorf("scored %d times, want 1", scored)
	}
	var rows int
	d.scan(t, &rows, "select count(*) from bop.mix_results where mix_id = $1", closed)
	if rows != 1 {
		t.Errorf("results rows = %d, want 1", rows)
	}
	var status string
	d.scan(t, &status, "select bop.mix_status_now(picks_close_at, votes_close_at, scored_at)::text from bop.mixes where id = $1", closed)
	if status != "done" {
		t.Errorf("status = %s, want done", status)
	}
}

func TestScoreMixWaitsForVotingToClose(t *testing.T) {
	d := newTestDB(t)
	ana := d.newPlayer(t, "Ana")
	open := d.newMix(t, d.newClub(t, ana), -time.Hour, time.Hour)
	d.newPick(t, open, ana)

	scored, err := d.store.ScoreMix(context.Background(), scoringRow(open), mix.Score)

	if err != nil || scored {
		t.Fatalf("ScoreMix() = %v, %v, want false, nil", scored, err)
	}
	var rows int
	d.scan(t, &rows, "select count(*) from bop.mix_results where mix_id = $1", open)
	if rows != 0 {
		t.Errorf("results rows = %d, want 0", rows)
	}
}

func TestScoreMixCountsAVoteSavedWhileItWaits(t *testing.T) {
	d := newTestDB(t)
	ana, bo := d.newPlayer(t, "Ana"), d.newPlayer(t, "Bo")
	closed := d.newMix(t, d.newClub(t, ana, bo), -2*time.Hour, -time.Hour)
	anaPick := d.newPick(t, closed, ana)
	d.newPick(t, closed, bo)
	ctx := context.Background()
	tx, err := d.pool.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = tx.Rollback(ctx) }()
	if _, err := tx.Exec(ctx, "select id from bop.mixes where id = $1 for no key update", closed); err != nil {
		t.Fatal(err)
	}
	if _, err := tx.Exec(ctx, "insert into bop.votes (mix_id, voter_id, pick_id) values ($1, $2, $3)", closed, bo, anaPick); err != nil {
		t.Fatal(err)
	}

	done := make(chan error, 1)
	go func() {
		_, err := d.store.ScoreMix(ctx, scoringRow(closed), mix.Score)
		done <- err
	}()
	time.Sleep(200 * time.Millisecond)
	if err := tx.Commit(ctx); err != nil {
		t.Fatal(err)
	}
	if err := <-done; err != nil {
		t.Fatal(err)
	}

	var votes int
	d.scan(t, &votes, "select votes from bop.mix_results where mix_id = $1 and user_id = $2", closed, ana)
	if votes != 1 {
		t.Errorf("Ana's votes = %d, want 1", votes)
	}
}

func TestResultsAndStandings(t *testing.T) {
	d := newTestDB(t)
	ana, bo, cy := d.newPlayer(t, "Ana"), d.newPlayer(t, "Bo"), d.newPlayer(t, "Cy")
	clubID := d.newClub(t, ana, bo, cy)
	mixID := d.newMix(t, clubID, -2*time.Hour, -time.Hour)
	anaPick, boPick := d.newPick(t, mixID, ana), d.newPick(t, mixID, bo)
	d.vote(t, mixID, bo, anaPick)
	d.vote(t, mixID, cy, anaPick)
	d.vote(t, mixID, ana, boPick)
	if _, err := d.store.ScoreMix(context.Background(), scoringRow(mixID), mix.Score); err != nil {
		t.Fatal(err)
	}

	found, err := d.store.GetMixForPlayer(context.Background(), db.GetMixForPlayerParams{ID: mixID, UserID: cy})
	if err != nil {
		t.Fatal(err)
	}
	var results []struct {
		DisplayName string
		Rank        int
		Votes       int
		Points      int
		Picks       []struct {
			ID    uuid.UUID
			Votes int
		}
	}
	if err := json.Unmarshal(found.Results, &results); err != nil {
		t.Fatal(err)
	}
	if found.Status != db.BopMixStatusDone || len(results) != 2 {
		t.Fatalf("status = %s, results = %+v, want done with 2 results", found.Status, results)
	}
	if r := results[0]; r.DisplayName != "Ana" || r.Rank != 1 || r.Votes != 2 || r.Points != 5 || len(r.Picks) != 1 || r.Picks[0].ID != anaPick || r.Picks[0].Votes != 2 {
		t.Errorf("first result = %+v, want Ana first with 5 points and her pick's 2 votes", r)
	}
	if r := results[1]; r.DisplayName != "Bo" || r.Rank != 2 || r.Points != 3 {
		t.Errorf("second result = %+v, want Bo second with 3 points", r)
	}

	club, err := d.store.GetClubForPlayer(context.Background(), db.GetClubForPlayerParams{ID: clubID, UserID: ana})
	if err != nil {
		t.Fatal(err)
	}
	type standing struct {
		DisplayName string
		Rank        int
		Points      int
		Votes       int
		Wins        int
		MixesPlayed int
	}
	var standings []standing
	if err := json.Unmarshal(club.Players, &standings); err != nil {
		t.Fatal(err)
	}
	want := []standing{{"Ana", 1, 5, 2, 1, 1}, {"Bo", 2, 3, 1, 0, 1}, {"Cy", 3, 0, 0, 0, 0}}
	if !slices.Equal(standings, want) {
		t.Errorf("standings = %+v, want %+v", standings, want)
	}

	clubs, err := d.store.ListClubsForPlayer(context.Background(), bo)
	if err != nil {
		t.Fatal(err)
	}
	if len(clubs) != 1 || clubs[0].MyRank != 2 || clubs[0].MyPoints != 3 || clubs[0].MixCount != 1 || clubs[0].ScoredMixCount != 1 {
		t.Errorf("Bo's club list = %+v, want rank 2 with 3 points in a club with one scored mix", clubs)
	}
}

func TestListMixesToScore(t *testing.T) {
	d := newTestDB(t)
	ana := d.newPlayer(t, "Ana")
	clubID, otherClubID := d.newClub(t, ana), d.newClub(t, ana)
	scored := d.newMix(t, clubID, -4*time.Hour, -3*time.Hour)
	if _, err := d.store.ScoreMix(context.Background(), scoringRow(scored), mix.Score); err != nil {
		t.Fatal(err)
	}
	closed := d.newMix(t, clubID, -2*time.Hour, -time.Hour)
	d.newMix(t, otherClubID, -2*time.Hour, -time.Hour)

	due, err := d.store.ListMixesToScore(context.Background(), clubID)
	if err != nil {
		t.Fatal(err)
	}

	if len(due) != 1 || due[0].ID != closed || due[0].PointsPerVote != 1 || !slices.Equal(due[0].PodiumPoints, []int32{3, 2, 1}) {
		t.Errorf("due = %+v, want only the closed, unscored mix in this club", due)
	}
}

func TestOnlyPlayersWhoPickedCanVote(t *testing.T) {
	d := newTestDB(t)
	ana, bo, late := d.newPlayer(t, "Ana"), d.newPlayer(t, "Bo"), d.newPlayer(t, "Late")
	mixID := d.newMix(t, d.newClub(t, ana, bo, late), time.Hour, 2*time.Hour)
	anaPick := d.newPick(t, mixID, ana)
	d.newPick(t, mixID, bo)
	if _, err := d.store.EndPicking(context.Background(), mixID); err != nil {
		t.Fatal(err)
	}

	for _, tt := range []struct {
		name  string
		voter uuid.UUID
		want  int64
	}{{"picked", bo, 1}, {"didn't pick", late, 0}} {
		added, err := d.store.AddVote(context.Background(), db.AddVoteParams{MixID: mixID, VoterID: tt.voter, PickID: anaPick})
		if err != nil || added != tt.want {
			t.Errorf("%s: AddVote() = %d, %v, want %d", tt.name, added, err, tt.want)
		}
	}
}

func TestConstraintNames(t *testing.T) {
	d := newTestDB(t)
	ctx := context.Background()
	ana := d.newPlayer(t, "Ana")
	clubID := d.newClub(t, ana)
	mixID := d.newMix(t, clubID, time.Hour, 2*time.Hour)
	isrc := "USSM10703546"
	pick := db.AddPickParams{MixID: mixID, UserID: ana, AppleMusicID: "1440833098", ISRC: &isrc, Title: "Kids", Artist: "MGMT", PicksPerPlayer: 5}
	if _, err := d.store.AddPick(ctx, pick); err != nil {
		t.Fatal(err)
	}
	stranger := uuid.New()

	tests := []struct {
		name       string
		constraint string
		run        func() error
	}{
		{"avatar before picking a name", db.AvatarPlayerKey, func() error {
			_, err := d.store.SetAvatar(ctx, db.SetAvatarParams{UserID: stranger, Image: []byte{1}, ContentType: "image/png", Source: "upload"})
			return err
		}},
		{"club owner who isn't a player", db.ClubOwnerKey, func() error {
			_, err := d.store.CreateClub(ctx, db.CreateClubParams{Name: "Friday Bangers", OwnerID: stranger, InviteCode: uuid.NewString(), PicksPerPlayer: 1, VotesPerPlayer: 1, PodiumPoints: []int32{3}})
			return err
		}},
		{"joining before picking a name", db.ClubPlayerUserKey, func() error {
			return d.store.AddClubPlayer(ctx, db.AddClubPlayerParams{ClubID: clubID, UserID: stranger})
		}},
		{"same song", db.PickSongKey, func() error {
			_, err := d.store.AddPick(ctx, db.AddPickParams{MixID: mixID, UserID: ana, AppleMusicID: pick.AppleMusicID, Title: "Kids", Artist: "MGMT", PicksPerPlayer: 5})
			return err
		}},
		{"same recording under another ID", db.PickISRCKey, func() error {
			_, err := d.store.AddPick(ctx, db.AddPickParams{MixID: mixID, UserID: ana, AppleMusicID: "1440833099", ISRC: &isrc, Title: "Kids", Artist: "MGMT", PicksPerPlayer: 5})
			return err
		}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			pgErr, ok := errors.AsType[*pgconn.PgError](tt.run())
			if !ok || pgErr.ConstraintName != tt.constraint {
				t.Errorf("error = %v, want a violation of %s", pgErr, tt.constraint)
			}
		})
	}
}

func TestMixSummaries(t *testing.T) {
	d := newTestDB(t)
	ctx := context.Background()
	ana, bo := d.newPlayer(t, "Ana"), d.newPlayer(t, "Bo")
	clubID := d.newClub(t, ana, bo)
	d.newMix(t, clubID, -2*time.Hour, -time.Hour)
	voting := d.newMix(t, clubID, -time.Hour, time.Hour)
	anaPick := d.newPick(t, voting, ana)
	d.newPick(t, voting, bo)
	d.vote(t, voting, bo, anaPick)
	emptyClub := d.newClub(t, ana)

	type summary struct {
		ID             uuid.UUID
		Status         string
		PicksPerPlayer int
		Picks          int
		Votes          int
		VotesAllowed   int
	}
	want := summary{ID: voting, Status: "voting", PicksPerPlayer: 1, Picks: 1, Votes: 1, VotesAllowed: 1}

	clubs, err := d.store.ListClubsForPlayer(ctx, bo)
	if err != nil {
		t.Fatal(err)
	}
	if len(clubs) != 1 {
		t.Fatalf("clubs = %+v, want Bo's one club", clubs)
	}
	var latest summary
	if err := json.Unmarshal(clubs[0].LatestMix, &latest); err != nil {
		t.Fatal(err)
	}
	if latest != want {
		t.Errorf("latest mix = %+v, want %+v", latest, want)
	}

	club, err := d.store.GetClubForPlayer(ctx, db.GetClubForPlayerParams{ID: clubID, UserID: ana})
	if err != nil {
		t.Fatal(err)
	}
	var mixes []summary
	if err := json.Unmarshal(club.Mixes, &mixes); err != nil {
		t.Fatal(err)
	}
	if len(mixes) != 2 || mixes[0].ID != voting || mixes[0].Votes != 0 || mixes[0].VotesAllowed != 1 || mixes[1].Status != "scoring" {
		t.Errorf("mixes = %+v, want the voting mix first with no votes from Ana, then the closed one", mixes)
	}

	anaClubs, err := d.store.ListClubsForPlayer(ctx, ana)
	if err != nil {
		t.Fatal(err)
	}
	found := false
	for _, c := range anaClubs {
		if c.ID != emptyClub {
			continue
		}
		found = true
		if c.LatestMix != nil {
			t.Errorf("latest mix for a club with no mixes = %s, want null", c.LatestMix)
		}
	}
	if !found {
		t.Errorf("Ana's clubs = %+v, want the club with no mixes in the list", anaClubs)
	}
}

func TestMixSummaryDetails(t *testing.T) {
	d := newTestDB(t)
	ctx := context.Background()
	ana, bo, cy := d.newPlayer(t, "Ana"), d.newPlayer(t, "Bo"), d.newPlayer(t, "Cy")

	picking := d.newMix(t, d.newClub(t, ana, bo, cy), time.Hour, 2*time.Hour)
	d.newPick(t, picking, ana)

	voting := d.newMix(t, d.newClub(t, ana, bo, cy), -time.Hour, time.Hour)
	anaPick := d.newPick(t, voting, ana)
	d.newPick(t, voting, bo)
	d.vote(t, voting, bo, anaPick)

	scoring := d.newMix(t, d.newClub(t, ana, bo, cy), -2*time.Hour, -time.Hour)
	d.newPick(t, scoring, bo)

	tied := d.newMix(t, d.newClub(t, ana, bo, cy), -2*time.Hour, -time.Hour)
	anaTied, boTied := d.newPick(t, tied, ana), d.newPick(t, tied, bo)
	d.vote(t, tied, bo, anaTied)
	d.vote(t, tied, ana, boTied)

	noVotes := d.newMix(t, d.newClub(t, ana, bo, cy), -2*time.Hour, -time.Hour)
	d.newPick(t, noVotes, ana)
	d.newPick(t, noVotes, bo)

	noPicks := d.newMix(t, d.newClub(t, ana, bo, cy), -2*time.Hour, -time.Hour)

	sitOut := d.newMix(t, d.newClub(t, ana, bo, cy), -2*time.Hour, -time.Hour)
	anaSitOut := d.newPick(t, sitOut, ana)
	d.newPick(t, sitOut, cy)
	d.vote(t, sitOut, cy, anaSitOut)

	for _, id := range []uuid.UUID{tied, noVotes, noPicks, sitOut} {
		if _, err := d.store.ScoreMix(ctx, scoringRow(id), mix.Score); err != nil {
			t.Fatal(err)
		}
	}

	type progress struct{ Done, Total int }
	type winner struct {
		DisplayName string
		Ties        int
		Title       string
		Artist      string
		ArtworkURL  *string
	}
	type result struct{ Rank, Points int }
	type summary struct {
		ID       uuid.UUID
		Status   string
		Progress *progress
		Winner   *winner
		MyResult *result
	}

	clubs, err := d.store.ListClubsForPlayer(ctx, bo)
	if err != nil {
		t.Fatal(err)
	}
	byID := map[uuid.UUID]summary{}
	for _, c := range clubs {
		var latest summary
		if err := json.Unmarshal(c.LatestMix, &latest); err != nil {
			t.Fatal(err)
		}
		byID[latest.ID] = latest
	}

	tests := []struct {
		name string
		id   uuid.UUID
		want summary
	}{
		{"picking counts players with all their picks", picking, summary{Status: "picking", Progress: &progress{1, 3}}},
		{"voting counts players who picked and used all their votes", voting, summary{Status: "voting", Progress: &progress{1, 2}}},
		{"scoring has no progress or winner yet", scoring, summary{Status: "scoring"}},
		{"a tie names the first winner by name, with the player's result", tied, summary{
			Status:   "done",
			Winner:   &winner{DisplayName: "Ana", Ties: 1, Title: "Time to Pretend", Artist: "MGMT"},
			MyResult: &result{Rank: 1, Points: 4},
		}},
		{"nobody getting a vote means no winner", noVotes, summary{Status: "done", MyResult: &result{Rank: 1, Points: 0}}},
		{"no picks means no winner and no result", noPicks, summary{Status: "done"}},
		{"a player who sat out has no result", sitOut, summary{
			Status: "done",
			Winner: &winner{DisplayName: "Ana", Title: "Time to Pretend", Artist: "MGMT"},
		}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := byID[tt.id]
			tt.want.ID = tt.id
			if !reflect.DeepEqual(got, tt.want) {
				gotJSON, _ := json.Marshal(got)
				wantJSON, _ := json.Marshal(tt.want)
				t.Errorf("summary = %s, want %s", gotJSON, wantJSON)
			}
		})
	}
}

func TestPickKeepsItsPreview(t *testing.T) {
	d := newTestDB(t)
	ctx := context.Background()
	ana := d.newPlayer(t, "Ana")
	mixID := d.newMix(t, d.newClub(t, ana), time.Hour, 2*time.Hour)
	preview := "https://audio-ssl.itunes.apple.com/preview.m4a"
	pick, err := d.store.AddPick(ctx, db.AddPickParams{MixID: mixID, UserID: ana, AppleMusicID: "1440833098", Title: "Kids", Artist: "MGMT", PreviewURL: &preview, PicksPerPlayer: 1})
	if err != nil {
		t.Fatal(err)
	}
	if pick.PreviewURL == nil || *pick.PreviewURL != preview {
		t.Errorf("added pick preview = %v, want %s", pick.PreviewURL, preview)
	}

	found, err := d.store.GetMixForPlayer(ctx, db.GetMixForPlayerParams{ID: mixID, UserID: ana})
	if err != nil {
		t.Fatal(err)
	}
	var picks []struct{ PreviewURL string }
	if err := json.Unmarshal(found.MyPicks, &picks); err != nil {
		t.Fatal(err)
	}
	if len(picks) != 1 || picks[0].PreviewURL != preview {
		t.Errorf("my picks = %+v, want the preview", picks)
	}
}

func TestDeleteMixTakesItsPointsOffTheStandings(t *testing.T) {
	d := newTestDB(t)
	ctx := context.Background()
	ana, bo := d.newPlayer(t, "Ana"), d.newPlayer(t, "Bo")
	clubID := d.newClub(t, ana, bo)
	mixID := d.newMix(t, clubID, -2*time.Hour, -time.Hour)
	d.vote(t, mixID, bo, d.newPick(t, mixID, ana))
	if _, err := d.store.ScoreMix(ctx, scoringRow(mixID), mix.Score); err != nil {
		t.Fatal(err)
	}

	if err := d.store.DeleteMix(ctx, mixID); err != nil {
		t.Fatal(err)
	}

	clubs, err := d.store.ListClubsForPlayer(ctx, ana)
	if err != nil {
		t.Fatal(err)
	}
	if len(clubs) != 1 || clubs[0].MyPoints != 0 || clubs[0].MixCount != 0 {
		t.Errorf("club = %+v, want no mixes and no points", clubs)
	}
	var picks int
	d.scan(t, &picks, "select count(*) from bop.picks where mix_id = $1", mixID)
	if picks != 0 {
		t.Errorf("picks left = %d, want 0", picks)
	}
}

func TestDeleteClubRemovesEverything(t *testing.T) {
	d := newTestDB(t)
	ctx := context.Background()
	ana := d.newPlayer(t, "Ana")
	clubID := d.newClub(t, ana)
	mixID := d.newMix(t, clubID, time.Hour, 2*time.Hour)
	d.newPick(t, mixID, ana)

	if err := d.store.DeleteClub(ctx, clubID); err != nil {
		t.Fatal(err)
	}

	var left int
	d.scan(t, &left, "select (select count(*) from bop.clubs where id = $1) + (select count(*) from bop.mixes where club_id = $1) + (select count(*) from bop.club_players where club_id = $1)", clubID)
	if left != 0 {
		t.Errorf("rows left = %d, want 0", left)
	}
}

func TestUpdateMixOnlyInTheExpectedStage(t *testing.T) {
	d := newTestDB(t)
	ctx := context.Background()
	ana := d.newPlayer(t, "Ana")
	mixID := d.newMix(t, d.newClub(t, ana), time.Hour, 2*time.Hour)
	now := time.Now()
	edit := db.UpdateMixParams{ID: mixID, Theme: "Longer road trip", PicksCloseAt: now.Add(3 * time.Hour), VotesCloseAt: now.Add(5 * time.Hour)}

	for _, tt := range []struct {
		status db.MixStatus
		want   int64
	}{{db.BopMixStatusVoting, 0}, {db.BopMixStatusPicking, 1}} {
		edit.Status = tt.status
		updated, err := d.store.UpdateMix(ctx, edit)
		if err != nil || updated != tt.want {
			t.Errorf("UpdateMix() expecting %s = %d, %v, want %d", tt.status, updated, err, tt.want)
		}
	}
}

func TestAvatars(t *testing.T) {
	d := newTestDB(t)
	ctx := context.Background()
	ana, bo := d.newPlayer(t, "Ana"), d.newPlayer(t, "Bo")
	clubID := d.newClub(t, ana, bo)
	mixID := d.newMix(t, clubID, time.Hour, 2*time.Hour)

	url, err := d.store.SetAvatar(ctx, db.SetAvatarParams{UserID: ana, Image: []byte("first"), ContentType: "image/png", Source: "upload"})
	if err != nil {
		t.Fatal(err)
	}
	if !strings.HasPrefix(url, "/api/v1/avatars/"+ana.String()+"?v=") {
		t.Errorf("url = %q, want Ana's versioned avatar path", url)
	}
	again, err := d.store.SetAvatar(ctx, db.SetAvatarParams{UserID: ana, Image: []byte("second"), ContentType: "image/jpeg", Source: "gravatar"})
	if err != nil {
		t.Fatal(err)
	}
	if again == url {
		t.Errorf("url after replacing = %q, want a new version so browsers reload it", again)
	}
	saved, err := d.store.GetAvatar(ctx, ana)
	if err != nil {
		t.Fatal(err)
	}
	if string(saved.Image) != "second" || saved.ContentType != "image/jpeg" {
		t.Errorf("saved = %s %q, want the replacement", saved.ContentType, saved.Image)
	}

	player, err := d.store.GetPlayer(ctx, ana)
	if err != nil {
		t.Fatal(err)
	}
	other, err := d.store.GetPlayer(ctx, bo)
	if err != nil {
		t.Fatal(err)
	}
	if player.AvatarURL != again || other.AvatarURL != "" {
		t.Errorf("avatar URLs = %q and %q, want Ana's and none for Bo", player.AvatarURL, other.AvatarURL)
	}

	type withAvatar struct {
		DisplayName string
		AvatarURL   *string
	}
	wantAvatars := func(t *testing.T, raw json.RawMessage) {
		t.Helper()
		var players []withAvatar
		if err := json.Unmarshal(raw, &players); err != nil {
			t.Fatal(err)
		}
		for _, p := range players {
			if hasAvatar := p.AvatarURL != nil && *p.AvatarURL == again; hasAvatar != (p.DisplayName == "Ana") {
				t.Errorf("%s's avatar = %v, want only Ana's set", p.DisplayName, p.AvatarURL)
			}
		}
	}
	club, err := d.store.GetClubForPlayer(ctx, db.GetClubForPlayerParams{ID: clubID, UserID: bo})
	if err != nil {
		t.Fatal(err)
	}
	wantAvatars(t, club.Players)
	found, err := d.store.GetMixForPlayer(ctx, db.GetMixForPlayerParams{ID: mixID, UserID: bo})
	if err != nil {
		t.Fatal(err)
	}
	wantAvatars(t, found.Players)

	if err := d.store.DeleteAvatar(ctx, ana); err != nil {
		t.Fatal(err)
	}
	if _, err := d.store.GetAvatar(ctx, ana); !errors.Is(err, pgx.ErrNoRows) {
		t.Errorf("err after delete = %v, want no rows", err)
	}
	readded, err := d.store.SetAvatar(ctx, db.SetAvatarParams{UserID: ana, Image: []byte("third"), ContentType: "image/png", Source: "upload"})
	if err != nil {
		t.Fatal(err)
	}
	if readded == url || readded == again {
		t.Errorf("url after removing and adding again = %q, want one no browser has cached", readded)
	}
}

func TestPlayerStats(t *testing.T) {
	d := newTestDB(t)
	ctx := context.Background()
	ana, bo, cy := d.newPlayer(t, "Ana"), d.newPlayer(t, "Bo"), d.newPlayer(t, "Cy")
	clubID := d.newClub(t, ana, bo, cy)
	d.newClub(t, ana)

	first := d.newMix(t, clubID, -4*time.Hour, -3*time.Hour)
	anaFirst, boFirst := d.newPick(t, first, ana), d.newPick(t, first, bo)
	d.vote(t, first, bo, anaFirst)
	d.vote(t, first, ana, boFirst)
	second := d.newMix(t, clubID, -2*time.Hour, -time.Hour)
	anaSecond, boSecond := d.newPick(t, second, ana), d.newPick(t, second, bo)
	d.newPick(t, second, cy)
	d.vote(t, second, bo, anaSecond)
	d.vote(t, second, cy, anaSecond)
	d.vote(t, second, ana, boSecond)
	noVotes := d.newMix(t, clubID, -2*time.Hour, -time.Hour)
	d.newPick(t, noVotes, ana)
	d.newPick(t, noVotes, bo)
	for _, id := range []uuid.UUID{first, second, noVotes} {
		if _, err := d.store.ScoreMix(ctx, scoringRow(id), mix.Score); err != nil {
			t.Fatal(err)
		}
	}

	stats, err := d.store.GetPlayerStats(ctx, ana)
	if err != nil {
		t.Fatal(err)
	}
	if stats.Clubs != 2 || stats.MixesPlayed != 3 || stats.Wins != 2 || stats.Podiums != 2 || stats.Votes != 3 || stats.Points != 9 {
		t.Errorf("Ana's stats = %+v, want 2 clubs, 3 mixes, and 2 wins and 2 podiums since the mix with no votes doesn't count, 3 votes and 9 points", stats)
	}
	var best struct {
		ID    uuid.UUID
		Votes int
	}
	if err := json.Unmarshal(stats.BestPick, &best); err != nil {
		t.Fatal(err)
	}
	if best.ID != anaSecond || best.Votes != 2 {
		t.Errorf("best pick = %+v, want her 2-vote pick from the second mix", best)
	}

	newcomer, err := d.store.GetPlayerStats(ctx, d.newPlayer(t, "Dee"))
	if err != nil {
		t.Fatal(err)
	}
	if newcomer.MixesPlayed != 0 || newcomer.Points != 0 || newcomer.BestPick != nil {
		t.Errorf("newcomer's stats = %+v, want zeros and no best pick", newcomer)
	}
	cyStats, err := d.store.GetPlayerStats(ctx, cy)
	if err != nil {
		t.Fatal(err)
	}
	if cyStats.MixesPlayed != 1 || cyStats.Podiums != 0 || cyStats.BestPick != nil {
		t.Errorf("Cy's stats = %+v, want one mix with no podium and no best pick, since nobody voted for Cy", cyStats)
	}
}
