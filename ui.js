(() => {
'use strict';
const $=id=>document.getElementById(id);
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const storeKey='rainbow-shuttle-1';
const tools={
  erase:['消除','#ffa590','#ff576d','#ad4058','点画面中的乘客，清除该颜色和对应车辆'],
  shuffle:['刷新','#ffea81','#ffab21','#b9691f','重排并拆开待发连车，解除冰冻'],
  back:['移出','#86f7ce','#19c9ab','#187b7a','选择站内车辆，未满的同组车回到队尾'],
  boost:['升级','#d3a9ff','#9860f2','#64419d','选前排车或连车，越过障碍直接坐满']
};
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let s, history=[], mode='', modal='', toastTimer, audio, muted=false, speed=1, wins={}, streak=0, best=0;
let restoring=false;
const pageSize=12;
const ranks=['初识车站','见习司机','街区穿梭','进阶路线','繁忙干线','换乘高手','调度专家','王牌站长'];
function save(){
  try{localStorage.setItem(storeKey,JSON.stringify({s,history:history.slice(-8),muted,speed,wins,streak,best}))}catch{}
}
function tone(freq,duration=.08,delay=0,impact=false){
  if(muted)return;
  try{
    audio??=new (window.AudioContext||window.webkitAudioContext)();
    if(audio.state==='suspended')audio.resume();
    const a=audio.createOscillator(),vol=audio.createGain(), now=audio.currentTime+delay;
    a.type=impact?'triangle':'sine';a.frequency.setValueAtTime(freq,now);
    a.frequency.exponentialRampToValueAtTime(freq*(impact ? .43 : 1.14),now+duration);
    vol.gain.setValueAtTime(.0001,now);vol.gain.exponentialRampToValueAtTime(impact ? .095 : .07,now+(impact ? .003 : .012));
    vol.gain.exponentialRampToValueAtTime(.0001,now+duration);
    a.connect(vol);vol.connect(audio.destination);a.start(now);a.stop(now+duration+.02);
  }catch{}
}
function toast(msg){
  const t=$('toast');
  clearTimeout(toastTimer);t.textContent=msg;t.className='show';
  toastTimer=setTimeout(()=>{t.className=''},1800);
}
function toggleSound(){
  muted=!muted;soundIcon();tone(520);save();
}
function soundIcon(){
  $('sound').innerHTML=icon(muted?'muteIcon':'soundIcon');
  $('sound').setAttribute('aria-label',muted?'开启声音':'关闭声音');
}
function renderDock(){
  const empty=s.dock.filter((b,i)=>!b&&!View.busy(i)).length;
  $('dock').innerHTML=s.dock.map((b,i)=>{
    if(View.busy(i))return '<button class="space occupied" data-slot="'+i+'" aria-label="正在接客" disabled></button>';
    const label=b?Art.palette[b.color][1]+(b.left?'车还差 '+b.left+' 人':'车已满，等待搭档'):'空车位';
    const style=b?'occupied'+(mode==='back'?' selectable':''):empty===1?'warn':'';
    return '<button class="space '+style+'" data-slot="'+i+'" aria-label="'+label+'" '+(!b?'disabled':'')+'>'+
      (b?View.bus(b,'parked',s.moves):'')+'</button>';
  }).join('')+(s.dock.length===5?'<button class="space lock" data-action="unlock" aria-label="免费解锁第六个车位">'+icon('lockIcon')+'解锁</button>':'');
}
function guideText(){
  if(mode)return tools[mode][4];
  const empty=s.dock.filter((b,i)=>!b&&!View.busy(i)).length;
  if(Game.rush(s))return '末班冲刺 · 还剩 '+s.lanes.flat().length+' 辆';
  if(empty===1)return '只剩一个车位，优先发能坐满的车';
  if(s.dock.some(b=>b?.left===0))return '打勾的车已满，等同组车一起走';
  if(!s.moves){
    if(s.gate?.left)return '先接'+Art.palette[s.gate.color][1]+'色乘客，打开上层的锁';
    if(s.level<3)return '只点前排巴士，接走底部同色乘客';
    if(s.level===4)return '问号车升到前排才会揭晓颜色';
    if(s.level===6||s.level===7)return '连车都到前排后，点一辆发两辆';
    if(s.level===8)return '每发一辆车，冰块数字减一';
    return ranks[s.tier]+' · '+s.name;
  }
  return '提示 '+s.hints+' · '+s.name+'　剩 '+s.lanes.flat().length+' 辆';
}
function renderGuide(){
  $('guideText').textContent=guideText();
  $('guideText').style.fontSize=mode?'2.74cqw':'';
  $('undo').disabled=!history.length||s.undo===0;
  $('undo').innerHTML=icon('backIcon')+'撤回 '+s.undo;
  document.querySelector('.guide').classList.toggle('crossing',View.busy());
  $('board').classList.toggle('choose',mode==='erase');
}
function renderLanes(advanced=[]){
  const clock=s.moves;
  $('lanes').innerHTML=s.lanes.map((lane,i)=>{
    if(!lane.length)return '';
    const b=lane[0], frozen=b.ice>clock;
    const label=Art.palette[b.color][1]+'色巴士，'+(frozen?'还要发 '+(b.ice-clock)+' 辆解冻':b.left+' 座')+
      (b.mate!=null?'，连车，需一起出发':'');
    const cls='lane '+(mode==='boost'?'selectable ':'')+(advanced.includes(i)?'arrive':'');
    const front=View.bus(b,'front',clock);
    // A direct touch on the iPhone switch dispatches only the selected front
    // bus (or its ready pair). Invalid or blocked taps cannot trigger a switch.
    const tactile=Feedback.touchControl&&!mode&&s.status==='play'&&!Game.plan(s,i,holds()).reason;
    const control=tactile
      ? '<span class="'+cls+' tactileLane" data-lane="'+i+'">'+front+
        '<input type="checkbox" switch class="dispatchSwitch" aria-label="发车，'+label+'"></span>'
      : '<button class="'+cls+'" aria-label="'+label+'" data-lane="'+i+'">'+front+'</button>';
    return '<div class="track">'+control+(lane[1]?View.bus(lane[1],'next',clock):'')+'</div>';
  }).join('');
  View.connections(s);
}
function holds(){return s.dock.map((_,i)=>View.busy(i))}
function describeBlock(plan){
  if(plan.reason==='behind'){
    const col=s.lanes.slice(0,plan.other+1).filter(l=>l.length).length;
    return '连车要一起出发，先挪第 '+col+' 列的 '+plan.ahead+' 辆车';
  }
  if(plan.reason==='ice')return '再发 '+plan.wait+' 辆车即可解冻';
  if(plan.reason==='pairSpace')return '连车需要两个相邻空位';
  return '车位已满，等一辆车离开';
}
function draw(advanced,queued=false){
  $('game').classList.toggle('wide-number',s.level>=1000);
  $('level').textContent=s.level<100000?'第 '+s.level+' 关':String(s.level);
  $('level').style.fontSize=s.level>999999?(Math.min(3.2,33/String(s.level).length))+'cqw':'';
  View.clearMoods();
  if(!queued)View.progress(s);
  View.mosaic($('board'),s.grid);
  renderGuide();renderDock();soundIcon();
  renderLanes(advanced);
  $('powers').innerHTML=Object.entries(tools).map(([key,[name,a,b,edge,desc]])=>
    '<button class="power '+(mode===key?'selected':'')+'" data-power="'+key+'" aria-label="'+name+'" title="'+desc+'" style="--a:'+a+';--b:'+b+';--edge:'+edge+'" '+(!s.uses[key]?'disabled':'')+'>'+
    '<span class="disc">'+icon(key+'Icon')+'<strong>'+(s.uses[key]||'✓')+'</strong></span><span>'+name+'</span></button>').join('');
}
function dismiss(){
  if(modal==='tactile')cancelProbe();
  View.freeze(false,speed);Feedback.pause(false);
  document.querySelector('.machine').inert=false;
  modal='';$('shade').hidden=true;$('toast').className='';$('dialog').innerHTML='';
}
function action(label,command,alt=false){
  return '<button class="action '+(alt?'alt':'')+'" data-do="'+command+'">'+label+'</button>';
}
function dialog(type,title,content,closable=true){
  if(modal==='tactile')cancelProbe();
  document.querySelector('.machine').inert=true;
  View.freeze(true);Feedback.pause(true);modal=type;$('shade').hidden=false;
  $('dialog').innerHTML='<h2 id="dialogTitle">'+title+'</h2>'+content+(closable?'<button class="close" data-do="close" aria-label="关闭">×</button>':'');
  $('dialog').scrollTop=0;
  $('dialog').querySelector('button:not([disabled])')?.focus({preventScroll:true});
}
function tactileTitle(){
  if(Feedback.kind==='none')return '手机触感';
  return (Feedback.kind==='touch'?'发车与上车触感':'上车触感')+' · '+(Feedback.enabled?'开':'关');
}
let probeTimer;
function probeHelp(){
  if(Feedback.kind!=='touch')return '';
  return Feedback.enabled?'点一次就好，两次反馈相隔 1.3 秒。':'打开触感后可以试一试。';
}
function cancelProbe(){
  clearTimeout(probeTimer);
  const test=$('vibeTest');
  if(test)test.disabled=!Feedback.enabled;
  if($('vibeResult'))$('vibeResult').textContent=probeHelp();
}
function tactileSettings(){
  const native=Feedback.kind==='native',mobile=Feedback.kind==='vibrate',touch=Feedback.kind==='touch';
  const text=native?'已连接 iPhone 触感版。乘客抵达车门时轻触，坐满时再重一点。':
    mobile?'乘客上车时轻震，坐满时稍重。密集到达会合并。能否感受到震动取决于手机和浏览器。':
    touch?'点巴士发车时轻震。乘客上车时也会尝试轻震，部分 iPhone 只允许手指点按时震动。':
    '此浏览器没有可用的上车震动接口。仍可使用声音和车身动画。';
  const toggle=!Feedback.allowArrival?'':'<label class="vibe-setting">'+
    (touch?'发车与上车触感':'乘客上车时震动')+
    '<input type="checkbox" switch id="vibeEnabled" '+(Feedback.enabled?'checked':'')+'></label>';
  const test=!Feedback.allowArrival?'':(touch?
    '<span class="action trial">试一下发车和上车<input type="checkbox" switch id="vibeTest" aria-label="试一下发车和上车"></span>':
    '<button class="action" id="vibeTest" data-do="pulse">试震一下</button>')+
    '<div id="vibeResult" role="status">'+probeHelp()+'</div>';
  const back=s.status==='play'?action('返回暂停菜单','pause',true):action('返回结算','close',true);
  dialog('tactile','手机触感','<p>'+text+'</p>'+toggle+test+back);
  if($('vibeEnabled'))$('vibeEnabled').onchange=e=>{
    Feedback.set(e.target.checked);cancelProbe();
    renderLanes();
  };
  if($('vibeTest')){
    $('vibeTest').disabled=!Feedback.enabled;
    if(touch)$('vibeTest').onchange=compareTaps;
  }
}
// The first tick is the user's direct tap, just as when a bus leaves its lane.
// Keep the delayed sample silent and away from gameplay and saved progress.
function compareTaps(){
  const el=$('vibeResult'),test=$('vibeTest');
  if(!Feedback.enabled||document.hidden||!test)return;
  test.disabled=true;
  el.textContent='① 发车　等一秒，试试上车触感';
  probeTimer=setTimeout(()=>{
    if(!test.isConnected||document.hidden||!Feedback.enabled)return;
    Feedback.test();
    test.disabled=false;
    el.textContent='② 上车　如果只在第一下震动，当前环境仅支持点车轻震。';
  },1300);
}
async function testPulse(){
  const el=$('vibeResult');
  if(!el)return;
  const sent=await Feedback.test();
  el.textContent=sent?'已请求震动，请以手机实际触感为准。':'请求未生效，请检查设备支持和系统设置。';
}
function pause(){
  if(s.status!=='play')return;
  mode='';draw();
  dialog('pause','暂停一下','<p>第 '+s.level+' 关 · '+s.name+' · '+ranks[s.tier]+'<br>已接走 '+$('count').textContent.split(' ')[0]+' 人　连胜 '+streak+' 关</p>'+
    action('继续游戏','close')+'<div class="row">'+action('重玩本关','replay',true)+action('选择关卡','levels',true)+'</div>'+
    '<div class="row">'+action('玩法说明','help',true)+action('速度 ×'+speed,'speed',true)+'</div>'+action(tactileTitle(),'tactile',true));
}
function help(){
  dialog('help','乘车指南','<div class="notes">只能点击每列最前面的巴士。后排仅供预览，问号车升至前排后才揭晓颜色。车顶数字表示还差几人坐满。乘客能沿空格走到底边就会上车，挡路的乘客离开后，会自动继续上车。<br><br>坐满的车自动离站。车位占满且无人能再上车，或前排无车能出发时会堵车。第六个车位每关可免费解锁。同色车会轮流接新一批乘客。<br><br><b>连车</b>要同时到达前排，点任意一辆可一起出发。需要两个相邻车位，两辆都坐满才一起离开。打勾表示这辆车已经坐满。<br><br><b>冰冻车</b>的数字每发一辆车减一，连车减二。归零后显示座位数。最后几辆车进入冲刺，仍需手动点车。颜色锁上方的乘客要等指定颜色接够人数才会放行。点锁可查看目标。灯泡提示和撤回次数随难度逐步减少。<br><br>'+
    Object.values(tools).map(t=>'<b>'+t[0]+'</b>　'+t[4]+'。').join('<br>')+'</div>'+action('知道了','close'));
}
function levels(page=Math.floor((s.level-1)/pageSize)){
  const first=page*pageSize+1;
  let buttons='';
  for(let i=first;i<first+pageSize && Number.isSafeInteger(i);i++){
    buttons+='<button class="'+(s.level===i?'current':wins[i]?'done':'')+'" style="font-size:'+Math.min(4.25,21/String(i).length)+'cqw" data-do="level-'+i+'"><canvas data-preview="'+i+'" aria-hidden="true"></canvas>'+i+'<small>'+'★'.repeat(wins[i]||0)+'</small></button>';
  }
  dialog('levels','选择关卡','<div class="pages">'+buttons+'</div>'+
    '<div class="pager"><button data-do="page-'+(page-1)+'" '+(page===0?'disabled':'')+'>‹ 上一页</button><span>第 '+(page+1)+' 页</span><button data-do="page-'+(page+1)+'">下一页 ›</button></div>'+
    '<form class="pager jump" id="jump"><input inputmode="numeric" type="text" maxlength="15" pattern="[0-9]+" placeholder="输入关号" aria-label="跳转关号" required><button type="submit">前往</button><button type="button" data-do="level-114">彩虹第 114 关</button></form>');
  for(const canvas of $('dialog').querySelectorAll('canvas[data-preview]')){
    const n=Number(canvas.dataset.preview),a=Art.scene(n);
    canvas.parentElement.title=a.name+' · '+ranks[Game.difficulty(n).tier];
    View.mosaic(canvas,a.grid);
  }
  $('jump').onsubmit=e=>{e.preventDefault();const n=Number(e.target.querySelector('input').value);if(Number.isSafeInteger(n)&&n>=1)choose(n)};
}
function choose(n){
  if(n===s.level && s.status==='play'){dismiss();return}
  if(s.status==='play' && history.length){
    dialog('switch','前往第 '+n+' 关？','<p>将结束这次游戏，已获得的星星会保留。</p>'+action('出发','go-'+n)+action('继续本关','close',true));
  }else start(n);
}
function win(){
  const stars=1+(s.uses.rescue?1:0)+(s.uses.rescue&&s.dock.length===5&&Object.values(s.uses).every(Boolean)?1:0);
  if(!restoring){wins[s.level]=Math.max(wins[s.level]||0,stars);streak++;best=Math.max(streak,best);save()}
  [530,670,800,1060].forEach((f,i)=>tone(f,.2,.1*i));
  dialog('won','全部送达！','<div class="stars">'+[1,2,3].map(i=>'<span class="'+(stars<i?'dim':'')+'">'+icon('starIcon')+'</span>').join('')+'</div>'+
    '<p>第 '+s.level+' 关 · '+s.name+'<br>'+s.moves+' 次发车，送达 '+Game.SIZE+' 名乘客</p><canvas class="trophy" id="trophy"></canvas>'+
    '<div>当前连胜 '+streak+'　最高连胜 '+best+'</div>'+action('下一关','next')+
    '<div class="row">'+action('再玩一次','restart',true)+action('选择关卡','levels',true)+'</div>',false);
  View.mosaic($('trophy'),Art.scene(s.level).grid);
}
function loss(){
  tone(270,.16);tone(175,.2,.12);
  const why=Game.obstacle(s);
  const canExpand=s.dock.length===5&&!Game.obstacle({...s,dock:[...s.dock,null]});
  const canShuffle=s.dock.some(b=>!b)&&s.uses.shuffle&&s.lanes.flat().length>=2;
  const n=Math.min(3,s.dock.filter(b=>b?.left).length);
  const rescue=why==='full'?'移出 '+n+' 辆车':why==='ice'?'解冻前排':'拆开连车';
  const [title,detail]=({
    ice:['车队冻结','前排全部冻结，暂时没有巴士能发车。'],
    behind:['连车被挡住了','搭档还没到前排，暂时没有车能一起出发。'],
    pairSpace:['连车需要两个相邻空位','没有相邻车位，剩下的连车无法进站。'],
    full:['车位满了','还有 '+s.remaining+' 名乘客，暂时没人能上车。']
  })[why]||['暂时堵车了','请调整车队后继续。'];
  dialog('blocked',title,'<p>'+detail+'<br>已接走的乘客会保留在原车里。</p>'+
    (canExpand?action('免费解锁第六车位','unlock'):'')+
    (canShuffle?action('使用刷新 · 重排并解冻','shuffle'):'')+
    (s.uses.rescue?action('免费救援 · '+rescue,'rescue',canExpand||canShuffle):'')+
    '<div class="row">'+(history.length&&s.undo?action('撤回一步','undo',true):'')+action('重新开始','restart',true)+'</div>'+action('选择关卡','levels',true),false);
}
function refreshTraffic(){
  renderDock();renderGuide();
  if(Feedback.touchControl)renderLanes();else View.connections(s);
}
function settleUI(){
  refreshTraffic();if(s.status==='won')win();else if(s.status==='blocked')loss();
}
function start(level){
  View.finish(false);dismiss();history=[];mode='';
  if(s && (s.status!=='won'||level!==s.level+1))streak=0;
  s=Game.create(level);draw();save();
}
function undo(){
  if(!history.length || !s.undo || s.status==='won')return;
  View.finish(false);
  const {undo,hints}=s;
  dismiss();mode='';s=history.pop();s.undo=undo-1;s.hints=hints;tone(390);draw();save();
}
function execute(op,index){
  const sending=op==='dispatch'||op==='boost';
  const group=sending?Game.plan(s,index,holds(),op==='boost'):null;
  if(group?.reason){toast(describeBlock(group));return}
  if(View.busy()&&!sending&&op!=='unlock'){toast('等乘客坐好后再用道具');return}
  const before=Game.snapshot(s),from={};
  if(group){
    const parent=$('fx').getBoundingClientRect();
    for(const lane of group.lanes){
      const el=document.querySelector('[data-lane="'+lane+'"] .front');
      from[lane]=View.spot(el,parent);
    }
  }
  const events=Game.move(s,op,index,group?.slot);
  if(!events){toast('现在无法使用，试试别的车吧');return}
  history.push(before);if(history.length>50)history.shift();
  mode='';dismiss();
  if(op==='dispatch'&&Feedback.touchControl)tone(530,.066,0,true);else tone(410);
  draw(group?.lanes,events.length>0);
  if(s.status!=='won')save();
  if(op==='unlock')toast('新车位已解锁');
  if(op==='shuffle')toast('车队已刷新，冰冻和排队连车已解除');
  if(op==='rescue')toast('救援成功，可以继续发车');
  if(sending&&!Game.rush(before)&&Game.rush(s))toast('末班冲刺 · 继续点车');
  if(!events.length&&View.busy()){refreshTraffic();return}
  View.animate(before,s,events,from,speed,tone,settleUI,refreshTraffic);
  if(sending)View.thaw(before,s);
}
function tip(){
  if(mode){mode='';draw();return}
  if(!s.hints){toast('本关提示已用完');return}
  const idx=Game.hint(s);
  const el=document.querySelector('[data-lane="'+idx+'"] .front');
  if(!el||el.classList.contains('hinted')||View.busy())return;
  s.hints--;renderGuide();save();
  document.querySelectorAll('.hinted').forEach(n=>n.classList.remove('hinted'));
  const p=Game.plan(s,idx);if(p.reason)return;
  for(const i of p.lanes)document.querySelector('[data-lane="'+i+'"] .front').classList.add('hinted');
  const {n}=Game.opportunity(s,p.vehicles);
  toast(p.lanes.length===2?'一起发这两辆，留好两个相邻车位':n?'这辆车现在能接 '+n+' 人':'先移开这辆车，留意剩余车位');
}
function power(key){
  if(View.busy()){toast('等乘客坐好后再用道具');return}
  if(key==='shuffle'){
    if(s.lanes.flat().length<2){toast('待发车辆不足两辆');return}
    dialog('shuffle','刷新车队','<p>'+tools.shuffle[4]+'。<br>本关可使用一次。</p>'+action('确认刷新','shuffle')+action('取消','close',true));return
  }
  if(key==='back' && !s.dock.some(Boolean)){toast('没有正在等乘客的巴士');return}
  mode=mode===key?'':key;draw();if(mode)toast(tools[key][4]);
}
function dispatch(i){
  const b=s.lanes[i]?.[0];if(!b)return;
  if(mode && mode!=='boost'){toast(tools[mode][4]);return}
  execute(mode==='boost'?'boost':'dispatch',i);
}
$('lanes').addEventListener('change',e=>{
  if(!e.target.matches('.dispatchSwitch')||modal||s.status!=='play')return;
  const index=Number(e.target.closest('.lane').dataset.lane);
  dispatch(index);
});
// A direct click target prevents mobile touch adjustment from handing a
// bottom-row tap to the adjacent hint or undo button.
$('board').addEventListener('click',e=>{
  if(modal||s.status!=='play')return;
  if(mode!=='erase'){toast('点最前排的巴士发车');return}
  const r=$('board').getBoundingClientRect();
  const x=Math.floor((e.clientX-r.left)/r.width*Art.W),y=Math.floor((e.clientY-r.top)/r.height*Art.H);
  if(x<0||y<0||x>=Art.W||y>=Art.H)return;
  const c=s.grid[x+y*Art.W];
  if(c)execute('erase',c);else toast('点一下还在画面里的乘客');
});
$('game').addEventListener('click',e=>{
  const button=e.target.closest('button');
  if(!button&&e.target!==$('shade'))return;
  const data=button?.dataset||{};
  if(View.busy()&&s.status!=='play'&&!modal){return}
  if(modal){
    const cmd=data.do;
    if(!cmd){
      if(e.target===$('shade')&&s.status==='play')dismiss();
      return;
    }
    if(cmd==='close'){dismiss();if(s.status!=='play')settlePrevious();return}
    if(cmd==='next'){start(s.level+1);return}
    if(cmd==='replay'){dialog('restart','重玩这一关？','<p>车队和像素画都会回到初始位置。</p>'+action('重新开始','restart')+action('继续游戏','close',true));return}
    if(cmd==='restart'){start(s.level);return}
    if(cmd==='levels'){levels();return}
    if(cmd==='help'){help();return}
    if(cmd==='pause'){pause();return}
    if(cmd==='tactile'){tactileSettings();return}
    if(cmd==='pulse'){testPulse();return}
    if(cmd==='speed'){speed=speed===1?2:1;save();pause();return}
    if(cmd==='undo'){undo();return}
    if(['unlock','shuffle','rescue'].includes(cmd)){execute(cmd);return}
    const [type,value]=cmd.split('-');const n=Number(value);
    if(type==='level')choose(n);else if(type==='page')levels(n);else if(type==='go')start(n);
    return;
  }
  if(button?.id==='pause')pause();
  else if(button?.id==='sound')toggleSound();
  else if(button?.id==='levels')levels();
  else if(button?.id==='gateInfo'&&s.gate){
    const left=$('gate').dataset.left;
    toast('再接 '+left+' 名'+Art.palette[s.gate.color][1]+'色乘客，放行上层');
  }
  else if(button?.id==='tip')tip();
  else if(button?.id==='undo')undo();
  else if(data.lane!==undefined)dispatch(+data.lane);
  else if(data.action==='unlock')execute('unlock');
  else if(data.power)power(data.power);
  else if(data.slot!==undefined){
    const b=s.dock[+data.slot];
    if(mode==='back')execute('back',+data.slot);
    else if(b)toast(!b.left?'这辆已满，等搭档一起走':Art.palette[b.color][1]+'车还差 '+b.left+' 人'+(b.mate!=null?'，连车一起走':''));
  }
});
function settlePrevious(){restoring=true;settleUI();restoring=false}
window.addEventListener('keydown',e=>{
  if((e.target.tagName==='INPUT'&&e.target.type==='text')||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key==='Escape'){
    if(s.status!=='play'){if(modal==='levels')settlePrevious();return}
    if(modal)dismiss();else if(mode){mode='';draw()}else pause();
  }else if(!modal){
    if(s.status!=='play')return;
    if(e.key==='z')undo();
    else if(e.key==='h')tip();
    else if(/^[1-5]$/.test(e.key)){
      const el=$('lanes').querySelectorAll('.lane')[+e.key-1];if(el)dispatch(+el.dataset.lane);
    }
  }
});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&modal==='tactile')cancelProbe();
  const paused=document.hidden||!!modal;
  Feedback.pause(paused);View.freeze(paused,speed);
});
window.addEventListener('resize',()=>{if(!modal)View.finish();View.connections(s)});
let moodTimer;
function scheduleMood(){
  clearTimeout(moodTimer);
  moodTimer=setTimeout(()=>{
    if(!document.hidden&&!modal&&!mode&&!View.busy()&&s.status==='play')View.mood(s);
    scheduleMood();
  },6200+Math.random()*3600);
}
window.addEventListener('pagehide',()=>{cancelProbe();Feedback.stop();View.finish();save()});
let stored;
try{stored=JSON.parse(localStorage.getItem(storeKey))}catch{}
if(stored){
  muted=!!stored.muted;speed=stored.speed===2?2:1;wins=stored.wins||{};best=stored.best||0;streak=stored.streak||0;
}
const direct=Number(new URLSearchParams(location.search).get('level'));
if(direct>0 && Number.isSafeInteger(direct) && stored?.s?.level!==direct){
  start(direct);
}else if(stored?.s?.grid?.length===Game.SIZE && stored.s.uses.rescue!==undefined){
  s=stored.s;history=stored.history||[];
  for(const state of [s,...history]){
    if(state.hints===undefined)Object.assign(state,Game.difficulty(state.level));
    Game.restore(state);
  }
  draw();settlePrevious();
}else start(1);
// A shared touch-test link should work with an in-progress game or a result
// screen. Remove only the launch command so refresh returns to the same game.
function showTouchTest(){
  if(location.hash!=='#haptics')return;
  if(s.status!=='play'&&View.busy())View.finish();
  tactileSettings();
  try{window.history.replaceState({},'',location.pathname+location.search)}catch{}
}
if(!reduced.matches)scheduleMood();
showTouchTest();
window.addEventListener('hashchange',showTouchTest);
if(direct && window.history.replaceState)try{window.history.replaceState({},'',location.pathname)}catch{}
})();
