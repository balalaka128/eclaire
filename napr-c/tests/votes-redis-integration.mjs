// Run with REDIS_SERVER_BIN / REDIS_CLI_BIN if Redis is not on PATH.
// Uses a private temporary Redis, with persistence and TCP disabled.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn,execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import * as stores from '../server/vote-store.js';

test('real Redis Lua: seven independent instances, atomic votes/transitions, reset and 12h TTL',async t=>{
 assert.equal(typeof stores.RedisVoteStore,'function');
 const directory=await mkdtemp(join(tmpdir(),'eclaire-redis-'));
 const socket=join(directory,'redis.sock');
 const server=spawn(process.env.REDIS_SERVER_BIN||'redis-server',['--port','0','--unixsocket',socket,'--save','','--appendonly','no'],{stdio:['ignore','pipe','pipe']});
 const closed=new Promise(resolve=>server.once('close',resolve));
 t.after(async()=>{server.kill();await closed;await rm(directory,{recursive:true,force:true});});
 await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('Redis startup timeout')),5000);
  const finish=fn=>value=>{clearTimeout(timer);fn(value);};
  server.once('error',finish(reject));
  server.once('exit',finish(()=>reject(Error('Redis exited before startup'))));
  server.stdout.on('data',chunk=>{if(String(chunk).includes('ready to accept connections'))finish(resolve)();});
 });
 const exec=promisify(execFile);
 const command=async args=>{
  const {stdout}=await exec(process.env.REDIS_CLI_BIN||'redis-cli',['-s',socket,'--json',...args.map(String)]);
  if(stdout.startsWith('error:'))throw Error(JSON.parse(stdout.slice(6)).replace(/^ERR /,''));
  const result=JSON.parse(stdout);
  if(result?.error)throw Error(result.error.replace(/^ERR /,''));
  return result;
 };
 const redisFetch=async(_url,options)=>{
  let payload;
  try{payload={result:await command(JSON.parse(options.body))};}
  catch(error){payload={error:error.message};}
  return {ok:!payload.error,status:payload.error?400:200,json:async()=>payload};
 };
 const clients=Array.from({length:7},()=>new stores.RedisVoteStore('http://redis.test','test',redisFetch));
 const race=fn=>Promise.all(Array.from({length:40},(_,i)=>fn(clients[i%7],i)));
 const initial=await race(client=>client.summary('race'));
 assert.equal(new Set(initial.map(JSON.stringify)).size,1,'concurrent first reads initialize exactly once');
 assert.equal(initial[0].room.stage,'intro');
 await assert.rejects(clients[0].vote('race',initial[0].question,'michel','early'),/invalid_choice/);
 assert.equal((await clients[0].summary('race','same-phone')).joined,false);
 const joined=await race(client=>client.join('race','same-phone'));
 assert.ok(joined.every(s=>s.connected===1&&s.chosen===0&&s.joined===true));
 await assert.rejects(clients[0].join('race','x'.repeat(121)),/invalid_vote/);
 const q=(await clients[0].advance('race',initial[0].question,'michel')).question;
 const votes=await race((client,i)=>client.vote('race',q,'type2',`phone-${i}`));
 assert.deepEqual(votes.map(s=>s.total).sort((a,b)=>a-b),Array.from({length:40},(_,i)=>i+1));
 const summaries=await race(client=>client.summary('race'));
 assert.equal(new Set(summaries.map(JSON.stringify)).size,1);
 assert.equal(summaries[0].total,40);assert.equal(summaries[0].chosen,40);assert.equal(summaries[0].connected,41);
 assert.deepEqual(summaries[0].counts,{type2:40});
 const duplicates=await Promise.allSettled(Array.from({length:40},(_,i)=>clients[i%7].vote('race',q,'unknown','same-phone')));
 assert.equal(duplicates.filter(r=>r.status==='fulfilled').length,1);
 for(const result of duplicates.filter(r=>r.status==='rejected'))assert.equal(result.reason.message,'duplicate_vote');
 assert.equal((await clients[1].summary('race','same-phone')).voted,true);
 assert.equal((await clients[1].summary('race','same-phone')).choice,'unknown');
 assert.equal((await clients[2].summary('race','phone-0')).choice,'type2');
 assert.equal((await clients[2].summary('race','absent')).voted,false);
 const advanced=await Promise.allSettled(Array.from({length:40},(_,i)=>clients[i%7].advance('race',q,'type2')));
 assert.equal(advanced.filter(r=>r.status==='fulfilled').length,1);
 for(const result of advanced.filter(r=>r.status==='rejected'))assert.equal(result.reason.message,'stale_question');
 await assert.rejects(clients[0].vote('race',q,'type2','late'),/stale_question/);
 let state=await clients[0].summary('race','same-phone');
 assert.deepEqual(state.room,{stage:'age',hero:'michel',answers:{diagnosis:'type2'}});
 assert.equal(state.answeredStage,'diagnosis');
 assert.equal(state.total,0);assert.equal(state.voted,false);assert.equal(state.connected,41);assert.equal(state.chosen,0);
 await assert.rejects(clients[0].advance('race',state.question,'bad'),/invalid_choice/);
 for(const choice of ['55','lyon'])state=await clients[0].advance('race',state.question,choice);
 assert.deepEqual(state.room,{stage:'done',hero:'michel',answers:{diagnosis:'type2',age:'55',city:'lyon'}});
 assert.equal(state.answeredStage,undefined);
 await clients[0].question('race',q);
 assert.equal((await clients[1].summary('race')).total,41,'revisiting a round preserves its votes');
 state=await clients[2].reset('race');assert.equal(state.connected,0);assert.equal(state.chosen,0);
 assert.equal((await clients[0].summary('race','same-phone')).joined,false);
 assert.equal((await clients[0].summary('race','phone-0')).joined,false);
 assert.equal((await clients[1].join('race','same-phone')).joined,true);
 assert.equal((await clients[2].join('race','phone-0')).joined,true);
 for(let poll=0;poll<3;poll++)for(const id of ['same-phone','phone-0']){
  const joinedState=await clients[3].summary('race',id);
  assert.equal(joinedState.joined,true);assert.equal(joinedState.connected,2);assert.equal(joinedState.chosen,0);
 }
 assert.deepEqual(state.room,{stage:'intro',hero:'michel',answers:{}});
 await clients[0].question('race',q);
 assert.equal((await clients[1].summary('race')).total,0,'reset invalidates old rounds even if their ID is reused');
 assert.equal((await clients[0].summary('other')).total,0);
 await assert.rejects(clients[0].question('race','bad:1'),/invalid_question/);
 // Seed the capacity boundary in this private Redis; exercise the real Lua atomically.
 await clients[0].join('limit','known');
 const connectedKey=(await command(['KEYS','*limit*:connected']))[0];
 await command(['SADD',connectedKey,...Array.from({length:499},(_,i)=>`phone-${i}`)]);
 assert.equal((await clients[1].join('limit','known')).connected,500);
 await assert.rejects(clients[2].join('limit','overflow'),/session_full/);
 const limitState=await clients[0].summary('limit');
 const limitQ=(await clients[0].advance('limit',limitState.question,'michel')).question;
 await assert.rejects(clients[1].vote('limit',limitQ,'type2','overflow'),/session_full/);
 assert.equal((await clients[2].vote('limit',limitQ,'type2','known')).chosen,1);
 for(const key of await command(['KEYS','*'])){
  const ttl=await command(['TTL',key]);assert.ok(ttl>43180&&ttl<=43200,`${key}: TTL ${ttl}`);
 }
 console.log('Redis: 7 instances; 40 concurrent votes counted; 40 summaries = 1 state; 1/40 duplicate votes accepted; 1/40 transitions committed.');
});
