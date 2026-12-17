// Build a labelled, loopback-only test copy. Nothing here publishes a site.
import {execFileSync} from "node:child_process";
import {createServer} from "node:http";
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync,copyFileSync,readdirSync} from "node:fs";
import {dirname,join,resolve,extname} from "node:path";
import process from "node:process";
import assert from "node:assert/strict";

const sandbox = resolve("rc.local");
mkdirSync(sandbox,{recursive:true});
const dir = mkdtempSync(join(sandbox,"android-"));
const files = execFileSync("git",["ls-files","-z","src","public","index.html","scripts/worker.template","vite.config.js","package.json"],{encoding:"utf8"});
for (const file of files.split("\0").filter(Boolean)) {
  const target=join(dir,file);
  mkdirSync(dirname(target),{recursive:true});
  copyFileSync(file,target);
}
const manifest=join(dir,"public/manifest.webmanifest");
const app=join(dir,"src/App.jsx");
const title=join(dir,"index.html");
writeFileSync(manifest,JSON.stringify({...JSON.parse(readFileSync(manifest,"utf8")),name:"Trace TEST",short_name:"Trace TEST"}));
const branded=readFileSync(app,"utf8").replace("Trace</span>","Trace TEST</span>");
assert.ok(branded.includes("Trace TEST</span>"));
writeFileSync(app,branded);
writeFileSync(title,readFileSync(title,"utf8").replace("<title>Trace","<title>Trace TEST"));
execFileSync(process.execPath,[resolve("node_modules/vite/bin/vite.js"),"build","--mode","root"],{cwd:dir,stdio:"inherit"});

const dist=join(dir,"dist");
const mime={".js":"text/javascript",".css":"text/css",".html":"text/html",".png":"image/png",".webmanifest":"application/manifest+json"};
const assets=new Map();
for (const file of readdirSync(dist,{recursive:true})) {
  if (mime[extname(file)]) assets.set("/"+file.replaceAll("\\","/"),[mime[extname(file)],readFileSync(join(dist,file))]);
}
const server=createServer((req,res)=>{
  const asset=assets.get(req.url==="/" ? "/index.html" : req.url);
  if(!asset || !["GET","HEAD"].includes(req.method)) return res.writeHead(404).end();
  res.writeHead(200,{"Content-Type":asset[0],"Cache-Control":"no-cache"});
  res.end(asset[1]);
});
await new Promise(resolve=>server.listen(4177,"127.0.0.1",resolve));
console.log("Trace TEST ready at http://127.0.0.1:4177/ · Synthetic data only");
if(process.argv.includes("--check")){
  const {chromium}=await import("playwright-core");
  const browser=await chromium.launch({channel:"chrome"});
  try{
    const page=await browser.newPage();
    await page.goto("http://127.0.0.1:4177/");
    await page.waitForFunction(()=>navigator.serviceWorker.controller);
    assert.equal(await page.evaluate(async()=>(await (await fetch("/manifest.webmanifest")).json()).short_name),"Trace TEST");
    await page.context().setOffline(true);
    await page.reload();
    await page.getByText("Trace TEST",{exact:true}).waitFor();
    await page.getByRole("button",{name:"Insights"}).click();
    await page.getByLabel("Explore").waitFor();
    console.log("Labelled manifest and offline Insights passed");
  }finally{
    await browser.close();
    server.close();
  }
}
