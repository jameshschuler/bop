package club

import (
	"crypto/rand"
	"errors"
	"fmt"
	"strings"
	"unicode/utf8"
)

const (
	MaxNameLength     = 60
	MaxPicksPerPlayer = 5
	MaxVotesPerPlayer = 10
	MaxPoints         = 100
	MaxPodiumPlaces   = 10
)

type Settings struct {
	Name           string
	PicksPerPlayer int32
	VotesPerPlayer int32
	PointsPerVote  int32
	PodiumPoints   []int32
	AllowGuests    bool
}

// NewSettings tidies the name and checks the rules. Every error it returns is safe to show the player.
func NewSettings(s Settings) (Settings, error) {
	s.Name = strings.Join(strings.Fields(s.Name), " ")
	if s.Name == "" {
		return Settings{}, errors.New("name is required")
	}
	if utf8.RuneCountInString(s.Name) > MaxNameLength {
		return Settings{}, fmt.Errorf("name must be %d characters or fewer", MaxNameLength)
	}
	if s.PicksPerPlayer < 1 || s.PicksPerPlayer > MaxPicksPerPlayer {
		return Settings{}, fmt.Errorf("songs per player must be between 1 and %d", MaxPicksPerPlayer)
	}
	if s.VotesPerPlayer < 1 || s.VotesPerPlayer > MaxVotesPerPlayer {
		return Settings{}, fmt.Errorf("votes per player must be between 1 and %d", MaxVotesPerPlayer)
	}
	if !validPoints(s.PointsPerVote) {
		return Settings{}, fmt.Errorf("points per vote must be between 0 and %d", MaxPoints)
	}
	if len(s.PodiumPoints) == 0 || len(s.PodiumPoints) > MaxPodiumPlaces {
		return Settings{}, fmt.Errorf("podium needs 1 to %d places", MaxPodiumPlaces)
	}
	for i, points := range s.PodiumPoints {
		if !validPoints(points) {
			return Settings{}, fmt.Errorf("podium points must be between 0 and %d", MaxPoints)
		}
		if i > 0 && points > s.PodiumPoints[i-1] {
			return Settings{}, errors.New("a lower place can't get more podium points than a higher one")
		}
	}
	return s, nil
}

func validPoints(points int32) bool {
	return points >= 0 && points <= MaxPoints
}

var ErrNotClubOwner = errors.New("only the club owner can change the club")

func CanManage(owner bool) error {
	if !owner {
		return ErrNotClubOwner
	}
	return nil
}

// CanStart and CanJoin return errors that are safe to show the player.
func CanStart(guest bool) error {
	if guest {
		return errors.New("add your email before you start a club")
	}
	return nil
}

func CanJoin(guest, allowGuests bool) error {
	if guest && !allowGuests {
		return errors.New("add your email to join this club")
	}
	return nil
}

func NewInviteCode() string {
	return rand.Text()
}
