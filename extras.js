/* An original set of pixel sprites. Each drawing becomes real passenger cells. */
(function(root){
'use strict';
const sprites=[];
let a;
function dot(x,y,c){
  if(x>=0&&x<29&&y>=0&&y<26)a[y][x]=c;
}
function rect(x,y,w,h,c){
  for(let i=x;i<x+w;i++)for(let j=y;j<y+h;j++)dot(i,j,c);
}
function disk(x,y,w,h,c){
  for(let i=Math.ceil(x-w);i<=x+w;i++)for(let j=Math.ceil(y-h);j<=y+h;j++)
    if(((i-x)/w)**2+((j-y)/h)**2<=1.001)dot(i,j,c);
}
function line(x,y,u,v,c,w=1){
  const n=Math.max(Math.abs(x-u),Math.abs(y-v),1);
  for(let i=0;i<=n;i++)rect(Math.round(x+(u-x)*i/n),Math.round(y+(v-y)*i/n),w,w,c);
}
function poly(c,...p){
  for(let y=0;y<26;y++)for(let x=0;x<29;x++){
    let on=false;
    for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
      if((p[i+1]>y)!==(p[j+1]>y)&&x<(p[j]-p[i])*(y-p[i+1])/(p[j+1]-p[i+1])+p[i])on=!on;
    }
    if(on)dot(x,y,c);
  }
  for(let i=0;i<p.length;i+=2)line(p[i],p[i+1],p[(i+2)%p.length],p[(i+3)%p.length],c);
}
function pair(fn,x=6){fn(14-x,-1);fn(14+x,1)}
function eyes(y,d=4){
  pair((x,k)=>{rect(x,y,2,3,'N');dot(x,y,'W');rect(x+(k<0?-2:1),y+3,3,1,'P')},d);
}
function smile(y){
  rect(13,y+1,3,1,'N');dot(12,y,'N');dot(16,y,'N');
}
function shine(x,y){rect(x,y,3,1,'W');rect(x-1,y+1,1,2,'W')}
function wheel(x,y){disk(x,y,3,3,'N');disk(x,y,1,1,'W')}
function leaf(x,y){
  line(x,y,x+2,y-3,'C',2);disk(x-1,y-2,3,1.7,'G');line(x-3,y-3,x,y-2,'T');
}
function make(name,fn){
  a=Array.from({length:26},()=>Array(29).fill('.'));fn();
  const filled=a.map(row=>row.slice());
  for(let y=0;y<26;y++)for(let x=0;x<29;x++){
    if(filled[y][x]!=='.')continue;
    if([[1,0],[-1,0],[0,1],[0,-1]].some(([u,v])=>filled[y+v]?.[x+u]&&filled[y+v][x+u]!=='.'))dot(x,y,'N');
  }
  const rows=a.map(row=>row.join('')).filter(r=>/[^.]/.test(r));
  const begin=Math.min(...rows.map(r=>r.search(/[^.]/)));
  const end=Math.max(...rows.map(r=>r.replace(/\.+$/,'').length));
  sprites.push([name,rows.map(r=>r.slice(begin,end))]);
}
function head(c){disk(14,14,10,8,c)}
function snout(c='W'){
  disk(14,17,5,3,c);rect(13,15,3,2,'N');dot(14,17,'N');rect(12,18,2,1,'N');rect(15,18,2,1,'N');
}
function ears(c,inner='P'){pair(x=>{disk(x,7,4,4,'N');disk(x,7,3,3,c);disk(x,7,2,2,inner)},8)}
make('竹林熊猫',()=>{
  ears('N','N');head('W');
  pair(x=>{disk(x,13,3,3.5,'N');rect(x-1,12,2,1,'W');rect(x-1,17,3,1,'P')},5);snout();
  line(21,21,25,13,'T',2);disk(24,15,3,1,'G');
});
make('月光小兔',()=>{
  pair(x=>{disk(x,7,3,6,'W');disk(x,7,1,4,'P')},5);
  disk(14,16,10,6.5,'W');eyes(14);rect(13,17,3,1,'P');smile(18);
  disk(21,9,2,2,'R');dot(20,8,'W');
});
make('小狮王',()=>{
  for(let i=0;i<12;i++)disk(14+Math.round(Math.cos(i*.524)*9),13+Math.round(Math.sin(i*.524)*8),3,3,'O');
  pair(x=>disk(x,8,3,3,'Y'));disk(14,14,8,7,'Y');eyes(12);snout();
});
make('薄荷青蛙',()=>{
  disk(14,15,11,7,'G');disk(14,18,8,4,'W');
  pair(x=>{disk(x,9,5,5,'G');disk(x,9,3.4,3.4,'W');disk(x,9,2,2,'N');dot(x,8,'W');rect(x-1,14,3,1,'P')});
  line(9,16,12,18,'N');line(12,18,16,18,'N');line(16,18,19,16,'N');
});
make('桃子小猪',()=>{
  pair((x,k)=>poly('P',x,10,x+2*k,3,x-5*k,6),8);head('P');eyes(11,5);
  disk(14,17,5,3,'R');disk(14,17,4,2,'W');pair(x=>rect(x,16,1,3,'C'),2);
});
make('冬日企鹅',()=>{
  disk(14,13,9,10,'N');pair(x=>disk(x,12,4,5,'W'),3);
  disk(14,17,7,5,'W');eyes(10);poly('O',11,13,17,13,14,15);
  rect(5,17,19,2,'R');rect(18,19,3,4,'R');pair(x=>disk(x,22,3,1,'Y'),4);
});
make('虎头虎脑',()=>{
  ears('O');head('O');pair(x=>disk(x,17,4,3,'W'));eyes(12);snout();
  rect(11,7,7,1,'N');rect(12,9,5,1,'N');rect(14,6,1,5,'N');
  pair((x,k)=>{line(x,12,x+k*2,11,'N');line(x,14,x+k*2,14,'N')},8);
});
make('晚安猫头鹰',()=>{
  poly('C',5,4,11,8,17,8,23,4,22,17,6,17);disk(14,14,9,9,'C');
  pair(x=>{disk(x,12,4.5,4.5,'W');disk(x,12,3,3,'Y');disk(x,12,2,2,'N');dot(x-1,11,'W')},5);
  poly('O',12,15,16,15,14,18);pair(x=>{rect(x-1,19,3,1,'Y');dot(x,20,'Y')},3);
});
make('小狐狸的信',()=>{
  pair((x,k)=>{poly('O',x+k*2,2,x-5*k,7,x+2*k,13);line(x+k,5,x-k,7,'P',2)},8);
  poly('O',4,11,9,6,19,6,24,11,24,16,14,22,4,16);
  poly('W',4,14,12,17,16,17,24,14,23,17,14,22,5,17);eyes(11,5);rect(13,16,3,2,'N');
});
make('柠檬小鸭',()=>{
  disk(14,14,10,8,'Y');line(14,8,11,3,'Y',2);line(13,8,16,4,'Y',2);
  eyes(11,5);disk(14,16,6,2.5,'O');rect(10,16,9,1,'C');
});
make('奶牛牧场',()=>{
  pair((x,k)=>{line(x,8,x+k,3,'Y',2);disk(x+k*3,10,3,2,'N')});
  head('W');disk(9,10,4,4,'N');disk(20,16,3,3,'N');eyes(11,5);
  disk(14,18,6,3,'P');pair(x=>rect(x,17,1,2,'C'),3);
});
make('云朵绵羊',()=>{
  pair(x=>disk(x,14,4,2.5,'C'),9);
  for(let i=0;i<10;i++)disk(14+Math.round(Math.cos(i*.628)*7),13+Math.round(Math.sin(i*.628)*7),4,4,'W');
  disk(14,15,7,6,'O');pair(x=>disk(x,10,3,3,'W'),3);eyes(13);smile(17);
});
make('樱桃奶油蛋糕',()=>{
  rect(4,11,21,11,'C');rect(4,13,21,2,'P');rect(4,17,21,2,'W');
  rect(3,10,23,3,'W');
  for(let x=5;x<26;x+=6)disk(x,12,2,2,'W');
  for(let x=7;x<23;x+=7)disk(x,9,3,2,'W');
  disk(14,7,3,3,'R');shine(13,5);line(14,4,17,1,'G');
});
make('西瓜假日',()=>{
  for(let y=9;y<=22;y++)for(let x=2;x<=26;x++){
    const n=Math.hypot(x-14,y-9);
    if(n<=12)dot(x,y,n>10?'G':n>9?'W':'R');
  }
  for(const x of [8,12,16,20])rect(x,11,1,2,'N');for(const x of [11,17])dot(x,15,'N');
  pair(x=>rect(x,5,2,2,'R'));
});
make('牛油果搭档',()=>{
  disk(14,10,6,7,'T');disk(14,15,9,8,'T');disk(14,10,5,6,'G');disk(14,15,8,7,'G');
  disk(14,17,4,4,'C');shine(13,15);eyes(9,3);smile(12);
});
make('焦糖甜甜圈',()=>{
  disk(14,14,11,9,'O');disk(14,12,11,8,'P');
  for(const [x,y,c] of [[6,10,'W'],[11,7,'Y'],[16,6,'B'],[20,9,'T'],[21,13,'R'],[16,17,'W'],[9,16,'V'],[5,12,'Y']])line(x,y,x+1,y+1,c);
  disk(14,12,4,3.4,'C');disk(14,13,3,2,'.');
});
make('菠萝舞会',()=>{
  for(let i=-2;i<=2;i++)poly('T',13,10,14+4*i,2+Math.abs(i),16,10);
  disk(14,15,8,8,'Y');
  for(let y=9;y<=21;y++)for(let x=7;x<=21;x++)if(a[y][x]==='Y' && ((x+y)%6===0||(x-y)%6===0))dot(x,y,'O');
  eyes(13);smile(17);
});
make('蜂蜜罐',()=>{
  disk(14,15,9,8,'O');rect(6,8,17,5,'Y');rect(5,6,19,3,'R');rect(6,5,17,1,'P');
  rect(8,13,13,7,'W');poly('R',11,15,13,14,14,16,16,14,18,15,14,18);shine(9,10);
});
make('热可可',()=>{
  disk(21,14,6,5,'W');disk(21,14,4,3,'.');rect(5,9,16,10,'R');disk(12,18,7,4,'R');
  rect(5,8,16,2,'W');rect(7,8,12,1,'C');eyes(12,3);smile(16);
  pair(x=>{line(x,6,x-1,4,'W');line(x-1,4,x+1,2,'W')},3);
});
make('寿司列车',()=>{
  disk(14,16,11,6,'W');rect(4,12,21,6,'W');disk(14,10,12,4,'R');rect(3,10,23,3,'R');
  for(let x=6;x<=22;x+=4)line(x,8,x-2,11,'O');rect(11,7,6,15,'N');rect(12,8,1,10,'B');
});
make('星星柠檬茶',()=>{
  line(17,12,21,2,'R',2);poly('W',5,8,23,8,21,22,7,22);poly('Y',7,12,21,12,20,21,8,21);
  rect(4,7,21,2,'T');disk(8,9,5,5,'O');disk(8,9,4,4,'Y');line(8,5,8,13,'W');line(4,9,12,9,'W');eyes(14);smile(18);
});
make('早餐煎蛋',()=>{
  disk(14,15,12,6,'W');disk(9,11,6,5,'W');disk(19,10,5,5,'W');disk(14,13,6,6,'O');disk(14,12,6,5,'Y');eyes(11,3);smile(14);
});
make('苹果树林',()=>{
  disk(10,14,7,8,'R');disk(18,14,7,8,'R');leaf(14,6);shine(8,9);eyes(13,5);smile(17);
});
make('一碗拉面',()=>{
  line(16,13,24,2,'C');line(14,13,20,2,'C');
  disk(14,12,11,3,'Y');disk(9,11,4,4,'W');disk(9,11,2,2,'O');
  pair(x=>disk(x+5,12,2,2,'G'),2);poly('W',3,13,25,13,21,21,7,21);rect(3,13,23,2,'R');rect(9,22,11,1,'B');eyes(16,4);
});
make('远航小船',()=>{
  rect(14,3,1,15,'C');poly('R',15,3,24,13,15,13);poly('W',12,5,4,14,12,14);
  poly('C',2,16,26,16,21,21,7,21);rect(4,17,21,2,'Y');rect(14,2,5,2,'R');
});
make('小小消防车',()=>{
  rect(3,11,22,9,'R');rect(17,8,7,6,'R');rect(18,9,5,4,'A');rect(4,12,10,6,'W');
  for(let y=13;y<=17;y+=2)rect(4,y,10,1,'B');rect(3,8,14,2,'O');rect(19,6,3,2,'B');rect(23,15,3,2,'Y');
  wheel(8,20);wheel(20,20);
});
make('城市电车',()=>{
  line(9,7,14,2,'N');line(14,2,19,7,'N');rect(5,7,19,14,'G');rect(5,16,19,3,'Y');
  for(const x of [7,15]){rect(x,9,7,6,'B');line(x,13,x+4,9,'A',2);rect(x+1,17,3,2,'W');rect(x+1,21,4,2,'N')}
  rect(8,6,13,2,'W');
});
make('云端邮差',()=>{
  poly('W',3,8,6,8,9,13,22,13,26,16,25,18,7,18,3,15);poly('R',12,14,7,4,11,4,20,13);
  rect(3,9,3,4,'R');for(let x=9;x<=20;x+=4)rect(x,14,2,2,'B');
  poly('R',12,17,9,22,13,22,20,17);rect(23,16,4,2,'Y');
});
make('蒸汽小火车',()=>{
  rect(3,8,10,11,'R');rect(2,6,12,2,'C');rect(5,10,6,5,'A');rect(13,13,12,6,'B');
  rect(18,8,4,5,'N');rect(17,8,6,2,'Y');disk(19,5,2,1,'W');disk(15,3,3,2,'W');
  rect(4,18,22,2,'O');wheel(8,20);wheel(20,20);
});
make('山谷灯塔',()=>{
  poly('W',11,10,17,10,20,23,8,23);rect(10,14,9,3,'R');rect(9,19,11,3,'R');rect(13,19,3,4,'N');
  rect(9,7,11,5,'N');rect(11,7,7,4,'Y');poly('R',7,7,14,2,21,7);pair(x=>rect(x-2,8,4,1,'Y'),9);
});
make('林间木屋',()=>{
  rect(5,12,19,10,'O');rect(18,5,3,8,'C');poly('R',2,13,14,3,26,13);poly('W',6,12,14,6,22,12);
  disk(14,10,2,2,'A');rect(12,15,5,7,'C');dot(15,18,'Y');
  pair(x=>{rect(x-1,15,3,4,'B');rect(x-1,15,3,2,'A')},6);
});
make('彩条热气球',()=>{
  disk(14,10,10,8,'R');disk(14,10,6,8,'Y');disk(14,10,2,8,'W');
  pair(x=>rect(x,17,1,4,'N'),4);rect(10,20,9,3,'C');rect(10,20,9,1,'O');eyes(9,4);smile(13);
});
make('风车小镇',()=>{
  poly('W',11,11,17,11,20,22,8,22);rect(13,18,3,5,'C');rect(12,14,5,2,'B');
  for(const k of [-1,1]){line(14,11,14+9*k,11+8*k,'C');line(14,11,14-9*k,11+8*k,'C');
    line(14+3*k,11+3*k,14+8*k,11+8*k,'R',2);line(14-3*k,11+3*k,14-8*k,11+8*k,'O',2)}
  disk(14,11,2,2,'Y');
});
make('天空直升机',()=>{
  line(14,5,14,9,'N',2);rect(4,4,21,1,'N');rect(4,11,9,3,'Y');rect(3,9,3,6,'R');
  disk(17,13,9,6,'Y');rect(17,10,7,5,'A');line(18,13,21,10,'W');
  pair(x=>rect(x+2,18,2,3,'N'),4);rect(9,21,15,1,'N');rect(11,12,4,3,'R');
});
make('星际飞碟',()=>{
  disk(14,11,7,7,'A');disk(14,10,4,4,'G');eyes(8,2);
  disk(14,15,12,4,'V');rect(4,14,21,3,'P');
  for(let x=6;x<=23;x+=5)rect(x,14,2,2,'Y');
  for(const x of [10,14,18])rect(x,20,1,3,'Y');
});
make('旅行相机',()=>{
  rect(3,8,23,13,'B');rect(6,6,5,2,'R');rect(16,5,6,3,'N');rect(3,9,23,4,'W');
  rect(5,10,4,2,'Y');disk(15,14,7,7,'N');disk(15,14,5.5,5.5,'W');disk(15,14,4.5,4.5,'T');shine(14,11);disk(15,14,2,2,'B');
});
make('海底小丑鱼',()=>{
  poly('O',19,13,26,7,26,19);poly('R',10,8,13,3,19,8);
  disk(12,13,10,7,'O');
  for(let i=4;i<20;i++)for(let y=6;y<21;y++)if(a[y][i]==='O'&&((i>10&&i<14)||i===19))dot(i,y,'W');
  disk(7,12,2,2,'N');dot(7,11,'W');rect(4,15,3,1,'N');line(14,15,17,17,'R',2);
});
make('小海龟',()=>{
  pair(x=>{disk(x,9,4,2,'G');disk(x,18,3,2,'G')},9);
  disk(14,6,4,4,'G');pair(x=>rect(x,4,1,2,'N'),2);
  disk(14,15,8,8,'Y');disk(14,15,7,7,'T');
  poly('G',10,13,14,10,18,13,17,17,14,19,11,17);
  pair(x=>rect(x,12,1,6,'G'),6);
});
make('章鱼泡泡',()=>{
  for(let i=0;i<5;i++){const x=4+5*i;line(x,16,x+1,20,'V',2);rect(x,20,3,2,'P')}
  disk(14,11,10,8,'V');disk(14,10,9,7,'P');shine(10,6);eyes(10,5);disk(14,14,2,2,'R');dot(14,14,'N');
});
make('彩色水母',()=>{
  for(let x=5;x<25;x+=4){line(x,12,x+2,17,'V',2);line(x+2,17,x,21,'P',2)}
  disk(14,12,11,9,'P');rect(2,14,25,9,'.');
  for(let x=6;x<=23;x+=4){disk(x,13,2,2,'P');line(x+1,15,x+2,19,'V',2);line(x+2,19,x,22,'P')}
  shine(10,6);eyes(9);smile(12);
});
make('花园蜜蜂',()=>{
  pair(x=>{disk(x,8,5,5,'W');disk(x,8,3,3,'A')});
  disk(14,15,10,7,'Y');
  for(let y=7;y<=22;y++)for(const x of [13,14,18,19])if(a[y][x]==='Y')dot(x,y,'N');
  rect(7,12,2,3,'N');dot(7,12,'W');rect(7,16,3,1,'P');poly('N',24,14,27,15,24,16);
});
make('瓢虫花园',()=>{
  line(10,7,6,3,'N');line(18,7,22,3,'N');disk(14,8,6,5,'N');
  pair(x=>rect(x,5,2,2,'W'),3);disk(14,15,10,8,'R');rect(14,9,1,14,'N');
  pair((x,k)=>{disk(x,13,2,2,'N');disk(x+k,18,1.7,1.7,'N')},4);
});
make('糖果蜗牛',()=>{
  for(const x of [5,11]){rect(x,8,1,9,'G');disk(x,8,2,2,'W');dot(x,8,'N')}
  disk(15,19,12,3,'G');disk(8,16,4,4,'G');disk(18,12,8,8,'P');
  for(let i=0;i<125;i++)rect(Math.round(18+Math.cos(i/10)*i/18),Math.round(12+Math.sin(i/10)*i/18),2,2,'V');
});
make('灿烂烟花',()=>{
  for(let i=0;i<12;i++){
    const c='YPROWG'[i%6],x=Math.cos(i*.524),y=Math.sin(i*.524);
    line(13+Math.round(4*x),12+Math.round(4*y),13+Math.round(8*x),12+Math.round(8*y),c,2);
    rect(13+Math.round(11*x),12+Math.round(10*y),2,2,c);
  }
  disk(14,13,3,3,'Y');disk(14,13,1,1,'W');
});
make('魔法药水',()=>{
  disk(14,15,9,8,'W');rect(10,5,9,8,'W');rect(9,5,11,2,'B');rect(11,2,7,3,'C');
  disk(14,15,7,6,'V');rect(7,11,15,2,'P');disk(10,15,1,1,'W');disk(16,17,2,2,'P');dot(18,14,'W');
});
make('星星王冠',()=>{
  poly('Y',3,7,9,12,14,4,19,12,25,7,22,21,6,21);
  rect(6,18,17,2,'O');pair(x=>disk(x,14,2,2,'B'));disk(14,13,3,3,'R');dot(13,12,'W');
  for(const x of [3,14,25])disk(x,x===14?4:7,1,1,'R');
});
make('太空机器人',()=>{
  rect(14,3,1,5,'N');disk(14,3,2,2,'R');rect(2,11,25,6,'Y');rect(5,7,19,14,'W');
  rect(7,9,15,8,'N');pair(x=>rect(x,11,2,4,'A'),4);rect(11,18,7,1,'B');rect(12,21,5,2,'V');
});
make('蝴蝶结礼盒',()=>{
  pair(x=>{disk(x,7,5,4,'R');disk(x,7,3,2,'P')},5);disk(14,8,3,3,'R');
  rect(5,11,19,12,'P');rect(4,10,21,4,'Y');rect(12,10,5,13,'R');rect(5,14,19,1,'C');
  pair(x=>rect(x,17,2,2,'W'),6);
});
if(typeof module!=='undefined')module.exports=sprites;
else root.PixelExtras=sprites;
})(globalThis);
