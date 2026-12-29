/* Canvas mosaic, vector buses and the boarding sequence. */
(function(root){
'use strict';
const {W,H,palette}=Art;
const q=id=>document.getElementById(id);
const board=q('board'), fx=q('fx'), ctx=fx.getContext('2d');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const tiles=new Map(), px=28;
const rgb=(hex,n)=>'rgb('+[1,3,5].map(j=>Math.max(0,Math.min(255,parseInt(hex.slice(j,j+2),16)+n))).join(',')+')';
function rounded(g,x,y,w,h,r,color){
  g.fillStyle=color;g.beginPath();
  if(g.roundRect)g.roundRect(x,y,w,h,r);
  else g.rect(x,y,w,h);
  g.fill();
}
function tile(c){
  if(tiles.has(c))return tiles.get(c);
  const t=document.createElement('canvas');t.width=t.height=px;
  const g=t.getContext('2d'), col=palette[c][0];
  g.fillStyle=rgb(col,-57);g.fillRect(0,0,px,px);
  rounded(g,.5,.6,27,26.5,5.7,rgb(col,-32));
  rounded(g,.7,0,26.6,24,5.6,col);
  rounded(g,3,1,22,3.2,1.6,'#ffffff53');
  rounded(g,4,5,3,4,1.5,'#ffffff28');
  tiles.set(c,t);return t;
}
function mosaic(canvas,grid){
  if(canvas.width!==W*px){canvas.width=W*px;canvas.height=H*px}
  const g=canvas.getContext('2d');
  g.fillStyle='#9bb5d0';g.fillRect(0,0,canvas.width,canvas.height);
  grid.forEach((c,i)=>{
    const x=i%W*px,y=Math.floor(i/W)*px;
    if(c)g.drawImage(tile(c),x,y);
    else rounded(g,x+1,y+1,26,26,5,'#a8c2da');
  });
}
function bus(b,kind,clock){
  const secret=kind==='next'&&b.hidden, iced=!secret&&b.ice>clock;
  const c=secret?'#917da3':palette[b.color][0];
  const rim=rgb(c,-76), trim=rgb(c,-50), shine=rgb(c,62);
  const boarding=kind==='parked'&&b.left>0;
  const cracked=iced&&b.ice-clock<=2?' cracked':'';
  return '<div class="bus '+kind+(iced?' frozen':'')+(secret?' mystery':'')+(boarding?' open':'')+cracked+
    '" data-coach="'+b.id+'" data-ice="❄ '+(b.ice-clock)+'" aria-hidden="true">'+
    '<svg viewBox="0 0 72 96" stroke-linejoin="round">'+
    '<g class="doors" stroke="#1e3552" stroke-width="2.2" fill="'+c+'"><path d="M13 24 2 11 -2 15 8 32Z M59 24 70 11 74 15 64 32Z"/><path stroke="#bde3ff" d="M9 23 2 16M63 23 70 16"/></g>'+
    '<g fill="#203053"><rect x="5" y="20" width="62" height="17" rx="4"/><rect x="5" y="63" width="62" height="18" rx="4"/></g>'+
    '<rect x="8" y="4" width="56" height="90" rx="13" fill="'+trim+'" stroke="#202f50" stroke-width="2.7"/>'+
    '<rect x="9.5" y="4" width="53" height="84" rx="12" fill="'+c+'"/>'+
    '<path d="M15 15Q16 8 23 8H49Q56 8 57 15" fill="none" stroke="'+shine+'" stroke-width="4"/>'+
    '<path d="M15 20Q36 12 57 20L54 33Q36 29 18 33Z" fill="#23416a" stroke="'+rim+'" stroke-width="2"/>'+
    '<path d="M19 21Q36 15 51 20L45 25Q30 23 20 27Z" fill="#82dffc"/>'+
    '<path d="M21 33Q36 28 51 33L53 68Q35 74 19 68Z" fill="'+c+'" stroke="'+trim+'" stroke-width="2.3"/>'+
    '<path fill="#294164" d="M14 35h3v30h-3ZM55 35h3v30h-3ZM17 72Q36 78 55 72L53 80Q36 85 19 80Z"/>'+
    '<path d="M12 27h-6v8h5M60 27h6v8h-5" fill="'+c+'" stroke="#243456" stroke-width="2.5"/>'+
    '<path d="M16 12h9M47 12h9" stroke="#fffad9" stroke-width="4.3" stroke-linecap="round"/>'+
    '<path d="M16 85h8m24 0h8" stroke="#ff5958" stroke-width="4" stroke-linecap="round"/>'+
    '<rect x="30" y="85" width="12" height="4" rx="1.5" fill="#fff9bd"/>'+
    '</svg><b>'+(secret?'?':b.left||'✓')+'</b>'+
    (iced?'<i class="crystal"></i>':'')+'</div>';
}

function spot(el,ref){
  const r=el.getBoundingClientRect();
  return {x:r.left-ref.left+r.width/2,y:r.top-ref.top+r.height/2,w:r.width,h:r.height};
}
function rider(x,y,w,c,t,dx,dy){
  ctx.save();ctx.translate(x,y);
  const a=palette[c][0],dark=rgb(a,-62),step=Math.sin(t/46);
  ctx.scale(w/16,w/16);
  ctx.fillStyle='#21325844';ctx.beginPath();ctx.ellipse(0,8.8,6.8,2.6,0,0,Math.PI*2);ctx.fill();
  ctx.rotate(.075*step+Math.sign(dx)*.055);
  ctx.translate(0,-1.5*Math.abs(step));
  rounded(ctx,-5,3,4,6+step*2,1.5,dark);rounded(ctx,1,3,4,6-step*2,1.5,dark);
  rounded(ctx,-5,-1,10,8,2.5,dark);rounded(ctx,-4,1,8,4,2,a);
  rounded(ctx,-8,2+step*2,3.6,4,1.8,a);rounded(ctx,4.4,2-step*2,3.6,4,1.8,a);
  rounded(ctx,-8,-10,16,13,3.6,dark);rounded(ctx,-7.35,-10,14.7,11.5,3.4,a);
  rounded(ctx,-5.5,-9,10,1.75,1,'#ffffff59');
  if(dy>-.6){
    ctx.fillStyle=c==='N'?'#fff':'#27365c';
    ctx.fillRect(-4+2.4*dx,-5,2.1,3.1);ctx.fillRect(2+2.4*dx,-5,2.1,3.1);
  }
  ctx.restore();
}

// Route little walkers through the newly open cells back to the station.
function paths(open,cells,minIndex=0){
  const prev=new Int16Array(W*H).fill(-2), queue=[];
  for(const i of cells)open[i]=null;
  for(let i=W*(H-1);i<W*H;i++)if(!open[i]){prev[i]=-1;queue.push(i)}
  for(let j=0;j<queue.length;j++){
    const a=queue[j];
    for(const k of [a-W,a-1,a+1,a+W]){
      if(k<minIndex||k>=W*H||prev[k]!==-2||open[k]||Math.abs(k%W-a%W)>1)continue;
      prev[k]=a;queue.push(k);
    }
  }
  return cells.map(i=>{
    const p=[i];while(prev[i]>=0){i=prev[i];p.push(i)}
    return p;
  });
}
let running=null;
function busy(i){return !!running && (i===undefined || running.cars.has(i))}
function freeze(flag,speed){
  if(running){if(speed)running.speed=speed;running.paused=flag;running.last=performance.now()}
}
// Join the actual vehicle centers. When the other bus is deeper than the
// preview, the bar disappears under the edge of the road instead of revealing it.
function rod(parent,moving=false){
  const el=document.createElement('i');el.className='tow '+(moving?'travel':'fixed');
  el.setAttribute('aria-hidden','true');parent.appendChild(el);return el;
}
function position(el,a,b){
  const w=b.x-a.x,h=b.y-a.y;
  el.style.width=Math.hypot(w,h)+'px';
  el.style.transform='translate('+a.x+'px,'+a.y+'px) rotate('+Math.atan2(h,w)+'rad)';
}
function connections(s){
  if(!s)return;
  const road=q('lanes'),dock=q('dock');
  for(const old of document.querySelectorAll('.tow.fixed'))old.remove();
  const ends=new Map(),tracks=road.querySelectorAll('.track');
  let idx=0;
  for(const lane of s.lanes){
    if(!lane.length)continue;
    const t=tracks[idx++];if(!t)continue;
    for(let row=0;row<lane.length;row++){
      const b=lane[row];if(b.mate==null)continue;
      const a=t.children[row];
      ends.set(b.id,{mate:b.mate,x:t.offsetLeft+t.offsetWidth/2,row,
        y:a?t.offsetTop+a.offsetTop+a.offsetHeight*(row ? .43 : .5):road.clientHeight+t.clientWidth*.39});
    }
  }
  for(const [id,a] of ends){
    const b=ends.get(a.mate);
    if(b&&id<a.mate&&Math.min(a.row,b.row)<2)position(rod(road),a,b);
  }
  const center=el=>({x:el.offsetLeft+el.offsetWidth/2,y:el.offsetTop+el.offsetHeight/2});
  s.dock.forEach((b,i)=>{
    if(b?.mate==null||s.dock[i+1]?.id!==b.mate||(busy(i)&&busy(i+1)))return;
    position(rod(dock),center(dock.children[i]),center(dock.children[i+1]));
  });
}
function temporary(parent,cls,html=''){
  const el=document.createElement('span');
  el.className=cls;el.innerHTML=html;el.setAttribute('aria-hidden','true');
  parent.appendChild(el);
  el.addEventListener('animationend',e=>{if(e.target===el)el.remove()});
  setTimeout(()=>el.remove(),2400);
  return el;
}
function thaw(before,s){
  if(motion.matches)return;
  for(const node of q('lanes').querySelectorAll('.bus:not(.frozen,.mystery)')){
    const id=Number(node.dataset.coach);
    const b=before.lanes.flat().find(x=>x.id===id);
    if(!b||b.ice<=before.moves||b.ice>s.moves)continue;
    const r=spot(node,fx.getBoundingClientRect());
    const shards=temporary(fx.parentElement,'thaw',Array.from({length:9},(_,i)=>
      '<i style="--turn:'+(40*i)+'deg;--jump:'+(6+i%3*1.3)+'cqw"></i>').join(''));
    shards.style.left=r.x+'px';shards.style.top=r.y+'px';
  }
}
function clearMoods(){
  for(const el of document.querySelectorAll('.mood,.thaw'))el.remove();
}
function mood(s){
  if(motion.matches||s.remaining<35)return;
  const candidates=[];
  s.grid.forEach((c,i)=>{
    const x=i%W,y=Math.floor(i/W);
    if(c&&x>0&&x<W-1&&y>1&&y<H-1&&(!s.gate?.left||Math.abs(y-s.gate.row)>2))candidates.push(i);
  });
  if(!candidates.length)return;
  const i=candidates[Math.floor(Math.random()*candidates.length)],c=s.grid[i],x=i%W,y=Math.floor(i/W);
  // An impatient commuter briefly peeks out of a tile.
  const eyes=Math.random()>.5?'M7 10q2-4 4 0M17 10q2-4 4 0':'M9 8v3m10-3v3';
  const mouth=Math.random()>.5?'M10 15q4 6 8 0':'M12 17q2-4 4 0';
  const el=temporary(board.parentElement,'mood',
    '<svg viewBox="0 0 28 29"><path fill="white" stroke="#2c4573" stroke-width="1.2" d="M12 25 14 28 17 25Q27 25 27 13 27 1 14 1 1 1 1 13 1 25 12 25Z"/>'+
    '<path d="M5 13h3m12 0h3" stroke="#ff9c95" stroke-width="2.7" stroke-linecap="round"/>'+
    '<path d="'+eyes+mouth+'" stroke="#283d62" stroke-width="2.2" stroke-linecap="round" fill="none"/>'+
    '<circle cx="14" cy="22" r="2" fill="'+palette[c][0]+'"/></svg>');
  el.style.left=((x+.5)/W*100)+'%';el.style.top=((y+.5)/H*100)+'%';
}
function updateGate(s){
  const el=q('gate'),gate=s.gate;
  if(!gate){el.hidden=true;el.classList.remove('opened');return}
  let left=gate.left;
  if(running)for(const p of running.people)if(p.key && p.arrival>running.time)left++;
  if(!left){
    el.inert=true;
    if(el.dataset.level===String(s.level)&&!el.hidden)el.classList.add('opened');
    else el.hidden=true;
    return;
  }
  if(!el.hidden && el.dataset.level===String(s.level) && el.dataset.left===String(left) &&
    !el.classList.contains('opened'))return;
  el.hidden=false;el.inert=false;el.dataset.level=String(s.level);el.dataset.left=String(left);
  el.classList.remove('opened');
  el.style.setProperty('--barrier',gate.row/H*100+'%');
  const [color,label]=palette[gate.color];
  el.style.setProperty('--cargo',color);
  q('needed').textContent=label+' × '+left;
  q('gateInfo').setAttribute('aria-label','颜色锁，接走 '+left+' 名'+label+'色乘客开启');
}
function progress(s){
  updateGate(s);
  const pending=running?running.people.filter(r=>r.arrival>running.time).length:0;
  const value=Game.SIZE-s.remaining-pending, text=value+' / '+Game.SIZE;
  if(q('count').textContent!==text||board.dataset.level!==String(s.level)){
    board.dataset.level=String(s.level);
    q('count').textContent=text;
    q('fill').style.width=value/Game.SIZE*100+'%';
    board.setAttribute('aria-label',s.name+'，剩余 '+(Game.SIZE-value)+' 名乘客');
  }
}
function finish(notify=true){
  if(!running)return;
  const job=running;running=null;cancelAnimationFrame(job.frame);
  ctx.clearRect(0,0,fx.width,fx.height);
  for(const car of job.cars.values())car.el.remove();
  for(const bar of job.links.values())bar.remove();
  if(notify){progress(job.s);job.done()}
}
function trail(way,coords,target,row,cell,index){
  const p=way.map(coords),a=p[p.length-1],x=target.x,y=target.y-2.35*cell;
  if(x>board.getBoundingClientRect().width*1.16){
    p.push([a[0],row],[board.getBoundingClientRect().width+cell,row],[x,y]);
  }else{
    // A short curved approach into the open front doors.
    const variation=Math.sin(way[0]*4.103)*cell*.24;
    const offset=[.76,-.76,.18,-.5,.64,-.2][index]*cell;
    p.push([a[0],row]);
    for(let j=1;j<=9;j++){
      const k=j/9;
      p.push([a[0]+(x-a[0])*k*k*(3-2*k)+variation*Math.sin(k*Math.PI),row+(y-row)*k+offset*Math.sin(k*Math.PI)]);
    }
  }
  const lengths=[0];
  for(let i=1;i<p.length;i++)
    lengths.push(lengths[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));
  return {p,lengths,length:lengths[lengths.length-1]};
}
function animate(before,after,events,from,speed,tone,done,refresh){
  if(motion.matches || !events.length){
    finish(false);progress(after);
    if(events.some(e=>e.type==='load'))Feedback.arrived(events.some(e=>e.type==='out'));
    done();return;
  }
  const ref=fx.getBoundingClientRect(), dpr=Math.min(2,window.devicePixelRatio||1);
  const br=board.getBoundingClientRect(),cell=br.width/W;
  const left=br.left-ref.left,top=br.top-ref.top;
  const coords=i=>[left+(i%W+.5)*cell,top+(Math.floor(i/W)+.5)*cell];
  if(!running){
    fx.width=Math.floor(ref.width*dpr);fx.height=Math.floor(ref.height*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    running={done,s:after,cars:new Map(),links:new Map(),people:[],bursts:[],tickets:[],time:0,last:performance.now(),
      frame:0,refresh,tone,cell,scale:ref.width/100,paused:false,speed,freeAt:new Float64Array(W*H)};
    running.frame=requestAnimationFrame(frame);
  }
  const job=running, now=job.time, open=before.grid.slice();
  job.speed=speed;job.sprint=Game.rush(after)||Game.rush(before);
  let credits=before.gate?.left||0;
  let minIndex=credits?before.gate.row*W:0;
  const exits=[];
  for(const event of events){
    const {index,bus:b}=event;
    if(event.type==='opened'){
      minIndex=0;
      // Several doors can board the unlock color on the same wave. Count the
      // first N actual arrivals, not the order in which cars were dispatched.
      const matching=job.people.filter(p=>p.c===before.gate.color).sort((a,b)=>a.arrival-b.arrival);
      const needed=matching.filter(p=>p.key).length;
      matching.forEach((p,i)=>{p.key=i<needed});
      job.gateTime=matching[needed-1]?.arrival??now;
      continue;
    }
    if(event.type==='erase'){
      if(event.color===before.gate?.color)credits=0;
      for(const i of event.cells)job.bursts.push({p:coords(i),t:now+Math.random()*280,c:event.color});
      event.cells.forEach(i=>open[i]=null);continue;
    }
    let car=job.cars.get(index);
    if(!car){
      const target=spot(q('dock').children[index],ref);
      const el=document.createElement('div'),initial=before.dock[index]||b;
      el.className='ghost';el.innerHTML=bus(initial,'riding',Infinity);
      el.style.left=target.x+'px';el.style.top=target.y+'px';
      fx.parentElement.appendChild(el);
      car={el,target,index,id:b.id,mate:b.mate,body:el.firstElementChild,
        initial:initial.left,changes:[],label:el.querySelector('b'),exit:Infinity,
        start:now,ready:now,until:now};
      job.cars.set(index,car);
    }
    if(event.type==='in'){
      car.from=from[event.lane];car.ready=now+530;car.until=car.ready+60;
    }
    if(event.type==='load'){
      // All simultaneous riders vacate the corridor for both buses.
      if(event.batch)for(const i of event.batch)open[i]=null;
      const ways=paths(open,event.cells,minIndex);
      // For players who felt the short sample only, passengers can start
      // walking while their vehicle approaches. Never board before it parks.
      const early=Feedback.early && car.from && car.start===now;
      let next=early?now+35:Math.max(car.ready,now+90);
      if(job.gateTime!=null && event.cells.some(i=>i<after.gate.row*W))
        next=Math.max(next,job.gateTime+260);
      for(const [j,way] of ways.entries()){
        const route=trail(way,coords,car.target,top+br.height+cell,cell,index);
        // A follower waits for the rider directly in front to clear the route.
        const start=Math.max(next,...way.map(i=>job.freeAt[i]));
        job.freeAt[way[0]]=start+52;next=start+43;
        const travel=early&&j<3
          ?Math.max(655,Math.min(3050,route.length/cell*30+145))
          :Math.max(780,Math.min(3050,route.length/cell*48+160));
        const arrival=Math.max(start+travel,car.until+40);
        const key=credits>0 && b.color===before.gate.color;
        if(key)credits--;
        const full=b.left===0&&j===ways.length-1;
        if(full)car.lastSeat=arrival;
        job.people.push({...route,start,arrival,c:b.color,index,step:0,key,full});
        car.changes.push(arrival);car.until=arrival;
      }
    }
    if(event.type==='out')exits.push(car);
  }
  for(const car of exits){
    const peer=car.mate==null?null:exits.find(other=>other.id===car.mate);
    car.exit=Math.max(car.until,peer?.until||0)+150;
    car.exitX=Math.max(car.target.x,peer?.target.x||0);
    const marker=[car.target.x,car.target.y-3.35*cell];
    job.tickets.push({p:marker,t:car.exit});
    for(let j=0;j<22;j++)job.bursts.push({p:marker,t:car.exit-130,c:'YPRAGW'[j%6]});
  }
  job.refresh();progress(after);
  // Put reserved cells back visually until their individual departure times.
  paint(job);
}
// An optional press can wait at the first occupied door. The animation
// clock stops just short of that arrival, without blocking the UI thread.
function waitAtDoor(ready){
  const job=running;
  if(!job?.people.length)return false;
  const arrival=Math.min(...job.people.map(p=>p.arrival));
  job.door={arrival,ready,waiting:false};
  return true;
}
function releaseDoor(direct=false){
  const job=running;
  if(!job?.door)return;
  const {waiting,arrival}=job.door;
  job.door=null;
  if(!waiting)return;
  job.time=arrival;
  // Apply the first seat in the same input event as the system switch.
  // Cancel, blur and background paths resume on the normal animation clock.
  if(direct&&!job.paused&&!document.hidden){
    job.last=performance.now();
    paint(job);
    progress(job.s);
  }
}
function rate(job){return job.speed===1&&job.sprint?1.35:job.speed}
function frame(now){
  const job=running;if(!job)return;
  if(!job.paused){
    job.time+=Math.max(0,Math.min(70,now-job.last))*rate(job);
    const door=job.door;
    if(door && job.time>=door.arrival-60){
      job.time=door.arrival-60;
      if(!door.waiting){door.waiting=true;door.ready()}
    }
    paint(job);
    progress(job.s);
    if(!job.cars.size&&!job.bursts.length&&!job.tickets.length&&!job.people.length){finish();return}
  }
  job.last=now;job.frame=requestAnimationFrame(frame);
}
function paint(job){
  const {time,cell,scale}=job;
  ctx.clearRect(0,0,fx.width,fx.height);
  let chime=false,changed=false;
  for(const [index,car] of job.cars){
    const {el,target,from,changes}=car;
    const t=time-car.start;
    let x=0,y=0,angle=0,size=1;
    if(from && t<530){
      const k=1-(1-t/530)**2,dx=from.x-target.x,dy=from.y-target.y;
      x=dx*(1-k*k*(3-2*k));y=dy*(1-k);
      angle=-Math.sign(dx)*Math.sin(k*Math.PI)*Math.min(58,Math.abs(dx)/scale*2.4);
      size=1+.16*(1-k);
    }else if(time>=car.exit){
      const k=Math.min(1,(time-car.exit)/560);
      if(!car.sounded){car.sounded=true;chime=true}
      x=(-car.exitX-12*scale)*k*k;y=10*scale*Math.sin(Math.min(1,k*2)*Math.PI/2);
      angle=-90*Math.min(1,k*2.2);
      el.style.opacity=String(Math.min(1,5*(1-k)));size=1-k*.21;
    }
    const seated=changes.filter(a=>a<=time).length;
    if(seated){
      const age=time-changes[seated-1];
      if(Feedback.touchControl){
        // The suspension dips on a boarding beat. Keep the number legible
        // through a continuous stream and kick a little harder at full load.
        if(seated!==car.seated && (car.beat==null||time-car.beat>=115||seated===car.initial))car.beat=time;
        car.seated=seated;
        const k=(time-car.beat)/105;
        if(k<1){
          const kick=(seated===car.initial?1.4:1)*Math.sin(2*Math.PI*k)*(1-k);
          y+=scale*.74*kick;size*=1-.051*kick;
        }
      }else if(age<60)size*=1.04;
    }
    car.x=target.x+x;car.y=target.y+y;
    car.body.classList.toggle('open',time>=car.ready&&car.initial>seated);
    const label=String(car.initial-seated||'✓');
    if(car.label.textContent!==label)car.label.textContent=label;
    el.style.transform='translate(-50%,-50%) translate('+x+'px,'+y+'px) rotate('+angle+'deg) scale('+size+')';
    if(time>=(car.exit===Infinity?car.until+60:car.exit+560)){
      el.remove();job.cars.delete(index);changed=true;
    }
  }
  const linked=new Set();
  for(const a of job.cars.values()){
    if(a.mate==null)continue;
    const b=job.cars.get(a.index+1);
    if(!b||a.mate!==b.id)continue;
    if(!job.links.has(a.id))job.links.set(a.id,rod(fx.parentElement,true));
    const bar=job.links.get(a.id);
    linked.add(a.id);
    position(bar,a,b);bar.style.opacity=a.el.style.opacity;
  }
  for(const [id,bar] of job.links)if(!linked.has(id)){bar.remove();job.links.delete(id)}
  if(chime)job.tone(930,.09);
  if(changed)job.refresh();
  let click=false,full=false;
  job.people=job.people.filter(r=>{
    const {p,lengths,start,arrival,c}=r;
    if(time>=arrival){
      click=true;
      if(r.full)full=true;
      return false
    }
    if(time<start){
      ctx.drawImage(tile(c),p[0][0]-cell/2,p[0][1]-cell/2,cell+.1,cell+.1);return true;
    }
    const k=(time-start)/(arrival-start), dist=k*r.length;
    while(r.step<p.length-2 && lengths[r.step+1]<dist)r.step++;
    const i=r.step,a=p[i],b=p[i+1],len=lengths[i+1]-lengths[i]||1;
    const dx=(b[0]-a[0])/len,dy=(b[1]-a[1])/len;
    const x=a[0]+dx*(dist-lengths[i]), y=a[1]+dy*(dist-lengths[i]);
    const bounce=cell*.12*Math.abs(Math.sin((time-start)/45));
    rider(x,y-bounce,cell*(1+.36*Math.min(1,k*4))*Math.min(1,(1-k)*r.length/(1.6*cell)),c,time-start,dx,dy);
    return true;
  });
  // Leave room for the distinct full-bus tap instead of clipping it with a
  // regular passenger tap on the previous frame, especially at double speed.
  if(click && (full || !Array.from(job.cars.values()).some(car=>
    car.lastSeat>time && car.lastSeat-time<68*rate(job)))) Feedback.arrived(full);
  if(click && (time-(job.lastClick||0)>125 || (full&&Feedback.touchControl))){
    job.lastClick=time;
    if(Feedback.touchControl)job.tone(full?430:620,full ? .075 : .042,0,true);
    else job.tone(490+(job.people.length%6)*55,.038);
  }
  job.tickets=job.tickets.filter(({p,t})=>{
    const k=(time-t)/520;
    if(k<0)return true;if(k>=1)return false;
    ctx.save();ctx.globalAlpha=Math.min(1,(1-k)*3);
    ctx.translate(p[0],p[1]-k*3*scale);
    const r=scale*(2.9+Math.sin(k*Math.PI)*1.15);
    ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);
    ctx.fillStyle='#29c891';ctx.fill();ctx.lineWidth=scale*.65;ctx.strokeStyle='#fff4b6';ctx.stroke();
    ctx.beginPath();ctx.moveTo(-r*.48,-.05*r);ctx.lineTo(-.11*r,.34*r);ctx.lineTo(r*.53,-r*.38);
    ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='white';ctx.lineWidth=.32*r;ctx.stroke();
    ctx.restore();return true;
  });
  job.bursts=job.bursts.filter(({p,t,c},j)=>{
    const k=(time-t)/470;
    if(k<0)return true;if(k>=1)return false;
    ctx.save();ctx.globalAlpha=1-k;ctx.fillStyle=palette[c][0];
    ctx.translate(p[0]+Math.cos(j*2.4)*k*scale*11,p[1]-Math.sin(j*2.4)*k*scale*10-scale*22*k*(1-k));
    ctx.rotate(j+k*4);ctx.fillRect(-scale,-scale,scale*1.1,scale*2);ctx.restore();
    return true;
  });
}
root.View={waitAtDoor,releaseDoor,connections,thaw,mood,clearMoods,mosaic,bus,animate,finish,spot,busy,freeze,progress};
})(globalThis);
