import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import copy from '../src/copy.json' with {type:'json'};
const origin=process.env.TEST_ORIGIN||'http://127.0.0.1:4344';
const name=process.argv[2]||'webkit';
const browser=await (name==='webkit'?webkit:chromium).launch({headless:true,executablePath:name==='webkit'?'/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh':'/home/claude/.cache/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux-arm64/chrome-headless-shell',env:{...process.env,__EGL_VENDOR_LIBRARY_FILENAMES:new URL('../scripts/egl-mesa.json',import.meta.url).pathname,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'}});
const errors=[];
try{
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const phone=await context.newPage();phone.on('pageerror',error=>errors.push(error.message));
 let state={question:'',counts:{},total:0,room:{stage:'intro',hero:'michel',answers:{}}},unavailable=false,calls=0,failSend=false,loseResponse=false;
 await phone.route('**/api/votes?**',async route=>{
  if(new URL(route.request().url()).searchParams.get('action')==='ping'){await route.fulfill({json:{...state,present:1}});return;}
  calls++;
  if(unavailable){await new Promise(r=>setTimeout(r,6500));try{await route.abort();}catch{}return;}
  if(route.request().method()==='POST'){
   if(failSend){await route.fulfill({status:503,json:{error:'connection'}});return;}
   const {choice}=route.request().postDataJSON();
   state={...state,voted:true,choice,total:1,counts:{[choice]:1}};
   if(loseResponse){loseResponse=false;await route.fulfill({status:503,json:{error:'connection'}});return;}
  }
  await route.fulfill({json:state});
 });
 const count=n=>phone.waitForFunction(n=>document.querySelector('.vote-studies-number')?.textContent===String(n),n);
 const text=key=>phone.getByText(copy.game[key],{exact:true});
 await phone.goto(origin+'/vote?session=phone-states');await count(886);
 await text('voteWaitingTitle').waitFor();await text('voteBeforeStart').waitFor();
 assert.equal(await phone.locator('.vote-path li').count(),4);
 state={...state,question:'diagnosis:1',room:{stage:'diagnosis',hero:'michel',answers:{}}};
 await phone.locator('[data-choice="type2"]').waitFor();await count(886);
 assert.equal(await phone.locator('.vote-result').count(),0,'opening the first question is not a result');
 await text('voteRoomZero').waitFor();
 failSend=true;await phone.locator('[data-choice="type2"]').click();await text('sendError').waitFor();
 assert.equal(await phone.locator('[data-choice="type2"]').isEnabled(),true);
 failSend=false;loseResponse=true;await phone.locator('[data-choice="type2"]').click();await text('voteReceived').waitFor();
 assert.equal(await phone.locator('.vote-error').textContent(),'','a lost POST response must recover without a contradictory send error');
 await phone.getByRole('heading',{name:copy.game.voteChoice.replace('{choix}',copy.game.type2)}).waitFor();
 await text('voteRoomOne').waitFor();
 state={...state,total:3,counts:{type2:3}};
 await phone.getByText(copy.game.voteRoomTotal.replace('{n}','3'),{exact:true}).waitFor();
 await count(886);
 await phone.reload();await text('voteReceived').waitFor();await count(886);
 await phone.getByRole('heading',{name:copy.game.voteChoice.replace('{choix}',copy.game.type2)}).waitFor();
 // The following step closes without a vote: the same result must still be shown.
 const start=Date.now();
 state={question:'age:1',counts:{},total:0,voted:false,room:{stage:'age',hero:'michel',answers:{diagnosis:'type2'}}};
 await phone.locator('.vote-result').waitFor();
 await phone.waitForTimeout(500);
 const middle=Number(await phone.locator('.vote-studies-number').textContent());
 assert.ok(middle<886&&middle>32);
 assert.equal(await phone.locator('[data-choice]').count(),0);
 await count(32);
 await phone.getByRole('heading',{name:copy.game.voteStepResult.replace('{n}','32')}).waitFor();
 await phone.locator('[data-choice="55"]').waitFor();
 assert.ok(Date.now()-start>=2450,'result stays visible for 2.5 seconds');
 await phone.reload();await phone.locator('[data-choice="55"]').waitFor();await count(32);
 assert.equal(await phone.locator('[data-step="diagnosis"]').getAttribute('class'),'complete');
 state={question:'city:1',counts:{},total:0,voted:false,room:{stage:'city',hero:'michel',answers:{diagnosis:'type2',age:'55'}}};
 await phone.locator('.vote-result').waitFor();await count(23);await phone.locator('[data-choice="lyon"]').waitFor();
 // Loss of connection keeps the question, progress and count; the live badge stops.
 unavailable=true;await text('voteConnectionError').waitFor({timeout:12000});
 assert.equal(await phone.locator('.vote-live.connected').count(),0);
 assert.equal(await phone.locator('[data-choice="lyon"]').count(),1);
 unavailable=false;await text('voteLive').waitFor({timeout:12000});
 // A reset interrupts the result timer, including under reduced motion.
 await phone.emulateMedia({reducedMotion:'reduce'});
 state={question:'done:1',counts:{},total:0,room:{stage:'done',hero:'michel',answers:{diagnosis:'type2',age:'55',city:'lyon'}}};
 await phone.locator('.vote-result').waitFor();await count(6);
 assert.equal(await phone.locator('.vote-live').evaluate(el=>getComputedStyle(el,'::before').animationName),'none');
 state={question:'intro:2',counts:{},total:0,room:{stage:'intro',hero:'michel',answers:{}}};
 await text('voteWaitingTitle').waitFor();await phone.waitForTimeout(2700);await count(886);
 assert.equal(await phone.locator('.vote-result').count(),0);
 // First connection timeout is recoverable too.
 unavailable=true;calls=0;await phone.reload();
 await text('connecting').waitFor();await text('voteConnectionError').waitFor({timeout:6500});
 unavailable=false;await text('voteLive').waitFor({timeout:12000});await count(886);
 assert.ok(calls>=2);
 // An unknown diagnosis means it needs checking, not that no studies exist.
 state={question:'done:unknown',counts:{},total:0,room:{stage:'done',hero:'michel',answers:{diagnosis:'unknown'}}};
 await phone.locator('.vote-result').waitFor();await count(32);
 await text('prepare_title').waitFor();await text('diagnosisCheck').waitFor();
 assert.equal(await phone.locator('.vote-study-list a').count(),0);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({engine:name,path:true,resultThenQuestion:true,unvotedResult:true,restoredChoice:true,liveTotals:true,sendRetry:true,lostResponseRecovery:true,timeout5s:true,connectionRecovery:true,resetDuringResult:true,reducedMotion:true,unknownDiagnosis:true,errors}));
}finally{await browser.close();}
