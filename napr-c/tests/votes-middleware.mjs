import assert from 'node:assert/strict';
const origins=process.argv.slice(2);
if(!origins.length)throw Error('Pass dev and preview origins');
for(const origin of origins){
 const session=`http-${Date.now()}`;
 const request=async(action,body,host=false)=>{
  const response=await fetch(`${origin}/api/votes?session=${session}&action=${action}`,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json',...(host?{'X-Eclaire-Host':'salle',Referer:`${origin}/salle?session=${session}`,Origin:origin}:{})}:undefined,body:body?JSON.stringify(body):undefined});
  return {status:response.status,data:await response.json()};
 };
 const intro=(await request('summary')).data;
 await request('advance',{question:intro.question,choice:'michel'},true);
 const q=(await request('summary')).data.question;
 assert.equal((await request('send',{question:q,choice:'type2',voterId:'phone-a'})).status,200);
 assert.equal((await request('send',{question:q,choice:'unknown',voterId:'phone-b'})).status,200);
 assert.equal((await request('summary')).data.total,2);
 assert.equal((await request('send',{question:q,choice:'unknown',voterId:'phone-a'})).status,409);
 assert.equal((await request('reset',{})).status,403);
 assert.equal((await request('question',{question:'age:http'},true)).status,200);
 assert.equal((await request('send',{question:q,choice:'type2',voterId:'phone-c'})).status,409);
 assert.equal((await request('send',{question:'age:http',choice:'55',voterId:'phone-a'})).status,200);
 assert.equal((await request('reset',{},true)).data.total,0);
 for(const path of ['/','/salle?session='+session,'/vote?session='+session])assert.equal((await fetch(origin+path)).status,200);
 console.log(JSON.stringify({origin,twoPhones:true,dedup:true,stale:true,hostOnly:true,routes:true}));
}
