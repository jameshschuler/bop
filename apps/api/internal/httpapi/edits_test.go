package httpapi

import (
	"net/http"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jameshschuler/bop/apps/api/internal/db"
)

const clubSettingsBody = `{"name":" Friday  Bangers ","picksPerPlayer":2,"votesPerPlayer":5,"pointsPerVote":1,"podiumPoints":[3,2,1],"allowGuests":true}`

func clubPath() string {
	return "/api/v1/clubs/" + testClubID.String()
}

func mixPath() string {
	return "/api/v1/mixes/" + testMixID.String()
}

func TestUpdateClub(t *testing.T) {
	store := &fakeStore{clubOwner: &testUser.ID}
	srv := newTestServer(t, store)

	status, body := do(t, http.MethodPatch, srv.URL+clubPath(), clubSettingsBody)

	if status != http.StatusNoContent {
		t.Fatalf("status = %d, want 204 (body %s)", status, body)
	}
	if len(store.clubUpdates) != 1 || store.clubUpdates[0].Name != "Friday Bangers" || store.clubUpdates[0].VotesPerPlayer != 5 || !store.clubUpdates[0].AllowGuests {
		t.Errorf("updates = %+v, want the tidied settings", store.clubUpdates)
	}
}

func TestClubEditsRejected(t *testing.T) {
	someoneElse := uuid.New()
	tests := []struct {
		name       string
		owner      *uuid.UUID
		method     string
		body       string
		wantStatus int
		wantBody   string
	}{
		{"edit: not in the club", nil, http.MethodPatch, clubSettingsBody, http.StatusNotFound, `{"error":"club not found"}`},
		{"edit: not the owner", &someoneElse, http.MethodPatch, clubSettingsBody, http.StatusForbidden, `{"error":"only the club owner can change the club"}`},
		{"edit: bad settings", &testUser.ID, http.MethodPatch, `{"name":"Road Trip","picksPerPlayer":0,"votesPerPlayer":3,"pointsPerVote":1,"podiumPoints":[3]}`, http.StatusBadRequest, `{"error":"songs per player must be between 1 and 5"}`},
		{"delete: not in the club", nil, http.MethodDelete, "", http.StatusNotFound, `{"error":"club not found"}`},
		{"delete: not the owner", &someoneElse, http.MethodDelete, "", http.StatusForbidden, `{"error":"only the club owner can change the club"}`},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			store := &fakeStore{clubOwner: tt.owner}
			srv := newTestServer(t, store)

			status, body := do(t, tt.method, srv.URL+clubPath(), tt.body)

			if status != tt.wantStatus || body != tt.wantBody {
				t.Errorf("status = %d, body = %s, want %d %s", status, body, tt.wantStatus, tt.wantBody)
			}
			if len(store.clubUpdates) != 0 || len(store.deletedClubs) != 0 {
				t.Errorf("changed the club: updates %+v, deletes %v", store.clubUpdates, store.deletedClubs)
			}
		})
	}
}

func TestDeleteClub(t *testing.T) {
	store := &fakeStore{clubOwner: &testUser.ID}
	srv := newTestServer(t, store)

	status, body := do(t, http.MethodDelete, srv.URL+clubPath(), "")

	if status != http.StatusNoContent {
		t.Fatalf("status = %d, want 204 (body %s)", status, body)
	}
	if len(store.deletedClubs) != 1 || store.deletedClubs[0] != testClubID {
		t.Errorf("deleted = %v, want the club", store.deletedClubs)
	}
}

func TestUpdateMix(t *testing.T) {
	store := &fakeStore{mix: pickingMix(db.BopMixStatusPicking)}
	srv := newTestServer(t, store)

	status, body := do(t, http.MethodPatch, srv.URL+mixPath(), mixBody(" Longer  road trip ", 24*time.Hour, 48*time.Hour))

	if status != http.StatusNoContent {
		t.Fatalf("status = %d, want 204 (body %s)", status, body)
	}
	if len(store.mixUpdates) != 1 || store.mixUpdates[0].Theme != "Longer road trip" || store.mixUpdates[0].Status != db.BopMixStatusPicking {
		t.Errorf("updates = %+v, want the tidied theme guarded on picking", store.mixUpdates)
	}
}

