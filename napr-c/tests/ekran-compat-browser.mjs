import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {webkit} from 'playwright';
const origin=process.env.TEST_ORIGIN||'http://127.0.0.1:5401';
const browser=await webkit.launch({headless:true,executablePath:'/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh',env:{...process.env,__EGL_VENDOR_LIBRARY_FILENAMES:new URL('../scripts/egl-mesa.json',import.meta.url).pathname,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'}});
const results=[],errors=[];
try {
 for(const viewport of [{width:390,height:844},{width:1440,height:900}]) {
  const context=await browser.newContext({viewport});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin);const link=page.locator('.header-salle');await link.waitFor();
  assert.equal(await link.getAttribute('href'),'/salle?restart=1');
  const box=await link.boundingBox();assert.ok(box.x>=0&&box.y>=0&&box.x+box.width<=viewport.width&&box.y+box.height<=viewport.height);
  await link.click();await page.locator('.hall[data-ready="true"]').waitFor();
  assert.equal(await page.locator('.hall').getAttribute('data-stage'),'intro');
  assert.equal(new URL(page.url()).searchParams.has('restart'),false);
  await page.keyboard.press('Enter');await page.locator('.hall[data-stage="diagnosis"]').waitFor();
  await page.reload();await page.locator('.hall[data-stage="diagnosis"][data-ready="true"]').waitFor();
  // The actual /vote page uses the new cutout and sends a real shared vote.
  const phone=await context.newPage();await phone.setViewportSize({width:390,height:844});
  phone.on('pageerror',e=>errors.push(e.message));await phone.goto(`${origin}/vote`);
  await phone.locator('[data-choice="type2"]').waitFor();
  assert.equal(await phone.locator('.vote-michel svg image').getAttribute('href'),'/michel/body.png');
  await phone.locator('[data-choice="type2"]').click();
  await page.waitForFunction(()=>document.querySelector('[data-answer="type2"] .answer-count').textContent==='1');
  await phone.reload();await phone.waitForFunction(()=>document.querySelector('.vote-status')?.textContent.includes('Vote reçu'));
  assert.equal(await phone.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  // Lost summaries keep the current scene and recover without a reset.
  await page.route('**/api/votes?**',route=>route.fulfill({status:503,json:{error:'connection'}}));
  await page.waitForFunction(()=>document.querySelector('.connection').textContent.includes('interrompue'));
  assert.equal(await page.locator('.hall').getAttribute('data-stage'),'diagnosis');
  await page.unrouteAll({behavior:'wait'});await page.waitForFunction(()=>document.querySelector('.connection').textContent==='');
  results.push({viewport,header:true,restartOnce:true,reload:true,phoneVote:true,portrait:true,recovery:true});
  await context.close();
 }
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify(results));
}finally {await writeFile('proverka/ekran/compat.json',JSON.stringify({results,errors},null,2));await browser.close();}
