import {defineConfig,type Plugin} from 'vite';
import {resolve} from 'node:path';
import {realpathSync} from 'node:fs';
import handler from './api/votes.js';
import approvedCopy from './src/copy.json';
function htmlCopy():Plugin {
 const escape=(value:string)=>value.replace(/[&<>"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[char]!));
 return {name:'approved-html-copy',transformIndexHtml(html){
  const copy=approvedCopy as any;
  return html.replaceAll('%APP_TITLE%',escape(copy.meta.title)).replaceAll('%APP_DESCRIPTION%',escape(copy.meta.description)).replaceAll('%GAME_TITLE%',escape(copy.game.title));
 }};
}
function localVotes():Plugin {
 const attach=(server:any)=>{server.middlewares.use((req:any,res:any,next:()=>void)=>{
  const url=new URL(req.url||'/', 'http://localhost');
  if(url.pathname==='/salle'||url.pathname==='/vote'||url.pathname==='/animateur'){req.url=`${url.pathname}/${url.search}`;return next();}
  if(url.pathname!=='/api/votes')return next();
  void handler(req,res);
 });};
 return {name:'shared-vote-server',configureServer:attach,configurePreviewServer:attach};
}
const fonts = ['bricolage-grotesque', 'figtree'].map(name => realpathSync(resolve(`node_modules/@fontsource-variable/${name}`)));
export default defineConfig({cacheDir:'.tmp/vite',plugins:[htmlCopy(),localVotes()],build:{rollupOptions:{input:{game:resolve('index.html'),salle:resolve('salle/index.html'),vote:resolve('vote/index.html'),animateur:resolve('animateur/index.html')}},target:'es2022'},server:{fs:{strict:true,allow:[resolve('.'),...fonts]}},preview:{host:'0.0.0.0'}});
