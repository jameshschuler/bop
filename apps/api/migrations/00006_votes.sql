-- +goose Up
alter table bop.picks add constraint picks_id_mixtape_id_key unique (id, mixtape_id);

create table bop.votes (
  mixtape_id uuid not null references bop.mixtapes (id) on delete cascade,
  voter_id uuid not null references bop.players (user_id) on delete cascade,
  pick_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (voter_id, pick_id),
  foreign key (pick_id, mixtape_id) references bop.picks (id, mixtape_id) on delete cascade
);

create index votes_mixtape_id_voter_id_idx on bop.votes (mixtape_id, voter_id);
create index votes_pick_id_mixtape_id_idx on bop.votes (pick_id, mixtape_id);

alter table bop.votes enable row level security;
revoke all on bop.votes from anon, authenticated;

-- A player can vote for at most votes_per_player songs, and only for songs that aren't theirs.
-- +goose StatementBegin
create function bop.votes_allowed(for_mixtape uuid, for_voter uuid)
returns int
language sql
stable
as $$
  select least(m.votes_per_player, (select count(*) from bop.picks p where p.mixtape_id = m.id and p.user_id <> for_voter))::int
  from bop.mixtapes m
  where m.id = for_mixtape
$$;
-- +goose StatementEnd

revoke all on function bop.votes_allowed(uuid, uuid) from public, anon, authenticated;

-- +goose Down
drop function bop.votes_allowed(uuid, uuid);
drop table bop.votes;
alter table bop.picks drop constraint picks_id_mixtape_id_key;
