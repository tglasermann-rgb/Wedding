import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  // Next compiles JSX itself (tsconfig "jsx": "preserve"); tests that import a .tsx route need it compiled here.
  oxc: { jsx: { runtime: "automatic" } },
  resolve: { alias: { "@": path.resolve(__dirname, ".") } },
  test: { include: ["tests/**/*.test.ts"], environment: "node" },
});
