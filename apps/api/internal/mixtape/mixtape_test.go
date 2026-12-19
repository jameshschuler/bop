package mixtape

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
		{"owner, mixtape open", true, true, ErrMixtapeOpen},
		{"player", false, false, ErrNotOwner},
		{"player, mixtape open", false, true, ErrNotOwner},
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
		status  db.MixtapeStatus
		wantErr error
	}{
		{db.BopMixtapeStatusPicking, nil},
		{db.BopMixtapeStatusVoting, ErrPickingClosed},
		{db.BopMixtapeStatusScoring, ErrPickingClosed},
		{db.BopMixtapeStatusDone, ErrPickingClosed},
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
		status  db.MixtapeStatus
		wantErr error
	}{
		{"owner while picking", true, db.BopMixtapeStatusPicking, nil},
		{"owner while voting", true, db.BopMixtapeStatusVoting, nil},
		{"owner while scoring", true, db.BopMixtapeStatusScoring, ErrNothingToEnd},
		{"owner when done", true, db.BopMixtapeStatusDone, ErrNothingToEnd},
		{"player while picking", false, db.BopMixtapeStatusPicking, ErrNotOwnerToEnd},
		{"player when done", false, db.BopMixtapeStatusDone, ErrNotOwnerToEnd},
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
		status    db.MixtapeStatus
		picked    bool
		ownPick   bool
		voted     bool
		votesUsed int32
		wantErr   error
	}{
		{"first vote", db.BopMixtapeStatusVoting, true, false, false, 0, nil},
		{"last vote", db.BopMixtapeStatusVoting, true, false, false, 2, nil},
		{"no votes left", db.BopMixtapeStatusVoting, true, false, false, 3, ErrNoVotesLeft},
		{"already voted for it at the limit", db.BopMixtapeStatusVoting, true, false, true, 3, nil},
		{"own pick", db.BopMixtapeStatusVoting, true, true, false, 0, ErrOwnPick},
		{"didn't pick", db.BopMixtapeStatusVoting, false, false, false, 0, ErrDidNotPick},
		{"still picking", db.BopMixtapeStatusPicking, true, false, false, 0, ErrVotingClosed},
		{"voting over", db.BopMixtapeStatusScoring, true, false, false, 0, ErrVotingClosed},
		{"done, didn't pick", db.BopMixtapeStatusDone, false, false, false, 3, ErrVotingClosed},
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
	for _, status := range []db.MixtapeStatus{db.BopMixtapeStatusPicking, db.BopMixtapeStatusScoring, db.BopMixtapeStatusDone} {
		if err := CanChangeVotes(status); !errors.Is(err, ErrVotingClosed) {
			t.Errorf("%s: error = %v, want ErrVotingClosed", status, err)
		}
	}
	if err := CanChangeVotes(db.BopMixtapeStatusVoting); err != nil {
		t.Errorf("voting: error = %v, want nil", err)
	}
}
