-- name: GetPlayerName :one
select display_name from bop.players where user_id = $1;

-- name: SetPlayerName :one
insert into bop.players (user_id, display_name)
values ($1, $2)
on conflict (user_id) do update
set display_name = excluded.display_name, updated_at = now()
returning display_name;
