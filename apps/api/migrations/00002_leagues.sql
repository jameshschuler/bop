-- +goose Up
create table bop.leagues (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  owner_id uuid not null references bop.players (user_id) on delete cascade,
  invite_code text not null unique,
  points_per_vote int not null check (points_per_vote between 0 and 100),
  podium_points int[] not null check (cardinality(podium_points) between 1 and 10),
  created_at timestamptz not null default now()
);

alter table bop.leagues enable row level security;
revoke all on bop.leagues from anon, authenticated;

create table bop.league_players (
  league_id uuid not null references bop.leagues (id) on delete cascade,
  user_id uuid not null references bop.players (user_id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (league_id, user_id)
);

create index league_players_user_id_idx on bop.league_players (user_id);

alter table bop.league_players enable row level security;
revoke all on bop.league_players from anon, authenticated;

-- +goose Down
drop table bop.league_players;
drop table bop.leagues;
