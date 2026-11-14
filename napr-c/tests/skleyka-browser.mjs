import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {webkit} from 'playwright';
import copy from '../src/copy.json' with {type:'json'};
const origin=process.env.TEST_ORIGIN||'http://127.0.0.1:4344',dir='proverka/skleyka';await mkdir(dir,{recursive:true});
const browser=await webkit.launch({headless:true,executablePath:'/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh',env:{...process.env,__EGL_VENDOR_LIBRARY_FILENAMES:new URL('../scripts/egl-mesa.json',import.meta.url).pathname,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'}});
const errors=[],results=[];
try{
 for(const viewport of [{width:390,height:844},{width:1440,height:900}]){
  const context=await browser.newContext({viewport,isMobile:viewport.width===390,hasTouch:viewport.width===390});
  if(origin.startsWith('https:'))await context.route('**/*',async route=>route.fulfill({response:await route.fetch()}));
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto(origin,{waitUntil:'networkidle'});await page.locator('#global-search').waitFor();
  assert.ok(await page.locator('.header-salle').isVisible());assert.equal(await page.locator('.header-salle').getAttribute('href'),'/salle?restart=1');
  await page.screenshot({path:`${dir}/home-${viewport.width}.png`});
  await page.evaluate(async()=>{const bottom=document.documentElement.scrollHeight-innerHeight;for(const y of [bottom/3,bottom*2/3,bottom,bottom*2/3,bottom/3,0]){scrollTo(0,y);await new Promise(r=>setTimeout(r,100));}});
  assert.equal(await page.evaluate(()=>scrollY),0);
  await page.locator('#search-query').fill('diabète de type 2, Lyon');await page.locator('#global-search [type="submit"]').click();
  await page.locator('main.results .study-card').first().waitFor();const count=await page.locator('main.results .study-card').count();assert.ok(count>0);
  assert.equal(await page.locator('#reminder-title').count(),1);
  const source=page.locator('main [data-action="card-source"]').first();await source.click();assert.equal(await source.getAttribute('aria-expanded'),'true');
  assert.ok(await page.locator('.card-evidence:not([hidden]) blockquote').first().isVisible());
  await page.screenshot({path:`${dir}/results-source-${viewport.width}.png`});
  await page.locator('main .card-open').first().click();await page.locator('main.study').waitFor();assert.equal(await page.locator('#reminder-title').count(),1);
  await page.screenshot({path:`${dir}/study-${viewport.width}.png`});
  await page.locator('[data-action="prepare-study"]').click();await page.locator('main.prepare').waitFor();
  assert.equal(await page.locator('[data-action="open-salle"]').count(),1);assert.equal(await page.locator('#reminder-title').count(),1);
  assert.equal(await page.locator('#salle-start-hint').textContent(),copy.copy.salleStartHint);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:`${dir}/prepare-${viewport.width}.png`});
  await page.locator('.header-salle').click();await page.waitForURL(url=>url.pathname==='/salle'&&!url.searchParams.has('restart'));
  await page.locator('.host-next:enabled').waitFor();await page.waitForLoadState('networkidle');
  assert.match(await page.locator('.hall-intro').innerText(),/Michel/);assert.doesNotMatch(await page.locator('body').innerText(),/\bClaire\b/);
  assert.ok(await page.locator('.qr-code').isVisible());assert.equal(context.pages().length,1);
  await page.screenshot({path:`${dir}/salle-${viewport.width}.png`,fullPage:true});
  results.push({viewport,searchResults:count,source:true,reminder:true,headerRoom:true,scroll:true});
  await context.unrouteAll({behavior:'wait'});await context.close();
 }
 assert.deepEqual(errors,[]);console.log(JSON.stringify({origin,results,errors}));
 await writeFile(`${dir}/checks.json`,JSON.stringify({origin,results,errors},null,2));
}finally{for(const c of browser.contexts())await c.unrouteAll({behavior:'wait'});await browser.close();}
