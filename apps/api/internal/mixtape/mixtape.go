package mixtape

import (
	"errors"
	"fmt"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/jameshschuler/bop/apps/api/internal/db"
)

const (
	MaxThemeLength = 100
	MaxDaysAhead   = 60
)

var (
	ErrNotOwner      = errors.New("only the league owner can start a mixtape")
	ErrMixtapeOpen   = errors.New("finish the current mixtape before starting another")
	ErrPickingClosed = errors.New("picking has closed")
	ErrNotOwnerToEnd = errors.New("only the league owner can end picking or voting")
	ErrNothingToEnd  = errors.New("picking and voting are already over")
	ErrVotingClosed  = errors.New("voting isn't open")
	ErrOwnPick       = errors.New("you can't vote for your own pick")
	ErrNoVotesLeft   = errors.New("you've used all your votes, so remove one first")
	ErrDidNotPick    = errors.New("only players who picked a song can vote")
)

type Settings struct {
	Theme        string
	PicksCloseAt time.Time
	VotesCloseAt time.Time
}

// NewSettings tidies the theme and checks the rules. Every error it returns is safe to show the player.
func NewSettings(s Settings, now time.Time) (Settings, error) {
	s.Theme = strings.Join(strings.Fields(s.Theme), " ")
	if s.Theme == "" {
		return Settings{}, errors.New("theme is required")
	}
	if utf8.RuneCountInString(s.Theme) > MaxThemeLength {
		return Settings{}, fmt.Errorf("theme must be %d characters or fewer", MaxThemeLength)
	}
	if !s.PicksCloseAt.After(now) {
		return Settings{}, errors.New("picking must close in the future")
	}
	if !s.VotesCloseAt.After(s.PicksCloseAt) {
		return Settings{}, errors.New("voting must close after picking")
	}
	if s.VotesCloseAt.After(now.AddDate(0, 0, MaxDaysAhead)) {
		return Settings{}, fmt.Errorf("voting must close within %d days", MaxDaysAhead)
	}
	return s, nil
}

func CanStart(owner, hasOpenMixtape bool) error {
	if !owner {
		return ErrNotOwner
	}
	if hasOpenMixtape {
		return ErrMixtapeOpen
	}
	return nil
}

func CanChangePicks(status db.MixtapeStatus) error {
	if status != db.BopMixtapeStatusPicking {
		return ErrPickingClosed
	}
	return nil
}

func CanEndStage(owner bool, status db.MixtapeStatus) error {
	if !owner {
		return ErrNotOwnerToEnd
	}
	if status != db.BopMixtapeStatusPicking && status != db.BopMixtapeStatusVoting {
		return ErrNothingToEnd
	}
	return nil
}

func CanChangeVotes(status db.MixtapeStatus) error {
	if status != db.BopMixtapeStatusVoting {
		return ErrVotingClosed
	}
	return nil
}

func CanVote(status db.MixtapeStatus, picked, ownPick, voted bool, votesUsed, votesAllowed int32) error {
	if err := CanChangeVotes(status); err != nil {
		return err
	}
	if !picked {
		return ErrDidNotPick
	}
	if ownPick {
		return ErrOwnPick
	}
	if !voted && votesUsed >= votesAllowed {
		return ErrNoVotesLeft
	}
	return nil
}
