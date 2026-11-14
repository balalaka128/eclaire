import {spawn} from 'node:child_process';
import {setTimeout as pause} from 'node:timers/promises';
const [test='votes-recovery-browser.mjs',engine='webkit',mode='dev']=process.argv.slice(2);
if(!['votes-recovery-browser.mjs','votes-browser.mjs'].includes(test)||!['chromium','webkit'].includes(engine)||!['dev','preview'].includes(mode))throw Error('Invalid test arguments');
const port=mode==='dev'?4343:4344,origin=`http://127.0.0.1:${port}`;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js',...(mode==='preview'?['preview']:[]),'--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:['ignore','pipe','pipe']});
let logs='';server.stdout.on('data',chunk=>logs+=chunk);server.stderr.on('data',chunk=>logs+=chunk);
let runner;
const stop=()=>{runner?.kill('SIGTERM');server.kill('SIGTERM');};
process.on('SIGINT',stop);process.on('SIGTERM',stop);
try{
 let listening=false;
 for(let i=0;i<80;i++){
  if(server.exitCode!==null)throw Error(logs);
  try{const response=await fetch(origin+'/api/votes?session=runner');if(response.ok){listening=true;break;}}catch{}
  await pause(100);
 }
 if(!listening)throw Error('Local server did not start');
 runner=spawn(process.execPath,['tests/'+test,engine],{env:{...process.env,TEST_ORIGIN:origin},stdio:'inherit'});
 const code=await new Promise((resolve,reject)=>{runner.once('error',reject);runner.once('exit',resolve);});
 if(code!==0)throw Error(`Browser test exited ${code}`);
}finally{
 stop();
 if(server.exitCode===null)await new Promise(resolve=>server.once('exit',resolve));
}
