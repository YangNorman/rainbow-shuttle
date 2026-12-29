// Offline preflight for this project's public, single-player game package.
'use strict';
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..','output','wechat','RainbowShuttle');
const cfg=JSON.parse(fs.readFileSync(path.join(root,'project.config.json')));
assert.equal(cfg.compileType,'game');assert.equal(cfg.setting.urlCheck,true);
const settings=JSON.parse(fs.readFileSync(path.join(root,'game.json')));
assert.deepEqual(settings,{deviceOrientation:'portrait',showStatusBar:false});
const files=fs.readdirSync(root,{recursive:true}).filter(f=>fs.statSync(path.join(root,f)).isFile()&&!f.startsWith('project.'));
const allowed=new Set(['createCanvas','createImage','createInnerAudioContext','getMenuButtonBoundingClientRect',
  'getStorageSync','getSystemInfoSync','getWindowInfo','onHide','onShow','onTouchCancel','onTouchEnd',
  'onTouchMove','onTouchStart','onWindowResize','setStorageSync','vibrateShort']);
const used=new Set();let bytes=0;
for(const f of files){
  const data=fs.readFileSync(path.join(root,f));bytes+=data.length;
  assert(/\.(png|js|json|wav)$/.test(f),f);
  if(f.endsWith('.wav')){
    assert.equal(data.toString('ascii',0,4),'RIFF');
    assert.equal(data.readUInt32LE(4),data.length-8);
    assert.equal(data.toString('ascii',8,12),'WAVE');
    assert.equal(data.readUInt32LE(40),data.length-44);
  }
  if(!f.endsWith('.js'))continue;
  const source=String(data);
  assert.doesNotMatch(source,/\b(?:window|document|globalThis|localStorage|XMLHttpRequest|WebSocket|fetch|Worker|importScripts|eval)\b|https?:\/\/|\bwx\s*\[/,f);
  assert.doesNotMatch(source,/-----BEGIN [A-Z ]*KEY-----|wx[a-f0-9]{16}\b/i,f);
  for(const m of source.matchAll(/\bwx\.([A-Za-z][A-Za-z0-9_]*)/g)){
    assert(allowed.has(m[1]),'Review wx API: '+m[1]);used.add(m[1]);
  }
  for(const m of source.matchAll(/require\(['"]([^'"]+)['"]\)/g)){
    const target=path.resolve(root,path.dirname(f),m[1]);
    assert(target.startsWith(root+path.sep)&&fs.existsSync(target),'Unresolved source in '+f);
  }
}
assert.deepEqual(used,allowed);
assert(bytes<4*1024*1024);
const dict=require(path.join(root,'assets','atlas.js'));
const image=fs.readFileSync(path.join(root,'assets','atlas.png'));
const w=image.readUInt32BE(16),h=image.readUInt32BE(20);
for(const r of Object.values(dict))assert(r[0]+r[2]<=w&&r[1]+r[3]<=h);
for(const color of Object.keys(require(path.join(root,'art.js')).palette)){
  assert(dict['bus'+color]&&dict['open'+color]);
}
console.log(JSON.stringify({files:files.length,bytes,sprites:Object.keys(dict).length,wxApis:[...used].sort(),
  guest:cfg.appid==='touristappid'}));
