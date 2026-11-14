import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import copy from '../src/copy.json' with {type:'json'};
const origin=process.env.TEST_ORIGIN||'http://127.0.0.1:4344';
const engineName=process.argv[2]||'chromium';
const engine=engineName==='webkit'?webkit:chromium;
const browser=await engine.launch({headless:true,executablePath:engineName==='webkit'?'/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh':'/home/claude/.cache/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux-arm64/chrome-headless-shell',env:{...process.env,__EGL_VENDOR_LIBRARY_FILENAMES:new URL('../scripts/egl-mesa.json',import.meta.url).pathname,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'}});

const errors=[];
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin);
 await page.locator('[data-action="start"][data-value="type2"]').click();
 await page.locator('[data-action="answer"][data-value="me"]').waitFor();
 const counts=[Number(await page.locator('.lantern-counter').getAttribute('data-value'))];
 for(const [answer,count] of [['me',32],['type2',23],['55–64',23],['Lyon',6]]){
  await page.waitForTimeout(650); // Product intentionally ignores taps within 500 ms of the previous answer.
  await page.locator(`[data-action="answer"][data-value="${answer}"]`).click();
  await page.waitForFunction(n=>document.querySelector('.lantern-counter')?.getAttribute('data-value')===String(n),count);
  counts.push(count);
 }
 const lightIds=await page.evaluate(()=>[...window.__lantern.active].sort());
 await page.locator('[data-action="reveal"]').click();
 await page.locator('.study-list .study-card').first().waitFor();
 assert.deepEqual(await page.locator('.study-list .study-card').evaluateAll(nodes=>nodes.map(n=>n.dataset.study).sort()),lightIds);
 await page.locator('.card-open[data-value="NCT05651919"]').click();
 await page.locator('[data-action="prepare-study"]').click();
 await page.locator('.doctor-question').first().waitFor();
 assert.deepEqual(counts,[886,32,23,23,6]);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({patient:true,counts,cards:lightIds.length,prepare:true,errors}));
}finally{await browser.close();}
