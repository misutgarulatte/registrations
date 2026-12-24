# Registrations

This is a simple web application to handle registrations. Built using Cloudflare Worker + [Hono](https://hono.dev) + D1.

## Development

```sh
pnpm install
pnpm db:migrate:local
pnpm db:seed
pnpm dev
```

Run `pnpm check`, `pnpm lint` and `pnpm test` to verify a change.

## Deployment

Set up a new project once:

1. Log in and create a D1 database:

   ```sh
   pnpm cf auth login
   pnpm cf d1 create --name registrations-db
   ```

2. Replace the placeholder `config.databaseId` in `package.json` with the new
   database's ID and commit it (database IDs are not required to be secrets). Local data is stored by
   ID, so run `pnpm db:migrate:local` and `pnpm db:seed` again afterwards.

For every release, apply any new migrations to the production database before
deploying:

```sh
pnpm db:migrate
pnpm run deploy
```

## Admin API

Admin API calls require an `Authorization: Bearer <token>` header. Configure the
production token as a Cloudflare secret:

```sh
pnpm cf workers secrets update ADMIN_API_TOKEN --worker registrations --type secret_text
```

For local development, set `ADMIN_API_TOKEN` in `.env`.

### `GET /api/admin/registrations`

Returns all registrations as JSON, oldest first.

### `POST /api/admin/users`

Allows more users to log in. Send a JSON array:

```json
[{ "campus": "카이스트", "year": "26", "name": "김가을" }]
```

Each distinct value of `campus` and `year` becomes an option on the login page. The caller must send them exactly as they should appear. Rows with a blank value are skipped, and existing users are never
changed or deleted. The response counts the rows:

```json
{ "sourceRows": 1, "skippedRows": 0, "addedUsers": 1 }
```

Do not use the seed commands to add users because they reset registrations and
sessions.
