export interface RoomState {stage:'intro'|'diagnosis'|'age'|'city'|'done';hero:'michel';answers:{diagnosis?:'type2'|'unknown';age?:'55'|'18'|'75'|'unknown';city?:'lyon'|'unknown'}}
// Optional during the two-lane rollout; both stores always supply present.
export interface VoteSummary {present?:number;answeredStage?:keyof RoomState['answers'];question:string;counts:Record<string,number>;total:number;room:RoomState;voted?:boolean;choice?:string}
async function request(session:string,action='summary',body?:unknown,voterId?:string):Promise<VoteSummary>{
 const host=action==='question'||action==='reset'||action==='advance';
 const role=location.pathname.match(/^\/(salle|animateur)\/?$/)?.[1];
 if(host&&!role)throw Error('hall_only');
 const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),5000);
 try{const res=await fetch(`/api/votes?session=${encodeURIComponent(session)}&action=${action}${voterId?'&voterId='+encodeURIComponent(voterId):''}`,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json',...(host?{'X-Eclaire-Host':role!}:{})}:undefined,body:body?JSON.stringify(body):undefined,signal:controller.signal,referrerPolicy:'same-origin'});const data=await res.json();if(!res.ok)throw Error(data.error||'connection');return data;}finally{clearTimeout(timer);}
}
export const ping=(session:string,voterId:string)=>request(session,'ping',{voterId});
export const sendVote=(session:string,question:string,choice:string,voterId:string)=>request(session,'send',{question,choice,voterId});
export const getSummary=(session:string,voterId?:string)=>request(session,'summary',undefined,voterId);
export const advanceQuestion=(session:string,question:string,choice:string)=>request(session,'advance',{question,choice});
export const setQuestion=(session:string,q:string)=>request(session,'question',{question:q});
export const reset=(session:string)=>request(session,'reset',{});
export function sessionName(){const s=new URLSearchParams(location.search).get('session')||'eclaire';return /^[a-zA-Z0-9_-]{1,64}$/.test(s)?s:'eclaire';}
