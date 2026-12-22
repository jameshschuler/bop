-- name: SetAvatar :one
insert into bop.avatars (user_id, image, content_type, source)
values (@user_id, @image, @content_type, @source)
on conflict (user_id) do update
set image = excluded.image, content_type = excluded.content_type, source = excluded.source,
  version = gen_random_uuid(), updated_at = now()
returning bop.avatar_path(user_id, version)::text;

-- name: GetAvatar :one
select image, content_type, version from bop.avatars where user_id = $1;

-- name: DeleteAvatar :exec
delete from bop.avatars where user_id = $1;
