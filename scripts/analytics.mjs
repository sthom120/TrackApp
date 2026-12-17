// Use the real offline UI and disposable Chrome profiles. All data is synthetic.
import { chromium } from "playwright-core";
import { preview } from "vite";
import { mkdir, readFile } from "node:fs/promises";
import { cpus, platform } from "node:os";
import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import process from "node:process";

const server = await preview({mode:"root",preview:{host:"127.0.0.1",port:0}});
const url = server.resolvedUrls.local[0];
const shots = "mobile-preview.local";
await mkdir(shots,{recursive:true});
let browser;
const day = n => new Date(Date.UTC(2025,11,31-n)).toISOString().slice(0,10);
const stamp = (n,h) => day(n)+"T"+h+":00:00+10:00";
function fixture(file,days) {
  const q = {id:"focus",label:"Ease of concentration",type:"rating",scope:"current",symptomId:"focus-item",
    symptomName:"Focus",importance:"essential",isActive:true,configured:true};
  file.data.dailyQuestions.push(q);
  file.data.preferences = [{id:"settings",brief:true,favourites:["Focus"],library:[{id:"focus-item",name:"Focus",
    category:"Custom",state:"enabled",quick:true,custom:true,order:1}]}];
  for (let i=0;i<days;i++) {
    if (i%11===7) continue;
    for (const [label,h,base] of [["On waking","07",3],["Afternoon","14",6],["Evening","20",4]]) {
      const observedAt = stamp(i,h);
      const answers = {focus:String(base+(i%4)), "now-pain":(i+base)%8,"now-fatigue":(i+base)%6};
      const snapshots = {focus:q};
      for (const name of ["pain","fatigue"]) snapshots["now-"+name] = {id:"now-"+name,scope:"current",
        type:"scale",label:name==="fatigue" ? "How much energy do I have for working, reading, preparing meals and doing the usual activities that require sustained attention today?" : name+" now",symptomId:name,scaleId:name};
      file.data.observations.push({id:"obs-"+i+h,type:"current",label,observedAt,localDay:day(i),offsetMinutes:-600,
        createdAt:observedAt,updatedAt:observedAt,revision:1,answers,snapshots});
    }
    file.data.dailyLogs.push({id:"d-"+i,type:"daily",date:day(i),reflection:true,
      answers:{"daily-impact":i%2 ? "A little":"No",comments:"Private reflection"},
      snapshots:{"daily-impact":{id:"daily-impact",label:"Did symptoms affect your normal activities today?",type:"choice",options:["No","A little","Moderately","A lot"]},comments:{id:"comments",type:"text",label:"Notes"}}});
    if (i%3===0) file.data.symptomEvents.push({id:"event-"+i,type:"symptom-event",symptomName:"Focus",symptomId:"focus-item",
      severity:3,startedAt:stamp(i,"08"),ongoing:i===0,comments:"Private episode",minutes:i===0 ? null : 20+i%150});
  }
  file.data.treatments.push({id:"example",type:"treatment",name:"Example",action:"Taken",startedAt:stamp(13,"09"),comments:"Private treatment"});
  for (const key of Object.keys(file.data)) file.counts[key]=file.data[key].length;
  return file;
}
try {
  browser = await chromium.launch({channel:"chrome"});
  console.log(platform(),cpus()[0].model,"Chrome",browser.version());
  const bench = process.argv.includes("--benchmark");
  for (const width of bench ? [390] : [390,320,360,430]) {
    const page = await browser.newPage({viewport:{width,height:844},isMobile:true,hasTouch:true,timezoneId:"Australia/Brisbane"});
    page.setDefaultTimeout(bench ? 60000 : 8000);
    const errors = [];
    page.on("pageerror",e => errors.push(e.message));
    const tap = name => page.getByRole("button",{name,exact:true}).tap();
    const select = (name,value) => page.getByRole("combobox",{name,exact:true}).selectOption(value);
    const check = async name => {
      await page.evaluate(() => window.scrollTo(0,0));
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth),width,name);
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("button,summary,input,textarea,select")].filter(el => {
        const r=el.getBoundingClientRect();
        return r.width && el.type!=="checkbox" && (r.width<43 || r.height<43);
      }).map(el => el.textContent)),[],name);
      if (width === 320) {
        await page.evaluate(() => document.documentElement.style.fontSize="200%");
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth),width,name+" at 200% text");
        await page.evaluate(() => document.documentElement.style.fontSize="");
      }
      // Keep the fixed footer from obscuring content in stitched full-page captures.
      const nav = page.locator("nav");
      await nav.evaluate(el => el.style.position="static");
      await page.screenshot({path:shots+"/"+name+width+".png",fullPage:true});
      await nav.evaluate(el => el.style.position="");
    };
    const privacy = async () => {
      await tap("More");
      await page.getByText("Data and privacy",{exact:true}).tap();
    };
    const download = async () => {
      const [file] = await Promise.all([page.waitForEvent("download"),tap("Export full JSON backup")]);
      return JSON.parse(await readFile(await file.path(),"utf8"));
    };
    await page.goto(url);
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    await page.context().setOffline(true);
    await page.reload();
    await privacy();
    const data = fixture(await download(),bench && !process.argv.includes("--month") ? 1826 : 30);
    const importStart = Date.now();
    await page.locator("input[type=file]").setInputFiles({name:"synthetic.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(data))});
    page.once("dialog",d => d.accept());
    await page.getByText("Confirm import").click();
    await page.getByText(/Import complete/).waitFor();
    const imported = Date.now()-importStart;
    await tap("Insights");
    await page.getByLabel("Explore").waitFor();
    if (bench) {
      const timings = [];
      const measure = async fn => {
        const start = await page.evaluate(() => performance.now());
        await fn();
        return Math.round(await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(performance.now()))))) - start);
      };
      for (let i=0;i<5;i++) {
        await tap("More");
        const load = await measure(async () => {await tap("Insights");await page.getByLabel("Period").waitFor();});
        const all = await measure(() => select("Period","all"));
        const plot = await measure(async () => {await select("Explore","1");await page.locator(".plot").waitFor();});
        const report = await measure(async () => {await select("Explore","5");await page.locator(".report").waitFor();});
        const history = await measure(async () => {await tap("History");await page.locator("article").first().waitFor();});
        timings.push([load,all,plot,report,history]);
      }
      console.log(data.counts,"ms [open, all dates, trend, report, history]",timings);
      await privacy();
      let start=Date.now();
      const reexport=await download();
      console.log("restore including preview, export ms",imported,Date.now()-start);
      for (const [store,rows] of Object.entries(data.data)) {
        const sorted = rows => [...rows].sort((a,b) => a.id.localeCompare(b.id));
        assert.deepEqual(sorted(reexport.data[store]),sorted(rows),store+" round trip");
      }
      start=Date.now();
      await page.reload();
      await page.getByText("Record now",{exact:true}).waitFor();
      console.log("offline reload ms",Date.now()-start);
      start=Date.now();
      await tap("Record now");
      await page.getByRole("group",{name:/stiffness right now/}).getByRole("button",{name:"2",exact:true}).click();
      await tap("Save check-in");
      await page.getByText("Changes saved.").waitFor();
      console.log("check-in ms",Date.now()-start);
      assert.deepEqual(errors,[]);
      continue;
    }
    await select("Period","custom");
    await page.getByLabel("From",{exact:true}).fill(day(29));
    await page.getByLabel("To",{exact:true}).fill(day(0));
    await check("overview");
    await select("Explore","1");
    await select("Symptom","focus-item");
    await select("Observation context","current");
    await page.locator(".plot").waitFor();
    await check("trend");
    await tap("Daily means");
    await check("daily-mean");
    await select("Explore","2");
    await check("times");
    await select("Explore","3");
    await check("episodes");
    await select("Explore","4");
    await tap("Add marker");
    await page.getByLabel("Marker name").fill("Change in routine");
    await page.getByLabel("Date",{exact:true}).fill(day(14));
    await tap("Save marker");
    await page.getByText("Changes saved.").waitFor();
    await page.getByLabel("Timeline event").selectOption({label:day(14)+" · Change in routine · Marker"});
    await check("timeline");
    await select("Explore","5");
    await page.getByLabel("Questions or concerns").fill("How can I describe the variation in these readings?");
    await page.getByText("Questions saved on this device.").waitFor();
    const preview = page.locator(".report");
    assert.match(await preview.innerText(),/Ease of concentration/);
    assert.doesNotMatch(await preview.innerText(),/Private|Example|pain now/);
    assert.doesNotMatch(await preview.innerText(),/variation|Series \d/);
    await page.getByLabel("Print these questions").check();
    await select("Report format","full");
    assert.match(await preview.innerText(),/variation/);
    await check("appointment");
    await page.emulateMedia({media:"print"});
    assert.equal(await page.locator("nav").isVisible(),false);
    assert.ok((await page.pdf({format:"A4",path:shots+"/appointment"+width+".pdf"})).length>1000);
    await page.emulateMedia({media:"screen"});
    if (width===390) {
      const pdf = async name => {
        await page.emulateMedia({media:"print"});
        assert.equal(await page.locator(".report-controls").first().isVisible(),false);
        await page.pdf({format:"A4",path:shots+"/"+name+".pdf"});
        await page.emulateMedia({media:"screen"});
      };
      await select("Report format","short");
      await pdf("concise");
      await page.getByText("Symptoms and measurements",{exact:true}).click();
      const owners = page.locator(".report-controls details").first();
      await owners.getByText("Focus",{exact:true}).click();
      await page.getByLabel("Print these questions").uncheck();
      await pdf("none");
      for(const box of await owners.locator("input").all()) await box.check();
      for(const box of await owners.locator("input").all()) await box.check();
      await select("Report format","full");
      await page.getByLabel("Questions or concerns").fill("How can I describe the variation in these readings?\n"+"What additional context would make this a useful record at our next appointment? ".repeat(40));
      await page.getByText("Questions saved on this device.").waitFor();
      await page.getByLabel("Print these questions").check();
      await pdf("multiple");
      await page.getByText("Include in report",{exact:true}).click();
      await page.getByLabel("Detailed records").check();
      await pdf("records");
    }
    await page.reload();
    await tap("Insights");
    await tap("Prepare appointment report");
    if (width===390) {
      await page.emulateMedia({media:"print"});
      await page.pdf({format:"A4",path:shots+"/sparse.pdf"});
      await page.emulateMedia({media:"screen"});
    }
    assert.match(await page.getByLabel("Questions or concerns").inputValue(),/variation/);
    assert.doesNotMatch(await preview.innerText(),/variation/);
    await privacy();
    const saved = await download();
    assert.ok(saved.data.treatments.some(r => r.action==="Marker" && !r.startedAt));
    assert.ok(saved.data.drafts.some(r => r.type==="appointment"));
    const fresh = await browser.newPage();
    await fresh.goto(url);
    await fresh.getByRole("button",{name:"More",exact:true}).click();
    await fresh.getByText("Data and privacy",{exact:true}).click();
    await fresh.locator("input[type=file]").setInputFiles({name:"restored.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(saved))});
    fresh.once("dialog",d => d.accept());
    await fresh.getByText("Confirm import").click();
    await fresh.getByText(/Import complete/).waitFor();
    const [again] = await Promise.all([fresh.waitForEvent("download"),fresh.getByText("Export full JSON backup").click()]);
    assert.deepEqual(JSON.parse(await readFile(await again.path(),"utf8")).data,saved.data);
    await fresh.close();
    assert.deepEqual(errors,[]);
    await page.close();
    console.log(width,"offline analytics, preview, PDF, questions, marker and fresh restore passed");
  }
} finally {
  await browser?.close();
  await server.close();
}
