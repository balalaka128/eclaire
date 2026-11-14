import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {webkit} from 'playwright';
const origin='http://127.0.0.1:5500',dir='proverka/veer';
await mkdir(dir,{recursive:true});
const browser=await webkit.launch({headless:true,executablePath:'/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh',env:{...process.env,__EGL_VENDOR_LIBRARY_FILENAMES:new URL('../scripts/egl-mesa.json',import.meta.url).pathname,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'}});
const contexts=[],errors=[],checks=[],session=`veer-${Date.now()}`;
async function open(path,width,height,record=false){
 const context=await browser.newContext({viewport:{width,height},isMobile:width===390,hasTouch:width===390,...(record?{recordVideo:{dir:'/tmp/veer-video',size:{width,height}}}:{})});
 contexts.push(context);const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`${origin}/${path}?session=${session}`);return page;
}
try{
 const hall=await open('salle',1440,900,true),host=await open('animateur',390,844,true);
 await hall.locator('.hall[data-ready="true"]').waitFor();
 const phones=[];for(let i=0;i<3;i++)phones.push(await open('vote',390,844));
 await host.waitForFunction(()=>document.querySelector('.present strong')?.textContent==='3');
 await hall.waitForFunction(()=>document.querySelector('.vote-total')?.textContent==='3 participants');
 await hall.evaluate(()=>{
  window.veerSamples=[];
  window.veerTimer=setInterval(()=>{
   const actor=document.querySelector('.michel-hop'),bubble=document.querySelector('.michel-bubble');
   const overlaps=[];
   for(const el of [actor,...(bubble.classList.contains('visible')?[bubble]:[])]){
    const a=el.getBoundingClientRect();
    for(const other of document.querySelectorAll('.qr-panel,.live-status,.hall-content')){
     const b=other.getBoundingClientRect();
     if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>2&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2)overlaps.push(other.className);
    }
   }
   window.veerSamples.push({x:actor.getBoundingClientRect().x,speaking:bubble.classList.contains('visible'),text:bubble.textContent,stage:document.querySelector('.hall').dataset.stage,overlaps});
  },200);
 });
 const capture=async name=>{
  assert.equal(await hall.locator('button,[role="button"]').count(),0);
  await hall.screenshot({path:`${dir}/salle-${name}.png`});await host.screenshot({path:`${dir}/pult-${name}.png`});
 };
 const next=async stage=>{
  await host.locator('.next:not(:disabled)').click();
  await host.locator(`.console[data-stage="${stage}"]`).waitFor();
  await hall.locator(`.hall[data-stage="${stage}"]`).waitFor();
  for(const phone of phones)await phone.waitForFunction(stage=>document.querySelector('.vote-path .current')?.dataset.step===stage,stage);
 };
 await capture('intro');await hall.waitForTimeout(6000);
 for(const [stage,choice] of [['diagnosis','type2'],['age','55'],['city','lyon']]){
  await next(stage);
  for(const phone of phones)await phone.locator(`[data-choice="${choice}"]`).click();
  await host.waitForFunction(()=>document.querySelector('.chosen b')?.textContent==='3');
  await hall.waitForFunction(choice=>document.querySelector(`[data-answer="${choice}"] .answer-count`)?.textContent==='3',choice);
  assert.equal(await host.locator('.present strong').textContent(),'3');
  assert.equal(await host.locator('.leader').getAttribute('data-choice'),choice);
  assert.equal(await hall.locator('.leading').getAttribute('data-answer'),choice);
  if(stage==='age'){
   const before=await host.evaluate(()=>({height:innerHeight,scrollHeight:document.documentElement.scrollHeight}));
   for(const bottom of [true,false,true,false]){
    await host.evaluate(bottom=>window.scrollTo({top:bottom?document.documentElement.scrollHeight:0,behavior:'smooth'}),bottom);
    await host.waitForTimeout(350);
   }
   assert.equal(await host.evaluate(()=>scrollY),0);
   await host.locator('.next:not(:disabled)').waitFor();
   checks.push({scroll:before,returnedToTop:true});
  }
  await capture(stage);checks.push({stage,present:3,votes:3,phonesFollow:true});
  await hall.waitForTimeout(6500);
 }
 await next('done');assert.equal(await hall.locator('.hall-study').count(),6);
 await capture('found');await hall.waitForTimeout(11000);await capture('final');
 const samples=await hall.evaluate(()=>{clearInterval(window.veerTimer);return window.veerSamples;});
 assert.ok(Math.max(...samples.map(s=>s.x))-Math.min(...samples.map(s=>s.x))>100);
 assert.ok(samples.some(s=>s.speaking)&&samples.some(s=>!s.speaking));
 assert.deepEqual(samples.flatMap(s=>s.overlaps),[]);assert.deepEqual(errors,[]);
 const recordings=[['salle',hall.video()],['pult',host.video()]];
 for(const context of contexts)await context.close();
 for(const [name,video] of recordings){
  execFileSync('ffmpeg',['-y','-v','error','-i',await video.path(),'-an','-c:v','libx264','-preset','fast','-crf','23','-pix_fmt','yuv420p','-movflags','+faststart',`${dir}/${name}.mp4`]);
  const metadata=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','format=duration:stream=width,height,codec_name','-of','json',`${dir}/${name}.mp4`],{encoding:'utf8'}));
  assert.ok(+metadata.format.duration>=40&&+metadata.format.duration<=65,JSON.stringify(metadata));checks.push({video:name,...metadata});
 }
 await writeFile(`${dir}/results.json`,JSON.stringify({origin,session,storage:'local memory',checks,errors,samples},null,2));
 console.log(JSON.stringify({checks,errors}));
}finally{await browser.close();}
