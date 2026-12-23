// Smoke test against a served copy of the game. Requires Playwright and Chrome.
const assert=require('node:assert/strict');
const G=require('../engine.js');
const {chromium}=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const fs=require('node:fs');
const base=process.argv[2]||'http://127.0.0.1:48519/';
const output='output/playwright/';
fs.mkdirSync(output,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
 const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1});
 const page=await ctx.newPage(), errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 page.setDefaultTimeout(14000);
 const shot=name=>page.screenshot({path:output+name+'.png'});
 const check=async()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1&&document.documentElement.scrollWidth<=innerWidth+1),true,'layout scrolls');
 const tab=selector=>page.locator(selector).tap();
 const btn=label=>page.getByRole('button',{name:label,exact:true}).tap();
 const visible=async selector=>page.locator(selector).waitFor({state:'visible'});
 const count=()=>page.locator('#count').innerText();
 const lane=i=>'[data-lane="'+i+'"]';
 await page.goto(base,{waitUntil:'networkidle'});
 await check();await shot('mobile');
 const tapRear=async()=>{
   const previews=page.locator('.next');
   const before=await page.locator('#lanes').innerText();
   for(const el of await previews.all()){
     const rect=await el.boundingBox();
     await page.touchscreen.tap(rect.x+rect.width*.5,rect.y+rect.height*.3);
   }
   assert.equal(await page.locator('#lanes').innerText(),before);
   assert.equal(await page.locator('.ghost').count(),0);
   assert.equal(await count(),'0 / 952');
 };
 const waitIdle=()=>page.locator('.ghost').first().waitFor({state:'detached'});
 await tapRear();
 await btn('提示');await visible('.hinted');
 await tab(lane(1));await page.waitForTimeout(350);assert.equal(await count(),'0 / 952');
 await page.waitForTimeout(1650);await shot('boarding');
 const seated=parseInt(await count(),10);assert(seated>0&&seated<34);
 await btn('暂停游戏');const frozen=await count();await page.waitForTimeout(600);assert.equal(frozen,await count());
 await btn('继续游戏');await waitIdle();assert.equal(await count(),'34 / 952');
 await page.reload({waitUntil:'networkidle'});assert.equal(await count(),'34 / 952');
 await btn('撤回上一步');assert.equal(await count(),'0 / 952');
 await btn('关闭声音');await btn('开启声音');
 await btn('暂停游戏');await btn('速度 ×1');await btn('玩法说明');await btn('知道了');
 await tab(lane(0));await waitIdle();
 await visible('.occupied');await shot('waiting');
 await btn('移出');await tab('.occupied');assert.equal(await page.locator('.occupied').count(),0);
 await btn('撤回上一步');await btn('撤回上一步');
 await btn('升级');await tab(lane(0));await waitIdle();
 assert.equal(await count(),'60 / 952');await btn('撤回上一步');
 await btn('刷新');await btn('确认刷新');await btn('撤回上一步');
 await btn('消除');await tab('#board');await page.waitForTimeout(500);assert.notEqual(await count(),'0 / 952');await btn('撤回上一步');
 await btn('免费解锁第六个车位');assert.equal(await page.locator('.space.lock').count(),0);await btn('撤回上一步');
 await btn('选择关卡');await btn('下一页 ›');await btn('‹ 上一页');await shot('choose');await btn('关闭');
 console.log('Motion, sound, reload, undo, all four powers, extra slot and picker passed');
 await tab(lane(1));await page.waitForTimeout(290);await tab(lane(2));
 assert.equal(await page.locator('.ghost').count(),2);
 await page.waitForTimeout(820);await shot('multi');
 await waitIdle();assert.equal(await count(),'93 / 952');
 await btn('暂停游戏');await btn('重玩本关');await btn('重新开始');
 await page.emulateMedia({reducedMotion:'reduce'});
 for(let level=1;level<=6;level++){
   const s=G.create(level);
   assert.match(await page.locator('#level').innerText(),new RegExp('第 '+level+' 关'));
   if(level===3)await shot('five-lanes');
   if(level===4){await tapRear();assert(await page.locator('.mystery').count());await shot('mystery')}
   let reveal=false;
   while(s.status==='play'){
     const i=G.hint(s);assert(i>=0);
     const preview=s.lanes[i][1];
     assert(G.move(s,'dispatch',i));
     await tab(lane(i));
     if(preview?.hidden){
       assert.equal(await page.locator(lane(i)+' .front b').innerText(),String(preview.left));reveal=true;
     }
     assert.equal(await count(),(G.SIZE-s.remaining)+' / '+G.SIZE);
   }
   if(level===4)assert(reveal);
   await visible('[data-do="next"]');
   if(level===1)await shot('win');
   console.log('Played through',level,s.moves,'buses');
   await btn('下一关');
 }
 await btn('选择关卡');await btn('彩虹第 114 关');await shot('level-114');
 assert.match(await page.locator('#board').getAttribute('aria-label'),/独角兽/);
 await btn('选择关卡');await page.locator('#jump input').fill('1234567');await btn('前往');
 assert.match(await page.locator('#level').innerText(),/1234567/);
 for(let lv=4;lv<80;lv++){
   let s=G.create(lv), route=[];
   while(s.status==='play'){
     const bad=s.lanes.map((l,i)=>[l[0],i]).filter(([b])=>b && b.ice<=s.departed)
       .sort(([a],[b])=>G.reachable(s.grid,a.color).length-G.reachable(s.grid,b.color).length);
     route.push(bad[0][1]); G.move(s,'dispatch',bad[0][1]);
   }
   if(s.status!=='blocked'||route.length>15)continue;
   await page.goto(base+'?level='+lv);
   for(const i of route)await tab(lane(i));
   await visible('[data-do="rescue"]');await shot('blocked');
   await tab('[data-do="rescue"]');
   assert.equal(await page.locator('.occupied').count(),2);
   await shot('rescued');
   console.log('Deadlock and rescue passed',lv,route);break;
 }
 await page.goto(base+'?level=1',{waitUntil:'networkidle'});
 for(const [width,height] of [[320,568],[393,852],[430,932],[768,1024],[568,320],[844,390],[1440,900]]){
   await page.setViewportSize({width,height});await check();
   if(width===844)await shot('landscape');
   if(width===1440)await shot('desktop');
 }
 assert.deepEqual(errors,[]);
 console.log('Layout and browser errors checked. OK',base);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
