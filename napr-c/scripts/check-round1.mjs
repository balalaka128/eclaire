import './browser-test-env.mjs';
import {webkit,chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
const approvedCopy=JSON.parse(await readFile(new URL('../src/copy.json',import.meta.url),'utf8'));
const closeCopy=JSON.parse(await readFile(new URL('../src/close-copy.json',import.meta.url),'utf8'));
const clean=text=>text.replace(/[\u00a0\u202f]/g,' ');
await mkdir('.tmp',{recursive:true});
const results=[];
for(const name of ['webkit','chromium']){
 const engine=name==='webkit'?webkit:chromium;
 const browser=await engine.launch({headless:true,executablePath:name==='webkit'?'/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh':'/home/claude/.cache/ms-playwright/chromium-1247/chrome-linux-arm64/chrome',env:{...process.env,__EGL_VENDOR_LIBRARY_FILENAMES:new URL('./egl-mesa.json',import.meta.url).pathname,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'}});
 const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true});
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{window.print=()=>{};});
 const fresh=async()=>{await page.goto('http://127.0.0.1:4361',{waitUntil:'networkidle'});};
 const answer=async v=>{await page.waitForTimeout(750);await page.locator(`[data-action="answer"][data-value="${v}"]`).click();};
 const journey=async(who='me',diagnosis='type2',city='Lyon',preference='any')=>{
  console.log(name,'journey',who,diagnosis,city);
  await fresh();await page.locator(`[data-action="start"][data-value="${who==='me'?'type2':'close'}"]`).click();
  if(who==='me')await answer('me');
  for(const v of [diagnosis,'55–64',city])await answer(v);
  if(diagnosis==='type2'){await page.locator('[data-action="reveal"]').click();await page.locator('main.results').waitFor();await page.locator('.reveal-scene').waitFor({state:'detached'});}else await answer(preference);
 };
 // 1: explicit contradiction does not survive the full UI flow.
 await journey();assert.equal(await page.locator('.card-open[data-value="NCT05325710"]').count(),0);
 // 2: the no-nearby path keeps the relative, diagnosis, age and city intact, including return to results.
 await journey('close','type1','Brest','near');
 const filters=await page.locator('.filter-strip').innerText();
 await page.locator('[data-action="questions"][data-value="distance"]').click();
 assert.ok(!(await page.locator('main').innerText()).includes('Sans diagnostic'));
 assert.ok((await page.locator('.questions-list').innerText()).includes('mon proche'));
 assert.equal(await page.locator('.doctor-question').count(),3);
 await page.locator('[data-action="print"]').click();assert.ok((await page.locator('#print-sheet').innerText()).includes('mon proche'));
 await page.waitForTimeout(700);await page.screenshot({path:`.tmp/${name}-round1-distance.png`,scale:'css'});
 await page.locator('main [data-action="results"]').click();assert.equal(await page.locator('.filter-strip').innerText(),filters);
 // 3: a clean tab can access and print a medication question with no selected study.
 await fresh();const question='est-ce que je peux arrêter la metformine ?';
 await page.locator('#message').fill(question);await page.locator('#composer .send').click();
 await page.locator('#reply [data-action="questions"]').click();assert.equal(await page.locator('.saved-study').count(),0);
 assert.ok((await page.locator('.questions-list').innerText()).replace(/[\u00a0\u202f]/g,' ').includes(question));
 await page.locator('[data-action="print"]').click();assert.ok((await page.locator('#print-sheet').innerText()).replace(/[\u00a0\u202f]/g,' ').includes(question));
 await page.locator('[data-action="home"]').click();await page.locator('[data-action="unknown"]').click();
 await page.locator('[data-action="print-unknown"]').click();assert.ok(!(await page.locator('#print-sheet').innerText()).replace(/[\u00a0\u202f]/g,' ').includes(question));assert.equal(await page.locator('#print-sheet li').count(),3);
 await page.waitForTimeout(700);await page.screenshot({path:`.tmp/${name}-round1-unknown.png`,scale:'css'});
 // 4, 5, 7, 10: relative-aware content, honest source counts, no repeated caveat, readable evidence.
 await journey('close');await page.locator('.card-open[data-value="NCT07064473"]').click();
 await page.locator('[data-action="term"][data-value="placebo"]').first().click();
 const placebo=await page.locator('.dialog-content').innerText();assert.ok(placebo.includes('votre proche'));for(const text of approvedCopy.glossary.placebo)assert.ok(clean(placebo).includes(closeCopy[text]||text),'Use supplied glossary copy verbatim, including its approved relative variant when supplied');
 await page.waitForTimeout(700);await page.screenshot({path:`.tmp/${name}-round1-relative.png`,scale:'css'});await page.locator('dialog [data-action="close"]').click();
 const doctorSection=page.locator('.section-accordion').filter({has:page.locator('summary',{hasText:'Que demander'})});
 await doctorSection.locator(':scope>summary').click();
 await doctorSection.locator('.more>summary').click();assert.ok((await doctorSection.innerText()).includes('mon proche'));
 assert.ok(!/\bma charge\b|\bpuis-je\b/i.test(await doctorSection.innerText()));
 const why=page.locator('.section-accordion').filter({has:page.locator('summary',{hasText:'Pourquoi participer'})});
 await why.locator(':scope>summary').click();if(await why.locator('.more>summary').count())await why.locator('.more>summary').click();
 assert.equal((await why.innerText()).match(/Aucun résultat ni bénéfice personnel/g)?.length,1);
 const badge=await page.locator('.trust-head').innerText();assert.ok(!/sur \d+ vérifiées/.test(badge));
 const declared=Number(badge.match(/\d+/)?.[0]);assert.equal(declared,await page.locator('.verified-phrase[data-cite]').count());
 for(const locator of ['.trust-head','.trust p','.trust a','.trust>span'])for(const el of await page.locator(locator).all())assert.ok(await el.evaluate(e=>parseFloat(getComputedStyle(e).fontSize))>=15);
 await page.locator('.trust').scrollIntoViewIfNeeded();await page.waitForTimeout(700);await page.screenshot({path:`.tmp/${name}-round1-trust.png`,scale:'css'});
 // 6 and 11: operation names and sponsor are actionable; question mark stays with the last word.
 await journey();await page.locator('.card-open[data-value="NCT06600555"]').click();
 await page.locator('#tile-test>summary').click();assert.equal(await page.locator('#tile-test .keep-question').count(),1);
 await page.locator('#tile-test .more>summary').click();
 for(const term of ['sleeve','bypass']){await page.locator(`#tile-test [data-action="term"][data-value="${term}"]`).first().click();assert.ok((await page.locator('.dialog-content').innerText()).includes(term==='sleeve'?'estomac':'intestin'));await page.locator('dialog [data-action="close"]').click();}
 await page.locator('#tile-cost>summary').click();assert.ok((await page.locator('#tile-cost').innerText()).includes(approvedCopy.interface.tileCostBody));await page.locator('#tile-cost [data-action="term"][data-value="promoteur"]').click();await page.locator('dialog [data-action="close"]').click();
 await page.locator('#tile-test').scrollIntoViewIfNeeded();await page.waitForTimeout(700);await page.screenshot({path:`.tmp/${name}-round1-surgery.png`,scale:'css'});
 // 8: waiting list is part of the filtered result, not the unrelated catalogue.
 await journey('me','type1');assert.equal(await page.locator('.waiting [data-value="NCT06579404"]').count(),0);
 // 9: the early phase no longer opens a phase 3 definition.
 await page.locator('[data-action="library"]').click();await page.locator('.card-open[data-value="NCT00276835"]').click();
 const phase=page.locator('.study-facts [data-action="term"]').first();assert.ok(!(await phase.innerText()).includes('EARLY'));
 await phase.click();assert.ok((await page.locator('dialog').innerText()).includes('phase 1'));assert.ok(!(await page.locator('dialog').innerText()).includes('phase 3'));
 await page.waitForTimeout(700);await page.screenshot({path:`.tmp/${name}-round1-phase.png`,scale:'css'});await page.locator('dialog [data-action="close"]').click();
 // Fran 1–4: short simple level, closed detail, legible labels, complete counter sentence and blue backdrop.
 await fresh();await page.locator('.card-open[data-value="NCT05651919"]').click();await page.locator('#tile-test>summary').click();
 const simple=page.locator('#tile-test .tile-content>.phrase-paragraph>.verified-phrase');assert.ok(await simple.count()<=2);assert.ok(!/PBMC|mononuclé|cardiomyopath/.test((await simple.allTextContents()).join(' ')));
 assert.equal(await page.locator('#tile-test .more[open]').count(),0);
 await page.locator('#tile-test .verified-phrase[data-cite]').first().click();assert.equal(await page.locator('dialog').evaluate(e=>getComputedStyle(e,'::backdrop').backgroundColor),'rgb(247, 245, 237)');assert.ok((await page.locator('dialog').evaluate(e=>getComputedStyle(e,'::backdrop').backgroundImage)).includes('rgba(25, 48, 78, 0.45)'));
 await page.waitForTimeout(700);await page.screenshot({path:`.tmp/${name}-round1-source.png`,scale:'css'});await page.locator('dialog [data-action="close"]').click();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await fresh();await page.locator('[data-action="start"][data-value="type2"]').click();
 assert.match(await page.locator('.count-label').innerText(),/études/);assert.equal(await page.locator('.lantern-counter').getAttribute('data-value'),'886');assert.equal(await page.locator('.counter-line').count(),0);
 await page.waitForTimeout(700);await page.screenshot({path:`.tmp/${name}-round1-counter.png`,scale:'css'});
 for(const selector of ['.header-note','.lantern-meta button'])assert.ok(await page.locator(selector).first().evaluate(e=>parseFloat(getComputedStyle(e).fontSize))>=13);
 // Nadia's original bullet lists also disclose at most two short items; relative questions stay in the third person.
 await journey('close');await page.locator('[data-action="library"]').click();await page.locator('.card-open[data-value="NCT04133311"]').click();
 await page.locator('#tile-participation>summary').click();
 const nadiaSimple=await page.locator('#tile-participation .tile-content>.phrase-paragraph>.verified-phrase, #tile-participation .tile-content>.phrase-list>li>.verified-phrase').allTextContents();
 assert.ok(nadiaSimple.length<=2);assert.ok(nadiaSimple.join(' ').trim().split(/\s+/).length<=40);
 await page.locator('[data-action="prepare-study"]').click();
 assert.ok(!/recevrais-je|dois-je|ma charge|mon traitement/i.test(await page.locator('.questions-list').innerText()));
 assert.deepEqual(errors,[]);results.push({engine:name,passed:true,evidencePhrases:declared,viewport:'390×844 @3x'});
 await browser.close();
}
await writeFile('.tmp/round1-checks.json',JSON.stringify(results,null,2));console.log(JSON.stringify(results,null,2));
