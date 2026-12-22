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
  (select count(*) from bop.club_players members where members.club_id = c.id)::int as player_count,
  (select count(*) from bop.mixes m where m.club_id = c.id)::int as mix_count,
  (select count(*) from bop.mixes m where m.club_id = c.id and m.scored_at is not null)::int as scored_mix_count,
  (select st.points from bop.club_standings st where st.club_id = c.id and st.user_id = @user_id)::int as my_points,
  (select st.rank from bop.club_standings st where st.club_id = c.id and st.user_id = @user_id)::int as my_rank,
  (select bop.mix_summary(m, @user_id) from bop.mixes m where m.club_id = c.id order by m.created_at desc limit 1)::json as latest_mix
from bop.clubs c
join bop.club_players cp on cp.club_id = c.id
where cp.user_id = @user_id
order by cp.joined_at desc;

-- name: GetClubForPlayer :one
select c.id, c.name, c.owner_id, c.invite_code, c.picks_per_player, c.votes_per_player, c.points_per_vote, c.podium_points, c.allow_guests,
  (select json_agg(json_build_object('userId', cp.user_id, 'displayName', p.display_name, 'avatarUrl', bop.avatar_url(cp.user_id), 'joinedAt', cp.joined_at,
      'points', st.points, 'rank', st.rank, 'votes', st.votes, 'wins', st.wins, 'mixesPlayed', st.mixes_played) order by st.rank, cp.joined_at, p.display_name)
    from bop.club_standings st
    join bop.club_players cp on cp.club_id = st.club_id and cp.user_id = st.user_id
    join bop.players p on p.user_id = st.user_id
    where st.club_id = c.id)::json as players,
  coalesce((
    select json_agg(bop.mix_summary(m, @user_id) order by m.created_at desc)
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

-- name: GetClubOwner :one
select c.owner_id
from bop.clubs c
where c.id = @id
  and exists (select 1 from bop.club_players cp where cp.club_id = c.id and cp.user_id = @user_id);

-- name: UpdateClub :exec
update bop.clubs
set name = @name, picks_per_player = @picks_per_player, votes_per_player = @votes_per_player,
  points_per_vote = @points_per_vote, podium_points = @podium_points, allow_guests = @allow_guests
where id = @id;

-- name: DeleteClub :exec
delete from bop.clubs where id = @id;
