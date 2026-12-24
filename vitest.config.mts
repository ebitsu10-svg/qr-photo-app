import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // Next.js supplies this marker package itself when it builds the app.
      "server-only": "next/dist/compiled/server-only/empty.js",
    },
  },
  // Tests load no CSS, and Vite can't read the Next.js-style PostCSS config.
  css: { postcss: { plugins: [] } },
  test: {
    include: ["tests/**/*.test.{ts,tsx}"],
    setupFiles: ["tests/setup.ts"],
    restoreMocks: true,
    // Vercel builds with NODE_ENV=production, where React has no test support.
    env: { NODE_ENV: "test" },
  },
});
