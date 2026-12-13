import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { createHash } from "node:crypto";
import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

function offlineShell() {
  return {
    name: "trace-offline-shell",
    apply: "build",
    writeBundle({ dir }, bundle) {
      const template = readFileSync("scripts/worker.template", "utf8");
      const icons = ["manifest.webmanifest", "trace-180.png", "trace-192.png", "trace-512.png"];
      for (const file of icons) copyFileSync(join("public", file), join(dir, file));
      const files = ["index.html", ...icons,
        ...Object.keys(bundle).filter(name => /^assets\/.*\.(css|js)$/.test(name))];
      const hash = createHash("sha256").update(template);
      for (const file of files) hash.update(file).update(readFileSync(join(dir, file)));
      writeFileSync(join(dir, "sw.js"), template.replace("__VERSION__", hash.digest("hex"))
        .replace("__ASSETS__", JSON.stringify(files)));
    },
  };
}

export default defineConfig({
  base: "/TrackApp/",
  build: { copyPublicDir: false },
  plugins: [react(), offlineShell()],
});
