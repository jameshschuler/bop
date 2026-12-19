-- name: CreateClub :one
with club as (
  insert into bop.clubs (name, owner_id, invite_code, picks_per_player, votes_per_player, points_per_vote, podium_points, allow_guests)
  values (@name, @owner_id, @invite_code, @picks_per_player, @votes_per_player, @points_per_vote, @podium_points, @allow_guests)
  returning id, owner_id
), owner as (
  insert into bop.club_players (club_id, user_id)
  select id, owner_id from club
)
select id from club;

-- name: ListClubsForPlayer :many
select c.id, c.name, c.owner_id,
  (select count(*) from bop.club_players members where members.club_id = c.id)::int as player_count
from bop.clubs c
join bop.club_players cp on cp.club_id = c.id
where cp.user_id = $1
order by cp.joined_at desc;

-- name: GetClubForPlayer :one
select c.id, c.name, c.owner_id, c.invite_code, c.picks_per_player, c.votes_per_player, c.points_per_vote, c.podium_points, c.allow_guests,
  (select json_agg(json_build_object('userId', s.user_id, 'displayName', s.display_name, 'joinedAt', s.joined_at,
      'points', s.points, 'rank', s.rank) order by s.rank, s.joined_at, s.display_name)
    from (
      select cp.user_id, p.display_name, cp.joined_at, t.points, rank() over (order by t.points desc) as rank
      from bop.club_players cp
      join bop.players p on p.user_id = cp.user_id
      cross join lateral (
        select coalesce(sum(r.points), 0)::int as points
        from bop.mix_results r
        join bop.mixes m on m.id = r.mix_id
        where m.club_id = c.id and r.user_id = cp.user_id
      ) t
      where cp.club_id = c.id
    ) s)::json as players,
  coalesce((
    select json_agg(json_build_object('id', m.id, 'theme', m.theme, 'picksCloseAt', m.picks_close_at, 'votesCloseAt', m.votes_close_at,
      'status', bop.mix_status_now(m.picks_close_at, m.votes_close_at, m.scored_at)) order by m.created_at desc)
    from bop.mixes m
    where m.club_id = c.id
  ), '[]')::json as mixes,
  exists (
    select 1 from bop.mixes m
    where m.club_id = c.id and bop.mix_status_now(m.picks_close_at, m.votes_close_at, m.scored_at) = 'scoring'
  ) as has_mix_to_score
from bop.clubs c
where c.id = @id
  and exists (select 1 from bop.club_players cp where cp.club_id = c.id and cp.user_id = @user_id);

-- name: GetInvite :one
select c.id, c.name, o.display_name as owner_name,
  (select count(*) from bop.club_players members where members.club_id = c.id)::int as player_count,
  c.allow_guests
from bop.clubs c
join bop.players o on o.user_id = c.owner_id
where c.invite_code = $1;

-- name: AddClubPlayer :exec
insert into bop.club_players (club_id, user_id)
values (@club_id, @user_id)
on conflict (club_id, user_id) do nothing;
