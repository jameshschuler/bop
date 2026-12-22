-- +goose Up
create table bop.avatars (
  user_id uuid primary key references bop.players (user_id) on delete cascade,
  image bytea not null check (octet_length(image) <= 262144),
  content_type text not null check (content_type in ('image/jpeg', 'image/png')),
  source text not null check (source in ('upload', 'gravatar')),
  updated_at timestamptz not null default now()
);

alter table bop.avatars enable row level security;
revoke all on bop.avatars from anon, authenticated;

-- The versioned path the web app loads a player's avatar from. The version changes with every new
-- image, so browsers can cache each one forever.
-- +goose StatementBegin
create function bop.avatar_path(player uuid, updated_at timestamptz) returns text language sql stable as $$
  select '/api/v1/avatars/' || player || '?v=' || floor(extract(epoch from updated_at) * 1000)::bigint
$$;
-- +goose StatementEnd

-- A player's avatar path, or null when they have none.
-- +goose StatementBegin
create function bop.avatar_url(player uuid) returns text language sql stable as $$
  select bop.avatar_path(a.user_id, a.updated_at) from bop.avatars a where a.user_id = player
$$;
-- +goose StatementEnd

revoke all on function bop.avatar_path(uuid, timestamptz) from public, anon, authenticated;
revoke all on function bop.avatar_url(uuid) from public, anon, authenticated;

-- +goose Down
drop function bop.avatar_url(uuid);
drop function bop.avatar_path(uuid, timestamptz);
drop table bop.avatars;
