import {test} from 'node:test';
import assert from 'node:assert/strict';
import {VoteStore} from '../server/vote-store.js';
import handler from '../api/votes.js';

test('presence is per phone/session, expires at 15 seconds and never casts a vote',t=>{
 t.mock.timers.enable({apis:['Date'],now:100000});
 const store=new VoteStore();
 assert.equal(store.summary('presence').present,0);
 const first=store.ping('presence','a');
 store.ping('presence','b');
 store.ping('presence','a');
 assert.equal(store.summary('presence').present,2);
 assert.equal(store.summary('presence').total,0);
 assert.equal(store.summary('other').present,0);
 store.advance('presence',first.question,'michel');
 const question=store.summary('presence').question;
 store.vote('presence',question,'type2','a');
 t.mock.timers.tick(14999);
 assert.equal(store.summary('presence').present,2);
 store.ping('presence','a');
 t.mock.timers.tick(1);
 assert.equal(store.summary('presence').present,1);
 assert.equal(store.summary('presence','a').choice,'type2');
 assert.equal(store.summary('presence').total,1);
 assert.equal(store.reset('presence').present,0);
 assert.equal(store.ping('presence','b').present,1);
 t.mock.timers.tick(15000);
 assert.equal(store.summary('presence').present,0);
});

test('HTTP accepts ping, validates IDs, and permits only matching host headers and paths',async()=>{
 const request=async(action,body={},path='/vote',header)=>{
  let status,data;
  await handler({url:`/api/votes?session=presence-api&action=${action}`,method:'POST',headers:{host:'localhost:5300',origin:'http://localhost:5300',referer:`http://localhost:5300${path}`,...(header?{'x-eclaire-host':header}:{})},body},
   {writeHead(value){status=value;},end(value){data=JSON.parse(value);}});
  return {status,data};
 };
 for(const voterId of [undefined,'',23,'a'.repeat(121)])assert.equal((await request('ping',{voterId})).status,400);
 const ping=await request('ping',{voterId:'a'});
 assert.equal(ping.status,200);assert.equal(ping.data.present,1);assert.equal(ping.data.total,0);
 for(const action of ['advance','question','reset']){
  for(const [path,header] of [['/vote','animateur'],['/animateur','salle'],['/salle','animateur'],['/animateur-extra','animateur'],['/animateur',undefined]]){
   assert.equal((await request(action,{},path,header)).status,403);
  }
 }
 const advance=await request('advance',{question:ping.data.question,choice:'michel'},'/animateur?session=presence-api','animateur');
 assert.equal(advance.status,200);assert.equal(advance.data.room.stage,'diagnosis');
 assert.equal((await request('question',{question:'age:host'},'/animateur/','animateur')).status,200);
 const reset=await request('reset',{},'/animateur','animateur');
 assert.equal(reset.status,200);assert.equal(reset.data.present,0);
 assert.equal((await request('advance',{question:reset.data.question,choice:'michel'},'/salle','salle')).status,200);
});
