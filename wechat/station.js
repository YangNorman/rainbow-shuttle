'use strict';
const Game=require('./engine.js');
const Art=require('./art.js');
const platform=require('./platform.js');
const {Traffic,board,cell}=require('./traffic.js');
const {renderer,powers}=require('./paint.js');

function valid(s){
  if(!s||!Number.isSafeInteger(s.level)||s.level<1||s.version!==4||
    !['play','won','blocked'].includes(s.status)||!Array.isArray(s.grid)||s.grid.length!==Game.SIZE||
    !Array.isArray(s.lanes)||s.lanes.length<3||s.lanes.length>5||
    !s.lanes.every(l=>Array.isArray(l)&&l.length<=Game.SIZE&&l.every(Boolean))||
    !Array.isArray(s.dock)||![5,6].includes(s.dock.length)||!s.uses||
    !['erase','boost','shuffle','back','rescue'].every(k=>[0,1].includes(s.uses[k])))return false;
  const count=new Map();
  let n=0;
  for(const c of s.grid)if(c!==null){
    if(!Array.isArray(Art.palette[c]))return false;
    count.set(c,(count.get(c)||0)+1);n++;
  }
  if(n!==s.remaining||(!n)!==(s.status==='won'))return false;
  const cars=[...s.lanes.flat(),...s.dock.filter(Boolean)], ids=new Map();
  for(const b of cars){
    if(!Number.isInteger(b.id)||ids.has(b.id)||!Number.isInteger(b.left)||b.left<0||
      !Array.isArray(Art.palette[b.color]))return false;
    ids.set(b.id,b);
    count.set(b.color,(count.get(b.color)||0)-b.left);
  }
  if(cars.some(b=>b.mate!=null&&ids.get(b.mate)?.mate!==b.id))return false;
  if(s.gate&&(!Array.isArray(Art.palette[s.gate.color])||!(s.gate.row>0&&s.gate.row<Art.H)))return false;
  return [...count.values()].every(v=>v===0);
}

