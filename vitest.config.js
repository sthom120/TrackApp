import process from "node:process";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

process.env.TZ = "Australia/Brisbane";

export default defineConfig({
  plugins: [react()],
  test: { pool: "forks", setupFiles: ["./tests/setup.js"] },
});
