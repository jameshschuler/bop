package mix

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
	ErrNotOwner       = errors.New("only the club owner can start a mix")
	ErrMixOpen        = errors.New("finish the current mix before starting another")
	ErrPickingClosed  = errors.New("picking has closed")
	ErrNotOwnerToEnd  = errors.New("only the club owner can end picking or voting")
	ErrNothingToEnd   = errors.New("picking and voting are already over")
	ErrVotingClosed   = errors.New("voting isn't open")
	ErrOwnPick        = errors.New("you can't vote for your own pick")
	ErrNoVotesLeft    = errors.New("you've used all your votes, so remove one first")
	ErrDidNotPick     = errors.New("only players who picked a song can vote")
	ErrNotOwnerToEdit = errors.New("only the club owner can change this mix")
	ErrMixFinished    = errors.New("voting has closed, so this mix can't change")
)

type Settings struct {
	Theme        string
	PicksCloseAt time.Time
	VotesCloseAt time.Time
}

// NewSettings tidies the theme and checks the rules. Every error it returns is safe to show the player.
func NewSettings(s Settings, now time.Time) (Settings, error) {
	if !s.PicksCloseAt.After(now) {
		return Settings{}, errors.New("picking must close in the future")
	}
	return checkSettings(s, now)
}

// EditSettings checks an owner's changes to an open mix. Once picking has closed, its close time can't
// move, so only the theme and when voting closes change.
func EditSettings(status db.MixStatus, current, requested Settings, now time.Time) (Settings, error) {
	switch status {
	case db.BopMixStatusPicking:
		return NewSettings(requested, now)
	case db.BopMixStatusVoting:
		requested.PicksCloseAt = current.PicksCloseAt
		return checkSettings(requested, now)
	default:
		return Settings{}, ErrMixFinished
	}
}

func CanManage(owner bool) error {
	if !owner {
		return ErrNotOwnerToEdit
	}
	return nil
}

func checkSettings(s Settings, now time.Time) (Settings, error) {
	s.Theme = strings.Join(strings.Fields(s.Theme), " ")
	if s.Theme == "" {
		return Settings{}, errors.New("theme is required")
	}
	if utf8.RuneCountInString(s.Theme) > MaxThemeLength {
		return Settings{}, fmt.Errorf("theme must be %d characters or fewer", MaxThemeLength)
	}
	if !s.VotesCloseAt.After(now) {
		return Settings{}, errors.New("voting must close in the future")
	}
	if !s.VotesCloseAt.After(s.PicksCloseAt) {
		return Settings{}, errors.New("voting must close after picking")
	}
	if s.VotesCloseAt.After(now.AddDate(0, 0, MaxDaysAhead)) {
		return Settings{}, fmt.Errorf("voting must close within %d days", MaxDaysAhead)
	}
	return s, nil
}

func CanStart(owner, hasOpenMix bool) error {
	if !owner {
		return ErrNotOwner
	}
	if hasOpenMix {
		return ErrMixOpen
	}
	return nil
}

func CanChangePicks(status db.MixStatus) error {
	if status != db.BopMixStatusPicking {
		return ErrPickingClosed
	}
	return nil
}

func CanEndStage(owner bool, status db.MixStatus) error {
	if !owner {
		return ErrNotOwnerToEnd
	}
	if status != db.BopMixStatusPicking && status != db.BopMixStatusVoting {
		return ErrNothingToEnd
	}
	return nil
}

func CanChangeVotes(status db.MixStatus) error {
	if status != db.BopMixStatusVoting {
		return ErrVotingClosed
	}
	return nil
}

func CanVote(status db.MixStatus, picked, ownPick, voted bool, votesUsed, votesAllowed int32) error {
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
