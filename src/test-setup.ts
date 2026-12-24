import { applyD1Migrations } from "cloudflare:test"
import type { D1Migration } from "cloudflare:test"
import { env } from "cloudflare:workers"

const { DB, MIGRATIONS } = env as typeof env & { MIGRATIONS: D1Migration[] }

await applyD1Migrations(DB, MIGRATIONS)
