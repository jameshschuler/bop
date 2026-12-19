# Bop

A song game for friends. Friends join a league. Each round is a mixtape with a theme. Everyone picks a song, everyone votes, points go on the league leaderboard, and the picks become a playlist.

## Status

Build order for v1. Each step works end to end before the next starts.

1. **Skeleton: done.** Email-code login, display name, `GET /me` and `PUT /me/name`, `bop.players` table, PWA manifest and icons, CI, Render config. Real sign-in hasn't been tried yet: it needs the Supabase setup in the README.
2. **Leagues: done.** Create a league (with songs and votes per player, and whether guests can join), share the invite link, join it as a player or guest. `bop.leagues` and `bop.league_players` reference `bop.players`, so a player picks a name before starting or joining a league.
3. **Mixtapes: built.** The owner starts one with a theme and how many days picking and voting last, and can end either early. Players pick and swap songs from Apple Music search, then vote on everyone else's picks without seeing who picked what. `bop.votes` holds the votes.
4. **Scoring: built.** Results and the league standings. Opening a league or one of its mixtapes scores any mixtape whose voting has closed.
5. **Emails: next.** The tick job and Resend.
6. Save to Apple Music.

## Decisions

- **Go API, no edge functions or FastAPI.** Same stack and layout as Pouch (`~/Dev/pouch`), the reference for any pattern not here yet.
- **Shared Supabase project.** Bop's tables live in the `bop` schema, owned by `bop_api`. Users and the login email template are shared with the other apps.
- **Email-code login, plus guests where the league allows it.** A league can let people join from the invite link with just a name (a Supabase anonymous session). Guests get no emails until they add an email, which keeps the same account. Starting a league needs an email. No Apple or Spotify sign-in. Apple Music is connected later, only to save playlists.
- **Apple Music first** for search and export. There's already a paid developer account, and Spotify now refuses API requests unless the app's owner pays for Premium. Spotify and YouTube come after v1, matched by ISRC.
- **"League" is the one name** for a group of players. Not "group".
- **Plain shadcn** (`base-nova`, neutral), mobile first, installable PWA with no service worker.

## v1: the whole loop, nothing extra

v1 is done when one league of friends can run a full mixtape. They sign in, pick, vote, see results and get an Apple Music playlist, with an email at each step.

1. **Sign in** with an emailed code (Supabase OTP). First sign-in asks for a display name.
2. **Create a league.** Name, songs per player (default 1), votes per player (default 3), points per vote, and podium points (default `3, 2, 1` for first to third). You get an invite link.
3. **Join** by opening the invite link and signing in, or as a guest if the league allows it.
4. **Start a mixtape.** The league owner sets a theme, when picking closes and when voting closes. Picking opens right away. Every player gets an email.
5. **Pick songs.** Search Apple Music and choose as many songs as the league allows. You can swap them until picking closes. A song can only be picked once per mixtape: if someone already picked it, you pick another.
6. **Vote.** When picking closes, everyone gets an email. Each player has the league's votes per player, at most 1 per song, and can't vote for their own picks. Picks stay anonymous until results.
7. **Results.** When voting closes, the API scores the mixtape and emails everyone. The results page shows rank, votes and points, and who picked what. The league page shows the running leaderboard.
8. **Playlist.** On the mixtape page, "Save to Apple Music" asks the player to allow Bop in MusicKit once and creates the playlist. Opening it again links to the same playlist.

### Scoring

`points = podium points for your rank + votes received × points per vote`

- Rank is by votes received. Players with the same votes share a rank and get the same podium points.
- A player who picked but didn't vote still gets their votes but gets no podium points.
- A player whose picks got no votes gets no podium points, even when everyone ties at zero.
- Scoring is one transaction. It inserts `mixtape_results` and sets `mixtapes.scored_at`. Running it twice does nothing.
- Until the tick exists, the API scores a league's closed mixtapes when someone opens the league or one of its mixtapes.
- The league leaderboard is a query that sums `mixtape_results.points`. It isn't a stored table.

### The tick

The API has one job endpoint, `POST /jobs/tick`, protected by a shared secret. Supabase `pg_cron` calls it every 5 minutes with `pg_net`. Each call:

- scores mixtapes whose voting has closed and that have no `scored_at`
- sends the emails that are due and haven't been sent yet

Each email is recorded in `mixtape_emails (mixtape_id, kind)`, so a mixtape never sends the same kind of email twice. Emails go through Resend.

The cron lives in Supabase, not in the Go process, because Render's free plan puts the API to sleep. The tick request wakes it up.

### Status

A mixtape's status comes from its times, so there is no status column:

| Now | Status |
|---|---|
| before `picks_close_at` | picking |
| before `votes_close_at` | voting |
| after, `scored_at` empty | scoring |
| `scored_at` set | done |

### Tables

All in the `bop` schema.

```
players            user_id (auth.users), display_name
leagues            id, name, owner_id, invite_code, picks_per_player, votes_per_player,
                   points_per_vote, podium_points int[], allow_guests
league_players     league_id, user_id, joined_at
mixtapes           id, league_id, theme, picks_close_at, votes_close_at,
                   picks_per_player, votes_per_player, points_per_vote, podium_points int[],
                   scored_at
picks              id, mixtape_id, user_id, apple_music_id, isrc, title, artist, artwork_url
                   unique (mixtape_id, apple_music_id)
votes              mixtape_id, voter_id, pick_id
                   unique (voter_id, pick_id)
mixtape_results    mixtape_id, user_id, votes, rank, points
                   unique (mixtape_id, user_id)
mixtape_emails     mixtape_id, kind (picking | voting | results), sent_at
                   unique (mixtape_id, kind)
playlist_exports   mixtape_id, user_id, apple_music_playlist_id
                   unique (mixtape_id, user_id)
```

A mixtape copies the league's pick, vote and scoring settings when it's created, so changing the league later doesn't change old results.

### Layout

Same as Pouch:

- `apps/api`: Go, chi, pgx, sqlc, goose. `cmd/server` and `cmd/migrate`.
- `apps/web`: TanStack Start, shadcn, Supabase Auth in the browser. The API checks the Supabase token on every request.
- `render.yaml`: `bop-api` (Go) and `bop` (web), both on the free plan.
- Mobile first, and installable as a PWA (manifest and icons, no service worker).

### Apple Music limits

Song search uses Bop's own developer token, signed with a MusicKit key, so it works for everyone, with or without Apple Music. It searches one country's catalog, set by `APPLE_MUSIC_STOREFRONT`. Saving a playlist is different: the player needs an Apple Music subscription and allows Bop through MusicKit in the browser. Picks store the song's ISRC, so a later Spotify or YouTube export can find the same songs.

## Later

- Spotify and YouTube playlist export, matching songs across services by ISRC
- Automated leagues that start a new mixtape daily or weekly
- More vote settings
- In-app notifications
- Achievements
