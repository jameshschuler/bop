-- +goose Up
create table bop.mixtape_results (
  mixtape_id uuid not null references bop.mixtapes (id) on delete cascade,
  user_id uuid not null references bop.players (user_id) on delete cascade,
  rank int not null check (rank >= 1),
  votes int not null check (votes >= 0),
  voted boolean not null,
  points int not null check (points >= 0),
  primary key (mixtape_id, user_id)
);

alter table bop.mixtape_results enable row level security;
revoke all on bop.mixtape_results from anon, authenticated;

-- +goose Down
drop table bop.mixtape_results;
