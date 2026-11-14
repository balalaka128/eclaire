import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as stores from '../server/vote-store.js';

test('Redis is selected only with a complete credential pair; KV takes precedence',()=>{
 assert.equal(typeof stores.createVoteStore,'function');
 assert.ok(stores.createVoteStore({}) instanceof stores.VoteStore);
 assert.ok(stores.createVoteStore({KV_REST_API_URL:'https://kv.invalid'}) instanceof stores.VoteStore);
 assert.ok(stores.createVoteStore({KV_REST_API_URL:'https://kv.invalid',UPSTASH_REDIS_REST_TOKEN:'test'}) instanceof stores.VoteStore);
 for(const env of [
  {KV_REST_API_URL:'https://kv.invalid',KV_REST_API_TOKEN:'test'},
  {UPSTASH_REDIS_REST_URL:'https://upstash.invalid',UPSTASH_REDIS_REST_TOKEN:'test'},
 ])assert.ok(stores.createVoteStore(env) instanceof stores.RedisVoteStore);
});

test('REST uses one EVAL per operation, decodes empty maps and hides upstream failures',async()=>{
 assert.equal(typeof stores.RedisVoteStore,'function');
 const calls=[];
 const fetch=async(url,options)=>{
  calls.push({url,options,command:JSON.parse(options.body)});
  return {ok:true,json:async()=>({result:['intro:1',[],0,'intro','michel','{}',0,'','',0,0]})};
 };
 const store=stores.createVoteStore({KV_REST_API_URL:'https://kv.invalid/',KV_REST_API_TOKEN:'test',UPSTASH_REDIS_REST_URL:'https://other.invalid',UPSTASH_REDIS_REST_TOKEN:'other'},fetch);
 assert.deepEqual(await store.summary('test','phone'),{question:'intro:1',counts:{},total:0,connected:0,chosen:0,room:{stage:'intro',hero:'michel',answers:{}},joined:false,voted:false});
 assert.equal(calls.length,1);
 assert.equal(calls[0].url,'https://kv.invalid');
 assert.equal(calls[0].options.headers.Authorization,'Bearer test');
 assert.equal(calls[0].command[0],'EVAL');
 assert.ok(calls[0].options.signal instanceof AbortSignal);
 for(const response of [{ok:false,json:async()=>({error:'upstream-private-detail'})},{ok:true,json:async()=>({error:'upstream-private-detail'})}]){
  const broken=new stores.RedisVoteStore('https://kv.invalid','test',async()=>response);
  await assert.rejects(broken.summary('test'),/^Error: redis_unavailable$/);
 }
 for(const error of ['duplicate_vote','stale_question','invalid_choice']){
  for(const ok of [true,false]){
   const rejected=new stores.RedisVoteStore('https://kv.invalid','test',async()=>({ok,status:ok?200:400,json:async()=>({error:`ERR ${error}`})}));
   await assert.rejects(rejected.vote('test','intro:1','michel','phone'),{message:error});
  }
 }
});
