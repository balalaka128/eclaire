import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {webkit} from 'playwright';
import copy from '../src/copy.json' with {type:'json'};
const origin=process.env.TEST_ORIGIN||'http://127.0.0.1:4344';
const capture=process.env.CAPTURE!=='0';
const dir='.tmp/zal-otvet';await mkdir(dir,{recursive:true});
const browser=await webkit.launch({headless:true,executablePath:'/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh',env:{...process.env,__EGL_VENDOR_LIBRARY_FILENAMES:new URL('../scripts/egl-mesa.json',import.meta.url).pathname,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'}});
const pages=[],contexts=[],started=[],errors=[],frames=[];
const session=`room-answer-${Date.now()}`;
const ready=p=>p.waitForFunction(()=>document.querySelector('.host-next')&&!document.querySelector('.host-next').disabled,null,{timeout:15000});
try{
 for(let i=0;i<4;i++){
  const viewport=i?{width:390,height:844}:{width:1440,height:900};
  const c=await browser.newContext({viewport,...(i?{isMobile:true,hasTouch:true}:{}),...(capture?{recordVideo:{dir,size:viewport}}:{})});contexts.push(c);
  if(origin.startsWith('https:'))await c.route('**/*',async route=>route.fulfill({response:await route.fetch()}));
  started.push(Date.now());const p=await c.newPage();pages.push(p);p.on('pageerror',e=>errors.push(e.message));
  await p.goto(`${origin}/${i?'vote':'salle'}?session=${session}`);
 }
 const [hall,...phones]=pages;
 const snap=async name=>{if(!capture)return;await Promise.all(pages.map((p,i)=>p.screenshot({path:`${dir}/${name}-${i}.png`})));frames.push(name);};
 await ready(hall);await phones[0].getByText(copy.game.voteWaitingTitle,{exact:true}).waitFor();
 const beginning=Date.now();await hall.waitForTimeout(2500);await hall.locator('.host-next').click();
 for(const [index,choice] of ['type2','55','lyon'].entries()){
  await Promise.all(phones.map(p=>p.locator(`[data-choice="${choice}"]`).waitFor()));
  for(const p of phones){
   assert.equal(await p.locator('.vote-michel p').textContent(),copy.game.heroMichelMeta);
   assert.equal(await p.locator('.vote-michel svg').count(),1);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollHeight<=innerHeight&&document.documentElement.scrollWidth<=innerWidth),true,'question fits 390×844');
  }
  await snap(`question-${index}`);await hall.waitForTimeout(3500);
  const label=await phones[0].locator(`[data-choice="${choice}"] span`).textContent();
  await Promise.all(phones.map((p,i)=>p.locator(`[data-choice="${index===1&&i===2?'18':choice}"]`).click()));
  await hall.waitForFunction(()=>document.querySelector('.vote-total')?.textContent.includes('3'));
  await hall.waitForTimeout(3500);await ready(hall);
  assert.ok((await hall.locator(`[data-answer="${choice}"]`).getAttribute('class')).includes('selected'));
  await hall.locator('.host-next').click();
  await Promise.all(phones.map(async p=>{
   await p.locator('.vote-room-answer').waitFor();
   assert.equal((await p.locator('.vote-room-answer').textContent()).replace(/\u00a0/g,' '),copy.game.voteRoomAnswer.replace('{choix}',label));
  }));
  await snap(`result-${index}`);await hall.waitForTimeout(3000);
 }
 for(const p of phones)assert.equal(await p.locator('.vote-study-list a').count(),6);
 await hall.waitForTimeout(2500);const end=Date.now();
 await Promise.all(contexts.map(c=>c.close()));
 if(capture)for(const [i,p] of pages.entries())await p.video().saveAs(`${dir}/view-${i}.webm`);
 if(capture)await writeFile(`${dir}/capture.json`,JSON.stringify({origin,started,beginning,end,frames,errors},null,2));
 console.log('Main journey passed');
 const c=await browser.newContext();c.setDefaultTimeout(15000);
 if(origin.startsWith('https:'))await c.route('**/*',async route=>route.fulfill({response:await route.fetch()}));
 const h=await c.newPage(),p=await c.newPage();
 await h.goto(`${origin}/salle?session=${session}-empty`);await ready(h);
 await p.goto(`${origin}/vote?session=${session}-empty`);await p.getByText(copy.game.voteWaitingTitle,{exact:true}).waitFor();
 await h.locator('.host-next').click();await p.locator('[data-choice="type2"]').waitFor();await ready(h);await h.locator('.host-next').click();
 await p.locator('.vote-result').waitFor();assert.equal(await p.locator('.vote-room-answer').count(),0);
 assert.deepEqual(errors,[]);console.log('PASS: WebKit, 3 phones, minority vote, Michel cards fit, same room answer, empty round hidden, six studies.');
}finally{await browser.close();}
