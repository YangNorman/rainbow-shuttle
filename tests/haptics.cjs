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
    assert(!touch.arrived(true)); // no layout or native haptic API in this mock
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
    const {env,advance}=context(),hostCalls=[];
    env.navigator.userAgent='iPhone MicroMessenger';
    delete env.navigator.vibrate;
    env.document.body={appendChild(){throw Error('Unexpected synthetic control')}};
    const device=create(env);
    assert.equal(device.kind,'touch');assert(device.touchControl);
    assert.equal(device.choice,'tap');
    assert.equal(device.arrived(false),false);
    device.choose('hold',{remember:false});assert(device.hold);
    assert.equal(create(env).choice,'tap');
    device.choose('hold');assert(device.hold);assert(!device.early);
    device.dispatched();advance(700);assert(!device.arrived(false));
    device.choose('unknown');assert.equal(create(env).choice,'hold');
    device.set(false);assert(!device.hold);assert(!device.touchControl);
    device.set(true);assert(device.hold);
    // A host may supply vibration after the page has loaded.
    env.wx={vibrateShort:({type})=>hostCalls.push(type)};
    assert.equal(device.kind,'wx');assert(!device.hold);
    advance(200);device.arrived(false);advance(110);device.arrived(true);
    assert.deepEqual(hostCalls,['light','medium']);
    device.pause(true);advance(180);device.arrived(false);
    assert.equal(hostCalls.length,2);device.pause(false);
    device.set(false);advance(300);device.test();device.arrived(true);
    assert.equal(hostCalls.length,2);
    device.set(true);env.document.hidden=true;device.test();device.arrived(false);
    assert.equal(hostCalls.length,2);
    env.document.hidden=false;
    env.wx.vibrateShort=()=>{throw Error('unavailable')};
    assert(!device.arrived(false));
    env.wx.vibrateShort=()=>Promise.reject(Error('denied'));assert.equal(await device.test(),false);
    delete env.wx;assert.equal(device.kind,'touch');assert(device.hold);
  }
  {
    const {env,calls}=context();env.navigator.maxTouchPoints=0;
    const desktop=create(env);assert.equal(desktop.kind,'none');
    assert.equal(desktop.test(),false);assert.equal(calls.length,0);
  }
  console.log('Haptics unit tests passed: native / vibrate / tap / hold / host / none, cooldown, mute preference, pause and hidden.');
}
main().catch(err=>{console.error(err);process.exitCode=1});
