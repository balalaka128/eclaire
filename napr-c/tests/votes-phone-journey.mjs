import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {chromium,webkit} from 'playwright';
import copy from '../src/copy.json' with {type:'json'};
const origin=process.env.TEST_ORIGIN||'http://127.0.0.1:4344';
const capture=process.env.PHONE_CAPTURE!=='0';
const output='.tmp/phone-journey-v2';
await mkdir(output,{recursive:true});await mkdir('video',{recursive:true});
const browser=await webkit.launch({headless:true,executablePath:'/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh',env:{...process.env,__EGL_VENDOR_LIBRARY_FILENAMES:new URL('../scripts/egl-mesa.json',import.meta.url).pathname,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'}});
const contextFor=async options=>{
 const context=await browser.newContext(options);
 // This installed Linux WebKit lacks GIO TLS. Fetch real responses through Playwright.
 if(origin.startsWith('https:'))await context.route('**/*',async route=>route.fulfill({response:await route.fetch()}));
 return context;
};
const errors=[],checks={engine:'webkit',origin,viewport:{width:390,height:844},hall:{width:1440,height:900},pauses:[],counts:[],frames:[]};
const watch=page=>page.on('pageerror',error=>errors.push(error.message));
const ready=hall=>hall.waitForFunction(()=>document.querySelector('.host-next')&&!document.querySelector('.host-next').disabled);
const count=(page,n)=>page.waitForFunction(n=>document.querySelector('.vote-studies-number')?.textContent===String(n),n);
const snap=async(page,name)=>{if(capture){await page.screenshot({path:`${output}/${name}.png`});checks.frames.push(name);}};
let recorded;
try{
 const hallContext=await contextFor({viewport:checks.hall});
 const hall=await hallContext.newPage();watch(hall);
 const session=`phone-journey-${Date.now()}`;
 await hall.goto(`${origin}/salle?session=${session}`);await ready(hall);
 const phones=[];
 for(let i=0;i<3;i++){
  const context=await contextFor({viewport:checks.viewport,isMobile:true,hasTouch:true,...(i===0&&capture?{recordVideo:{dir:output,size:checks.viewport}}:{})});
  const page=await context.newPage();watch(page);
  if(i===0)recorded=page.video();
  await page.goto(`${origin}/vote?session=${session}`);await count(page,886);
  phones.push({context,page});
 }
 const phone=phones[0].page;
 checks.counts.push(886);await snap(phone,'01-intro');
 assert.equal(await phone.locator('.vote-path li').count(),4);
 await hall.locator('.host-next').click();
 await Promise.all(phones.map(({page})=>page.locator('[data-choice="type2"]').waitFor()));
 checks.counts.push(886);await snap(phone,'02-question');
 assert.equal(await phone.locator('.vote-result').count(),0);
 for(const [index,[choice,before,nextCount]] of [['type2',886,32],['55',32,23],['lyon',23,6]].entries()){
  assert.equal(await hall.locator('.counter').getAttribute('data-value'),String(before));
  assert.equal(await hall.evaluate(()=>window.__lantern.active.size),before);
  for(const {page} of phones)assert.equal(await page.locator('.vote-studies-number').textContent(),String(before));
  for(const [i,{page}] of phones.entries()){
   await page.locator(`[data-choice="${choice}"]`).click();
   await page.getByText(copy.game.voteReceived,{exact:true}).waitFor();
   const label=copy.game[index===0?'type2':index===1?'ageHero':'lyon'];
   await page.getByRole('heading',{name:copy.game.voteChoice.replace('{choix}',label)}).waitFor();
   await phone.getByText((i===0?copy.game.voteRoomOne:copy.game.voteRoomTotal.replace('{n}',String(i+1))),{exact:true}).waitFor();
   if(i===0&&index===0)await snap(phone,'03-voted');
  }
  await hall.waitForFunction(()=>document.querySelector('.vote-total')?.textContent.includes('3'));
  const begun=Date.now();
  await phone.waitForTimeout(20000);
  checks.pauses.push(Date.now()-begun);
  for(const {page} of phones){
   await page.getByText(copy.game.voteReceived,{exact:true}).waitFor();
   await page.getByText(copy.game.voteLive,{exact:true}).waitFor();
   assert.equal(await page.locator('.vote-live').evaluate(el=>getComputedStyle(el,'::before').animationName),'live-breathe');
   assert.equal(await page.locator('[data-choice]').count(),0);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  }
  if(index===0)await snap(phone,'04-pause');
  assert.equal(await hall.locator('.counter').getAttribute('data-value'),String(before));
  assert.equal(await hall.evaluate(()=>window.__lantern.active.size),before);
  for(const {page} of phones)assert.equal(await page.locator('.vote-studies-number').textContent(),String(before));
  if(capture)await hall.screenshot({path:`${output}/hall-${index}-pause.png`});
  await ready(hall);await hall.locator(`[data-answer="${choice}"]`).click();await hall.locator('.host-next').click();
  await Promise.all(phones.map(async({page})=>{
   await page.locator('.vote-result').waitFor();
   await page.getByRole('heading',{name:copy.game.voteStepResult.replace('{n}',String(nextCount))}).waitFor();
   await page.waitForFunction(({before,nextCount})=>{const n=Number(document.querySelector('.vote-studies-number')?.textContent);return n<before&&n>nextCount;},{before,nextCount});
   if(index===0&&page===phone)await snap(phone,'05-result');
   await count(page,nextCount);
   if(index<2)await page.locator(`[data-choice="${index===0?'55':'lyon'}"]`).waitFor();
   else await page.getByRole('heading',{name:copy.game.voteFinalTitle.replace('{n}','6')}).waitFor();
  }));
  assert.equal(await hall.locator('.counter').getAttribute('data-value'),String(nextCount));
  assert.equal(await hall.evaluate(()=>window.__lantern.active.size),nextCount);
  checks.counts.push(nextCount);
 }
 await hall.locator('.product-cards .study-card').first().waitFor();
 const ids=await hall.locator('.product-cards .study-card').evaluateAll(nodes=>nodes.map(n=>n.dataset.study));
 for(const {page} of phones){
  assert.deepEqual(await page.locator('.vote-study-list [data-study]').evaluateAll(nodes=>nodes.map(n=>n.dataset.study)),ids);
  assert.equal(await page.locator('.vote-path .complete').count(),4);
  await page.getByText(copy.game.voteFinalText,{exact:true}).waitFor();
 }
 const normalize=s=>s.replace(/\s+/g,' ').trim();
 const hallTitles=await hall.locator('.product-cards .study-card h3').allTextContents();
 assert.deepEqual((await phone.locator('.vote-study-list a>span').allTextContents()).map(normalize),hallTitles.map(normalize));
 const hallCities=(await hall.locator('.product-cards .study-bottom>span').allTextContents()).map(s=>normalize(s).split(' · ')[0]);
 assert.deepEqual((await phone.locator('.vote-study-list small').allTextContents()).map(normalize),hallCities);
 await snap(phone,'06-final');await phone.waitForTimeout(1500);
 await phone.locator('.vote-study-list li').last().scrollIntoViewIfNeeded();await phone.waitForTimeout(1500);
 // Each link opens the same full product study as the corresponding hall card.
 for(const [index,{page}] of phones.entries()){
  const id=ids[index];
  await page.locator(`[data-study="${id}"]`).click();
  await page.locator('.study-heading').waitFor();
  assert.ok((await page.locator('.study-toolbar').innerText()).includes(id));
 }
 assert.deepEqual(checks.counts,[886,886,32,23,6]);assert.deepEqual(errors,[]);
 checks.cards=ids;checks.errors=errors;
 console.log(JSON.stringify(checks));
 await writeFile(`${output}/checks.json`,JSON.stringify(checks,null,2));
 await Promise.all(phones.map(({context})=>context.close()));
 if(capture)await recorded.saveAs(`${output}/telefon-zhivoj-v2.webm`);
}finally{await browser.close();}
if(capture){
 const sheetBrowser=await chromium.launch({headless:true,executablePath:'/home/claude/.cache/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux-arm64/chrome-headless-shell'});
 try{
  const page=await sheetBrowser.newPage({viewport:{width:1238,height:1830}});
  const frames=[['01-intro','Вступление'],['02-question','Вопрос открыт'],['03-voted','Голос принят'],['04-pause','Пауза ведущего · 20 с'],['05-result','Результат · отсчёт'],['06-final','Финал']];
  const figures=await Promise.all(frames.map(async([name,title])=>`<figure><figcaption>${title}</figcaption><img src="data:image/png;base64,${(await readFile(`${output}/${name}.png`)).toString('base64')}"></figure>`));
  await page.setContent(`<style>body{margin:0;padding:20px;background:#e9e7df;color:#293b35;font:20px Arial}main{display:grid;grid-template-columns:repeat(3,390px);gap:24px 14px}figure{margin:0}figcaption{height:34px}img{display:block;width:390px}</style><main>${figures.join('')}</main>`);
  await page.locator('img').evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
  await page.screenshot({path:'video/telefon-zhivoj-kadry-v2.jpg',type:'jpeg',quality:92,fullPage:true});
 }finally{await sheetBrowser.close();}
}
