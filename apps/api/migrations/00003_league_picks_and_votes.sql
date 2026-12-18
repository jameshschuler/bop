-- +goose Up
alter table bop.leagues
  add column picks_per_player int not null default 1 check (picks_per_player between 1 and 5),
  add column votes_per_player int not null default 3 check (votes_per_player between 1 and 10);

alter table bop.leagues
  alter column picks_per_player drop default,
  alter column votes_per_player drop default;

-- +goose Down
alter table bop.leagues
  drop column votes_per_player,
  drop column picks_per_player;