function start(wx,raf){
  const fx=platform(wx),dim=fx.size(),paint=renderer(fx),tf=new Traffic(fx);
  const old=fx.read(),saved=valid(old.s);
  const app={
    dim,tf,s:saved?old.s:Game.create(1),history:saved&&Array.isArray(old.history)?
      old.history.slice(-8).filter(p=>valid(p)&&p.level===old.s.level):[],
    muted:!!old.muted,vibe:old.vibe!==false,speed:old.speed===2?2:1,
    wins:old.wins&&typeof old.wins==='object'?old.wins:{},streak:Number(old.streak)||0,best:Number(old.best)||0,
    stars:0,mode:'',modal:'',sampleAt:null,press:'',message:'',toastUntil:0,hintUntil:0,hints:[],
    helpPage:0,page:0,target:1,digits:''
  };
  let hidden=false,running=false,last=Date.now(),hits=[],contact=null,dirty=true,drawn=-Infinity;
  let wake=null,sampleStep=0;
  fx.prefs(app.muted,app.vibe);
  function save(){
    fx.save({s:app.s,history:app.history.slice(-8),wins:app.wins,streak:app.streak,best:app.best,
      muted:app.muted,vibe:app.vibe,speed:app.speed});
    if(fx.storageFailed)toast('本机存档空间不足，请留意进度');
  }
  function toast(message){
    app.message=message;app.toastUntil=Date.now()+1840;
    dirty=true;
  }
  function show(name){
    if(name!=='probe')app.sampleAt=null;
    if(name&&name!=='probe')fx.silence();
    app.modal=name;app.mode='';app.press='';app.toastUntil=0;app.hintUntil=0;last=Date.now();
    dirty=true;
  }
  function dismiss(){
    if(tf.busy||app.s.status==='play')show('');
    else show(app.s.status);
  }
  function result(){
    const s=app.s;
    if(s.status==='won'){
      app.stars=1+(s.uses.rescue?1:0)+(s.dock.length===5&&Object.values(s.uses).every(Boolean)?1:0);
      app.wins[s.level]=Math.max(app.wins[s.level]||0,app.stars);
    }
  }
  function deal(n){
    if(!Number.isSafeInteger(n)||n<1){toast('请输入有效关号');return}
    if(!(app.s.status==='won'&&app.s.level+1===n))app.streak=0;
    tf.clear();app.history=[];app.s=Game.create(n);app.stars=0;show('');save();
  }
  function choose(n){
    if(!Number.isSafeInteger(n)||n<1){toast('请输入有效关号');return}
    if(n===app.s.level&&app.s.status==='play'){dismiss();return}
    if(app.history.length&&app.s.status==='play'){app.target=n;show('confirm');return}
    deal(n);
  }
  function undo(){
    const s=app.s;
    if(!app.history.length||!s.undo||s.status==='won'){toast('当前无法撤回');return}
    tf.clear();fx.silence();
    app.s=app.history.pop();
    app.s.undo=s.undo-1;app.s.hints=s.hints;
    app.stars=0;dismiss();fx.play('send');save();
  }
  function describe(plan){
    if(plan.reason==='behind'){
      const col=app.s.lanes.slice(0,plan.other+1).filter(l=>l.length).length;
      return '先挪第 '+col+' 列的 '+plan.ahead+' 辆车，让搭档到前排';
    }
    if(plan.reason==='ice')return '再发 '+plan.wait+' 辆车即可解冻';
    if(plan.reason==='pairSpace')return '连车需要两个相邻空位';
    return '先等一辆车离站';
  }
  function move(op,arg){
    const s=app.s,send=op==='boost'||op==='dispatch';
    if(send&&s.status!=='play')return;
    if(!send&&op!=='unlock'&&tf.busy){toast('等乘客坐好后再试');return}
    const plan=send?Game.plan(s,arg,tf.held(s),op==='boost'):null;
    if(plan?.reason){toast(describe(plan));return}
    const before=Game.snapshot(s),events=Game.move(s,op,arg,plan?.slot);
    if(!events){toast('现在无法使用，试试别的车吧');return}
    if(before.status==='play'){
      app.history.push(before);if(app.history.length>8)app.history.shift();
    }
    show('');
    if(send)fx.pulse('medium');
    fx.play('send');
    tf.add(before,s,events);
    if(op==='unlock')toast('第六个车位已解锁');
    if(op==='shuffle')toast('车队已刷新，待发连车和冰冻已解除');
    if(op==='rescue')toast('救援成功，可以继续发车');
    if(send&&!Game.rush(before)&&Game.rush(s))toast('末班冲刺 · 继续点车');
    if(s.status==='won'){
      app.streak++;app.best=Math.max(app.best,app.streak);result();
    }
    if(!tf.busy&&s.status!=='play')dismiss();
    save();
  }
  function tip(){
    const s=app.s;
    if(app.mode){app.mode='';app.toastUntil=0;return}
    if(tf.busy){toast('等乘客坐好后再看提示');return}
    if(!s.hints){toast('本关提示已用完');return}
    if(app.hintUntil>Date.now())return;
    const i=Game.hint(s),plan=Game.plan(s,i);
    if(plan.reason)return;
    s.hints--;app.hints=plan.lanes;app.hintUntil=Date.now()+3400;
    const {n}=Game.opportunity(s,plan.vehicles);
    toast(plan.lanes.length===2?'一起发这两辆，留好两个相邻车位':n?'这辆车现在能接 '+n+' 人':'先移开这辆车，留意车位');
    save();
  }
  function power(key){
    const s=app.s;
    if(s.status!=='play'||!s.uses[key])return;
    if(tf.busy){toast('等乘客坐好后再用道具');return}
    if(key==='shuffle'){
      if(s.lanes.flat().length<2){toast('待发车辆不足两辆');return}
      show('shuffle');return;
    }
    if(key==='back'&&!s.dock.some(Boolean)){toast('没有正在候客的巴士');return}
    app.mode=app.mode===key?'':key;app.toastUntil=0;app.hintUntil=0;
    if(app.mode)toast(powers[key][2]);
  }
  function act(id,p){
    const [op,value]=id.split(':'),n=Number(value),s=app.s;
    switch(op){
      case 'dispatch':
        if(app.mode&&app.mode!=='boost')toast(powers[app.mode][2]);
        else move(app.mode==='boost'?'boost':'dispatch',n);break;
      case 'slot':{
        const b=s.dock[n];if(!b)break;
        if(app.mode==='back')move('back',n);
        else toast(b.left?'还差 '+b.left+' 人坐满':'这辆车已满，正在等搭档');
        break;
      }
      case 'board':
        if(app.mode==='erase'){
          const i=Math.floor((p.y-board.y)/cell)*Art.W+Math.floor((p.x-board.x)/cell);
          if(s.grid[i])move('erase',s.grid[i]);else toast('请选择还有乘客的像素格');
        }
        break;
      case 'gate':
        if(s.gate)toast('再接 '+(s.gate.left+tf.pendingKeys)+' 名'+Art.palette[s.gate.color][1]+'色乘客即可开锁');
        break;
      case 'unlock':if(s.status!=='won')move('unlock');break;
      case 'rescue':move('rescue');break;
      case 'undo':undo();break;
      case 'hint':tip();break;
      case 'power':power(value);break;
      case 'shuffleNow':move('shuffle');break;
      case 'sound':
        app.muted=!app.muted;fx.prefs(app.muted,app.vibe);fx.play('send');save();break;
      case 'speed':app.speed=app.speed===1?2:1;save();break;
      case 'vibe':
        app.vibe=!app.vibe;fx.prefs(app.muted,app.vibe);
        if(!app.vibe)app.sampleAt=null;
        if(!fx.supported)toast('当前设备不支持短震');
        save();break;
      case 'probe':show('probe');app.sampleAt=null;break;
      case 'sample':
        if(app.vibe&&fx.supported){app.sampleAt=Date.now();sampleStep=0}
        break;
      case 'pause':show('pause');break;
      case 'close':dismiss();break;
      case 'help':case 'more':app.helpPage=op==='more'?1:0;show('help');break;
      case 'levels':app.page=Math.floor((s.level-1)/12);show('levels');break;
      case 'levelsBack':show('levels');break;
      case 'prevPage':app.page=Math.max(0,app.page-1);break;
      case 'nextPage':if(Number.isSafeInteger(app.page*12+13))app.page++;break;
      case 'level':choose(n);break;
      case 'jump':app.digits='';show('jump');break;
      case 'digit':if(app.digits.length<15&&(n||app.digits))app.digits+=value;break;
      case 'del':app.digits=app.digits.slice(0,-1);break;
      case 'clear':app.digits='';break;
      case 'go':choose(Number(app.digits));break;
      case 'replay':app.target=s.level;show('confirm');break;
      case 'start':deal(app.target);break;
      case 'restart':deal(s.level);break;
      case 'next':deal(Number.isSafeInteger(s.level+1)?s.level+1:1);break;
      case 'retry':paint.load(scheduleDraw);break;
    }
  }
  function render(t){
    hits=paint.render(app,t);
    drawn=t;dirty=false;
  }
  let epoch=0;
  function frameRequest(){
    const current=epoch;
    running=true;
    raf(()=>{if(current===epoch)frame()});
  }
  function scheduleDraw(){
    dirty=true;
    if(hidden||running)return;
    if(wake!==null){clearTimeout(wake);wake=null}
    frameRequest();
  }
  function frame(){
    running=false;
    if(hidden)return;
    const now=Date.now(),dt=Math.max(0,Math.min(75,now-last));last=now;
    if(!app.modal&&tf.busy){
      tf.tick(dt,app.speed,now);dirty=true;
      if(!tf.busy){
        if(app.s.status!=='play'){dismiss();fx.play(app.modal==='won'?'clear':'full')}
        tf.clear();
      }
    }
    if(app.modal==='probe'&&app.sampleAt!=null){
      const age=now-app.sampleAt;
      if(!sampleStep&&age>=700){sampleStep++;fx.pulse('light',now)}
      if(sampleStep===1&&age>=1500){sampleStep++;fx.pulse('heavy',now)}
    }
    const wave=!app.modal&&now%8300>7300;
    const animate=!app.modal&&(tf.busy||app.hintUntil>now||wave)||
      app.modal==='probe'&&app.sampleAt!=null&&now-app.sampleAt<1800||
      app.toastUntil>now;
    if(dirty||animate||drawn<app.toastUntil||drawn<app.hintUntil||drawn%8300>7300)render(now);
    if(animate){
      frameRequest();
    }else if(!app.modal){
      // No continuous frame loop while idle or paused.
      wake=setTimeout(()=>{wake=null;scheduleDraw()},Math.max(25,7305-now%8300));
    }
  }
  function point(t){
    const {left,y,scale}=app.dim;
    return {x:((t.clientX??t.pageX??t.x)-left)/scale,y:((t.clientY??t.pageY??t.y)-y)/scale};
  }
  function hit(p){
    for(let i=hits.length-1;i>=0;i--){
      const a=hits[i];
      if(p.x>=a.x&&p.x<a.x+a.w&&p.y>=a.y&&p.y<a.y+a.h)return a.id;
    }
    return '';
  }
  function cancel(){app.press='';contact=null;scheduleDraw()}
  wx.onTouchStart(e=>{
    if(hidden)return;
    if(e.touches.length!==1){cancel();return}
    const t=e.touches[0],p=point(t),id=hit(p);
    if(!id)return;
    contact={...p,id,finger:t.identifier};
    app.press=id;scheduleDraw();
  });
  if(wx.onTouchMove)wx.onTouchMove(e=>{
    if(!contact)return;
    if(e.touches.length!==1){cancel();return}
    const p=point(e.touches[0]);
    if(Math.hypot(p.x-contact.x,p.y-contact.y)>20)cancel();
  });
  wx.onTouchEnd(e=>{
    if(!contact||hidden)return;
    const t=Array.from(e.changedTouches||[]).find(v=>v.identifier===contact.finger);
    if(!t){cancel();return}
    const p=point(t),a=contact;
    contact=null;app.press='';
    if(a.id===hit(p)&&Math.hypot(p.x-a.x,p.y-a.y)<=20)act(a.id,p);
    // Refresh hit testing before the next touch, even inside a single frame.
    render(Date.now());scheduleDraw();
  });
  if(wx.onTouchCancel)wx.onTouchCancel(cancel);
  if(wx.onWindowResize)wx.onWindowResize(()=>{app.dim=fx.size();cancel()});
  wx.onHide(()=>{
    // On some clients an outstanding frame is dropped when WeChat hides.
    // Discard stale callbacks and always accept a fresh frame on foreground.
    hidden=true;epoch++;running=false;fx.hide(true);contact=null;app.press='';app.sampleAt=null;
    if(wake!==null){clearTimeout(wake);wake=null}
    if(!app.modal&&(app.s.status==='play'||tf.busy))show('pause');
    save();
  });
  wx.onShow(()=>{
    hidden=false;fx.hide(false);last=Date.now();scheduleDraw();
  });
  result();dismiss();render(last);paint.load(scheduleDraw);
  if(!saved)save();
  scheduleDraw();
  return app;
}
module.exports=start;
