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
    if(limit<=0)return [];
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

  // A group can move only when both buses are at the front. A parked
  // pair needs adjacent spaces, and keeps both until both are full.
  function plan(s,index,held=[],boost=false){
    const b=s.lanes[index]?.[0];
    if(!b)return {reason:'empty'};
    const lanes=[index];
    if(b.mate!=null){
      const other=s.lanes.findIndex(l=>l[0]?.id===b.mate);
      if(other<0){
        const blocked=s.lanes.findIndex(l=>l.some(x=>x.id===b.mate));
        return {reason:'behind',other:blocked,ahead:s.lanes[blocked]?.findIndex(x=>x.id===b.mate)};
      }
      if(other<index)lanes.unshift(other);else lanes.push(other);
    }
    const vehicles=lanes.map(i=>s.lanes[i][0]);
    const wait=Math.max(...vehicles.map(v=>v.ice-s.moves));
    if(!boost && wait>0)return {reason:'ice',wait,lanes};
    const available=i=>s.dock[i]===null&&!held[i];
    const pair=lanes.length===2;
    const slot=s.dock.findIndex((_,i)=>available(i)&&(!pair||available(i+1)));
    if(slot<0)return {reason:pair?'pairSpace':'space',lanes};
    return {slot,lanes,vehicles};
  }
  function choices(s){
    const out=[];
    for(let i=0;i<s.lanes.length;i++){
      const p=plan(s,i);
      if(!p.reason && p.lanes[0]===i)out.push({i,...p});
    }
    return out;
  }
  function obstacle(s){
    if(s.dock.every(Boolean))return 'full';
    let ice=false,pair=false;
    for(let i=0;i<s.lanes.length;i++){
      const {reason}=plan(s,i);
      if(!reason)return '';
      if(reason==='ice')ice=true;
      if(reason==='pairSpace')pair=true;
    }
    return pair?'pairSpace':ice?'ice':'behind';
  }
  // Used by hints and queue ranking. Sharing a color does not create
  // extra passengers. Count a linked departure once, not once per tap target.
  function opportunity(s,vehicles){
    const [a,b]=vehicles;
    if(!b||a.color===b.color){
      const capacity=a.left+(b?.left||0);
      return {n:access(s,a.color,capacity).length,capacity};
    }
    return {n:access(s,a.color,a.left).length+access(s,b.color,b.left).length,capacity:a.left+b.left};
  }
  function rush(s){
    const n=s.lanes.reduce((sum,l)=>sum+l.length,0);
    return s.status==='play'&&n>0&&n<=3&&n<=s.dock.filter(b=>!b).length;
  }
  function restore(s){
    if(s.version===4)return;
    for(const b of s.lanes.flat())b.ice=b.ice>s.departed?s.moves+b.ice-s.departed:0;
    s.version=4;
  }

  // Increase the number of partially served buses along a tested solution.
  // The solution itself is never used to settle a player's move.
  function difficulty(level) {
    const tier=[1,3,8,18,36,72,150].filter(k=>level>k).length;
    const checkpointBonus=(level>=6&&level<=8||((tier===3||tier===4)&&level%5===0))?1:0;
    return {tier, pressure:[0,1,2,2,3,3,4,4][tier]+checkpointBonus,
      fog:[0,0,.16,.25,.3,.36,.4,.46][tier],
      frost:[0,0,0,.08,.10,.14,.17,.2][tier],
      hints:[6,4,3,3,2,2,1,1][tier],
      undo:[8,6,5,4,4,3,3,2][tier]};
  }
  function couplingCount(level){
    if(level<6||level===8||level%11===0)return 0;
    if(level<=7)return 2;
    return (level<19?1:level<151?2:4)+(level%3===0?1:0);
  }
  // Only couple consecutive vehicles in adjacent columns. Rehearse every
  // candidate together with previously accepted pairs, including gaps left by
  // partial pickups. A rejected pairing leaves the board unchanged.
  function fitPairs(s,amount,rng){
    if(!amount)return;
    const order=[];
    s.lanes.forEach((lane,i)=>lane.forEach((b,row)=>{order[b.id]={b,i,row}}));
    const candidates=[];
    for(let id=0;id<order.length-1;id++){
      const a=order[id],b=order[id+1];
      if(Math.abs(a.i-b.i)!==1||Math.max(a.b.ice,b.b.ice)>id)continue;
      if(s.level===6&&a.row===0&&b.row===0)continue;
      // Favor one visible diagonal for the lesson and later spread pairs out.
      const early=Math.max(a.row,b.row)<=1&&a.row!==b.row;
      candidates.push({a,b,id,rank:rng()+Number(early)*2-Number(id>order.length-5)});
    }
    candidates.sort((a,b)=>b.rank-a.rank);
    const taken=[];
    for(const {a,b,id} of candidates){
      if(taken.length===amount)break;
      if(a.b.mate!=null||b.b.mate!=null||taken.some(n=>Math.abs(n-id)<4))continue;
      a.b.mate=b.b.id;b.b.mate=a.b.id;
      const test=snapshot(s);
      let safe=true;
      while(test.status==='play'){
        const index=test.lanes.findIndex(l=>l[0]?.id===test.moves);
        if(index<0||!move(test,'dispatch',index)||test.dock.filter(Boolean).length>difficulty(s.level).pressure){
          safe=false;break;
        }
      }
      if(safe&&test.status==='won'){
        taken.push(id);
        a.b.hidden=false;b.b.hidden=false;
      }else{
        delete a.b.mate;delete b.b.mate;
      }
    }
  }

  // These keys select a starting deal, never a sequence of player actions.
  // tests/calibrate.cjs suggests alternatives. The final keys also reflect playtests.
  const dealsByLevel=[23,2,2,10,38,16,5,6,16,13,0,6,15,9,1,5,5,11,0,12,1,6,5,1,16,4,2,17,0,2,13,10,0,11,15,5,17,6,10,14,11,17,9,8,14,8,14,17,6,2,13,10,1,4,15];
  function create(level,layout=dealsByLevel[level-6]||0) {
    if(!Number.isSafeInteger(level)||level<1)throw RangeError('Level out of range');
    const {name,grid}=Art.scene(level);
    const rng=random(layout?Art.seedFor('deal-'+level+'-'+layout):
      level<=12?55071+level*779:Art.seedFor(level));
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
    const detail=random(Art.seedFor('queue-'+level+(layout?'-'+layout:'')));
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
        // A near-full bus may be waiting for just one isolated rider.
        if(level>=6 && ready[color]>=5 && ready[color]<40 && detail()<.36){
          cap=Math.min(stock[color],40,ready[color]+(detail()<.65?1:2));
        }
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
      const ice=lane.length && rng()<frost?Math.max(0,serial-Math.floor(rng()*4)):0;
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
    if(level===8){
      const lesson=lanes.filter(l=>l[1]?.id>=5).sort((a,b)=>a[1].id-b[1].id)[0];
      if(lesson){lesson[1].ice=5;lesson[1].hidden=false}
    }
    const state={version:4,level,name,grid,lanes,gate,dock:Array(5).fill(null),remaining:SIZE,
      tier,hints,undo,departed:0,moves:0,onRoute:true,status:'play',
      uses:{erase:1,shuffle:1,back:1,boost:1,rescue:1}};
    // Re-dealing in serial order preserves the known route. Later chapters
    // favor queues where a short-sighted driver has less room for mistakes.
    const deals=[1,1,1,2,2,3,level<=110?2:3,6][tier]+(gated?1:0);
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
    fitPairs(state,couplingCount(level),detail);
    // Some queues have two consecutive ice blocks with one shared countdown.
    // Never push the thaw time past either bus's earliest valid dispatch.
    if(level>=10&&(level%5===0||level%7===0)){
      const queue=state.lanes.filter(l=>l.length>=3 && l[1].id>=5 &&
          l[1].mate==null && l[2].mate==null)
        .sort((a,b)=>Number(!a[1].ice)-Number(!b[1].ice)||a[1].id-b[1].id)[0];
      if(queue){
        const deep=state.lanes.some((_,i)=>plan(state,i).ahead>=3);
        const threshold=Math.min(queue[1].id,level>18&&deep?3:level<=72?5:7);
        for(const b of queue.slice(1,3)){b.hidden=false;b.ice=threshold}
      }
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
        if(!b||b.ice>s.moves)continue;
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
    // A full member may have to wait. Releasing both bays is atomic, even if
    // their last passengers are collected on different turns.
    const release=(bus,index)=>{
      s.dock[index]=null;s.departed++;
      events.push({type:'out',index,bus:{...bus}});
    };
    let changed=true;
    while(changed) {
      changed=false;
      const active=Array.from(s.dock.entries()).filter(pair=>pair[1]);
      active.sort((a,b)=>(a[1].arrived??a[1].id)-(b[1].arrived??b[1].id));
      const served=new Set();
      for(const item of active){
        const [,first]=item;
        if(!first.left||served.has(first.id))continue;
        const group=first.express?[item]:active.filter(([,b])=>b.left&&!b.express&&b.color===first.color);
        const capacity=group.reduce((n,[,b])=>n+b.left,0);
        const batch=first.express
          ?s.grid.flatMap((c,i)=>c===first.color?[i]:[]).slice(0,capacity)
          :access(s,first.color,capacity);
        if(!batch.length)continue;
        changed=true;
        batch.forEach(i=>{s.grid[i]=null});
        s.remaining-=batch.length;
        // Riders appearing together split between open doors. A group can
        // collect a second wave after another color opens a fresh path.
        const seats=group.map(()=>[]);
        let turn=0;
        for(const i of batch){
          while(!group[turn][1].left)turn=(turn+1)%group.length;
          group[turn][1].left--;
          seats[turn].push(i);
          turn=(turn+1)%group.length;
        }
        for(const [j,[index,bus]] of group.entries()){
          served.add(bus.id);
          if(seats[j].length)events.push({type:'load',index,bus:{...bus},cells:seats[j],
            ...(group.length>1?{batch}:{})});
        }
        credit(s,first.color,batch.length,events);
      }
    }
    for(const [index,bus] of s.dock.entries()){
      if(!bus||bus.left)continue;
      if(bus.mate!=null){
        const other=s.dock.findIndex(b=>b?.id===bus.mate);
        if(other<0||s.dock[other].left)continue;
        release(s.dock[other],other);
      }
      release(bus,index);
    }
    s.status=!s.remaining?'won':s.uses&&obstacle(s)?'blocked':'play';
  }

  function hint(s) {
    if(s.onRoute){
      const i=s.lanes.findIndex(l=>l[0]?.id===s.moves);
      // An earlier dispatch can reserve a different bay while another bus is
      // leaving. The same order no longer guarantees two adjacent spaces.
      if(!plan(s,i).reason)return i;
    }
    const scores=choices(s).map(({i,vehicles})=>{
      const {n,capacity}=opportunity(s,vehicles);
      return {i,score:(n===capacity?400:0)+n+1/(1+vehicles[0].id)};
    });
    scores.sort((a,b)=>b.score-a.score);
    return scores[0]?.i??-1;
  }
  function uncouple(vehicles,ids){
    for(const b of vehicles)if(b && (ids.has(b.id)||ids.has(b.mate)))delete b.mate;
  }
  function refresh(s) {
    const rng=random(7527+s.moves*31+Art.seedFor(s.level));
    const pool=s.lanes.flat();
    for(const b of pool){b.ice=0;delete b.mate}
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
      const p=plan(s,arg,[],action==='boost');
      if(p.reason)return null;
      const start=slot??p.slot;
      if(!Number.isInteger(start)||p.lanes.some((_,j)=>s.dock[start+j]!==null))return null;
      const first=Math.min(...p.vehicles.map(v=>v.id));
      if(first!==s.moves || action==='boost')s.onRoute=false;
      for(const [j,lane] of p.lanes.entries()){
        const index=start+j,bus=s.lanes[lane].shift();
        bus.express=action==='boost';
        bus.arrived=s.moves+(bus.id===first?0:1);
        s.dock[index]=bus;
        events.push({type:'in',lane,index,bus:{...bus}});
      }
      s.moves+=p.lanes.length;
    }else if(action==='unlock'){
      if(s.dock.length>=6)return null;
      s.dock.push(null);
    }else if(action==='erase'){
      if(!arg || !s.grid.includes(arg))return null;
      const cells=[];
      s.grid.forEach((c,i)=>{if(c===arg){cells.push(i);s.grid[i]=null}});
      const all=[...s.lanes.flat(),...s.dock.filter(Boolean)];
      const ids=new Set(all.filter(b=>b.color===arg).map(b=>b.id));
      uncouple(all,ids);
      s.lanes=s.lanes.map(l=>l.filter(b=>b.color!==arg));
      s.dock=s.dock.map(b=>b?.color===arg?null:b);
      s.departed+=ids.size;
      s.remaining-=cells.length;
      events.push({type:'erase',cells,color:arg});
      credit(s,arg,cells.length,events);
    }else if(action==='shuffle'){
      if(s.lanes.flat().length<2)return null;
      refresh(s);
    }else if(action==='rescue'){
      if(s.status!=='blocked')return null;
      // A rescue removes the actual constraint even on a fragmented platform.
      for(const b of [...s.lanes.flat(),...s.dock.filter(Boolean)])delete b.mate;
      const stuck=s.dock.filter(b=>b?.left).slice(-3);
      for(const b of stuck){
        s.dock[s.dock.indexOf(b)]=null;
        s.lanes.reduce((x,y)=>x.length<=y.length?x:y).push(b);
      }
      for(const lane of s.lanes)if(lane.length)lane[0].ice=0;
    }else if(action==='back'){
      const b=s.dock[arg];if(!b)return null;
      // Sending back a coupled group returns its unfinished members only.
      const group=s.dock.filter(x=>x&&(x===b||x.id===b.mate));
      for(const member of group){
        delete member.mate;
        if(!member.left)continue;
        s.lanes.reduce((x,y)=>x.length<=y.length?x:y).push(member);
        s.dock[s.dock.indexOf(member)]=null;
      }
    }else return null;
    if(action in s.uses){s.uses[action]--;s.onRoute=false}
    settle(s,events);
    return events;
  }
  const game={difficulty,create,snapshot,reachable,access,plan,choices,obstacle,opportunity,rush,restore,hint,move,SIZE};
  if(typeof module!=='undefined')module.exports=game;
  else root.Game=game;
})(globalThis);
