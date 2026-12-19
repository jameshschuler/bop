package db

import (
	"context"
	"fmt"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Store runs the writes that need a transaction. Writes guarded by a count lock a row first, so a
// second request waits for the first to commit and then counts its row too.
type Store struct {
	*Queries
	pool *pgxpool.Pool
}

func NewStore(pool *pgxpool.Pool) *Store {
	return &Store{Queries: New(pool), pool: pool}
}

func inTx[T any](ctx context.Context, s *Store, fn func(q *Queries) (T, error)) (T, error) {
	var result T
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		var err error
		result, err = fn(s.WithTx(tx))
		return err
	})
	return result, err
}

func (s *Store) CreateMix(ctx context.Context, arg CreateMixParams) (uuid.UUID, error) {
	return inTx(ctx, s, func(q *Queries) (uuid.UUID, error) {
		if err := q.LockClub(ctx, arg.ClubID); err != nil {
			return uuid.Nil, fmt.Errorf("lock club: %w", err)
		}
		return q.CreateMix(ctx, arg)
	})
}

func (s *Store) AddPick(ctx context.Context, arg AddPickParams) (AddPickRow, error) {
	return inTx(ctx, s, func(q *Queries) (AddPickRow, error) {
		if err := q.LockMix(ctx, arg.MixID); err != nil {
			return AddPickRow{}, fmt.Errorf("lock mix: %w", err)
		}
		return q.AddPick(ctx, arg)
	})
}

func (s *Store) AddVote(ctx context.Context, arg AddVoteParams) (int64, error) {
	return inTx(ctx, s, func(q *Queries) (int64, error) {
		if err := q.LockMix(ctx, arg.MixID); err != nil {
			return 0, fmt.Errorf("lock mix: %w", err)
		}
		return q.AddVote(ctx, arg)
	})
}

// ScoreMix marks the mix scored before counting its votes, so a vote still waiting on the
// mix's lock is either counted or refused. It reports false when the mix was already scored
// or voting hasn't closed.
func (s *Store) ScoreMix(ctx context.Context, m ListMixesToScoreRow, score func(ListMixesToScoreRow, []ListTalliesRow) []AddResultParams) (bool, error) {
	return inTx(ctx, s, func(q *Queries) (bool, error) {
		marked, err := q.MarkScored(ctx, m.ID)
		if err != nil {
			return false, fmt.Errorf("mark scored: %w", err)
		}
		if marked == 0 {
			return false, nil
		}
		tallies, err := q.ListTallies(ctx, m.ID)
		if err != nil {
			return false, fmt.Errorf("list tallies: %w", err)
		}
		for _, result := range score(m, tallies) {
			if err := q.AddResult(ctx, result); err != nil {
				return false, fmt.Errorf("add result: %w", err)
			}
		}
		return true, nil
	})
}
