import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import type { AddressInfo } from 'node:net';
function command(file:string,env:Record<string,string>) {
 const child=spawn(process.execPath,['--import','tsx',file],{env:{...process.env,...env},stdio:['ignore','pipe','pipe']});
 let output='';child.stdout.on('data',s=>output+=s);child.stderr.on('data',s=>output+=s);
 return new Promise<{code:number|null;output:string}>((resolve,reject)=>{
  const timeout=setTimeout(()=>{child.kill('SIGKILL');reject(new Error('child timed out'));},15000);
  child.once('error',reject);child.once('close',code=>{clearTimeout(timeout);resolve({code,output});});
 });
}
test('已运行的健康BFF不能被新启动器误认，冲突时不启动Expo',async()=>{
 const server=createServer((_,res)=>res.end(JSON.stringify({mode:'live',upstreamConfigured:true})));
 await new Promise<void>(resolve=>server.listen(0,'0.0.0.0',resolve));
 const port=(server.address() as AddressInfo).port;
 try {
  const result=await command('tools/start-live.mjs',{PORT:String(port)});
  assert.equal(result.code,1);assert.match(result.output,/已被占用/);
  assert.doesNotMatch(result.output,/真实数据已启用|Starting project|Unhandled/);
 } finally {await new Promise<void>(resolve=>server.close(()=>resolve()));}
});
test('独立BFF绑定失败有明确错误且无未处理异常',async()=>{
 const server=createServer();await new Promise<void>(resolve=>server.listen(0,'0.0.0.0',resolve));
 try {
  const result=await command('server/index.ts',{PORT:String((server.address() as AddressInfo).port),BFF_HOST:'0.0.0.0',BFF_DATA_MODE:'sample'});
  assert.equal(result.code,1);assert.match(result.output,/已被占用/);assert.doesNotMatch(result.output,/Unhandled|BFF listening/);
 } finally {await new Promise<void>(resolve=>server.close(()=>resolve()));}
});
test('BFF仅在自身成功监听后通过IPC宣布就绪',async()=>{
 const probe=createServer();await new Promise<void>(resolve=>probe.listen(0,'127.0.0.1',resolve));
 const port=(probe.address() as AddressInfo).port;await new Promise<void>(resolve=>probe.close(()=>resolve()));
 const child=spawn(process.execPath,['--import','tsx','server/index.ts'],{env:{...process.env,PORT:String(port),BFF_HOST:'127.0.0.1',BFF_DATA_MODE:'sample'},stdio:['ignore','ignore','ignore','ipc']});
 try {
  const message=await new Promise((resolve,reject)=>{
   const timeout=setTimeout(()=>reject(new Error('no ready message')),10000);
   child.once('message',m=>{clearTimeout(timeout);resolve(m);});
   child.once('error',reject);
  });
  assert.deepEqual(message,{type:'bff-ready',port,mode:'sample'});
  assert.equal((await fetch(`http://127.0.0.1:${port}/health`)).status,200);
 } finally {const closed=new Promise(resolve=>child.once('exit',resolve));child.kill('SIGTERM');await closed;}
});
