-- name: CreateLeague :one
with league as (
  insert into bop.leagues (name, owner_id, invite_code, picks_per_player, votes_per_player, points_per_vote, podium_points, allow_guests)
  values (@name, @owner_id, @invite_code, @picks_per_player, @votes_per_player, @points_per_vote, @podium_points, @allow_guests)
  returning id, owner_id
), owner as (
  insert into bop.league_players (league_id, user_id)
  select id, owner_id from league
)
select id from league;

-- name: ListLeaguesForPlayer :many
select l.id, l.name, l.owner_id,
  (select count(*) from bop.league_players c where c.league_id = l.id)::int as player_count
from bop.leagues l
join bop.league_players lp on lp.league_id = l.id
where lp.user_id = $1
order by lp.joined_at desc;

-- name: GetLeagueForPlayer :one
select l.id, l.name, l.owner_id, l.invite_code, l.picks_per_player, l.votes_per_player, l.points_per_vote, l.podium_points, l.allow_guests,
  (select json_agg(json_build_object('userId', lp.user_id, 'displayName', p.display_name, 'joinedAt', lp.joined_at) order by lp.joined_at, p.display_name)
    from bop.league_players lp
    join bop.players p on p.user_id = lp.user_id
    where lp.league_id = l.id)::json as players,
  coalesce((
    select json_agg(json_build_object('id', m.id, 'theme', m.theme, 'picksCloseAt', m.picks_close_at, 'votesCloseAt', m.votes_close_at,
      'status', bop.mixtape_status_now(m.picks_close_at, m.votes_close_at, m.scored_at)) order by m.created_at desc)
    from bop.mixtapes m
    where m.league_id = l.id
  ), '[]')::json as mixtapes
from bop.leagues l
where l.id = @id
  and exists (select 1 from bop.league_players lp where lp.league_id = l.id and lp.user_id = @user_id);

-- name: GetInvite :one
select l.id, l.name, o.display_name as owner_name,
  (select count(*) from bop.league_players c where c.league_id = l.id)::int as player_count,
  l.allow_guests
from bop.leagues l
join bop.players o on o.user_id = l.owner_id
where l.invite_code = $1;

-- name: AddLeaguePlayer :exec
insert into bop.league_players (league_id, user_id)
values (@league_id, @user_id)
on conflict (league_id, user_id) do nothing;
