# Bop

A song game for friends. Each round is a mixtape with a theme: everyone picks a song, everyone votes, and the picks become a playlist. `PLAN.md` has what's being built.

- `apps/api`: Go API (chi, pgx, sqlc, goose)
- `apps/web`: TanStack Start web app (shadcn on Base UI), installable as a PWA

## Run it

```sh
pnpm install
pnpm dev
```

That starts the API on `:8180` and the web app on `:3100`. Both need their `.env` filled in first (`apps/api/.env`, `apps/web/.env`, copied from each `.env.example`).

## Supabase

Bop shares a Supabase project with other apps. Its tables live in the `bop` schema, owned by a `bop_api` login that can't touch anything else.

### Database

1. In the SQL editor, as `postgres`, run `apps/api/sql/api-role.sql`.
2. Give the role a password: `alter role bop_api password '...';`
3. Run the first migration as `postgres`, since it adds a foreign key to `auth.users` and Supabase won't let `bop_api` do that:

   ```sh
   cd apps/api
   DATABASE_URL='postgres://postgres.<ref>:<password>@<pooler-host>:5432/postgres' go run ./cmd/migrate up-to 1
   ```

4. Run `apps/api/sql/api-role.sql` again to hand the new table to `bop_api`.
5. Set `DATABASE_URL` in `apps/api/.env` to the session pooler (port 5432) as `bop_api`. The API runs later migrations itself, on `pnpm dev` and on deploy.

### Apple Music

Song search goes through the API with Bop's own Apple Music developer token, so players don't need Apple Music to pick. The API signs that token with a MusicKit key and won't start without one.

1. In the Apple Developer account, go to Certificates, Identifiers & Profiles → Identifiers, and register a Media ID (for example `media.com.bop`) with MusicKit turned on.
2. Under Keys, create a key with Media Services (MusicKit) turned on, tied to that Media ID. Download the `.p8` file. Apple only lets you download it once.
3. Set these in `apps/api/.env` and in Render:
   - `APPLE_MUSIC_TEAM_ID`: the Team ID, shown under Membership details.
   - `APPLE_MUSIC_KEY_ID`: the key's 10-character Key ID.
   - `APPLE_MUSIC_PRIVATE_KEY`: the `.p8` file's text on one line, with each line break written as `\n`, in single quotes.
   - `APPLE_MUSIC_STOREFRONT`: the country catalog to search, `us` by default.

### Login

Email codes come from Supabase Auth. Because the project is shared:

- The email templates are shared too, so they stay app-neutral. Bop needs three of them to send `{{ .Token }}` (the 6-digit code): Magic Link (returning players), Confirm signup (new players) and Change Email Address (guests adding an email).
- Anonymous sign-ins must be on (Authentication → Sign In / Providers). Leagues can let guests join without an email.
- Add the Bop URLs (`http://localhost:3100` and the Render URL) to the redirect allow list.
- A person who already has an account in another app on this project signs in to Bop with the same account.

## Checks

```sh
cd apps/api && gofmt -l . && go vet ./... && go test -race ./...
cd apps/web && pnpm format:check && pnpm lint && pnpm test
```

CI (`.github/workflows/ci.yml`) also runs the migrations against a Postgres set up like Supabase.
