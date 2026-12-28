// Browser regression for controls, gates, non-animated play and saved games.
// This suite does not import the engine, read queues or use hints to make moves.
const {chromium,webkit}=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const base=process.argv[2]||'http://127.0.0.1:48519/';
const output='output/playwright/release/';
const engine=process.env.BROWSER||'chrome';
fs.mkdirSync(output,{recursive:true});
(async()=>{
 const browser=await (engine==='webkit'?webkit:chromium).launch(engine==='webkit'?{}:{channel:'chrome'});
 try{
   const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,hasTouch:true,isMobile:true,reducedMotion:'reduce'});
   const p=await context.newPage(),errors=[];
   p.setDefaultTimeout(12500);p.setDefaultNavigationTimeout(45000);
   p.on('pageerror',e=>errors.push(e.message));
   p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
   const go=async n=>{await p.goto(base+'?level='+n,{waitUntil:'load'});await p.locator('.lane').first().waitFor()};
   const shot=name=>p.screenshot({path:output+engine+'-'+name+'.png'});
   const tap=sel=>p.locator(sel).tap();
   const count=()=>p.locator('#count').innerText();
   const checkpoint=()=>p.locator('#needed').innerText();
   const tapRear=async()=>{
     const old=await p.locator('#lanes').innerText();
     for(const preview of await p.locator('.next').all()){
       const r=await preview.boundingBox();await p.touchscreen.tap(r.x+r.width/2,r.y+r.height*.28);
     }
     assert.equal(await count(),'0 / 952');
     assert.equal(await p.locator('#lanes').innerText(),old);
   };
   const fit=async()=>{
     const bad=await p.evaluate(()=>{
       const inside=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&r.left>=-1&&r.top>=-1&&r.bottom<=innerHeight+1&&r.right<=innerWidth+1};
       return Array.from(document.querySelectorAll('#board,#levels,#count,.lane,#powers,.power,#dock,#gate:not([hidden]) #gateInfo')).filter(e=>!inside(e)).map(e=>e.id||e.className)
     });
     assert.deepEqual(bad,[]);
   };
   await go(1);await fit();await tapRear();
   const first=p.locator('.lane').first();
   await first.tap();await p.locator('.space.occupied').first().waitFor();
   await tap('[data-power=back]');await tap('.space.occupied');
   assert.equal(await p.locator('.occupied').count(),0);
   await tap('#undo');await tap('#undo');
   await tap('[data-power=boost]');await first.tap();assert.notEqual(await count(),'0 / 952');
   await tap('#undo');await tap('[data-power=shuffle]');await tap('[data-do=shuffle]');await tap('#undo');
   await tap('.space.lock');assert.equal(await p.locator('.space.lock').count(),0);await tap('#undo');
   await tap('#levels');await tap('[data-do=page-1]');await tap('[data-do=page-0]');await tap('.close');
   await tap('#sound');await tap('#sound');await tap('#pause');await tap('[data-do=speed]');await tap('[data-do=help]');await tap('button.action[data-do=close]');
   for(const level of [10,20,50]){
     await go(level);await tapRear();
     const label=await checkpoint();assert.match(label,/× [0-9]+/);
     await shot('level-'+level);
     await tap('#gateInfo');assert.match(await p.locator('#toast').innerText(),/放行/);
     const frame=await p.locator('#board').boundingBox();
     const erase=async(x,y)=>{
       await tap('[data-power=erase]');
       await p.touchscreen.tap(frame.x+(x+.5)*frame.width/34,frame.y+(y+.5)*frame.height/28);
     };
     if(level===50){
       // The green seaweed must not satisfy the teal gate.
       await erase(6,26);
       assert.equal(await checkpoint(),label);
       assert.equal(await p.locator('#gate.opened').count(),0);
       await tap('#undo');
     }
     await erase(...(level===10?[3,20]:level===20?[3,15]:[14,27]));
     assert.equal(await p.locator('#gate.opened').count(),1,'Gate failed to open on matching erase: '+level);
     assert.notEqual(await count(),'0 / 952');
     await tap('#undo');assert.equal(await checkpoint(),label);
     assert.equal(await p.locator('#gate.opened').count(),0);
     await p.reload({waitUntil:'load'});assert.equal(await checkpoint(),label);
   }
   await go(114);assert.match(await p.locator('#board').getAttribute('aria-label'),/独角兽/);
   await go(20);
   for(const [width,height] of [[320,568],[375,667],[390,844],[430,932],[768,1024],[568,320],[844,390],[1440,900]]){
     await p.setViewportSize({width,height});await p.waitForTimeout(190);await fit();
     if(width===844||width===1440)await shot('layout-'+width);
   }
   await p.setViewportSize({width:390,height:844});await p.goto(base+'iphone/',{waitUntil:'load'});
   const href=await p.locator('.cta').first().getAttribute('href');
   const importUrls=JSON.parse(new URL(href).searchParams.get('urls'));
   assert.deepEqual(importUrls,['https://yangnorman.github.io/rainbow-shuttle/iphone/RainbowShuttle.zip']);
   assert.equal((await p.locator('a.cta.light').getAttribute('href')),'scripting://run/RainbowShuttle');
   await p.screenshot({path:output+engine+'-iphone.png',fullPage:true});
   assert.deepEqual(errors,[]);
   console.log(engine,'controls, rear rows, locked area, erase, undo, reload, 8 viewports, host import links passed',base);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
