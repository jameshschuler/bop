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

func votingMix(votesUsed int32) *db.GetMixForPlayerRow {
	mix := pickingMix(db.BopMixStatusVoting)
	mix.VotesPerPlayer = 3
	mix.VotesAllowed = 3
	mix.VotesUsed = votesUsed
	mix.Picked = true
	return mix
}

func lateJoinerMix() *db.GetMixForPlayerRow {
	mix := votingMix(0)
	mix.Picked = false
	mix.VotesAllowed = 0
	return mix
}

func votePath(pickID string) string {
	return "/api/v1/mixes/" + testMixID.String() + "/votes/" + pickID
}

func TestAddVote(t *testing.T) {
	store := &fakeStore{mix: votingMix(1), voteTargets: map[uuid.UUID]db.GetVoteTargetRow{friendsPickID: {OwnerID: friendID}}}
	srv := newTestServer(t, store)

	status, body := do(t, http.MethodPut, srv.URL+votePath(friendsPickID.String()), "")

	if status != http.StatusNoContent {
		t.Fatalf("status = %d, want 204 (body %s)", status, body)
	}
	want := db.AddVoteParams{VoterID: testUser.ID, PickID: friendsPickID, MixID: testMixID}
	if len(store.votes) != 1 || store.votes[0] != want {
		t.Errorf("votes = %+v, want %+v", store.votes, want)
	}
}

func TestAddVoteRejects(t *testing.T) {
	tests := []struct {
		name       string
		mix        *db.GetMixForPlayerRow
		pickID     string
		wantStatus int
		wantBody   string
	}{
		{"own pick", votingMix(0), testPickID.String(), http.StatusForbidden, `{"error":"you can't vote for your own pick"}`},
		{"didn't pick", lateJoinerMix(), friendsPickID.String(), http.StatusForbidden, `{"error":"only players who picked a song can vote"}`},
		{"no votes left", votingMix(3), friendsPickID.String(), http.StatusConflict, `{"error":"you've used all your votes, so remove one first"}`},
		{"still picking", pickingMix(db.BopMixStatusPicking), friendsPickID.String(), http.StatusConflict, `{"error":"voting isn't open"}`},
		{"voting over", pickingMix(db.BopMixStatusScoring), friendsPickID.String(), http.StatusConflict, `{"error":"voting isn't open"}`},
		{"pick from another mix", votingMix(0), uuid.NewString(), http.StatusNotFound, `{"error":"pick not found"}`},
		{"bad pick id", votingMix(0), "time-to-pretend", http.StatusNotFound, `{"error":"pick not found"}`},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			store := &fakeStore{mix: tt.mix, voteTargets: map[uuid.UUID]db.GetVoteTargetRow{friendsPickID: {OwnerID: friendID}, testPickID: {OwnerID: testUser.ID}}}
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
	store := &fakeStore{mix: votingMix(3), voteTargets: map[uuid.UUID]db.GetVoteTargetRow{friendsPickID: {OwnerID: friendID, Voted: true}}}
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
	store := &fakeStore{mix: votingMix(1), voteRefused: true, voteTargets: map[uuid.UUID]db.GetVoteTargetRow{friendsPickID: {OwnerID: friendID}}}
	srv := newTestServer(t, store)

	status, body := do(t, http.MethodPut, srv.URL+votePath(friendsPickID.String()), "")

	if status != http.StatusConflict || body != `{"error":"your vote didn't save, so try again"}` {
		t.Errorf("status = %d, body = %s, want 409 with a retry message", status, body)
	}
}

func TestAddVoteUsesTheAllowedCount(t *testing.T) {
	mix := votingMix(2)
	mix.VotesAllowed = 2
	srv := newTestServer(t, &fakeStore{mix: mix, voteTargets: map[uuid.UUID]db.GetVoteTargetRow{friendsPickID: {OwnerID: friendID}}})

	status, body := do(t, http.MethodPut, srv.URL+votePath(friendsPickID.String()), "")

	if status != http.StatusConflict || body != `{"error":"you've used all your votes, so remove one first"}` {
		t.Errorf("status = %d, body = %s, want 409 once the 2 allowed votes are used", status, body)
	}
}

func TestRemoveVote(t *testing.T) {
	tests := []struct {
		name        string
		mix         *db.GetMixForPlayerRow
		wantStatus  int
		wantBody    string
		wantUnvotes int
	}{
		{"while voting", votingMix(1), http.StatusNoContent, "", 1},
		{"after voting", pickingMix(db.BopMixStatusDone), http.StatusConflict, `{"error":"voting isn't open"}`, 0},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			store := &fakeStore{mix: tt.mix}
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
