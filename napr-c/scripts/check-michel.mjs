import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {webkit} from 'playwright';
const origin=process.env.TEST_ORIGIN||'http://127.0.0.1:4377';
const production=origin.startsWith('https:');
const browser=await webkit.launch({headless:true,executablePath:'/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh',env:{...process.env,__EGL_VENDOR_LIBRARY_FILENAMES:new URL('./egl-mesa.json',import.meta.url).pathname,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'}});
try {
 const c=await browser.newContext({viewport:{width:390,height:844}});c.setDefaultTimeout(20000);
 if(production)await c.route('**/*',async route=>route.fulfill({response:await route.fetch()}));
 const errors=[];const hall=await c.newPage();hall.on('pageerror',e=>errors.push(e.message));
 const statuses={};for(const path of ['/salle','/vote']){const r=await c.request.get(origin+path);statuses[path]=r.status();assert.equal(r.status(),200);}
 await hall.goto(origin+'/salle');
 await hall.waitForFunction(()=>!document.querySelector('.host-next')?.disabled);
 await hall.locator('.host-reset').evaluate(button=>button.click());
 await hall.locator('.hall-intro').waitFor();
 await hall.waitForFunction(()=>!document.querySelector('.host-next')?.disabled);
 assert.match(await hall.locator('.hall-intro').innerText(),/Michel, 58 ans, vit à Lyon\. Il a un diabète de type 2/);
 assert.equal(await hall.locator('.hero-portrait svg').count(),1);
 if(!production)await hall.screenshot({path:'video/michel-salle.png'});
 const phone=await c.newPage();phone.on('pageerror',e=>errors.push(e.message));
 await phone.goto(origin+'/vote');await phone.getByText('Aidons Michel à trouver une étude.',{exact:true}).waitFor();
 if(!production){
  await hall.locator('.host-next').click();
  await phone.locator('.vote-michel').waitFor();
  assert.match(await phone.locator('.vote-michel').innerText(),/Michel, 58 ans, Lyon/);
  await phone.screenshot({path:'video/michel-vote.png'});
  await hall.locator('.host-reset').evaluate(button=>button.click());await hall.locator('.hall-intro').waitFor();
 }
 for(const page of [hall,phone])assert.doesNotMatch(await page.locator('body').innerText(),/\bClaire\b/);
 const state=await (await c.request.get(origin+'/api/votes')).json();
 assert.equal(state.room.stage,'intro');assert.deepEqual(state.room.answers,{});assert.equal(state.total,0);
 assert.deepEqual(errors,[]);
 const result={origin,statuses,webkit:'390x844',stage:state.room.stage,total:state.total,errors};
 await writeFile(`video/michel-${production?'production':'local'}-checks.json`,JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}finally{await browser.close();}
