-- +goose Up
alter table bop.leagues rename to clubs;
alter table bop.league_players rename to club_players;
alter table bop.mixtapes rename to mixes;
alter table bop.mixtape_results rename to mix_results;
alter table bop.club_players rename column league_id to club_id;
alter table bop.mix_results rename column mixtape_id to mix_id;
alter table bop.mixes rename column league_id to club_id;
alter table bop.picks rename column mixtape_id to mix_id;
alter table bop.votes rename column mixtape_id to mix_id;
alter table bop.club_players rename constraint league_players_league_id_fkey to club_players_club_id_fkey;
alter table bop.club_players rename constraint league_players_pkey to club_players_pkey;
alter table bop.club_players rename constraint league_players_user_id_fkey to club_players_user_id_fkey;
alter table bop.clubs rename constraint leagues_invite_code_key to clubs_invite_code_key;
alter table bop.clubs rename constraint leagues_name_check to clubs_name_check;
alter table bop.clubs rename constraint leagues_owner_id_fkey to clubs_owner_id_fkey;
alter table bop.clubs rename constraint leagues_picks_per_player_check to clubs_picks_per_player_check;
alter table bop.clubs rename constraint leagues_pkey to clubs_pkey;
alter table bop.clubs rename constraint leagues_podium_points_check to clubs_podium_points_check;
alter table bop.clubs rename constraint leagues_points_per_vote_check to clubs_points_per_vote_check;
alter table bop.clubs rename constraint leagues_votes_per_player_check to clubs_votes_per_player_check;
alter table bop.mix_results rename constraint mixtape_results_mixtape_id_fkey to mix_results_mix_id_fkey;
alter table bop.mix_results rename constraint mixtape_results_pkey to mix_results_pkey;
alter table bop.mix_results rename constraint mixtape_results_points_check to mix_results_points_check;
alter table bop.mix_results rename constraint mixtape_results_rank_check to mix_results_rank_check;
alter table bop.mix_results rename constraint mixtape_results_user_id_fkey to mix_results_user_id_fkey;
alter table bop.mix_results rename constraint mixtape_results_votes_check to mix_results_votes_check;
alter table bop.mixes rename constraint mixtapes_check to mixes_check;
alter table bop.mixes rename constraint mixtapes_league_id_fkey to mixes_club_id_fkey;
alter table bop.mixes rename constraint mixtapes_picks_per_player_check to mixes_picks_per_player_check;
alter table bop.mixes rename constraint mixtapes_pkey to mixes_pkey;
alter table bop.mixes rename constraint mixtapes_podium_points_check to mixes_podium_points_check;
alter table bop.mixes rename constraint mixtapes_points_per_vote_check to mixes_points_per_vote_check;
alter table bop.mixes rename constraint mixtapes_theme_check to mixes_theme_check;
alter table bop.mixes rename constraint mixtapes_votes_per_player_check to mixes_votes_per_player_check;
alter table bop.picks rename constraint picks_id_mixtape_id_key to picks_id_mix_id_key;
alter table bop.picks rename constraint picks_mixtape_id_apple_music_id_key to picks_mix_id_apple_music_id_key;
alter table bop.picks rename constraint picks_mixtape_id_fkey to picks_mix_id_fkey;
alter table bop.votes rename constraint votes_mixtape_id_fkey to votes_mix_id_fkey;
alter table bop.votes rename constraint votes_pick_id_mixtape_id_fkey to votes_pick_id_mix_id_fkey;
alter index bop.league_players_user_id_idx rename to club_players_user_id_idx;
alter index bop.mixtapes_league_id_idx rename to mixes_club_id_idx;
alter index bop.picks_mixtape_id_isrc_key rename to picks_mix_id_isrc_key;
alter index bop.picks_mixtape_id_user_id_idx rename to picks_mix_id_user_id_idx;
alter index bop.votes_mixtape_id_voter_id_idx rename to votes_mix_id_voter_id_idx;
alter index bop.votes_pick_id_mixtape_id_idx rename to votes_pick_id_mix_id_idx;
alter type bop.mixtape_status rename to mix_status;

drop function bop.votes_allowed(uuid, uuid);
drop function bop.mixtape_status_now(timestamptz, timestamptz, timestamptz);

-- +goose StatementBegin
create function bop.mix_status_now(picks_close_at timestamptz, votes_close_at timestamptz, scored_at timestamptz)
returns bop.mix_status
language sql
stable
as $$
  select case
    when scored_at is not null then 'done'
    when now() < picks_close_at then 'picking'
    when now() < votes_close_at then 'voting'
    else 'scoring'
  end::bop.mix_status
$$;
-- +goose StatementEnd

revoke all on function bop.mix_status_now(timestamptz, timestamptz, timestamptz) from public, anon, authenticated;

-- Only players who picked a song can vote, for at most votes_per_player songs that aren't theirs.
-- +goose StatementBegin
create function bop.votes_allowed(for_mix uuid, for_voter uuid) returns int language sql stable as $$
  select case
    when not exists (select 1 from bop.picks p where p.mix_id = m.id and p.user_id = for_voter) then 0
    else least(m.votes_per_player, (select count(*) from bop.picks p where p.mix_id = m.id and p.user_id <> for_voter))::int
  end
  from bop.mixes m where m.id = for_mix
