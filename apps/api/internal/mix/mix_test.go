package mix

import (
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/jameshschuler/bop/apps/api/internal/db"
)

var now = time.Date(2026, 12, 17, 18, 0, 0, 0, time.UTC)

func valid() Settings {
	return Settings{
		Theme:        "  Songs for a  road trip ",
		PicksCloseAt: now.Add(72 * time.Hour),
		VotesCloseAt: now.Add(120 * time.Hour),
	}
}

func with(change func(*Settings)) Settings {
	s := valid()
	change(&s)
	return s
}

func TestNewSettings(t *testing.T) {
	got, err := NewSettings(valid(), now)
	if err != nil {
		t.Fatalf("error = %v", err)
	}
	if got.Theme != "Songs for a road trip" {
		t.Errorf("theme = %q, want tidied", got.Theme)
	}
}

func TestNewSettingsRejects(t *testing.T) {
	tests := []struct {
		name     string
		settings Settings
		want     string
	}{
		{"blank theme", with(func(s *Settings) { s.Theme = "  " }), "theme is required"},
		{"long theme", with(func(s *Settings) { s.Theme = strings.Repeat("a", MaxThemeLength+1) }), "theme must be 100 characters or fewer"},
		{"picking closes now", with(func(s *Settings) { s.PicksCloseAt = now }), "picking must close in the future"},
		{"picking closed already", with(func(s *Settings) { s.PicksCloseAt = now.Add(-time.Hour) }), "picking must close in the future"},
		{"voting closes with picking", with(func(s *Settings) { s.VotesCloseAt = s.PicksCloseAt }), "voting must close after picking"},
		{"voting closes before picking", with(func(s *Settings) { s.VotesCloseAt = s.PicksCloseAt.Add(-time.Hour) }), "voting must close after picking"},
		{"voting too far ahead", with(func(s *Settings) { s.VotesCloseAt = now.AddDate(0, 0, MaxDaysAhead).Add(time.Minute) }), "voting must close within 60 days"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			_, err := NewSettings(tt.settings, now)
			if err == nil || err.Error() != tt.want {
				t.Errorf("error = %v, want %q", err, tt.want)
			}
		})
	}
}

func TestNewSettingsAllowsTheLastDay(t *testing.T) {
	s := with(func(s *Settings) { s.VotesCloseAt = now.AddDate(0, 0, MaxDaysAhead) })
	if _, err := NewSettings(s, now); err != nil {
		t.Errorf("error = %v, want nil", err)
	}
}

func TestCanStart(t *testing.T) {
	tests := []struct {
		name    string
		owner   bool
		open    bool
		wantErr error
	}{
		{"owner, nothing open", true, false, nil},
		{"owner, mix open", true, true, ErrMixOpen},
		{"player", false, false, ErrNotOwner},
		{"player, mix open", false, true, ErrNotOwner},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if err := CanStart(tt.owner, tt.open); !errors.Is(err, tt.wantErr) {
				t.Errorf("error = %v, want %v", err, tt.wantErr)
			}
		})
	}
}

func TestCanChangePicks(t *testing.T) {
	tests := []struct {
		status  db.MixStatus
		wantErr error
	}{
		{db.BopMixStatusPicking, nil},
		{db.BopMixStatusVoting, ErrPickingClosed},
		{db.BopMixStatusScoring, ErrPickingClosed},
		{db.BopMixStatusDone, ErrPickingClosed},
	}
	for _, tt := range tests {
		t.Run(string(tt.status), func(t *testing.T) {
			if err := CanChangePicks(tt.status); !errors.Is(err, tt.wantErr) {
				t.Errorf("error = %v, want %v", err, tt.wantErr)
			}
		})
	}
}

func TestCanEndStage(t *testing.T) {
	tests := []struct {
		name    string
		owner   bool
		status  db.MixStatus
		wantErr error
	}{
		{"owner while picking", true, db.BopMixStatusPicking, nil},
		{"owner while voting", true, db.BopMixStatusVoting, nil},
		{"owner while scoring", true, db.BopMixStatusScoring, ErrNothingToEnd},
		{"owner when done", true, db.BopMixStatusDone, ErrNothingToEnd},
		{"player while picking", false, db.BopMixStatusPicking, ErrNotOwnerToEnd},
		{"player when done", false, db.BopMixStatusDone, ErrNotOwnerToEnd},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if err := CanEndStage(tt.owner, tt.status); !errors.Is(err, tt.wantErr) {
				t.Errorf("error = %v, want %v", err, tt.wantErr)
			}
		})
	}
}

