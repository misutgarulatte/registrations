import { bindings, defineConfig } from "cf/config"
import packageJson from "./package.json" with { type: "json" }
import * as entrypoint from "./src/index.tsx" with { type: "cf-worker" }

export default defineConfig({
  worker: {
    name: "registrations",
    compatibilityDate: "2026-07-02",
    entrypoint,
    observability: { enabled: true },
    env: {
      ADMIN_API_TOKEN: bindings.secret(),
      DB: bindings.d1({
        id: packageJson.config.databaseId,
        name: "registrations-db",
      }),
    },
  },
})
