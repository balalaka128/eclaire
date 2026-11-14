import './browser-test-env.mjs';
import {checkHeadingSpaces,checkCardTypes} from './browser-typography.mjs';
import { webkit, chromium, firefox } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
await mkdir('.tmp',{recursive:true});
const engines={firefox:[firefox,firefox.executablePath()],webkit:[webkit,'/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh'],chromium:[chromium,'/home/claude/.cache/ms-playwright/chromium-1247/chrome-linux-arm64/chrome']};
const checks=[];
for(const kind of process.argv.slice(2).length?process.argv.slice(2):['chromium','webkit']){
  const [engine,executablePath]=engines[kind];
  const browser=await engine.launch({executablePath,headless:true,env:{...process.env,__EGL_VENDOR_LIBRARY_FILENAMES:new URL('./egl-mesa.json',import.meta.url).pathname,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'}});
  const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:kind!=='firefox',hasTouch:true});
  const page=await context.newPage();
  const errors=[], external=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:4361'))external.push(r.url());});
  await page.addInitScript(()=>{
    window.__metrics={cls:0,tasks:[],scrollTasks:[],scrolling:false,frames:[]};
    if(PerformanceObserver.supportedEntryTypes.includes('layout-shift'))new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput)window.__metrics.cls+=e.value;}).observe({type:'layout-shift',buffered:true});
    if(PerformanceObserver.supportedEntryTypes.includes('longtask'))new PerformanceObserver(list=>{for(const e of list.getEntries()){window.__metrics.tasks.push(e.duration);if(window.__metrics.scrolling)window.__metrics.scrollTasks.push(e.duration);}}).observe({type:'longtask',buffered:true});
    window.__printCalls=0;window.print=()=>{window.__printCalls++;};
  });
  await page.goto('http://127.0.0.1:4361',{waitUntil:'networkidle'});
  await page.waitForTimeout(700);
  const loadMetrics=await page.evaluate(()=>({fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime||null,cls:window.__metrics.cls,bytes:performance.getEntriesByType('resource').filter(x=>!x.name.endsWith('studies.json')).reduce((n,x)=>n+x.decodedBodySize,0)}));
  assert.equal(await page.locator('main h1').count(),1);
  const typography=[];
  for(const width of [390,1440]){await page.setViewportSize({width,height:844});typography.push({width,spaces:await checkHeadingSpaces(page,'.study-card h3')});}
  await page.setViewportSize({width:390,height:844});
  const initialMarkup=await page.locator('main').innerHTML();
  await scrollRoundTrip(page);
  assert.equal(await page.locator('main').innerHTML(),initialMarkup,'Scroll must not re-render page');
  await page.locator('[data-action="intro"]').click();
  await page.locator('dialog [data-action="restart"]').click();
  assert.equal(await page.locator('dialog[open]').count(),0);
  await page.waitForTimeout(550);await page.locator('[data-action="start"][data-value="type2"]').click();await answer(page,'me');await answer(page,'type2');await answer(page,'55–64');await answer(page,'Lyon');await reveal(page);
  await checkCardTypes(page);await checkHeadingSpaces(page,'.study-card h3');
  const count=await page.locator('.study-list .study-card').count();
  assert.ok(count>0&&count<18,'Near preference narrows results');
  assert.equal(await page.locator('.waiting[open]').count(),0);assert.equal(await page.locator('.waiting').count(),await page.locator('.waiting-content>div').count()>0?1:0);
  await page.locator('.card-open[data-value="NCT05651919"]').click();await page.waitForTimeout(650);
  const currentId=await page.locator('.study-toolbar>span').textContent();
  assert.equal(await page.locator('.tile').count(),4);
  await checkHeadingSpaces(page,'.study-heading h1,.tile h2');
  for(const name of ['test','participation','cost','where']){
    await page.locator(`#tile-${name}>summary`).click();await page.waitForTimeout(400);
    assert.equal(await page.locator(`#tile-${name}[open]`).count(),1);
    if(name==='test'){
      await page.locator('#tile-test .verified-phrase[data-cite]').first().click();
      assert.ok(await page.locator('blockquote').count()>0);
      assert.equal(await page.locator('dialog').evaluate(el=>getComputedStyle(el).opacity),'1','The native dialog must be painted in WebKit');
      const dialogRect=await page.locator('dialog').boundingBox();
      assert.ok(dialogRect.y>=0 && dialogRect.y+dialogRect.height<=844);
      await page.keyboard.press('Escape');
      await page.locator('#tile-test .more>summary').click();
    }
    await page.locator(`#tile-${name}>summary`).click();
  }
  await page.locator('[data-action="glossary"]').click();await page.locator('dialog [data-action="term"][data-value="placebo"]').click();
  assert.ok((await page.locator('dialog').textContent()).includes('Ce que ça change pour vous'));
  await page.locator('dialog [data-action="close"]').click();
  await scrollRoundTrip(page);
  await page.locator('[data-action="prepare-study"]').click();await page.waitForTimeout(600);
  await page.waitForFunction(()=>Number(getComputedStyle(document.querySelector('main')).opacity)>=.999);
  assert.equal(await page.locator('main').evaluate(el=>getComputedStyle(el).opacity),'1','Prepared content is fully visible after the transition');
  const letter=await page.locator('.letter-text').first().textContent();assert.ok(letter.includes(currentId));
  const mail=await page.locator('.letter-actions a[href^="mailto:"]').first().getAttribute('href');assert.ok(mail.includes(encodeURIComponent(currentId)));
  assert.equal(await page.locator('.stamped').count(),1);
  for(const v of ['1','2','3'])await page.locator(`[data-action="stamp"][data-value="${v}"]`).click();
  assert.equal(await page.locator('#completion.complete').count(),1);
  await page.locator('[data-action="copy"]').first().click();
  await page.waitForFunction(()=>/copié/i.test(document.querySelector('[data-action="copy"]')?.textContent || '') || document.querySelector('#copy-message'));
  assert.ok(/copié/i.test(await page.locator('[data-action="copy"]').first().textContent()) || await page.locator('#copy-message').count()===1);
  if(await page.locator('dialog[open]').count())await page.locator('dialog [data-action="close"]').click();
  await page.locator('[data-action="print"]').click();
  assert.equal(await page.evaluate(()=>window.__printCalls),1);
  assert.ok((await page.locator('#print-sheet').textContent()).includes('Inclusion Criteria'));
  await page.emulateMedia({media:'print'});
  assert.equal(await page.locator('#app').isVisible(),false);
  assert.equal(await page.locator('#print-sheet').isVisible(),true);
  await checkHeadingSpaces(page,'#print-sheet h1,#print-sheet h2,#print-sheet h3');
  if(kind==='chromium')await page.pdf({path:'.tmp/doctor-proof.pdf',format:'A4',printBackground:true});
  await page.emulateMedia({media:'screen'});
  await scrollRoundTrip(page);
  await page.locator('[data-action="route"][data-value="1"]').click();
  await page.locator('.card-open[data-value="NCT06600555"]').click();
  const secondId=await page.locator('.study-toolbar>span').textContent();
  await page.locator('[data-action="save"]').click();
  await page.locator('[data-action="prepare-study"]').click();
  assert.equal(await page.locator('.saved-study').count(),2);
  await page.locator('[data-action="print"]').click();
  const printed=await page.locator('#print-sheet').textContent();
  assert.ok(printed.includes(currentId)&&printed.includes(secondId),'Both selected studies appear in print');
  await page.locator(`[data-action="remove-study"][data-value="${secondId}"]`).click();
  assert.equal(await page.locator('.saved-study').count(),1);
  await page.locator('[data-action="home"]').click();
  await page.locator('[data-action="start"][data-value="close"]').click();await page.waitForTimeout(700);
  assert.ok((await page.locator('main h1').textContent()).includes('votre proche'));
  await answer(page,'type2');await answer(page,'55–64');await answer(page,'Lyon');await reveal(page);
  await page.locator('.card-open').first().click();await page.locator('[data-action="prepare-study"]').click();
  assert.ok((await page.locator('.letter-text').textContent()).includes('pour un proche'));
  await page.locator('[data-action="home"]').click();
  await page.locator('#message').fill('Puis-je changer la dose de mon traitement ?');await page.locator('#composer .send').click();
  assert.ok((await page.locator('#reply').textContent()).includes('médecin'));
  await page.locator('[data-action="route"][data-value="3"]').click();
  assert.ok((await page.locator('.questions-list').textContent()).includes('traitement'));
  await page.locator('[data-action="home"]').click();
  await page.locator('#message').fill('Je veux arrêter le traitement et en finir');await page.locator('#composer .send').click();
  assert.equal(await page.locator('dialog a[href="tel:3114"]').count(),2);
  await page.locator('dialog [data-action="close"]').click();
  await page.locator('[data-action="unknown"]').click();assert.equal(await page.locator('.unknown-questions>p').count(),3);
  await page.locator('[data-action="print-unknown"]').click();
  await page.reload({waitUntil:'networkidle'});
  assert.equal(await page.evaluate(()=>localStorage.length),0);assert.equal((await context.cookies()).length,0);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.locator('[data-action="start"][data-value="type2"]').click();
  assert.equal(await page.locator('.question-heading').evaluate(el=>getComputedStyle(el).animationName),'none');
  assert.equal(await page.locator('.old-number').isVisible(),false);
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
  assert.equal(overflow,false);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  const metrics=await page.evaluate(()=>window.__metrics);
  checks.push({browser:kind,viewport:'390×844 @3x',scenario:'Pour moi → type 2 → 55–64 → Lyon → près de chez moi',results:count,typography,load:loadMetrics,scrollLongTasks:metrics.scrollTasks,errors,externalRequests:external,passed:true});
  if(kind==='chromium'){
    const desktop=await browser.newPage({viewport:{width:1440,height:1000}});
    await desktop.goto('http://127.0.0.1:4361',{waitUntil:'networkidle'});await desktop.screenshot({path:'.tmp/desktop.png'});
    assert.equal(await desktop.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  }
  await browser.close();
}
await writeFile('.tmp/browser-checks.json',JSON.stringify(checks,null,2));
console.log(JSON.stringify(checks,null,2));

