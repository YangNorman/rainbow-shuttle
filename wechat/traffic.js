'use strict';
// Timeline for concurrent dispatches. Game.move settles the rules immediately.
// Keep a separate clock for the visible passengers, seat counts and feedback.
const Art=require('./art.js'), Game=require('./engine.js');
const {W,H}=Art;
const cell=348/W, board={x:21,y:114,w:348,h:cell*H};
const dock=i=>({x:52.5+i*57,y:473});
function lanes(s){
  const order=s.lanes.map((lane,i)=>lane.length?i:null).filter(i=>i!==null);
  const space=Math.min(78,332/order.length), result=[];
  order.forEach((i,n)=>{result[i]={x:195+space*(n-(order.length-1)/2),y:557,w:space}});
  return result;
}
const coords=i=>[board.x+(i%W+.5)*cell,board.y+(Math.floor(i/W)+.5)*cell];
const clamp=k=>Math.max(0,Math.min(1,k));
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

function trail(way,target,index) {
  const p=way.map(coords),a=p[p.length-1],x=target.x,y=target.y-2.35*cell;
  const row=board.y+board.h+cell*.8;
  const offset=[.76,-.76,.18,-.5,.64,-.2][index]*cell;
  p.push([a[0],row]);
  for(let j=1;j<=9;j++){
    const k=j/9,arc=Math.sin(k*Math.PI);
    p.push([a[0]+(x-a[0])*k*k*(3-2*k)+Math.sin(way[0]*4.103)*cell*.24*arc,
      row+(y-row)*k+offset*arc]);
  }
  const lengths=[0];
  for(let i=1;i<p.length;i++)lengths.push(lengths[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));
  return {p,lengths,length:lengths[lengths.length-1]};
}
function walk(r,time){
  const k=clamp((time-r.start)/(r.arrival-r.start)), dist=k*r.length;
  while(r.step<r.p.length-2&&r.lengths[r.step+1]<dist)r.step++;
  const i=r.step,a=r.p[i],b=r.p[i+1],len=r.lengths[i+1]-r.lengths[i]||1;
  const dx=(b[0]-a[0])/len,dy=(b[1]-a[1])/len;
  const x=a[0]+dx*(dist-r.lengths[i]), y=a[1]+dy*(dist-r.lengths[i]);
  const bounce=cell*.12*Math.abs(Math.sin((time-r.start)/45));
  return {x,y:y-bounce,dx,dy,w:cell*(1+.36*Math.min(1,k*4))*Math.min(1,(1-k)*r.length/(1.6*cell))};
}

