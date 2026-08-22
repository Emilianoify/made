import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    clearMocks: true,
    // Pinned so anything that formats a date against the host clock — the
    // WhatsApp message, for one — asserts the same string on every machine and
    // in CI. Code that must be timezone-correct asks Intl for Argentina
    // explicitly and is unaffected by this.
    env: {
      TZ: "America/Argentina/Buenos_Aires",
    },
  },
});
