package httpapi

import (
	"context"
	"fmt"

	"github.com/google/uuid"
	"github.com/jameshschuler/bop/apps/api/internal/mixtape"
)

func (s *Server) scoreLeague(ctx context.Context, leagueID uuid.UUID) error {
	due, err := s.store.ListMixtapesToScore(ctx, leagueID)
	if err != nil {
		return fmt.Errorf("list mixtapes to score: %w", err)
	}
	for _, m := range due {
		if _, err := s.store.ScoreMixtape(ctx, m, mixtape.Score); err != nil {
			return fmt.Errorf("score mixtape: %w", err)
		}
	}
	return nil
}
