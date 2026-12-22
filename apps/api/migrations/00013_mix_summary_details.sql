-- +goose Up
-- Adds how many players are done with the current stage, the winner of a finished mix and the player's own result.
-- A mix where nobody got a vote has no winner, even though every picker shares first place.
-- +goose StatementBegin
create or replace function bop.mix_summary(m bop.mixes, for_player uuid) returns json language sql stable as $$
  select json_build_object(
    'id', m.id,
    'theme', m.theme,
    'picksCloseAt', m.picks_close_at,
    'votesCloseAt', m.votes_close_at,
    'status', bop.mix_status_now(m.picks_close_at, m.votes_close_at, m.scored_at),
    'picksPerPlayer', m.picks_per_player,
    'picks', (select count(*) from bop.picks p where p.mix_id = m.id and p.user_id = for_player),
    'votes', (select count(*) from bop.votes v where v.mix_id = m.id and v.voter_id = for_player),
    'votesAllowed', bop.votes_allowed(m.id, for_player),
    'progress', case bop.mix_status_now(m.picks_close_at, m.votes_close_at, m.scored_at)
      when 'picking' then (
        select json_build_object(
          'done', count(*) filter (where (select count(*) from bop.picks p where p.mix_id = m.id and p.user_id = cp.user_id) >= m.picks_per_player),
          'total', count(*))
        from bop.club_players cp
        where cp.club_id = m.club_id)
      when 'voting' then (
        select json_build_object(
          'done', count(*) filter (where (select count(*) from bop.votes v where v.mix_id = m.id and v.voter_id = pickers.user_id) >= bop.votes_allowed(m.id, pickers.user_id)),
          'total', count(*))
        from (select distinct p.user_id from bop.picks p where p.mix_id = m.id) pickers)
    end,
    'winner', (
      select json_build_object(
        'displayName', pl.display_name,
        'ties', (select count(*) - 1 from bop.mix_results t where t.mix_id = m.id and t.rank = 1 and t.votes > 0),
        'title', top.title,
        'artist', top.artist,
        'artworkUrl', top.artwork_url)
      from bop.mix_results r
      join bop.players pl on pl.user_id = r.user_id
      cross join lateral (
        select p.title, p.artist, p.artwork_url
        from bop.picks p
        where p.mix_id = m.id and p.user_id = r.user_id
        order by (select count(*) from bop.votes v where v.pick_id = p.id) desc, p.created_at
        limit 1
      ) top
      where r.mix_id = m.id and r.rank = 1 and r.votes > 0
      order by pl.display_name
      limit 1),
    'myResult', (
      select json_build_object('rank', r.rank, 'points', r.points)
      from bop.mix_results r
      where r.mix_id = m.id and r.user_id = for_player)
  )
$$;
-- +goose StatementEnd

-- +goose Down
-- +goose StatementBegin
create or replace function bop.mix_summary(m bop.mixes, for_player uuid) returns json language sql stable as $$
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
