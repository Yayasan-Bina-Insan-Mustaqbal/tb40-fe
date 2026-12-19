import { defineConfig } from 'vitest/config'

export default defineConfig({
  envDir: false,
  resolve: { tsconfigPaths: true },
  // Playwright owns tests/*.spec.ts and needs a running application.
  test: { include: ['src/**/*.test.{ts,tsx}'] },
})
