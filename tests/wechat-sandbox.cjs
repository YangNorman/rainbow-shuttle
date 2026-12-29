// Browser harness for the actual built game. Only a test double, never shipped.
// Route all assets locally, expose touch events, local storage and a controlled clock.
// It cannot measure the phone motor, platform sign-in, or review eligibility.
'use strict';
const path=require('node:path'),fs=require('node:fs');
const root=path.resolve(__dirname,'..','output','wechat','RainbowShuttle');
const files=['engine','art','extras','assets/atlas','traffic','platform','paint','station','game'];
function modules(){
  return files.map(id=>"factories['./"+id+".js']=function(require,module,exports,wx,requestAnimationFrame,Date,setTimeout,clearTimeout,window,document,globalThis){\n"+
    fs.readFileSync(path.join(root,id+'.js'),'utf8')+"\n};\n").join('');
}
function mock(info,stored,options){
  const clock={now:10000,id:0,pending:[],timers:new Map()};
  const raf=cb=>clock.pending.push(cb);
  const later=(cb,ms)=>{const id=++clock.id;clock.timers.set(id,{cb,at:clock.now+ms});return id};
  const log={pulses:[],sound:[],image:[],errors:[]};
  const handlers={};
  let screen=null,app;
  const wx={
    createCanvas(){
      const c=document.createElement('canvas');
      if(!screen){
        screen=c;c.style='display:block; width:100vw; height:100vh; touch-action:none';
        document.body.append(c);
      }
      return c;
    },
    createImage(){
      const img=new Image();
      img.addEventListener('load',()=>log.image.push(img.src.split('/').pop()));
      img.addEventListener('error',()=>log.errors.push(img.src));
      return img;
    },
    getWindowInfo:()=>({...info,safeArea:{top:info.top,bottom:info.windowHeight-info.bottom}}),
    getMenuButtonBoundingClientRect:()=>({left:info.menuX||info.windowWidth-97,top:info.top+5,bottom:info.top+37}),
    setStorageSync(k,v){if(options.rejectSave)throw Error('quota');stored[k]=v},
    getStorageSync(k){return stored[k]},
    createInnerAudioContext(){
      return {play(){log.sound.push([clock.now,this.src])},stop(){},onError(){}};
    },
    vibrateShort(cfg){
      log.pulses.push([clock.now,cfg.type||'fallback']);
      if(options.fail)cfg.fail({errMsg:'unsupported device'});
      else if(options.noStyle&&cfg.type)cfg.fail({errMsg:'style is not support'});
      else cfg.success({});
    }
  };
  if(options.noHaptics)delete wx.vibrateShort;
  for(const id of ['TouchStart','TouchEnd','TouchMove','TouchCancel','WindowResize','Hide','Show'])wx['on'+id]=fn=>handlers[id]=fn;
  const cache={};
  function require(id){
    if(!cache[id]){
      const m={exports:{}};cache[id]=m;
      if(!factories[id])throw Error('Unknown dependency '+id);
      factories[id](require,m,m.exports,wx,raf,{now:()=>clock.now},later,id=>clock.timers.delete(id));
      if(id==='./station.js'){
        const start=m.exports;m.exports=(...args)=>app=start(...args);
      }
    }
    return cache[id].exports;
  }
  require('./game.js');
  function advance(ms=16,step=50){
    const target=clock.now+ms;
    do{
      clock.now=Math.min(target,clock.now+step);
      for(const [i,t] of clock.timers)if(t.at<=clock.now){clock.timers.delete(i);t.cb()}
      for(const cb of clock.pending.splice(0))cb(clock.now);
    }while(clock.now<target);
  }
  for(const name of ['Start','End','Move','Cancel']){
    screen.addEventListener('touch'+name.toLowerCase(),e=>{
      e.preventDefault();handlers['Touch'+name](e);
    },{passive:false});
  }
  function coord(x,y){return [app.dim.left+app.dim.scale*x,app.dim.y+app.dim.scale*y]}
  function tap(x,y,extra=16){
    const [clientX,clientY]=coord(x,y),t={clientX,clientY,identifier:1};
    handlers.TouchStart({touches:[t]});handlers.TouchEnd({changedTouches:[t]});advance(extra);
  }
  function idle(){
    let left=1300;
    while(app.tf.busy&&!app.modal&&left-->0)advance(70);
    if(left<=0)throw Error('Animation timeout');
    advance(16);
  }
  function result(){
    const {s,tf}=app;
    return {level:s.level,status:s.status,remaining:s.remaining,progress:952-s.remaining-tf.people.length,
      moves:s.moves,hints:s.hints,undo:s.undo,mode:app.mode,modal:app.modal,
      slots:s.dock.length,parked:s.dock.filter(Boolean).length,busy:tf.busy,
      pulses:log.pulses.length,stars:app.stars,streak:app.streak,history:app.history.length,
      speed:app.speed,vibe:app.vibe,muted:app.muted,uses:s.uses,
      gate:s.gate&&s.gate.left+tf.pendingKeys};
  }
  window.test={app,log,handlers,advance,idle,coord,tap,result,clock,stored,require};
  handlers.Show();
}
async function open(browser,{width=390,height=844,top=47,bottom=34,dpr=2,menuX,stored={},options={}}={}){
  const ctx=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true,deviceScaleFactor:dpr});
  const page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e.stack||e)));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  page.setDefaultTimeout(8500);
  const html='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0"><script>const factories={};\n'+modules()+'\n('+mock.toString()+')('+
    [JSON.stringify({windowWidth:width,windowHeight:height,pixelRatio:dpr,top,bottom,menuX}),JSON.stringify(stored),JSON.stringify(options)].join(',')+');</script>';
  await ctx.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.host!=='127.0.0.1:49887')return route.abort();
    if(url.pathname==='/')return route.fulfill({body:html,contentType:'text/html; charset=utf-8'});
    if(/^\/assets\/(sky|atlas)\.png$/.test(url.pathname))
      return route.fulfill({path:path.join(root,url.pathname.slice(1)),contentType:'image/png'});
    return route.fulfill({status:404,body:''});
  });
  try{
    await page.goto('http://127.0.0.1:49887/');
    await page.waitForFunction(()=>window.test?.log.image.length===2);
    await page.evaluate(()=>test.advance(40));
  }catch(e){throw Error(errors.join('\n')||String(e))}
  return {ctx,page,errors,
    tap:async (x,y)=>{
      const pt=await page.evaluate(([x,y])=>test.coord(x,y),[x,y]);
      await page.touchscreen.tap(...pt);
      await page.evaluate(()=>test.advance(16));
    },
    next:ms=>page.evaluate(ms=>test.advance(ms),ms),
    check:()=>page.evaluate(()=>test.result()),
    idle:()=>page.evaluate(()=>test.idle()),
    save:()=>page.evaluate(()=>test.stored),
    log:()=>page.evaluate(()=>test.log),
    shot:file=>page.screenshot({path:file,timeout:15000})
  };
}
module.exports={open};
