import {spawn} from 'node:child_process';
const port=new URL(process.env.TEST_ORIGIN||'http://127.0.0.1:4361').port||'4361';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--configLoader','runner','--host','127.0.0.1','--port',port,'--strictPort'],{stdio:['ignore','pipe','pipe']});
let child;
const stop=()=>{child?.kill('SIGTERM');server.kill('SIGTERM');};
process.on('SIGINT',()=>{stop();process.exitCode=130;});process.on('SIGTERM',()=>{stop();process.exitCode=143;});
try{
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Preview startup timeout')),15000);server.stdout.on('data',data=>{if(String(data).includes(':'+port)){clearTimeout(timer);resolve();}});server.stderr.on('data',data=>process.stderr.write(data));server.once('exit',code=>{clearTimeout(timer);reject(Error('Preview exited '+code));});});
 child=spawn(process.execPath,[process.argv[2]||'scripts/check-integrated.mjs'],{stdio:'inherit'});
 process.exitCode=await new Promise(resolve=>child.on('exit',code=>resolve(code??1)));
}finally{stop();}
