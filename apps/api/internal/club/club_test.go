package club

import (
	"errors"
	"slices"
	"strings"
	"testing"
)

var valid = Settings{Name: "Road Trip", PicksPerPlayer: 1, VotesPerPlayer: 3, PointsPerVote: 1, PodiumPoints: []int32{3, 2, 1}}

func with(change func(*Settings)) Settings {
	s := valid
	s.PodiumPoints = slices.Clone(valid.PodiumPoints)
	change(&s)
	return s
}

func TestNewSettings(t *testing.T) {
	got, err := NewSettings(with(func(s *Settings) { s.Name = "  Friday   Bangers " }))
	if err != nil {
		t.Fatal(err)
	}
	want := with(func(s *Settings) { s.Name = "Friday Bangers" })
	if got.Name != want.Name || got.PicksPerPlayer != 1 || got.VotesPerPlayer != 3 || got.PointsPerVote != 1 || !slices.Equal(got.PodiumPoints, want.PodiumPoints) {
		t.Errorf("settings = %+v, want %+v", got, want)
	}
}

func TestNewSettingsAllowsLimits(t *testing.T) {
	tests := []struct {
		name     string
		settings Settings
	}{
		{"longest name", with(func(s *Settings) { s.Name = strings.Repeat("é", MaxNameLength) })},
		{"most songs per player", with(func(s *Settings) { s.PicksPerPlayer = MaxPicksPerPlayer })},
		{"one vote per player", with(func(s *Settings) { s.VotesPerPlayer = 1 })},
		{"most votes per player", with(func(s *Settings) { s.VotesPerPlayer = MaxVotesPerPlayer })},
		{"no points per vote", with(func(s *Settings) { s.PointsPerVote = 0 })},
		{"most points per vote", with(func(s *Settings) { s.PointsPerVote = MaxPoints })},
		{"one place", with(func(s *Settings) { s.PodiumPoints = []int32{5} })},
		{"most places", with(func(s *Settings) { s.PodiumPoints = []int32{10, 9, 8, 7, 6, 5, 4, 3, 2, 1} })},
		{"ties on the podium", with(func(s *Settings) { s.PodiumPoints = []int32{3, 3, 0} })},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if _, err := NewSettings(tt.settings); err != nil {
				t.Errorf("error = %v, want nil", err)
			}
		})
	}
}

func TestNewSettingsRejects(t *testing.T) {
	tests := []struct {
		name     string
		settings Settings
		want     string
	}{
		{"blank name", with(func(s *Settings) { s.Name = "   " }), "name is required"},
		{"long name", with(func(s *Settings) { s.Name = strings.Repeat("a", MaxNameLength+1) }), "name must be 60 characters or fewer"},
		{"no songs per player", with(func(s *Settings) { s.PicksPerPlayer = 0 }), "songs per player must be between 1 and 5"},
		{"too many songs per player", with(func(s *Settings) { s.PicksPerPlayer = MaxPicksPerPlayer + 1 }), "songs per player must be between 1 and 5"},
		{"no votes per player", with(func(s *Settings) { s.VotesPerPlayer = 0 }), "votes per player must be between 1 and 10"},
		{"too many votes per player", with(func(s *Settings) { s.VotesPerPlayer = MaxVotesPerPlayer + 1 }), "votes per player must be between 1 and 10"},
		{"negative points per vote", with(func(s *Settings) { s.PointsPerVote = -1 }), "points per vote must be between 0 and 100"},
		{"too many points per vote", with(func(s *Settings) { s.PointsPerVote = MaxPoints + 1 }), "points per vote must be between 0 and 100"},
		{"no podium", with(func(s *Settings) { s.PodiumPoints = nil }), "podium needs 1 to 10 places"},
		{"too many places", with(func(s *Settings) { s.PodiumPoints = make([]int32, MaxPodiumPlaces+1) }), "podium needs 1 to 10 places"},
		{"negative podium points", with(func(s *Settings) { s.PodiumPoints = []int32{3, -1} }), "podium points must be between 0 and 100"},
		{"too many podium points", with(func(s *Settings) { s.PodiumPoints = []int32{MaxPoints + 1} }), "podium points must be between 0 and 100"},
		{"lower place gets more", with(func(s *Settings) { s.PodiumPoints = []int32{2, 3, 1} }), "a lower place can't get more podium points than a higher one"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			_, err := NewSettings(tt.settings)
			if err == nil || err.Error() != tt.want {
				t.Errorf("error = %v, want %q", err, tt.want)
			}
		})
	}
}

func TestCanStart(t *testing.T) {
	if err := CanStart(false); err != nil {
		t.Errorf("player: error = %v, want nil", err)
	}
	if err := CanStart(true); err == nil || err.Error() != "add your email before you start a club" {
		t.Errorf("guest: error = %v, want the add-email message", err)
	}
}

func TestCanJoin(t *testing.T) {
	tests := []struct {
		name        string
		guest       bool
		allowGuests bool
		wantErr     string
	}{
		{"player, guests allowed", false, true, ""},
		{"player, email only", false, false, ""},
		{"guest, guests allowed", true, true, ""},
		{"guest, email only", true, false, "add your email to join this club"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			err := CanJoin(tt.guest, tt.allowGuests)
			if got := errorText(err); got != tt.wantErr {
				t.Errorf("error = %q, want %q", got, tt.wantErr)
			}
		})
	}
}

func errorText(err error) string {
	if err == nil {
		return ""
	}
	return err.Error()
}

func TestNewInviteCode(t *testing.T) {
	first, second := NewInviteCode(), NewInviteCode()
	if len(first) != 26 {
		t.Errorf("len = %d, want 26", len(first))
	}
	if first == second {
		t.Errorf("two invite codes are both %q", first)
	}
}

func TestCanManage(t *testing.T) {
	if err := CanManage(true); err != nil {
		t.Errorf("owner: error = %v, want nil", err)
	}
	if err := CanManage(false); !errors.Is(err, ErrNotClubOwner) {
		t.Errorf("player: error = %v, want ErrNotClubOwner", err)
	}
}
