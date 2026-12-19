package db_test

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"slices"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/jameshschuler/bop/apps/api/internal/db"
	"github.com/jameshschuler/bop/apps/api/internal/mixtape"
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

// newLeague makes a league owned by the first player, with every player in it, and one song per
// player and one vote each.
func (d testDB) newLeague(t *testing.T, players ...uuid.UUID) uuid.UUID {
	t.Helper()
	var id uuid.UUID
	d.scan(t, &id, `insert into bop.leagues (name, owner_id, invite_code, picks_per_player, votes_per_player, points_per_vote, podium_points)
		values ('Friday Bangers', $1, $2, 1, 1, 1, '{3,2,1}') returning id`, players[0], uuid.NewString())
	for _, player := range players {
		if _, err := d.pool.Exec(context.Background(), "insert into bop.league_players (league_id, user_id) values ($1, $2)", id, player); err != nil {
			t.Fatal(err)
		}
	}
	return id
}

func (d testDB) newMixtape(t *testing.T, league uuid.UUID, picksIn, votesIn time.Duration) uuid.UUID {
	t.Helper()
	now := time.Now()
	id, err := d.store.Queries.CreateMixtape(context.Background(), db.CreateMixtapeParams{
		LeagueID: league, Theme: "Songs for a road trip", PicksCloseAt: now.Add(picksIn), VotesCloseAt: now.Add(votesIn),
	})
	if err != nil {
		t.Fatal(err)
	}
	return id
}

func (d testDB) newPick(t *testing.T, mixtape, player uuid.UUID) uuid.UUID {
	t.Helper()
	var id uuid.UUID
	d.scan(t, &id, `insert into bop.picks (mixtape_id, user_id, apple_music_id, title, artist)
		values ($1, $2, $3, 'Time to Pretend', 'MGMT') returning id`, mixtape, player, uuid.NewString())
	return id
}

