// Exercises the release game's touch handlers and render loop, including real
// browser touch input. No external service, preview credential or device needed.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const engine=process.env.BROWSER==='webkit'?'webkit':'chrome';
const pw=require(engine==='webkit'?(process.env.WEBKIT_PACKAGE||'playwright'):(process.env.PLAYWRIGHT_PACKAGE||'playwright'));
const {open}=require('./wechat-sandbox.cjs');
const qa=path.resolve(__dirname,'..','output','wechat','qa',engine);
fs.mkdirSync(qa,{recursive:true});
const report={engine,emulation:true,haptics:'API calls only',sizes:[],scenarios:[]};

async function exercise(b){
  const driver=await open(b,{dpr:engine==='chrome'?2:1});
  const {page,tap,next,check,idle,errors,log,save,ctx}=driver;
  const shot=name=>driver.shot(path.join(qa,name+'.png'));
  const invoke=fn=>page.evaluate(fn);
  async function go(n) {
  await tap(76,92);await tap(115,655);
  for(const ch of String(n)){const i=ch==='0'?10:Number(ch)-1;await tap(92+i%3*102,309+Math.floor(i/3)*61)}
  await tap(195,558);
  if((await check()).modal==='confirm')await tap(190,395);
  if((await check()).level!==n)throw Error('jump '+n+' failed, '+JSON.stringify(await check()));
  }
  const expect=async expected=>{
    const state=await check();
    try{for(const [k,v] of Object.entries(expected))assert.deepEqual(state[k],v,k)}
    catch(e){console.log(state,errors);throw e}
  };
  await expect({level:1,moves:0,progress:0});
  await shot('01-Start');
  await tap(156,623);await tap(234,625);await expect({moves:0,pulses:0});
  await tap(156,557);await next(1100);await expect({moves:1,progress:0,pulses:1});
  await shot('02-Boarding');
  await next(280);
  const phase=await check();assert(phase.progress>0&&phase.progress<34);
  await tap(30,28);await next(4600);
  await expect({modal:'pause',progress:phase.progress,pulses:phase.pulses});
  await tap(195,290);await idle();
  await expect({progress:34,modal:'',busy:false});
  let pulses=(await log()).pulses;
  assert.equal(pulses[0][1],'medium');
  assert.equal(pulses[1][1],'light');
  assert.equal(pulses.at(-1)[1],'heavy');
  report.firstSeat=pulses[1][0]-pulses[0][0];
  assert(report.firstSeat>=1300&&report.firstSeat<=1500);
  report.scenarios.push('rear is inert, concurrent clock, pause, resume, actual boarding events');
  await tap(332,420);await expect({moves:0,progress:0,undo:7});
  await tap(156,557);await next(80);await tap(234,557);await next(80);await tap(78,557);
  await expect({moves:3,busy:true});
  await next(1800);await shot('03-Multiple');
  // A suspended client may drop the next frame, including a callback already
  // queued at hide time. Resume must not depend on that callback returning.
  await invoke(()=>{test.handlers.Hide();test.clock.pending.length=0});
  const off=await check();await next(3500);await invoke(()=>test.handlers.Show());await next(80);
  await expect({modal:'pause',progress:off.progress,pulses:off.pulses});
  await tap(195,290);await idle();await expect({moves:3,busy:false,progress:153});
  await tap(30,28);await shot('04-Settings');
  await tap(195,525);await expect({modal:'probe'});await shot('05-Haptics');
  await tap(188,475);await next(600);const a=await check();
  await next(200);await expect({pulses:a.pulses+1});await next(850);
  await expect({pulses:a.pulses+2});
  assert.deepEqual((await log()).pulses.slice(-2).map(v=>v[1]),['light','heavy']);
  await tap(190,520);await expect({modal:'pause'});
  await tap(265,465);await tap(120,465);await tap(267,410);
  await expect({speed:2,muted:true,vibe:false});
  await tap(120,410);await expect({modal:'help'});await shot('06-Help');
  await tap(279,590);await shot('07-Powers');
  await tap(279,590);await expect({modal:''});
  const checkpoint=await save(),events=(await log()).pulses.length;
  const copy=await open(b,{stored:checkpoint,dpr:1});
  assert.deepEqual(await copy.check(),{...await check(),pulses:0});
  assert.deepEqual(copy.errors,[]);await copy.ctx.close();
  await tap(155,553);await idle();await expect({pulses:events});
  await tap(78,27);await tap(30,27);await tap(268,465);await tap(195,290);
  await expect({vibe:true,muted:false,modal:''});
  report.scenarios.push('three simultaneous buses, home/resume, sound, haptics, speed, help, save/restore');
  await tap(76,92);await shot('08-Levels');await tap(295,596);await tap(86,596);
  await tap(110,651);await shot('09-Jump');await tap(336,172);await expect({modal:'levels'});await tap(337,84);
  await go(6);await shot('10-Pair');
  await tap(261,558);await expect({moves:0});await next(1900);
  await tap(328,557);await idle();await expect({moves:1});
  await tap(261,557);await expect({moves:3});await next(545);await shot('11-PairEntry');await idle();
  await tap(322,420);await expect({moves:1,undo:4});await go(8);await shot('12-Ice');
  await tap(128,556);await idle();await expect({moves:1});
  await tap(128,553);await expect({moves:1});
  await tap(318,690);await tap(128,556);await idle();await expect({moves:2});
  assert.equal((await check()).uses.boost,0);
  await go(10);await shot('13-Gate');await tap(195,257);
  assert.match(await invoke(()=>test.app.message),/开锁/);
  await tap(195,555);await idle();await expect({moves:1});
  const n=(await check()).gate;
  await tap(326,553);await next(480);await expect({gate:n});await idle();
  // Pink cannot walk through the green bottom band. Move the blue bus
  // ahead of green first, then clear the band. Credit only at the pink door.
  await expect({gate:n});await tap(62,555);await idle();
  await tap(62,555);await next(480);await expect({gate:n});await idle();
  await expect({gate:n-20});
  await go(20);await shot('14-Level20');await go(50);await shot('15-Level50');await go(114);await shot('16-Rainbow');
  report.scenarios.push('level picker, numeric jump, pair moves and undo, ice/boost, gate credit, levels 10, 20, 50, 114');
  await go(1);await tap(68,418);await expect({hints:5});
  await tap(338,472);await expect({slots:6});await tap(331,419);await expect({slots:5});
  await tap(78,558);await idle();await expect({parked:1});
  await tap(236,690);await tap(53,472);await idle();await expect({parked:0});
  assert.equal((await check()).uses.back,0);
  await tap(153,690);await expect({modal:'shuffle'});await tap(194,405);await idle();
  assert.equal((await check()).uses.shuffle,0);
  await tap(70,690);await tap(198,382);await idle();
  assert.equal((await check()).uses.erase,0);
  report.scenarios.push('hint, additional bay, back, shuffle, erase');
  await go(50);
  await invoke(()=>{
    const G=test.require('./engine.js'),R=test.require('./traffic.js');
    for(let i=0;i<20&&test.app.s.status==='play';i++){
      const s=test.app.s;
      const moves=G.choices(s).map(p=>({i:p.i,score:G.opportunity(s,p.vehicles).n})).sort((a,b)=>a.score-b.score);
      const q=R.lanes(s)[moves[0].i];test.tap(q.x,q.y);test.idle();
    }
  });
  await expect({status:'blocked',modal:'blocked'});await shot('17-Blocked');
  await invoke(()=>{
    const G=test.require('./engine.js'),s=test.app.s;
    const expand=s.dock.length===5&&!G.obstacle({...s,dock:[...s.dock,null]});
    const shuffle=s.dock.some(b=>!b)&&s.uses.shuffle&&s.lanes.flat().length>=2;
    const m=Number(expand)+Number(shuffle);
    test.tap(194,(752-278-56*(m+1))/2+160+56*m);test.idle();
  });
  await expect({status:'play',modal:''});assert.equal((await check()).uses.rescue,0);
  await go(1);
  // Deterministic legal moves only for result and persistence regression.
  await invoke(()=>{
    const G=test.require('./engine.js'),R=test.require('./traffic.js');
    for(let i=0;i<70&&test.app.s.status==='play';i++){
      const s=test.app.s,a=R.lanes(s)[G.hint(s)];test.tap(a.x,a.y);test.idle();
    }
  });
  await expect({status:'won',modal:'won',progress:952,streak:1,stars:3});await shot('18-Win');
  const won=await open(b,{stored:await save(),dpr:1});
  assert.equal((await won.check()).streak,1);assert.equal((await won.check()).modal,'won');
  assert.deepEqual(won.errors,[]);await won.ctx.close();
  await tap(190,536);await expect({level:2,streak:1,status:'play',modal:''});
  report.scenarios.push('gridlock, rescue, win, award exactly once across restart, next level');
  assert.deepEqual(errors,[]);
  await ctx.close();
}
async function screens(b){
  for(const [width,height,top,bottom,options] of [
    [320,568,20,0,{noHaptics:true}],[375,667,20,0,{noStyle:true}],
    [430,932,59,34,{fail:true}],[768,1024,24,20,{rejectSave:true}],
    [360,800,30,24,{}]]){
    const d=await open(b,{width,height,top,bottom,options,dpr:1});
    const dim=await d.page.evaluate(()=>test.app.dim);
    assert(dim.y>=top-.01&&dim.y+752*dim.scale<=height-bottom+.01);
    assert(dim.y>=top+37||dim.left+288*dim.scale<=width-97);
    await d.shot(path.join(qa,'screen-'+width+'.png'));
    await d.tap(156,557);await d.next(1550);const f=await d.check();
    assert.equal(f.moves,1);assert(f.progress>0);
    if(options.noHaptics)assert.equal(f.pulses,0);
    if(options.noStyle)assert((await d.log()).pulses.some(([t,k])=>k==='fallback'));
    if(options.rejectSave)assert.match(await d.page.evaluate(()=>test.app.message),/存档/);
    await d.tap(331,420);assert.equal((await d.check()).moves,0);
    const before=(await d.check()).pulses;await d.next(3000);assert.equal((await d.check()).pulses,before);
    await d.page.evaluate(()=>{
      const [clientX,clientY]=test.coord(156,557),t={clientX,clientY,identifier:8};
      test.handlers.TouchStart({touches:[t]});test.handlers.TouchCancel({});
      test.handlers.TouchEnd({changedTouches:[t]});
      test.handlers.TouchStart({touches:[t]});test.handlers.TouchMove({touches:[{...t,clientY:clientY+90}]});
      test.handlers.TouchEnd({changedTouches:[t]});
    });assert.equal((await d.check()).moves,0);
    assert.deepEqual(d.errors,[]);await d.ctx.close();
    report.sizes.push([width,height]);
  }
}
(async()=>{
  const browser=await (engine==='webkit'?pw.webkit.launch():pw.chromium.launch({channel:'chrome'}));
  try{
    await exercise(browser);await screens(browser);
    fs.writeFileSync(path.join(qa,'results.json'),JSON.stringify(report,null,2)+'\n');
    console.log(report);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
