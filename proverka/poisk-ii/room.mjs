import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
const require=createRequire(new URL('../../napr-c/package.json',import.meta.url));
const {webkit}=require('playwright');
const origin=process.env.TEST_ORIGIN||'http://127.0.0.1:4355';
const prod=origin.startsWith('https:');
const browser=await webkit.launch({headless:true,executablePath:'/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh',env:{...process.env,__EGL_VENDOR_LIBRARY_FILENAMES:new URL('../../napr-c/scripts/egl-mesa.json',import.meta.url).pathname,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'}});

const results=[],errors=[];
try{
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await context.route('**/*',async route=>route.fulfill({response:await route.fetch()}));
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 for(const [path,selector] of [['/salle','.hall-intro'],['/animateur','.host-next:enabled'],['/vote','.vote-content']]){
  await page.goto(origin+path,{waitUntil:'networkidle'});
  await page.locator(selector).waitFor();
  if(path==='/salle'){assert.equal(await page.locator('.host-next').count(),0);assert.ok(await page.locator('.qr-code svg').isVisible());}
  if(path==='/vote')assert.ok((await page.locator('.vote-content').innerText()).trim().length>0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.screenshot({path:new URL('prod'+path.replace('/','-')+'-390.png',import.meta.url).pathname});
  results.push({path,visible:true,overflow:false});
 }
 assert.deepEqual(errors,[]);
 await context.unrouteAll({behavior:'wait'});await context.close();
 await writeFile(new URL('room-checks.json',import.meta.url),JSON.stringify({origin,results,errors},null,2));
 console.log(JSON.stringify({origin,results,errors}));
}finally{await browser.close();}
