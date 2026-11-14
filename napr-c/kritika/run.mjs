import {spawn} from 'node:child_process';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4361','--strictPort'],{stdio:['ignore','pipe','inherit']});
try{await new Promise((ok,fail)=>{server.stdout.on('data',s=>{if(String(s).includes('4361'))ok()});server.once('exit',fail)});const test=spawn(process.execPath,[process.argv[2]],{stdio:'inherit'});process.exitCode=await new Promise(ok=>test.once('exit',ok));}finally{server.kill('SIGTERM');}
