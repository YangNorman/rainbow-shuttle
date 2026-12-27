// Exercise the unmodified iPhone host with a WebView/impact test double.
// The native .tsx script is compiled by Scripting on iPhone, not by the site.
const fs=require('node:fs');
const vm=require('node:vm');
const ts=require(process.env.TYPESCRIPT_PACKAGE||'typescript');
const assert=require('node:assert/strict');
const source=fs.readFileSync('iphone/host/index.tsx','utf8');
const compiled=ts.transpileModule(source,{fileName:'index.tsx',reportDiagnostics:true,
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}});
assert.deepEqual(compiled.diagnostics,[]);
const home='https://yangnorman.github.io/rainbow-shuttle/';
let now=100,handler,closed=false;
const calls=[];
class WebViewController{
  async addScriptMessageHandler(name,fn,options){
    assert.equal(name,'rainbowBoarding');handler=fn;
    assert.equal(options.includeFrameInfo,true);
  }
  async loadURL(url){
    assert(await this.shouldAllowRequest({url}));
    assert.equal(url,home+'?host=iphone');
    assert(!(await this.shouldAllowRequest({url:'https://invalid.example/'})));
    return true;
  }
  async present(options){
    assert.equal(options.fullscreen,true);
    const frame={isMainFrame:true,url:home+'?host=iphone'};
    assert.equal(await handler('seat',{frame:{...frame,isMainFrame:false}}),false);
    assert.equal(await handler('seat',{frame:{...frame,url:'https://invalid.example/'}}),false);
    assert.equal(await handler('invalid',{frame}),false);
    assert.equal(await handler('seat',{frame}),true);
    assert.equal(await handler('seat',{frame}),false);
    now+=80;
    assert.equal(await handler('full',{frame}),true);
    now+=200;
    assert.equal(await handler('test'),true);
  }
  dispose(){closed=true}
}
const failures=[];
const context={WebViewController,Date:{now:()=>now},exports:{},
  console:{error:e=>failures.push(e)},
  require:module=>{assert.equal(module,'scripting');return {Script:{exit:()=>calls.push('exit')}}},
  HapticFeedback:{lightImpact:()=>calls.push('light'),mediumImpact:()=>calls.push('medium')}};
async function check(){
  await vm.runInNewContext(compiled.outputText,context,{timeout:1500});
  assert.deepEqual(failures,[]);
  assert(closed);
  assert.deepEqual(calls,['light','medium','medium','exit']);
  console.log('iPhone host test double: syntax, navigation, frame, event, pacing, impact mapping and disposal passed.');
}
check().catch(err=>{console.error(err);process.exitCode=1});
