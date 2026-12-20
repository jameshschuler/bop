-- +goose Up
-- Each player's totals across their club's scored mixes, ranked by points within the club. Tied
-- players share a rank.
create view bop.club_standings as
select cp.club_id, cp.user_id, t.points, t.votes, t.wins, t.mixes_played,
  (rank() over (partition by cp.club_id order by t.points desc))::int as rank
from bop.club_players cp
cross join lateral (
  select coalesce(sum(r.points), 0)::int as points,
    coalesce(sum(r.votes), 0)::int as votes,
    (count(*) filter (where r.rank = 1))::int as wins,
    count(r.mix_id)::int as mixes_played
  from bop.mix_results r
  join bop.mixes m on m.id = r.mix_id
  where m.club_id = cp.club_id and r.user_id = cp.user_id
) t;

revoke all on bop.club_standings from anon, authenticated;

-- +goose Down
drop view bop.club_standings;
