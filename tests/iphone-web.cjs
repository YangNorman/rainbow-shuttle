// Exercise real browser gestures and timing, not a physical phone motor.
// Chrome sends a touchscreen down/up, WebKit uses a trusted pointer hold.
const {chromium,webkit}=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const engine=process.env.BROWSER||'chrome';
const base=process.argv[2]||'http://127.0.0.1:48519/';
const out='output/playwright/iphone-web';
const phone='Mozilla/5.0 (iPhone; CPU iPhone OS 26_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 MicroMessenger/8.0.69 NetType/WIFI';
fs.mkdirSync(out,{recursive:true});
(async()=>{
  const wk=engine==='webkit';
  const browser=await (wk?webkit:chromium).launch(wk?{}:{channel:'chrome'});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:phone});
    page.setDefaultTimeout(12500);page.setDefaultNavigationTimeout(50000);
    const issues=[];
    page.on('pageerror',e=>issues.push(e.message));
    page.on('response',r=>{if(r.status()>=400)issues.push(r.url())});
    await page.addInitScript(()=>{
      Object.defineProperty(navigator,'vibrate',{value:undefined,configurable:true});
      if(!('switch' in HTMLInputElement.prototype)){
        Object.defineProperty(HTMLInputElement.prototype,'switch',{value:true,writable:true,configurable:true});
      }
      window.taps=[];window.requests=[];window.liftCounts=[];
      // The page listens in the window capture phase. Observe the counter
      // later in the same event, before the browser can draw the next frame.
      for(const name of ['pointerup','touchend']){
        document.addEventListener(name,e=>{
          if(e.target.matches('.dispatchSwitch[data-sent]'))window.liftCounts.push(parseInt(document.querySelector('#count').textContent,10));
        },true);
      }
      document.addEventListener('click',e=>{
        if(e.target.matches('.dispatchSwitch'))window.taps.push({t:performance.now(),direct:e.isTrusted});
        if(e.target.matches('input[switch]:not(.dispatchSwitch):not(#vibeEnabled)'))window.requests.push(performance.now());
      },true);
    });
    const cdp=wk?null:await page.context().newCDPSession(page);
    const lane=i=>page.locator('.lane').nth(i-1);
    const tap=s=>page.locator(s).tap();
    const down=async i=>{
      const r=await lane(i).boundingBox(),x=Math.round(r.x+r.width/2),y=Math.round(r.y+r.height/2);
      if(wk){await page.mouse.move(x,y);await page.mouse.down()}
      else await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    };
    const up=async(cancel=false)=>{
      if(wk)await page.mouse.up();
      else await cdp.send('Input.dispatchTouchEvent',{type:cancel?'touchCancel':'touchEnd',touchPoints:[]});
    };
    const count=async()=>parseInt(await page.locator('#count').innerText(),10);
    const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('rainbow-shuttle-1')));
    const trace=()=>page.evaluate(()=>({taps:window.taps,requests:window.requests}));
    const idle=()=>page.locator('.ghost').first().waitFor({state:'detached'});
    const shot=name=>page.screenshot({path:out+'/'+engine+'-'+name+'.png'});
    const enter=async()=>{await tap('#pause');await tap('[data-do=tactile]')};
    const sample=async mode=>{
      const before=await save();
      await tap('#vibeTest');
      await page.locator('#answers').waitFor();
      assert.deepEqual(await save(),before);
      await tap('[data-choice='+mode+']');await tap('.close');
    };
    const holdLink=base+'?boarding=hold';
    await page.goto(base+'?v=7#haptics',{waitUntil:'networkidle'});
    await tap('[data-choice=tap]');await tap('.close');
    const original=await save();
    const preference=()=>page.evaluate(()=>localStorage.getItem('rainbow-boarding-feedback-v1'));
    await page.goto(holdLink,{waitUntil:'networkidle'});
    assert.deepEqual(await save(),original);
    assert.equal(await preference(),'tap');
    assert.equal(await page.locator('#shade').isHidden(),true);
    assert.match(await page.locator('#guideText').innerText(),/按住前排/);
    await shot('direct');
    await down(2);await page.locator('#toast.release').waitFor();
    await page.waitForTimeout(325);assert.equal(await count(),0);
    assert.equal((await save()).history.length,1);
    await shot('ready');
    const lift=await page.evaluate(()=>performance.now());await up();
    await page.waitForFunction(()=>parseInt(document.querySelector('#count').textContent)>0);
    const elapsed=Math.round(await page.evaluate(()=>performance.now())-lift);
    assert(elapsed<650,'release did not start boarding promptly: '+elapsed);
    await shot('moving');await idle();assert.equal(await count(),34);
    assert.equal((await save()).s.moves,1);
    const held=await trace();
    assert.equal(held.taps.length,1);assert(held.taps[0].direct);
    assert.equal(await page.evaluate(()=>window.liftCounts[0]),1);
    assert.equal(held.requests.length,0);
    await tap('#undo');assert.equal(await count(),0);
    await page.reload({waitUntil:'networkidle'});
    assert.doesNotMatch(await page.locator('#guideText').innerText(),/按住前排/);
    await enter();await tap('[data-choice=hold]');await tap('.close');await page.waitForTimeout(310);
    // Early release and OS cancellation must never double dispatch.
    await down(2);await page.locator('#lanes.holding').waitFor();await up(!wk);
    await idle();assert.equal(await count(),34);assert.equal((await save()).history.length,1);
    assert.equal(await page.locator('#lanes.holding').count(),0);
    await tap('#undo');
    await lane(2).tap();await page.locator('.ghost').first().waitFor();
    await idle();assert.equal(await count(),34);
    await tap('#undo');await enter();await sample('near');
    await page.reload({waitUntil:'networkidle'});
    await lane(2).tap();
    await page.waitForFunction(()=>window.requests.length>0);
    const first=await trace();
    const early=Math.round(first.requests[0]-first.taps[0].t);
    assert(early>=600&&early<=970,'short sample did not line up: '+early);
    await idle();assert.equal(await count(),34);
    assert.equal((await trace()).requests.length,1);
    await tap('#undo');await enter();await sample('all');
    const before=await trace();await lane(2).tap();await idle();
    const ordinary=await trace(),wave=ordinary.requests.slice(before.requests.length);
    assert(wave.length>2&&wave.length<34);
    const normal=Math.round(wave[0]-ordinary.taps.at(-1).t);
    assert(normal>=1250);assert.equal(await count(),34);
    await tap('#undo');await enter();await sample('none');
    const n=(await trace()).requests.length;
    await lane(2).tap();await idle();
    assert.equal((await trace()).requests.length,n);
    assert.equal(await count(),34);
    // A player who tapped the switch off must be able to opt in explicitly
    // without resetting the save, or keep playing with feedback still off.
    await enter();await tap('#vibeEnabled');await tap('.close');
    const saved=await save();
    await page.goto(holdLink,{waitUntil:'networkidle'});
    assert.equal(await page.locator('#vibeEnabled').isChecked(),false);
    assert.equal(await page.locator('#vibeTest').count(),0);
    await shot('disabled');
    await tap('[data-do=close].action');
    assert.equal(await page.locator('.dispatchSwitch').count(),0);
    await page.goto(holdLink,{waitUntil:'networkidle'});
    await tap('#vibeEnabled');
    assert.equal(await page.locator('#shade').isHidden(),true);
    assert.match(await page.locator('#guideText').innerText(),/按住前排/);
    assert.deepEqual(await save(),saved);
    assert.equal(await preference(),'tap');
    await tap('#undo');assert.equal(await count(),0);
    assert.deepEqual(issues,[]);
    const result={engine,releaseWaitMs:elapsed,firstEarlyRequestMs:early,firstOrdinaryRequestMs:normal,ordinaryRequests:wave.length};
    console.log('Hold, release, single dispatch, short taps, undo, calibration, persistence, opt-out passed',result);
    fs.writeFileSync(out+'/'+engine+'.json',JSON.stringify(result,null,2));
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
