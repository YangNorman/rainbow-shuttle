// Independent policy check. Never reads the generator's dispatch IDs or its hints.
// At ties a driver picks a random eligible lane. No extra bay, rescue or powers.
const Game=require('../engine.js');
const bands=[[1,3],[4,8],[9,18],[19,36],[37,72],[73,150],[151,210]];
function trial(start,seed){
  let s=Game.snapshot(start),turns=0,peak=0,oneLeft=0,peakWait=0;
  function next(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
  while(s.status==='play'){
    const eligible=[];
    for(const [i,queue] of s.lanes.entries()){
      const b=queue[0];if(!b||b.ice>s.departed)continue;
      const reach=Game.access?Game.access(s,b.color,b.left):Game.reachable(s.grid,b.color,b.left);
      const value=reach.length===b.left?2:reach.length?1:0;
      eligible.push({index:i,score:value+next()});
    }
    const best=eligible.sort((a,b)=>b.score-a.score)[0];
    if(!best||!Game.move(s,'dispatch',best.index))throw Error('No move at '+s.level);
    const waiting=s.dock.filter(Boolean);
    peak=Math.max(peak,Math.min(waiting.length,4));
    if(waiting.length===4)oneLeft++;
    for(const b of waiting)peakWait=Math.max(peakWait,s.moves-b.arrived);
    turns++;
  }
  return {win:s.status==='won',turns,peak,oneLeft,peakWait};
}
const cache=new Map();
function sample(a,b,n){
  let trials=0,peak=0,wait=0,one=0,wins=0;
  for(let l=a;l<=b;l++){
    if(!cache.has(l))cache.set(l,Game.create(l));
    for(let j=0;j<n;j++){
      const result=trial(cache.get(l),Math.imul(l,472373)+Math.imul(j,163093));
      trials++;wins+=Number(result.win);peak+=result.peak;one+=result.oneLeft;wait+=result.peakWait;
    }
  }
  const avg=n=>+(n/trials).toFixed(2);
  return {levels:a===b?a:a+'-'+b,trials,winPct:avg(100*wins),meanMaxWait:avg(wait),meanPeakOccupied:avg(peak),meanLastSlotTurns:avg(one)};
}
const summary=[...bands.map(([a,b])=>sample(a,b,Number(process.argv[2]||16))),...[10,20,50].map(l=>sample(l,l,96))];
console.log(JSON.stringify(summary));
