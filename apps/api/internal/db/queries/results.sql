-- name: ListMixtapesToScore :many
select id, points_per_vote, podium_points
from bop.mixtapes
where league_id = @league_id and scored_at is null and votes_close_at <= now()
order by votes_close_at;

-- name: ListTallies :many
select p.user_id, count(v.pick_id)::int as votes,
  exists (select 1 from bop.votes mine where mine.mixtape_id = @mixtape_id and mine.voter_id = p.user_id) as voted
from bop.picks p
left join bop.votes v on v.pick_id = p.id
where p.mixtape_id = @mixtape_id
group by p.user_id;

-- name: MarkScored :execrows
update bop.mixtapes
set scored_at = now()
where id = @id and scored_at is null and votes_close_at <= now();

-- name: AddResult :exec
insert into bop.mixtape_results (mixtape_id, user_id, rank, votes, voted, points)
values (@mixtape_id, @user_id, @rank, @votes, @voted, @points);
