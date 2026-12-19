-- name: GetMixtapeStart :one
select l.owner_id,
  exists (
    select 1 from bop.mixtapes m
    where m.league_id = l.id
      and bop.mixtape_status_now(m.picks_close_at, m.votes_close_at, m.scored_at) in ('picking', 'voting')
  ) as has_open_mixtape
from bop.leagues l
where l.id = @league_id
  and exists (select 1 from bop.league_players lp where lp.league_id = l.id and lp.user_id = @user_id);

-- name: CreateMixtape :one
insert into bop.mixtapes (league_id, theme, picks_close_at, votes_close_at, picks_per_player, votes_per_player, points_per_vote, podium_points)
select l.id, @theme, @picks_close_at, @votes_close_at, l.picks_per_player, l.votes_per_player, l.points_per_vote, l.podium_points
from bop.leagues l
where l.id = @league_id
  and not exists (
    select 1 from bop.mixtapes m
    where m.league_id = l.id
      and bop.mixtape_status_now(m.picks_close_at, m.votes_close_at, m.scored_at) in ('picking', 'voting')
  )
returning id;

-- name: LockLeague :exec
select id from bop.leagues where id = @id for no key update;

-- name: LockMixtape :exec
select id from bop.mixtapes where id = @id for no key update;

-- name: GetMixtapeForPlayer :one
select m.id, m.league_id, l.name as league_name, l.owner_id, m.theme, m.picks_close_at, m.votes_close_at,
  m.picks_per_player, m.votes_per_player,
  bop.mixtape_status_now(m.picks_close_at, m.votes_close_at, m.scored_at) as status,
  (
    select json_agg(json_build_object('userId', lp.user_id, 'displayName', pl.display_name,
      'picks', (select count(*) from bop.picks p where p.mixtape_id = m.id and p.user_id = lp.user_id),
      'votes', (select count(*) from bop.votes v where v.mixtape_id = m.id and v.voter_id = lp.user_id),
      'votesAllowed', bop.votes_allowed(m.id, lp.user_id)) order by pl.display_name)
    from bop.league_players lp
    join bop.players pl on pl.user_id = lp.user_id
    where lp.league_id = m.league_id
  )::json as players,
  coalesce((
    select json_agg(json_build_object('id', p.id, 'appleMusicId', p.apple_music_id, 'title', p.title, 'artist', p.artist, 'artworkUrl', p.artwork_url) order by p.created_at)
    from bop.picks p
    where p.mixtape_id = m.id and p.user_id = @user_id
  ), '[]')::json as my_picks,
  (case when bop.mixtape_status_now(m.picks_close_at, m.votes_close_at, m.scored_at) = 'picking' then '[]'::json else coalesce((
    select json_agg(json_build_object('id', p.id, 'appleMusicId', p.apple_music_id, 'title', p.title, 'artist', p.artist, 'artworkUrl', p.artwork_url,
      'mine', p.user_id = @user_id,
      'voted', exists (select 1 from bop.votes v where v.pick_id = p.id and v.voter_id = @user_id)) order by md5(p.id::text))
    from bop.picks p
    where p.mixtape_id = m.id
  ), '[]'::json) end)::json as ballot,
  exists (select 1 from bop.picks p where p.mixtape_id = m.id and p.user_id = @user_id) as picked,
  (select count(*) from bop.votes v where v.mixtape_id = m.id and v.voter_id = @user_id)::int as votes_used,
  bop.votes_allowed(m.id, @user_id) as votes_allowed,
  coalesce((
    select json_agg(json_build_object('userId', r.user_id, 'displayName', pl.display_name,
      'rank', r.rank, 'votes', r.votes, 'voted', r.voted, 'points', r.points,
      'picks', (
        select json_agg(json_build_object('id', p.id, 'appleMusicId', p.apple_music_id, 'title', p.title, 'artist', p.artist, 'artworkUrl', p.artwork_url,
          'votes', (select count(*) from bop.votes v where v.pick_id = p.id)) order by p.created_at)
        from bop.picks p
        where p.mixtape_id = m.id and p.user_id = r.user_id
      )) order by r.rank, pl.display_name)
    from bop.mixtape_results r
    join bop.players pl on pl.user_id = r.user_id
    where r.mixtape_id = m.id
  ), '[]')::json as results
from bop.mixtapes m
join bop.leagues l on l.id = m.league_id
where m.id = @id
  and exists (select 1 from bop.league_players lp where lp.league_id = m.league_id and lp.user_id = @user_id);

-- name: AddPick :one
insert into bop.picks (mixtape_id, user_id, apple_music_id, isrc, title, artist, artwork_url)
select @mixtape_id, @user_id, @apple_music_id, @isrc, @title, @artist, @artwork_url
where (select count(*) from bop.picks p where p.mixtape_id = @mixtape_id and p.user_id = @user_id) < @picks_per_player::int
returning id, apple_music_id, title, artist, artwork_url;

-- name: RemovePick :execrows
delete from bop.picks
where id = @id and mixtape_id = @mixtape_id and user_id = @user_id;

-- name: EndPicking :execrows
update bop.mixtapes
set picks_close_at = now()
where id = @id and now() < picks_close_at;

-- name: EndVoting :execrows
update bop.mixtapes
set votes_close_at = now()
where id = @id and picks_close_at < now() and now() < votes_close_at;

-- name: GetVoteTarget :one
select p.user_id as owner_id,
  exists (select 1 from bop.votes v where v.pick_id = p.id and v.voter_id = @voter_id) as voted
from bop.picks p
where p.id = @pick_id and p.mixtape_id = @mixtape_id;

-- name: AddVote :execrows
insert into bop.votes (mixtape_id, voter_id, pick_id)
select p.mixtape_id, @voter_id, p.id
from bop.picks p
join bop.mixtapes m on m.id = p.mixtape_id
where p.id = @pick_id and p.mixtape_id = @mixtape_id and p.user_id <> @voter_id
  and bop.mixtape_status_now(m.picks_close_at, m.votes_close_at, m.scored_at) = 'voting'
  and (select count(*) from bop.votes v where v.mixtape_id = @mixtape_id and v.voter_id = @voter_id) < bop.votes_allowed(@mixtape_id, @voter_id)
on conflict (voter_id, pick_id) do nothing;

-- name: RemoveVote :exec
delete from bop.votes v
using bop.mixtapes m
where v.voter_id = @voter_id and v.pick_id = @pick_id and v.mixtape_id = @mixtape_id
  and m.id = v.mixtape_id
  and bop.mixtape_status_now(m.picks_close_at, m.votes_close_at, m.scored_at) = 'voting';
