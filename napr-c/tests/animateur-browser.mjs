import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {webkit} from 'playwright';

const origin=process.env.TEST_ORIGIN||'http://127.0.0.1:5300';
const output=new URL('../proverka/pult/',import.meta.url).pathname;
await mkdir(output,{recursive:true});
const browser=await webkit.launch({headless:true,executablePath:process.env.WEBKIT_BIN||'/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh',env:{...process.env,__EGL_VENDOR_LIBRARY_FILENAMES:new URL('../scripts/egl-mesa.json',import.meta.url).pathname,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'}});
const errors=[],results=[];
const watch=page=>page.on('pageerror',error=>errors.push(error.message));
const wait=async(fn,message)=>{for(let i=0;i<160;i++){if(await fn())return;await new Promise(r=>setTimeout(r,100));}throw Error(message);};
const stage=async(page,value)=>page.locator(`.console[data-stage="${value}"]`).waitFor();
const advance=async(page,value)=>{await page.locator('.next:not(:disabled)').click();await stage(page,value);};
const screenshot=async(page,name)=>{
 await page.waitForFunction(()=>document.querySelector('.next')?.getAttribute('aria-busy')!=='true');
 await page.screenshot({path:`${output}${name}.png`});
 const alignment=await page.evaluate(()=>{
  const top=selector=>document.querySelector(selector).getBoundingClientRect().top;
  const numberTop=selector=>{const range=document.createRange();range.selectNodeContents(document.querySelector(selector));return range.getBoundingClientRect().top;};
  return {labels:[top('.present>span'),top('.chosen>span')],numbers:[numberTop('.present strong'),numberTop('.chosen b')]};
 });
 assert.ok(Math.abs(alignment.labels[0]-alignment.labels[1])<1,`${name}: labels align: ${JSON.stringify(alignment)}`);
 assert.ok(Math.abs(alignment.numbers[0]-alignment.numbers[1])<1,`${name}: numbers align: ${JSON.stringify(alignment)}`);
 const layout=await page.evaluate(()=>{
  const buttons=[...document.querySelectorAll('button')];
  const footer=document.querySelector('footer').getBoundingClientRect();
  return {width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight,
   buttons:buttons.map(b=>({text:b.textContent,height:b.getBoundingClientRect().height,bottom:b.getBoundingClientRect().bottom,top:b.getBoundingClientRect().top})),footerTop:footer.top};
 });
 assert.ok(layout.scrollWidth<=layout.width,`${name}: no horizontal overflow`);
 assert.ok(layout.buttons.every(b=>b.height>=56),`${name}: every button is at least 56px`);
 assert.ok(layout.buttons.every(b=>b.top>=0&&b.bottom<=layout.height),`${name}: buttons remain in the viewport: ${JSON.stringify(layout)}`);
 assert.ok(layout.buttons.filter(b=>!b.text.includes('Suivant')&&!b.text.includes('Recommencer')&&!b.text.includes('Égalité')&&!b.text.includes('Terminé')).every(b=>b.bottom<=layout.footerTop),`${name}: footer does not cover choices`);
};
try{
 for(const height of [844,660]){
  const session=`pult-${height}-${Date.now()}`;
  const request=async(action='summary',body)=>{
   const response=await fetch(`${origin}/api/votes?session=${session}&action=${action}`,{method:body?'POST':'GET',headers:{'Content-Type':'application/json','X-Eclaire-Host':'animateur',Referer:origin+'/animateur',Origin:origin},body:body?JSON.stringify(body):undefined});
   assert.equal(response.status,200);return response.json();
  };
  const hostContext=await browser.newContext({viewport:{width:390,height},isMobile:true,hasTouch:true,...(height===844?{recordVideo:{dir:'/tmp/eclaire-pult-video',size:{width:390,height:844}}}:{})});
  const host=await hostContext.newPage();watch(host);
  const hallContext=await browser.newContext({viewport:{width:1440,height:900}});
  const hall=await hallContext.newPage();watch(hall);
  await hall.goto(`${origin}/salle?session=${session}`);
  await hall.locator('.hall[data-ready="true"][data-stage="intro"]').waitFor();
  await host.goto(`${origin}/animateur/?session=${session}`);
  await stage(host,'intro');
  // Three separate browser profiles represent three distinct phones.
  const phones=[];
  for(let i=0;i<3;i++){
   const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
   const page=await context.newPage();watch(page);
   await page.goto(`${origin}/vote?session=${session}`);
   phones.push({context,page});
  }
  await wait(async()=>await host.locator('.present strong').textContent()==='3','three phones present');
  assert.equal((await request()).total,0);
  await screenshot(host,`${height}-01-intro`);
  await advance(host,'diagnosis');
  await phones[0].page.locator('[data-choice="type2"]').click();
  await phones[1].page.locator('[data-choice="type2"]').click();
  await wait(async()=>await host.locator('.chosen b').textContent()==='2','two votes');
  assert.equal(await host.locator('.chosen small span').textContent(),'3');
  assert.equal(await host.locator('.options .leader').getAttribute('data-choice'),'type2');
  // Live polling updates text without replacing focused choice elements.
  await host.locator('.options').evaluate(el=>{window.__pultOptions=el.firstElementChild;});
  await host.waitForTimeout(1300);
  assert.ok(await host.evaluate(()=>window.__pultOptions===document.querySelector('.options button')));
  await screenshot(host,`${height}-02-diagnosis-votes`);
  // Disconnect during a populated question, not immediately after a reset.
  const snapshot=()=>host.evaluate(()=>({
   stats:document.querySelector('.stats').textContent,
   options:document.querySelector('.options').textContent,
   title:document.querySelector('h1').textContent,
   progress:document.querySelector('.progress').getAttribute('aria-valuenow'),
  }));
  const lastKnown=await snapshot();
  await hostContext.setOffline(true);
  await wait(async()=>await host.locator('.connection').textContent()==='reconnexion…','offline status');
  await host.waitForTimeout(1500); // Also exercise a failed poll after the offline event.
  assert.deepEqual(await snapshot(),lastKnown,'offline preserves numbers, choices and progress');
  assert.equal(await host.locator('.present strong').textContent(),'3');
  assert.equal(await host.locator('.chosen b').textContent(),'2');
  assert.ok(await host.locator('.stats').evaluate(el=>Number(getComputedStyle(el).opacity)<1),'offline stats are muted');
  assert.ok(await host.locator('.options').evaluate(el=>Number(getComputedStyle(el).opacity)<1),'offline choices are muted');
  assert.ok(await host.locator('.next').isDisabled());
  await screenshot(host,`${height}-07-offline`);
  await hostContext.setOffline(false);
  await wait(async()=>await host.locator('.connection').textContent()==='','reconnection');
  await host.locator('.next:not(:disabled)').waitFor();
  assert.equal(await host.locator('.stats').evaluate(el=>getComputedStyle(el).opacity),'1');

  await advance(host,'age');
  await hall.waitForFunction(()=>document.querySelector('.hall-question h1')?.textContent?.includes('âge'));
  await hall.waitForFunction(()=>document.querySelector('.study-count strong')?.textContent==='32');
  assert.equal((await request()).room.answers.diagnosis,'type2');
  await screenshot(host,`${height}-03-age-zero`);
  // Two equal leaders: host must explicitly choose one of them.
  await phones[0].page.locator('[data-choice="55"]').click();
  await phones[1].page.locator('[data-choice="18"]').click();
  await wait(async()=>await host.locator('.decision').textContent()==='Égalité — choisissez','tie');
  assert.equal(await host.locator('.next').isDisabled(),true);
  assert.equal(await host.locator('.options button:not(:disabled)').count(),2);
  await screenshot(host,`${height}-04-age-tie`);
  await host.locator('[data-choice="55"]').click();
  assert.equal(await host.locator('[data-choice="55"]').getAttribute('aria-pressed'),'true');
  await advance(host,'city');
  assert.equal((await request()).room.answers.age,'55');
  await screenshot(host,`${height}-05-city-zero`);
  // No votes: use the same first choice as the existing hall.
  await advance(host,'done');
  assert.equal((await request()).room.answers.city,'lyon');
  await hall.locator('.hall[data-stage="done"]').waitFor();
  assert.equal(await hall.locator('.hall-study').count(),6);
  await screenshot(host,`${height}-06-done`);
  await host.reload();await stage(host,'done');
  assert.equal(await host.locator('.next').textContent(),'Terminé');
  // Declining confirmation preserves the state; accepting resets all state.
  host.once('dialog',dialog=>dialog.dismiss());
  await host.locator('.reset:not(:disabled)').click();
  assert.equal((await request()).room.stage,'done');
  host.once('dialog',dialog=>dialog.accept());
  await host.locator('.reset:not(:disabled)').click();
  await stage(host,'intro');
  if(height===844){
   // Hidden phones stop pinging; visibility resume sends immediately.
   const phone=phones[2].page;
   let pings=0;phone.on('request',r=>{if(new URL(r.url()).searchParams.get('action')==='ping')pings++;});
   await phone.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));});
   const before=pings;
   await host.waitForTimeout(16000);
   assert.equal(pings,before);
   assert.equal((await request()).present,2);
   await phone.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'));});
   await wait(async()=>pings>before,'immediate ping after visibility resumes');
   await wait(async()=>(await request()).present===3,'presence resumes');
   await host.waitForTimeout(5400);assert.ok(pings>=before+2,'5-second heartbeat');
  }
  for(const {context} of phones)await context.close();
  await hallContext.close();
  const video=host.video();
  await hostContext.close();
  if(video)execFileSync('ffmpeg',['-y','-i',await video.path(),'-an','-c:v','libx264','-pix_fmt','yuv420p','-movflags','+faststart',`${output}pult.mp4`],{stdio:'pipe'});
  results.push({engine:'webkit',width:390,height,threePhones:true,twoVotes:true,tie:true,zeroVotes:true,done:true,hallFollowed:true,resetConfirmation:true,reconnection:true,statisticsAligned:true,offlinePreservesData:true});
 }
 const desktop=await browser.newPage({viewport:{width:1440,height:900}});watch(desktop);
 await desktop.goto(`${origin}/animateur/?session=pult-desktop`);await stage(desktop,'intro');
 await screenshot(desktop,'desktop-intro');
 assert.deepEqual(errors,[]);
 await writeFile(`${output}results.json`,JSON.stringify({results,errors},null,2)+'\n');
 console.log(JSON.stringify({results,errors}));
}finally{await browser.close();}
