package httpapi

import (
	"context"
	"fmt"

	"github.com/google/uuid"
	"github.com/jameshschuler/bop/apps/api/internal/mix"
)

func (s *Server) scoreClub(ctx context.Context, clubID uuid.UUID) error {
	due, err := s.store.ListMixesToScore(ctx, clubID)
	if err != nil {
		return fmt.Errorf("list mixes to score: %w", err)
	}
	for _, m := range due {
		if _, err := s.store.ScoreMix(ctx, m, mix.Score); err != nil {
			return fmt.Errorf("score mix: %w", err)
		}
	}
	return nil
}
