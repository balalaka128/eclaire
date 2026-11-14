import './browser-test-env.mjs';
import {checkHeadingSpaces,checkCardTypes} from './browser-typography.mjs';
import {webkit,chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
const base='http://127.0.0.1:4361';
await mkdir('video',{recursive:true});await mkdir('.tmp/recordings',{recursive:true});
const engines={webkit:[webkit,'/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh'],chromium:[chromium,'/home/claude/.cache/ms-playwright/chromium-1247/chrome-linux-arm64/chrome']};
const launch=async name=>engines[name][0].launch({executablePath:engines[name][1],headless:true,env:{...process.env,__EGL_VENDOR_LIBRARY_FILENAMES:new URL('./egl-mesa.json',import.meta.url).pathname,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'}});
const patientOnly=!!process.env.PATIENT_ONLY;
const results=patientOnly?JSON.parse(await readFile('video/checks.json','utf8')):{mobile:{},room:{},videos:{}};
const errors=[];
const init=async page=>{
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{
  window.__printCalls=0;window.print=()=>window.__printCalls++;
  window.__metrics={cls:0,longTasks:[],scrolling:false};
  if(PerformanceObserver.supportedEntryTypes.includes('layout-shift'))new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput)window.__metrics.cls+=e.value;}).observe({type:'layout-shift',buffered:true});
  if(PerformanceObserver.supportedEntryTypes.includes('longtask'))new PerformanceObserver(list=>{if(window.__metrics.scrolling)window.__metrics.longTasks.push(...list.getEntries().map(e=>e.duration));}).observe({type:'longtask',buffered:true});
 });
};
async function roundtrip(page){
 const main=await page.locator('main').innerHTML();const headings=await page.locator('main h1').allTextContents();
 const nav=await page.evaluate(()=>performance.getEntriesByType('navigation').length);
 await page.evaluate(()=>window.__metrics.scrolling=true);
 const bottom=await page.evaluate(()=>document.documentElement.scrollHeight-innerHeight);
 for(const y of [...Array.from({length:8},(_,i)=>bottom*(i+1)/8),...Array.from({length:8},(_,i)=>bottom*(7-i)/8)]){await page.evaluate(y=>scrollTo({top:y,behavior:'instant'}),y);await page.waitForTimeout(90);}
 await page.evaluate(()=>window.__metrics.scrolling=false);
 assert.equal(await page.locator('main').innerHTML(),main,'scroll does not replace content');
 assert.deepEqual(await page.locator('main h1').allTextContents(),headings);
 assert.equal(await page.evaluate(()=>performance.getEntriesByType('navigation').length),nav);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'no overflow');
 assert.equal(await page.evaluate(()=>scrollY),0);
}
const browser=await launch('webkit');
try{
 const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true,recordVideo:{dir:'.tmp/recordings',size:{width:390,height:844}}});
 const page=await context.newPage();await init(page);
 const timeline=[];const started=Date.now();
 const mark=async name=>{await page.waitForTimeout(900);await page.screenshot({path:`video/${name}.png`,scale:'css'});timeline.push({name,at:(Date.now()-started)/1000});console.log('Captured',name);await page.waitForTimeout(700);};
 const click=async s=>page.locator(s).first().click();
 const answer=async v=>{await click(`[data-action="answer"][data-value="${v}"]`);await page.waitForTimeout(1400);};
 await page.goto(base,{waitUntil:'networkidle'});await mark('01-accueil');await roundtrip(page);
 await click('[data-action="start"][data-value="type2"]');
 await page.waitForTimeout(1400);await mark('02-monde');
 await page.evaluate(()=>window.__originalCanvas=document.querySelector('canvas'));
 const counts=[Number(await page.locator('.lantern-counter').getAttribute('data-value'))];
 await answer('me');counts.push(Number(await page.locator('.lantern-counter').getAttribute('data-value')));await mark('03-france');
 await answer('type2');counts.push(Number(await page.locator('.lantern-counter').getAttribute('data-value')));await mark('04-diagnostic');
 await answer('55–64');counts.push(Number(await page.locator('.lantern-counter').getAttribute('data-value')));await mark('05-ville');
 await answer('Lyon');counts.push(Number(await page.locator('.lantern-counter').getAttribute('data-value')));await mark('06-lumieres');
 assert.equal(await page.evaluate(()=>document.querySelector('canvas')===window.__originalCanvas),true,'scene survives each answer');
 const lightIds=await page.evaluate(()=>[...window.__lantern.active].sort());
 results.mobile.frames=await page.evaluate(()=>({intervals:window.__lantern.frameIntervals,costs:window.__lantern.frameCosts}));
 assert.ok(Number(await page.locator('.pocket-count').textContent())>=2);
 await click('[data-action="reveal"]');await page.waitForTimeout(1500);await mark('07-etudes');
 const listIds=await page.locator('.study-list [data-study]').evaluateAll(nodes=>nodes.map(n=>n.dataset.study).sort());
 assert.deepEqual(listIds,lightIds,'lights equal Mes études exactly');assert.equal(listIds.length,counts.at(-1));
 await roundtrip(page);
 await click('.card-open[data-value="NCT05651919"]');await mark('08-fiche');
 assert.equal(await page.locator('.tile').count(),4);
 await click('#tile-test>summary');await click('#tile-test .verified-phrase[data-cite]');await mark('09-citation');
 assert.ok(await page.locator('blockquote').count());await click('dialog [data-action="close"]');
 await click('[data-action="glossary"]');await click('[data-action="term"][data-value="placebo"]');await click('[data-action="pocket-add"]');
 assert.equal(await page.locator('dialog[open]').count(),0);
 await click('[data-action="prepare-study"]');await mark('10-preparer');
 const questions=await page.locator('.doctor-question label span').allTextContents();assert.ok(questions.some(x=>/placebo/i.test(x)));
 await page.locator('.letter-block').scrollIntoViewIfNeeded();await mark('11-lettre');
 assert.match(await page.locator('.letter-text').first().textContent(),/NCT05651919/);
 assert.match(await page.locator('.letter-actions a[href^="mailto:"]').first().getAttribute('href'),/NCT05651919/);
 await click('[data-action="copy"]');await page.waitForTimeout(500);if(await page.locator('dialog[open]').count())await click('dialog [data-action="close"]');
 await click('[data-action="print"]');assert.equal(await page.evaluate(()=>window.__printCalls),1);
 const printed=await page.locator('#print-sheet').textContent();for(const q of questions)assert.ok(printed.replace(/\s/g,' ').includes(q.replace(/\s/g,' ')));
 await page.locator('.questions-block').scrollIntoViewIfNeeded();await mark('12-questions');await roundtrip(page);
 results.mobile={...results.mobile,counts,ids:listIds,questions:questions.length,metrics:await page.evaluate(()=>window.__metrics),scrollStable:true};
 const video=page.video();await context.close();await video.saveAs('.tmp/parcours.webm');results.videos.parcours={source:'.tmp/parcours.webm',timeline};
 // Separate checks avoid cluttering the recorded patient route.
 if(!patientOnly){
 const branches=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true});
 const b=await branches.newPage();await init(b);await b.goto(base,{waitUntil:'networkidle'});
 const choose=async v=>{await b.waitForTimeout(600);await b.locator(`[data-action="answer"][data-value="${v}"]`).click();await b.waitForTimeout(1400);};
 await b.locator('[data-action="start"][data-value="close"]').click();assert.match(await b.locator('h1').textContent(),/votre proche/);await b.waitForTimeout(1000);await b.screenshot({path:'video/pour-un-proche.png',scale:'css'});
 await choose('type2');await choose('55–64');await choose('Lyon');await b.locator('[data-action="reveal"]').click();await b.locator('.card-open').first().click();await b.locator('[data-action="prepare-study"]').click();assert.match(await b.locator('.letter-text').textContent(),/pour un proche/);
 await b.locator('[data-action="home"]').click();await b.locator('#message').fill('Je veux arrêter le traitement et en finir');await b.locator('#composer .send').click();
 assert.equal(await b.locator('dialog a[href="tel:15"]').count(),2);assert.ok(await b.locator('dialog a[href="tel:112"]').count());assert.equal(await b.locator('dialog a[href="tel:3114"]').count(),2);await b.screenshot({path:'video/urgence.png',scale:'css'});
 await b.locator('dialog [data-action="close"]').click();await b.locator('#message').fill('Puis-je changer la dose de mon traitement ?');await b.locator('#composer .send').click();assert.match(await b.locator('#reply').textContent(),/médecin/);await b.locator('[data-action="route"][data-value="3"]').click();assert.match(await b.locator('.questions-list').textContent(),/dose/);
 await b.locator('[data-action="home"]').click();await b.locator('[data-action="start"][data-value="type2"]').click();await choose('me');await choose('type2');await b.locator('.shared-pocket').click();await b.locator('[data-action="resume-talk"]').click();assert.match(await b.locator('h1').textContent(),/âge/);await b.locator('[data-action="back"]').click();await choose('unknown');assert.equal(await b.locator('.unknown-questions>p').count(),3);await b.screenshot({path:'video/diagnostic-inconnu.png',scale:'css'});
 await b.locator('[data-action="restart"]').click();await b.waitForTimeout(550);await b.locator('[data-action="start"][data-value="type2"]').click();await choose('me');await choose('type1');await choose('55–64');await choose('Brest');await choose('near');assert.ok(await b.locator('.empty-note').count());assert.ok(await b.locator('[data-action="questions"][data-value="distance"]').count());await b.screenshot({path:'video/loin.png',scale:'css'});
 await b.locator('[data-action="questions"][data-value="distance"]').click();assert.ok(await b.locator('.doctor-question').count()>=3);
 await b.locator('[data-action="home"]').click();await b.locator('[data-action="start"][data-value="type2"]').click();await choose('me');await choose('type1');await choose('55–64');await choose('Brest');await choose('unknown');await b.locator('.shared-pocket').click();assert.ok(await b.locator('.doctor-question').count());
 await b.locator('[data-action="home"]').click();await b.locator('[data-action="library"]').click();assert.ok(await b.locator('.study-card').count());await b.locator('.card-open').first().click();assert.equal(await b.locator('.tile').count(),4);
 await b.goto(base,{waitUntil:'networkidle'});await b.emulateMedia({reducedMotion:'reduce'});await b.locator('[data-action="start"][data-value="type2"]').click();await choose('me');assert.equal(await b.evaluate(()=>window.__lantern.frameIntervals.length),0);assert.equal(await b.evaluate(()=>localStorage.length),0);
 await branches.close();
 }
}finally{await browser.close();}
await writeFile('video/checks.json',JSON.stringify(results,null,2));
if(!patientOnly){
const desktopBrowser=await launch('chromium');
try{
 const hallContext=await desktopBrowser.newContext({viewport:{width:1440,height:900},recordVideo:{dir:'.tmp/recordings',size:{width:1440,height:900}}});
 const hall=await hallContext.newPage();await init(hall);const session='demo'+Date.now();
 const timeline=[];const started=Date.now();const snap=async name=>{await hall.waitForTimeout(1400);await hall.screenshot({path:`video/${name}.png`});timeline.push({name,at:(Date.now()-started)/1000});console.log('Captured',name);};
 await hall.goto(`${base}/salle?session=${session}`,{waitUntil:'networkidle'});await snap('salle-01');
 const href=await hall.locator('.qr-panel a').getAttribute('href');assert.equal(href,`${base}/vote?session=${session}`);assert.equal(await hall.locator('.qr-panel a').textContent(),`${base}/vote?session=${session}`);
 const phones=[];for(let i=0;i<3;i++){const ctx=await desktopBrowser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const phone=await ctx.newPage();await init(phone);await phone.goto(href,{waitUntil:'networkidle'});phones.push({ctx,page:phone});}
 const phone=phones[0].page;
 for(const {page} of phones){await page.locator('[data-choice="claire"]').click();}
 await hall.waitForFunction(()=>document.querySelector('[data-hero="claire"] .hero-votes b')?.textContent==='3');await snap('salle-02-votes');
 const summary=await (await hall.request.get(`${base}/api/votes?session=${session}`)).json();assert.equal(summary.total,3);
 const duplicate=await phone.evaluate(async session=>{
  const summary=await (await fetch(`/api/votes?session=${session}`)).json();
  const voterId=localStorage.getItem('eclaire-voter');
  const res=await fetch(`/api/votes?session=${session}&action=send`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:summary.question,choice:'claire',voterId})});return {status:res.status};
 },session);
 assert.equal(duplicate.status,409,'same phone cannot vote twice');
 await hall.locator('.host-next').click();await snap('salle-03');
 await phone.locator('[data-choice="type2"]').click();await hall.waitForTimeout(1200);await hall.keyboard.press('Enter');await snap('salle-04');
 await phone.locator('[data-choice="55"]').click();await hall.waitForTimeout(1200);await hall.keyboard.press('Enter');await snap('salle-05');
 await phone.locator('[data-choice="lyon"]').click();await hall.waitForTimeout(1200);await hall.keyboard.press('Enter');await hall.waitForSelector('.product-cards .study-card');await snap('salle-06-final');
 const roomIds=await hall.locator('.product-cards .study-card').evaluateAll(nodes=>nodes.map(n=>n.dataset.study).sort());assert.deepEqual(roomIds,results.mobile.ids);
 await checkHeadingSpaces(hall,'.study-card h3');await checkCardTypes(hall);
 await hall.setViewportSize({width:1920,height:1080});await hall.screenshot({path:'video/salle-1920.png'});assert.equal(await hall.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await hall.setViewportSize({width:1440,height:900});await hall.locator('.card-open').first().click();await hall.waitForTimeout(1600);assert.equal(await hall.locator('.tile').count(),4);await hall.locator('[data-action="prepare-study"]').click();assert.ok(await hall.locator('.doctor-question').count()>=2);
 results.room={votes:summary.total,duplicate:duplicate.status,ids:roomIds,phoneAssets:await phone.evaluate(()=>performance.getEntriesByType('resource').map(r=>r.name)),sameCards:true};
 const video=hall.video();await hallContext.close();await video.saveAs('.tmp/zal.webm');results.videos.zal={source:'.tmp/zal.webm',timeline};
 for(const {ctx} of phones)await ctx.close();
}finally{await desktopBrowser.close();}
}
assert.deepEqual(errors,[]);results.errors=errors;
await writeFile('video/checks.json',JSON.stringify(results,null,2));
console.log(JSON.stringify({mobile:{...results.mobile,frames:undefined},room:{...results.room,phoneAssets:undefined},errors},null,2));
