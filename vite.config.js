import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { createHash } from "node:crypto";
import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

function offlineShell() {
  return {
    name: "trace-offline-shell",
    apply: "build",
    transformIndexHtml() {
      return [{
        tag: "meta", injectTo: "head-prepend",
        attrs: {
          "http-equiv": "Content-Security-Policy",
          content: "default-src 'self'; base-uri 'none'; object-src 'none'; form-action 'none'",
        },
      }];
    },
    writeBundle({ dir }, bundle) {
      const template = readFileSync("scripts/worker.template", "utf8");
      const icons = ["manifest.webmanifest", "trace-180.png", "trace-192.png", "trace-512.png"];
      for (const file of icons) copyFileSync(join("public", file), join(dir, file));
      const files = ["index.html", ...icons,
        ...Object.keys(bundle).filter(name => /^assets\/.*\.(css|js)$/.test(name))];
      const hash = createHash("sha256").update(template);
      const assets = files.map(file => {
        const bytes = readFileSync(join(dir, file));
        hash.update(file).update(bytes);
        // Pages can redirect index.html or serve HTML for a missing JS file.
        // Cache the canonical home URL and reject mixed or incomplete releases.
        return [file === "index.html" ? "./" : file,
          "sha256-" + createHash("sha256").update(bytes).digest("base64")];
      });
      writeFileSync(join(dir, "sw.js"), template.replace("__VERSION__", hash.digest("hex"))
        .replace("__ASSETS__", JSON.stringify(assets)));
    },
  };
}

export default defineConfig(({ mode }) => ({
  base: mode === "root" ? "/" : "/TrackApp/",
  build: { copyPublicDir: false },
  plugins: [react(), offlineShell()],
}));