$$;
-- +goose StatementEnd

revoke all on function bop.votes_allowed(uuid, uuid) from public, anon, authenticated;

-- +goose Down
alter table bop.clubs rename to leagues;
alter table bop.club_players rename to league_players;
alter table bop.mixes rename to mixtapes;
alter table bop.mix_results rename to mixtape_results;
alter table bop.league_players rename column club_id to league_id;
alter table bop.mixtape_results rename column mix_id to mixtape_id;
alter table bop.mixtapes rename column club_id to league_id;
alter table bop.picks rename column mix_id to mixtape_id;
alter table bop.votes rename column mix_id to mixtape_id;
alter table bop.league_players rename constraint club_players_club_id_fkey to league_players_league_id_fkey;
alter table bop.league_players rename constraint club_players_pkey to league_players_pkey;
alter table bop.league_players rename constraint club_players_user_id_fkey to league_players_user_id_fkey;
alter table bop.leagues rename constraint clubs_invite_code_key to leagues_invite_code_key;
alter table bop.leagues rename constraint clubs_name_check to leagues_name_check;
alter table bop.leagues rename constraint clubs_owner_id_fkey to leagues_owner_id_fkey;
alter table bop.leagues rename constraint clubs_picks_per_player_check to leagues_picks_per_player_check;
alter table bop.leagues rename constraint clubs_pkey to leagues_pkey;
alter table bop.leagues rename constraint clubs_podium_points_check to leagues_podium_points_check;
alter table bop.leagues rename constraint clubs_points_per_vote_check to leagues_points_per_vote_check;
alter table bop.leagues rename constraint clubs_votes_per_player_check to leagues_votes_per_player_check;
alter table bop.mixtape_results rename constraint mix_results_mix_id_fkey to mixtape_results_mixtape_id_fkey;
alter table bop.mixtape_results rename constraint mix_results_pkey to mixtape_results_pkey;
alter table bop.mixtape_results rename constraint mix_results_points_check to mixtape_results_points_check;
alter table bop.mixtape_results rename constraint mix_results_rank_check to mixtape_results_rank_check;
alter table bop.mixtape_results rename constraint mix_results_user_id_fkey to mixtape_results_user_id_fkey;
alter table bop.mixtape_results rename constraint mix_results_votes_check to mixtape_results_votes_check;
alter table bop.mixtapes rename constraint mixes_check to mixtapes_check;
alter table bop.mixtapes rename constraint mixes_club_id_fkey to mixtapes_league_id_fkey;
alter table bop.mixtapes rename constraint mixes_picks_per_player_check to mixtapes_picks_per_player_check;
alter table bop.mixtapes rename constraint mixes_pkey to mixtapes_pkey;
alter table bop.mixtapes rename constraint mixes_podium_points_check to mixtapes_podium_points_check;
alter table bop.mixtapes rename constraint mixes_points_per_vote_check to mixtapes_points_per_vote_check;
alter table bop.mixtapes rename constraint mixes_theme_check to mixtapes_theme_check;
alter table bop.mixtapes rename constraint mixes_votes_per_player_check to mixtapes_votes_per_player_check;
alter table bop.picks rename constraint picks_id_mix_id_key to picks_id_mixtape_id_key;
alter table bop.picks rename constraint picks_mix_id_apple_music_id_key to picks_mixtape_id_apple_music_id_key;
alter table bop.picks rename constraint picks_mix_id_fkey to picks_mixtape_id_fkey;
alter table bop.votes rename constraint votes_mix_id_fkey to votes_mixtape_id_fkey;
alter table bop.votes rename constraint votes_pick_id_mix_id_fkey to votes_pick_id_mixtape_id_fkey;
alter index bop.club_players_user_id_idx rename to league_players_user_id_idx;
alter index bop.mixes_club_id_idx rename to mixtapes_league_id_idx;
alter index bop.picks_mix_id_isrc_key rename to picks_mixtape_id_isrc_key;
alter index bop.picks_mix_id_user_id_idx rename to picks_mixtape_id_user_id_idx;
alter index bop.votes_mix_id_voter_id_idx rename to votes_mixtape_id_voter_id_idx;
alter index bop.votes_pick_id_mix_id_idx rename to votes_pick_id_mixtape_id_idx;
alter type bop.mix_status rename to mixtape_status;

drop function bop.votes_allowed(uuid, uuid);
drop function bop.mix_status_now(timestamptz, timestamptz, timestamptz);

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

-- Only players who picked a song can vote, for at most votes_per_player songs that aren't theirs.
-- +goose StatementBegin
create function bop.votes_allowed(for_mixtape uuid, for_voter uuid) returns int language sql stable as $$
  select case
    when not exists (select 1 from bop.picks p where p.mixtape_id = m.id and p.user_id = for_voter) then 0
    else least(m.votes_per_player, (select count(*) from bop.picks p where p.mixtape_id = m.id and p.user_id <> for_voter))::int
  end
  from bop.mixtapes m where m.id = for_mixtape
$$;
-- +goose StatementEnd

revoke all on function bop.votes_allowed(uuid, uuid) from public, anon, authenticated;
