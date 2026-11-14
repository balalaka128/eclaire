import {spawn} from 'node:child_process';
import net from 'node:net';
const available=port=>new Promise(resolve=>{const s=net.createServer();s.once('error',()=>resolve(false));s.listen(port,'127.0.0.1',()=>s.close(()=>resolve(true)));});
let port;for(let p=4321;p<=4329;p++)if(await available(p)){port=p;break;}
if(!port)throw Error('Aucun port libre dans 4321–4329.');
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:['ignore','pipe','inherit']});
const origin=`http://127.0.0.1:${port}`;
let stopped=false;const stop=()=>{if(!stopped){stopped=true;server.kill('SIGTERM');}};
process.on('SIGINT',stop);process.on('SIGTERM',stop);
try{
 for(let i=0;i<50;i++){try{if((await fetch(origin)).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));if(i===49)throw Error('Preview did not start.');}
 console.log(`Preview : ${origin}`);
 const child=spawn(process.execPath,process.argv.slice(2),{stdio:'inherit',env:{...process.env,ECLAIRE_URL:origin}});
 const code=await new Promise((resolve,reject)=>{child.once('exit',(code,signal)=>resolve(code??(signal?1:0)));child.once('error',reject);});process.exitCode=Number(code)||0;
}finally{stop();}
