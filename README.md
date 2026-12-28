# Registrations

A simple webapp for course registrations at an event.
Built on Hono + Cloudflare Workers + D1.

## Development

```sh
pnpm install
pnpm db:migrate
pnpm db:seed
pnpm dev
```

```sh
pnpm check
pnpm lint
pnpm format
pnpm test
```

## Deployment

1. Log in to your Cloudflare account and create a D1 database:

   ```sh
   pnpm cf auth login
   pnpm cf d1 create --name registrations-db
   ```

2. Replace the placeholder `config.databaseId` in `package.json` with the newly created
   database's ID and commit it (database IDs are not required to be secrets). Local data is stored by
   ID, so run `pnpm db:migrate` and `pnpm db:seed` again afterwards.

The above only needs to be done once. For every release,
apply any new migrations to the production database before deploying:

```sh
pnpm db:migrate:prod
pnpm run deploy
```

## Admin API

Admin API calls need `Authorization: Bearer <token>` headers.

Set `ADMIN_API_TOKEN` in `.env` for local dev,
and configure the production token as a Cloudflare secret:

```sh
pnpm cf workers secrets update ADMIN_API_TOKEN --worker registrations --type secret_text
```

### `GET /api/admin/registrations`

Returns all registrations as JSON ordered oldest first.

### `POST /api/admin/users`

Adds more users.

Send a JSON array:

```json
[{ "campus": "카이스트", "year": "26", "name": "김가을" }]
```

The distinct values of `campus` and `year` become options on the login page; thus the caller must send the values exactly as they should appear.
Rows with a blank value are safely skipped. Existing users are never changed or deleted. The response counts the rows:

```json
{ "sourceRows": 1, "skippedRows": 0, "addedUsers": 1 }
```

WARNING: The seed commands reset registrations and sessions! Use only this API to add new users.
