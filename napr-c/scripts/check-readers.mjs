import './browser-test-env.mjs';
import { webkit } from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {findStudies,ageBands,cities} from '../src/rules.mjs';
const data=JSON.parse(await readFile(new URL('../public/studies.json',import.meta.url),'utf8'));
const world=JSON.parse(await readFile(new URL('../public/world.json',import.meta.url),'utf8'));
const copy=JSON.parse(await readFile(new URL('../src/copy.json',import.meta.url),'utf8'));
const clean=s=>s.replace(/[\u00a0\u202f]/g,' ');
const browser = await webkit.launch({headless:true,executablePath:'/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh',env:{...process.env,__EGL_VENDOR_LIBRARY_FILENAMES:new URL('./egl-mesa.json',import.meta.url).pathname,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'}});
try {
 const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{window.print=()=>{};});
 await page.goto('http://127.0.0.1:4361',{waitUntil:'networkidle'});
 await page.emulateMedia({reducedMotion:'reduce'});
 const click=async(a,v)=>{await page.waitForTimeout(550);await page.locator(`[data-action="${a}"]${v===undefined?'':`[data-value="${v}"]`}`).first().click();if(a==='answer'&&await page.locator('.lantern-question').count())assert.ok(!/(?<!\u00a0)[?!:;»]/u.test(await page.locator('.lantern-question').innerText()),'French typography survives incremental lantern rendering');};
 const finish=async()=>{if(await page.locator('[data-action="reveal"]').count()){await click('reveal');await page.locator('main.results').waitFor();}};
 await click('start','type2');
 assert.equal(await page.locator('.lantern-answers [data-value="me"]').count(),1,'Lantern starts with the person and preserves all filter counts');
 await click('back');assert.equal(await page.locator('.home-intro').count(),1);
 await click('start','type2');
 for(const v of ['me','type2','55–64','Lyon'])await click('answer',v);await finish();
 await click('study','NCT06600555');await click('prepare-study');
 await page.locator('#new-question').fill('Question personnelle');await page.locator('#question-form button').click();
 await click('home');await click('unknown');await click('print-unknown');
 assert.equal(await page.locator('#print-sheet li').count(),3,'Unknown diagnosis excludes previous questions');
 assert.equal(await page.locator('#print-sheet .print-criteria, #print-sheet .print-next').count(),0);
 await click('questions','unknown');assert.equal(await page.locator('.doctor-question').count(),3);
 assert.equal(await page.locator('.questions-block h2').count(),0,'Questions-only screen has one heading');
 assert.equal(await page.locator('.letter,.passport,.saved-study').count(),0);
 await page.locator('#new-question').fill('Question du diagnostic');await page.locator('#question-form button').click();
 await click('print');assert.equal(await page.locator('#print-sheet li').count(),4);
 await click('restart');assert.equal(await page.locator('.home-intro').count(),1);
 await click('start','close');
 for(const v of ['type1','55–64','Brest','near'])await click('answer',v);
 await click('questions','distance');assert.equal(await page.locator('.doctor-question').count(),3);
 assert.equal(await page.locator('.questions-block h2').count(),0);
 await click('print');assert.equal(await page.locator('#print-sheet li').count(),3);
 assert.equal(await page.locator('#print-sheet .print-criteria, #print-sheet .print-next').count(),0);
 // Find a real empty result in the currently published dataset.
 let empty;
 outer:for(const diagnosis of ['type2','type1',...new Set(data.studies.filter(s=>s.human).map(s=>'topic:'+s.category))])for(const age of Object.keys(ageBands))for(const city of Object.keys(cities)) {
  const answers={who:'me',diagnosis,age,city,preference:'any'};
  if(!findStudies(data.studies,answers).length){empty=answers;break outer;}
 }
 assert.ok(empty);
 await click('home');await click('route','0');await click('answer','me');
 if(empty.diagnosis.startsWith('topic:')){await click('answer','other');await click('topic',empty.diagnosis.slice(6));}else await click('answer',empty.diagnosis);
 for(const v of [empty.age,empty.city])await click('answer',v);if(await page.locator('[data-action="reveal"]').count())await finish();else await click('answer',empty.preference);
 assert.equal(await page.locator('.study-card').count(),0);
 assert.ok(!clean(await page.locator('main').innerText()).includes(copy.copy.noNear));
 await click('questions','empty');assert.equal(await page.locator('.doctor-question').count(),3);
 assert.equal(await page.locator('.letter,.passport,.saved-study').count(),0);
 await click('print');assert.equal(await page.locator('#print-sheet li').count(),3);
 assert.equal(await page.locator('#print-sheet .print-criteria, #print-sheet .print-next').count(),0);
 await click('home');await click('start','type2');
 for(const v of ['me','type2','55–64','Lyon'])await click('answer',v);await finish();
 await click('study','NCT06600555');await click('prepare-study');
 assert.equal(await page.locator('.saved-study').count(),1);
 const stamp=page.locator('[data-action="stamp"][data-value="3"]');
 assert.equal(await stamp.getAttribute('aria-pressed'),'false');
 await click('copy');assert.equal(await stamp.getAttribute('aria-pressed'),'false');
 if(await page.locator('dialog[open]').count())await click('close');
 // Prevent opening an external mail client, but let the real click bubble.
 await page.locator('.letter-actions a[href^="mailto:"]').first().evaluate(el=>el.addEventListener('click',e=>e.preventDefault()));
 await page.locator('.letter-actions a[href^="mailto:"]').first().click();assert.equal(await stamp.getAttribute('aria-pressed'),'false');
 await click('stamp','3');assert.equal(await stamp.getAttribute('aria-pressed'),'true');
 await click('route','0');assert.equal(await page.locator('.lantern-answers button').count(),3);
 await click('answer','close');await click('route','3');
 assert.equal(await page.locator('.saved-study,.doctor-question,.passport').count(),0);
 await click('home');await click('start','type2');await click('answer','me');await click('answer','type2');await click('answer','55–64');
 const cityButtons=page.locator('.lantern-answers button');
 assert.equal(await cityButtons.count(),Object.keys(cities).length+2);
 await click('answer','other-city');await finish();
 const first=await page.locator('.filter-strip').innerText();
 await click('edit');await click('answer','type2');await click('answer','55–64');await click('answer','unknown');await finish();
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
 // All French text nodes use visible no-break spaces; English remains byte-for-byte unchanged.
 const wrong=await page.locator('#app').evaluate(root=>{
  const out=[],walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  while(walker.nextNode())if(!walker.currentNode.parentElement.closest('svg,[lang="en"]')){
   const t=walker.currentNode.textContent;
   if(/(?<!\u00a0)[?!:;»]|«(?!\u00a0)/u.test(t))out.push(t);
  }return out;
 });assert.deepEqual(wrong,[]);

 console.log('Reader navigation, context isolation and glossary passed');
 // Round 2: deterministic empty registry covers both the game and the other diagnoses.
 await page.unroute('**/studies.json');
 await page.route('**/studies.json',route=>route.fulfill({json:{...data,studies:[]}}));
 await page.route('**/world.json',route=>route.fulfill({json:{...world,studies:[]}}));
 for(const diagnosis of ['type1','type2'])for(const who of ['me','close']) {
  await page.reload({waitUntil:'networkidle'});await click('route','0');await click('answer',who);
  for(const value of [diagnosis,'18–39','Paris'])await click('answer',value);
  if(diagnosis==='type2')await finish();else await click('answer','observe');
  assert.equal(await page.locator('.study-card,.waiting').count(),0,'No empty waiting disclosure');
  await page.locator('.selection-note>summary').click();
  const expectedSelection=(who==='close'?copy.copy.verifiedSelectionClose:copy.copy.verifiedSelection).replace('{tranche}','18–39 ans');
  assert.equal(clean(await page.locator('.selection-note p').innerText()),expectedSelection);
  await click('questions','empty');
  const expected=who==='close'?copy.copy.emptyQuestionsClose:copy.copy.emptyQuestionsMe;
  assert.deepEqual((await page.locator('.doctor-question label span').allTextContents()).map(clean),expected);
  assert.equal(await page.locator('.questions-block h2').count(),0);
  await click('print');
  assert.deepEqual((await page.locator('#print-sheet li').allTextContents()).map(clean),expected);
  assert.ok(!(await page.locator('.questions-list').innerText()).includes('mon diagnostic'));
 }
 await page.unroute('**/studies.json');await page.unroute('**/world.json');
 console.log('Reader empty results passed for both paths and people');
 // Declining age removes only the age sentence, for both people.
 for(const who of ['me','close']) {
  await page.reload({waitUntil:'networkidle'});await click('route','0');await click('answer',who);
  for(const value of ['type2','unknown','Paris'])await click('answer',value);await finish();
  await page.locator('.selection-note>summary').click();
  const expected=(who==='close'?copy.copy.verifiedSelectionClose:copy.copy.verifiedSelection).replace("Une étude peut avoir sa propre limite d'âge dans la tranche {tranche}. ",'');
  assert.equal(clean(await page.locator('.selection-note p').innerText()),expected,'No age sentence when age is withheld: '+who);
 }
 // Every game location is moved to Lyon, so Brest exercises the real nearest fallback.
 const distantData=structuredClone(data),distantWorld=structuredClone(world);
 for(const record of [...distantData.studies,...distantWorld.studies]) {
  for(const location of [...record.locations,...(record.world?.locations||[])])location.point={lat:45.764,lon:4.8357};
 }
 await page.route('**/studies.json',route=>route.fulfill({json:distantData}));
 await page.route('**/world.json',route=>route.fulfill({json:distantWorld}));
 for(const who of ['me','close']) {
  await page.reload({waitUntil:'networkidle'});await click('route','0');await click('answer',who);
  for(const value of ['type2','55–64','Brest'])await click('answer',value);
  const lights=await page.evaluate(()=>[...window.__lantern.active].sort());await finish();
  assert.deepEqual(await page.locator('.study-list [data-study]').evaluateAll(nodes=>nodes.map(n=>n.dataset.study).sort()),lights);
  assert.equal(clean(await page.locator('.empty-note p').innerText()),copy.copy.noNear);
  await click('questions','distance');assert.equal(await page.locator('.doctor-question').count(),3);
  await click('print');assert.equal(await page.locator('#print-sheet li').count(),3);
  assert.equal(await page.locator('#print-sheet .print-criteria, #print-sheet .print-next').count(),0);
 }
 await page.unroute('**/studies.json');await page.unroute('**/world.json');
 console.log('Reader game distance fallback passed');
 // Synthetic contacts prove links, phone-only fallback, and the no-contact copy message.
 await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{}}}));
 for(const kind of ['full','phone','none']) {
  const contactsData=structuredClone(data), record=contactsData.studies.find(s=>s.id==='NCT05651919');
  const contact={name:'Test contact',role:'',email:kind==='full'?'contact@example.test':'',phone:'+33 1 00 00 00 00'};
  record.contacts=[];record.locations.forEach(l=>l.contacts=[]);record.centralContacts=kind==='none'?[]:[contact];
  await page.route('**/studies.json',route=>route.fulfill({json:contactsData}));
  await page.reload({waitUntil:'networkidle'});
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{}}}));
  await click('study',record.id);await click('prepare-study');
  const block=page.locator('.letter-contacts');
  assert.equal(await block.count(),kind==='none'?0:1);
  if(kind!=='none') {
   assert.equal(await block.evaluate(el=>el.previousElementSibling.className),'letter-text');
   assert.ok((await block.innerText()).includes(contact.name));
   assert.equal(await block.locator('a[href^="mailto:"]').count(),kind==='full'?1:0);
   if(kind==='full')assert.equal(await block.locator('a[href^="mailto:"]').getAttribute('href'),'mailto:'+contact.email);
   assert.equal(await block.locator('a[href^="tel:"]').getAttribute('href'),'tel:+33100000000');
   await click('print');assert.ok((await page.locator('#print-sheet').innerText()).includes(contact.name));
  }
  await click('copy');
  assert.equal(clean((await page.locator('[data-action="copy"]').innerText()).trim()),kind==='none'?'Message copié.':copy.copy.messageCopied);
  await page.unroute('**/studies.json');
 }
 await page.reload({waitUntil:'networkidle'});
 for(const width of [390,820,1440]) {
  await page.setViewportSize({width,height:844});
  const layout=await page.evaluate(()=>{
   const r=s=>document.querySelector(s).getBoundingClientRect();
   const header=r('.header'),brand=r('.brand'),note=r('.header-note'),about=r('.header-about'),route=r('.route');
   const text=document.querySelector('.header-note'),range=document.createRange();range.selectNodeContents(text);
   return {oneLine:range.getClientRects().length===1,inside:note.left>=0&&note.right<=about.left&&note.bottom<=header.bottom,below:route.top>=header.bottom,overlap:!(note.top>=brand.bottom||note.left>=brand.right),overflow:document.documentElement.scrollWidth>innerWidth};
  });
  assert.deepEqual(layout,{oneLine:true,inside:true,below:true,overlap:false,overflow:false},'Header at '+width);
  await page.screenshot({path:'.tmp/round2-header-'+width+'.png'});
 }
 assert.deepEqual(errors,[]);
 console.log('Reader regressions: passed (WebKit 390×844)');
} finally {await browser.close();}
