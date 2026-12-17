// Run after npm run build. Uses an isolated Chrome profile and synthetic entries.
import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
import process from "node:process";
import { mkdir } from "node:fs/promises";

const screenshots = process.env.TRACE_SHOTS ?? "mobile-preview.local";
await mkdir(screenshots, { recursive: true });
const root = process.argv.includes("--root");
const server = await preview({ mode: root ? "root" : "production", preview: { host: "127.0.0.1", port: 0 } });
let browser;
try {
  browser = await chromium.launch({ channel: "chrome", headless: true });
  for (const width of [390, 320, 360, 430]) {
    const page = await browser.newPage({
      viewport: { width, height: 844 }, isMobile: true, hasTouch: true,
      timezoneId: "Australia/Brisbane",
    });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on("pageerror", err => errors.push(err.message));
    const button = name => page.getByRole("button", { name, exact: true });
    const tap = name => button(name).tap();
    const check = async name => {
      const result = await page.evaluate(() => ({
        width: document.documentElement.scrollWidth,
        small: [...document.querySelectorAll("button,summary,input,textarea,select")].filter(el => {
          const r = el.getBoundingClientRect();
          return r.width && (r.width < 43 || r.height < 43) && el.type !== "checkbox";
        }).map(e => e.textContent || e.type),
      }));
      assert.equal(result.width, width, name + " overflow");
      assert.deepEqual(result.small, [], name + " small targets " + result.small.join(","));
      await page.screenshot({ path: screenshots + "/" + name + width + ".png" });
    };
    await page.goto(server.resolvedUrls.local[0]);
    assert.equal(new URL(page.url()).pathname, root ? "/" : "/TrackApp/");
    await button("Pain").waitFor();
    await check("today");
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.ready).scope), page.url());
    await page.context().setOffline(true);
    await page.reload();
    await button("Pain").waitFor();
    const t = Date.now();
    await tap("Pain");
    await tap("Save symptom event");
    await page.getByText("Changes saved.").waitFor();
    const quick = Date.now() - t;
    await tap("Record now");
    await check("current");
    await page.getByText(/Observed today/).tap();
    await page.getByLabel("Time of day").selectOption("On waking");
    await page.getByRole("group", { name: /stiffness right now/ }).getByText("5", { exact:true }).tap();
    await page.getByLabel(/Still ongoing/).waitFor();
    await page.getByText("Draft saved").waitFor();
    await page.reload();
    await tap("Resume");
    await page.getByLabel(/Still ongoing/).selectOption("now-stiffness");
    await tap("Save check-in");
    await button("Update severity or add observation").waitFor();
    await check("active");
    await tap("Update severity or add observation");
    await page.getByRole("group", { name: "Severity now" }).getByText("2", { exact:true }).tap();
    await page.getByLabel("Add observation").fill("Synthetic update");
    await tap("Update symptom event");
    await tap("Mark resolved");
    await page.getByText("Marked resolved.").waitFor();
    const start = Date.now();
    await tap("Daily reflection");
    await check("reflection");
    await page.getByRole("group", { name: /How was your pain/ }).getByText("0", { exact:true }).tap();
    await page.getByRole("group", { name: /How severe was your fatigue/ }).getByText("3", { exact:true }).tap();
    await tap("15–30 minutes");
    await tap("A little");
    await tap("Save reflection");
    await button("Edit daily reflection").waitFor();
    console.log(width, "symptom ms", quick, "daily ms", Date.now() - start);
    await tap("Edit daily reflection");
    await check("daily");
    await tap("Detailed");
    await check("detailed");
    await tap("Today");
    await tap("Stiffness");
    await check("symptom");
    await page.getByText("Location & sensations").tap();
    await tap("Knees");
    await page.getByLabel("Knees · side").selectOption("Left");
    await tap("Ongoing");
    await check("locations");
    await page.getByText("Draft saved").waitFor();
    await page.reload();
    await tap("Resume");
    assert.equal(await button("Ongoing").getAttribute("aria-pressed"), "true");
    await tap("Save symptom event");
    await page.getByText("Changes saved.").waitFor();
    await tap("Log treatment");
    await check("treatment");
    await page.getByLabel("Treatment name").fill("Example");
    await tap("Save treatment");
    await page.getByText("Changes saved.").waitFor();
    await page.reload();
    await tap("History");
    await page.getByRole("heading", { name: /Current check-in · On waking/ }).waitFor();
    await check("history");
    await tap("Mark resolved");
    await page.getByText("Marked resolved.").waitFor();
    await page.getByText(/Filters ·/).tap();
    await check("filters");
    await page.getByLabel("Entry type").selectOption("treatment");
    await page.getByText(/Filters · 1 entry/).waitFor();
    await page.getByRole("combobox", { name: "Symptom" }).selectOption("Pain");
    await page.getByRole("heading", { name: "Pain" }).waitFor();
    await page.getByLabel("To", { exact: true }).fill("2000-01-01");
    await page.getByText("No matching entries.").waitFor();
    await tap("More");
    await check("settings");
    await page.getByText("Data and privacy", { exact: true }).tap();
    await check("privacy");
    await tap("Insights");
    await page.getByText("Average 0.0/10 · n = 1",{exact:true}).waitFor();
    await check("insights");
    await tap("Prepare appointment report");
    await check("report");
    await page.getByLabel("Questions or concerns").fill("Example question");
    await page.emulateMedia({ media: "print" });
    assert.equal(await page.locator("nav").isVisible(), false);
    assert.ok((await page.pdf({ format: "A4" })).length > 1000);
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser?.close();
  await server.close();
}
