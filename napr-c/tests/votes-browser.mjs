import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import copy from '../src/copy.json' with {type:'json'};
const origin=process.env.TEST_ORIGIN||'http://127.0.0.1:4344';
const engineName=process.argv[2]||'chromium';
const engine=engineName==='webkit'?webkit:chromium;
const browser=await engine.launch({headless:true,executablePath:engineName==='webkit'?'/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh':'/home/claude/.cache/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux-arm64/chrome-headless-shell',env:{...process.env,__EGL_VENDOR_LIBRARY_FILENAMES:new URL('../scripts/egl-mesa.json',import.meta.url).pathname,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'}});
// This Linux WebKit build lacks GIO TLS. Playwright's request transport
// fetches the real HTTPS responses; rendering and all interaction stay in WebKit.
const contextFor=async options=>{
 const context=await browser.newContext(options);
 if(engineName==='webkit'&&origin.startsWith('https:')){
  await context.route('**/*',async route=>{await route.fulfill({response:await route.fetch()});});
 }
 return context;
};
const errors=[];
const watch=page=>page.on('pageerror',error=>errors.push(error.message));
try{
 const hallContext=await contextFor({viewport:{width:1440,height:900}});
 const hall=await hallContext.newPage();watch(hall);
 const session=`browser-${Date.now()}`;
 await hall.goto(`${origin}/salle?session=${session}`);
 await hall.waitForFunction(()=>window.__lantern?.active.size===886);
 const address=hall.locator('.qr-panel a');
 assert.equal(await address.getAttribute('href'),`${origin}/vote?session=${session}`);
 assert.equal(await address.innerText(),`${origin}/vote?session=${session}`);
 assert.equal(await hall.locator('.qr-code svg').count(),1);
 const phones=[];
 for(let i=0;i<3;i++){
  const context=await contextFor({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const page=await context.newPage();watch(page);
  await page.goto(`${origin}/vote?session=${session}`);
  await page.getByRole('heading',{name:copy.game.voteWaitingTitle}).waitFor();
  assert.equal(await page.locator('[data-choice]').count(),0);
  phones.push({context,page});
 }
 await hall.screenshot({path:'/tmp/zal-first.png'});
 await phones[0].page.screenshot({path:'/tmp/phone-waiting.png'});
 await hall.keyboard.press('Enter');
 await hall.locator('[data-answer="type2"]').waitFor();
 assert.equal(await hall.locator('.counter').getAttribute('data-value'),'886');
 await Promise.all(phones.map(async({page})=>{
  await page.locator('[data-choice="type2"]').waitFor();
  assert.equal(await page.locator('.vote-eyebrow').innerText(),copy.game.voteOpen);
 }));
 await phones[0].page.screenshot({path:'/tmp/phone-question.png'});
 await hall.screenshot({path:'/tmp/zal-question.png'});
 await Promise.all(phones.map(async({page})=>{
  await page.locator('[data-choice="type2"]').click();
  await page.getByText(copy.game.voteReceived,{exact:true}).waitFor();
 }));
 await phones[0].page.getByRole('heading',{name:copy.game.voteChoice.replace('{choix}',copy.game.type2)}).waitFor();
 await phones[0].page.screenshot({path:'/tmp/phone-thanks.png'});
 await hall.waitForFunction(()=>document.querySelector('.vote-total')?.textContent.includes('3'));

 // A second tab on the same phone shares its UUID; another vote cannot inflate totals.
 const duplicate=await phones[0].context.newPage();watch(duplicate);
 await duplicate.goto(`${origin}/vote?session=${session}`);
  await duplicate.getByText(copy.game.voteReceived,{exact:true}).waitFor();
 assert.equal(await duplicate.locator('[data-choice]').count(),0);
 await phones[0].page.reload();await phones[0].page.getByText(copy.game.voteReceived,{exact:true}).waitFor();
 assert.equal(await phones[0].page.locator('[data-choice]').count(),0);
 const summary=await (await fetch(`${origin}/api/votes?session=${session}`)).json();
 assert.equal(summary.total,3);
 const requests=await duplicate.evaluate(()=>performance.getEntriesByType('resource').map(e=>e.name));
 assert.equal(requests.some(url=>/studies\.json|mist\.bin/.test(url)),false);

 // The host completes each voted question using the keyboard.
 await hall.waitForFunction(()=>!document.querySelector('.host-next').disabled);
 await hall.keyboard.press('1');await hall.keyboard.press('Enter');
 await hall.locator('[data-answer="55"]').waitFor();
 assert.equal(await hall.locator('.counter').getAttribute('data-value'),'32');
 await Promise.all(phones.map(async({page})=>{
  const choice=await hall.locator('[data-answer]').first().getAttribute('data-answer');
  await page.locator(`[data-choice="${choice}"]`).click();
  await page.getByText(copy.game.voteReceived,{exact:true}).waitFor();
 }));
 assert.equal((await (await fetch(`${origin}/api/votes?session=${session}`)).json()).total,3);
 await hall.waitForFunction(()=>!document.querySelector('.host-next').disabled);
 await hall.keyboard.press('1');await hall.keyboard.press('Enter');
 await hall.locator('[data-answer="lyon"]').waitFor();
 assert.equal(await hall.locator('.counter').getAttribute('data-value'),'23');
 await Promise.all(phones.map(async({page})=>{
  const choice=await hall.locator('[data-answer]').first().getAttribute('data-answer');
  await page.locator(`[data-choice="${choice}"]`).click();
  await page.getByText(copy.game.voteReceived,{exact:true}).waitFor();
 }));
 assert.equal((await (await fetch(`${origin}/api/votes?session=${session}`)).json()).total,3);
 await hall.waitForFunction(()=>!document.querySelector('.host-next').disabled);
 await hall.keyboard.press('1');await hall.keyboard.press('Enter');
 await hall.locator('.product-cards .study-card').first().waitFor();
 assert.equal(await hall.locator('.product-cards .study-card').count(),6);
 await hall.waitForTimeout(1600);
 await hall.screenshot({path:'/tmp/zal-final.png'});
 await Promise.all(phones.map(({page})=>page.getByRole('heading',{name:copy.game.voteFinalTitle.replace('{n}','6')}).waitFor()));
 await phones[0].page.screenshot({path:'/tmp/phone-final.png'});
 assert.equal(await hall.locator('.product-cards>.shared-pocket').evaluate(node=>node.getBoundingClientRect().bottom<=innerHeight),true);
 const stored=await hall.evaluate(()=>({local:Object.keys(localStorage),session:Object.keys(sessionStorage).filter(key=>!['vc-dt-src','vc-mfe-session-cleared','__vtkb-hide-key'].includes(key))}));
 assert.deepEqual(stored,{local:[],session:[]});
 assert.equal(await hall.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 const firstId=await hall.locator('.product-cards .study-card').first().getAttribute('data-study');
 await hall.locator('.product-cards .study-card .card-open').first().click();
 await hall.waitForFunction(()=>!document.body.classList.contains('room-mode'));
 assert.equal(await hall.locator('.study-heading').count(),1);
 assert.ok((await hall.locator('#app').innerText()).includes(firstId));
 assert.equal(await hall.locator('#app .hall').count(),0);
 // A fresh room with an unknown diagnosis goes to the existing product questions.
 const unknown=await hallContext.newPage();watch(unknown);
 await unknown.goto(`${origin}/salle?session=unknown-${Date.now()}`);
 await unknown.waitForFunction(()=>window.__lantern?.active.size===886);
 await unknown.locator('.host-next').click();
 await unknown.waitForFunction(()=>!document.querySelector('.host-next').disabled);
 await unknown.locator('[data-answer="unknown"]').click();
 await unknown.locator('.host-next').click();
 await unknown.locator('.product-cards [data-action="questions"]').waitFor();
 assert.equal(await unknown.locator('.product-cards .study-card').count(),0);
 await unknown.locator('.product-cards [data-action="questions"]').click();
 await unknown.waitForFunction(()=>!document.body.classList.contains('room-mode'));
 for(const question of [copy.copy.unknownQ1,copy.copy.unknownQ2,copy.copy.unknownQ3])assert.ok((await unknown.locator('#app').innerText()).replaceAll('\u00a0',' ').includes(question));
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({engine:engineName,threePhones:true,duplicateTab:true,qrMatches:true,lightVotePage:true,keyboard:true,finalProductCards:6,fullProductDetail:true,unknownQuestions:true,noStoredAnswers:true,errors}));
}finally{await browser.close();}
