import {test} from 'node:test';import assert from 'node:assert/strict';import {VoteStore} from '../server/vote-store.js';
test('distinct phones share totals and duplicate votes cannot inflate them',()=>{const v=new VoteStore();const q=v.advance('demo',v.summary('demo').question,'michel').question;v.vote('demo',q,'type2','a');v.vote('demo',q,'unknown','b');v.vote('demo',q,'type2','c');assert.deepEqual(v.summary('demo').counts,{type2:2,unknown:1});assert.throws(()=>v.vote('demo',q,'unknown','a'),/duplicate/);assert.equal(v.summary('demo').total,3);});
test('late votes, invalid choices and sessions are isolated',()=>{const v=new VoteStore();const q=v.summary('a').question;v.question('a','age:1');assert.throws(()=>v.vote('a',q,'michel','x'),/stale/);assert.throws(()=>v.vote('a','age:1','bad','x'),/invalid/);assert.equal(v.summary('b').total,0);v.vote('a','age:1','55','x');v.reset('a');assert.equal(v.summary('a').total,0);assert.notEqual(v.summary('a').question,q);});
test('room state restores every step and final while each transition commits only once',()=>{
 const v=new VoteStore();let state=v.summary('restore');
 assert.deepEqual(state.room,{stage:'intro',hero:'michel',answers:{}});
 for(const [choice,stage] of [['michel','diagnosis'],['type2','age'],['55','city'],['lyon','done']]){
  const before=state.question;
  state=v.advance('restore',before,choice);
  assert.equal(state.room.stage,stage);
  assert.throws(()=>v.advance('restore',before,choice),/stale_question/);
  assert.deepEqual(v.summary('restore').room,state.room);
 }
 assert.deepEqual(state.room,{stage:'done',hero:'michel',answers:{diagnosis:'type2',age:'55',city:'lyon'}});
 assert.throws(()=>v.advance('restore',state.question,'lyon'),/invalid_choice/);
 assert.deepEqual(v.reset('restore').room,{stage:'intro',hero:'michel',answers:{}});
});
test('an unknown diagnosis ends at the question sheet and does not invent later answers',()=>{
 const v=new VoteStore();let state=v.summary('unknown');
 state=v.advance('unknown',state.question,'michel');
 state=v.advance('unknown',state.question,'unknown');
 assert.deepEqual(state.room,{stage:'done',hero:'michel',answers:{diagnosis:'unknown'}});
});
test('voted status belongs to the current phone and question, not a browser memory flag',()=>{
 const v=new VoteStore();const state=v.advance('phone',v.summary('phone').question,'michel');
 assert.equal(v.summary('phone','a').voted,false);
 v.vote('phone',state.question,'type2','a');
 assert.equal(v.summary('phone','a').voted,true);
 assert.equal(v.summary('phone','b').voted,false);
 v.advance('phone',state.question,'type2');
 assert.equal(v.summary('phone','a').voted,false);
});
test('intro explains Michel without accepting votes or a hero selection',()=>{
 const v=new VoteStore(),s=v.summary('intro');
 assert.deepEqual(s.room,{stage:'intro',hero:'michel',answers:{}});
 assert.throws(()=>v.vote('intro',s.question,'michel','phone'),/invalid_choice/);
 assert.throws(()=>v.advance('intro',s.question,'daughter'),/invalid_choice/);
 assert.equal(v.advance('intro',s.question,'michel').room.stage,'diagnosis');
});

test('room result identifies a voted round for every phone, but not an empty round',()=>{
 const store=new VoteStore();
 let s=store.reset('result');
 s=store.advance('result',s.question,'michel');
 store.vote('result',s.question,'type2','one');
 store.vote('result',s.question,'type2','two');
 store.vote('result',s.question,'unknown','three');
 s=store.advance('result',s.question,'type2');
 for(const id of ['one','two','three','absent']){
  const result=store.summary('result',id);
  assert.equal(result.answeredStage,'diagnosis');
  assert.equal(result.room.answers[result.answeredStage],'type2');
 }
 s=store.advance('result',s.question,'55');
 assert.equal(s.answeredStage,undefined);
 assert.equal(store.reset('result').answeredStage,undefined);
});

test('connected phones are deduplicated, survive advance, and clear on reset',()=>{
 const v=new VoteStore();
 assert.equal(v.join('joined','one').connected,1);
 assert.equal(v.join('joined','one').connected,1);
 assert.equal(v.join('joined','two').chosen,0);
 const q=v.advance('joined',v.summary('joined').question,'michel').question;
 assert.equal(v.vote('joined',q,'type2','one').chosen,1);
 const raced=v.vote('joined',q,'type2','without-join');
 assert.equal(raced.connected,3);assert.equal(raced.chosen,2);
 const advanced=v.advance('joined',q,'type2');
 assert.equal(advanced.connected,3);assert.equal(advanced.chosen,0);
 const reset=v.reset('joined');assert.equal(reset.connected,0);assert.equal(reset.chosen,0);
 assert.equal(v.summary('other').connected,0);
});
test('connection IDs and capacity are bounded without rejecting existing phones',()=>{
 const v=new VoteStore();
 for(const id of ['', 'x'.repeat(121), undefined])assert.throws(()=>v.join('limit',id),/invalid_vote/);
 for(let i=0;i<500;i++)v.join('limit',`phone-${i}`);
 assert.equal(v.join('limit','phone-0').connected,500);
 assert.throws(()=>v.join('limit','overflow'),/session_full/);
 const q=v.advance('limit',v.summary('limit').question,'michel').question;
 assert.throws(()=>v.vote('limit',q,'type2','overflow'),/session_full/);
 assert.equal(v.vote('limit',q,'type2','phone-0').chosen,1);
});

test('phone summary reports membership before join, after vote and after reset',()=>{
 const v=new VoteStore();assert.equal(v.summary('membership','one').joined,false);
 assert.equal(v.join('membership','one').joined,true);
 assert.equal(v.summary('membership','two').joined,false);
 const q=v.advance('membership',v.summary('membership').question,'michel').question;
 assert.equal(v.vote('membership',q,'type2','two').joined,true);
 v.reset('membership');assert.equal(v.summary('membership','one').joined,false);
 assert.equal(v.join('membership','one').joined,true);
});

test('reset invalidates both memberships; one rejoin per phone restores connected without votes',()=>{
 const v=new VoteStore(),session='rejoin';
 for(const id of ['one','two'])v.join(session,id);
 const q=v.advance(session,v.summary(session).question,'michel').question;
 v.vote(session,q,'type2','one');
 for(let cycle=0;cycle<2;cycle++){
  const reset=v.reset(session);assert.equal(reset.connected,0);assert.equal(reset.chosen,0);
  for(const id of ['one','two'])assert.equal(v.summary(session,id).joined,false);
  for(const id of ['one','two'])assert.equal(v.join(session,id).joined,true);
  for(let poll=0;poll<3;poll++)for(const id of ['one','two']){
   const state=v.summary(session,id);assert.equal(state.joined,true);
   assert.equal(state.connected,2);assert.equal(state.chosen,0);
  }
 }
});