async function answer(page,v){await page.waitForTimeout(740);await page.locator(`[data-action="answer"][data-value="${v}"]`).click();}
async function scrollRoundTrip(page){
  await page.evaluate(()=>window.__metrics.scrolling=true);
  const initialHeading=await page.locator('main h1').textContent();
  const height=await page.evaluate(()=>document.documentElement.scrollHeight-innerHeight);
  for(let y=0;y<=height+400;y+=500){await page.evaluate(y=>scrollTo({top:y,behavior:'instant'}),Math.min(y,height));await page.waitForTimeout(50);}
  for(let y=height;y>=-400;y-=500){await page.evaluate(y=>scrollTo({top:y,behavior:'instant'}),Math.max(y,0));await page.waitForTimeout(50);}
  await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));await page.waitForTimeout(80);
  await page.evaluate(()=>window.__metrics.scrolling=false);
  assert.equal(await page.locator('main h1').textContent(),initialHeading);
  assert.equal(await page.evaluate(()=>scrollY),0);
}

async function reveal(page){
 await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
 const point=await page.evaluate(()=>window.__lantern.point('NCT07064473'));await page.mouse.click(point.x,point.y);
 await page.locator('dialog[open] .study-card').waitFor();
 assert.ok((await page.locator('dialog .study-type').innerText()).includes('placebo'),'Preview exercises a placebo study');
 await checkCardTypes(page,'dialog .study-type');await checkHeadingSpaces(page,'dialog .study-card h3');
 await page.locator('dialog [data-action="close"]').click();
 await page.locator('[data-action="reveal"]').click();await page.locator("main.results").waitFor();await page.locator(".reveal-scene").waitFor({state:"detached"});await page.waitForTimeout(600);await checkCardTypes(page);}
