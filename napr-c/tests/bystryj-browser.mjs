import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {webkit} from 'playwright';
const origin=process.env.TEST_ORIGIN||'http://127.0.0.1:4344';
const run=origin.startsWith('https:')?'production':'local';
const dir='proverka/schetchiki';await mkdir(dir,{recursive:true});
const browser=await webkit.launch({headless:true,executablePath:'/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh',env:{...process.env,__EGL_VENDOR_LIBRARY_FILENAMES:new URL('../scripts/egl-mesa.json',import.meta.url).pathname,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'}});
const errors=[],geometry=[];const session=`schetchiki-${Date.now()}`;
try{
 const pages=[];
 for(const path of ['salle','vote','vote','animateur']){
  const mobile=path!=='salle';const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile});
  if(run==='production')await context.route('**/*',async route=>route.fulfill({response:await route.fetch()}));
  const page=await context.newPage();page.setDefaultTimeout(20000);page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`${origin}/${path}?session=${session}`);pages.push(page);
 }
 const [hall,phone1,phone2,host]=pages;const phones=[phone1,phone2];
 const ready=()=>host.waitForFunction(()=>document.querySelector('.host-next')&&!document.querySelector('.host-next').disabled);
 const checkCounts=async(connected,chosen)=>{
  for(const page of [hall,host])await page.waitForFunction(({connected,chosen})=>document.querySelector('[data-connected]')?.textContent===String(connected)&&document.querySelector('[data-chosen]')?.textContent===String(chosen),{connected,chosen});
 };
 const checkMichel=async(page,selector,asset='smile.png')=>{
  await page.locator(`${selector} img[src="/michel/${asset}"]`).waitFor();
  assert.ok(await page.locator(`${selector} img`).evaluate(img=>img.complete&&img.naturalWidth>0));
  assert.equal(await page.locator(`${selector} svg`).count(),0);
 };
 const checkHall=async stage=>{
  assert.equal(await hall.locator('.host-next,.host-reset,.restart,.host-controls,button[data-answer]').count(),0);
  if(['diagnosis','age','city'].includes(stage)){
   const answers=await hall.locator('[data-answer]').evaluateAll(nodes=>nodes.map(node=>{const style=getComputedStyle(node);return {background:style.backgroundColor,border:style.borderTopWidth,count:node.querySelector('.answer-count')?.textContent};}));
   for(const answer of answers){assert.equal(answer.background,'rgba(0, 0, 0, 0)');assert.equal(answer.border,'0px');assert.equal(answer.count,'0');}
  }
  for(const viewport of [{width:1440,height:900},{width:1280,height:720},{width:390,height:844}]){
   await hall.setViewportSize(viewport);await hall.waitForTimeout(400);
   const bounds=await hall.evaluate(()=>{
    const rect=selector=>{const e=document.querySelector(selector);if(!e||e.hidden)return null;const r=e.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};
    return {qr:rect('.qr-panel'),code:rect('.qr-code'),content:rect('.hall-intro[hidden]')||rect('.hall-intro:not([hidden])'),question:rect('.hall-question:not([hidden])'),counter:rect('.counter-wrap:not([hidden])'),participation:rect('.session-counts'),width:innerWidth,height:innerHeight};
   });
   if(stage!=='done'){
    assert.ok(bounds.qr&&bounds.qr.y>=0&&bounds.qr.bottom<=viewport.height&&bounds.qr.right<=viewport.width,JSON.stringify(bounds));
    assert.ok(bounds.code.width>=(viewport.width===390?150:190)&&bounds.code.height>=(viewport.width===390?150:190));
    const counts=bounds.participation;
    assert.ok(counts.x>=0&&counts.y>=0&&counts.right<=viewport.width&&counts.bottom<=viewport.height,JSON.stringify(bounds));
    assert.ok(counts.x>=bounds.code.right||counts.y>=bounds.code.bottom||counts.right<=bounds.code.x||counts.bottom<=bounds.code.y,`counts overlap QR: ${JSON.stringify(bounds)}`);
    for(const box of [bounds.content,bounds.question,bounds.counter].filter(Boolean))assert.ok(box.bottom<=bounds.qr.y||box.right<=bounds.qr.x||box.x>=bounds.qr.right,`${stage}: overlap ${JSON.stringify(bounds)}`);
   }
   geometry.push({stage,viewport,...bounds});
   await hall.screenshot({path:`${dir}/${run}-salle-${viewport.width}x${viewport.height}-${stage}.png`});
  }
  await hall.setViewportSize({width:1440,height:900});
 };
 await ready();await hall.locator('.hall-intro:not([hidden])').waitFor();await checkCounts(2,0);await checkHall('intro');await checkMichel(hall,'.michel-card .hero-portrait','body-clean.png');
 await host.screenshot({path:`${dir}/${run}-animateur-390x844.png`});
 assert.ok(await host.locator('.session-counts').evaluate(e=>{const r=e.getBoundingClientRect();return r.x>=0&&r.y>=0&&r.right<=innerWidth&&r.bottom<=innerHeight;}));
 assert.ok(await host.locator('.host-reset').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight));
 assert.ok(await host.locator('.host-next').evaluate(e=>{const r=e.getBoundingClientRect();return r.width>300&&r.height>=90&&r.bottom<innerHeight;}));
 await hall.keyboard.press('Enter');await hall.waitForTimeout(1200);assert.ok(await hall.locator('.hall-intro').isVisible());
 await host.locator('.host-next').click();
 for(const [stage,choice] of [['diagnosis','type2'],['age','55'],['city','lyon']]){
  await Promise.all(phones.map(p=>p.locator(`[data-choice="${choice}"]`).waitFor()));
  await hall.locator(`[data-answer="${choice}"]`).waitFor();await checkHall(stage);
  await checkCounts(2,0);
  await checkMichel(phone1,'.vote-michel');
  if(stage==='diagnosis')await phone1.screenshot({path:`${dir}/${run}-vote-michel.png`});
  await phone1.locator(`[data-choice="${choice}"]`).click();await checkCounts(2,1);
  if(stage==='diagnosis'){
   await hall.screenshot({path:`${dir}/${run}-salle-2-1.png`});
   await host.screenshot({path:`${dir}/${run}-animateur-2-1.png`});
  }
  await phone2.locator(`[data-choice="${choice}"]`).click();await checkCounts(2,2);
  assert.equal(await hall.locator(`[data-answer="${choice}"] .answer-count`).textContent(),'2');
  await hall.screenshot({path:`${dir}/${run}-salle-${stage}-votes.png`});
  await ready();await host.locator('.host-next').click();
  await Promise.all(phones.map(p=>p.locator('.vote-room-answer').waitFor()));
  await checkCounts(2,0);
  if(stage==='diagnosis'){
   await phone1.reload();await phone1.locator('[data-choice="55"]').waitFor();await checkCounts(2,0);
   const reopened=await phone1.context().newPage();await reopened.goto(`${origin}/vote?session=${session}`);
   await reopened.locator('[data-choice="55"]').waitFor();await checkCounts(2,0);await reopened.close();
  }
 }
 await hall.locator('.hall.complete').waitFor();await checkHall('done');
 for(const phone of phones){await phone.locator('.vote-study-list a').first().waitFor();assert.equal(await phone.locator('.vote-study-list a').count(),6);}
 assert.ok(await host.locator('.host-next').isDisabled());
 host.once('dialog',d=>d.dismiss());await host.locator('.host-reset').click();assert.ok(await host.locator('.host-next').isDisabled());
 host.once('dialog',d=>d.accept());await host.locator('.host-reset').click();await ready();await hall.locator('.hall-intro:not([hidden])').waitFor();await checkCounts(2,0);
 assert.deepEqual(errors,[]);
 await writeFile(`${dir}/${run}.json`,JSON.stringify({origin,session,passed:true,errors,geometry},null,2));
 console.log(`PASS ${run}: WebKit hall 1440×900/1280×720/390×844, 2 voting phones, animateur 390×844, three voted rounds, six final studies, reset confirmation.`);
}finally{await browser.close();}
