// TEST_ORIGIN=https://<preview> node tests/votes-live.mjs 7
// Production: same command with the live origin and 3 rounds.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {chromium} from 'playwright';
import copy from '../src/copy.json' with {type:'json'};

const origin=process.env.TEST_ORIGIN;
if(!origin)throw Error('TEST_ORIGIN is required');
const rounds=Number(process.argv[2]||7);
if(!Number.isInteger(rounds)||rounds<1||rounds>20)throw Error('Invalid rounds');
const sessionPrefix=`redis-check-${randomUUID()}`;
const request=async(session,action='summary',body)=>{
 const response=await fetch(`${origin}/api/votes?session=${session}&action=${action}`,{
  method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:undefined,
  body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(15000),
 });
 const state=await response.json();assert.equal(response.status,200,JSON.stringify(state));return state;
};
const session=`${sessionPrefix}-load`;
const parallel=fn=>Promise.all(Array.from({length:40},(_,i)=>fn(i)));
const first=await parallel(()=>request(session));
assert.equal(new Set(first.map(JSON.stringify)).size,1,'first reads must agree');
const votes=await parallel(i=>request(session,'send',{question:first[0].question,choice:'claire',voterId:`phone-${i}`}));
assert.deepEqual(votes.map(s=>s.total).sort((a,b)=>a-b),Array.from({length:40},(_,i)=>i+1));
const final=await parallel(()=>request(session));
const states=new Set(final.map(JSON.stringify)).size;
assert.equal(states,1);assert.equal(final[0].total,40);assert.deepEqual(final[0].counts,{claire:40});
console.log(JSON.stringify({origin,parallelVotes:40,total:final[0].total,statesAfterVotes:states}));

const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||'/home/claude/.cache/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux-arm64/chrome-headless-shell'});
let passed=0;
try{
 for(let round=0;round<rounds;round++){
  const contexts=[],errors=[],session=`${sessionPrefix}-${round}`;
  try{
   const hallContext=await browser.newContext({viewport:{width:1440,height:900}});contexts.push(hallContext);
   const hall=await hallContext.newPage();hall.on('pageerror',e=>errors.push(e.message));
   await hall.goto(`${origin}/salle?session=${session}`);
   await hall.waitForFunction(()=>window.__lantern?.active.size===886);
   const phones=await Promise.all(Array.from({length:3},async()=>{
    const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});contexts.push(context);
    const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
    await page.goto(`${origin}/vote?session=${session}`);
    await page.locator('[data-choice="claire"]').waitFor();return page;
   }));
   await Promise.all(phones.map(async page=>{
    await page.locator('[data-choice="claire"]').click();
    await page.getByRole('heading',{name:copy.game.voteThanks}).waitFor();
   }));
   await hall.waitForFunction(()=>document.querySelector('[data-hero="claire"] .hero-votes b')?.textContent==='3');
   assert.equal((await request(session)).total,3);
   await hall.locator('.host-next').click();
   await hall.locator('[data-answer="type2"]').waitFor();
   await Promise.all(phones.map(page=>page.locator('[data-choice="type2"]').waitFor()));
   const next=await request(session);
   assert.equal(next.room.stage,'diagnosis');assert.equal(next.room.hero,'claire');assert.equal(next.total,0);
   assert.deepEqual(errors,[]);passed++;
   console.log(JSON.stringify({round:round+1,phones:3,received:3,advanced:true}));
  }finally{await Promise.all(contexts.map(context=>context.close()));}
 }
}finally{await browser.close();console.log(JSON.stringify({origin,passed,rounds}));}
