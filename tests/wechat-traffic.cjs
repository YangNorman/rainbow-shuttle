'use strict';
// Frame-by-frame stress checks on the packaged WeChat engine and timeline.
// This does not depend on a browser or real-time timers.
const assert=require('node:assert/strict');
const root='../output/wechat/RainbowShuttle/';
const G=require(root+'engine.js'),web=require('../engine.js');
const {Traffic,walk}=require(root+'traffic.js');
let seed=70383,departures=0,seated=0,pairs=0,completed=0,gridlocks=0,parallel=0,frames=0;
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
function check(level,reference){
  const s=G.create(level);assert.deepEqual(s,web.create(level));
  let now=0,previous=0,gate=s.gate?.left||0;
  const tf=new Traffic({pulse(type){assert(['light','heavy'].includes(type))},play(){}});
  function tick(){
    const dt=15+Math.floor(random()*55);now+=dt;frames++;
    tf.tick(dt,random()<.1?2:1,now);
    const riders=new Map();
    for(const p of tf.people){
      const car=tf.cars.get(p.index);
      assert(car&&car.bus.color===p.c);
      riders.set(p.index,(riders.get(p.index)||0)+1);
      if(p.start<=tf.time){
        const q=walk(p,tf.time);
        assert([q.x,q.y,q.w,q.dx,q.dy].every(Number.isFinite));
        assert(q.w>=0);
      }
    }
    for(const [i,c] of tf.cars){
      const bus=s.dock[i];if(bus)assert.equal(bus.id,c.bus.id);
      assert.equal(c.bus.left,(bus?bus.left:0)+(riders.get(i)||0));
      const p=tf.pose(c);
      assert([p.x,p.y,p.size,p.angle,p.alpha].every(Number.isFinite));
    }
    assert.equal(tf.pendingKeys,tf.people.filter(p=>p.key).length);
    const left=(s.gate?.left||0)+tf.pendingKeys;
    assert(left<=gate&&left>=0);gate=left;
    const aboard=G.SIZE-s.remaining-tf.people.length;
    assert(aboard>=previous&&aboard<=G.SIZE);
    seated+=aboard-previous;previous=aboard;
  }
  while(s.status==='play'){
    const pick=()=>{
      const held=tf.held(s);
      const choices=G.choices(s).map(d=>({...d,...G.plan(s,d.i,held)})).filter(d=>!d.reason);
      const hint=G.hint(s);
      assert(!G.plan(s,hint).reason,'the suggested bus must be playable');
      if(reference){
        // Reference wins assume the first free bay. Wait for any departing bus
        // there. Independent trials below are deliberately free to skip bays.
        return choices.find(d=>d.lanes.includes(hint)&&d.slot===G.plan(s,hint).slot);
      }
      return choices.map(d=>{
        const {n,capacity}=G.opportunity(s,d.vehicles);
        return {...d,score:random()+(n===capacity?2:n?1:0)};
      }).sort((a,b)=>b.score-a.score)[0];
    };
    let p=pick();
    while(!p&&tf.busy){tick();p=pick()}
    assert(p,'a valid dispatch must exist on level '+level);
    if(tf.busy)parallel++;
    const before=G.snapshot(s), events=G.move(s,'dispatch',p.i,p.slot);
    assert(events);
    departures+=p.lanes.length;if(p.lanes.length===2)pairs++;
    tf.add(before,s,events);
    assert.equal(G.SIZE-s.remaining-tf.people.length,previous);
    const count=Math.ceil(random()*21);
    for(let i=0;i<count&&tf.busy;i++)tick();
  }
  while(tf.busy)tick();
  assert.equal(previous,G.SIZE-s.remaining);
  assert.equal(gate,s.gate?.left||0);
  if(reference)assert.equal(s.status,'won');
  if(s.status==='won')completed++;else gridlocks++;
}
const split=G.create(6);
for(let j=0;split.moves<16&&j<16;j++)assert(G.move(split,'dispatch',G.hint(split)));
const waiting=split.dock.filter(Boolean);
assert.equal(waiting.length,3);
split.dock=[null,waiting[0],waiting[1],null,waiting[2]];
const lead=split.lanes.findIndex(l=>l[0]?.id===split.moves);
assert.equal(G.plan(split,lead).reason,'pairSpace');
assert(!G.plan(split,G.hint(split)).reason);
for(const n of [1,4,6,7,8,10,12,20,30,50,60,100,114,120,151,185,250,500,1000,8008,9999999])check(n,true);
for(const n of [10,20,50])for(let j=0;j<14;j++)check(n,false);
assert(parallel>100&&pairs>10&&gridlocks>0);
console.log(JSON.stringify({completed,gridlocks,departures,seated,pairs,parallel,frames}));