class Traffic {
  constructor(fx){
    this.fx=fx;
    this.clear();
  }
  clear(){
    this.cars=new Map();this.people=[];this.bursts=[];this.tickets=[];this.slides=[];
    this.time=0;this.gateTime=null;this.sprint=false;this.pendingKeys=0;
    this.freeAt=new Float64Array(W*H);
  }
  get busy(){return !!(this.cars.size||this.people.length||this.bursts.length||this.tickets.length||this.slides.length)}
  held(s){return s.dock.map((_,i)=>this.cars.has(i))}
  add(before,s,events){
    const now=this.time,open=before.grid.slice(),from=lanes(before),to=lanes(s);
    this.sprint=Game.rush(before)||Game.rush(s);
    let credits=before.gate?.left||0, minIndex=credits?before.gate.row*W:0;
    const exits=[];
    for(const e of events){
      const {index,bus:b}=e;
      if(e.type==='opened'){
        minIndex=0;
        const same=this.people.filter(p=>p.c===before.gate.color).sort((a,b)=>a.arrival-b.arrival);
        const needed=same.filter(p=>p.key).length;
        same.forEach((p,i)=>{p.key=i<needed});
        this.gateTime=same[needed-1]?.arrival??now;
        continue;
      }
      if(e.type==='erase'){
        if(e.color===before.gate?.color)credits=0;
        const step=Math.max(1,Math.floor(e.cells.length/65));
        e.cells.forEach((i,j)=>{
          open[i]=null;
          if(j%step===0)this.bursts.push({p:coords(i),t:now+(j*17)%275,c:e.color,angle:j*2.4});
        });
        continue;
      }
      let car=this.cars.get(index);
      if(!car){
        const initial=before.dock[index]||b;
        car={target:dock(index),index,id:b.id,mate:b.mate,bus:{...initial},exit:Infinity,
          start:now,ready:now,until:now,beat:-500};
        this.cars.set(index,car);
      }
      if(e.type==='in'){
        car.from=from[e.lane];car.ready=now+530;car.until=car.ready+60;
        if(to[e.lane])this.slides.push({lane:e.lane,start:now});
      }
      if(e.type==='load'){
        if(e.batch)for(const i of e.batch)open[i]=null;
        const ways=paths(open,e.cells,minIndex);
        let next=Math.max(car.ready,now+90);
        if(this.gateTime!=null&&e.cells.some(i=>i<s.gate.row*W))next=Math.max(next,this.gateTime+260);
        for(const [j,way] of ways.entries()){
          const route=trail(way,car.target,index);
          const start=Math.max(next,...way.map(i=>this.freeAt[i]));
          this.freeAt[way[0]]=start+52;next=start+43;
          const travel=Math.max(780,Math.min(3050,route.length/cell*48+160));
          const arrival=Math.max(start+travel,car.until+40);
          const key=credits>0&&b.color===before.gate.color;
          if(key){credits--;this.pendingKeys++}
          const full=b.left===0&&j===ways.length-1;
          if(full)car.lastSeat=arrival;
          this.people.push({...route,start,arrival,c:b.color,index,step:0,key,full,cell:way[0]});
          car.until=arrival;
        }
      }
      if(e.type==='out')exits.push(car);
    }
    for(const car of exits){
      const peer=car.mate==null?null:exits.find(o=>o.id===car.mate);
      car.exit=Math.max(car.until,peer?.until||0)+150;
      car.exitX=Math.max(car.target.x,peer?.target.x||0);
      const marker=[car.target.x,car.target.y-3.35*cell];
      this.tickets.push({p:marker,t:car.exit});
      for(let j=0;j<18;j++)this.bursts.push({p:marker,t:car.exit-125,c:'YPRAGW'[j%6],angle:j*2.4});
    }
    for(const [i,lane] of s.lanes.entries()){
      for(let j=0;j<Math.min(2,lane.length);j++){
        const b=lane[j];
        if(!to[i]||b.ice<=before.moves||b.ice>s.moves||j===1&&b.hidden)continue;
        for(let k=0;k<9;k++)this.bursts.push({p:[to[i].x,to[i].y+66*j],t:now+25,c:k%2?'W':'A',angle:k*2.4});
      }
    }
  }
  tick(dt,speed,wall){
    const rate=speed===1&&this.sprint?1.35:speed;
    this.time+=dt*rate;
    const time=this.time;
    let landed=false,full=false,chime=false,soon=false;
    this.people=this.people.filter(p=>{
      if(time<p.arrival)return true;
      if(p.key)this.pendingKeys--;
      const car=this.cars.get(p.index);
      if(car){
        car.bus.left=Math.max(0,car.bus.left-1);
        if(time-car.beat>=112||p.full)car.beat=time;
      }
      landed=true;
      full=full||p.full;
      return false;
    });
    for(const [i,c] of this.cars){
      if(time>=c.exit&&!c.sounded){c.sounded=true;chime=true}
      if(c.lastSeat>time&&c.lastSeat-time<76*rate)soon=true;
      if(time>=(c.exit===Infinity?c.until+80:c.exit+560))this.cars.delete(i);
    }
    if(landed){
      if(!soon||full)this.fx.pulse(full?'heavy':'light',wall);
      this.fx.play(full?'full':'board',wall);
    }
    if(chime)this.fx.play('clear',wall);
    this.bursts=this.bursts.filter(b=>time-b.t<470);
    this.tickets=this.tickets.filter(b=>time-b.t<520);
    this.slides=this.slides.filter(b=>time-b.start<230);
  }
  pose(car){
    const {time}=this,{target,from}=car;
    let x=target.x,y=target.y,angle=0,size=1,alpha=1;
    if(from&&time<car.ready){
      const k=1-(1-(time-car.start)/530)**2,dx=from.x-target.x;
      x+=dx*(1-k*k*(3-2*k));y+=(from.y-target.y)*(1-k);
      angle=-Math.sign(dx)*Math.sin(k*Math.PI)*Math.min(1,Math.abs(dx)*.011);
      size=1+.16*(1-k);
    }else if(time>=car.exit){
      const k=clamp((time-car.exit)/560);
      x-= (car.exitX+54)*k*k;y+=39*Math.sin(Math.min(1,k*2)*Math.PI/2);
      angle=-Math.PI/2*Math.min(1,k*2.2);
      alpha=clamp(5*(1-k));size=1-k*.21;
    }else if(time-car.beat<110){
      const k=(time-car.beat)/110;
      const kick=(car.bus.left?1:1.4)*Math.sin(Math.PI*2*k)*(1-k);
      y+=2.9*kick;size*=1-.055*kick;
    }
    return {x,y,angle,size,alpha,open:time>=car.ready&&!!car.bus.left,bus:car.bus};
  }
}
module.exports={Traffic,walk,cell,board,clamp,dock,lanes};
