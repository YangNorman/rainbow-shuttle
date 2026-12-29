'use strict';
const Art=require('./art.js'),Game=require('./engine.js');
const {W,H,palette}=Art;
const {board,cell,dock,lanes,walk,clamp}=require('./traffic.js');
const atlas=require('./assets/atlas.js');
const ink='#253c68',touch='#385d90',cream='#fffdf1';
const colors={
  blue:['#7cdeff','#1888ff','#1b52ae'],mint:['#86f7ce','#19c9ab','#187b7a'],
  yellow:['#fff49b','#ffbe34','#b86b18'],white:['#ffffff','#e6f4ff','#6084ac'],
  red:['#ffa590','#ff576d','#ad4058'],purple:['#d3a9ff','#9860f2','#64419d']
};
const powers={
  erase:['消除','red','点一名像素乘客，清除同色乘客和车辆'],
  shuffle:['刷新','yellow','重排待发车辆，拆开待发连车并解冻'],
  back:['移出','mint','点站内巴士，未满的同组车会回到队尾'],
  boost:['升级','purple','点前排车或连车，越过障碍直接坐满']
};
const ranks=['初识车站','见习司机','街区穿梭','进阶路线','繁忙干线','换乘高手','调度专家','王牌站长'];
const rgb=(hex,n)=>'rgb('+[1,3,5].map(j=>Math.max(0,Math.min(255,parseInt(hex.slice(j,j+2),16)+n))).join(',')+')';
function path(c,x,y,w,h,r){
  r=Math.min(r,w/2,h/2);
  c.beginPath();c.moveTo(x+r,y);c.lineTo(x+w-r,y);c.quadraticCurveTo(x+w,y,x+w,y+r);
  c.lineTo(x+w,y+h-r);c.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  c.lineTo(x+r,y+h);c.quadraticCurveTo(x,y+h,x,y+h-r);
  c.lineTo(x,y+r);c.quadraticCurveTo(x,y,x+r,y);c.closePath();
}
function rounded(c,x,y,w,h,r,fill,line,width=1.5){
  path(c,x,y,w,h,r);
  if(fill){c.fillStyle=fill;c.fill()}
  if(line){c.lineWidth=width;c.strokeStyle=line;c.stroke()}
}
function gradient(c,y,h,top,bottom){
  const g=c.createLinearGradient(0,y,0,y+h);
  g.addColorStop(0,top);g.addColorStop(1,bottom);return g;
}
function tileStrip(fx){
  const img=fx.canvas();
  const codes=['-',...Object.keys(palette)];
  img.width=28*codes.length;img.height=28;
  const c=img.getContext('2d'),indices={};
  for(const [i,code] of codes.entries()){
    indices[code]=i*28;
    const col=(palette[code]||['#b0c5de'])[0];
    c.save();c.translate(i*28,0);
    c.fillStyle=rgb(col,code==='-'?-18:-57);c.fillRect(0,0,28,28);
    if(code!=='-'){
      rounded(c,.5,.6,27,26.5,5.7,rgb(col,-32));
      rounded(c,.7,0,26.6,24,5.6,col);
      rounded(c,3,1,22,3.2,1.6,'rgba(255,255,255,.35)');
      rounded(c,4,5,3,4,1.5,'rgba(255,255,255,.18)');
    }else rounded(c,1,1,26,26,5,col);
    c.restore();
  }
  return {img,indices};
}

