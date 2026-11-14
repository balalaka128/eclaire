import assert from 'node:assert/strict';
import {webkit} from 'playwright';

const origin=process.env.TEST_ORIGIN||'http://127.0.0.1:5300';
const browser=await webkit.launch({headless:true,executablePath:process.env.WEBKIT_BIN||'/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh',env:{...process.env,__EGL_VENDOR_LIBRARY_FILENAMES:new URL('../scripts/egl-mesa.json',import.meta.url).pathname,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'}});
const session=`pult-races-${Date.now()}`,errors=[];
const request=async(action='summary',body)=>{
 const r=await fetch(`${origin}/api/votes?session=${session}&action=${action}`,{method:body?'POST':'GET',headers:{'Content-Type':'application/json','X-Eclaire-Host':'animateur',Referer:origin+'/animateur'},body:body?JSON.stringify(body):undefined});
 assert.equal(r.status,200);return r.json();
};
const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
page.on('pageerror',error=>errors.push(error.message));
const stage=value=>page.locator(`.console[data-stage="${value}"]`).waitFor();
const ready=()=>page.locator('.next:not(:disabled)').waitFor();
const open=async()=>{await request('reset',{});await page.goto(`${origin}/animateur/?session=${session}`);await ready();await page.locator('.next').click();await stage('diagnosis');await ready();return request();};
// Inject a change only during the preflight request, after the displayed state.
const preflight=async change=>{
 let injected=false;
 await page.route('**/api/votes?**',async route=>{
  if(!injected&&route.request().method()==='GET'&&await page.locator('.next').getAttribute('aria-busy')==='true'){
   injected=true;await change();
  }
  await route.continue();
 });
 return ()=>injected;
};
try{
 let state=await open();
 // A physical double tap cannot advance through the following question.
 await page.locator('.next').evaluate(button=>{button.click();button.click();});
 await stage('age');await page.waitForTimeout(1600);
 assert.equal((await request()).room.stage,'age');
 // A stale poll arriving after a successful command cannot roll the screen back.
 state=await open();
 let release,held;
 const heldPromise=new Promise(resolve=>{held=resolve;});
 let intercepted=false;
 await page.route('**/api/votes?**',async route=>{
  if(!intercepted&&route.request().method()==='GET'){
   intercepted=true;const snapshot=await request();
   await new Promise(resolve=>{release=resolve;held();});
   await route.fulfill({json:snapshot});return;
  }
  await route.continue();
 });
 await heldPromise;
 await page.locator('.next').click();await stage('age');
 release();await page.waitForTimeout(1600);await stage('age');
 await page.unrouteAll({behavior:'wait'});
 // The majority changes after rendering, before the command: use the new one.
 state=await open();
 const latest=await preflight(async()=>{
  await request('send',{question:state.question,choice:'unknown',voterId:'late-a'});
  await request('send',{question:state.question,choice:'unknown',voterId:'late-b'});
 });
 await page.locator('.next').click();await stage('done');
 assert.ok(latest());assert.equal((await request()).room.answers.diagnosis,'unknown');
 await page.unrouteAll({behavior:'wait'});
 // An emerging tie stops the command and asks for a tap on a tied choice.
 state=await open();
 await preflight(async()=>{
  for(const [choice,voterId] of [['type2','a'],['unknown','b']])await request('send',{question:state.question,choice,voterId});
 });
 await page.locator('.next').click();
 await page.waitForFunction(()=>document.querySelector('.decision').textContent==='Égalité — choisissez');
 assert.equal((await request()).room.stage,'diagnosis');
 assert.ok(await page.locator('.next').isDisabled());
 await page.unrouteAll({behavior:'wait'});
 // Another host advanced: catch up without closing their new question.
 state=await open();
 await preflight(()=>request('advance',{question:state.question,choice:'type2'}));
 await page.locator('.next').click();await stage('age');await ready();
 assert.equal((await request()).room.stage,'age');
 await page.unrouteAll({behavior:'wait'});
 // Server failure preserves populated statistics and choices until recovery.
 state=await request();
 for(const voterId of ['a','b','c'])await request('ping',{voterId});
 for(const voterId of ['a','b'])await request('send',{question:state.question,choice:'55',voterId});
 await page.waitForFunction(()=>document.querySelector('.chosen b').textContent==='2');
 const snapshot=()=>page.evaluate(()=>({stats:document.querySelector('.stats').textContent,options:document.querySelector('.options').textContent}));
 const lastKnown=await snapshot();
 await page.route('**/api/votes?**',route=>route.fulfill({status:503,json:{error:'connection'}}));
 await page.waitForFunction(()=>document.querySelector('.connection').textContent==='reconnexion…');
 assert.equal(await page.locator('.options button').count(),4);
 assert.deepEqual(await snapshot(),lastKnown);
 assert.ok(await page.locator('.stats').evaluate(el=>Number(getComputedStyle(el).opacity)<1));
 assert.ok(await page.locator('.next').isDisabled());
 await page.unrouteAll({behavior:'wait'});await ready();
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({doubleTap:true,stalePoll:true,freshMajority:true,newTie:true,otherHost:true,serverRecovery:true,serverFailurePreservesData:true,errors}));
}finally{await browser.close();}