func TestUpdateMixWhileVotingKeepsPickingClose(t *testing.T) {
	mix := pickingMix(db.BopMixStatusVoting)
	mix.PicksCloseAt = time.Now().Add(-time.Hour).Truncate(time.Second)
	store := &fakeStore{mix: mix}
	srv := newTestServer(t, store)

	status, body := do(t, http.MethodPatch, srv.URL+mixPath(), mixBody("Road trip", 24*time.Hour, 48*time.Hour))

	if status != http.StatusNoContent {
		t.Fatalf("status = %d, want 204 (body %s)", status, body)
	}
	if len(store.mixUpdates) != 1 || !store.mixUpdates[0].PicksCloseAt.Equal(mix.PicksCloseAt) {
		t.Errorf("updates = %+v, want picking's close time unchanged", store.mixUpdates)
	}
}

func TestMixEditsRejected(t *testing.T) {
	notMine := pickingMix(db.BopMixStatusPicking)
	notMine.OwnerID = uuid.New()
	tests := []struct {
		name       string
		mix        *db.GetMixForPlayerRow
		movedOn    bool
		method     string
		body       string
		wantStatus int
		wantBody   string
	}{
		{"edit: not the owner", notMine, false, http.MethodPatch, mixBody("Road trip", time.Hour, 2*time.Hour), http.StatusForbidden, `{"error":"only the club owner can change this mix"}`},
		{"edit: results are in", pickingMix(db.BopMixStatusDone), false, http.MethodPatch, mixBody("Road trip", time.Hour, 2*time.Hour), http.StatusConflict, `{"error":"voting has closed, so this mix can't change"}`},
		{"edit: bad times", pickingMix(db.BopMixStatusPicking), false, http.MethodPatch, mixBody("Road trip", 2*time.Hour, time.Hour), http.StatusBadRequest, `{"error":"voting must close after picking"}`},
		{"edit: moved on meanwhile", pickingMix(db.BopMixStatusPicking), true, http.MethodPatch, mixBody("Road trip", time.Hour, 2*time.Hour), http.StatusConflict, `{"error":"this mix just moved on, so reload and try again"}`},
		{"delete: not the owner", notMine, false, http.MethodDelete, "", http.StatusForbidden, `{"error":"only the club owner can change this mix"}`},
		{"delete: not in the club", nil, false, http.MethodDelete, "", http.StatusNotFound, `{"error":"mix not found"}`},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			store := &fakeStore{mix: tt.mix, mixMovedOn: tt.movedOn}
			srv := newTestServer(t, store)

			status, body := do(t, tt.method, srv.URL+mixPath(), tt.body)

			if status != tt.wantStatus || body != tt.wantBody {
				t.Errorf("status = %d, body = %s, want %d %s", status, body, tt.wantStatus, tt.wantBody)
			}
			if len(store.mixUpdates) != 0 || len(store.deletedMixes) != 0 {
				t.Errorf("changed the mix: updates %+v, deletes %v", store.mixUpdates, store.deletedMixes)
			}
		})
	}
}

func TestDeleteMix(t *testing.T) {
	store := &fakeStore{mix: pickingMix(db.BopMixStatusDone)}
	srv := newTestServer(t, store)

	status, body := do(t, http.MethodDelete, srv.URL+mixPath(), "")

	if status != http.StatusNoContent {
		t.Fatalf("status = %d, want 204 (body %s)", status, body)
	}
	if len(store.deletedMixes) != 1 || store.deletedMixes[0] != testMixID {
		t.Errorf("deleted = %v, want the mix", store.deletedMixes)
	}
}
