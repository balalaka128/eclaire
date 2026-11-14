import {store} from '../server/vote-store.js';
export default async function handler(req,res){
 const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
 try{
  const url=new URL(req.url||'/api/votes','http://localhost');
  const session=url.searchParams.get('session')||'eclaire',action=url.searchParams.get('action')||'summary';
  if(!/^[a-zA-Z0-9_-]{1,64}$/.test(session))return send(400,{error:'invalid_session'});
  if(req.method==='GET'&&action==='summary'){
   const voter=url.searchParams.get('voterId')||undefined;
   if(voter&&voter.length>120)return send(400,{error:'invalid_vote'});
   return send(200,await store.summary(session,voter));
  }
  if(req.method!=='POST')return send(405,{error:'method'});
  const host=req.headers.host;
  if(req.headers.origin&&new URL(req.headers.origin).host!==host)return send(403,{error:'origin'});
  if(action==='join'&&req.headers.referer){
   let ref;try{ref=new URL(req.headers.referer);}catch{}
   if(ref?.host!==host||!/^\/vote\/?$/.test(ref.pathname))return send(403,{error:'vote_only'});
  }
  if(action==='reset'||action==='question'||action==='advance'){
   let ref;try{ref=new URL(req.headers.referer);}catch{}
   const role=req.headers['x-eclaire-host'];
   if(!['salle','animateur'].includes(role)||ref?.host!==host||!new RegExp(`^/${role}/?$`).test(ref.pathname))return send(403,{error:'hall_only'});
  }
  if(Number(req.headers['content-length']||0)>2048)return send(413,{error:'size'});
  let data=req.body;
  if(data===undefined){let body='';for await(const chunk of req){body+=chunk;if(body.length>2048)return send(413,{error:'size'});}data=JSON.parse(body||'{}');}
  else if(typeof data==='string'||Buffer.isBuffer(data))data=JSON.parse(String(data));
  if(!data||typeof data!=='object')return send(400,{error:'invalid_body'});
  if(action==='join'){
   if(typeof data.voterId!=='string'||!data.voterId.length||data.voterId.length>120)return send(400,{error:'invalid_vote'});
   return send(200,await store.join(session,data.voterId));
  }
  if(action==='send'){
   if(![data.question,data.choice,data.voterId].every(v=>typeof v==='string'&&v.length>0&&v.length<=120))return send(400,{error:'invalid_vote'});
   return send(200,await store.vote(session,data.question,data.choice,data.voterId));
  }
  if(action==='advance')return send(200,await store.advance(session,data.question,data.choice));
  if(action==='question')return send(200,await store.question(session,data.question));
  if(action==='reset')return send(200,await store.reset(session));
  return send(400,{error:'invalid_action'});
 }catch(e){const message=e.message;send(/duplicate|stale/.test(message)?409:400,{error:message==='invalid_question'?message:/duplicate|stale|invalid_choice|session_full/.test(message)?message:'invalid_request'});}
}
