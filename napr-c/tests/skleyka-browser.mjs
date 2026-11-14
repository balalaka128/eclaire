import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {webkit} from 'playwright';
import copy from '../src/copy.json' with {type:'json'};
const origin=process.env.TEST_ORIGIN||'http://127.0.0.1:4344',dir=process.env.TEST_OUTPUT_DIR||'proverka/skleyka';await mkdir(dir,{recursive:true});
const browser=await webkit.launch({headless:true,executablePath:'/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh',env:{...process.env,__EGL_VENDOR_LIBRARY_FILENAMES:new URL('../scripts/egl-mesa.json',import.meta.url).pathname,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'}});
const errors=[],results=[];const session=`skleyka-${Date.now()}`;
const spark='m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5Z';
try{
 for(const viewport of [{width:390,height:844},{width:1440,height:900}]){
  const context=await browser.newContext({viewport,isMobile:viewport.width===390,hasTouch:viewport.width===390});
  if(origin.startsWith('https:'))await context.route('**/*',async route=>route.fulfill({response:await route.fetch()}));
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto(origin,{waitUntil:'networkidle'});await page.locator('#global-search').waitFor();
  assert.ok(await page.locator('.header-salle').isVisible());assert.equal(await page.locator('.header-salle').getAttribute('href'),'/salle?restart=1');
  const badge=page.locator('.search-badge');
  assert.equal(await badge.locator('path').getAttribute('d'),spark);
  const badgeAfter=await badge.screenshot();
  const current=await badge.locator('svg').evaluate(e=>e.outerHTML);
  await badge.locator('svg').evaluate((e,path)=>{e.outerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;},spark);
  assert.deepEqual(await badge.screenshot(),badgeAfter,'Recherche IA is pixel-identical to its previous SVG');
  await badge.locator('svg').evaluate((e,html)=>{e.outerHTML=html;},current);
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
  await page.locator('.header-salle').evaluate((e,session)=>{e.href='/salle?restart=1&session='+session;},session);
  await page.locator('.header-salle').click();await page.waitForURL(url=>url.pathname==='/salle'&&!url.searchParams.has('restart'));
  await page.locator('.hall-intro').waitFor();await page.waitForLoadState('networkidle');
  assert.match(await page.locator('.hall-intro').innerText(),/Michel/);assert.doesNotMatch(await page.locator('body').innerText(),/\bClaire\b/);
  assert.ok(await page.locator('.qr-code').isVisible());assert.equal(context.pages().length,1);
  await page.screenshot({path:`${dir}/salle-${viewport.width}.png`,fullPage:true});
  assert.equal(await page.locator('.host-next, .host-reset').count(),0);
  const host=await context.newPage();
  host.on('pageerror',e=>errors.push(e.message));host.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await host.goto(origin+'/animateur?session='+session,{waitUntil:'networkidle'});
  await host.locator('.host-next:enabled').waitFor();
  await host.locator('.host-next').click();
  await page.locator('.hall-question h1').waitFor();
  assert.ok((await page.locator('.hall-question h1').innerText()).trim());
  assert.ok(await page.locator('.counter-wrap').isVisible());
  assert.ok((await page.locator('.counter .digits').innerText()).trim());
  assert.equal(await page.locator('.host-next, .host-reset').count(),0);
  const voter=await context.newPage();
  voter.on('pageerror',e=>errors.push(e.message));voter.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await voter.goto(origin+'/vote?session='+session,{waitUntil:'networkidle'});
  await voter.locator('[data-choice="type2"]').click();
  await page.waitForFunction(()=>document.querySelector('[data-answer="type2"] .answer-count')?.textContent==='1');
  assert.equal(await page.locator('[data-connected]').innerText(),'1');
  assert.equal(await page.locator('[data-chosen]').innerText(),'1');
  await page.screenshot({path:`${dir}/salle-question-${viewport.width}.png`,fullPage:true});
  await host.close();await voter.close();
  if(viewport.width===390){
   await page.goto(origin,{waitUntil:'networkidle'});
   // The product deliberately locks successive answers for 500 ms.
   await page.locator('[data-action="start"][data-value="type2"]').click();await page.waitForTimeout(550);
   await page.locator('[data-action="answer"][data-value="me"]').click();await page.waitForTimeout(550);
   await page.locator('[data-action="answer"][data-value="type1"]').click();await page.waitForTimeout(550);
   await page.locator('.question-card').waitFor();
   const checkSpark=async()=>{
    assert.equal(await page.locator('.question-card .little-stamp path').getAttribute('d'),spark);
    assert.equal(await page.locator('.question-card .little-stamp svg').getAttribute('stroke-width'),'1.5');
   };
   await checkSpark();
   await mkdir('proverka/schetchiki',{recursive:true});
   await page.waitForTimeout(650);await page.evaluate(()=>scrollTo(0,0));
   await page.screenshot({path:'proverka/schetchiki/conversation-step-3-390x844.png'});
   await page.locator('[data-action="route"][data-value="0"]').click();await checkSpark();
   await page.waitForTimeout(650);await page.evaluate(()=>scrollTo(0,0));
   await page.screenshot({path:'proverka/schetchiki/conversation-step-1-390x844.png'});
   for(const choice of ['me','type1','55–64','Lyon']){
    await page.locator(`[data-action="answer"][data-value="${choice}"]`).click();await page.waitForTimeout(550);await checkSpark();
   }
  }
  results.push({viewport,searchResults:count,source:true,reminder:true,headerRoom:true,scroll:true,hostControls:true,hallQuestion:true,vote:true});
  await context.unrouteAll({behavior:'wait'});await context.close();
 }
 assert.deepEqual(errors,[]);console.log(JSON.stringify({origin,results,errors}));
 await writeFile(`${dir}/checks.json`,JSON.stringify({origin,results,errors},null,2));
}finally{for(const c of browser.contexts())await c.unrouteAll({behavior:'wait'});await browser.close();}
