package mixtape

import (
	"slices"
	"testing"

	"github.com/google/uuid"
	"github.com/jameshschuler/bop/apps/api/internal/db"
)

var (
	ana = uuid.MustParse("00000000-0000-0000-0000-00000000000a")
	bo  = uuid.MustParse("00000000-0000-0000-0000-00000000000b")
	cy  = uuid.MustParse("00000000-0000-0000-0000-00000000000c")
	di  = uuid.MustParse("00000000-0000-0000-0000-00000000000d")
)

type scored struct {
	user   uuid.UUID
	rank   int32
	points int32
}

func TestScore(t *testing.T) {
	m := db.ListMixtapesToScoreRow{ID: uuid.New(), PointsPerVote: 1, PodiumPoints: []int32{3, 2, 1}}
	tests := []struct {
		name    string
		tallies []db.ListTalliesRow
		want    []scored
	}{
		{"nobody picked", nil, []scored{}},
		{
			"clear order",
			[]db.ListTalliesRow{{UserID: cy, Votes: 1, Voted: true}, {UserID: ana, Votes: 4, Voted: true}, {UserID: bo, Votes: 2, Voted: true}},
			[]scored{{ana, 1, 7}, {bo, 2, 4}, {cy, 3, 2}},
		},
		{
			"a tie shares the rank and skips the next",
			[]db.ListTalliesRow{{UserID: ana, Votes: 3, Voted: true}, {UserID: bo, Votes: 3, Voted: true}, {UserID: cy, Votes: 1, Voted: true}},
			[]scored{{ana, 1, 6}, {bo, 1, 6}, {cy, 3, 2}},
		},
		{
			"below the podium gets vote points only",
			[]db.ListTalliesRow{
				{UserID: ana, Votes: 4, Voted: true}, {UserID: bo, Votes: 3, Voted: true},
				{UserID: cy, Votes: 2, Voted: true}, {UserID: di, Votes: 1, Voted: true},
			},
			[]scored{{ana, 1, 7}, {bo, 2, 5}, {cy, 3, 3}, {di, 4, 1}},
		},
		{
			"a player who didn't vote keeps their votes but gets no podium points",
			[]db.ListTalliesRow{{UserID: ana, Votes: 4, Voted: false}, {UserID: bo, Votes: 2, Voted: true}},
			[]scored{{ana, 1, 4}, {bo, 2, 4}},
		},
		{
			"no votes means no podium points",
			[]db.ListTalliesRow{{UserID: ana, Votes: 0, Voted: true}, {UserID: bo, Votes: 0, Voted: true}},
			[]scored{{ana, 1, 0}, {bo, 1, 0}},
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			results := Score(m, tt.tallies)
			got := make([]scored, len(results))
			for i, r := range results {
				if r.MixtapeID != m.ID {
					t.Fatalf("result %d has mixtape %s, want %s", i, r.MixtapeID, m.ID)
				}
				got[i] = scored{r.UserID, r.Rank, r.Points}
			}
			if !slices.Equal(got, tt.want) {
				t.Errorf("Score() = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestScoreUsesTheMixtapeSettings(t *testing.T) {
	m := db.ListMixtapesToScoreRow{ID: uuid.New(), PointsPerVote: 5, PodiumPoints: []int32{10}}
	results := Score(m, []db.ListTalliesRow{{UserID: ana, Votes: 2, Voted: true}, {UserID: bo, Votes: 1, Voted: true}})
	want := []db.AddResultParams{
		{MixtapeID: m.ID, UserID: ana, Rank: 1, Votes: 2, Voted: true, Points: 20},
		{MixtapeID: m.ID, UserID: bo, Rank: 2, Votes: 1, Voted: true, Points: 5},
	}
	if !slices.Equal(results, want) {
		t.Errorf("Score() = %+v, want %+v", results, want)
	}
}
