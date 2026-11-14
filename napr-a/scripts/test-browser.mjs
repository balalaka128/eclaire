import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {launch,device,base,goPath,smoothTo} from './browser-utils.mjs';
const report={};
for(const name of ['webkit','chromium']){
 const browser=await launch(name);
 const context=await browser.newContext(device);
 const page=await context.newPage();
 const errors=[],external=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith(base)&&!r.url().startsWith('data:'))external.push(r.url());});
 await page.addInitScript(()=>{
  window.__metrics={cls:0,longTasks:[],scrollTasks:[],scrolling:false};
  const supported=PerformanceObserver.supportedEntryTypes;window.__metrics.supported=supported;
  if(supported.includes('layout-shift'))new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput)window.__metrics.cls+=e.value;}).observe({type:'layout-shift',buffered:true});
  if(supported.includes('longtask'))new PerformanceObserver(list=>{for(const e of list.getEntries()){window.__metrics.longTasks.push(e.duration);if(window.__metrics.scrolling)window.__metrics.scrollTasks.push(e.duration);}}).observe({type:'longtask',buffered:true});
 });
 await page.goto(base);await page.waitForLoadState('networkidle');
 assert.equal(await page.locator('h1').count(),1);
 assert(await page.locator('[data-start="close"]').isVisible());
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
 await page.locator('[data-learn]').click();assert(await page.locator('dialog').isVisible());await page.locator('[data-close]').click();
 await goPath(page);
 assert.equal(await page.locator('.results-page>.results-list>.study-card').count(),19);
 const firstId=await page.locator('.results-page>.results-list .card-title').first().getAttribute('data-open');
 assert.equal(firstId,'NCT07064473');
 assert.equal(await page.locator('.pending-block').first().locator('.study-card').count(),3);
 assert(!(await page.locator('.results-page>.results-list').textContent()).includes('PREDIDIA'));
 await page.locator('[data-filter="near"]').click();const near=await page.locator('.results-page>.results-list>.study-card').count();assert(near>0&&near<19);
 await page.locator('[data-filter="observe"]').click();assert.equal(await page.locator('.results-page>.results-list .peach').count(),0);
 await page.locator('[data-filter="all"]').click();
 await page.locator('#message').fill('Puis-je changer de dose ?');await page.locator('#message-form button[type="submit"]').click();assert((await page.locator('#message-response').textContent()).includes('je l’ajoute'));
 await page.locator('#message').fill('Je veux mourir et arrêter mon traitement');await page.locator('#message-form button[type="submit"]').click();assert(await page.locator('.urgent-message [href="tel:15"]').first().isVisible());assert(await page.locator('.urgent-message [href="tel:3114"]').first().isVisible());assert(!(await page.locator('#message-response').textContent()).includes('je l’ajoute'));
 await page.locator('.results-page>.results-list [data-open="NCT05651919"]').first().click();await page.locator('.study-page').waitFor();
 for(const num of ['01','02','03','04']){await page.locator(`[data-tile="${num}"]>summary`).click();assert(await page.locator(`[data-tile="${num}"]`).getAttribute('open')!==null);await page.locator(`[data-tile="${num}"]>summary`).click();}
 await page.locator('[data-tile="01"]>summary').click();await page.locator('[data-tile="01"] .source-mark').first().click();await page.waitForTimeout(400);assert(await page.locator('dialog blockquote').count()>0);assert(+await page.locator('dialog').evaluate(el=>getComputedStyle(el).opacity)>.99,'Source dialog must actually be painted, not just mounted');assert((await page.locator('.source-path').first().textContent()).includes('protocolSection'));await page.locator('[data-close]').click();
 await page.locator('[data-tile="01"] .more>summary').click();assert(await page.locator('[data-tile="01"] .more').getAttribute('open')!==null);
 await page.locator('[data-trust]').click();assert((await page.locator('dialog').textContent()).includes('contrôlé par un programme'));await page.locator('[data-close]').click();
 await page.locator('.editorial-accordion').last().locator('summary').click();await page.locator('.glossary-chip[data-term="placebo"]').click();assert((await page.locator('dialog').textContent()).includes('Ce que ça change pour vous'));await page.locator('[data-close]').click();
 await page.locator('[data-prepare]').click();await page.locator('.prepare-page').waitFor();
 assert((await page.locator('.letter-text').textContent()).includes('NCT05651919'));
 assert((await page.locator('#questions-list').textContent()).includes('Puis-je changer de dose ?'));
 assert(!(await page.locator('#questions-list').textContent()).includes('mourir'));
 await page.locator('[data-copy]').click();await page.waitForFunction(()=>document.querySelector('[data-copy]')?.textContent.includes('Copié')||document.querySelector('.copy-fallback'));assert((await page.locator('[data-copy]').textContent()).includes('Copié')||await page.locator('.copy-fallback').count()===1);if(await page.locator('dialog').count())await page.locator('[data-close]').click();
 await page.locator('#new-question').fill('Une visite à distance est-elle possible ?');await page.locator('#question-form button').click();assert((await page.locator('#questions-list').textContent()).includes('distance'));
 await page.locator('[data-remove-question="0"]').click();assert(!(await page.locator('#questions-list').textContent()).includes('Puis-je changer'));
 await page.locator('[data-question-check="0"]').check();assert(await page.locator('.doctor-question.answered').count()===1);
 await page.locator('[data-print-preview]').click();assert((await page.locator('dialog').textContent()).includes('Critères originaux du registre'));await page.locator('[data-close]').click();
 for(let i=0;i<4;i++)await page.locator(`[data-check="${i}"]`).check();assert(await page.locator('#completion').getAttribute('aria-hidden')==='false');
 await page.evaluate(()=>window.__metrics.scrolling=true);
 const max=await page.evaluate(()=>document.documentElement.scrollHeight-innerHeight);
 for(const y of [0,max/3,max*2/3,max,0])await smoothTo(page,y,500);
 await page.evaluate(()=>window.__metrics.scrolling=false);
 assert.equal(await page.evaluate(()=>scrollY),0);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
 const metrics=await page.evaluate(()=>({...window.__metrics,cls:PerformanceObserver.supportedEntryTypes.includes('layout-shift')?window.__metrics.cls:null,longTasks:PerformanceObserver.supportedEntryTypes.includes('longtask')?window.__metrics.longTasks:null,scrollTasks:PerformanceObserver.supportedEntryTypes.includes('longtask')?window.__metrics.scrollTasks:null,paint:performance.getEntriesByType('paint').map(e=>({name:e.name,time:e.startTime})),storage:{local:localStorage.length,session:sessionStorage.length,cookies:document.cookie}}));
 assert.equal(metrics.storage.local,0);assert.equal(metrics.storage.session,0);assert.equal(metrics.storage.cookies,'');
 if(metrics.cls!==null)assert(metrics.cls<.02,`CLS ${metrics.cls} exceeds 0.02`);
 if(metrics.scrollTasks!==null)assert.equal(metrics.scrollTasks.length,0,'No long tasks while scrolling');
 if(name==='chromium'){await page.emulateMedia({media:'print'});assert(await page.locator('#print-sheet').isVisible());assert(!(await page.locator('.site-header').isVisible()));await page.pdf({path:'video/fiche-medecin.pdf',format:'A4',printBackground:true});await page.emulateMedia({media:'screen'});}

 await page.reload();await page.waitForLoadState('networkidle');assert(await page.locator('.home-hero').isVisible());
 await page.locator('[data-start="close"]').click();assert((await page.locator('h1').textContent()).includes('votre proche'));
 for(const value of ['type2','55–64','Lyon']){await page.locator(`[data-answer="${value}"]`).click();await page.waitForTimeout(280);}
 await page.locator('.results-page>.results-list [data-open="NCT05651919"]').first().click();await page.locator('[data-prepare]').click();assert((await page.locator('.letter-text').textContent()).includes('pour mon proche'));assert((await page.locator('#print-sheet h1').textContent()).includes('mon proche'));assert((await page.locator('#questions-list').textContent()).includes('Ses antécédents'));
 await page.locator('[data-nav="home"]').first().click();await page.locator('[data-unknown]').click();assert.equal(await page.locator('.unknown-questions>div').count(),3);
 await page.locator('[data-edit="diagnosis"]').click();await page.locator('[data-answer="other"]').click();await page.waitForTimeout(280);await page.locator('[data-answer="Cancer"]').click();await page.waitForTimeout(280);await page.locator('[data-answer="55–64"]').click();await page.waitForTimeout(280);await page.locator('[data-answer="Lyon"]').click();assert(await page.locator('.empty-state').isVisible());
 await page.locator('.pending-block>summary').click();await page.locator('.pending-block .card-title').first().click();assert((await page.locator('[data-trust]').textContent()).includes('relu par un humain'));
 await page.emulateMedia({reducedMotion:'reduce'});const animations=await page.evaluate(()=>[...document.querySelectorAll('*')].filter(el=>getComputedStyle(el).animationName!=='none').length);assert.equal(animations,0);
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 report[name]={passed:true,nearby:near,errors,externalRequests:external.length,metrics};
 await fs.writeFile('video/verification.json',JSON.stringify(report,null,2));
 console.log(name,'PASS',JSON.stringify({cls:metrics.cls,fcp:metrics.paint,scrollLongTasks:metrics.scrollTasks,nearby:near}));
 await context.close();await browser.close();
}
await fs.writeFile('video/verification.json',JSON.stringify(report,null,2));
