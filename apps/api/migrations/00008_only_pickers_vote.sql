-- +goose Up
-- Only players who picked a song can vote, for at most votes_per_player songs that aren't theirs.
-- +goose StatementBegin
create or replace function bop.votes_allowed(for_mixtape uuid, for_voter uuid) returns int language sql stable as $$
  select case
    when not exists (select 1 from bop.picks p where p.mixtape_id = m.id and p.user_id = for_voter) then 0
    else least(m.votes_per_player, (select count(*) from bop.picks p where p.mixtape_id = m.id and p.user_id <> for_voter))::int
  end
  from bop.mixtapes m where m.id = for_mixtape
$$;
-- +goose StatementEnd

-- +goose Down
-- +goose StatementBegin
create or replace function bop.votes_allowed(for_mixtape uuid, for_voter uuid) returns int language sql stable as $$
  select least(m.votes_per_player, (select count(*) from bop.picks p where p.mixtape_id = m.id and p.user_id <> for_voter))::int
  from bop.mixtapes m where m.id = for_mixtape
$$;
-- +goose StatementEnd
