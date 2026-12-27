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
  function reachable(grid,color,limit=SIZE,barrier=0) {
    const seen=new Uint8Array(SIZE), queue=entrance.slice(), found=[];
    for(const i of entrance)seen[i]=1;
    for(let n=0;n<queue.length;n++){
      const i=queue[n], c=grid[i];
      if(c) {
        if(c!==color)continue;
        found.push(i);
        if(found.length===limit)break;
      }
      for(const j of neighbors[i])if(j>=barrier && !seen[j]){seen[j]=1;queue.push(j)}
    }
    return found;
  }
  function access(s,color,limit=SIZE){
    const barrier=s.gate?.left>0?s.gate.row*W:0;
    return reachable(s.grid,color,limit,barrier);
  }
  function options(s) {
    const {grid}=s;
    const out=[];
    for(const color of new Set(grid)){
      if(!color)continue;
      const cells=access(s,color);
      if(cells.length)out.push({color,cells});
    }
    return out.sort((a,b)=>b.cells.length-a.cells.length);
  }
  function credit(s,color,number,events){
    const gate=s.gate;
    if(!gate?.left||gate.color!==color)return;
    gate.left=Math.max(0,gate.left-number);
    if(!gate.left)events.push({type:'opened'});
  }

  // Increase the number of partially served buses along a tested solution.
  // The solution itself is never used to settle a player's move.
  function difficulty(level) {
    const tier=[1,3,8,18,36,72,150].filter(k=>level>k).length;
    const checkpointBonus=(tier===3||tier===4)&&level%5===0?1:0;
    return {tier, pressure:[0,1,2,2,3,3,4,4][tier]+checkpointBonus,
      fog:[0,0,.16,.25,.3,.36,.4,.46][tier],
      frost:[0,0,0,.08,.10,.14,.17,.2][tier],
      hints:[6,4,3,3,2,2,1,1][tier],
      undo:[8,6,5,4,4,3,3,2][tier]};
  }
  function create(level) {
    if(!Number.isSafeInteger(level)||level<1)throw RangeError('Level out of range');
    const {name,grid}=Art.scene(level);
    const rng=random(level<=12?55071+level*779:Art.seedFor(level));
    const {tier,pressure,fog,frost,hints,undo}=difficulty(level);
    const width=level<=2?4:level<=8?5:(level%6===0?3:4+Math.floor(rng()*2));
    const lanes=Array.from({length:width},()=>[]);
    const sim={lanes,grid:grid.slice(),remaining:SIZE,dock:Array(5).fill(null),departed:0};
    // A checkpoint opens when a specified group has boarded. Its target is
    // selected from passengers who can reach the platform BELOW the chain.
    const gated=level>=10 && (level%5===0 || level%12===0);
    const checkpoint=5+Math.min(5,tier)+(Art.seedFor(level)%4);
    const row=10+Art.seedFor('gate-'+level)%5;
    if(gated)sim.gate={row,color:null,left:SIZE};
    let gate=null;
    const stock={};
    grid.forEach(c=>stock[c]=(stock[c]||0)+1);
    let serial=0, previous='';
    while(sim.remaining) {
      const choices=options(sim), ready=Object.fromEntries(choices.map(o=>[o.color,o.cells.length]));
      const parked=sim.dock.filter(Boolean).length;
      const colors=Object.keys(stock).filter(c=>stock[c]>0);
      if(!choices.length || parked>=5)throw Error('No path from the platform');
      let pick=choices[0];
      const alternate=choices.find(c=>c.color!==previous && c.cells.length>6);
      if(alternate && pick.color===previous && rng()<.84)pick=alternate;
      else if(level>1 && choices.length>1 && rng()<.34)pick=choices[Math.min(choices.length-1,1+Math.floor(rng()*2))];
      if(level>1 && pick.cells.length<12 && choices[0].cells.length>=12)pick=choices[0];
      let color=pick.color;
      // A bus can wait behind the next band even if the first group is reachable.
      // Reserve only passengers not already assigned to earlier vehicles.
      const waiting=colors.filter(c=>stock[c]>(ready[c]||0) && (ready[c]||0)<40 &&
        !sim.dock.some(b=>b?.color===c));
      const obvious=waiting.filter(c=>ready[c]);
      const canWait=parked<pressure && serial>=(tier<=1?2:0) && waiting.length;
      // A move can also finish the buses already on the platform. Assign the
      // target before even the largest possible cascade could empty the bottom.
      const keyTurn=gated&&!gate&&(serial>=checkpoint ||
        sim.grid.slice(row*W).filter(Boolean).length<=Math.max(84,
          50+sim.dock.reduce((n,b)=>n+(b?.left||0),0)));
      if(keyTurn){pick=choices[0];color=pick.color}
      const target=level===1?60:((rng()<(.24+.054*tier))?20:40);
      let cap=pick.cells.length<=target+10?pick.cells.length:target;
      if(canWait && !keyTurn && (pick.cells.length<12 || rng()<[0,.26,.49,.61,.7,.8,.92,.98][tier])){
        const group=obvious.length && rng()>.12*tier?obvious:waiting;
        color=group[Math.floor(rng()*group.length)];
        cap=Math.min(stock[color],(ready[color]||0)<20 && rng()<.55?20:40);
      }
      if(!cap||cap>stock[color])throw Error('Allocation error at '+level);
      if(keyTurn){
        const collected=grid.reduce((n,c,i)=>n+Number(c===color&&!sim.grid[i]),0);
        // Any queued bus of this color can contribute. Unlock only on the
        // last boarding of this group, never when its bus is tapped.
        const goal=collected+cap;
        gate={row,color,goal,left:goal};
        sim.gate={...gate,left:cap};
      }
      stock[color]-=cap;
      const used=lanes.filter(l=>l.length), empty=lanes.filter(l=>!l.length);
      const distinct=!used.some(l=>l[0].color===color);
      let available;
      if(empty.length && (distinct || serial>=width*2))available=empty;
      else {
        const short=Math.min(...used.map(l=>l.length));
        available=used.filter(l=>l.length<=short+(level>3?1:0));
        const mixed=available.filter(l=>l[l.length-1].color!==color);
        if(mixed.length)available=mixed;
      }
      if(level===1 && serial<3)available=[lanes[[1,2,0][serial]]];
      if(level===1 && serial>=3 && empty.length){
        available='YORP'.includes(color)?empty:used.filter(l=>l.length===Math.min(...used.map(q=>q.length)));
      }
      const lane=available[Math.floor(rng()*available.length)];
      const ice=lane.length && rng()<frost?Math.max(0,sim.departed-Math.floor(rng()*4)):0;
      const hidden=!!lane.length && rng()<fog;
      const bus={id:serial++,color,cap,left:cap,ice,hidden};
      lane.push(bus);
      sim.dock[sim.dock.indexOf(null)]={...bus};
      settle(sim,[]);
      previous=color;
    }
    if(level>=4 && !lanes.some(l=>l[1]?.hidden)){
      const first=lanes.find(l=>l.length>=2);
      if(first)first[1].hidden=true;
    }
    const state={level,name,grid,lanes,gate,dock:Array(5).fill(null),remaining:SIZE,
      tier,hints,undo,departed:0,moves:0,onRoute:true,status:'play',
      uses:{erase:1,shuffle:1,back:1,boost:1,rescue:1}};
    // Re-dealing in serial order preserves the known route. Later chapters
    // favor queues where a short-sighted driver has less room for mistakes.
    const deals=[1,1,1,2,2,3,4,5][tier]+(gated?1:0);
    if(deals>1){
      const order=lanes.flat().sort((a,b)=>a.id-b.id);
      let best=state.lanes, score=-1;
      for(let n=0;n<deals;n++){
        if(n){
          state.lanes=Array.from({length:width},()=>[]);
          for(const b of order){
            const dest=state.lanes[Math.floor(rng()*width)];
            dest.push(b);
          }
          if(state.lanes.some(l=>!l.length))continue;
        }
        const r=risk(state)+risk(state,true);
        if(r>score){score=r;best=state.lanes}
      }
      state.lanes=best;
    }
    return state;
  }

  function risk(start,reverse=false){
    const s=snapshot(start);
    let total=0;
    while(s.status==='play'){
      const heads=s.lanes.map(l=>l[0]);
      let score=-1, pick=-1;
      for(let j=0;j<heads.length;j++){
        const i=reverse?heads.length-1-j:j;
        const b=heads[i];
        if(!b||b.ice>s.departed)continue;
        const count=access(s,b.color,b.left).length;
        const quality=(count===b.left?100:0)+(reverse?Math.sign(count):count);
        if(quality>score){pick=i;score=quality}
      }
      if(pick<0)break;
      move(s,'dispatch',pick);
      const used=s.dock.filter(Boolean).length;
      total+=used*used+(used>=3 && s.remaining>120?8:0);
    }
    return total+(s.status==='blocked'?500:0);
  }
  function snapshot(s) {
    const copy=b=>b?{...b}:null;
    return {...s,gate:s.gate?{...s.gate}:null,grid:s.grid.slice(),lanes:s.lanes.map(l=>l.map(copy)),dock:s.dock.map(copy),uses:{...s.uses}};
  }
  function settle(s,events){
    let changed=true;
    while(changed) {
      changed=false;
      // Order by dispatch, independent of which parking bays are still animating.
      const active=Array.from(s.dock.entries()).filter(pair=>pair[1]);
      active.sort((a,b)=>(a[1].arrived??a[1].id)-(b[1].arrived??b[1].id));
      for(const [index,bus] of active){
        const cells=bus.express
          ?s.grid.flatMap((c,i)=>c===bus.color?[i]:[]).slice(0,bus.left)
          :access(s,bus.color,bus.left);
        if(!cells.length)continue;
        changed=true;
        cells.forEach(i=>{s.grid[i]=null});
        s.remaining-=cells.length;
        bus.left-=cells.length;
        events.push({type:'load',index,bus:{...bus},cells});
        credit(s,bus.color,cells.length,events);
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
      const n=access(s,b.color,b.left).length;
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
    const reach=Object.fromEntries(options(s).map(c=>[c.color,c.cells.length]));
    const score=b=>((reach[b.color]||0)>=b.left?1000:0)+(reach[b.color]||0);
    const best=pool.reduce((a,b)=>score(a)>=score(b)?a:b);
    pool.splice(pool.indexOf(best),1);pool.unshift(best);
    s.lanes=s.lanes.map(()=>[]);
    pool.forEach((b,i)=>s.lanes[i%s.lanes.length].push(b));
  }
  function move(s,action,arg,slot) {
    const events=[];
    if(s.status==='won')return null;
    if(action in s.uses && !s.uses[action])return null;
    if(action==='dispatch'||action==='boost'){
      const bus=s.lanes[arg]?.[0], index=slot??s.dock.indexOf(null);
      if(!bus||!Number.isInteger(index)||index<0||s.dock[index]!==null||(action==='dispatch' && bus.ice>s.departed))return null;
      if(bus.id!==s.moves || action==='boost')s.onRoute=false;
      s.lanes[arg].shift();
      bus.express=action==='boost';bus.arrived=s.moves;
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
      credit(s,arg,cells.length,events);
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
  const game={difficulty,create,snapshot,reachable,access,hint,move,SIZE};
  if(typeof module!=='undefined')module.exports=game;
  else root.Game=game;
})(globalThis);
