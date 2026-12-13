// Exercise a production service worker upgrade and restore in fresh Chrome profiles.
import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import process from "node:process";

let upgrade = "";
const server = await preview({
  mode: process.argv.includes("--root") ? "root" : "production",
  preview: { host: "127.0.0.1", port: 0 },
  plugins: [{
    name: "simulate-next-build",
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!upgrade || !req.url.endsWith("/sw.js")) return next();
        res.setHeader("Content-Type", "application/javascript");
        const worker = readFileSync("dist/sw.js", "utf8")
          .replace(/[a-f0-9]{64}/, upgrade.repeat(64));
        res.end(upgrade === "b" ? worker.replace(/sha256-[^"]+/, "sha256-AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=") : worker);
      });
    },
  }],
});
let browser;
try {
  browser = await chromium.launch({ channel: "chrome" });
  const url = server.resolvedUrls.local[0];
  const external = [];
  const manifest = await (await fetch(url + "manifest.webmanifest")).json();
  for (const key of ["id", "scope", "start_url"]) assert.equal(new URL(manifest[key], url).href, url);
  for (const icon of manifest.icons) {
    const asset = await fetch(new URL(icon.src, url));
    assert.equal(asset.headers.get("content-type"), "image/png");
  }
  const open = async () => {
    const page = await browser.newPage();
    page.context().on("request", req => {
      if (/^https?:/.test(req.url()) && !req.url().startsWith(url)) external.push(req.url());
    });
    page.setDefaultTimeout(8000);
    await page.goto(url);
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    return page;
  };
  const page = await open();
  const click = name => page.getByRole("button", { name, exact: true }).click();
  await click("Pain");
  await page.getByLabel("Notes (optional)").fill("Unfinished observation");
  // Corrupt shell must fail installation without replacing the working version.
  upgrade = "b";
  await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    const failed = new Promise(resolve => reg.addEventListener("updatefound", () => {
      const candidate = reg.installing;
      candidate.addEventListener("statechange", () => {
        if (candidate.state === "redundant") resolve();
      });
    }, { once: true }));
    await reg.update();
    await Promise.race([failed, new Promise((_, reject) => setTimeout(() => reject(Error("Update not rejected")), 6000))]);
    if (reg.waiting) throw Error("Unexpected pending worker");
  });
  upgrade = "a";
  await page.evaluate(async () => (await navigator.serviceWorker.ready).update());
  await page.waitForFunction(async () => !!(await navigator.serviceWorker.ready).waiting);
  assert.equal(await page.getByText("Update and reload").count(), 0);
  assert.equal(await page.getByLabel("Notes (optional)").inputValue(), "Unfinished observation");
  await click("Today");
  await Promise.all([page.waitForEvent("load"), click("Update and reload")]);
  await click("Resume");
  assert.equal(await page.getByLabel("Notes (optional)").inputValue(), "Unfinished observation");
  await click("Save symptom event");
  await page.getByText("Changes saved.").waitFor();
  await click("Fatigue");
  await click("More");
  await page.locator("summary").filter({ hasText: "Data and privacy" }).click();
  const [download] = await Promise.all([page.waitForEvent("download"), click("Export full JSON backup")]);
  const buffer = readFileSync(await download.path());
  const file = JSON.parse(buffer.toString());
  assert.equal(file.counts.symptomEvents, 1);
  assert.equal(file.counts.drafts, 1);
  await click("I saved the JSON file");
  const urls = await page.evaluate(async () => {
    const cache = await caches.open((await caches.keys()).find(k => k.endsWith("a".repeat(64))));
    return (await cache.keys()).map(r => r.url);
  });
  assert.ok(urls.includes(url) && urls.length >= 7 && urls.every(u =>
    u === url || (u.startsWith(url) && /\.(js|css|png|webmanifest)$/.test(u))));
  const fresh = await open();
  await fresh.getByRole("button", { name: "More", exact: true }).click();
  await fresh.locator("summary").filter({ hasText: "Data and privacy" }).click();
  await fresh.locator('input[type=file]').setInputFiles({ name: "test.json", mimeType: "application/json", buffer });
  fresh.once("dialog", dialog => dialog.accept());
  await fresh.getByText("Confirm import").click();
  await fresh.getByText(/Import complete/).waitFor();
  await fresh.context().setOffline(true);
  await fresh.goto(url + "offline-navigation");
  await fresh.getByText("Resume").waitFor();
  await fresh.getByRole("button", { name: "History", exact: true }).click();
  await fresh.getByText("Details", { exact: true }).click();
  await fresh.getByText("Unfinished observation").waitFor();
  assert.deepEqual(external, []);
  console.log("Manifest, failed and successful upgrades, local-only requests, draft, cache, backup and offline recovery passed");
} finally {
  await browser?.close();
  await server.close();
}
