// Pick starting deals, not winning routes. Each pilot sees available moves
// and reachable rider counts only. The holdout in pressure.cjs has other seeds.
const G=require('../engine.js');
function pilot(initial,seed){
  const s=G.snapshot(initial);
  function random(){seed=(Math.imul(seed,22695477)+1)>>>0;return seed/4294967296}
  while(s.status==='play'){
    let best=-1,take=-1;
    for(const {i,vehicles} of G.choices(s)){
      const {n,capacity}=G.opportunity(s,vehicles);
      const score=(n===capacity?2:n?1:0)+random();
      if(score>best){best=score;take=i}
    }
    if(!G.move(s,'dispatch',take))throw Error('Empty decision at '+s.level);
  }
  return Number(s.status==='won');
}
function choose(level){
  const focus=[6,7,8,10,20,50].includes(level);
  const target=level<9 ? .91 : level<=18 ? (focus ? .81 : .755) :
    level<=36 ? (focus ? .71 : .69) : .62;
  const landmark=level%5===0||level%12===0;
  const lesson=level===6;
  const aim=target-(landmark ? .04 : 0)+(level%7-3)*.011;
  const n=focus?56:64;
  let best;
  for(let layout=0;layout<(focus?40:18);layout++){
    const s=G.create(level,layout);
    const front=s.lanes.map(l=>l[0]);
    const visible=front.some(b=>b?.mate!=null&&s.lanes.some(l=>l[1]?.id===b.mate));
    const pairs=s.lanes.flat().filter(b=>b.mate!=null).length/2;
    if(lesson&&(!visible||pairs<2))continue;
    if(level===8&&!s.lanes.some(l=>l[1]?.ice===5))continue;
    if(focus&&level!==8&&pairs<1)continue;
    let wins=0;
    for(let j=0;j<n;j++)wins+=pilot(s,124333+Math.imul(947,j)+Math.imul(level,773737));
    const ratio=wins/n;
    const penalty=G.choices(s).length<=1 ? .2 : 0;
    const loss=Math.abs(aim-ratio)+penalty+(!visible&&[7,10].includes(level) ? .06 : 0);
    if(!best||loss<best.loss)best={level,layout,ratio,loss,pairs,visible};
    if(loss<.023)break;
  }
  if(!best)throw Error('No viable starting deal at '+level);
  return best;
}
const keys=[];
for(let level=6;level<=60;level++){
  const d=choose(level);
  console.log(level,d.layout,Math.round(d.ratio*100),d.pairs,d.visible);
  keys.push(d.layout);
}
console.log(JSON.stringify(keys));
