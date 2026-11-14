import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as rules from '../src/world-rules.mjs';
import {VoteStore} from '../server/vote-store.js';

test('hall and phone share Michel filters and the 886 → 886 → 32 → 23 → 6 committed path',async()=>{
 assert.equal(typeof rules.roomFilters,'function');
 const {studies}=JSON.parse(await readFile(new URL('../public/world.json',import.meta.url),'utf8'));
 const store=new VoteStore();let summary=store.summary('path');
 const counts=[rules.selectStudies(studies,rules.roomFilters(summary.room)).length];
 for(const choice of ['michel','type2','55','lyon']){
  summary=store.advance('path',summary.question,choice);
  const count=rules.selectStudies(studies,rules.roomFilters(summary.room)).length;
  counts.push(count);
  const nextChoice={diagnosis:'type2',age:'55',city:'lyon'}[summary.room.stage];
  if(nextChoice){
   store.vote('path',summary.question,nextChoice,'phone');
   assert.equal(rules.selectStudies(studies,rules.roomFilters(store.summary('path').room)).length,count,'votes must not reveal the next count');
  }
 }
 assert.deepEqual(counts,[886,886,32,23,6]);
 assert.deepEqual(rules.roomFilters({stage:'city',answers:{diagnosis:'type2',age:'unknown'}}),{france:true,type2:true});
});

test('a phone can recover its exact choice without saving answers in browser storage',()=>{
 const store=new VoteStore(),q=store.advance('choice',store.summary('choice').question,'michel').question;
 store.vote('choice',q,'unknown','phone-a');
 store.vote('choice',q,'type2','phone-b');
 assert.equal(store.summary('choice','phone-a').choice,'unknown');
 assert.equal(store.summary('choice','phone-b').choice,'type2');
 assert.equal(store.summary('choice','phone-c').choice,undefined);
 store.advance('choice',q,'type2');
 assert.equal(store.summary('choice','phone-a').choice,undefined);
});
