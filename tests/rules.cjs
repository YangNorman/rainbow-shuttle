const assert=require('node:assert/strict');
const Art=require('../art.js');
const G=require('../engine.js');
function invariant(s) {
  let total=0;
  const counts={};
  if(s.gate){
    assert(s.gate.left>=0 && s.gate.left<=s.gate.goal);
    assert(s.gate.left<=s.grid.filter(c=>c===s.gate.color).length);
  }
  for(const c of s.grid)if(c){assert(Art.palette[c]);counts[c]=(counts[c]||0)+1;total++}
  const ids=new Set();
  for(const b of [...s.lanes.flat(),...s.dock.filter(Boolean)]){
    assert(!ids.has(b.id)); ids.add(b.id);
    assert(b.left>=0 && b.left<=b.cap);
    if(b.left===0)assert(b.mate!=null&&s.dock.includes(b));
    if(b.mate!=null){
      const at=s.dock.indexOf(b);
      const pool=at<0?s.lanes.flat():s.dock;
      const other=pool.findIndex(x=>x?.id===b.mate);
      assert(other>=0&&pool[other].mate===b.id);
      if(at>=0)assert(Math.abs(at-other)===1 && (b.left||pool[other].left));
    }
    counts[b.color]=(counts[b.color]||0)-b.left;
  }
  if(s.remaining)assert.equal(s.status==='play',G.choices(s).length>0);
  assert.equal(total,s.remaining);
  assert(Object.values(counts).every(v=>v===0));
}
function next(s) {
  const id=Math.min(...s.lanes.map(l=>l[0]?.id??Infinity));
  return s.lanes.findIndex(l=>l[0]?.id===id);
}
let moves=0,blocks=0,assisted=0;
const grids=new Set();
for(let start of [1,61,121]){
  const names=new Set(Array.from({length:60},(_,i)=>Art.scene(start+i).name));
  assert.equal(names.size,60);
}
assert.equal(Art.scene(114).name,'彩虹独角兽');
const levels=[...Array.from({length:Number(process.argv[2]||120)},(_,i)=>i+1),99999,99999999,1234567890123];
for(const level of levels) {
  let s=G.create(level);
  grids.add(s.grid.join(''));
  const start=G.snapshot(s);
  assert.deepEqual(G.create(level),start);
  if(level>=10 && (level%5===0||level%12===0))assert(s.gate && s.gate.left>0,'Missing gate at '+level);
  if(level===4)assert(s.lanes.some(lane=>lane[1]?.hidden));
  if([6,7,10,20,50].includes(level))assert(s.lanes.flat().some(b=>b.mate!=null),'No pair at '+level);
  if(level===8)assert(s.lanes.some(l=>l[1]?.ice===5),'Missing ice lesson');
  if([10,20,50].includes(level))assert(s.lanes.some(l=>l[1]?.ice>0&&l[1].ice===l[2]?.ice),'Missing double ice');
  invariant(s);
  while(s.status==='play'){
    const index=next(s);
    const closed=s.gate?.left>0,events=G.move(s,'dispatch',index);
    assert(events,'Plan failed in '+level);
    let barrier=closed;
    for(const e of events){
      if(e.type==='opened'){assert(barrier);barrier=false}
      if(barrier && e.type==='load')assert(e.cells.every(i=>i>=s.gate.row*Art.W));
    }
    assert.equal(barrier,s.gate?.left>0);
    assert(s.dock.filter(Boolean).length<=G.difficulty(level).pressure);
    invariant(s);
  }
  assert.equal(s.status,'won','Level '+level);
  assert.equal(s.remaining,0);
  assert(start.remaining===G.SIZE);
  assert.equal(start.lanes.flat().length,s.moves);
  moves+=s.moves;
  s=G.snapshot(start);
  while(s.status==='play' && s.moves<100){
    const i=G.hint(s);
    assert(G.move(s,'dispatch',i));
    invariant(s);
  }
  if(s.status==='won')assisted++;
  s=G.snapshot(start);
  for(let step=0;step<100 && s.status==='play';step++){
    const bad=G.choices(s).map(({i,vehicles})=>({i,n:G.opportunity(s,vehicles).n})).sort((a,b)=>a.n-b.n);
    assert(G.move(s,'dispatch',bad[0].i));
    invariant(s);
  }
  if(s.status==='blocked'){
    blocks++;
    const copy=G.snapshot(s);
    assert(G.move(copy,'rescue'));
    assert.equal(copy.status,'play');
    assert.equal(G.move(copy,'rescue'),null);
    invariant(copy);
    assert(G.move(s,'unlock'));
    assert.equal(s.dock.length,6);
    assert.equal(G.move(s,'unlock'),null);
    if(s.dock.some(Boolean))assert(G.move(s,'back',s.dock.findIndex(Boolean)));
    invariant(s);
  }
  if(start.gate){
    const eraser=G.snapshot(start);
    const removed=G.move(eraser,'erase',start.gate.color);
    assert.equal(eraser.gate.left,0);
    assert.equal(removed.filter(e=>e.type==='opened').length,1);
    assert(start.gate.left>0);
    invariant(eraser);
  }
  s=G.snapshot(start);
  assert(G.move(s,'shuffle'));
  assert.equal(G.move(s,'shuffle'),null);
  assert(G.move(s,'boost',0));
  assert(G.move(s,'erase',s.grid.find(Boolean)));
  invariant(s);
}
assert.equal(grids.size,levels.length);
assert.equal(assisted,levels.length);
assert(blocks>0);
console.log({uniqueBoards:grids.size,solved:levels.length,moves,referenceRouteWins:assisted,deadlocksTested:blocks});
