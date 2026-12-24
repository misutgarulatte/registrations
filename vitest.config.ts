import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin"
import path from "node:path"
import { defineConfig } from "vitest/config"

const migrations = await readD1Migrations(
  path.resolve(import.meta.dirname, "migrations"),
)

export default defineConfig({
  plugins: [
    cloudflareTest({
      config: true,
      remoteBindings: false,
      miniflare: {
        bindings: {
          MIGRATIONS: migrations,
          ADMIN_API_TOKEN: "secret",
        },
      },
    }),
  ],
  test: {
    expect: { requireAssertions: true },
    include: ["src/**/*.spec.{ts,tsx}"],
    setupFiles: ["src/test-setup.ts"],
  },
})
