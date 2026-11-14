import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
const require=createRequire(new URL('../../napr-c/package.json',import.meta.url));
const {webkit}=require('playwright');
const origin=process.env.TEST_ORIGIN||'http://127.0.0.1:4355';
const prod=origin.startsWith('https:');
const browser=await webkit.launch({headless:true,executablePath:'/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh',env:{...process.env,__EGL_VENDOR_LIBRARY_FILENAMES:new URL('../../napr-c/scripts/egl-mesa.json',import.meta.url).pathname,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'}});
const results=[];
try {
for(const width of prod?[390]:[390,1440]){
 const context=await browser.newContext({viewport:{width,height:width===390?844:900},isMobile:width===390,hasTouch:width===390});
 if(prod)await context.route('**/*',async route=>route.fulfill({response:await route.fetch()}));
 const page=await context.newPage();
 await page.goto(origin,{waitUntil:'networkidle'});
 await page.locator('.search-badge').waitFor();
 await page.evaluate(()=>document.fonts.ready);
 assert.equal(await page.locator('.search-badge').textContent(),'Recherche IA*');
 assert.equal(await page.locator('.search-cover h1').innerText(),'Cherchez une étude clinique');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.screenshot({path:new URL(`${prod?'prod':'home'}-${width}.png`,import.meta.url).pathname});
 if(!prod&&width===390){
  await page.locator('#search-query').focus();
  await page.waitForTimeout(220);
  await page.screenshot({path:new URL('focus-390.png',import.meta.url).pathname});
  assert.notEqual(await page.locator('#search-query').evaluate(e=>getComputedStyle(e).boxShadow),'none');
  assert.equal(await page.locator('#search-query').evaluate(e=>getComputedStyle(e).outlineColor),'rgb(128, 92, 32)');
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await page.locator('#search-query').evaluate(e=>getComputedStyle(e).transitionDuration),'0s');
 }
 const disclaimer=page.locator('#search-disclaimer');
 assert.ok(await disclaimer.isVisible());
 assert.match(await disclaimer.innerText(),/garantie[  ]:/);
 assert.equal(await page.locator('#search-query').getAttribute('aria-describedby'),'search-note search-disclaimer');
 const colors=await disclaimer.evaluate(e=>({text:getComputedStyle(e).color,background:getComputedStyle(document.querySelector('.search-cover')).backgroundColor}));
 const lum=s=>s.match(/[\d.]+/g).slice(0,3).map(Number).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
 const contrast=(lum(colors.background)+.05)/(lum(colors.text)+.05);
 assert.ok(contrast>=4.5,JSON.stringify({colors,contrast}));
 results.push({width,overflow:false,badge:true,disclaimerContrast:contrast});
 await context.unrouteAll({behavior:'wait'});await context.close();
}
await writeFile(new URL(prod?'prod-checks.json':'local-checks.json',import.meta.url),JSON.stringify({origin,results},null,2));
console.log(JSON.stringify({origin,results}));
}finally{await browser.close();}
