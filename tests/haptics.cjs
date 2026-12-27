// Unit tests for the feedback contract, independent of any phone hardware.
const assert = require('node:assert/strict');
const create = require('../haptics.js');

function context(){
  let time=0;
  const data=new Map(), calls=[];
  const env={
    navigator:{maxTouchPoints:5,userAgent:'Test browser',vibrate:n=>{calls.push(n);return true}},
    document:{hidden:false,createElement:()=>({switch:true})},
    localStorage:{setItem:(k,v)=>data.set(k,v),getItem:k=>data.get(k)},
    performance:{now:()=>time}
  };
  return {env,calls,advance:n=>time+=n};
}
async function main(){
  {
    const {env,calls,advance}=context(), device=create(env);
    assert.equal(device.kind,'vibrate');
    device.arrived(false);
    advance(30);device.arrived(false);
    advance(30);device.arrived(true);
    advance(420);device.arrived(false);
    assert.deepEqual(calls,[10,18,10]);
    device.pause(true);advance(150);device.arrived(false);
    assert.deepEqual(calls,[10,18,10,0]);
    assert(device.test());
    device.set(false);assert(!create(env).enabled);
    device.pause(false);advance(1000);assert(!device.arrived(false));
    device.set(true);env.document.hidden=true;assert(!device.test());
    env.document.hidden=false;
    env.navigator.vibrate=()=>{throw Error('unsupported')};
    assert.equal(device.test(),false);
  }
  {
    const {env,calls,advance}=context();
    env.navigator.userAgent='iPhone';
    delete env.navigator.vibrate;
    const touch=create(env);
    assert.equal(touch.kind,'touch');
    assert(touch.touchControl);
    assert(!touch.arrived(true));
    touch.set(false);assert(!touch.touchControl);touch.set(true);
    env.webkit={messageHandlers:{rainbowBoarding:{postMessage:e=>{calls.push(e);return Promise.resolve(true)}}}};
    const host=create(env);
    assert.equal(host.kind,'native');assert.equal(host.touchControl,false);
    assert(await host.arrived(false));
    advance(21);assert.equal(host.arrived(false),false);
    advance(105);assert(await host.arrived(true));
    advance(85);assert(await host.test());
    assert.deepEqual(calls,['seat','full','test']);
    env.webkit.messageHandlers.rainbowBoarding.postMessage=()=>Promise.reject(Error('not available'));
    assert.equal(await host.test(),false);
  }
  {
    const {env,calls}=context();env.navigator.maxTouchPoints=0;
    const desktop=create(env);assert.equal(desktop.kind,'none');
    assert.equal(desktop.test(),false);assert.equal(calls.length,0);
  }
  console.log('Haptics unit tests passed: native / vibrate / tap only / none, cooldown, mute preference, pause and hidden.');
}
main().catch(err=>{console.error(err);process.exitCode=1});