func TestCanVote(t *testing.T) {
	tests := []struct {
		name      string
		status    db.MixStatus
		picked    bool
		ownPick   bool
		voted     bool
		votesUsed int32
		wantErr   error
	}{
		{"first vote", db.BopMixStatusVoting, true, false, false, 0, nil},
		{"last vote", db.BopMixStatusVoting, true, false, false, 2, nil},
		{"no votes left", db.BopMixStatusVoting, true, false, false, 3, ErrNoVotesLeft},
		{"already voted for it at the limit", db.BopMixStatusVoting, true, false, true, 3, nil},
		{"own pick", db.BopMixStatusVoting, true, true, false, 0, ErrOwnPick},
		{"didn't pick", db.BopMixStatusVoting, false, false, false, 0, ErrDidNotPick},
		{"still picking", db.BopMixStatusPicking, true, false, false, 0, ErrVotingClosed},
		{"voting over", db.BopMixStatusScoring, true, false, false, 0, ErrVotingClosed},
		{"done, didn't pick", db.BopMixStatusDone, false, false, false, 3, ErrVotingClosed},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if err := CanVote(tt.status, tt.picked, tt.ownPick, tt.voted, tt.votesUsed, 3); !errors.Is(err, tt.wantErr) {
				t.Errorf("error = %v, want %v", err, tt.wantErr)
			}
		})
	}
}

func TestCanChangeVotes(t *testing.T) {
	for _, status := range []db.MixStatus{db.BopMixStatusPicking, db.BopMixStatusScoring, db.BopMixStatusDone} {
		if err := CanChangeVotes(status); !errors.Is(err, ErrVotingClosed) {
			t.Errorf("%s: error = %v, want ErrVotingClosed", status, err)
		}
	}
	if err := CanChangeVotes(db.BopMixStatusVoting); err != nil {
		t.Errorf("voting: error = %v, want nil", err)
	}
}

func TestEditSettings(t *testing.T) {
	current := Settings{Theme: "Road trip", PicksCloseAt: now.Add(-time.Hour), VotesCloseAt: now.Add(24 * time.Hour)}
	later := now.Add(48 * time.Hour)

	t.Run("picking can move both times", func(t *testing.T) {
		got, err := EditSettings(db.BopMixStatusPicking, current, valid(), now)
		if err != nil || got.Theme != "Songs for a road trip" || !got.PicksCloseAt.Equal(valid().PicksCloseAt) {
			t.Errorf("EditSettings() = %+v, %v, want the new times and a tidied theme", got, err)
		}
	})

	t.Run("voting keeps when picking closed", func(t *testing.T) {
		requested := Settings{Theme: "Longer road trip", PicksCloseAt: now.Add(time.Hour), VotesCloseAt: later}
		got, err := EditSettings(db.BopMixStatusVoting, current, requested, now)
		if err != nil || !got.PicksCloseAt.Equal(current.PicksCloseAt) || !got.VotesCloseAt.Equal(later) || got.Theme != "Longer road trip" {
			t.Errorf("EditSettings() = %+v, %v, want the old picking close and the new voting close", got, err)
		}
	})

	tests := []struct {
		name      string
		status    db.MixStatus
		requested Settings
		wantErr   string
	}{
		{"counting votes", db.BopMixStatusScoring, valid(), ErrMixFinished.Error()},
		{"results are in", db.BopMixStatusDone, valid(), ErrMixFinished.Error()},
		{"picking moved into the past", db.BopMixStatusPicking, with(func(s *Settings) { s.PicksCloseAt = now.Add(-time.Minute) }), "picking must close in the future"},
		{"voting moved into the past", db.BopMixStatusVoting, Settings{Theme: "Road trip", VotesCloseAt: now.Add(-time.Minute)}, "voting must close in the future"},
		{"voting too far out", db.BopMixStatusVoting, Settings{Theme: "Road trip", VotesCloseAt: now.AddDate(0, 0, MaxDaysAhead+1)}, "voting must close within 60 days"},
		{"blank theme", db.BopMixStatusVoting, Settings{Theme: "  ", VotesCloseAt: later}, "theme is required"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			_, err := EditSettings(tt.status, current, tt.requested, now)
			if err == nil || err.Error() != tt.wantErr {
				t.Errorf("error = %v, want %q", err, tt.wantErr)
			}
		})
	}
}

func TestCanManage(t *testing.T) {
	if err := CanManage(true); err != nil {
		t.Errorf("owner: error = %v, want nil", err)
	}
	if err := CanManage(false); !errors.Is(err, ErrNotOwnerToEdit) {
		t.Errorf("player: error = %v, want ErrNotOwnerToEdit", err)
	}
}
