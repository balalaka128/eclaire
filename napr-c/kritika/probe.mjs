import {webkit} from 'playwright';
import {writeFile} from 'node:fs/promises';
const browser=await webkit.launch({executablePath:'/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh',headless:true,env:{...process.env,__EGL_VENDOR_LIBRARY_FILENAMES:process.cwd()+'/scripts/egl-mesa.json',EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'}});
const base='http://127.0.0.1:4361';const out={errors:[],frames:[],checks:[]};
const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true,recordVideo:{dir:'kritika/videos',size:{width:390,height:844}}});const p=await ctx.newPage();p.on('pageerror',e=>out.errors.push(e.message));
const snap=async(page,name,full=false)=>{if(!name.includes('motion'))await page.waitForTimeout(1000);await page.screenshot({path:`kritika/${name}.png`,fullPage:full,scale:'css'});out.frames.push({name,text:await page.locator('body').innerText()});console.log(name);};
const click=async(s)=>p.locator(s).first().click();
const ans=async(v)=>{await click(`[data-action="answer"][data-value="${v}"]`);await p.waitForTimeout(1600);};
try {
await p.goto(base,{waitUntil:'networkidle'});await snap(p,'01-home');
await click('[data-action="start"][data-value="type2"]');await p.waitForTimeout(1500);await snap(p,'02-world');
await click('[data-action="answer"][data-value="me"]');await p.waitForTimeout(120);await snap(p,'03-france-motion');await p.waitForTimeout(1600);await snap(p,'04-france');
await ans('type2');await snap(p,'05-age');await ans('55–64');await snap(p,'06-city');await ans('Lyon');await snap(p,'07-lights');
out.checks.push({lights:await p.evaluate(()=>[...window.__lantern.active])});
await click('[data-action="reveal"]');await p.waitForTimeout(150);await snap(p,'08-reveal-motion');await p.waitForTimeout(1200);await snap(p,'09-cards',true);
const nav=await p.evaluate(()=>performance.timeOrigin);const html=await p.locator('main').innerHTML();
for(const y of [100,400,800,1500,3000,6000,3000,1500,800,400,100,0]){await p.evaluate(y=>scrollTo(0,y),y);await p.waitForTimeout(100);}
out.checks.push({scrollNavigationStable:nav===await p.evaluate(()=>performance.timeOrigin),scrollDOMStable:html===await p.locator('main').innerHTML(),overflow:await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth)});await snap(p,'10-scroll-return');
await click('.card-open[data-value="NCT05651919"]');await p.waitForTimeout(700);await snap(p,'11-study',true);
await click('#tile-test>summary');await snap(p,'12-study-expanded',true);await click('#tile-test .cite-button');await snap(p,'13-citation');await click('dialog [data-action="close"]');
await click('[data-action="glossary"]');await click('[data-action="term"][data-value="placebo"]');await snap(p,'14-term');await click('[data-action="pocket-add"]');await p.waitForTimeout(800);await click('.shared-pocket');await snap(p,'15-pocket',true);
await click('[data-action="route"][data-value="1"]');await click('.card-open[data-value="NCT05651919"]');await click('[data-action="prepare-study"]');await snap(p,'16-prepare',true);
await p.locator('.letter-block').scrollIntoViewIfNeeded();await snap(p,'17-letter');
await p.evaluate(()=>window.print=()=>{window.__printed=document.querySelector('#print-sheet')?.innerText});await click('[data-action="print"]');out.checks.push({print:await p.evaluate(()=>window.__printed)});
await p.emulateMedia({media:'print'});await snap(p,'18-print',true);await p.emulateMedia({media:'screen'});
await click('[data-action="home"]');await click('[data-action="start"][data-value="close"]');await p.waitForTimeout(1300);await snap(p,'19-close');await ans('type2');await ans('55–64');await ans('Lyon');await click('[data-action="reveal"]');await click('.card-open');await snap(p,'20-close-card',true);await click('[data-action="prepare-study"]');await snap(p,'21-close-letter',true);
await click('[data-action="home"]');await p.locator('#message').fill('Je veux en finir');await click('#composer .send');await snap(p,'22-urgent');
} catch(e){out.errors.push(e.stack);console.log(e.stack);}finally{await writeFile('kritika/mobile-results.json',JSON.stringify(out,null,2));await ctx.close();await browser.close();}
