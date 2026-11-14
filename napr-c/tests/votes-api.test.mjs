import {test} from 'node:test';import assert from 'node:assert/strict';import {createServer} from 'node:http';import handler from '../api/votes.js';
import {store} from '../server/vote-store.js';
test('HTTP awaits asynchronous storage and preserves conflict/error responses',async()=>{
 const original=store.summary;
 let status,data;
 const response={writeHead(value){status=value;},end(body){data=JSON.parse(body);}};
 const request={url:'/api/votes?session=async',method:'GET',headers:{}};
 try{
  const expected={question:'intro:async',counts:{},total:0,room:{stage:'intro',hero:'michel',answers:{}}};
  store.summary=async()=>expected;
  await handler(request,response);assert.equal(status,200);assert.deepEqual(data,expected);
  store.summary=async()=>{throw Error('stale_question');};
  await handler(request,response);assert.equal(status,409);assert.deepEqual(data,{error:'stale_question'});
  store.summary=async()=>{throw Error('redis_unavailable');};
  await handler(request,response);assert.equal(status,400);assert.deepEqual(data,{error:'invalid_request'});
 }finally{store.summary=original;}
});
test('plain Node function: shared session, stale vote, dedup, hall-only reset and parsed Vercel body',async()=>{
 const server=createServer(handler);await new Promise(r=>server.listen(4341,'127.0.0.1',r));const origin=`http://127.0.0.1:${server.address().port}`;
 const request=async(action,body,host=false)=>{const r=await fetch(`${origin}/api/votes?session=test&action=${action}`,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json',...(host?{'X-Eclaire-Host':'salle',Referer:origin+'/salle?session=test',Origin:origin}:{Referer:origin+'/vote',Origin:origin})}:undefined,body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json()};};
 try{
  const initial=(await request('summary')).data;
  const q=(await request('advance',{question:initial.question,choice:'michel'},true)).data.question;
  assert.equal((await request('reset',{})).status,403);
  assert.equal((await request('question',{question:'age:1'})).status,403);
  assert.equal((await request('send',{question:q,choice:'type2',voterId:'a'})).status,200);
  assert.equal((await request('send',{question:q,choice:'unknown',voterId:'a'})).status,409);
  assert.equal((await request('summary')).data.total,1);
  await request('question',{question:'age:1'},true);
  assert.equal((await request('send',{question:q,choice:'type2',voterId:'b'})).status,409);
  assert.equal((await request('send',{question:'age:1',choice:'55',voterId:'a'})).status,200);
  const reset=await request('reset',{},true);assert.equal(reset.status,200);assert.equal(reset.data.total,0);
  let result;await handler({url:'/api/votes?session=vercel&action=send',method:'POST',headers:{host:'test',referer:'http://test/vote'},body:{question:'old',choice:'type2',voterId:'x'}},{writeHead(status){result=status;},end(){}});assert.equal(result,409);
 }finally{await new Promise(r=>server.close(r));}
});
test('HTTP restores the room and current-phone vote, with atomic concurrent host transitions',async()=>{
 const server=createServer(handler);await new Promise(resolve=>server.listen(4342,'127.0.0.1',resolve));
 const origin=`http://127.0.0.1:${server.address().port}`,session=`restore-${Date.now()}`;
 const request=async(action='summary',body,voterId)=>{
  const response=await fetch(`${origin}/api/votes?session=${session}&action=${action}${voterId?'&voterId='+voterId:''}`,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json','X-Eclaire-Host':'salle',Referer:origin+(action==='send'?'/vote':'/salle'),Origin:origin}:undefined,body:body?JSON.stringify(body):undefined});
  return {status:response.status,data:await response.json()};
 };
 try{
  const intro=(await request()).data;
  const first=(await request('advance',{question:intro.question,choice:'michel'})).data;
  assert.equal((await request('summary',undefined,'phone-a')).data.voted,false);
  await request('send',{question:first.question,choice:'unknown',voterId:'phone-a'});
  assert.equal((await request('summary',undefined,'phone-a')).data.voted,true);
  assert.equal((await request('summary',undefined,'phone-b')).data.voted,false);
  const raced=await Promise.all([request('advance',{question:first.question,choice:'type2'}),request('advance',{question:first.question,choice:'unknown'})]);
  assert.deepEqual(raced.map(result=>result.status).sort(),[200,409]);
  let state=(await request()).data;
  assert.equal(state.room.stage,'age');assert.equal(state.room.hero,'michel');
  for(const choice of ['55','lyon'])state=(await request('advance',{question:state.question,choice})).data;
  assert.deepEqual((await request()).data.room,{stage:'done',hero:'michel',answers:{diagnosis:'type2',age:'55',city:'lyon'}});
  assert.equal((await request('summary',undefined,'phone-a')).data.voted,false);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
test('animateur can advance and reset; vote and foreign origins cannot control the room',async()=>{
 const server=createServer(handler);await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin=`http://127.0.0.1:${server.address().port}`;
 const request=async(path,action,body,refOrigin=origin)=>{
  const r=await fetch(`${origin}/api/votes?session=animateur-test&action=${action}`,{method:'POST',headers:{'Content-Type':'application/json','X-Eclaire-Host':'animateur',Referer:refOrigin+path,Origin:origin},body:JSON.stringify(body)});
  return {status:r.status,data:await r.json()};
 };
 try{
  const initial=await request('/animateur?session=animateur-test','reset',{});assert.equal(initial.status,200);
  const next=await request('/animateur','advance',{question:initial.data.question,choice:'michel'});assert.equal(next.status,200);assert.equal(next.data.room.stage,'diagnosis');
  assert.equal((await request('/vote','reset',{})).status,403);
  assert.equal((await request('/animateur','reset',{},'https://example.org')).status,403);
 }finally{await new Promise(r=>server.close(r));}
});

test('send needs no referrer; join checks only a supplied referrer; both reject foreign Origin',async()=>{
 const server=createServer(handler);await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin=`http://127.0.0.1:${server.address().port}`;
 const request=async(action,body,ref=origin+'/vote',requestOrigin=origin)=>{
  const r=await fetch(`${origin}/api/votes?session=join-api&action=${action}`,{method:'POST',headers:{'Content-Type':'application/json',...(ref?{Referer:ref}:{}),Origin:requestOrigin},body:JSON.stringify(body)});
  return {status:r.status,data:await r.json()};
 };
 try{
  for(const action of ['join','send']){
   if(action==='join')for(const ref of ['https://example.org/vote',origin+'/salle',origin+'/animateur',origin+'/vote/other','invalid'])assert.equal((await request(action,{voterId:'one'},ref)).status,403);
   assert.equal((await request(action,{voterId:'one'},origin+'/vote','https://example.org')).status,403);
  }
  for(const voterId of ['', 'x'.repeat(121)])assert.equal((await request('join',{voterId})).status,400);
  for(const ref of [origin+'/vote',origin+'/vote/?session=join-api','']){
   const result=await request('join',{voterId:'one'},ref);assert.equal(result.status,200);assert.equal(result.data.connected,1);assert.equal(result.data.chosen,0);
  }
  const intro=store.reset('join-api');const q=store.advance('join-api',intro.question,'michel').question;
  for(const [voterId,ref] of [['no-ref',''],['foreign-ref','https://example.org/anything']]){
   const result=await request('send',{question:q,choice:'type2',voterId},ref);assert.equal(result.status,200);
  }
 }finally{await new Promise(r=>server.close(r));}
});

test('HTTP reset signals lost membership to both open phones until they rejoin',async()=>{
 const session='api-rejoin';
 const request=async(action,body,voterId)=>{
  let status,data;
  await handler({url:`/api/votes?session=${session}&action=${action}${voterId?'&voterId='+voterId:''}`,method:body?'POST':'GET',
   headers:{host:'localhost',origin:'http://localhost',referer:`http://localhost/${action==='reset'?'animateur':'vote'}`,'x-eclaire-host':'animateur'},body},
   {writeHead(value){status=value;},end(value){data=JSON.parse(value);}});
  assert.equal(status,200);return data;
 };
 for(const id of ['one','two'])await request('join',{voterId:id});
 for(let cycle=0;cycle<2;cycle++){
  const cleared=await request('reset',{});assert.equal(cleared.connected,0);assert.equal(cleared.chosen,0);
  for(const id of ['one','two'])assert.equal((await request('summary',undefined,id)).joined,false);
  for(const id of ['one','two'])assert.equal((await request('join',{voterId:id})).joined,true);
  for(let poll=0;poll<3;poll++)for(const id of ['one','two']){
   const state=await request('summary',undefined,id);
   assert.equal(state.joined,true);assert.equal(state.connected,2);assert.equal(state.chosen,0);
  }
 }
});
