import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {webkit} from 'playwright';
import {browserContextFor} from './browser-context.mjs';
const origin=process.env.TEST_ORIGIN||'http://127.0.0.1:5471';
const dir=process.env.TEST_OUTPUT||'proverka/zal-polnyj';await mkdir(dir,{recursive:true});
const browser=await webkit.launch({headless:true,executablePath:process.env.WEBKIT_BIN||'/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh',env:{...process.env,__EGL_VENDOR_LIBRARY_FILENAMES:new URL('../scripts/egl-mesa.json',import.meta.url).pathname,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'}});
const errors=[],geometry=[],counts=[];const session=`zal-polnyj-${Date.now()}`;
const spark='m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5Z';
const watch=page=>{page.setDefaultTimeout(20000);page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});};
try{
 const pages=[];
 for(const path of ['salle','vote','vote','animateur']){
  const mobile=path!=='salle';const context=await browserContextFor(browser,origin,{viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile});
  const page=await context.newPage();watch(page);await page.goto(`${origin}/${path}?session=${session}`);pages.push(page);
 }
 const [hall,phone1,phone2,host]=pages;
 const checkCounts=async(connected,chosen)=>{
  for(const page of [hall,host]){
   await page.waitForFunction(({connected,chosen})=>document.querySelector('[data-connected]')?.textContent===String(connected)&&document.querySelector('[data-chosen]')?.textContent===String(chosen),{connected,chosen});
   assert.equal(await page.locator('[data-connected]').count(),1);assert.equal(await page.locator('[data-chosen]').count(),1);
   assert.equal(await page.locator('[data-connected]').evaluate(e=>getComputedStyle(e).fontSize),await page.locator('[data-chosen]').evaluate(e=>getComputedStyle(e).fontSize));
  }
  counts.push({connected,chosen});console.log('counts',connected,chosen);
 };
 const portrait=async(page,selector)=>{
  await page.locator(`${selector} img[src^="/michel/"]`).first().waitFor({state:'attached'});
  assert.ok(await page.locator(`${selector} img`).evaluateAll(images=>images.every(i=>i.complete&&i.naturalWidth>0&&i.getAttribute('src').endsWith('.png'))));
  assert.equal(await page.locator(`${selector} svg,.hero-portrait svg`).count(),0);
 };
 // Check the presentation and participation panel throughout each stage.
 const layout=async()=>hall.evaluate(()=>{
  const box=s=>document.querySelector(s).getBoundingClientRect().toJSON();
  const qr=box('.qr-code'),panel=box('.qr-panel'),stats=box('.live-status');
  const intersects=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;
  const issues=[];
  if(document.querySelector('.michel-lane,img[src*="/michel/"],image[href*="/michel/"]'))issues.push('Michel present');
  for(const selector of ['[data-connected]','[data-chosen]']){
   const el=document.querySelector(selector),r=el.getBoundingClientRect();
   if(!r.width||!r.height||!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))issues.push(selector+' covered');
  }
  for(const s of ['.hall-content','.live-status']){
   const el=document.querySelector(s);if(+getComputedStyle(el).opacity===0)continue;
   const r=el.getBoundingClientRect();if(intersects(qr,r))issues.push(s+' overlaps QR');
   if(s==='.hall-content'&&intersects(stats,r))issues.push(s+' overlaps counters');
   if(r.left<-.5||r.right>innerWidth+.5||r.top<-.5||r.bottom>innerHeight+.5)issues.push(s+' outside');
  }
  for(const r of [qr,panel,stats])if(r.left<0||r.top<0||r.right>innerWidth+.5||r.bottom>innerHeight+.5)issues.push('audience outside');
  const hit=document.elementFromPoint(qr.x+qr.width/2,qr.y+qr.height/2);
  if(!hit?.closest('.qr-code'))issues.push('QR covered');
  if(document.documentElement.scrollWidth>innerWidth||document.documentElement.scrollHeight>innerHeight)issues.push('overflow');
  return {viewport:{width:innerWidth,height:innerHeight},qr,panel,stats,issues};
 });
 const checkHall=async(stage,capture=false)=>{
  assert.equal(await hall.locator('button,[role="button"]').count(),0);
  for(const viewport of [{width:1440,height:900},{width:1280,height:720}]){
   await hall.setViewportSize(viewport);await hall.waitForTimeout(700);
   for(let i=0;i<(capture?45:3);i++){
    const result=await layout();assert.deepEqual(result.issues,[],`${stage}: ${JSON.stringify(result)}`);
    if(i===0)geometry.push({stage,...result});await hall.waitForTimeout(200);
   }
   if(capture)await hall.screenshot({path:`${dir}/salle-${viewport.width}x${viewport.height}-2-1.png`});
  }
 };
 await hall.locator('.hall[data-ready="true"]').waitFor();await host.locator('.next:enabled').waitFor();
 await checkCounts(2,0);await checkHall('intro');
 await host.locator('.next').click();
 await phone1.locator('[data-choice="type2"]').waitFor();await portrait(phone1,'.vote-michel');
 await phone1.screenshot({path:`${dir}/vote-390x844.png`});
 for(const [stage,choice,nextStage] of [['diagnosis','type2','age'],['age','55','city'],['city','lyon','done']]){
  await checkCounts(2,0);
  await phone1.locator(`[data-choice="${choice}"]`).click();await checkCounts(2,1);
  if(stage==='diagnosis'){
   await checkHall(stage,true);await host.screenshot({path:`${dir}/animateur-390x844-2-1.png`});
   assert.ok(await host.locator('.next').evaluate(e=>{const r=e.getBoundingClientRect();return r.width>300&&r.height>=70&&r.bottom<=innerHeight;}));
   assert.ok(await host.locator('.stats').evaluate(e=>{const r=e.getBoundingClientRect();return r.y>=0&&r.bottom<=innerHeight;}));
  }
  await phone2.locator(`[data-choice="${choice}"]`).click();await checkCounts(2,2);
  console.log('advance',stage);await host.locator('.next:enabled').click();await host.locator(`.console[data-stage="${nextStage}"]`).waitFor();await checkCounts(2,0);
  if(stage==='diagnosis'){
   await phone1.reload();await phone1.locator('[data-choice="55"]').waitFor();await checkCounts(2,0);
   const tab=await phone1.context().newPage();watch(tab);await tab.goto(`${origin}/vote?session=${session}`);await tab.locator('[data-choice="55"]').waitFor();
   await checkCounts(2,0);await tab.close();
  }
 }
 await hall.locator('.hall[data-stage="done"]').waitFor();await checkHall('done');
 for(const phone of [phone1,phone2]){await phone.locator('.vote-study-list a').first().waitFor();assert.equal(await phone.locator('.vote-study-list a').count(),6);}
 console.log('reset');host.once('dialog',d=>d.dismiss());await host.locator('.reset:enabled').click();assert.ok(await host.locator('.next').isDisabled());
 const rejoinRequests=[0,0];
 for(const [index,phone] of [phone1,phone2].entries())phone.on('request',request=>{
  if(new URL(request.url()).searchParams.get('action')==='join')rejoinRequests[index]++;
 });
 const resetResponse=host.waitForResponse(response=>new URL(response.url()).searchParams.get('action')==='reset');
 host.once('dialog',d=>d.accept());await host.locator('.reset:enabled').click();
 const cleared=await (await resetResponse).json();
 assert.equal(cleared.connected,0);assert.equal(cleared.chosen,0);
 counts.push({connected:0,chosen:0,source:'reset response'});
 await host.locator('.console[data-stage="intro"]').waitFor();
 await checkCounts(2,0);assert.deepEqual(rejoinRequests,[1,1]);
 await hall.waitForTimeout(2500);await checkCounts(2,0);
 assert.deepEqual(rejoinRequests,[1,1],'each open phone joins once after reset, not on every poll');
 const homeContext=await browserContextFor(browser,origin,{viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const home=await homeContext.newPage();watch(home);
 console.log('home');await home.goto(origin,{waitUntil:'networkidle'});await home.locator('#global-search').waitFor();
 assert.equal(await home.locator('.search-badge path').getAttribute('d'),spark);
 // Compare the unchanged search badge with its original SVG rendering.
 const badge=home.locator('.search-badge'),before=await badge.screenshot(),svg=await badge.locator('svg').evaluate(e=>e.outerHTML);
 await badge.locator('svg').evaluate((e,path)=>{e.outerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;},spark);
 assert.deepEqual(await badge.screenshot(),before);await badge.locator('svg').evaluate((e,html)=>e.outerHTML=html,svg);
 await home.evaluate(async()=>{const end=document.documentElement.scrollHeight-innerHeight;for(const y of [end/3,end*2/3,end,end*2/3,end/3,0]){scrollTo(0,y);await new Promise(r=>setTimeout(r,100));}});
 assert.equal(await home.evaluate(()=>scrollY),0);
 await home.locator('[data-action="start"][data-value="type2"]').click();await home.waitForTimeout(550);
 // Type 2 starts the lantern route. Select type 1, then revisit step 1 to
 // exercise all five question-card screens of the main conversation.
 await home.locator('[data-action="answer"][data-value="me"]').click();await home.waitForTimeout(550);
 await home.locator('[data-action="answer"][data-value="type1"]').click();await home.waitForTimeout(550);
 await home.locator('[data-action="route"][data-value="0"]').click();
 for(const [index,choice] of ['me','type1','55–64','Lyon','near'].entries()){
  await home.locator('.question-card').waitFor();await home.waitForTimeout(700);
  assert.equal(await home.locator('.question-card .little-stamp path').getAttribute('d'),spark);
  assert.equal(await home.locator('.question-card .little-stamp path').count(),1);
  await home.evaluate(()=>scrollTo(0,0));await home.screenshot({path:`${dir}/conversation-step-${index+1}-390x844.png`});
  await home.locator(`[data-action="answer"][data-value="${choice}"]`).click();
 }
 await home.locator('main.results').waitFor();
 assert.deepEqual(errors,[]);
 await writeFile(`${dir}/checks.json`,JSON.stringify({origin,session,passed:true,counts,geometry,errors,sparkSteps:5,reset:'0/0 response, then open phones rejoin automatically to 2/0',rejoinRequests},null,2)+'\n');
 console.log('PASS: WebKit, two phones, counters, three rounds, reset, five sparks, scrolling, phone portrait and unobstructed hall QR/counters');
}catch(error){console.error(error);throw error;}finally{
 for(const context of browser.contexts())await context.unrouteAll({behavior:'wait'});
 await browser.close();
}
