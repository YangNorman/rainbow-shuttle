// Checks for the two browser capability paths plus the optional iPhone host.
// A test double verifies the timing and message boundary. It cannot feel a motor.
const {chromium,webkit} = require(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const url = process.argv[2] || 'http://127.0.0.1:48519/';
const out = 'output/playwright/feedback6';
const ios = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5 Mobile/15E148 Safari/604.1';
const wechat = ios.replace(/Version.*$/, 'Mobile/15E148 MicroMessenger/8.0.69 NetType/WIFI Language/zh_CN');
fs.mkdirSync(out,{recursive:true});

async function installMock(page,mode) {
  await page.addInitScript(mode=>{
    function record(data){
      const evt={data,t:performance.now()};
      window.calls.push(evt);
      requestAnimationFrame(()=>{evt.count=parseInt(document.querySelector('#count')?.textContent,10)});
      return true;
    }
    window.calls=[];window.departures=[];
    if(mode==='wx')window.wx={vibrateShort:({type})=>record(type)};
    if(mode==='touch'||mode==='wx'){
      // Distinguish trusted taps from automatic switch changes. Neither lets
      // a desktop browser verify whether iOS actually produced a vibration.
      document.addEventListener('click',e=>{
        if(e.target.matches('.dispatchSwitch'))window.departures.push(e.isTrusted);
        if(e.target.matches('input[switch]:not(.dispatchSwitch):not(#vibeEnabled)'))record('request');
      },true);
    }
    if(mode==='native'){
      const bridge={rainbowBoarding:{postMessage:name=>Promise.resolve(record(name))}};
      Object.defineProperty(window,'webkit',{value:{messageHandlers:bridge},configurable:true});
    }else{
      Object.defineProperty(navigator,'vibrate',{value:mode==='vibrate'?record:undefined,configurable:true});
      if((mode==='touch'||mode==='wx') && !('switch' in HTMLInputElement.prototype)){
        Object.defineProperty(HTMLInputElement.prototype,'switch',{value:true,writable:true,configurable:true});
      }
    }
  },mode);
}

async function run(browser,mode,engine){
  const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,
    isMobile:true,hasTouch:true,userAgent:mode==='vibrate'?'Mozilla/5.0 (Linux; Android 15) Chrome/140 Mobile':mode==='touch'||mode==='wx'?wechat:ios});
  try{
    const page=await context.newPage();
    const errors=[];
    page.on('pageerror',e=>errors.push(String(e)));
    page.setDefaultTimeout(18000);page.setDefaultNavigationTimeout(50000);
    await installMock(page,mode);
    await page.goto(mode==='touch'?url+'#haptics':url,{waitUntil:'load'});
    const count=()=>page.locator('#count').innerText();
    const calls=()=>page.evaluate(()=>window.calls);
    const shot=n=>page.screenshot({path:out+'/'+engine+'-'+mode+'-'+n+'.png'});
    const tap=selector=>page.locator(selector).tap();
    if(mode==='touch'){
      assert.equal(new URL(page.url()).hash,'');
      assert.equal(await page.locator('#touchOptions').count(),1);
      assert.equal(await page.locator('[data-choice=tap]').getAttribute('aria-pressed'),'true');
      await shot('entry');
      await tap('.close');
    }
    const front=page.locator('.lane').nth(1);
    const rear=page.locator('.next').nth(1);
    const r=await rear.boundingBox();
    await page.touchscreen.tap(r.x+r.width/2,r.y+r.height*.28);
    assert.equal(await count(),'0 / 952');
    assert.equal((await calls()).length,0);
    const start=await page.evaluate(()=>performance.now());
    await front.tap();await page.waitForTimeout(350);
    assert.equal((await calls()).length,0);
    assert.equal(await count(),'0 / 952');
    await page.waitForTimeout(1490);
    await shot('boarding');
    await tap('#pause');
    const pauseCount=await count();
    const n=(await calls()).length;
    await page.waitForTimeout(380);
    assert.equal(await count(),pauseCount);
    assert.equal((await calls()).length,n);
    await tap('.action[data-do=close]');
    await page.locator('.ghost').first().waitFor({state:'detached'});
    await page.waitForTimeout(90);
    assert.equal(await count(),'34 / 952');
    const signals=(await calls()).filter(c=>c.data!==0);
    if(mode==='touch'){
      assert.deepEqual(await page.evaluate(()=>window.departures),[true]);
      assert.equal(await page.locator('.dispatchSwitch').count(),4);
      assert.equal(signals.length,0);
    }else{
      assert(signals.length>3&&signals.length<34);
      assert(signals[0].t-start>1100);
      assert(signals.every(e=>e.count>0&&e.count<=34));
      assert.equal(signals.at(-1).count,34);
      assert.equal(signals.at(-1).data,mode==='native'?'full':mode==='wx'?'medium':18);
    }
    await tap('#pause');await tap('[data-do=tactile]');await shot('settings');
    assert((await page.locator('.dialog').innerText()).includes(mode==='touch'?'点巴士':'上车'));
    if(mode==='touch'){
      assert.equal(await page.locator('.dialog a').count(),0);
      const before=await page.evaluate(()=>localStorage.getItem('rainbow-shuttle-1'));
      await page.waitForFunction(()=>document.querySelector('#vibeTest')&&!document.querySelector('#vibeTest').disabled);
      const t=await page.evaluate(()=>performance.now());
      await tap('#vibeTest');
      await page.waitForTimeout(180);
      assert.equal((await calls()).length,0);
      await page.locator('#answers').waitFor();
      const pulses=await calls();
      assert.equal(pulses.length,2);
      assert(pulses[0].t-t>=660&&pulses[1].t-t>=1460);
      assert(pulses[1].t-pulses[0].t>600);
      assert.equal(await page.evaluate(()=>localStorage.getItem('rainbow-shuttle-1')),before);
      await shot('trial');
      await tap('[data-choice=none]');
      await tap('#vibeTest');await tap('.close');
      await page.waitForTimeout(1600);
      assert.equal((await calls()).length,2);
      await tap('#pause');await tap('[data-do=tactile]');
    }else{
      await tap('#vibeTest');await page.waitForTimeout(150);
      assert.equal((await calls()).at(-1).data,mode==='native'?'test':mode==='wx'?'light':18);
    }
    if(mode==='touch')await tap('#vibeTest');
    await tap('#vibeEnabled');
    if(mode==='touch'){
      assert(await page.locator('#vibeTest').isDisabled());
      await page.waitForTimeout(1660);
      assert.equal((await calls()).length,2);
    }
    await tap('.close');
    await page.reload({waitUntil:'load'});
    assert.equal(await count(),'34 / 952');
    assert.equal(await page.locator('.dispatchSwitch').count(),0);
    await page.locator('.lane').nth(2).tap();
    await page.locator('.ghost').first().waitFor({state:'detached'});
    assert.equal(await count(),'93 / 952');
    assert.equal((await calls()).filter(c=>c.data!==0).length,0);
    if(mode==='touch'){
      await page.goto(url+'#haptics');
      await page.locator('#vibeTest').waitFor();
      assert(await page.locator('#vibeTest').isDisabled());
      await tap('#vibeEnabled');await tap('.close');
      assert.equal(await count(),'93 / 952');
      await tap('#undo');assert.equal(await count(),'34 / 952');
    }
    assert.deepEqual(errors,[]);
    console.log(engine,mode,'requests',signals.length,'first ms',signals.length?Math.round(signals[0].t-start):'-','off persisted');
    fs.writeFileSync(out+'/'+engine+'-'+mode+'.json',JSON.stringify(signals.map(({data,t,count})=>({data,ms:Math.round(t-start),count})),null,2));
  }finally{await context.close()}
}
(async()=>{
  const engine=process.env.BROWSER||'chrome';
  const browser=await (engine==='webkit'?webkit:chromium).launch(engine==='webkit'?{}:{channel:'chrome'});
  try {
    for(const mode of ['touch','native','vibrate','wx'])await run(browser,mode,engine);
  } finally { await browser.close() }
})().catch(e=>{console.error(e);process.exitCode=1});
