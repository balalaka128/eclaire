const allowed={intro:[],diagnosis:['type2','unknown'],age:['55','18','75','unknown'],city:['lyon','unknown'],done:[]};
const questionId=stage=>`${stage}:${Date.now()}:${Math.random().toString(36).slice(2,9)}`;
const validVoter=voter=>{if(typeof voter!=='string'||!voter.length||voter.length>120)throw Error('invalid_vote');};
export class VoteStore {
 sessions=new Map();
 get(session){if(!this.sessions.has(session))this.reset(session);return this.sessions.get(session);}
 reset(session){
  const question=questionId('intro');
  this.sessions.set(session,{question,connected:new Set(),room:{stage:'intro',hero:'michel',answers:{}},rounds:new Map([[question,{voters:new Map(),counts:{}}]])});
  return this.summary(session);
 }
 question(session,q){
  const stage=typeof q==='string'?q.split(':')[0]:'';
  if(typeof q!=='string'||!q.length||q.length>120||!Object.hasOwn(allowed,stage))throw Error('invalid_question');
  const s=this.get(session);s.question=q;s.room.stage=stage;delete s.answeredStage;
  if(!s.rounds.has(q))s.rounds.set(q,{voters:new Map(),counts:{}});
  return this.summary(session);
 }
 advance(session,expectedQuestion,choice){
  const s=this.get(session);
  if(expectedQuestion!==s.question)throw Error('stale_question');
  const stage=s.room.stage;
  if(!(stage==='intro'?choice==='michel':allowed[stage]?.includes(choice)))throw Error('invalid_choice');
  if(stage!=='intro')s.room.answers[stage]=choice;
  const next=stage==='intro'?'diagnosis':stage==='diagnosis'?(choice==='unknown'?'done':'age'):stage==='age'?'city':'done';
  const voted=s.rounds.get(s.question).voters.size>0;
  this.question(session,questionId(next));
  if(voted&&stage!=='intro')s.answeredStage=stage;
  return this.summary(session);
 }
 join(session,voter){
  validVoter(voter);const s=this.get(session);
  if(!s.connected.has(voter)&&s.connected.size>=500)throw Error('session_full');
  s.connected.add(voter);return this.summary(session,voter);
 }
 vote(session,q,choice,voter){
  const s=this.get(session);
  if(q!==s.question)throw Error('stale_question');
  if(!allowed[q.split(':')[0]]?.includes(choice))throw Error('invalid_choice');
  const round=s.rounds.get(q);
  if(round.voters.has(voter))throw Error('duplicate_vote');
  this.join(session,voter);
  round.voters.set(voter,choice);round.counts[choice]=(round.counts[choice]||0)+1;
  return this.summary(session,voter);
 }
 summary(session,voter){
  const s=this.get(session),round=s.rounds.get(s.question);
  return {...(s.answeredStage?{answeredStage:s.answeredStage}:{}),question:s.question,counts:{...round.counts},total:round.voters.size,chosen:round.voters.size,connected:s.connected.size,room:{...s.room,answers:{...s.room.answers}},...(voter?{joined:s.connected.has(voter),voted:round.voters.has(voter),...(round.voters.has(voter)?{choice:round.voters.get(voter)}:{})}:{})};
 }
}
// Every operation (including first read and its returned snapshot) runs in one
// Redis script. No read/modify/write state is held by a function instance.
const redisScript=`
local key = KEYS[1]
local action, requested, choice, voter, seed = ARGV[1], ARGV[2], ARGV[3], ARGV[4], ARGV[5]
local ttl = tonumber(ARGV[6])
local allowed = cjson.decode(ARGV[7])
if action == 'reset' or redis.call('EXISTS', key) == 0 then
 redis.call('HSET', key, 'question', 'intro:' .. seed, 'stage', 'intro',
  'hero', 'michel', 'answers', '{}', 'generation', seed)
 redis.call('HDEL', key, 'answeredStage')
 redis.call('EXPIRE', key, ttl)
end
local q = redis.call('HGET', key, 'question')
local stage = redis.call('HGET', key, 'stage')
if action == 'vote' or action == 'advance' then
 if requested ~= q then return redis.error_reply('stale_question') end
 local valid = action == 'advance' and stage == 'intro' and choice == 'michel'
 for _, candidate in ipairs(allowed[stage] or {}) do
  if candidate == choice then valid = true end
 end
 if not valid then return redis.error_reply('invalid_choice') end
end
if action == 'advance' then
 local previousRound = key .. ':' .. redis.call('HGET', key, 'generation') .. ':' .. q
 redis.call('HDEL', key, 'answeredStage')
 if stage ~= 'intro' and redis.call('SCARD', previousRound .. ':voters') > 0 then
  redis.call('HSET', key, 'answeredStage', stage)
 end
 if stage ~= 'intro' then
  local answers = cjson.decode(redis.call('HGET', key, 'answers'))
  answers[stage] = choice
  redis.call('HSET', key, 'answers', cjson.encode(answers))
 end
 if stage == 'intro' then stage = 'diagnosis'
 elseif stage == 'diagnosis' then
  if choice == 'unknown' then stage = 'done' else stage = 'age' end
 elseif stage == 'age' then stage = 'city'
 else stage = 'done' end
 q = stage .. ':' .. seed
 redis.call('HSET', key, 'question', q, 'stage', stage)
elseif action == 'question' then
 redis.call('HDEL', key, 'answeredStage')
 q = requested
 stage = string.match(q, '^([^:]+)')
 redis.call('HSET', key, 'question', q, 'stage', stage)
end
-- A generation keeps reset atomic without scanning/deleting old round keys.
-- Old rounds expire on their own. The hash tag keeps session keys together.
local round = key .. ':' .. redis.call('HGET', key, 'generation') .. ':' .. q
local voters, counts = round .. ':voters', round .. ':counts'
local choices = round .. ':choices'
local connected = key .. ':' .. redis.call('HGET', key, 'generation') .. ':connected'
if action == 'join' or action == 'vote' then
 if redis.call('SISMEMBER', connected, voter) == 0 and redis.call('SCARD', connected) >= 500 then
  return redis.error_reply('session_full')
 end
 redis.call('SADD', connected, voter)
end
redis.call('EXPIRE', connected, ttl)
if action == 'vote' then
 if redis.call('SADD', voters, voter) == 0 then return redis.error_reply('duplicate_vote') end
 redis.call('HSET', choices, voter, choice)
 redis.call('HINCRBY', counts, choice, 1)
end
redis.call('EXPIRE', key, ttl)
redis.call('EXPIRE', voters, ttl)
redis.call('EXPIRE', counts, ttl)
redis.call('EXPIRE', choices, ttl)
return {q, redis.call('HGETALL', counts), redis.call('SCARD', voters), stage,
 redis.call('HGET', key, 'hero'), redis.call('HGET', key, 'answers'),
 redis.call('SISMEMBER', voters, voter), redis.call('HGET', choices, voter) or '', redis.call('HGET', key, 'answeredStage') or '', redis.call('SCARD', connected), redis.call('SISMEMBER', connected, voter)}
`;

