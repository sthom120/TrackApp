// Two tabs, one disposable origin. Exercise races that isolated pages cannot reproduce.
import assert from "node:assert/strict";
import {chromium} from "playwright-core";
import {preview} from "vite";

const server=await preview({mode:"root",preview:{host:"127.0.0.1",port:0}});
const browser=await chromium.launch({channel:"chrome"});
try {
  const profile=await browser.newContext({viewport:{width:390,height:844}});
  profile.setDefaultTimeout(10000);
  const a=await profile.newPage();
  const b=await profile.newPage();
  const url=server.resolvedUrls.local[0];
  const button=(page,name)=>page.getByRole("button",{name,exact:true});
  const rate=(page,n)=>button(page.getByRole("group",{name:/stiffness right now/}),String(n));
  await a.goto(url);
  await a.waitForFunction(()=>navigator.serviceWorker.controller);
  await b.goto(url);
  await profile.setOffline(true);
  await a.keyboard.press("Tab");
  assert.ok(await button(a,"Record now").evaluate(el=>document.activeElement===el));
  await a.keyboard.press("Enter");
  await a.locator("summary").first().click();
  await a.getByLabel("Time of day").selectOption({label:"On waking"});
  await rate(a,3).click();
  await a.getByText("Draft saved",{exact:true}).waitFor();
  await button(b,"Resume").click();
  await rate(a,6).click();
  await a.getByText("Draft saved",{exact:true}).waitFor();
  await rate(b,2).click();
  await b.getByText(/Draft changed in another tab/).waitFor();
  await button(b,"Save check-in").click();
  await b.getByText(/Draft changed in another tab/).nth(1).waitFor();
  await a.reload();
  await button(a,"Resume").click();
  assert.equal(await rate(a,6).getAttribute("aria-pressed"),"true");
  assert.equal(await a.getByLabel("Time of day").inputValue(),"On waking");
  await button(a,"Save check-in").click();
  await button(a,"History").click();
  assert.equal(await button(a,"Edit").count(),1);
  a.once("dialog",dialog=>dialog.dismiss());
  await button(a,"Delete").focus();
  await a.keyboard.press("Enter");
  assert.ok(await button(a,"Delete").evaluate(el=>document.activeElement===el));
  assert.equal(await button(a,"Edit").count(),1);
  await button(a,"Today").click();
  await button(a,"Record now").click();
  await rate(a,5).click();
  await a.getByText("Draft saved",{exact:true}).waitFor();
  await a.evaluate(()=>{
    const original=IDBObjectStore.prototype.add;
    IDBObjectStore.prototype.add=function(...args){
      if(this.name==="observations") throw new DOMException("Synthetic full storage","QuotaExceededError");
      return original.apply(this,args);
    };
  });
  await button(a,"Save check-in").click();
  await a.getByRole("alert").first().waitFor();
  await a.reload();
  await button(a,"Resume").click();
  assert.equal(await rate(a,5).getAttribute("aria-pressed"),"true");
  console.log("Waking label, keyboard activation, stale draft, cancelled deletion and failed save recovery passed");
} finally {
  await browser.close();
  await server.close();
}
