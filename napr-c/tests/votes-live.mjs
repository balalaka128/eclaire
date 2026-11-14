// TEST_ORIGIN=https://<preview> node tests/votes-live.mjs 7
// Production: same command with the live origin and 3 rounds.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';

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
const started=await fetch(`${origin}/api/votes?session=${session}&action=advance`,{method:'POST',headers:{'Content-Type':'application/json','X-Eclaire-Host':'salle',Referer:origin+'/salle',Origin:origin},body:JSON.stringify({question:first[0].question,choice:'michel'})});
assert.equal(started.status,200);
const diagnosis=await started.json();
const votes=await parallel(i=>request(session,'send',{question:diagnosis.question,choice:'type2',voterId:`phone-${i}`}));
assert.deepEqual(votes.map(s=>s.total).sort((a,b)=>a-b),Array.from({length:40},(_,i)=>i+1));
const final=await parallel(()=>request(session));
const states=new Set(final.map(JSON.stringify)).size;
assert.equal(states,1);assert.equal(final[0].total,40);assert.deepEqual(final[0].counts,{type2:40});
console.log(JSON.stringify({origin,parallelVotes:40,total:final[0].total,statesAfterVotes:states}));

// Reuse the complete three-phone WebKit route for each live round.
const {spawn}=await import('node:child_process');
for(let round=0;round<rounds;round++){
 const child=spawn(process.execPath,['tests/votes-browser.mjs','webkit'],{env:process.env,stdio:'inherit'});
 const code=await new Promise(resolve=>child.once('exit',resolve));
 assert.equal(code,0);
 console.log(JSON.stringify({round:round+1,phones:3,complete:true}));
}
