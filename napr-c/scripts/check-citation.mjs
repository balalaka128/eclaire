import './browser-test-env.mjs';
import {webkit,chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
await mkdir('.tmp',{recursive:true});await mkdir('video',{recursive:true});
const results=[];
for(const name of ['webkit','chromium']){
 const engine=name==='webkit'?webkit:chromium;
 const browser=await engine.launch({headless:true,executablePath:name==='webkit'?'/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh':'/home/claude/.cache/ms-playwright/chromium-1247/chrome-linux-arm64/chrome',env:{...process.env,__EGL_VENDOR_LIBRARY_FILENAMES:new URL('./egl-mesa.json',import.meta.url).pathname,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'}});
 const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true});
 const page=await context.newPage(), errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:4361',{waitUntil:'networkidle'});
 await page.locator('.card-open[data-value="NCT05651919"]').tap();await page.waitForTimeout(700);
 await page.locator('#tile-test>summary').tap();await page.waitForTimeout(400);
 await page.locator('#tile-test .verified-phrase[data-cite]').first().tap();await page.waitForTimeout(150);
 const dialog=page.locator('dialog'),close=page.locator('.dialog-close');
 assert.equal(await dialog.evaluate(e=>getComputedStyle(e).opacity),'1');
 assert.equal(await page.locator('.source-label').first().textContent(),'Résumé');
 assert.ok(!/protocolSection|identificationModule|source_path/.test(await dialog.innerText()));
 assert.equal(await close.evaluate(e=>e===document.activeElement),true,'Accessible focus remains inside the dialog');
 assert.equal(await close.evaluate(e=>getComputedStyle(e).outlineStyle),'none','No ring after touch');
 const backdrop=await dialog.evaluate(e=>({color:getComputedStyle(e,'::backdrop').backgroundColor,image:getComputedStyle(e,'::backdrop').backgroundImage}));
 assert.equal(backdrop.color,'rgb(247, 245, 237)');assert.ok(backdrop.image.includes('rgba(25, 48, 78, 0.45)'));
 const capture=name==='webkit'?'video/citation.png':'.tmp/chromium-citation.png';
 await page.screenshot({path:capture,scale:'css'});
 const pixel=(file,x,y)=>[...execFileSync('/usr/bin/ffmpeg',['-hide_banner','-loglevel','error','-i',file,'-vf',`crop=1:1:${x}:${y}`,'-frames:v','1','-pix_fmt','rgb24','-f','rawvideo','pipe:1'])];
 const coordinates=[[2,20],[2,400],[387,800]];
 const samples=coordinates.map(([x,y])=>pixel(capture,x,y));
 // Keep the modal shadow in place and remove only the underlying page colors.
 // Matching pixels prove that the ochre tile cannot tint the veil.
 await page.locator('#app').evaluate(e=>e.style.visibility='hidden');
 const neutralCapture=`.tmp/${name}-citation-without-page.png`;
 await page.screenshot({path:neutralCapture,scale:'css'});
 const withoutPage=coordinates.map(([x,y])=>pixel(neutralCapture,x,y));
 assert.deepEqual(samples,withoutPage,'Underlying page colors do not contribute to the backdrop');
 assert.ok(samples[0].every((v,i)=>Math.abs(v-[147,156,165][i])<=2),'Blue 45% on paper outside the modal shadow');
 await page.locator('#app').evaluate(e=>e.style.visibility='');
 await page.keyboard.press('Tab');await page.keyboard.press('Shift+Tab');
 const keyboard=await close.evaluate(e=>({focused:e===document.activeElement,visible:e.matches(':focus-visible'),style:getComputedStyle(e).outlineStyle,color:getComputedStyle(e).outlineColor,radius:getComputedStyle(e).borderRadius}));
 assert.equal(keyboard.focused,true);assert.equal(keyboard.visible,true);assert.equal(keyboard.style,'solid');assert.equal(keyboard.color,'rgb(41, 63, 84)');assert.equal(keyboard.radius,'14px');
 if(name==='webkit')await page.screenshot({path:'.tmp/citation-keyboard.png',scale:'css'});
 await page.keyboard.press('Escape');assert.equal(await page.locator('dialog[open]').count(),0);
 assert.deepEqual(errors,[]);
 results.push({engine:name,viewport:'390×844 @3x',touchRing:false,keyboardRing:keyboard,pixels:samples,errors,passed:true});
 await browser.close();
}
await writeFile('.tmp/citation-checks.json',JSON.stringify(results,null,2));console.log(JSON.stringify(results,null,2));
