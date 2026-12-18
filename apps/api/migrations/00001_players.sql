-- +goose Up
alter table bop.bop_migrations enable row level security;
revoke all on bop.bop_migrations from anon, authenticated;

create table bop.players (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 50),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table bop.players enable row level security;
revoke all on bop.players from anon, authenticated;

-- +goose Down
drop table bop.players;
