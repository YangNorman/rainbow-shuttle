/* Rules and level construction, independent of graphics and wall-clock time. */
(function (root) {
  'use strict';
  const Art=typeof module!=='undefined'?require('./art.js'):root.Art;
  const {W,H}=Art;
  const SIZE=W*H;
  const neighbors=Array.from({length:SIZE},(_,i)=>{
    const a=[];
    if(i>=W)a.push(i-W);
    if(i%W)a.push(i-1);
    if(i%W<W-1)a.push(i+1);
    if(i<SIZE-W)a.push(i+W);
    return a;
  });
  const entrance=Array.from({length:W},(_,i)=>SIZE-W+i);
  function random(seed) {
    return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  }

  // Riders walk through empty squares. A departing rider also opens their square.
  function reachable(grid,color,limit=SIZE) {
    const seen=new Uint8Array(SIZE), queue=entrance.slice(), found=[];
    for(const i of entrance)seen[i]=1;
    for(let n=0;n<queue.length;n++){
      const i=queue[n], c=grid[i];
      if(c) {
        if(c!==color)continue;
        found.push(i);
        if(found.length===limit)break;
      }
      for(const j of neighbors[i])if(!seen[j]){seen[j]=1;queue.push(j)}
    }
    return found;
  }
  function options(grid) {
    const out=[];
    for(const color of new Set(grid)){
      if(!color)continue;
      const cells=reachable(grid,color);
      if(cells.length)out.push({color,cells});
    }
    return out.sort((a,b)=>b.cells.length-a.cells.length);
  }
  function create(level) {
    if(!Number.isSafeInteger(level)||level<1)throw RangeError('Level out of range');
    const {name,grid}=Art.scene(level), tmp=grid.slice();
    const rng=random(level<=12?55071+level*779:Art.seedFor(level));
    const width=level<=2?4:level===3?5:(level%6===0?3:4+Math.floor(rng()*2));
    const lanes=Array.from({length:width},()=>[]);
    let previous='', remaining=SIZE, serial=0;
    // The original dispatch order remains available at the heads of the four queues.
    while(remaining) {
      const choices=options(tmp);
      if(!choices.length)throw Error('No path from the platform');
      let pick=choices[0];
      const alternate=choices.find(c=>c.color!==previous && c.cells.length>6);
      if(alternate && pick.color===previous && rng()<.84)pick=alternate;
      else if(level>1 && choices.length>1 && rng()<.34)pick=choices[Math.min(choices.length-1,1+Math.floor(rng()*2))];
      const target=level===1?60:level<12?40:[20,30,40,50][Math.floor(rng()*4)];
      const cap=pick.cells.length<=target+12?pick.cells.length:target;
      for(const i of pick.cells.slice(0,cap))tmp[i]=null;
      remaining-=cap;
      // Leave a few lanes open for colors from deeper in the picture. Appending
      // in serial order still guarantees the planned bus will be at a queue head.
      const empty=lanes.filter(l=>!l.length);
      const used=lanes.filter(l=>l.length);
      const distinct=!used.some(l=>l[0].color===pick.color);
      let available;
      if(empty.length && (distinct || serial>=width*3))available=empty;
      else {
        const short=Math.min(...used.map(l=>l.length));
        available=used.filter(l=>l.length<=short+(level>3?1:0));
        const mixed=available.filter(l=>l[l.length-1].color!==pick.color);
        if(mixed.length)available=mixed;
      }
      if(level===1 && serial<3)available=[lanes[[1,2,0][serial]]];
      if(level===1 && serial>=3 && empty.length){
        available='YORP'.includes(pick.color)?empty:used.filter(l=>l.length===Math.min(...used.map(q=>q.length)));
      }
      const lane=available[Math.floor(rng()*available.length)];
      const ice=level>=5 && lane.length>0 && serial>3 && rng()<Math.min(.32,.08+level/300)
        ?Math.max(1,serial-1-Math.floor(rng()*6)):0;
      const hidden=level>=9 && serial>5 && rng()<.22;
      lane.push({id:serial++,color:pick.color,cap,left:cap,ice,hidden});
      previous=pick.color;
    }
    return {level,name,grid,lanes,dock:Array(5).fill(null),remaining:SIZE,
      departed:0,moves:0,onRoute:true,status:'play',uses:{erase:1,shuffle:1,back:1,boost:1,rescue:1}};
  }

  function snapshot(s) {
    const copy=b=>b?{...b}:null;
    return {...s,grid:s.grid.slice(),lanes:s.lanes.map(l=>l.map(copy)),dock:s.dock.map(copy),uses:{...s.uses}};
  }
  function settle(s,events){
    let changed=true;
    while(changed) {
      changed=false;
      for(const [index,bus] of s.dock.entries()){
        if(!bus)continue;
        const cells=bus.express
          ?s.grid.flatMap((c,i)=>c===bus.color?[i]:[]).slice(0,bus.left)
          :reachable(s.grid,bus.color,bus.left);
        if(!cells.length)continue;
        changed=true;
        cells.forEach(i=>{s.grid[i]=null});
        s.remaining-=cells.length;
        bus.left-=cells.length;
        events.push({type:'load',index,bus:{...bus},cells});
        if(bus.left===0) {
          s.dock[index]=null;s.departed++;
          events.push({type:'out',index,bus:{...bus}});
        }
      }
    }
    const frozen=s.lanes.every(l=>!l.length || l[0].ice>s.departed);
    s.status=!s.remaining?'won':s.dock.every(Boolean)||frozen?'blocked':'play';
  }

  function hint(s) {
    if(s.onRoute)return s.lanes.findIndex(l=>l[0]?.id===s.moves);
    const scores=s.lanes.map((lane,i)=>{
      const b=lane[0];
      if(!b || b.ice>s.departed)return {i,score:-1};
      const n=reachable(s.grid,b.color,b.left).length;
      return {i,score:(n===b.left?400:0)+n+1/(1+b.id)};
    });
    scores.sort((a,b)=>b.score-a.score);
    return scores[0].score<0?-1:scores[0].i;
  }
  function refresh(s) {
    const rng=random(7527+s.moves*31+Art.seedFor(s.level));
    const pool=s.lanes.flat();
    for(const b of pool)b.ice=0;
    for(let i=pool.length-1;i>0;i--){
      const j=Math.floor(rng()*(i+1));
      [pool[i],pool[j]]=[pool[j],pool[i]];
    }
    const reach=Object.fromEntries(options(s.grid).map(c=>[c.color,c.cells.length]));
    const score=b=>((reach[b.color]||0)>=b.left?1000:0)+(reach[b.color]||0);
    const best=pool.reduce((a,b)=>score(a)>=score(b)?a:b);
    pool.splice(pool.indexOf(best),1);pool.unshift(best);
    s.lanes=s.lanes.map(()=>[]);
    pool.forEach((b,i)=>s.lanes[i%s.lanes.length].push(b));
  }
  function move(s,action,arg) {
    const events=[];
    if(s.status==='won')return null;
    if(action in s.uses && !s.uses[action])return null;
    if(action==='dispatch'||action==='boost'){
      const bus=s.lanes[arg]?.[0], index=s.dock.indexOf(null);
      if(!bus||index<0||(action==='dispatch' && bus.ice>s.departed))return null;
      if(bus.id!==s.moves || action==='boost')s.onRoute=false;
      s.lanes[arg].shift();
      bus.express=action==='boost';
      s.dock[index]=bus;
      events.push({type:'in',lane:arg,index,bus:{...bus}});
    }else if(action==='unlock'){
      if(s.dock.length>=6)return null;
      s.dock.push(null);
    }else if(action==='erase'){
      if(!arg || !s.grid.includes(arg))return null;
      const cells=[];
      s.grid.forEach((c,i)=>{if(c===arg){cells.push(i);s.grid[i]=null}});
      const before=s.lanes.flat().length+s.dock.filter(Boolean).length;
      s.lanes=s.lanes.map(l=>l.filter(b=>b.color!==arg));
      s.dock=s.dock.map(b=>b?.color===arg?null:b);
      s.departed+=before-s.lanes.flat().length-s.dock.filter(Boolean).length;
      s.remaining-=cells.length;
      events.push({type:'erase',cells,color:arg});
    }else if(action==='shuffle'){
      if(s.lanes.flat().length<2)return null;
      refresh(s);
    }else if(action==='rescue'){
      if(s.status!=='blocked')return null;
      const stuck=s.dock.filter(Boolean).slice(-3);
      for(const b of stuck){
        s.dock[s.dock.indexOf(b)]=null;
        s.lanes.reduce((x,y)=>x.length<=y.length?x:y).push(b);
      }
      // Rescue should always leave at least one accessible bus, even with iced lanes.
      for(const lane of s.lanes)if(lane.length)lane[0].ice=0;
    }else if(action==='back'){
      if(!s.dock[arg])return null;
      const lane=s.lanes.reduce((x,y)=>x.length<=y.length?x:y);
      lane.push(s.dock[arg]);s.dock[arg]=null;
    }else return null;
    if(action in s.uses){s.uses[action]--;s.onRoute=false}
    if(action==='dispatch'||action==='boost')s.moves++;
    settle(s,events);
    return events;
  }
  const game={create,snapshot,reachable,hint,move,SIZE};
  if(typeof module!=='undefined')module.exports=game;
  else root.Game=game;
})(globalThis);
