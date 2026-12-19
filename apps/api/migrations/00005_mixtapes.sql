-- +goose Up
create type bop.mixtape_status as enum ('picking', 'voting', 'scoring', 'done');

-- +goose StatementBegin
create function bop.mixtape_status_now(picks_close_at timestamptz, votes_close_at timestamptz, scored_at timestamptz)
returns bop.mixtape_status
language sql
stable
as $$
  select case
    when scored_at is not null then 'done'
    when now() < picks_close_at then 'picking'
    when now() < votes_close_at then 'voting'
    else 'scoring'
  end::bop.mixtape_status
$$;
-- +goose StatementEnd

revoke all on function bop.mixtape_status_now(timestamptz, timestamptz, timestamptz) from public, anon, authenticated;

create table bop.mixtapes (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references bop.leagues (id) on delete cascade,
  theme text not null check (char_length(theme) between 1 and 100),
  picks_close_at timestamptz not null,
  votes_close_at timestamptz not null,
  picks_per_player int not null check (picks_per_player between 1 and 5),
  votes_per_player int not null check (votes_per_player between 1 and 10),
  points_per_vote int not null check (points_per_vote between 0 and 100),
  podium_points int[] not null check (cardinality(podium_points) between 1 and 10),
  scored_at timestamptz,
  created_at timestamptz not null default now(),
  check (picks_close_at < votes_close_at)
);

create index mixtapes_league_id_idx on bop.mixtapes (league_id, created_at desc);

alter table bop.mixtapes enable row level security;
revoke all on bop.mixtapes from anon, authenticated;

create table bop.picks (
  id uuid primary key default gen_random_uuid(),
  mixtape_id uuid not null references bop.mixtapes (id) on delete cascade,
  user_id uuid not null references bop.players (user_id) on delete cascade,
  apple_music_id text not null,
  isrc text,
  title text not null,
  artist text not null,
  artwork_url text,
  created_at timestamptz not null default now(),
  unique (mixtape_id, apple_music_id)
);

create index picks_mixtape_id_user_id_idx on bop.picks (mixtape_id, user_id);
create unique index picks_mixtape_id_isrc_key on bop.picks (mixtape_id, isrc) where isrc is not null;

alter table bop.picks enable row level security;
revoke all on bop.picks from anon, authenticated;

-- +goose Down
drop table bop.picks;
drop table bop.mixtapes;
drop function bop.mixtape_status_now(timestamptz, timestamptz, timestamptz);
drop type bop.mixtape_status;
