import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {webkit} from 'playwright';
import {hallGeometry} from './hall-geometry.mjs';
const origin=process.env.TEST_ORIGIN||'http://127.0.0.1:5472';
const dir='proverka/bez-michel';await mkdir(dir,{recursive:true});
const browser=await webkit.launch({headless:true,executablePath:process.env.WEBKIT_BIN||'/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh',env:{...process.env,__EGL_VENDOR_LIBRARY_FILENAMES:new URL('../scripts/egl-mesa.json',import.meta.url).pathname,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'}});
const errors=[],checks=[],stages=[];
try{
 const page=await browser.newPage();
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 for(const viewport of [{width:1920,height:1080},{width:1440,height:900},{width:390,height:844}]){
  await page.setViewportSize(viewport);
  await page.goto(`${origin}/salle?session=eclaire-test-bm&restart=1`);
  await page.locator('.hall[data-ready="true"][data-stage="intro"]').waitFor();
  assert.equal(new URL(page.url()).searchParams.has('restart'),false);
  await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(800);
  const geometry=await page.evaluate(hallGeometry);assert.deepEqual(geometry.issues,[]);
  const before=geometry.boxes;await page.waitForTimeout(1200);assert.deepEqual((await page.evaluate(hallGeometry)).boxes,before,'poll does not move QR or counters');
  for(const selector of ['.qr-code','[data-connected]','[data-chosen]']){
   await page.locator(selector).scrollIntoViewIfNeeded();
   assert.deepEqual((await page.evaluate(hallGeometry)).issues,[]);
  }
  await page.evaluate(()=>scrollTo(0,0));
  const screenshot=`intro-${viewport.width}x${viewport.height}.png`;
  await page.screenshot({path:`${dir}/${screenshot}`,fullPage:true});checks.push({viewport,screenshot,...geometry});
 }
 await page.setViewportSize({width:1920,height:1080});await page.keyboard.press('Enter');
 await page.locator('.hall[data-stage="diagnosis"]').waitFor();await page.waitForTimeout(800);
 const geometry=await page.evaluate(hallGeometry);assert.deepEqual(geometry.issues,[]);
 await page.screenshot({path:`${dir}/question-1920x1080.png`});checks.push({screenshot:'question-1920x1080.png',...geometry});
 for(const stage of ['diagnosis','age','city','done']){
  if(stage!=='diagnosis'){
   await page.keyboard.press('Enter');await page.locator(`.hall[data-stage="${stage}"]`).waitFor();await page.waitForTimeout(800);
  }
  for(const viewport of [{width:1920,height:1080},{width:390,height:844}]){
   await page.setViewportSize(viewport);await page.evaluate(()=>scrollTo(0,0));
   const geometry=await page.evaluate(hallGeometry);assert.deepEqual(geometry.issues,[]);
   for(const selector of ['.qr-code','[data-connected]','[data-chosen]']){
    await page.locator(selector).scrollIntoViewIfNeeded();assert.deepEqual((await page.evaluate(hallGeometry)).issues,[]);
   }
   stages.push({viewport,...geometry});
  }
 }
 assert.deepEqual(errors,[]);
 console.log('PASS: WebKit intro, Enter, restart, stable counters, QR, no Michel, no console errors');
}finally{
 await writeFile(`${dir}/checks.json`,JSON.stringify({origin,session:'eclaire-test-bm',passed:checks.length===4&&errors.length===0,checks,stages,errors},null,2)+'\n');await browser.close();
}
