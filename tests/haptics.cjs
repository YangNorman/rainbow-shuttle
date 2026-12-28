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
    const {env,advance}=context(),clicks=[],hostCalls=[];
    env.navigator.userAgent='iPhone MicroMessenger';
    delete env.navigator.vibrate;
    env.navigator.userActivation={hasBeenActive:true};
    env.document.body={appendChild(input){assert.equal(input.type,'checkbox');assert.equal(input.tabIndex,-1);assert.equal(input.className,'seatSwitch')}};
    env.document.createElement=()=>({switch:true,setAttribute(){},click(){clicks.push('attempt')}});
    const device=create(env);
    assert(device.touchControl);
    assert.equal(device.arrived(false),false); // a DOM change is not a motor acknowledgement
    advance(42);device.arrived(false);
    advance(42);device.arrived(true);
    assert.equal(clicks.length,2);
    advance(200);device.pause(true);device.arrived(false);
    assert.equal(clicks.length,2);
    device.test();assert.equal(clicks.length,3);
    device.pause(false);advance(200);
    env.navigator.userActivation.hasBeenActive=false;
    device.arrived(false);assert.equal(clicks.length,3);
    // Only a host that explicitly provides the API can confirm receipt.
    env.wx={vibrateShort:({type})=>hostCalls.push(type)};
    advance(200);device.arrived(false);advance(110);device.arrived(true);
    assert.deepEqual(hostCalls,['light','medium']);
    assert.equal(clicks.length,3);
    device.set(false);advance(300);device.test();device.arrived(true);
    assert.equal(hostCalls.length,2);
    device.set(true);env.document.hidden=true;device.test();device.arrived(false);
    assert.equal(hostCalls.length,2);
    env.document.hidden=false;env.navigator.userActivation.hasBeenActive=true;
    env.wx.vibrateShort=()=>{throw Error('unavailable')};
    device.arrived(false);assert.equal(clicks.length,4);
  }
  {
    const {env,calls}=context();env.navigator.maxTouchPoints=0;
    const desktop=create(env);assert.equal(desktop.kind,'none');
    assert.equal(desktop.test(),false);assert.equal(calls.length,0);
  }
  console.log('Haptics unit tests passed: native / vibrate / switch / host / none, cooldown, mute preference, pause and hidden.');
}
main().catch(err=>{console.error(err);process.exitCode=1});
