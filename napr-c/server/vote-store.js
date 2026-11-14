const allowed={hero:['claire','daughter','doctor'],diagnosis:['type2','unknown'],age:['55','18','75','unknown'],city:['lyon','unknown'],done:[]};
const questionId=stage=>`${stage}:${Date.now()}:${Math.random().toString(36).slice(2,9)}`;
export class VoteStore {
 sessions=new Map();
 get(session){if(!this.sessions.has(session))this.reset(session);return this.sessions.get(session);}
 reset(session){
  const question=questionId('hero');
  this.sessions.set(session,{question,room:{stage:'hero',hero:null,answers:{}},rounds:new Map([[question,{voters:new Map(),counts:{}}]])});
  return this.summary(session);
 }
 question(session,q){
  const stage=typeof q==='string'?q.split(':')[0]:'';
  if(typeof q!=='string'||!q.length||q.length>120||!Object.hasOwn(allowed,stage))throw Error('invalid_question');
  const s=this.get(session);s.question=q;s.room.stage=stage;
  if(!s.rounds.has(q))s.rounds.set(q,{voters:new Map(),counts:{}});
  return this.summary(session);
 }
 advance(session,expectedQuestion,choice){
  const s=this.get(session);
  if(expectedQuestion!==s.question)throw Error('stale_question');
  const stage=s.room.stage;
  if(!allowed[stage]?.includes(choice))throw Error('invalid_choice');
  if(stage==='hero')s.room.hero=choice;
  else s.room.answers[stage]=choice;
  const next=stage==='hero'?'diagnosis':stage==='diagnosis'?(choice==='unknown'?'done':'age'):stage==='age'?'city':'done';
  return this.question(session,questionId(next));
 }
 vote(session,q,choice,voter){
  const s=this.get(session);
  if(q!==s.question)throw Error('stale_question');
  if(!allowed[q.split(':')[0]]?.includes(choice))throw Error('invalid_choice');
  const round=s.rounds.get(q);
  if(round.voters.has(voter))throw Error('duplicate_vote');
  round.voters.set(voter,choice);round.counts[choice]=(round.counts[choice]||0)+1;
  return this.summary(session,voter);
 }
 summary(session,voter){
  const s=this.get(session),round=s.rounds.get(s.question);
  return {question:s.question,counts:{...round.counts},total:round.voters.size,room:{...s.room,answers:{...s.room.answers}},...(voter?{voted:round.voters.has(voter)}:{})};
 }
}
// Shared by Vite dev/preview and the dependency-free Node function. Process-local.
const symbol=Symbol.for('eclaire.lantern.votes.v2');
export const store=globalThis[symbol]??(globalThis[symbol]=new VoteStore());
