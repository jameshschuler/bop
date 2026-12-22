-- name: GetMixStart :one
select c.owner_id,
  exists (
    select 1 from bop.mixes m
    where m.club_id = c.id
      and bop.mix_status_now(m.picks_close_at, m.votes_close_at, m.scored_at) in ('picking', 'voting')
  ) as has_open_mix
from bop.clubs c
where c.id = @club_id
  and exists (select 1 from bop.club_players cp where cp.club_id = c.id and cp.user_id = @user_id);

-- name: CreateMix :one
insert into bop.mixes (club_id, theme, picks_close_at, votes_close_at, picks_per_player, votes_per_player, points_per_vote, podium_points)
select c.id, @theme, @picks_close_at, @votes_close_at, c.picks_per_player, c.votes_per_player, c.points_per_vote, c.podium_points
from bop.clubs c
where c.id = @club_id
  and not exists (
    select 1 from bop.mixes m
    where m.club_id = c.id
      and bop.mix_status_now(m.picks_close_at, m.votes_close_at, m.scored_at) in ('picking', 'voting')
  )
returning id;

-- name: LockClub :exec
select id from bop.clubs where id = @id for no key update;

-- name: LockMix :exec
select id from bop.mixes where id = @id for no key update;

-- name: GetMixForPlayer :one
select m.id, m.club_id, c.name as club_name, c.owner_id, m.theme, m.picks_close_at, m.votes_close_at,
  m.picks_per_player, m.votes_per_player,
  bop.mix_status_now(m.picks_close_at, m.votes_close_at, m.scored_at) as status,
  (
    select json_agg(json_build_object('userId', cp.user_id, 'displayName', pl.display_name, 'avatarUrl', bop.avatar_url(cp.user_id),
      'picks', (select count(*) from bop.picks p where p.mix_id = m.id and p.user_id = cp.user_id),
      'votes', (select count(*) from bop.votes v where v.mix_id = m.id and v.voter_id = cp.user_id),
      'votesAllowed', bop.votes_allowed(m.id, cp.user_id)) order by pl.display_name)
    from bop.club_players cp
    join bop.players pl on pl.user_id = cp.user_id
    where cp.club_id = m.club_id
  )::json as players,
  coalesce((
    select json_agg(json_build_object('id', p.id, 'appleMusicId', p.apple_music_id, 'title', p.title, 'artist', p.artist, 'artworkUrl', p.artwork_url, 'previewUrl', p.preview_url) order by p.created_at)
    from bop.picks p
    where p.mix_id = m.id and p.user_id = @user_id
  ), '[]')::json as my_picks,
  (case when bop.mix_status_now(m.picks_close_at, m.votes_close_at, m.scored_at) = 'picking' then '[]'::json else coalesce((
    select json_agg(json_build_object('id', p.id, 'appleMusicId', p.apple_music_id, 'title', p.title, 'artist', p.artist, 'artworkUrl', p.artwork_url, 'previewUrl', p.preview_url,
      'mine', p.user_id = @user_id,
      'voted', exists (select 1 from bop.votes v where v.pick_id = p.id and v.voter_id = @user_id)) order by md5(p.id::text))
    from bop.picks p
    where p.mix_id = m.id
  ), '[]'::json) end)::json as ballot,
  exists (select 1 from bop.picks p where p.mix_id = m.id and p.user_id = @user_id) as picked,
  (select count(*) from bop.votes v where v.mix_id = m.id and v.voter_id = @user_id)::int as votes_used,
  bop.votes_allowed(m.id, @user_id) as votes_allowed,
  coalesce((
    select json_agg(json_build_object('userId', r.user_id, 'displayName', pl.display_name, 'avatarUrl', bop.avatar_url(r.user_id),
      'rank', r.rank, 'votes', r.votes, 'voted', r.voted, 'points', r.points,
      'picks', (
        select json_agg(json_build_object('id', p.id, 'appleMusicId', p.apple_music_id, 'title', p.title, 'artist', p.artist, 'artworkUrl', p.artwork_url, 'previewUrl', p.preview_url,
          'votes', (select count(*) from bop.votes v where v.pick_id = p.id)) order by p.created_at)
        from bop.picks p
        where p.mix_id = m.id and p.user_id = r.user_id
      )) order by r.rank, pl.display_name)
    from bop.mix_results r
    join bop.players pl on pl.user_id = r.user_id
    where r.mix_id = m.id
  ), '[]')::json as results
from bop.mixes m
join bop.clubs c on c.id = m.club_id
where m.id = @id
  and exists (select 1 from bop.club_players cp where cp.club_id = m.club_id and cp.user_id = @user_id);

-- name: AddPick :one
insert into bop.picks (mix_id, user_id, apple_music_id, isrc, title, artist, artwork_url, preview_url)
select @mix_id, @user_id, @apple_music_id, @isrc, @title, @artist, @artwork_url, @preview_url
where (select count(*) from bop.picks p where p.mix_id = @mix_id and p.user_id = @user_id) < @picks_per_player::int
returning id, apple_music_id, title, artist, artwork_url, preview_url;

-- name: RemovePick :execrows
delete from bop.picks
where id = @id and mix_id = @mix_id and user_id = @user_id;

-- name: EndPicking :execrows
update bop.mixes
set picks_close_at = now()
where id = @id and now() < picks_close_at;

-- name: EndVoting :execrows
update bop.mixes
set votes_close_at = now()
where id = @id and picks_close_at < now() and now() < votes_close_at;

-- name: GetVoteTarget :one
select p.user_id as owner_id,
  exists (select 1 from bop.votes v where v.pick_id = p.id and v.voter_id = @voter_id) as voted
from bop.picks p
where p.id = @pick_id and p.mix_id = @mix_id;

-- name: AddVote :execrows
insert into bop.votes (mix_id, voter_id, pick_id)
select p.mix_id, @voter_id, p.id
from bop.picks p
join bop.mixes m on m.id = p.mix_id
where p.id = @pick_id and p.mix_id = @mix_id and p.user_id <> @voter_id
  and bop.mix_status_now(m.picks_close_at, m.votes_close_at, m.scored_at) = 'voting'
  and (select count(*) from bop.votes v where v.mix_id = @mix_id and v.voter_id = @voter_id) < bop.votes_allowed(@mix_id, @voter_id)
on conflict (voter_id, pick_id) do nothing;

-- name: RemoveVote :exec
delete from bop.votes v
using bop.mixes m
where v.voter_id = @voter_id and v.pick_id = @pick_id and v.mix_id = @mix_id
  and m.id = v.mix_id
  and bop.mix_status_now(m.picks_close_at, m.votes_close_at, m.scored_at) = 'voting';

-- name: UpdateMix :execrows
update bop.mixes
set theme = @theme, picks_close_at = @picks_close_at, votes_close_at = @votes_close_at
where id = @id and bop.mix_status_now(picks_close_at, votes_close_at, scored_at) = @status::bop.mix_status;

-- name: DeleteMix :exec
delete from bop.mixes where id = @id;
