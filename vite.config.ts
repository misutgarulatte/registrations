import { cloudflare } from "@cloudflare/vite-plugin"
import { defineConfig } from "vite"

// The e2e tests set this so that they don't reset the development database.
const statePath = process.env.STATE_PATH

export default defineConfig({
  plugins: [
    cloudflare({ persistState: statePath ? { path: statePath } : true }),
  ],
  build: { sourcemap: true },
})
