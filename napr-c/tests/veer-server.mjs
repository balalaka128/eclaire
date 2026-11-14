// Isolated local preview: never loads .env or connects to shared Redis.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
for(const name of ['KV_REST_API_URL','KV_REST_API_TOKEN','UPSTASH_REDIS_REST_URL','UPSTASH_REDIS_REST_TOKEN'])delete process.env[name];
const {store,VoteStore}=await import('../server/vote-store.js');
if(!(store instanceof VoteStore))throw Error('Local memory store required');
const {default:handler}=await import('../api/votes.js');
const root=resolve('dist');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'};
createServer(async(req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1:5500');
 if(url.pathname==='/api/votes')return handler(req,res);
 let path=decodeURIComponent(url.pathname);
 if(/^\/(salle|vote|animateur)\/?$/.test(path))path=path.replace(/\/$/,'')+'/index.html';
 if(path==='/')path='/index.html';
 const file=resolve(root,'.'+path);
 if(!file.startsWith(root+sep)){res.writeHead(403);res.end();return;}
 try{const data=await readFile(file);res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream'});res.end(data);}
 catch{res.writeHead(404);res.end();}
}).listen(5500,'127.0.0.1',()=>console.log('Local memory preview http://127.0.0.1:5500'));
