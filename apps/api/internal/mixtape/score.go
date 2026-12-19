package mixtape

import (
	"cmp"
	"slices"

	"github.com/jameshschuler/bop/apps/api/internal/db"
)

// Score ranks players by the votes their picks got. Tied players share a rank, and the next rank skips
// past them. Podium points go only to players who voted and got at least one vote.
func Score(m db.ListMixtapesToScoreRow, tallies []db.ListTalliesRow) []db.AddResultParams {
	sorted := slices.SortedStableFunc(slices.Values(tallies), func(a, b db.ListTalliesRow) int {
		return cmp.Compare(b.Votes, a.Votes)
	})
	results := make([]db.AddResultParams, len(sorted))
	var rank int32
	for i, tally := range sorted {
		if i == 0 || tally.Votes < sorted[i-1].Votes {
			rank = int32(i + 1)
		}
		points := tally.Votes * m.PointsPerVote
		if tally.Voted && tally.Votes > 0 && int(rank) <= len(m.PodiumPoints) {
			points += m.PodiumPoints[rank-1]
		}
		results[i] = db.AddResultParams{
			MixtapeID: m.ID,
			UserID:    tally.UserID,
			Rank:      rank,
			Votes:     tally.Votes,
			Voted:     tally.Voted,
			Points:    points,
		}
	}
	return results
}
