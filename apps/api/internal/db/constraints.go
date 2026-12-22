package db

// Constraint names the API turns into messages for players. The migrations name them, and store_test
// checks them against the real schema.
const (
	AvatarPlayerKey   = "avatars_user_id_fkey"
	ClubOwnerKey      = "clubs_owner_id_fkey"
	ClubPlayerUserKey = "club_players_user_id_fkey"
	PickSongKey       = "picks_mix_id_apple_music_id_key"
	PickISRCKey       = "picks_mix_id_isrc_key"
)
