// Recreate the local texture atlas from this project's SVG artwork and bus renderer.
// Only maintainers who replace art need Chrome and Playwright. Building the game is offline.
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const root=path.resolve(__dirname,'..');
const dir=path.join(root,'wechat','assets');
fs.mkdirSync(dir,{recursive:true});

function effect(name,start,stop,seconds,gain) {
  // Individual, non-musical button/seat impacts. No recordings or samples.
  const hz=22050, n=Math.ceil(hz*seconds), b=Buffer.alloc(44+n*2);
  b.write('RIFF');b.writeUInt32LE(36+2*n,4);b.write('WAVEfmt ',8);
  b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);
  b.writeUInt32LE(hz,24);b.writeUInt32LE(2*hz,28);
  b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);
  let phase=0;
  for(let i=0;i<n;i++){
    const t=i/n, f=stop+(start-stop)*(1-t)**3;
    phase+=Math.PI*2*f/hz;
    const env=Math.min(1,i/58)*Math.exp(-5*t)*(1-t);
    b.writeInt16LE(Math.round(32767*gain*env*(Math.sin(phase)+.1*Math.sin(2*phase))),44+i*2);
  }
  fs.writeFileSync(path.join(dir,name+'.wav'),b);
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROMIUM_CHANNEL||'chrome'});
  try{
    const p=await browser.newPage();
    await p.route(/^https?:/,route=>route.abort());
    await p.goto(pathToFileURL(path.join(root,'index.html')).href);
    const sources={};
    for(const id of ['sky','cat','logo','balloon','chain'])
      sources[id]=fs.readFileSync(path.join(root,id+'.svg'),'utf8');
    const result=await p.evaluate(async sources=>{
      const canvas=document.createElement('canvas');
      canvas.width=1536;canvas.height=2048;
      const ctx=canvas.getContext('2d'), regions={};
      let x=2,y=2,row=0;
      async function put(name,source,w,h){
        if(x+w+2>canvas.width){x=2;y+=row+4;row=0}
        if(y+h+2>canvas.height)throw Error('Atlas overflow');
        const img=new Image();
        img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(source.replace('<svg ','<svg width="'+w+'" height="'+h+'" '));
        await img.decode();ctx.drawImage(img,x,y,w,h);
        regions[name]=[x,y,w,h];x+=w+4;row=Math.max(row,h);
      }
      await put('logo',sources.logo,648,180);
      await put('cat',sources.cat,328,200);
      await put('chain',sources.chain,112,44);
      await put('balloon',sources.balloon,180,240);
      for(const s of document.querySelectorAll('svg.defs symbol')){
        const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
        svg.setAttribute('xmlns',svg.namespaceURI);
        svg.setAttribute('fill','#ffffff');svg.setAttribute('color','#ffffff');
        for(const a of s.attributes)if(a.name!=='id')svg.setAttribute(a.name,a.value);
        svg.innerHTML=s.innerHTML;
        await put(s.id,svg.outerHTML,120,120);
      }
      for(const color of [...Object.keys(Art.palette),'?']){
        for(const open of [false,true]){
          if(open&&color==='?')continue;
          const box=document.createElement('div');
          box.innerHTML=View.bus({id:1,color,hidden:color==='?',left:30,ice:0},color==='?'?'next':'front',0);
          const svg=box.querySelector('svg');
          svg.setAttribute('xmlns','http://www.w3.org/2000/svg');
          svg.setAttribute('viewBox','-4 -2 80 100');
          if(!open)svg.querySelector('.doors').remove();
          await put((open?'open':'bus')+color,svg.outerHTML,160,200);
        }
      }
      const out=document.createElement('canvas');out.width=canvas.width;out.height=y+row+2;
      out.getContext('2d').drawImage(canvas,0,0);
      const sky=document.createElement('canvas');sky.width=1056;sky.height=1152;
      const bg=new Image();
      bg.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(sources.sky.replace('<svg ','<svg width="1056" height="1152" '));
      await bg.decode();sky.getContext('2d').drawImage(bg,0,0,1056,1152);
      return {regions,atlas:out.toDataURL(),sky:sky.toDataURL()};
    },sources);
    fs.writeFileSync(path.join(dir,'atlas.js'),"module.exports="+JSON.stringify(result.regions,null,0)+";\n");
    for(const id of ['atlas','sky'])fs.writeFileSync(path.join(dir,id+'.png'),Buffer.from(result[id].split(',')[1],'base64'));
    console.log('Sprites:',Object.keys(result.regions).length);
    effect('send',530,295,.085,.32);
    effect('board',710,265,.055,.25);
    effect('full',470,170,.109,.38);
    effect('clear',640,1150,.185,.26);
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
