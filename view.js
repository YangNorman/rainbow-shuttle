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
function bus(b,kind,departed){
  const iced=b.ice>departed, secret=kind==='next'&&b.hidden;
  const c=secret?'#917da3':palette[b.color][0];
  const rim=rgb(c,-76), trim=rgb(c,-50), shine=rgb(c,62);
  return '<div class="bus '+kind+(iced?' frozen':'')+'" data-ice="❄ '+(b.ice-departed)+'" aria-hidden="true">'+
    '<svg viewBox="0 0 72 96" stroke-linejoin="round">'+
    '<g fill="#203053"><rect x="5" y="20" width="62" height="17" rx="4"/><rect x="5" y="63" width="62" height="18" rx="4"/></g>'+
    '<rect x="9" y="4" width="54" height="90" rx="13" fill="'+trim+'" stroke="#202f50" stroke-width="2.7"/>'+
    '<rect x="10.5" y="4" width="51" height="84" rx="12" fill="'+c+'"/>'+
    '<path d="M15 15Q16 8 23 8H49Q56 8 57 15" fill="none" stroke="'+shine+'" stroke-width="4"/>'+
    '<path d="M15 20Q36 12 57 20L54 33Q36 29 18 33Z" fill="#23416a" stroke="'+rim+'" stroke-width="2"/>'+
    '<path d="M19 21Q36 15 51 20L45 25Q30 23 20 27Z" fill="#82dffc"/>'+
    '<path d="M21 33Q36 28 51 33L53 68Q35 74 19 68Z" fill="'+c+'" stroke="'+trim+'" stroke-width="2.3"/>'+
    '<path fill="#294164" d="M14 35h3v30h-3ZM55 35h3v30h-3ZM17 72Q36 78 55 72L53 80Q36 85 19 80Z"/>'+
    '<path d="M12 27h-6v8h5M60 27h6v8h-5" fill="'+c+'" stroke="#243456" stroke-width="2.5"/>'+
    '<path d="M16 12h9M47 12h9" stroke="#fffad9" stroke-width="4.3" stroke-linecap="round"/>'+
    '<path d="M16 85h8m24 0h8" stroke="#ff5958" stroke-width="4" stroke-linecap="round"/>'+
    '<rect x="30" y="85" width="12" height="4" rx="1.5" fill="#fff9bd"/>'+
    '</svg><b>'+(secret?'?':b.left)+'</b></div>';
}

function spot(el,ref){
  const r=el.getBoundingClientRect();
  return {x:r.left-ref.left+r.width/2,y:r.top-ref.top+r.height/2,w:r.width,h:r.height};
}
function rider(x,y,w,c,t){
  ctx.save();ctx.translate(x,y);ctx.rotate(.13*Math.sin(t/45));
  const a=palette[c][0],dark=rgb(a,-55);
  ctx.scale(w/16,w/16);const step=2*Math.sin(t/32);
  rounded(ctx,-5,3,4,6+step,1.4,dark);rounded(ctx,1,3,4,6-step,1.4,dark);
  rounded(ctx,-5,0,10,6,2,a);rounded(ctx,-8,-9,16,13,3,dark);
  rounded(ctx,-7,-9,14,11,3,a);
  ctx.fillStyle=c==='N'?'#fff':'#27365c';
  ctx.fillRect(-4,-5,2,3);ctx.fillRect(2,-5,2,3);ctx.restore();
}

