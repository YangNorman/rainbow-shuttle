/* The only automatic tactile events are actual arrivals. A host may acknowledge
   delivery but hardware and the user's system preferences still have the last word. */
(function(root){
  'use strict';
  function feedback(env) {
    const nav=env.navigator||{};
    const bridge=env.webkit?.messageHandlers?.rainbowBoarding;
    const touch=(nav.maxTouchPoints||0)>0 || env.matchMedia?.('(pointer: coarse)').matches;
    const iphone=/iPhone|iPod/i.test(nav.userAgent||'');
    const tap=iphone&&'switch' in env.document.createElement('input');
    const kind=typeof bridge?.postMessage==='function'?'native':
      touch&&typeof nav.vibrate==='function'?'vibrate':tap?'touch':'none';
    const allowArrival=kind==='native'||kind==='vibrate';
    const setting='rainbow-haptics-v1';
    let enabled=true,last=-Infinity,active=true;
    try{enabled=env.localStorage.getItem(setting)!=='off'}catch{}
    function set(value) {
      enabled=Boolean(value);
      try{env.localStorage.setItem(setting,enabled?'on':'off')}catch{}
      if(!enabled)stop();
    }
    function stop(){
      if(kind==='vibrate'&&last>-Infinity)try{nav.vibrate(0)}catch{}
      last=-Infinity;
    }
    function pause(value){
      active=!value;
      if(value)stop();
    }
    function fire(event){
      const test=event==='test';
      if(!enabled||!allowArrival||env.document.hidden||(!active&&!test))return false;
      if(!['seat','full','test'].includes(event))return false;
      const now=env.performance.now();
      // In a rush several riders may arrive on the same frame. Merge nearby
      // pulses and give the last rider a slightly stronger accent.
      if(!test && now-last<(event==='full'?52:85))return false;
      last=now;
      try{
        if(kind==='native'){
          const ack=bridge.postMessage(event);
          if(ack && typeof ack.then==='function')return Promise.resolve(ack).then(ok=>ok!==false,()=>false);
          return true;
        }
        return nav.vibrate(event==='seat'?10:18)!==false;
      }catch{return false}
    }
    return {
      kind,iphone,allowArrival,pause,stop,set,
      get enabled(){return enabled},
      get touchControl(){return kind==='touch'&&enabled},
      arrived(full){return fire(full?'full':'seat')},
      test(){return fire('test')}
    };
  }
  if(typeof module!=='undefined')module.exports=feedback;
  else root.Feedback=feedback(root);
})(globalThis);
