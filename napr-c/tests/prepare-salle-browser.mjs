import assert from 'node:assert/strict';
import copy from '../src/copy.json' with {type:'json'};
import {webkit,chromium} from 'playwright';
const origin=process.env.TEST_ORIGIN||'http://127.0.0.1:4344';
const engineName=process.argv[2]||'webkit';
const browser=await (engineName==='webkit'?webkit:chromium).launch({headless:true,executablePath:engineName==='webkit'?'/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh':'/home/claude/.cache/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux-arm64/chrome-headless-shell',env:{...process.env,__EGL_VENDOR_LIBRARY_FILENAMES:new URL('../scripts/egl-mesa.json',import.meta.url).pathname,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'}});
const errors=[],results=[];
try{
 for(const viewport of [{width:390,height:844},{width:1440,height:900}]){
  const context=await browser.newContext({viewport,isMobile:viewport.width===390,hasTouch:viewport.width===390});
  if(engineName==='webkit'&&origin.startsWith('https:'))await context.route('**/*',async route=>route.fulfill({response:await route.fetch()}));
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  // Leave an answered question and a vote from a previous run.
  await page.goto(`${origin}/salle`);
  await page.waitForFunction(()=>!document.querySelector('.host-next')?.disabled);
  const old=await page.evaluate(async()=>{
   const post=async(action,body)=>{const r=await fetch(`/api/votes?action=${action}`,{method:'POST',headers:{'Content-Type':'application/json','X-Eclaire-Host':'salle'},body:JSON.stringify(body)});if(!r.ok)throw Error(action);return r.json();};
   let s=await post('reset',{});s=await post('advance',{question:s.question,choice:'michel'});s=await post('advance',{question:s.question,choice:'type2'});
   return post('send',{question:s.question,choice:'55',voterId:'previous-run'});
  });
  assert.equal(old.total,1);assert.equal(old.room.answers.diagnosis,'type2');
  await page.goto(origin);
  assert.equal(await page.getByRole('button',{name:'À vous de jouer',exact:true}).count(),0);
  await page.locator('[data-action="start"][data-value="type2"]').click();
  for(const value of ['me','type2','55–64','Lyon']){await page.waitForTimeout(700);await page.locator(`[data-action="answer"][data-value="${value}"]`).click();}
  await page.locator('[data-action="reveal"]').click();
  await page.locator('#main .study-list .study-card').first().waitFor();
  await page.locator('#main .card-open[data-value="NCT05651919"]').click();
  await page.locator('[data-action="prepare-study"]').click();
  await page.locator('.doctor-question').first().waitFor();
  const button=page.getByRole('button',{name:'À vous de jouer',exact:true});
  assert.equal(await button.count(),1,'Final questions screen must contain the hall button');
  await button.scrollIntoViewIfNeeded();assert.ok(await button.isVisible());
  assert.ok(await page.getByText(copy.copy.salleStartHint,{exact:true}).isVisible());
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.screenshot({path:`/tmp/prepare-salle-${viewport.width}.png`});
  await button.click();await page.waitForURL(url=>url.pathname.replace(/\/$/,'')==='/salle'&&!url.searchParams.has('restart'));
  await page.waitForFunction(()=>!document.querySelector('.host-next')?.disabled&&document.querySelector('.qr-code svg'));
  const fresh=await (await context.request.get(`${origin}/api/votes`)).json();
  assert.equal(fresh.room.stage,'intro');assert.equal(fresh.room.hero,'michel');assert.deepEqual(fresh.room.answers,{});assert.equal(fresh.total,0);assert.notEqual(fresh.question,old.question);
  assert.equal(context.pages().length,1);assert.ok(await page.locator('.qr-code').isVisible());
  await page.locator('.host-next').click();await page.locator('[data-answer="type2"]').waitFor();
  const active=await (await context.request.get(`${origin}/api/votes`)).json();
  await page.reload();await page.locator('[data-answer="type2"]').waitFor();
  assert.equal((await (await context.request.get(`${origin}/api/votes`)).json()).question,active.question,'Reload must not reset the room again');
  await page.locator('.host-reset').click();await page.locator('.hall-intro').waitFor();
  results.push({viewport,fresh:true,sameTab:true,qr:true,reloadPreservesSession:true});await context.close();
 }
 assert.deepEqual(errors,[]);console.log(JSON.stringify({engine:engineName,results,errors}));
}finally{await browser.close();}
