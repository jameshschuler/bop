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
returning id;

-- name: GetMixtapeForPlayer :one
select m.id, m.league_id, l.name as league_name, l.owner_id, m.theme, m.picks_close_at, m.votes_close_at,
  m.picks_per_player, m.votes_per_player,
  bop.mixtape_status_now(m.picks_close_at, m.votes_close_at, m.scored_at) as status,
  (
    select json_agg(json_build_object('userId', lp.user_id, 'displayName', pl.display_name,
      'picks', (select count(*) from bop.picks p where p.mixtape_id = m.id and p.user_id = lp.user_id)) order by pl.display_name)
    from bop.league_players lp
    join bop.players pl on pl.user_id = lp.user_id
    where lp.league_id = m.league_id
  )::json as players,
  coalesce((
    select json_agg(json_build_object('id', p.id, 'appleMusicId', p.apple_music_id, 'title', p.title, 'artist', p.artist, 'artworkUrl', p.artwork_url) order by p.created_at)
    from bop.picks p
    where p.mixtape_id = m.id and p.user_id = @user_id
  ), '[]')::json as my_picks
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
