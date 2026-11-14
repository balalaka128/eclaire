import { webkit } from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {findStudies,ageBands,cities} from '../src/rules.mjs';
const data=JSON.parse(await readFile(new URL('../public/studies.json',import.meta.url),'utf8'));
const copy=JSON.parse(await readFile(new URL('../src/copy.json',import.meta.url),'utf8'));
const clean=s=>s.replace(/[\u00a0\u202f]/g,' ');
const browser = await webkit.launch({headless:true,executablePath:'/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh',env:{...process.env,__EGL_VENDOR_LIBRARY_FILENAMES:new URL('./egl-mesa.json',import.meta.url).pathname,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'}});
try {
 const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{window.print=()=>{};});
 await page.goto('http://127.0.0.1:4331',{waitUntil:'networkidle'});
 await page.emulateMedia({reducedMotion:'reduce'});
 const click=async(a,v)=>page.locator(`[data-action="${a}"]${v===undefined?'':`[data-value="${v}"]`}`).first().click();
 await click('start','type2');
 assert.match(await page.locator('.talk-top').innerText(),/QUESTION 3 SUR 5/,'Type 2 starts at age');
 await click('back');assert.equal(await page.locator('.home-intro').count(),1);
 await click('start','type2');
 for(const v of ['55–64','Lyon','any'])await click('answer',v);
 await click('study','NCT06600555');await click('prepare-study');
 await page.locator('#new-question').fill('Question personnelle');await page.locator('#question-form button').click();
 await click('home');await click('unknown');await click('print-unknown');
 assert.equal(await page.locator('#print-sheet li').count(),3,'Unknown diagnosis excludes previous questions');
 assert.equal(await page.locator('#print-sheet .print-criteria').count(),0);
 await click('questions','unknown');assert.equal(await page.locator('.doctor-question').count(),3);
 assert.equal(await page.locator('.letter,.passport,.saved-study').count(),0);
 await page.locator('#new-question').fill('Question du diagnostic');await page.locator('#question-form button').click();
 await click('print');assert.equal(await page.locator('#print-sheet li').count(),4);
 await click('restart');assert.equal(await page.locator('.home-intro').count(),1);
 await click('start','close');
 for(const v of ['type2','55–64','Brest','observe'])await click('answer',v);
 await click('questions','distance');assert.equal(await page.locator('.doctor-question').count(),3);
 await click('print');assert.equal(await page.locator('#print-sheet li').count(),3);
 assert.equal(await page.locator('#print-sheet .print-criteria').count(),0);
 // Find a real empty result in the currently published dataset.
 let empty;
 outer:for(const diagnosis of ['type2','type1',...new Set(data.studies.filter(s=>s.human).map(s=>'topic:'+s.category))])for(const age of Object.keys(ageBands))for(const city of Object.keys(cities)) {
  const answers={who:'me',diagnosis,age,city,preference:'any'};
  if(!findStudies(data.studies,answers).length){empty=answers;break outer;}
 }
 assert.ok(empty);
 await click('home');await click('route','0');await click('answer','me');
 if(empty.diagnosis.startsWith('topic:')){await click('answer','other');await click('topic',empty.diagnosis.slice(6));}else await click('answer',empty.diagnosis);
 for(const v of [empty.age,empty.city,empty.preference])await click('answer',v);
 assert.equal(await page.locator('.study-card').count(),0);
 assert.ok(!clean(await page.locator('main').innerText()).includes(copy.copy.noNear));
 await click('questions','empty');assert.equal(await page.locator('.doctor-question').count(),3);
 assert.equal(await page.locator('.letter,.passport,.saved-study').count(),0);
 await click('print');assert.equal(await page.locator('#print-sheet li').count(),3);
 assert.equal(await page.locator('#print-sheet .print-criteria').count(),0);
 await click('home');await click('start','type2');
 for(const v of ['55–64','Lyon','any'])await click('answer',v);
 await click('study','NCT06600555');await click('prepare-study');
 assert.equal(await page.locator('.saved-study').count(),1);
 const stamp=page.locator('[data-action="stamp"][data-value="3"]');
 assert.equal(await stamp.getAttribute('aria-pressed'),'false');
 await click('copy');assert.equal(await stamp.getAttribute('aria-pressed'),'false');
 if(await page.locator('dialog[open]').count())await click('close');
 // Prevent opening an external mail client, but let the real click bubble.
 await page.locator('a[href^="mailto:"]').first().evaluate(el=>el.addEventListener('click',e=>e.preventDefault()));
 await page.locator('a[href^="mailto:"]').first().click();assert.equal(await stamp.getAttribute('aria-pressed'),'false');
 await click('stamp','3');assert.equal(await stamp.getAttribute('aria-pressed'),'true');
 await click('route','0');assert.equal(await page.locator('.answers button').count(),2);
 await click('answer','close');await click('route','3');
 assert.equal(await page.locator('.saved-study,.doctor-question,.passport').count(),0);
 await click('home');await click('start','type2');await click('answer','55–64');
 const cityButtons=page.locator('.answers button');
 assert.equal(await cityButtons.count(),Object.keys(cities).length+2);
 await click('answer','other-city');await click('answer','any');
 const first=await page.locator('.filter-strip').innerText();
 await click('edit');await click('answer','type2');await click('answer','55–64');await click('answer','unknown');await click('answer','any');
 assert.equal(await page.locator('.filter-strip').innerText(),first);
 // A source fixture exercises word boundaries without relying on a chance phrase in today's data.
 const fixture=structuredClone(data), study=fixture.studies.find(s=>s.id==='NCT05651919');
 const quote='English: exact source; punctuation!';
 const sample="sont poursuivis, suivi, ésuivi, suivié, suivi's, suivi’s, x'suivi, x’suivi, critères d'inclusion, critères d’inclusion, randomisé (tirage au sort), randomisé";
 const section=study.sections.find(s=>/Explique/.test(s.heading));
 section.simple=[{text:sample,original:[{quote,source_path:'protocolSection.descriptionModule.briefSummary'}]}];section.detailed=[];
 study.omittedCount=1;
 await page.route('**/studies.json',route=>route.fulfill({json:fixture}));
 await page.reload({waitUntil:'networkidle'});await click('study',study.id);await page.locator('#tile-test>summary').click();
 assert.equal(await page.locator('#tile-test [data-value="suivi"]').count(),1);
 assert.equal(await page.locator('#tile-test [data-value="critères d\'inclusion"]').count(),2);
 assert.equal(await page.locator('#tile-test [data-value="randomisé"]').count(),2);
 assert.ok(clean(await page.locator('.trust').innerText()).includes(copy.copy.omittedOne));
 await page.locator('#tile-test .verified-phrase').first().focus();await page.keyboard.press('Enter');
 assert.equal(await page.locator('blockquote').textContent(),quote);
 assert.equal(await page.locator('blockquote').evaluate(el=>el.previousElementSibling.className),'source-label');
 assert.equal(await page.locator('.dialog-content>p').first().textContent(),copy.copy.citationIntro);
 await click('close');await click('glossary');
 const words=await page.locator('.glossary-item').allTextContents();
 assert.deepEqual(words,[...words].sort((a,b)=>a.localeCompare(b,'fr')));
 assert.equal(words.filter(t=>t.startsWith('randomisé')).length,1);
 assert.equal(words.filter(t=>t.startsWith('critères d')).length,1);
 await click('close');
 // All French text nodes use narrow no-break spaces; English remains byte-for-byte unchanged.
 const wrong=await page.locator('#app').evaluate(root=>{
  const out=[],walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  while(walker.nextNode())if(!walker.currentNode.parentElement.closest('svg,[lang="en"]')){
   const t=walker.currentNode.textContent;
   if(/(?<!\u202f)[?!:;»]|«(?!\u202f)/u.test(t))out.push(t);
  }return out;
 });assert.deepEqual(wrong,[]);
 assert.deepEqual(errors,[]);
 console.log('Reader regressions: passed (WebKit 390×844)');
} finally {await browser.close();}
