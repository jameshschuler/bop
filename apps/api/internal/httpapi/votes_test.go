package httpapi

import (
	"net/http"
	"testing"

	"github.com/google/uuid"
	"github.com/jameshschuler/bop/apps/api/internal/db"
)

var (
	friendsPickID = uuid.MustParse("e1a3c5e7-0b2d-4f6a-8c0e-1a3c5e7b9d1f")
	friendID      = uuid.MustParse("f2b4d6f8-1c3e-4a5b-9d1f-2b4d6f8a0c2e")
)

func votingMixtape(votesUsed int32) *db.GetMixtapeForPlayerRow {
	mixtape := pickingMixtape(db.BopMixtapeStatusVoting)
	mixtape.VotesPerPlayer = 3
	mixtape.VotesAllowed = 3
	mixtape.VotesUsed = votesUsed
	mixtape.Picked = true
	return mixtape
}

func lateJoinerMixtape() *db.GetMixtapeForPlayerRow {
	mixtape := votingMixtape(0)
	mixtape.Picked = false
	mixtape.VotesAllowed = 0
	return mixtape
}

func votePath(pickID string) string {
	return "/api/v1/mixtapes/" + testMixtapeID.String() + "/votes/" + pickID
}

func TestAddVote(t *testing.T) {
	store := &fakeStore{mixtape: votingMixtape(1), voteTargets: map[uuid.UUID]db.GetVoteTargetRow{friendsPickID: {OwnerID: friendID}}}
	srv := newTestServer(t, store)

	status, body := do(t, http.MethodPut, srv.URL+votePath(friendsPickID.String()), "")

	if status != http.StatusNoContent {
		t.Fatalf("status = %d, want 204 (body %s)", status, body)
	}
	want := db.AddVoteParams{VoterID: testUser.ID, PickID: friendsPickID, MixtapeID: testMixtapeID}
	if len(store.votes) != 1 || store.votes[0] != want {
		t.Errorf("votes = %+v, want %+v", store.votes, want)
	}
}

func TestAddVoteRejects(t *testing.T) {
	tests := []struct {
		name       string
		mixtape    *db.GetMixtapeForPlayerRow
		pickID     string
		wantStatus int
		wantBody   string
	}{
		{"own pick", votingMixtape(0), testPickID.String(), http.StatusForbidden, `{"error":"you can't vote for your own pick"}`},
		{"didn't pick", lateJoinerMixtape(), friendsPickID.String(), http.StatusForbidden, `{"error":"only players who picked a song can vote"}`},
		{"no votes left", votingMixtape(3), friendsPickID.String(), http.StatusConflict, `{"error":"you've used all your votes, so remove one first"}`},
		{"still picking", pickingMixtape(db.BopMixtapeStatusPicking), friendsPickID.String(), http.StatusConflict, `{"error":"voting isn't open"}`},
		{"voting over", pickingMixtape(db.BopMixtapeStatusScoring), friendsPickID.String(), http.StatusConflict, `{"error":"voting isn't open"}`},
		{"pick from another mixtape", votingMixtape(0), uuid.NewString(), http.StatusNotFound, `{"error":"pick not found"}`},
		{"bad pick id", votingMixtape(0), "time-to-pretend", http.StatusNotFound, `{"error":"pick not found"}`},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			store := &fakeStore{mixtape: tt.mixtape, voteTargets: map[uuid.UUID]db.GetVoteTargetRow{friendsPickID: {OwnerID: friendID}, testPickID: {OwnerID: testUser.ID}}}
			srv := newTestServer(t, store)

			status, body := do(t, http.MethodPut, srv.URL+votePath(tt.pickID), "")

			if status != tt.wantStatus {
				t.Errorf("status = %d, want %d", status, tt.wantStatus)
			}
			if body != tt.wantBody {
				t.Errorf("body = %s, want %s", body, tt.wantBody)
			}
			if len(store.votes) != 0 {
				t.Errorf("voted %d times, want 0", len(store.votes))
			}
		})
	}
}

func TestAddVoteAgainIsANoOp(t *testing.T) {
	store := &fakeStore{mixtape: votingMixtape(3), voteTargets: map[uuid.UUID]db.GetVoteTargetRow{friendsPickID: {OwnerID: friendID, Voted: true}}}
	srv := newTestServer(t, store)

	status, body := do(t, http.MethodPut, srv.URL+votePath(friendsPickID.String()), "")

	if status != http.StatusNoContent {
		t.Errorf("status = %d, want 204 (body %s)", status, body)
	}
	if len(store.votes) != 0 {
		t.Errorf("inserted %d votes, want 0", len(store.votes))
	}
}

func TestAddVoteRefusedByDatabase(t *testing.T) {
	store := &fakeStore{mixtape: votingMixtape(1), voteRefused: true, voteTargets: map[uuid.UUID]db.GetVoteTargetRow{friendsPickID: {OwnerID: friendID}}}
	srv := newTestServer(t, store)

	status, body := do(t, http.MethodPut, srv.URL+votePath(friendsPickID.String()), "")

	if status != http.StatusConflict || body != `{"error":"your vote didn't save, so try again"}` {
		t.Errorf("status = %d, body = %s, want 409 with a retry message", status, body)
	}
}

func TestAddVoteUsesTheAllowedCount(t *testing.T) {
	mixtape := votingMixtape(2)
	mixtape.VotesAllowed = 2
	srv := newTestServer(t, &fakeStore{mixtape: mixtape, voteTargets: map[uuid.UUID]db.GetVoteTargetRow{friendsPickID: {OwnerID: friendID}}})

	status, body := do(t, http.MethodPut, srv.URL+votePath(friendsPickID.String()), "")

	if status != http.StatusConflict || body != `{"error":"you've used all your votes, so remove one first"}` {
		t.Errorf("status = %d, body = %s, want 409 once the 2 allowed votes are used", status, body)
	}
}

func TestRemoveVote(t *testing.T) {
	tests := []struct {
		name        string
		mixtape     *db.GetMixtapeForPlayerRow
		wantStatus  int
		wantBody    string
		wantUnvotes int
	}{
		{"while voting", votingMixtape(1), http.StatusNoContent, "", 1},
		{"after voting", pickingMixtape(db.BopMixtapeStatusDone), http.StatusConflict, `{"error":"voting isn't open"}`, 0},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			store := &fakeStore{mixtape: tt.mixtape}
			srv := newTestServer(t, store)

			status, body := do(t, http.MethodDelete, srv.URL+votePath(friendsPickID.String()), "")

			if status != tt.wantStatus {
				t.Errorf("status = %d, want %d", status, tt.wantStatus)
			}
			if body != tt.wantBody {
				t.Errorf("body = %s, want %s", body, tt.wantBody)
			}
			if len(store.unvotes) != tt.wantUnvotes {
				t.Fatalf("removed %d votes, want %d", len(store.unvotes), tt.wantUnvotes)
			}
			if tt.wantUnvotes == 1 && store.unvotes[0].VoterID != testUser.ID {
				t.Errorf("unvote = %+v, want the player's own vote", store.unvotes[0])
			}
		})
	}
}
