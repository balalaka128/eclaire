import {test} from 'node:test';import assert from 'node:assert/strict';import {VoteStore} from '../server/vote-store.js';
test('distinct phones share totals and duplicate votes cannot inflate them',()=>{const v=new VoteStore();const q=v.summary('demo').question;v.vote('demo',q,'claire','a');v.vote('demo',q,'daughter','b');v.vote('demo',q,'claire','c');assert.deepEqual(v.summary('demo').counts,{claire:2,daughter:1});assert.throws(()=>v.vote('demo',q,'doctor','a'),/duplicate/);assert.equal(v.summary('demo').total,3);});
test('late votes, invalid choices and sessions are isolated',()=>{const v=new VoteStore();const q=v.summary('a').question;v.question('a','age:1');assert.throws(()=>v.vote('a',q,'claire','x'),/stale/);assert.throws(()=>v.vote('a','age:1','bad','x'),/invalid/);assert.equal(v.summary('b').total,0);v.vote('a','age:1','55','x');v.reset('a');assert.equal(v.summary('a').total,0);assert.notEqual(v.summary('a').question,q);});
test('room state restores every step and final while each transition commits only once',()=>{
 const v=new VoteStore();let state=v.summary('restore');
 assert.deepEqual(state.room,{stage:'hero',hero:null,answers:{}});
 for(const [choice,stage] of [['daughter','diagnosis'],['type2','age'],['55','city'],['lyon','done']]){
  const before=state.question;
  state=v.advance('restore',before,choice);
  assert.equal(state.room.stage,stage);
  assert.throws(()=>v.advance('restore',before,choice),/stale_question/);
  assert.deepEqual(v.summary('restore').room,state.room);
 }
 assert.deepEqual(state.room,{stage:'done',hero:'daughter',answers:{diagnosis:'type2',age:'55',city:'lyon'}});
 assert.throws(()=>v.advance('restore',state.question,'lyon'),/invalid_choice/);
 assert.deepEqual(v.reset('restore').room,{stage:'hero',hero:null,answers:{}});
});
test('an unknown diagnosis ends at the question sheet and does not invent later answers',()=>{
 const v=new VoteStore();let state=v.summary('unknown');
 state=v.advance('unknown',state.question,'doctor');
 state=v.advance('unknown',state.question,'unknown');
 assert.deepEqual(state.room,{stage:'done',hero:'doctor',answers:{diagnosis:'unknown'}});
});
test('voted status belongs to the current phone and question, not a browser memory flag',()=>{
 const v=new VoteStore();const state=v.summary('phone');
 assert.equal(v.summary('phone','a').voted,false);
 v.vote('phone',state.question,'claire','a');
 assert.equal(v.summary('phone','a').voted,true);
 assert.equal(v.summary('phone','b').voted,false);
 v.advance('phone',state.question,'claire');
 assert.equal(v.summary('phone','a').voted,false);
});
