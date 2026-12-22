-- +goose Up
create table bop.avatars (
  user_id uuid primary key references bop.players (user_id) on delete cascade,
  image bytea not null check (octet_length(image) <= 262144),
  content_type text not null check (content_type in ('image/jpeg', 'image/png')),
  source text not null check (source in ('upload', 'gravatar')),
  version uuid not null default gen_random_uuid(),
  updated_at timestamptz not null default now()
);

alter table bop.avatars enable row level security;
revoke all on bop.avatars from anon, authenticated;

-- The path the web app loads a player's avatar from. Every new image gets a new version, so browsers
-- can cache each one forever.
-- +goose StatementBegin
create function bop.avatar_path(player uuid, version uuid) returns text language sql stable as $$
  select '/api/v1/avatars/' || player || '?v=' || version
$$;
-- +goose StatementEnd

-- A player's avatar path, or null when they have none.
-- +goose StatementBegin
create function bop.avatar_url(player uuid) returns text language sql stable as $$
  select bop.avatar_path(a.user_id, a.version) from bop.avatars a where a.user_id = player
$$;
-- +goose StatementEnd

revoke all on function bop.avatar_path(uuid, uuid) from public, anon, authenticated;
revoke all on function bop.avatar_url(uuid) from public, anon, authenticated;

-- +goose Down
drop function bop.avatar_url(uuid);
drop function bop.avatar_path(uuid, uuid);
drop table bop.avatars;