func (d testDB) vote(t *testing.T, mixtape, voter, pick uuid.UUID) {
	t.Helper()
	if _, err := d.pool.Exec(context.Background(), "insert into bop.votes (mixtape_id, voter_id, pick_id) values ($1, $2, $3)", mixtape, voter, pick); err != nil {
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

func TestCreateMixtapeStartsOneAtATime(t *testing.T) {
	d := newTestDB(t)
	league := d.newLeague(t, d.newPlayer(t, "Ana"))
	now := time.Now()

	wins := race(t, isNoRows, func(i int) (bool, error) {
		_, err := d.store.CreateMixtape(context.Background(), db.CreateMixtapeParams{
			LeagueID: league, Theme: fmt.Sprintf("Theme %d", i), PicksCloseAt: now.Add(time.Hour), VotesCloseAt: now.Add(2 * time.Hour),
		})
		return err == nil, err
	})

	if wins != 1 {
		t.Errorf("started %d mixtapes, want 1", wins)
	}
}

func TestAddPickKeepsTheLimit(t *testing.T) {
	d := newTestDB(t)
	ana := d.newPlayer(t, "Ana")
	mixtape := d.newMixtape(t, d.newLeague(t, ana), time.Hour, 2*time.Hour)

	wins := race(t, isNoRows, func(i int) (bool, error) {
		_, err := d.store.AddPick(context.Background(), db.AddPickParams{
			MixtapeID: mixtape, UserID: ana, AppleMusicID: fmt.Sprint(1440833098 + i), Title: "Kids", Artist: "MGMT", PicksPerPlayer: 1,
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
	mixtape := d.newMixtape(t, d.newLeague(t, players...), time.Hour, 2*time.Hour)
	picks := make([]uuid.UUID, racers)
	for i := range racers {
		picks[i] = d.newPick(t, mixtape, players[i+1])
	}
	d.newPick(t, mixtape, ana)
	if _, err := d.store.EndPicking(context.Background(), mixtape); err != nil {
		t.Fatal(err)
	}

	wins := race(t, isNoRows, func(i int) (bool, error) {
		added, err := d.store.AddVote(context.Background(), db.AddVoteParams{MixtapeID: mixtape, VoterID: ana, PickID: picks[i]})
		return added == 1, err
	})

	if wins != 1 {
		t.Errorf("saved %d votes, want 1", wins)
	}
}

func TestListTallies(t *testing.T) {
	d := newTestDB(t)
	ana, bo, cy := d.newPlayer(t, "Ana"), d.newPlayer(t, "Bo"), d.newPlayer(t, "Cy")
	mixtape := d.newMixtape(t, d.newLeague(t, ana, bo, cy), time.Hour, 2*time.Hour)
	anaPick, boPick := d.newPick(t, mixtape, ana), d.newPick(t, mixtape, bo)
	d.newPick(t, mixtape, cy)
	d.vote(t, mixtape, bo, anaPick)
	d.vote(t, mixtape, cy, anaPick)
	d.vote(t, mixtape, ana, boPick)

	tallies, err := d.store.ListTallies(context.Background(), mixtape)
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

func scoringRow(mixtapeID uuid.UUID) db.ListMixtapesToScoreRow {
	return db.ListMixtapesToScoreRow{ID: mixtapeID, PointsPerVote: 1, PodiumPoints: []int32{3, 2, 1}}
}

func TestScoreMixtapeOnce(t *testing.T) {
	d := newTestDB(t)
	ana, bo := d.newPlayer(t, "Ana"), d.newPlayer(t, "Bo")
	closed := d.newMixtape(t, d.newLeague(t, ana, bo), -2*time.Hour, -time.Hour)
	d.vote(t, closed, bo, d.newPick(t, closed, ana))

	scored := race(t, func(error) bool { return false }, func(int) (bool, error) {
		return d.store.ScoreMixtape(context.Background(), scoringRow(closed), mixtape.Score)
	})

	if scored != 1 {
		t.Errorf("scored %d times, want 1", scored)
	}
	var rows int
	d.scan(t, &rows, "select count(*) from bop.mixtape_results where mixtape_id = $1", closed)
	if rows != 1 {
		t.Errorf("results rows = %d, want 1", rows)
	}
	var status string
	d.scan(t, &status, "select bop.mixtape_status_now(picks_close_at, votes_close_at, scored_at)::text from bop.mixtapes where id = $1", closed)
	if status != "done" {
		t.Errorf("status = %s, want done", status)
	}
}

func TestScoreMixtapeWaitsForVotingToClose(t *testing.T) {
	d := newTestDB(t)
	ana := d.newPlayer(t, "Ana")
	open := d.newMixtape(t, d.newLeague(t, ana), -time.Hour, time.Hour)
	d.newPick(t, open, ana)

	scored, err := d.store.ScoreMixtape(context.Background(), scoringRow(open), mixtape.Score)

	if err != nil || scored {
		t.Fatalf("ScoreMixtape() = %v, %v, want false, nil", scored, err)
	}
	var rows int
	d.scan(t, &rows, "select count(*) from bop.mixtape_results where mixtape_id = $1", open)
	if rows != 0 {
		t.Errorf("results rows = %d, want 0", rows)
	}
}

func TestScoreMixtapeCountsAVoteSavedWhileItWaits(t *testing.T) {
	d := newTestDB(t)
	ana, bo := d.newPlayer(t, "Ana"), d.newPlayer(t, "Bo")
	closed := d.newMixtape(t, d.newLeague(t, ana, bo), -2*time.Hour, -time.Hour)
	anaPick := d.newPick(t, closed, ana)
	d.newPick(t, closed, bo)
	ctx := context.Background()
	tx, err := d.pool.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = tx.Rollback(ctx) }()
	if _, err := tx.Exec(ctx, "select id from bop.mixtapes where id = $1 for no key update", closed); err != nil {
		t.Fatal(err)
	}
	if _, err := tx.Exec(ctx, "insert into bop.votes (mixtape_id, voter_id, pick_id) values ($1, $2, $3)", closed, bo, anaPick); err != nil {
		t.Fatal(err)
	}

	done := make(chan error, 1)
	go func() {
		_, err := d.store.ScoreMixtape(ctx, scoringRow(closed), mixtape.Score)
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
	d.scan(t, &votes, "select votes from bop.mixtape_results where mixtape_id = $1 and user_id = $2", closed, ana)
	if votes != 1 {
		t.Errorf("Ana's votes = %d, want 1", votes)
	}
}

func TestResultsAndStandings(t *testing.T) {
	d := newTestDB(t)
	ana, bo, cy := d.newPlayer(t, "Ana"), d.newPlayer(t, "Bo"), d.newPlayer(t, "Cy")
	leagueID := d.newLeague(t, ana, bo, cy)
	mixtapeID := d.newMixtape(t, leagueID, -2*time.Hour, -time.Hour)
	anaPick, boPick := d.newPick(t, mixtapeID, ana), d.newPick(t, mixtapeID, bo)
	d.vote(t, mixtapeID, bo, anaPick)
	d.vote(t, mixtapeID, cy, anaPick)
	d.vote(t, mixtapeID, ana, boPick)
	if _, err := d.store.ScoreMixtape(context.Background(), scoringRow(mixtapeID), mixtape.Score); err != nil {
		t.Fatal(err)
	}

	found, err := d.store.GetMixtapeForPlayer(context.Background(), db.GetMixtapeForPlayerParams{ID: mixtapeID, UserID: cy})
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
	if found.Status != db.BopMixtapeStatusDone || len(results) != 2 {
		t.Fatalf("status = %s, results = %+v, want done with 2 results", found.Status, results)
	}
	if r := results[0]; r.DisplayName != "Ana" || r.Rank != 1 || r.Votes != 2 || r.Points != 5 || len(r.Picks) != 1 || r.Picks[0].ID != anaPick || r.Picks[0].Votes != 2 {
		t.Errorf("first result = %+v, want Ana first with 5 points and her pick's 2 votes", r)
	}
	if r := results[1]; r.DisplayName != "Bo" || r.Rank != 2 || r.Points != 3 {
		t.Errorf("second result = %+v, want Bo second with 3 points", r)
	}

	league, err := d.store.GetLeagueForPlayer(context.Background(), db.GetLeagueForPlayerParams{ID: leagueID, UserID: ana})
	if err != nil {
		t.Fatal(err)
	}
	var standings []struct {
		DisplayName string
		Rank        int
		Points      int
	}
	if err := json.Unmarshal(league.Players, &standings); err != nil {
		t.Fatal(err)
	}
	want := []struct {
		DisplayName string
		Rank        int
		Points      int
	}{{"Ana", 1, 5}, {"Bo", 2, 3}, {"Cy", 3, 0}}
	if !slices.Equal(standings, want) {
		t.Errorf("standings = %+v, want %+v", standings, want)
	}
}

func TestListMixtapesToScore(t *testing.T) {
	d := newTestDB(t)
	ana := d.newPlayer(t, "Ana")
	leagueID, otherLeagueID := d.newLeague(t, ana), d.newLeague(t, ana)
	scored := d.newMixtape(t, leagueID, -4*time.Hour, -3*time.Hour)
	if _, err := d.store.ScoreMixtape(context.Background(), scoringRow(scored), mixtape.Score); err != nil {
		t.Fatal(err)
	}
	closed := d.newMixtape(t, leagueID, -2*time.Hour, -time.Hour)
	d.newMixtape(t, otherLeagueID, -2*time.Hour, -time.Hour)

	due, err := d.store.ListMixtapesToScore(context.Background(), leagueID)
	if err != nil {
		t.Fatal(err)
	}

	if len(due) != 1 || due[0].ID != closed || due[0].PointsPerVote != 1 || !slices.Equal(due[0].PodiumPoints, []int32{3, 2, 1}) {
		t.Errorf("due = %+v, want only the closed, unscored mixtape in this league", due)
	}
}

func TestOnlyPlayersWhoPickedCanVote(t *testing.T) {
	d := newTestDB(t)
	ana, bo, late := d.newPlayer(t, "Ana"), d.newPlayer(t, "Bo"), d.newPlayer(t, "Late")
	mixtapeID := d.newMixtape(t, d.newLeague(t, ana, bo, late), time.Hour, 2*time.Hour)
	anaPick := d.newPick(t, mixtapeID, ana)
	d.newPick(t, mixtapeID, bo)
	if _, err := d.store.EndPicking(context.Background(), mixtapeID); err != nil {
		t.Fatal(err)
	}

	for _, tt := range []struct {
		name  string
		voter uuid.UUID
		want  int64
	}{{"picked", bo, 1}, {"didn't pick", late, 0}} {
		added, err := d.store.AddVote(context.Background(), db.AddVoteParams{MixtapeID: mixtapeID, VoterID: tt.voter, PickID: anaPick})
		if err != nil || added != tt.want {
			t.Errorf("%s: AddVote() = %d, %v, want %d", tt.name, added, err, tt.want)
		}
	}
}
