-- name: GetPlayer :one
select display_name, coalesce(bop.avatar_url(user_id), '')::text as avatar_url from bop.players where user_id = $1;

-- name: SetPlayerName :one
insert into bop.players (user_id, display_name)
values ($1, $2)
on conflict (user_id) do update
set display_name = excluded.display_name, updated_at = now()
returning display_name, coalesce(bop.avatar_url(user_id), '')::text as avatar_url;

-- name: GetPlayerStats :one
select
  (select count(*) from bop.club_players cp where cp.user_id = @user_id)::int as clubs,
  count(r.mix_id)::int as mixes_played,
  (count(*) filter (where r.rank = 1 and r.votes > 0))::int as wins,
  (count(*) filter (where r.rank <= 3 and r.votes > 0 and r.voted))::int as podiums,
  coalesce(sum(r.points), 0)::int as points,
  coalesce(sum(r.votes), 0)::int as votes,
  (
    select json_build_object('id', p.id, 'appleMusicId', p.apple_music_id, 'title', p.title, 'artist', p.artist,
      'artworkUrl', p.artwork_url, 'previewUrl', p.preview_url, 'theme', m.theme, 'votes', count(v.pick_id))
    from bop.picks p
    join bop.mixes m on m.id = p.mix_id
    join bop.votes v on v.pick_id = p.id
    where p.user_id = @user_id and m.scored_at is not null
    group by p.id, m.theme
    order by count(v.pick_id) desc, p.created_at
    limit 1
  )::json as best_pick
from bop.mix_results r
where r.user_id = @user_id;
