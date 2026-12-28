// A repeatable comparison of short-sighted play, without hints, undo, or boosts.
// Keep the random stream and the strategy fixed when comparing versions.
const G = require('../engine.js');
let seed = 7891;
function random(){
  seed = (Math.imul(1664525,seed)+1013904223) >>> 0;
  return seed/4294967296;
}

function choose(s,blind){
  const pool=G.choices(s).map(p=>({...p,tie:random()}));
  for(const opt of pool){
    const {n,capacity}=G.opportunity(s,opt.vehicles);
    opt.score=blind?0:n===capacity?2:n?1:0;
  }
  pool.sort((a,b)=>b.score-a.score||b.tie-a.tie);
  return pool[0].i;
}

const bands=[[1,3],[4,8],[9,18],[19,36],[37,72],[73,150],[151,210]];
const report=[];
for(const [a,b] of bands){
  let peakSum=0, waiting=0, moves=0, taps=0, greedy=0, blind=0;
  const size=b-a+1;
  for(let level=a;level<=b;level++){
    const initial=G.create(level);
    let peak=0;
    for(let trial=0;trial<12;trial++){
      const s=G.snapshot(initial);
      while(s.status==='play'){
        const lane=trial===0?G.hint(s):choose(s,trial>8);
        if(!G.move(s,'dispatch',lane))throw Error('Invalid move at '+level);
        if(trial===0){
          const used=s.dock.filter(Boolean).length;
          peak=Math.max(peak,used);
          if(used)waiting++;
          taps++;
        }
      }
      if(trial===0 && s.status!=='won')throw Error('Broken route at '+level);
      if(trial>0 && s.status==='won'){
        if(trial<=8)greedy++;
        else blind++;
      }
    }
    moves+=initial.lanes.flat().length;
    peakSum+=peak;
  }
  report.push({from:a,to:b,avgBuses:(moves/size).toFixed(2),avgDecisions:(taps/size).toFixed(2),
    avgPeakWaiting:(peakSum/size).toFixed(2),avgTurnsWaiting:(waiting/size).toFixed(2),
    greedyWinPct:(100*greedy/(size*8)).toFixed(2),randomWinPct:(100*blind/(size*3)).toFixed(2)});
}
console.table(report);
