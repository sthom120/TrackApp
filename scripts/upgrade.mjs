// Build ae3de11 in root mode into node_modules/trace-v1.local before running.
import { chromium } from "playwright-core";
import { createServer } from "node:http";
import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";

import process from "node:process";
const phase2 = process.argv.includes("--phase2");
const phase1 = phase2 || process.argv.includes("--phase1");
let root = phase2 ? "node_modules/trace-phase2.local" : phase1 ? "node_modules/trace-phase1.local" : "node_modules/trace-v1.local";
const types = { html: "text/html", js: "application/javascript", css: "text/css",
  png: "image/png", webmanifest: "application/manifest+json" };
const server = createServer((req,res) => {
  const path = req.url === "/" ? "index.html" : req.url.slice(1);
  if (!/^(assets\/)?[\w.-]+$/.test(path) || !Object.hasOwn(types,path.split(".").pop()) ||
      !readdirSync(root,{recursive:true}).map(s => s.replaceAll("\\","/")).includes(path)) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { "Content-Type": types[path.split(".").pop()], "Cache-Control": "no-store" });
  res.end(readFileSync(root + "/" + path));
});
await new Promise(resolve => server.listen(0,"127.0.0.1",resolve));
const url = "http://127.0.0.1:" + server.address().port + "/";
let browser;
try {
  browser = await chromium.launch({channel:"chrome"});
  const page = await browser.newPage();
  page.setDefaultTimeout(12000);
  const click = name => page.getByRole("button",{name,exact:true}).click();
  const exportFile = async () => {
    await click("More");
    await page.locator("summary").filter({hasText:"Data and privacy"}).click();
    const [download] = await Promise.all([page.waitForEvent("download"),click("Export full JSON backup")]);
    return JSON.parse(readFileSync(await download.path(),"utf8"));
  };
  await page.goto(url);
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  if (phase1) {
    await click("Record now");
    await page.getByRole("group",{name:/pain right now/}).getByRole("button",{name:"0",exact:true}).click();
    await click("Save check-in");
  }
  await click(phase1 ? "Daily reflection" : "Start check-in");
  await page.getByLabel(phase1 ? "Reflection date" : "Check-in date").fill("2021-01-02");
  await click("Detailed");
  await click("15–30 minutes");
  await click(phase1 ? "Save reflection" : "Save daily log");
  await click("Stiffness");
  await click("Ongoing");
  await click("Save symptom event");
  await click("Log treatment");
  await page.getByLabel("Treatment name").fill("Synthetic");
  await click("Save treatment");
  await click("Fatigue");
  await page.getByLabel("Notes (optional)").fill("Synthetic draft");
  const before = await exportFile();
  assert.equal(before.version,phase2 ? 3 : phase1 ? 2 : 1);
  for (const key of Object.keys(before.data)) assert.ok(before.counts[key] > 0);
  await click("Today");
  root = "dist";
  await page.evaluate(async () => (await navigator.serviceWorker.ready).update());
  await Promise.all([page.waitForEvent("load"), click("Update and reload")]);
  await page.getByText("Record now").waitFor();
  const after = await exportFile();
  assert.equal(after.schemaVersion,5);
  assert.deepEqual(after.data,{ observations:[], ...before.data });
  const fresh = await browser.newPage();
  await fresh.goto(url);
  await fresh.getByRole("button",{name:"More",exact:true}).click();
  await fresh.getByText("Data and privacy",{exact:true}).click();
  await fresh.locator("input[type=file]").setInputFiles({
    name:"synthetic.json", mimeType:"application/json", buffer: Buffer.from(JSON.stringify(before)),
  });
  fresh.once("dialog",d => d.accept());
  await fresh.getByText("Confirm import").click();
  await fresh.getByText(/Import complete/).waitFor();
  await fresh.getByRole("button",{name:"Today",exact:true}).click();
  await fresh.getByText("Resume").click();
  assert.equal(await fresh.getByLabel("Notes (optional)").inputValue(),"Synthetic draft");
  await click("Today");
  await click("Record now");
  await page.getByRole("group", {name:/stiffness right now/}).getByRole("button",{name:"6"}).click();
  await page.getByLabel(/Still ongoing/).selectOption("now-stiffness");
  await click("Save check-in");
  await click("Update severity or add observation");
  await page.getByLabel("Add observation").fill("Synthetic update");
  await click("Update symptom event");
  await click("Daily reflection");
  await click("A little");
  await click("Save reflection");
  await click("Record now");
  await page.getByRole("group",{name:/pain right now/}).getByRole("button",{name:"0",exact:true}).click();
  await page.getByText("Draft saved").waitFor();
  await click("Today");
  const complete = await exportFile();
  assert.equal(complete.counts.observations,phase1 ? 2 : 1);
  assert.equal(complete.counts.drafts,2);
  assert.equal(complete.counts.symptomEvents,1);
  assert.equal(complete.data.symptomEvents[0].updates.length,1);
  const target = await browser.newPage();
  await target.goto(url);
  await target.getByRole("button",{name:"More",exact:true}).click();
  await target.getByText("Data and privacy",{exact:true}).click();
  await target.locator("input[type=file]").setInputFiles({
    name:"complete.json", mimeType:"application/json", buffer: Buffer.from(JSON.stringify(complete)),
  });
  target.once("dialog",d => d.accept());
  await target.getByText("Confirm import").click();
  await target.getByText(/Import complete/).waitFor();
  const [download] = await Promise.all([target.waitForEvent("download"),target.getByText("Export full JSON backup").click()]);
  assert.deepEqual(JSON.parse(readFileSync(await download.path(),"utf8")).data, complete.data);
  console.log(phase2 ? "Phase 2" : phase1 ? "Phase 1" : "1.0", "upgrade and JSON import passed. All seven 1.1 stores round-tripped in fresh Chrome.");
} finally {
  await browser?.close();
  server.close();
}
