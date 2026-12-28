// Public controls only. Short reproductions of observed UI behavior, no hints.
const {chromium,webkit}=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
const engine=process.env.BROWSER||'chrome';
const url=process.argv[2]||'http://127.0.0.1:48519/';
const folder='output/playwright/boarding5/';
fs.mkdirSync(folder,{recursive:true});
(async()=>{
 const b=await (engine==='webkit'?webkit:chromium).launch(engine==='webkit'?{}:{channel:'chrome'});
 const errors=[];
 try{
   const page=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
   page.setDefaultTimeout(18000);page.setDefaultNavigationTimeout(60000);
   page.on('pageerror',e=>errors.push(e.message));
   const get=selector=>page.locator(selector);
   const go=async n=>{await page.goto(url+'?level='+n);await get('.lane').first().waitFor()};
   const lane=n=>get('.lane').nth(n-1);
   const fire=async n=>lane(n).tap();
   const shot=name=>page.screenshot({path:folder+engine+'-'+name+'.png'});
   const idle=()=>get('.ghost').first().waitFor({state:'detached'});
   const number=async()=>parseInt(await get('#count').innerText(),10);
   await go(6);assert.equal(await get('#lanes .tow').count(),1);
   const front=()=>get('#lanes').innerText();
   // Level 6 has teal and sky blue together. Keep their accessible names,
   // leaving the seat count as the only text painted on each front bus.
   for(const name of ['青绿','天蓝']){
     const lane=get('.lane[aria-label^="'+name+'"]');
     assert.equal(await lane.count(),1);
     assert.match(await lane.innerText(),/^\d+$/);
   }
   await shot('no-labels');
   const original=await front();
   await fire(4);assert.match(await get('#toast').innerText(),/第 5 列的 1 辆/);
   assert.equal(await front(),original);assert.equal(await number(),0);
   await page.waitForTimeout(240);await shot('partner-blocked');
   await fire(5);await idle();
   const ready=await front(),passengers=await number();
   await fire(4);await get('.tow.travel').waitFor({state:'attached'});
   assert.equal(await get('.ghost').count(),2);
   assert.equal(await get('.swatch').count(),0);
   await shot('in');
   await page.waitForTimeout(400);await get('#pause').tap();
   const paused=await number();await page.waitForTimeout(260);assert.equal(await number(),paused);
   await get('[data-do=close].action').tap();await page.waitForTimeout(1350);await shot('pair');
   await idle();
   await shot('parked');await get('#undo').tap();
   assert.equal(await front(),ready);assert.equal(await number(),passengers);
   await get('[data-power=boost]').tap();await fire(5);await idle();
   assert.equal(await number(),passengers+59);
   await get('#undo').tap();assert.equal(await front(),ready);
   await get('[data-power=shuffle]').tap();await get('[data-do=shuffle]').tap();
   assert.equal(await get('#lanes .tow').count(),0);await get('#undo').tap();
   assert.equal(await front(),ready);
   await go(8);
   const ice=()=>get('.frozen').first().getAttribute('data-ice');
   assert.equal(await ice(),'❄ 5');await fire(2);
   assert.equal(await ice(),'❄ 4');assert.equal(await number(),0);
   await page.waitForTimeout(340);await fire(2);assert.match(await get('#toast').innerText(),/再发 4 辆/);
   await idle();await get('#undo').tap();assert.equal(await ice(),'❄ 5');
   await fire(2);await fire(4);await page.waitForTimeout(530);
   await fire(3);assert.equal(await ice(),'❄ 2');
   await shot('crack');
   await idle();
   await go(10);
   await fire(2);
   const iceColumn=()=>page.locator('.track').nth(1).locator('.frozen').evaluateAll(nodes=>nodes.map(x=>x.dataset.ice));
   assert.deepEqual(await iceColumn(),['❄ 4','❄ 4']);
   await shot('twin-ice');
   await fire(3);await fire(1);await page.waitForTimeout(420);await fire(1);
   assert.deepEqual(await iceColumn(),['❄ 1','❄ 1']);
   await idle();
   await fire(5);assert.deepEqual(await iceColumn(),[]);
   await shot('thaw');
   await idle();await get('#undo').tap();assert.deepEqual(await iceColumn(),['❄ 1','❄ 1']);
   await go(50);await fire(2);
   assert.match(await get('#toast').innerText(),/连车.+第 1 列的 [2-9] 辆/);
   await page.waitForTimeout(240);await shot('deep');
   await page.emulateMedia({reducedMotion:'reduce'});
   await go(6);await fire(5);const n=await number();const snapshot=await front();
   await fire(4);assert.equal(await get('.ghost').count(),0);
   await page.reload();await get('#undo').tap();
   assert.equal(await number(),n);assert.equal(await front(),snapshot);
   assert.deepEqual(errors,[]);
   console.log(engine,'passed linked entry, paired undo, power, pause, refresh, dispatch ice, deep blocker and reduced motion',url);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
