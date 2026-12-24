import { bindings, defineConfig } from "cf/config"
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
        id: "fd4cfca9-b4ef-4155-8ba0-ae625f5a6619",
        name: "registrations-db",
      }),
    },
  },
})