function renderer(fx){
  const ctx=fx.ctx;
  const tiles=tileStrip(fx);
  const mosaic=fx.canvas(),thumbs=fx.canvas();
  mosaic.width=28*W;mosaic.height=28*H;
  thumbs.width=W*4*3;thumbs.height=H*4*4;
  const mg=mosaic.getContext('2d'),tg=thumbs.getContext('2d');
  const cached=Array(Game.SIZE).fill('?');
  let thumbPage=-1;
  const images={};
  let hits=[],app,clock=0,s,busy,tf,dim,gateLeft,waiting;
  function box(...args){rounded(ctx,...args)}
  function fade(n){ctx.globalAlpha*=clamp(n)}
  function circle(x,y,r,col,stroke,width=1.4){
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
    if(col){ctx.fillStyle=col;ctx.fill()}
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}
  }
  function line(x1,y1,x2,y2,col,w){
    ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.strokeStyle=col;ctx.lineWidth=w;ctx.stroke();
  }
  function image(id,x,y,w,h){
    const r=atlas[id];if(!r||!images.atlas)return;
    ctx.drawImage(images.atlas,r[0],r[1],r[2],r[3],x,y,w,h);
  }
  function label(value,x,y,size,fill=ink,max=370,align='center',edge='',edgeW=0,weight='bold'){
    const valueText=String(value);
    ctx.font=weight+' '+size+'px sans-serif';
    const width=ctx.measureText(valueText).width;
    if(width>max)ctx.font=weight+' '+Math.max(5,Math.floor(size*max/width*10)/10)+'px sans-serif';
    ctx.textAlign=align;ctx.textBaseline='middle';ctx.lineJoin='round';
    if(edge){ctx.strokeStyle=edge;ctx.lineWidth=edgeW;ctx.strokeText(valueText,x,y)}
    ctx.fillStyle=fill;ctx.fillText(valueText,x,y);
  }
  function hit(id,x,y,w,h){hits.push({id,x,y,w,h})}
  function raised(x,y,w,h,paletteName='white',r=15,depth=3){
    const [a,b,c]=colors[paletteName];
    box(x,y+depth,w,h,r,c);
    box(x,y,w,h,r,gradient(ctx,y,h,a,b),c,1.3);
    if(h>=22)box(x+2,y+2,w-4,h-5,r-2,null,'rgba(255,255,255,.55)',1);
  }
  function button(id,title,x,y,w,h,style='white',fs=16,enabled=true){
    ctx.save();if(!enabled)fade(.45);
    const pressed=app.press===id;
    raised(x,y+(pressed?2:0),w,h,style,Math.min(16,h*.44),pressed?1:3);
    const bright=['mint','blue','red','purple'].includes(style);
    label(title,x+w/2,y+h/2+(pressed?3:1),fs,bright?'white':style==='yellow'?'#774016':ink,w-12,'center',bright?colors[style][2]:'',bright?2:0);
    if(enabled)hit(id,x-1,y-1,w+2,h+4);
    ctx.restore();
  }
  function roundButton(id,icon,x,y){
    const pressed=app.press===id;
    ctx.save();ctx.translate(x,y+(pressed?2:0));
    circle(0,3,20,'#2a539b');circle(0,0,20,gradient(ctx,-20,40,'#8ce8ff','#0876fb'),'white',2);
    circle(0,-1,17,null,'rgba(255,255,255,.35)',1);
    image(icon,-11,-11,22,22);ctx.restore();hit(id,x-23,y-23,46,46);
  }
  function background(){
    const {w,h}=dim;
    if(images.sky){
      const bg=Math.max(w,h*.91);
      ctx.drawImage(images.sky,(w-bg)/2,0,bg,h);
    }else{
      ctx.fillStyle=gradient(ctx,0,h,'#6ccaff','#ddffef');ctx.fillRect(0,0,w,h);
    }
    if(w>dim.scale*550)image('balloon',w*.105,h*.2,dim.scale*88,dim.scale*117);
  }
  function scenery(){
    roundButton('pause','pauseIcon',30,28);
    roundButton('sound',app.muted?'muteIcon':'soundIcon',78,28);
    image('logo',101,1,187,52);
    box(8,75,374,671,24,'#4184be');
    box(8,70,374,672,24,cream,'#294c80',2.3);
    button('levels','第 '+s.level+' 关',22,78,106,27,'yellow',15);
    const total=Game.SIZE-s.remaining-tf.people.length;
    box(257,79,111,25,13,'#395686','#203f6b',1.4);
    if(total)box(258,80,109*total/Game.SIZE,23,12,'#1eb988');
    image('rider',251,76,30,30);
    label(total+' / '+Game.SIZE,319,92.5,13.5,'#fff',84,'center','#304b74',2);
    // Cache the grid in one offscreen surface. A tile stays in place until
    // its individual rider begins the walk, even in a long queue.
    const grid=s.grid.slice();
    for(const p of tf.people)if(p.start>tf.time)grid[p.cell]=p.c;
    for(let i=0;i<grid.length;i++){
      const c=grid[i]||'-';
      if(cached[i]===c)continue;
      mg.drawImage(tiles.img,tiles.indices[c],0,28,28,i%W*28,Math.floor(i/W)*28,28,28);
      cached[i]=c;
    }
    const {x,y,w,h}=board;
    box(x,y+3,w,h,10,'#7294b8');
    ctx.save();path(ctx,x,y,w,h,10);ctx.clip();ctx.drawImage(mosaic,x,y,w,h);ctx.restore();
    box(x,y,w,h,10,null,app.mode==='erase'?'#ff465f':'#28466d',app.mode==='erase'?3.5:1.7);
    hit('board',x,y,w,h);
    image('cat',144,55,102,62);
    if(gateLeft&&app.mode!=='erase')gate();
    if(app.mode==='erase')return;
    if(!busy&&!app.modal&&clock%8300>7300&&s.remaining>90){
      const age=(clock%8300-7300)/1000;
      let start=Math.floor(clock/8300)*157+381,k=start%Game.SIZE;
      for(let i=0;i<Game.SIZE;i++,k=(k+1)%Game.SIZE){
        if(!grid[k]||k%W<2||k%W>W-3||k/W<3||gateLeft&&Math.abs(k/W-s.gate.row)<2)continue;
        const px=x+(k%W+.5)*cell,py=y+(Math.floor(k/W)+.5)*cell;
        ctx.save();fade(Math.min(1,age*6,(1-age)*6));
        circle(px,py-6,12,'white',ink);circle(px-4,py-8,1.4,ink);circle(px+4,py-8,1.4,ink);
        line(px-3,py-3,px,py-1,ink,1.6);line(px,py-1,px+3,py-3,ink,1.6);ctx.restore();break;
      }
    }
  }
  function gate(){
    const y=board.y+s.gate.row*cell,col=palette[s.gate.color];
    ctx.save();path(ctx,board.x,board.y,board.w,board.h,10);ctx.clip();
    ctx.fillStyle='rgba(17,41,81,.33)';ctx.fillRect(board.x,board.y,board.w,y-board.y);
    for(let x=17;x<370;x+=28)image('chain',x,y-6,29,11.5);
    ctx.restore();
    box(140,y-16,110,32,16,'#263e67','#fff3ba',2.2);
    image('lockIcon',146,y-11,21,21);
    circle(176,y,6.5,col[0],'#fff',1.5);
    label(col[1]+' × '+gateLeft,213,y+.6,14,'#fff',56);hit('gate',135,y-21,120,42);
  }
  function guide(){
    if(app.mode)return powers[app.mode][2];
    if(Game.rush(s))return '末班冲刺 · 还剩 '+s.lanes.flat().length+' 辆';
    if(waiting===1)return '只剩一个车位，优先发能坐满的车';
    if(s.dock.some(b=>b&&b.left===0))return '打勾的车已满，等搭档一起离开';
    if(!s.moves){
      if(s.gate?.left)return '先接'+palette[s.gate.color][1]+'色乘客，打开上层的锁';
      if(s.level<3)return '点前排巴士，接走底部同色乘客';
      if(s.level===4)return '问号车升到前排才会揭晓颜色';
      if([6,7].includes(s.level))return '连车都到前排后，点一辆发两辆';
      if(s.level===8)return '每发一辆车，冰块数字减一';
      return ranks[s.tier]+' · '+s.name;
    }
    return '提示 '+s.hints+' · '+s.name+'　剩 '+s.lanes.flat().length+' 辆';
  }
  function rod(a,b){
    ctx.save();ctx.lineCap='round';
    for(const [color,width] of [['#643b29',10],['#ffbd23',6],['#fff1a1',2]])line(a.x,a.y,b.x,b.y,color,width);
    ctx.restore();
  }
  function bus(b,x,y,h,next=false,open=false,angle=0,alpha=1){
    const mystery=next&&b.hidden, ice=!mystery&&b.ice>s.moves;
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(h/100,h/100);fade(alpha);
    if(next)fade(.83);
    box(-29,-38,58,91,14,'rgba(17,36,74,.33)');
    image((open?'open':'bus')+(mystery?'?':b.color),-40,-50,80,100);
    if(!ice){
      label(mystery?'?':b.left||'✓',0,3,32,'#fff',52,'center','#192540',7.5);
    }else{
      box(-32,-46,64,94,13,'rgba(136,232,255,.80)','#e0fbff',3);
      for(const [a,d,f,g] of [[-26,-20,-12,-39],[17,34,27,22],[-25,37,-17,27],[12,-24,28,-37]]){
        line(a,d,f,g,'#e9ffff',3);
      }
      if(b.ice-s.moves<3){
        line(-31,22,-10,29,'#5189d2',3);line(-10,29,-4,46,'#5189d2',2.5);
        line(-10,29,-1,25,'#5189d2',2);
      }
      for(let k=0;k<3;k++){
        const u=9*Math.cos(k*Math.PI/3),v=9*Math.sin(k*Math.PI/3);
        line(-u,-23-v,u,-23+v,'white',3);
      }
      label(b.ice-s.moves,0,8,32,'#fff',49,'center','#2876b5',6);
    }
    ctx.restore();
  }
  function station(){
    const undoable=app.history.length>0&&s.undo>0&&s.status!=='won';
    ctx.save();if(busy)fade(.22);
    image('lamp',20,408,21,21);label(guide(),45,420,12.1,'#335681',253,'left');
    if(!undoable)fade(.48);
    image('backIcon',310,410,18,18);label('撤回 '+s.undo,347,420,11.5,touch,43);
    ctx.restore();
    hit('hint',20,402,278,34);hit('undo',299,402,72,34);
    box(21,436,348,73,12,'#81a8cf','#5f86af',1.5);
    const pos=[];
    for(let i=0;i<6;i++){
      const p=dock(i),b=s.dock[i],car=tf.cars.get(i),selected=b&&app.mode==='back';
      const warn=waiting===1&&!b&&!car&&i<s.dock.length;
      ctx.save();
      if(ctx.setLineDash)ctx.setLineDash([3,2]);
      box(p.x-26,p.y-30,52,60,8,i===s.dock.length?'#597fac':warn?'#ffd3b3':'#9bbad7',
        selected?'#20ffe3':warn?'#ff784c':'#effcff',selected?3:1);
      ctx.restore();
      if(i===s.dock.length){
        image('lockIcon',p.x-11,454,22,22);label('解锁',p.x,488,11,'white',38);
        hit('unlock',p.x-26,440,52,65);
      }else if(car)pos[i]=tf.pose(car);
      else if(b){
        pos[i]={x:p.x,y:p.y,size:1,open:!!b.left,angle:0,alpha:1,bus:b};
        hit('slot:'+i,p.x-27,440,54,65);
      }
    }
    road();
    for(const [i,p] of pos.entries()){
      if(p&&p.bus.mate!=null&&pos[i+1]?.bus.id===p.bus.mate)rod(p,pos[i+1]);
    }
    for(const p of pos)if(p)bus(p.bus,p.x,p.y,64*p.size,false,p.open,p.angle,p.alpha);
  }
  function road(){
    box(17,516,356,143,14,'#6885aa','#354f7c',2);
    const rows=lanes(s),all=new Map();
    ctx.save();path(ctx,18,517,354,141,13);ctx.clip();
    for(const x of [28,355]){
      ctx.fillStyle='#f6faff';ctx.fillRect(x,516,7,144);
      ctx.fillStyle='#ffdd73';for(let y=516;y<660;y+=28)ctx.fillRect(x,y,7,14);
    }
    for(const [i,a] of rows.entries()){
      if(!a)continue;
      if(a.x+a.w/2<349&&rows.slice(i+1).some(Boolean)){
        for(let y=521;y<660;y+=23)line(a.x+a.w/2,y,a.x+a.w/2,y+12,'#b6cce7',1.8);
      }
      const shift=tf.slides.find(p=>p.lane===i);
      a.dy=shift?63*(1-clamp((tf.time-shift.start)/230))**2:0;
      for(const [j,b] of s.lanes[i].entries()){
        if(j<2||b.mate!=null)all.set(b.id,{x:a.x,y:a.y+Math.min(j,2)*66+a.dy,lane:i,b,j});
      }
    }
    for(const [id,p] of all){
      const other=all.get(p.b.mate);
      if(other&&id<other.b.id&&(p.j<2||other.j<2))rod(p,other);
    }
    for(const [i,a] of rows.entries()){
      if(!a)continue;
      const hint=app.hintUntil>clock&&app.hints.includes(i), selected=app.mode==='boost';
      if(hint||selected){
        box(a.x-29,a.y-37,58,73,12,hint?'rgba(255,221,33,.37)':'rgba(181,149,255,.5)',
            hint?'#ffe342':'#ffd7ff',hint?3.4:2);
      }
      const lane=s.lanes[i];
      if(lane[1])bus(lane[1],a.x,a.y+66+a.dy,60,true);
      bus(lane[0],a.x,a.y+a.dy-(hint?Math.sin(clock/145)*3:0),app.press==='dispatch:'+i?64:70);
      // The rear silhouette never has a hit box.
      if(a.dy<20)hit('dispatch:'+i,a.x-a.w/2+1,519,a.w-2,71);
    }
    ctx.restore();
  }
  function tools(){
    for(const [i,k] of Object.keys(powers).entries()){
      const [name,style]=powers[k],x=70+i*83,left=s.uses[k];
      ctx.save();if(!left)fade(.47);
      if(app.mode===k)box(x-33,665,66,58,19,'#fff9a5','#ffb82f',3);
      const drop=app.press==='power:'+k?2:0;
      raised(x-27,670+drop,54,44,style,16,4-drop);
      image(k+'Icon',x-19,672+drop,38,38);
      circle(x+24,675+drop,10,'#ff495c','white',1.8);
      label(left||'✓',x+24,676+drop,12,'white',16);
      label(name,x,729,13,ink,52);ctx.restore();
      if(left)hit('power:'+k,x-37,663,74,77);
    }
  }
  function rider(x,y,w,c,t,dx,dy){
    ctx.save();ctx.translate(x,y);
    const a=palette[c][0],dark=rgb(a,-62),step=Math.sin(t/46);
    ctx.scale(w/16,w/16);
    ctx.fillStyle='rgba(33,50,88,.27)';ctx.beginPath();ctx.arc(0,8.8,4.4,0,Math.PI*2);ctx.fill();
    ctx.rotate(.075*step+Math.sign(dx)*.055);
    ctx.translate(0,-1.5*Math.abs(step));
    rounded(ctx,-5,3,4,6+step*2,1.5,dark);rounded(ctx,1,3,4,6-step*2,1.5,dark);
    rounded(ctx,-5,-1,10,8,2.5,dark);rounded(ctx,-4,1,8,4,2,a);
    rounded(ctx,-8,2+step*2,3.6,4,1.8,a);rounded(ctx,4.4,2-step*2,3.6,4,1.8,a);
    rounded(ctx,-8,-10,16,13,3.6,dark);rounded(ctx,-7.35,-10,14.7,11.5,3.4,a);
    rounded(ctx,-5.5,-9,10,1.75,1,'rgba(255,255,255,.35)');
    if(dy>-.6){
      ctx.fillStyle=c==='N'?'#fff':'#27365c';
      ctx.fillRect(-4+2.4*dx,-5,2.1,3.1);ctx.fillRect(2+2.4*dx,-5,2.1,3.1);
    }
    ctx.restore();
  }

  function effects(){
    for(const p of tf.people){
      if(p.start>tf.time)continue;
      const q=walk(p,tf.time);
      if(q.w>.1)rider(q.x,q.y,q.w,p.c,tf.time-p.start,q.dx,q.dy);
    }
    for(const {p,t,c,angle} of tf.bursts){
      const k=(tf.time-t)/470;if(k<0)continue;
      ctx.save();fade(1-k);ctx.fillStyle=palette[c][0];
      ctx.translate(p[0]+Math.cos(angle)*k*43,p[1]-Math.sin(angle)*k*39-86*k*(1-k));
      ctx.rotate(angle+k*4);ctx.fillRect(-4,-4,4.3,8);ctx.restore();
    }
    for(const {p,t} of tf.tickets){
      const k=(tf.time-t)/520;if(k<0)continue;
      ctx.save();fade(3*(1-k));ctx.translate(p[0],p[1]-k*15);
      const r=11+Math.sin(k*Math.PI)*4.5;
      circle(0,0,r,'#24bd89','#fff4b6',2.4);
      ctx.lineCap='round';line(-r*.48,0,-r*.1,r*.34,'white',r*.32);
      line(-r*.1,r*.34,r*.53,-r*.38,'white',r*.32);
      ctx.restore();
    }
  }
  function preview(first){
    if(first===thumbPage)return;
    thumbPage=first;
    tg.clearRect(0,0,thumbs.width,thumbs.height);
    for(let n=0;n<12;n++){
      const level=first+n;if(!Number.isSafeInteger(level))continue;
      const a=Art.scene(level);
      const xx=(n%3)*W*4,yy=Math.floor(n/3)*H*4;
      a.grid.forEach((c,j)=>{
        tg.fillStyle=palette[c][0];tg.fillRect(xx+(j%W)*4,yy+Math.floor(j/W)*4,4,4);
      });
    }
  }
  function thumb(n,x,y,w){
    const h=w*H/W;
    ctx.save();path(ctx,x,y,w,h,6);ctx.clip();
    ctx.drawImage(thumbs,n%3*W*4,Math.floor(n/3)*H*4,W*4,H*4,x,y,w,h);ctx.restore();
    box(x,y,w,h,6,null,'#587da8',1);
  }
  function popup(title,h,close='close'){
    const y=(752-h)/2;
    box(22,y+6,346,h,28,'#345580');
    box(22,y,346,h,28,cream,ink,2.4);
    label(title,195,y+36,24,ink,close?246:304);
    if(close){
      circle(337,y+32,15,'#dcebf8','#93b5d5');
      line(331,y+26,343,y+38,touch,2.7);line(343,y+26,331,y+38,touch,2.7);
      hit(close,314,y+9,46,46);
    }
    return y;
  }
  function modal(){
    ctx.save();ctx.fillStyle='rgba(16,33,67,.58)';
    ctx.fillRect(-dim.left/dim.scale,-dim.y/dim.scale,dim.w/dim.scale,dim.h/dim.scale);
    ctx.restore();
    hits=[];
    let y;
    const full=(id,title,off,style='white',h=43)=>button(id,title,45,y+off,300,h,style);
    const pair=(a,b,off)=>{button(a[0],a[1],45,y+off,145,43,a[2]);button(b[0],b[1],200,y+off,145,43,b[2])};
    const text=(words,off,size=15,col=touch)=>label(words,195,y+off,size,col,297);
    switch(app.modal){
      case 'pause':
        y=popup('到站休息',477);
        text('第 '+s.level+' 关 · '+s.name+' · '+ranks[s.tier],79,16);
        text('已送达 '+(Game.SIZE-s.remaining-tf.people.length)+' 人　连胜 '+app.streak+' 关',106,14);
        full('close','继续游戏',133,'mint',48);
        pair(['replay','重玩本关'],['levels','选择关卡'],197);
        pair(['help','玩法说明'],['speed','速度 ×'+app.speed],254);
        pair(['sound',app.muted?'声音  关':'声音  开'],['vibe','触感  '+(app.vibe?'开':'关')],311);
        full('probe','试一试上车触感',369,'yellow');
        text('单机游戏  ·  进度保存在本机',444,12,'#6d87a3');
        break;
      case 'probe':{
        y=popup('上车触感',373,'pause');
        text('轻点下面的按钮后松手',80,16);
        text('乘客落座轻震，巴士满座时加重',106,14);
        const k=app.sampleAt==null?-1:clock-app.sampleAt;
        for(let i=0;i<2;i++){
          const on=k>=(i?1500:700);
          box(50+151*i,y+137,139,80,17,on?'#d1f8da':'#e4eef8',on?'#3cb48f':'#93b5d5');
          image(i?'openG':'openA',100+151*i,y+142,38,48);
          label(i?'满座 · 重震':'上车 · 轻震',119+151*i,y+200,14,on?'#10785b':ink,125);
        }
        const state=fx.hapticState;
        text(!fx.supported?'此环境没有短震接口':!app.vibe?'触感已关闭':state==='failed'?'当前设备未接受震动请求':
          k<0?'请在手机上感受两次反馈':k<1600?'试震进行中…':'亮起表示已请求，手感以手机为准',243,13);
        button(app.vibe?'sample':'vibe',app.vibe?'开始试震':'开启触感',45,y+264,300,43,'mint',16,fx.supported);
        button('pause','返回设置',45,y+318,300,33,'white',14);
        break;
      }
      case 'help':{
        y=popup('乘车指南',522,'pause');
        const sections=app.helpPage===1?[
          ['颜色锁','接够锁牌上指定颜色的人数，','上方的乘客就能下来。点锁可看目标。'],
          ['消除和移出','消除可清掉一种颜色和对应车辆。','移出可将站内未满车辆送回队尾。'],
          ['刷新和升级','刷新重排车队，拆开待发连车并解冻。','升级让前排巴士直接接满同色乘客。'],
          ['拿到三颗星','不使用救援、四件道具或额外车位。','灯泡提示和撤回不会影响星级。']
        ]:[
          ['只点前排巴士','后排只供预览。车顶数字是剩余空座。','问号车升到前排才揭晓颜色。'],
          ['同色乘客上车','乘客沿空格走到底边。清出通道后，','站里的巴士会继续接客，满座就走。'],
          ['金杆连车','两辆都到前排时，点任意一辆一起发。','留两个相邻车位，全部坐满才会走。'],
          ['冰块和车位','每派一辆车，冰块数字减一。','车位不够时可以免费解锁第六个车位。']
        ];
        sections.forEach(([heading,a,b],i)=>{
          const t=y+84+i*92;
          label(heading,49,t,16,'#1f7895',288,'left');
          label(a,49,t+26,14,ink,293,'left','','','normal');
          label(b,49,t+48,14,ink,293,'left','','','normal');
        });
        pair([app.helpPage?'help':'pause',app.helpPage?'上一页':'返回'],[app.helpPage?'close':'more',app.helpPage?'继续游戏':'下一页','mint'],451);
        break;
      }
      case 'levels':{
        y=popup('选择关卡',647,'close');
        const first=app.page*12+1;
        preview(first);
        for(let j=0;j<12;j++){
          const n=first+j,x=44+j%3*103,t=y+69+Math.floor(j/3)*111;
          if(!Number.isSafeInteger(n))continue;
          const won=app.wins[n],current=n===s.level;
          box(x,t,95,103,14,current?'#ffeda0':won?'#dcf8e2':'#e3f1fc',current?'#e89f16':won?'#4abb8e':'#9dbad9',current?2.5:1.3);
          thumb(j,x+9,t+7,77);
          label(n,x+47.5,t+85,15,ink,82);
          if(won)for(let k=0;k<won;k++)image('starIcon',x+39+16*(k-(won-1)/2),t+59,17,17);
          hit('level:'+n,x,t,95,103);
        }
        button('prevPage','上一页',45,y+524,91,38,'white',14,app.page>0);
        label('第 '+(app.page+1)+' 页',195,y+544,14,ink,108);
        button('nextPage','下一页',254,y+524,91,38,'white',14,Number.isSafeInteger(first+12));
        pair(['jump','输入关号','yellow'],['level:114','彩虹第 114 关','mint'],581);
        break;
      }
      case 'jump':{
        y=popup('输入关号',469,'levelsBack');
        box(47,y+72,296,55,15,'#e3f1fc','#9dbad9');
        label(app.digits||'想去哪一关？',195,y+101,app.digits?25:16,app.digits?ink:'#788ea6',270);
        for(let i=0;i<12;i++){
          const code=i===9?'clear':i===11?'del':'digit:'+((i+1)%11);
          button(code,i===9?'清空':i===11?'退格':String((i+1)%11),47+i%3*102,y+143+Math.floor(i/3)*61,91,49,'white',i===9||i===11?16:21);
        }
        button('go','前往',47,y+393,296,49,'mint',18,Number(app.digits)>0);
        break;
      }
      case 'confirm':
        y=popup(app.target===s.level?'重玩本关？':'前往第 '+app.target+' 关？',253);
        text('本次进度会结束，已获得的星星保留。',85,15);
        full('start','确认出发',125,'mint');
        full('close','继续本关',182);
        break;
      case 'shuffle':
        y=popup('刷新车队',262);
        text('将重排待发车辆，拆开待发连车并解冻。',82);
        text('本关可以使用一次。',110);
        full('shuffleNow','确认刷新',139,'yellow');
        full('close','取消',195);break;
      case 'won':{
        y=popup('全部送达！',526,'');
        for(let j=0;j<3;j++){
          ctx.save();if(app.stars<=j)fade(.23);
          image('starIcon',165+(j-1)*64,y+63+(j===1?-7:0),60,60);ctx.restore();
        }
        text('第 '+s.level+' 关 · '+s.name,152,18);
        preview(s.level);thumb(0,106,y+175,178);
        text(s.moves+' 辆巴士，送达 '+Game.SIZE+' 名乘客',345);
        text('当前连胜 '+app.streak+'　最高连胜 '+app.best,371,14);
        full('next','下一关',396,'mint',48);
        pair(['restart','再玩一次'],['levels','选择关卡'],459);break;
      }
      case 'blocked':{
        const why=Game.obstacle(s);
        const canExpand=s.dock.length===5&&!Game.obstacle({...s,dock:[...s.dock,null]});
        const canShuffle=s.dock.some(b=>!b)&&s.uses.shuffle&&s.lanes.flat().length>=2;
        const actions=[];
        if(canExpand)actions.push(['unlock','免费解锁第六车位','mint']);
        if(canShuffle)actions.push(['shuffleNow','刷新车队并解冻','yellow']);
        if(s.uses.rescue)actions.push(['rescue',why==='full'?'免费救援 · 移出未满车辆':'免费救援 · 解冻并拆开连车','blue']);
        const title={full:'车位满了',pairSpace:'连车需要相邻空位',ice:'前排全部冻结',behind:'搭档还没到前排'}[why];
        y=popup(title||'暂时堵车了',278+actions.length*56,'');
        text('还有 '+s.remaining+' 名乘客正在等车',83,17);
        text('已经上车的乘客会留在原车里',109,14);
        actions.forEach(([id,desc,style],j)=>full(id,desc,139+56*j,style));
        const t=139+actions.length*56;
        if(s.undo&&app.history.length)pair(['undo','撤回一步'],['restart','重新开始'],t);
        else full('restart','重新开始',t);
        full('levels','选择关卡',t+56);break;
      }
    }
  }
  function render(state,now){
    app=state;clock=now;tf=app.tf;busy=tf.busy;dim=app.dim;s=app.s;hits=[];
    gateLeft=(s.gate?.left||0)+tf.pendingKeys;
    waiting=s.dock.filter((b,i)=>!b&&!tf.cars.has(i)).length;
    ctx.save();background();ctx.translate(dim.left,dim.y);ctx.scale(dim.scale,dim.scale);
    ctx.lineJoin='round';ctx.lineCap='round';
    if(!images.atlas){
      const fail=images.atlas===null;
      label(fail?'素材载入失败':'彩虹巴士',195,342,27,'white',300,'center','#2676aa',4);
      if(fail)button('retry','重新载入',102,393,186,49,'white');
      else label('巴士进站中…',195,392,16,touch);
    }else{
      scenery();station();tools();effects();
      if(app.modal)modal();
      if(app.toastUntil>now&&app.message){
        const y=app.modal?678:337;
        ctx.save();fade((app.toastUntil-now)/210);
        box(32,y,326,42,19,'rgba(25,48,83,.94)');
        label(app.message,195,y+22,15,'#fff',302);
        ctx.restore();
      }
    }
    ctx.restore();
    return hits;
  }
  function load(refresh){
    for(const id of ['sky','atlas']){
      images[id]=undefined;
      fx.load(id,img=>{images[id]=img;refresh()});
    }
  }
  return {render,load};
}
module.exports={renderer,powers};
