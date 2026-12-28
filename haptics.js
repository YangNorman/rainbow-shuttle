/* One request per group of arrivals. Only the browser/host knows if the
   motor actually fired. A DOM change is never treated as confirmation. */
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
    const setting='rainbow-haptics-v1';
    let enabled=true,last=-Infinity,active=true,seatSwitch=null;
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
    function iphoneSeat(event){
      // A Mini Program host may expose this API. Ordinary WeChat web pages
      // usually do not. No SDK, account, permission prompt or host required.
      if(typeof env.wx?.vibrateShort==='function'){
        try{
          const sent=env.wx.vibrateShort({type:event==='full'?'medium':'light'});
          if(sent?.catch)sent.catch(()=>{});
          if(sent!==false)return true;
        }catch{}
      }
      // The same native control as the front row, but completely separate
      // from dispatch and settings. WebKit decides if an automatic change can
      // produce feedback. Recent iOS versions require a real, direct touch.
      if(!env.document.body || nav.userActivation?.hasBeenActive===false)return false;
      if(!seatSwitch){
        const input=env.document.createElement('input');
        input.type='checkbox';input.setAttribute('switch','');
        input.tabIndex=-1;input.setAttribute('aria-hidden','true');
        input.className='seatSwitch';
        env.document.body.appendChild(input);
        seatSwitch=input;
      }
      seatSwitch.click();
      return false; // WebKit has no acknowledgement of a physical tap.
    }
    function fire(event){
      const test=event==='test';
      if(!enabled||kind==='none'||env.document.hidden||(!active&&!test))return false;
      if(!['seat','full','test'].includes(event))return false;
      const now=env.performance.now();
      // Merge a dense stream, reserving a separate accent for the last rider.
      if(!test && now-last<(event==='full'?52:kind==='touch'?115:85))return false;
      last=now;
      try{
        if(kind==='native'){
          const ack=bridge.postMessage(event);
          if(ack && typeof ack.then==='function')return Promise.resolve(ack).then(ok=>ok!==false,()=>false);
          return true;
        }
        if(kind==='touch')return iphoneSeat(event);
        return nav.vibrate(event==='seat'?10:18)!==false;
      }catch{return false}
    }
    return {
      kind,iphone,allowArrival:kind!=='none',pause,stop,set,
      get enabled(){return enabled},
      get touchControl(){return kind==='touch'&&enabled},
      arrived(full){return fire(full?'full':'seat')},
      test(){return fire('test')}
    };
  }
  if(typeof module!=='undefined')module.exports=feedback;
  else root.Feedback=feedback(root);
})(globalThis);