export class RedisVoteStore {
 constructor(url,token,fetchImpl=globalThis.fetch){
  this.url=url.replace(/\/+$/,'');this.token=token;this.fetch=fetchImpl;
 }
 async run(action,session,q='',choice='',voter=''){
  if(action==='join'||action==='vote')validVoter(voter);
  // Preserve production/preview isolation even if both use the same database.
  const environment=process.env.VERCEL_ENV||'development';
  const key=`eclaire:votes:v3:{${environment}:${session}}`;
  let payload,ok;
  try{
   const response=await this.fetch(this.url,{
    method:'POST',headers:{Authorization:`Bearer ${this.token}`,'Content-Type':'application/json'},
    body:JSON.stringify(['EVAL',redisScript,1,key,action,typeof q==='string'?q:'',typeof choice==='string'?choice:'',voter,questionId('round'),43200,JSON.stringify(allowed)]),
    signal:AbortSignal.timeout(8000),cache:'no-store',
   });
   ok=response.ok;
   payload=await response.json();
  }catch{throw Error('redis_unavailable');}
  // Upstash also returns HTTP 400 for redis.error_reply from our Lua script.
  if(payload?.error){
   const domainError=String(payload.error).replace(/^ERR /,'');
   throw Error(['stale_question','duplicate_vote','invalid_choice','session_full'].includes(domainError)?domainError:'redis_unavailable');
  }
  if(!ok||!Array.isArray(payload?.result)||payload.result.length!==11)throw Error('redis_unavailable');
  const [question,entries,total,stage,hero,answers,voted,voterChoice,answeredStage,connected,joined]=payload.result;
  const counts={};for(let i=0;i<entries.length;i+=2)counts[entries[i]]=Number(entries[i+1]);
  return {...(answeredStage?{answeredStage}:{}),question,counts,total:Number(total),chosen:Number(total),connected:Number(connected),room:{stage,hero:hero?'michel':null,answers:JSON.parse(answers)},...(voter?{joined:!!Number(joined),voted:!!Number(voted),...(voterChoice?{choice:voterChoice}:{})}:{})};
 }
 join(session,voter){return this.run('join',session,'','',voter);}
 summary(session,voter){return this.run('summary',session,'','',voter);}
 reset(session){return this.run('reset',session);}
 async question(session,q){
  const stage=typeof q==='string'?q.split(':')[0]:'';
  if(typeof q!=='string'||!q.length||q.length>120||!Object.hasOwn(allowed,stage))throw Error('invalid_question');
  return this.run('question',session,q);
 }
 advance(session,q,choice){return this.run('advance',session,q,choice);}
 vote(session,q,choice,voter){return this.run('vote',session,q,choice,voter);}
}

export function createVoteStore(env=process.env,fetchImpl=globalThis.fetch){
 if(env.KV_REST_API_URL&&env.KV_REST_API_TOKEN)return new RedisVoteStore(env.KV_REST_API_URL,env.KV_REST_API_TOKEN,fetchImpl);
 if(env.UPSTASH_REDIS_REST_URL&&env.UPSTASH_REDIS_REST_TOKEN)return new RedisVoteStore(env.UPSTASH_REDIS_REST_URL,env.UPSTASH_REDIS_REST_TOKEN,fetchImpl);
 return new VoteStore();
}
// Vite keeps the local fallback across reloads; deployed instances share Redis.
const symbol=Symbol.for('eclaire.lantern.votes.v3');
export const store=globalThis[symbol]??(globalThis[symbol]=createVoteStore());
