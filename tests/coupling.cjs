// Small original boards cover edge conditions without a level walk-through.
const assert=require('node:assert/strict');
const G=require('../engine.js');
const cell=(row,column)=>G.SIZE-(row+1)*34+column;
function bus(id,color,cap,mate,ice=0){
  return {id,color,left:cap,cap,ice,...(mate==null?{}:{mate})};
}
function board(){
  // The blue bus needs the red one to expose its last rider.
  const grid=Array(G.SIZE).fill('R');
  grid[cell(0,1)]='B';grid[cell(1,14)]='B';grid[cell(0,2)]='G';
  const rest=G.SIZE-3;
  return {version:4,level:17,grid,remaining:G.SIZE,moves:0,departed:0,status:'play',
    lanes:[[bus(0,'G',1,1)],[bus(1,'B',2,0)],[bus(2,'R',rest,null,2)]],
    dock:Array(5).fill(null),uses:{boost:1,erase:1,back:1,shuffle:1,rescue:1}};
}
function blocked(s,i,reason){
  const old=G.snapshot(s);
  assert.equal(G.plan(s,i).reason,reason);
  assert.equal(G.move(s,'dispatch',i),null);
  assert.deepEqual(G.snapshot(s),old);
}
for(const lane of [0,1]){
  const s=board();
  blocked(s,2,'ice');
  const occupied=[false,true,false,false,false];
  assert.equal(G.plan(s,lane,occupied).slot,2);
  assert.equal(G.plan(s,lane,[false,true,false,true,false]).reason,'pairSpace');
  const old=G.snapshot(s);
  const e=G.move(s,'dispatch',lane,2);
  assert.deepEqual(e.filter(x=>x.type==='in').map(x=>x.index),[2,3]);
  assert.equal(s.moves,2);
  assert.equal(s.departed,0);
  assert.equal(s.dock[2].left,0);
  assert.equal(s.dock[3].left,1);
  assert.equal(s.status,'play','sending two vehicles thaws the third before either leaves');
  assert.equal(old.lanes[1][0].left,2);
  assert.equal(G.plan(s,2).slot,0);
  const exits=G.move(s,'dispatch',2).filter(x=>x.type==='out');
  assert.equal(exits.length,3);assert.equal(s.departed,3);
  assert.equal(s.status,'won');assert.equal(s.remaining,0);
  assert(s.dock.every(b=>!b));
}
{
  const s=board();
  s.lanes[1].unshift(bus(3,'Y',1));
  blocked(s,0,'behind');
  assert.equal(G.move(s,'boost',0),null,'no bypass for the rear bus');
  assert.equal(s.uses.boost,1);
  s.lanes[1].shift();
  const single=i=>bus(20+i,'Y',1);
  s.dock=[null,single(1),null,single(2),null];
  blocked(s,1,'pairSpace');assert.equal(G.obstacle(s),'pairSpace');
  G.move(s,'unlock');assert.equal(G.plan(s,1).slot,4);
  s.dock=[single(1),single(2),null,single(3),single(4),single(5)];
  blocked(s,0,'pairSpace');
  s.dock=[null,null,null,null,null];assert.equal(G.move(s,'dispatch',0,4),null);
}
for(const action of ['erase','boost','back','shuffle']){
  const s=board();
  if(action==='boost'){
    G.move(s,'boost',1);assert.equal(s.departed,2);
    assert(s.dock.every(b=>!b));assert.equal(s.uses.boost,0);
  }else if(action==='shuffle'){
    G.move(s,'shuffle');assert(s.lanes.flat().every(b=>b.mate==null&&b.ice===0));
  }else{
    G.move(s,'dispatch',0);
    const events=G.move(s,action,action==='erase'?'B':0);
    assert(s.dock.every(b=>!b));
    assert(s.lanes.flat().every(b=>b.mate==null&&b.left>0));
    assert.equal(events.filter(x=>x.type==='out').length,1);
    if(action==='back')assert.equal(s.lanes.flat().find(x=>x.id===1).left,1);
    assert(G.move(s,'dispatch',2));
    if(action==='back')G.move(s,'dispatch',s.lanes.findIndex(l=>l.length));
    assert.equal(s.status,'won');
  }
}
{
  const s=board();
  G.move(s,'erase','G');assert.equal(s.lanes[1][0].mate,undefined);
  assert.equal(G.plan(s,1).vehicles.length,1);
  s.version=undefined;s.moves=3;s.departed=1;
  G.restore(s);assert.equal(s.lanes[2][0].ice,4);
  G.restore(s);assert.equal(s.lanes[2][0].ice,4);
}
{
  // Two blue vehicles wait, then a newly opened strip exposes four riders.
  const s=board();s.grid.fill('R');
  for(let i=0;i<4;i++)s.grid[cell(1,6+i)]='B';
  for(let i=0;i<4;i++)s.grid[cell(5,12+i)]='B';
  s.lanes=[[bus(0,'B',4)],[bus(1,'B',4)],[bus(2,'R',34)],[bus(3,'R',G.SIZE-42)]];
  G.move(s,'dispatch',0);G.move(s,'dispatch',1);
  const e=G.move(s,'dispatch',2);
  const waves=e.filter(x=>x.type==='load'&&x.bus.color==='B');
  assert.deepEqual(waves.map(x=>x.cells.length),[2,2]);
  assert.equal(new Set(waves.flatMap(x=>x.cells)).size,4);
  assert.equal(s.dock[0].left,2);assert.equal(s.dock[1].left,2);
  G.move(s,'dispatch',3);assert.equal(s.status,'won');
}
{
  const s=G.create(50),p=G.plan(s,1);
  assert.equal(p.reason,'behind');
  assert.equal(p.ahead,s.lanes[p.other].findIndex(b=>b.id===s.lanes[1][0].mate));
}
console.log('Pair readiness, occupancy, shared exit, parallel boarding, dispatch-based ice, tools and migration passed.');
