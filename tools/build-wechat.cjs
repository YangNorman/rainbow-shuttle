#!/usr/bin/env node
'use strict';
// Dependency-free offline packager. No identity, signing key, or SDK in the source tree.
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..'), source=path.join(root,'wechat');
const output=path.join(root,'output','wechat','RainbowShuttle');
const local=path.join(output,'project.config.json');
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const prev=fs.existsSync(local)?JSON.parse(fs.readFileSync(local,'utf8')):{};
const appid=process.argv.includes('--guest')?'touristappid':
  process.env.WECHAT_GAME_APPID || prev.appid || 'touristappid';
if(appid!=='touristappid'&&!/^wx[0-9a-f]{16}$/.test(appid))throw Error('Expected a Mini Game AppID, e.g. wx + 16 hex digits. Never provide a secret.');
const files=Object.create(null);
function pack(id,data){
  if(id.endsWith('.js'))new vm.Script('(function(require,module,exports){\n'+data+'\n})',{filename:id});
  if(id.endsWith('.json'))JSON.parse(String(data));
  files[id]=data;
}
for(const file of ['engine','art','extras']){
  // CommonJS is native in games. Keep the rules and images synchronized with the web game.
  const original=fs.readFileSync(path.join(root,file+'.js'),'utf8');
  if(!original.trim().endsWith('})(globalThis);'))throw Error('Verify module wrapper: '+file);
  pack(file+'.js',original.replace('})(globalThis);','})({});'));
}
for(const file of ['game.js','game.json','station.js','paint.js','traffic.js','platform.js',
                   'assets/atlas.png','assets/atlas.js','assets/sky.png','assets/send.wav',
                   'assets/board.wav','assets/full.wav','assets/clear.wav']){
  pack(file,fs.readFileSync(path.join(source,file)));
}
const config={
  description:'调度彩虹巴士，接走像素画中的同色乘客。观察车队顺序，留好车位，解开连车、冰块和颜色锁。', projectname:'彩虹巴士', appid,
  compileType:'game', libVersion:'latest',
  setting:{es6:true,enhance:true,minified:true,postcss:false,uploadWithSourceMap:false,urlCheck:true},
  packOptions:{ignore:[],include:[]},condition:{}
};
const size=Object.values(files).reduce((sum,item)=>sum+Buffer.byteLength(item),0);
if(size>4*1024**2)throw Error('Bundle exceeds local 4 MiB budget. Review assets.');
fs.mkdirSync(path.join(output,'assets'),{recursive:true});
function verify(dir,base=''){
  for(const e of fs.readdirSync(dir,{withFileTypes:true})){
    const id=base+e.name;
    if(e.isSymbolicLink())throw Error('Unexpected link in pack: '+id);
    if(e.isDirectory()&&id==='assets'){verify(path.join(dir,e.name),'assets/');continue}
    if(!e.isFile()||!(own(files,id)||['project.config.json','project.private.config.json','.DS_Store','Thumbs.db'].includes(id))){
      throw Error('Unexpected entry in game folder. Move it out before building: '+id);
    }
  }
}
verify(output);
for(const [name,data] of Object.entries(files))fs.writeFileSync(path.join(output,name),data);
fs.writeFileSync(local,JSON.stringify(config,null,2)+'\n');
console.log('Mini Game '+Object.keys(files).length+' files, '+size+' bytes. '+(appid==='touristappid'?'Guest preview only.':'Configured with local AppID.'));
console.log(output);
