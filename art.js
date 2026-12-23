/* Pixel scenes are made from small sprites and geometric scenery, one cell per rider. */
(function (root) {
  'use strict';
  const W = 34, H = 28;
  const palette = {
    A: ['#36dced','天蓝'], W: ['#fffaf1','白'], N: ['#32304d','深蓝'],
    R: ['#ff4853','红'], O: ['#ff902a','橙'], Y: ['#ffdc27','黄'],
    G: ['#72d936','绿'], B: ['#4276f9','蓝'], V: ['#9b54eb','紫'],
    P: ['#ff80ba','粉'], T: ['#05b79c','青绿'], C: ['#ad582c','棕']
  };
  const scenes = [
    ['彩虹独角兽', [
      '.........NY............',
      '........NYYN..NN.......',
      '........NYON.NWN.......',
      '.......NYYNNNWWNNN.....',
      '.......NONWWNWWNRRN....',
      '......NNWWWWWNNROORN...',
      '.....NWWWWWWWWNYYORN...',
      '.....NWWWWWWWWNWGYON...',
      '....NWWWWWNNWWNWBGIN...',
      '...NWWWWWNWWNWWNVBIN...',
      '..NWWWWWWWWPPWWNVBIN...',
      '..NPPNWWWWWWWWWNNVIN...',
      '..NPPPPPWWWWWWNWNIN....',
      '...NNPPPPNNWWWNWWN..NNN',
      '.....NNNNNWWWWWWWNNNRON',
      '........NWWWWWWWWWWNYYN',
      '.......NWWWWWWWWWWWWNGN',
      '.......NWWPWWWWWWPWWNBN',
      '........NWWWWWWWWWWWNVN',
      '........NWWNNWWNNWWNNN.',
      '........NPPN.NPNNPPN...',
      '........NNNN.NNNNNNN...'
    ].map(row=>row.replace(/I/g,'V'))],
    ['小熊猫的午后',[
      '..NNNN.........NNNN..',
      '.NWWWNN.NNNNN.NNWWWN.',
      '.NWCCONNOOOOONNOCCWN.',
      '.NWCOOOOOOOOOOOOOOWN.',
      '..NOOOWWOOOOOWWOOON..',
      '..NOOWWWWOOOWWWWOON..',
      '.NOOWWWOWWOWWOWwWOON.',
      '.NOCWWNCOOOOOCNWWCON.',
      '.NCWWNNCOOOOOCNNWWCN.',
      '.NCWWCCWWWWWWWCCWWCN.',
      '.NCOWWWWWNNNWWWWWOCN.',
      '..NCOWWWWWNWWWWWOCN..',
      '...NNCCWWNWNWWCCNN...',
      '....NNNCCCCCCCNNN....',
      '....NCNNOOOOONNCN.NN.',
      '...NCCNNWWWWWNNCCNOON',
      '...NNNNWWWWWWWNNNNCCN',
      '...NCNWWWWWWWWWNCNOON',
      '...NNNWWWWWWWWWNNNCCN',
      '....NNNNNNNNNNNNNNNN.'
    ].map(row=>row.toUpperCase())],
    ['星空火箭',[
      '.........NN.........',
      '........NRRN........',
      '.......NRRRRN.......',
      '......NRRRRRRN......',
      '.....NWWWWWWWWN.....',
      '.....NWWWNNWWWN.....',
      '....NWWNNBBNNWWN....',
      '....NWNBAAAABNWN....',
      '....NWNBWWAABNWN....',
      '....NWNBAAAABNWN....',
      '...RNWWNNBBNNWWNR...',
      '..RRNWWWWNNWWWWNRR..',
      '.NRRNWWWWWWWWWWNRRN.',
      '.NRRNWWWWWWWWWWNRRN.',
      'NRRRNRRRRRRRRRRNRRRN',
      'NRNNNNNNNNNNNNNNNNRN',
      'NN..NOOYYYYYYOON..NN',
      '....NOYYYYYYYYON....',
      '.....NOYYWWYYON.....',
      '......NYYWWYYN......',
      '.......NOYYON.......',
      '........NOON........',
      '.........NN.........'
    ]],
    ['草莓牛奶',[
      '...........NNNN.....',
      '.....NNN..NGGGN.....',
      '....NGGGNNGGGN......',
      '....NNGGGGGGNNNN....',
      '...NRRNNGGNNGGGNN...',
      '..NRRRRRNNRRNNNRRN..',
      '.NRRYRRRRRRRRYRRRRN.',
      'NRRRRRRRYRRRRRRRYRN.',
      'NRRRRRRRRRRRRRRRRRN.',
      'NRYRRNNRRRRRRNNRRRN.',
      'NRRRRNNRRRRRRNNRYRN.',
      '.NRPPPRRRNNRRRPPPN..',
      '.NRRRRYRRRRRRYRRRN..',
      '..NRRRRRRRRRRRRRN...',
      '...NRYRRRYRRRRYN....',
      '....NRRRRRRRRRN.....',
      '.....NNRYRRYNN......',
      '.......NNRNN........',
      '.........N..........'
    ]],
    ['海风鲸鱼',[
      '.............A.WA........',
      '............WAWAA........',
      '.........WA..AW..AA......',
      '...........A.A.A.........',
      '............AAA..........',
      '........NNNNNNNNN........',
      '......NNBBBBBBBBBNN......',
      '....NNBBBBBBBBBBBBBN.....',
      '...NBBBBBBBBBBBBBBBBN....',
      '..NBBBBBBBBBBBBBBBBBBN...',
      '..NBBBBWBBBBBBBBBBBBBN.NN',
      '.NBBBBNNBBBBBBBBBBBBBNNBN',
      '.NBBBBNNBBBBBBBBBBBBBBBBN',
      '.NBBPPBBBBBBBBNNBBBBBBBN.',
      '..NBBBBBBBNBBBNNBBBBBBN..',
      '..NWWWWWBBBWWBBBBBBBBN...',
      '...NWWWWWWWWWWWWWWWNN....',
      '....NNWWWWWWWWWWWNN......',
      '......NNNNNNNNNNN........'
    ]],
    ['橘猫列车长',[
      '...NN...........NN...',
      '..NYON.........NOYN..',
      '..NYOONNNNNNNNNOOYN..',
      '..NYNNNBBBBBBBNNNYN..',
      '..NNBBBYWYYYWYBBBNN..',
      '.NBBBBBBYYYYYBBBBBBN.',
      '.NNNNNNNNNNNNNNNNNNN.',
      '.NOOOYYYYYYYYYYYOOON.',
      '.NOYYYYYYYYYYYYYYOON.',
      '.NYYYNNYYYWYYYYNNYYN.',
      'NYYYYNNYYWWWYYYNNYYYN',
      'NYPPPYYYWWNWWYYYPPPYN',
      'NYYYYYWWWNWNWWWYYYYYN',
      '.NYYYWWWWWWWWWWWYYYN.',
      '..NNWWWWWWWWWWWWWNN..',
      '...NBBBBBRRRBBBBBN...',
      '..NWWNBBBRYRBBBNWWN..',
      '..NWWNBBBBRBBBBNWWN..',
      '...NNNNNNNNNNNNNNN...'
    ]],
    ['向日葵',[
      '.......NN..NN.......',
      '......NYYNNYYN......',
      '...NNNYYYYYYYYNNN...',
      '..NYYYYOOOOYYYYYYN..',
      '..NYYYONNNNNOYYYN...',
      '...NYONCCCCCONYYN...',
      '..NYONCCCCCCCONYYN..',
      '.NYYONCNCCCNCNOYYYN.',
      '.NYYONCCCCCCCNOYYYN.',
      '...NYONCNNNCNOYYN...',
      '..NYYYONNNNNOYYYYN..',
      '..NYYYYOOOOYYYYYYN..',
      '...NNNYYYNNYYYNNN...',
      '......NNNGGNNN......',
      '...NNNN.NGGN.NNNN...',
      '...NGGGNNGGNNGGGN...',
      '....NGGGNGGNGGGN....',
      '.....NNGGGGGGNN.....',
      '.......NNGGNN.......',
      '........NGGN........',
      '........NNNN........'
    ]],
    ['魔法蘑菇',[
      '.......NNNNNN.......',
      '.....NNRRWWRRNN.....',
      '....NRRRWWWWRRRN....',
      '...NRRRRWWWWRRRRN...',
      '..NWWRRRRWWRRRRWWN..',
      '.NWWWWRRRRRRRRWWWWN.',
      '.NWWWWRRWWWWRRWWWWN.',
      'NRRWWRRWWWWWWRRWWRRN',
      'NRRRRRRWWWWWWRRRRRRN',
      'NRRRRRRRWWWWRRRRRRRN',
      '.NNNNNNNNNNNNNNNNNN.',
      '....NWWWWWWWWWWN....',
      '...NWWWNWWWWNWWWN...',
      '...NWWWNWWWWNWWWN...',
      '...NWPPWWNNWWPPWN...',
      '....NWWWWWWWWWWN....',
      '.....NNNNNNNNNN.....'
    ]],
    ['冰淇淋山',[
      '..........NN........',
      '.........NGNN.......',
      '........NRRRRN......',
      '.......NRWRRRN......',
      '.......NNNNNNN......',
      '.....NNPPPPPPPNN....',
      '....NPPWWPPPPPPPN...',
      '...NPPWPPPPPPPPPPN..',
      '...NPPPPPPPPPPPPPN..',
      '..NWWPPWWPPPWWPPWWN.',
      '..NWNNWWWNNWWWNNWWN.',
      '..NWNNWWWWWWWWNNWWN.',
      '...NWWWNWWWWNWWWWN..',
      '....NONNNNNNNNNON...',
      '....NOYYOYYOYYOON...',
      '.....NOOYYOYYOON....',
      '.....NOYYOYYOYYN....',
      '......NOOYYOYON.....',
      '.......NOYYOON......',
      '.......NOOYON.......',
      '........NOON........',
      '.........NN.........'
    ]],
    ['水晶蝴蝶',[
      'NNNN..............NNNN',
      'NPPPN...N....N...NPPPN',
      'NPVVNN...N..N...NNVVPN',
      'NPVBBBN..NNNN..NBBBVPN',
      '.NVBWBBN.NYYN.NBBW BVN.'.replace(' ',''),
      '.NPVBABBNNYYNNBBABVPN.',
      '..NPVBBBNNYYNNBBBVPN..',
      '...NNPVVNNYYNNVVPNN...',
      '....NNNNNNYYNNNNNN....',
      '...NPPVVNNYYNNVVPPN...',
      '..NPVAABNNYYNNBAAVPN..',
      '..NPVABBNNYYNNBBAVPN..',
      '..NPVBBN.NNNN.NBBVPN..',
      '...NPPN........NPPN...',
      '....NN..........NN....'
    ]],
    ['阿柴出游',[
      '...NN..........NN...',
      '..NOON........NOON..',
      '..NYOONNNNNNNNOOYN..',
      '..NYYOOOOOOOOOOYYN..',
      '..NOOOOWOOOOOWOOON..',
      '.NOOOOWWOOOOWWOOOON.',
      '.NOOOOOOOOOOOOOOOON.',
      'NOOOONNOOOO OONNOOOON'.replace(' ',''),
      'NOOOONNOOWWOONNOOOON',
      'NWWOOOOWWWWWWOOOOWWN',
      'NWWWOWWWNNNNWWWOWWWN',
      '.NWWWWWWWNNWWWWWWWN.',
      '..NWWWWNWWWWNWWWWN..',
      '...NNWWWNNNNWWWNN...',
      '....NRRRRYYRRRRN....',
      '....NOOWWYYWWOON....',
      '...NOOOWWWWWWOOON...',
      '...NWWWNWWWWNWWWN...',
      '...NNNNNNNNNNNNNN...'
    ]],
    ['日落城堡',[
      '..........RRRR........',
      '..........NRR.........',
      '..........N...........',
      '.........NBN..........',
      '........NBBBN.........',
      '...R...NBBBBBN...R....',
      '...N..NBBBBBBBN..N....',
      '..NBN.NNNNNNNNN.NBN...',
      '.NBBBN.NWWWWWN.NBBBN..',
      'NBBBBBNNWNNNWNNBBBBBN.',
      'NNNNNNNNWNWNWNNNNNNNN.',
      '.NWWWNNWWWWWWWNNWWWN..',
      '.NWNWNNNNNNNNNNNWNWN..',
      '.NWWWNWWWWWWWWWNWWWN..',
      '.NWWWNWWWNNNWWWNWWWN..',
      '.NWWWNWWNCCCNWWNWWWN..',
      '.NWNWNWWNCCCNWWNWNWN..',
      '.NWWWNWWNCYCNWWNWWWN..',
      'NNNNNNNNNNNNNNNNNNNNN.'
    ]]
  ];

  const extras=typeof module!=='undefined'?require('./extras.js'):root.PixelExtras;
  scenes.push(...extras);

  function seedFor(level) {
    let n=2166136261;
    for(const d of String(level))n=Math.imul(n^d.charCodeAt(0),16777619);
    return n>>>0;
  }
  function scene(level) {
    const chapter=Math.floor((level-1)/scenes.length), tour=Math.floor((level-1)/12);
    let seed=seedFor(level);
    const roll=max=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed*max/4294967296)};
    // Permute the full set of motifs in each new chapter without repeating a motif within it.
    const order=Array.from({length:scenes.length},(_,i)=>i);
    let deck=seedFor(chapter);
    if(chapter)for(let i=order.length-1;i>0;i--){
      deck=(Math.imul(deck,1664525)+1013904223)>>>0;
      const j=deck%(i+1);
      [order[i],order[j]]=[order[j],order[i]];
    }
    if(chapter===1){const u=order.indexOf(0);[order[u],order[53]]=[order[53],order[u]]}
    const number=order[(level-1)%scenes.length];
    const [name, sprite]=scenes[number];
    const night=[2,46,57,55,58].includes(number) || (chapter>0 && number!==0 && roll(7)===0);
    const sky=night?'V':(tour && number!==0?'AABPT'[roll(5)]:['A','A','B','P','A','A','A','B','A','P','A','P'][number]);
    const grid=Array(W*H).fill(sky);
    function put(x,y,c) {
      if(x>=0 && x<W && y>=0 && y<H) grid[y*W+x]=c;
    }
    function stamp(x,y,rows) {
      rows.forEach((row,j)=>[...row].forEach((c,i)=>{if(c!=='.')put(x+i,y+j,c)}));
    }
    function star(x,y,c) {stamp(x,y,['.'+c+'.',c+c+c,'.'+c+'.']);}
    function cloud(x,y) {stamp(x,y,['...WWW...','..WWWWW..','WWWWWWWWW']);}
    if(night) {
      for(let x=0;x<W;x++){
        const band=16+Math.round(1.8*Math.cos((x+tour%8)/4));
        for(let y=band;y<H;y++)
          put(x,y,y>H-4+Math.round(Math.sin(x/3)*2)?'A':'B');
      }
      for(let i=0;i<32;i++) put(roll(W),roll(H),'W');
      stamp(23+roll(5),roll(4),['..YYY.','.YYY..','YYY...','YYY...','YYYY.Y','.YYYYY','..YYY.']);
    } else {
      if(number===0 || number===9 || number===11 || (tour && roll(4)===1)) {
        const cx=tour?13+roll(8):16, cy=tour?14+roll(4):15;
        for(let y=0;y<14;y++) for(let x=0;x<W;x++){
          const band=Math.floor(Math.hypot(x-cx,y-cy))-8;
          if(band>=0 && band<6)put(x,y,'VBGYOR'[band]);
        }
      }
      stamp(27,0,['..Y..Y.','..OYYO.','YOYYYYO','.OYYYYO','..OYYO.','..Y..Y.']);
      cloud(-2,tour?roll(6):3); cloud(tour?22+roll(6):23,tour?5+roll(5):7);
      cloud(-3,tour?10+roll(7):12); cloud(30,tour?13+roll(7):15);
      if(number!==4){
        const phase=tour?roll(30):0, tide=tour?roll(4):0;
        const hill=tour?['GT','TG','OY','VG','GB','GP'][roll(6)]:'GT';
        for(let x=0;x<W;x++){
          const h=H-3-tide-Math.round(Math.cos((x+phase)/5)*1.3);
          for(let y=h;y<H;y++)put(x,y,y>H-2?hill[1]:hill[0]);
          if(level!==1 && (x<4 || x>W-6))put(x,H-1,hill[0]);
        }
        for(const x of [tour?roll(5):3,tour?27+roll(5):28]){
          const petal=tour?'PRWY'[roll(4)]:'P';
          stamp(x,23-tide,['.'+petal+'.',petal+'Y'+petal,'.T.']);
        }
      }else{
        for(let y=21;y<H;y++)for(let x=0;x<W;x++)put(x,y,y>24?'B':(y===21 && x%5<3?'W':'T'));
      }
    }
    star(tour?roll(5):3,tour?roll(9):8,'Y');
    star(tour?27+roll(5):28,tour?9+roll(10):11,'W');
    star(1,tour?13+roll(7):18,'W');
    if(number>=12 && !night){
      const setting=number>=48&&number<=51?1:(number+chapter)%6;
      if(setting===1){
        for(let y=0;y<H;y++)for(let x=0;x<W;x++)put(x,y,y<3?'W':y<9?'A':y<23?'B':'T');
        for(let i=0;i<10;i++){
          const x=roll(33),y=roll(22)+4;
          stamp(x,y,['.W','WA']);
        }
        for(const x of [1,5,28,31])stamp(x,H-6-roll(3),['.G.','GG.','.GG','GG.','.G.','.G.']);
      }else if(setting===2){
        for(const x of [0,5,23,28])stamp(x,16+roll(4),['..G..','.GGG.','GGGGG','.GTG.','GGTGG','..C..','..C..']);
      }else if(setting===3){
        for(let x=0;x<W;x++){
          for(let y=0;y<8;y++)put(x,y,'VVPPRROO'[y]);
          put(x,H-2-(x%4<2?1:0),'W');
        }
        cloud(0,3);cloud(22,5);
      }else if(setting===4){
        for(let x=0;x<W;x+=5){
          const y=H-6-roll(7);const c='VBT'[roll(3)];
          for(let h=y;h<H-2;h++)for(let j=0;j<4;j++)
            put(x+j,h,j%2&&h%2?'Y':c);
        }
      }else if(setting===5){
        for(let x=0;x<W;x++){
          for(let y=H-9+Math.round(2*Math.sin(x/2));y<H;y++)put(x,y,y>H-5?'W':'A');
          if(x%3===0)put(x,roll(16),'W');
        }
      }
    }
    const sw=Math.max(...sprite.map(r=>r.length));
    const x0=Math.floor((W-sw)/2)+(tour?roll(7)-3:0);
    const y0=Math.max(1,H-sprite.length-(number===0?2:3)-(tour?roll(3):0));
    stamp(x0,y0,sprite);
    if (tour && roll(2)===1) {
      for(let y=0;y<H;y++)grid.splice(y*W,W,...grid.slice(y*W,y*W+W).reverse());
    }
    const swaps=chapter && number!==0?['RB','AV','PT','YO','GB','PR','TA','VB','AP'][roll(9)]:'';
    if(swaps)grid.forEach((c,i)=>{if(swaps.includes(c))grid[i]=c===swaps[0]?swaps[1]:swaps[0]});
    return {name, grid};
  }
  const art={W,H,palette,scene,seedFor,themeCount:scenes.length};
  if(typeof module!=='undefined') module.exports=art;
  else root.Art=art;
})(globalThis);
