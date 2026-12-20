-- +goose Up
-- A mix as one player sees it in a list: its stage, and how far they've got with picking and voting.
-- +goose StatementBegin
create function bop.mix_summary(m bop.mixes, for_player uuid) returns json language sql stable as $$
  select json_build_object(
    'id', m.id,
    'theme', m.theme,
    'picksCloseAt', m.picks_close_at,
    'votesCloseAt', m.votes_close_at,
    'status', bop.mix_status_now(m.picks_close_at, m.votes_close_at, m.scored_at),
    'picksPerPlayer', m.picks_per_player,
    'picks', (select count(*) from bop.picks p where p.mix_id = m.id and p.user_id = for_player),
    'votes', (select count(*) from bop.votes v where v.mix_id = m.id and v.voter_id = for_player),
    'votesAllowed', bop.votes_allowed(m.id, for_player)
  )
$$;
-- +goose StatementEnd

revoke all on function bop.mix_summary(bop.mixes, uuid) from public, anon, authenticated;

-- +goose Down
drop function bop.mix_summary(bop.mixes, uuid);
