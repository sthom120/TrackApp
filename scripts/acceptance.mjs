// Production-only checks with synthetic records. Never connect to a live journal.
import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
import { readFileSync, mkdirSync } from "node:fs";
import process from "node:process";

const server = await preview({mode:process.argv.includes("--pages") ? "production" : "root",preview:{host:"127.0.0.1",port:0}});
const url = server.resolvedUrls.local[0];
const axe = readFileSync("node_modules/axe-core/axe.min.js","utf8");
const shots="mobile-preview.local";
mkdirSync(shots,{recursive:true});
const browser=await chromium.launch({channel:"chrome"});
const issues = new Set();
try {
  for(const width of [390,320,360,430,768,1280]) {
    const page=await browser.newPage({viewport:{width,height:844},reducedMotion:"reduce",hasTouch:width<1000,isMobile:width<768});
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.context().on("request",r=>{if(/^https?:/.test(r.url()) && !r.url().startsWith(url)) errors.push(r.url());});
    page.setDefaultTimeout(10000);
    const button=name=>page.getByRole("button",{name,exact:true});
    const click=name=>button(name).click();
    await page.goto(url);
    await page.waitForFunction(()=>navigator.serviceWorker.controller);
    await page.context().setOffline(true);
    await page.reload();
    await button("Record now").waitFor();
    await page.evaluate(axe);
    async function check(name) {
      await page.evaluate(()=>window.scrollTo(0,0));
      for(const size of ["","200%"]) {
        const extra=await page.evaluate(size=>{
          document.documentElement.style.fontSize=size;
          return document.documentElement.scrollWidth-innerWidth;
        },size);
        if(extra) issues.add(name+" overflow "+width+" "+size+" "+extra);
      }
      await page.evaluate(()=>document.documentElement.style.fontSize="");
      if([390,768,1280].includes(width)){
        await page.screenshot({path:shots+"/rc-"+name+width+".png"});
        const violations=await page.evaluate(async()=>{
          const result=await window.axe.run({runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"]}});
          // A fixed footer can temporarily cover a target at one scroll offset.
          // Verify its accessible size and focus visibility after centring it.
          return result.violations.filter(v=>v.id!=="target-size" || v.nodes.some(n=>{
            const el=document.querySelector(n.target[0]);
            el.focus();
            el.scrollIntoView({block:"center"});
            const r=el.getBoundingClientRect();
            return document.activeElement!==el || r.width<24 || r.height<24 || r.top<0 ||
              r.bottom>document.querySelector("nav").getBoundingClientRect().top;
          })).map(v=>v.id+" "+v.nodes[0].target+" "+v.nodes[0].failureSummary.slice(0,140));
        });
        for(const msg of violations) issues.add(name+" "+msg);
      }
    }
    await check("today");
    await page.keyboard.press("Tab");
    assert.ok(await page.evaluate(()=>document.activeElement.matches(":focus-visible") && getComputedStyle(document.activeElement).outlineStyle!=="none"));
    await click("Record now");
    await check("checkin");
    await click("Today");
    const start=Date.now();
    for(const n of [4,0,2]) {
      await click("Record now");
      await page.getByRole("group",{name:/stiffness right now/}).getByRole("button",{name:String(n),exact:true}).click();
      await click("Save check-in");
      await page.getByText("Changes saved.").waitFor();
    }
    console.log(width,"three current entries, nine activations",Date.now()-start,"ms");
    await click("Stiffness");
    await check("episode");
    await click("Ongoing");
    await click("Save symptom event");
    await click("Update severity or add observation");
    await page.getByLabel("Add observation").fill("Synthetic follow-up");
    await click("Update symptom event");
    await click("Mark resolved");
    await button("Mark resolved").waitFor({state:"hidden"});
    await click("Daily reflection");
    await check("reflection");
    await click("A little");
    await click("Save reflection");
    const then=Date.now();
    await click("Log treatment");
    await page.getByLabel("Treatment name").fill("Example");
    await click("Save treatment");
    await page.getByText("Changes saved.").waitFor();
    console.log(width,"treatment, two buttons and one field",Date.now()-then,"ms");
    await click("History");
    await check("history");
    await page.locator("summary").filter({hasText:"Filters"}).click();
    await page.getByRole("combobox",{name:"Entry type"}).selectOption("current");
    assert.equal(await button("Edit").count(),3);
    await click("Insights");
    await page.getByLabel("Explore").waitFor();
    await check("overview");
    await page.getByLabel("Explore").selectOption("1");
    await check("trend");
    await page.getByLabel("Explore").selectOption("5");
    await check("report");
    await click("More");
    await check("more");
    await click("Tracking library");
    await check("library");
    await click("Add custom symptom");
    await check("custom");
    assert.deepEqual(errors,[]);
    await page.close();
  }
  console.log([...issues]);
  assert.equal(issues.size,0);
} finally {
  await browser.close();
  await server.close();
}
