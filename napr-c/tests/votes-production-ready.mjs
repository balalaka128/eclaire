import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {webkit} from 'playwright';
import copy from '../src/copy.json' with {type:'json'};
const origin='https://eclaire-carnet-de-route.vercel.app';
const browser=await webkit.launch({headless:true,executablePath:'/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh',env:{...process.env,__EGL_VENDOR_LIBRARY_FILENAMES:new URL('../scripts/egl-mesa.json',import.meta.url).pathname,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'}});
try{
 const c=await browser.newContext({viewport:{width:390,height:844}});c.setDefaultTimeout(20000);
 await c.route('**/*',async route=>route.fulfill({response:await route.fetch()}));
 const statuses={};for(const path of ['/','/salle','/vote']){const r=await c.request.get(origin+path);statuses[path]=r.status();assert.equal(r.status(),200);}
 const hall=await c.newPage();await hall.goto(origin+'/salle');
 // The existing final screen hides host controls; invoke its existing reset handler.
 await hall.locator('.host-reset').evaluate(button=>button.click());
 await hall.locator('.hall-intro').waitFor();
 const phone=await c.newPage();await phone.goto(origin+'/vote');await phone.getByText(copy.game.voteWaitingTitle,{exact:true}).waitFor();
 const state=await (await c.request.get(origin+'/api/votes')).json();
 assert.equal(state.room.stage,'intro');assert.deepEqual(state.room.answers,{});assert.equal(state.total,0);assert.equal(state.answeredStage,undefined);
 await phone.screenshot({path:'.tmp/zal-otvet/production-waiting.png'});
 const result={origin,statuses,state,phoneWaiting:true};await writeFile('video/zal-otvet-production.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}finally{await browser.close();}
