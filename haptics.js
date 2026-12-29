/* A switch tap and an automatic boarding request are separate capabilities.
   Never infer that a motor fired from a DOM change or a resolved promise. */
(function(root){
  'use strict';
  function feedback(env) {
    const nav=env.navigator||{};
    const bridge=env.webkit?.messageHandlers?.rainbowBoarding;
    const mobile=(nav.maxTouchPoints||0)>0 || env.matchMedia?.('(pointer: coarse)').matches;
    const iphone=/iPhone|iPod/i.test(nav.userAgent||'');
    const tap=iphone&&'switch' in env.document.createElement('input');
    const native=typeof bridge?.postMessage==='function';
    const vibration=mobile&&typeof nav.vibrate==='function';
    const setting='rainbow-haptics-v1',preference='rainbow-boarding-feedback-v1';
    let choice='tap',web,loading,windowEnd=-Infinity;
    let enabled=true,last=-Infinity,active=true;
    try{enabled=env.localStorage.getItem(setting)!=='off'}catch{}
    // WeChat's regular H5 SDK does not include vibrateShort. Check the
    // concrete function, including hosts which connect after page load.
    function kind(){
      if(native)return 'native';
      if(vibration)return 'vibrate';
      if(typeof env.wx?.vibrateShort==='function')return 'wx';
      return tap?'touch':'none';
    }
    function choose(value,{remember=true}={}){
      if(!['tap','hold','near','all'].includes(value))return;
      choice=value;windowEnd=-Infinity;
      if(remember)try{env.localStorage.setItem(preference,value)}catch{}
      if(value==='tap'||value==='hold')web?.cancel();
    }
    function prepare(){
      if(kind()!=='touch')return Promise.resolve(false);
      if(web)return Promise.resolve(true);
      if(!loading){
        loading=import('./vendor/web-haptics/index.js').then(({WebHaptics})=>{
          web=new WebHaptics({debug:false});
          return true;
        }).catch(()=>{loading=null;return false});
      }
      return loading;
    }
    if(kind()==='touch'){
      let stored;
      try{stored=env.localStorage.getItem(preference)}catch{}
      if(['hold','near','all'].includes(stored))choice=stored;
      if(enabled&&(choice==='all'||choice==='near'))prepare();
    }
    function set(value) {
      enabled=Boolean(value);
      try{env.localStorage.setItem(setting,enabled?'on':'off')}catch{}
      if(!enabled)stop();
      else if(choice==='near'||choice==='all')prepare();
    }
    function stop(){
      if(vibration&&!native&&last>-Infinity)try{nav.vibrate(0)}catch{}
      web?.cancel();
      last=windowEnd=-Infinity;
    }
    function pause(value){
      active=!value;
      if(value)stop();
    }
    function fire(event){
      const test=event==='test';
      if(!enabled||env.document.hidden||(!active&&!test))return false;
      if(!['seat','full','test'].includes(event))return false;
      const transport=kind();
      const now=env.performance.now();
      if(transport==='none')return false;
      if(transport==='touch'){
        // Testing is always explicit. During play, only use the optional
        // adapter when this player has felt and selected a sample.
        if(!web)return false;
        if(!test&&choice!=='all'&&!(choice==='near'&&now<windowEnd))return false;
      }
      // Merge a dense stream, reserving a separate accent for the last rider.
      const spacing=transport==='touch'||transport==='wx'?115:85;
      if(!test&&now-last<(event==='full'?52:spacing))return false;
      last=now;
      try{
        if(transport==='touch'){
          if(!test&&choice==='near')windowEnd=-Infinity;
          return web.trigger(event==='full'?'medium':'light').then(()=>true,()=>false);
        }
        if(transport==='vibrate')return nav.vibrate(event==='seat'?10:18)!==false;
        const ack=transport==='native'?bridge.postMessage(event):
          env.wx.vibrateShort({type:event==='full'?'medium':'light'});
        if(ack && typeof ack.then==='function')return Promise.resolve(ack).then(ok=>ok!==false,()=>false);
        return ack!==false;
      }catch{return false}
    }
    return {
      get kind(){return kind()},
      get choice(){return choice},
      get early(){return enabled&&kind()==='touch'&&choice==='near'&&!!web},
      get hold(){return enabled&&kind()==='touch'&&choice==='hold'},
      dispatched(){windowEnd=env.performance.now()+960},
      choose,prepare,
      get enabled(){return enabled},
      get touchControl(){return tap&&!native&&enabled},
      iphone,pause,stop,set,
      arrived(full){return fire(full?'full':'seat')},
      test(){return fire('test')}
    };
  }
  if(typeof module!=='undefined')module.exports=feedback;
  else root.Feedback=feedback(root);
})(globalThis);
