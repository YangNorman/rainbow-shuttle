'use strict';
const key='rainbow-shuttle.wx.1';
const modes=['send','board','full','clear'];

function platform(wx) {
  const screen=wx.createCanvas(), ctx=screen.getContext('2d');
  const audio=Object.create(null);
  let quiet=false, tactile=true, hidden=false, lastPulse=-Infinity, lastTick=-Infinity;
  let legacy=false, hapticState='', storageFailed=false;
  const supported=typeof wx.vibrateShort==='function';

  function size() {
    const info=wx.getWindowInfo?wx.getWindowInfo():wx.getSystemInfoSync();
    const w=info.windowWidth,h=info.windowHeight;
    // Some desktop simulators report the phone screen instead of the actual inset.
    const safe=info.safeArea||{};
    const top=Math.max(0,Math.min(safe.top||info.statusBarHeight||0,h*.18));
    const bottom=Math.min(h,Math.max(h*.8,safe.bottom||h));
    let menu=null;
    try{menu=wx.getMenuButtonBoundingClientRect&&wx.getMenuButtonBoundingClientRect()}catch(e){}
    const gutter=menu&&menu.bottom>top&&menu.bottom<h*.35?menu.bottom-top+6:0;
    let scale=Math.min(w/390,(bottom-top)/752);
    // Reserve a complete row when the WeChat capsule overlaps the game title.
    let reserve=0;
    if(menu&&gutter>0&&(menu.left<w/2+97*scale || gutter>55*scale))reserve=gutter;
    scale=Math.min(w/390,(bottom-top-reserve)/752);
    const left=(w-scale*390)/2, y=top+reserve+(bottom-top-reserve-752*scale)*.5;
    const ratio=Math.max(1,Math.min(info.pixelRatio||1,3,2250/Math.max(w,h)));
    screen.width=Math.round(w*ratio);screen.height=Math.round(h*ratio);
    ctx.scale(ratio,ratio);
    return {w,h,top,bottom,scale,left,y,ratio};
  }
  function read(){
    try{
      const s=wx.getStorageSync(key);
      if(typeof s==='string'&&s.length<1000000)return JSON.parse(s)||{};
    }catch(e){}
    return {};
  }
  function save(data){
    // A completed move is the persistence boundary, independent of animation speed.
    try{
      const value=JSON.stringify(data);
      if(value.length>960000)throw Error('Large save');
      wx.setStorageSync(key,value);storageFailed=false;
    }catch(e){
      try{
        const recent=Object.keys(data.wins).slice(-3000),wins={};
        for(const n of recent)wins[n]=data.wins[n];
        wins[data.s.level]=data.wins[data.s.level]||0;
        wx.setStorageSync(key,JSON.stringify({...data,history:[],wins}));
        storageFailed=false;
      }catch(err){storageFailed=true}
    }
  }
  function load(id,callback){
    const img=wx.createImage();
    img.onload=()=>callback(img);
    img.onerror=()=>callback(null);
    img.src='assets/'+id+'.png';
  }
  function play(name,t=Date.now()){
    if(quiet||hidden||!wx.createInnerAudioContext||!modes.includes(name))return;
    if(name==='board'&&t-lastTick<105)return;
    try{
      let a=audio[name];
      if(!a){
        a=wx.createInnerAudioContext({useWebAudioImplement:true});
        a.onError&&a.onError(()=>{});
        a.src='assets/'+name+'.wav';
        a.volume=name==='board'?.52:.82;
        audio[name]=a;
      }else a.stop();
      a.play();
      if(name==='board'||name==='full')lastTick=t;
    }catch(e){}
  }
  function silence(){
    for(const id of Object.keys(audio))try{audio[id].stop()}catch(e){}
  }
  function pulse(type,t=Date.now()){
    if(hidden||!tactile||!supported)return;
    // Merge crowd feedback. Full loads have priority over normal seat impacts.
    if(t-lastPulse<(type==='light'?132:type==='heavy'?48:62))return;
    lastPulse=t;
    const send=()=>{
      const cfg={
        success(){hapticState='sent'},
        fail(err){
          if(!legacy&&/style is not support|not support.*type/i.test((err&&err.errMsg)||'')){
            legacy=true;
            if(!hidden&&tactile)send();
          }else hapticState='failed';
        }
      };
      if(!legacy)cfg.type=type;
      try{wx.vibrateShort(cfg)}catch(e){hapticState='failed'}
    };
    send();
  }
  function prefs(mute,vibe){
    quiet=mute;tactile=vibe;
    if(quiet)silence();
  }
  return {screen,ctx,size,read,save,load,play,pulse,prefs,silence,supported,
    canvas:()=>wx.createCanvas(),
    hide(value){hidden=value;if(value)silence()},
    get hapticState(){return !supported?'unavailable':hapticState},
    get storageFailed(){return storageFailed}
  };
}
module.exports=platform;