// Route little walkers through the newly open cells back to the station.
function paths(open,cells){
  const prev=new Int16Array(W*H).fill(-2), queue=[];
  for(const i of cells)open[i]=null;
  for(let i=W*(H-1);i<W*H;i++)if(!open[i]){prev[i]=-1;queue.push(i)}
  for(let j=0;j<queue.length;j++){
    const a=queue[j];
    for(const k of [a-W,a-1,a+1,a+W]){
      if(k<0||k>=W*H||prev[k]!==-2||open[k]||Math.abs(k%W-a%W)>1)continue;
      prev[k]=a;queue.push(k);
    }
  }
  return cells.map(i=>{
    const p=[i];while(prev[i]>=0){i=prev[i];p.push(i)}
    return p;
  });
}
let running=null;
function finish(){
  if(!running)return;
  const job=running;running=null;cancelAnimationFrame(job.frame);
  ctx.clearRect(0,0,fx.width,fx.height);
  for(const el of job.ghosts)el.remove();
  job.done();
}
function animate(before,after,events,from,speed,tone,done){
  if(motion.matches||!events.length){done();return}
  const ref=fx.getBoundingClientRect(), dpr=Math.min(2,window.devicePixelRatio||1);
  fx.width=Math.floor(ref.width*dpr);fx.height=Math.floor(ref.height*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
  const scale=ref.width/100, br=board.getBoundingClientRect(), cell=br.width/W;
  const left=br.left-ref.left,top=br.top-ref.top;
  const job=running={done,ghosts:[],frame:0};
  const riders=[], bursts=[], ghosts=new Map(), open=before.grid.slice();
  let delay=0, end=0;
  const coords=i=>[left+(i%W+.5)*cell,top+(Math.floor(i/W)+.5)*cell];
  for(const event of events){
    const {index,bus:b}=event;
    if(event.type==='erase'){
      for(const i of event.cells)bursts.push({p:coords(i),t:Math.random()*260,c:event.color});
      end=600;event.cells.forEach(i=>open[i]=null);continue;
    }
    const slot=q('dock').children[index], target=spot(slot,ref);
    let car=ghosts.get(index);
    if(!car){
      const el=document.createElement('div');
      el.className='ghost';
      el.innerHTML=bus(before.dock[index]||b,'',Infinity);
      el.style.left=target.x+'px';el.style.top=target.y+'px';
      fx.parentElement.appendChild(el);job.ghosts.push(el);
      car={el,target,changes:[],label:el.querySelector('b'),exit:Infinity};
      ghosts.set(index,car);slot.innerHTML='';
    }
    if(event.type==='in'){car.from=from;end=225;delay=180}
    if(event.type==='out'){
      car.exit=end+60;car.at=car.exit+290;
      for(let j=0;j<15;j++)bursts.push({p:[target.x,target.y-4*scale],t:car.exit-40,c:'YPRAGW'[j%6]});
    }
    if(event.type==='load'){
      const ways=paths(open,event.cells);
      ways.forEach((way,j)=>{
        const p=way.map(coords), a=p[p.length-1], dx=target.x-a[0];
        const row=top+br.height+scale*1.5;
        p.push([a[0],row],[a[0]+dx*.5,row+scale*2.5],[target.x,target.y-5*scale]);
        const start=delay+j*280/ways.length, arrival=start+235+Math.min(200,way.length*8);
        riders.push({p,start,arrival,c:b.color});
        car.changes.push(arrival);end=Math.max(end,arrival);
      });
      delay+=62;
    }
  }
  const duration=Math.max(end+40,...[...ghosts.values()].map(g=>g.at||0));
  const t0=performance.now();
  function frame(now){
    if(!running)return;
    const time=(now-t0)*speed;
    ctx.clearRect(0,0,ref.width,ref.height);
    let chime=false;
    for(const car of ghosts.values()){
      const {el,target,from:start,changes}=car;
      if(start && time<220){
        const k=(1-time/220)**2;
        const dx=start.x-target.x,dy=start.y-target.y;
        el.style.transform='translate(-50%,-50%) translate('+dx*k+'px,'+dy*k+'px) rotate('+(-Math.sign(dx)*Math.sin(k*Math.PI)*44)+'deg)';
      }else if(time>=car.exit){
        const k=Math.min(1,(time-car.exit)/285);
        if(!car.sounded){car.sounded=true;chime=true}
        el.style.transform='translate(-50%,-50%) translate('+(-target.x-12*scale)*k*k+'px,'+8*scale*Math.min(1,3*k)+'px) rotate('+(180+90*Math.min(1,k*3))+'deg) scale('+(1-.45*k)+')';
        el.style.opacity=String(Math.min(1,4*(1-k)));
      }else el.style.transform='translate(-50%,-50%)';
      if(!car.initial)car.initial=Number(car.label.textContent);
      car.label.textContent=car.initial-changes.filter(x=>x<=time).length||'✓';
    }
    if(chime)tone(930,.09);
    for(const {p,start,arrival,c} of riders){
      if(time>=arrival)continue;
      if(time<start){
        ctx.drawImage(tile(c),p[0][0]-cell/2,p[0][1]-cell/2,cell,cell);continue;
      }
      const k=(time-start)/(arrival-start);
      const f=k<.53?(k/.53)*(p.length-4):(p.length-4)+(k-.53)/.47*3;
      const i=Math.min(p.length-2,Math.floor(f)), a=p[i],b=p[i+1],r=f-i;
      rider(a[0]+(b[0]-a[0])*r,a[1]+(b[1]-a[1])*r,cell*(.97+.3*k),c,time+start);
    }
    bursts.forEach(({p,t,c},j)=>{
      const k=(time-t)/300;
      if(k<0||k>1)return;
      ctx.save();ctx.globalAlpha=1-k;ctx.fillStyle=palette[c][0];
      ctx.translate(p[0]+Math.cos(j*2.4)*k*scale*11,p[1]-Math.sin(j*2.4)*k*scale*10-scale*10*k*(1-k));
      ctx.rotate(j+k*4);ctx.fillRect(-scale,-scale,scale*1.1,scale*2);ctx.restore();
    });
    if(time>=duration)finish();
    else job.frame=requestAnimationFrame(frame);
  }
  job.frame=requestAnimationFrame(frame);
}
root.View={mosaic,bus,animate,finish,spot};
})(globalThis);
