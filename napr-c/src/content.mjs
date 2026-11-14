const key = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const quotes = phrase => (phrase.original || []).filter(q=>q.quote&&q.source_path).map(q=>key(q.quote));
const sentences = phrases => phrases.flatMap(p=>p.text.split(/\n\n+|\n(?=•)|(?<=[.!?])\s+(?=[A-ZÀÂÇÉÈÊÎÔÙÛŸŒ•])/u).filter(Boolean).map(text=>({...p,text})));
const words = text => text.trim().split(/\s+/).length;
const complexity = text => words(text) + (/[A-Z]{2,}|mononuclé|cardiomyopath|fraction d[’']éjection|syndrome métabolique/.test(text)?80:0);

export function sectionLevels(section) {
  if (!section) return {simple:[],detailed:[]};
  const candidates=sentences(section.simple);
  const entries=candidates.map((p,i)=>({p,i}));
  const plain=entries.filter(x=>complexity(x.p.text)<80&&words(x.p.text)<=40);
  const ranked=plain.length?plain:entries.sort((a,b)=>complexity(a.p.text)-complexity(b.p.text)||a.i-b.i).slice(0,1);
  const picked=[];let wordCount=0;
  for(const entry of ranked){if(picked.length===2)break;const size=words(entry.p.text);if(wordCount+size<=40){picked.push(entry);wordCount+=size;}}
  if(!picked.length&&ranked.length)picked.push(ranked[0]);
  const simple=picked.sort((a,b)=>a.i-b.i).map(x=>x.p);
  const seenText=new Set(simple.map(p=>key(p.text))), seenQuotes=new Set(simple.flatMap(quotes));
  const detailed=[];
  const chosen=new Set(picked.map(x=>x.i));
  for(const p of [...sentences(section.detailed),...candidates.filter((_,i)=>!chosen.has(i))]){
    const textKey=key(p.text), refs=quotes(p);
    if(seenText.has(textKey) || refs.length&&refs.every(q=>seenQuotes.has(q)))continue;
    detailed.push(p);seenText.add(textKey);refs.forEach(q=>seenQuotes.add(q));
  }
  return {simple,detailed};
}
export function evidenceCounts(study) {
  const visible=[study.title,...study.sections.filter(s=>!/^Où/i.test(s.heading)).flatMap(s=>{const x=sectionLevels(s);return [...x.simple,...x.detailed];})];
  return {cited:visible.filter(p=>quotes(p).length).length,editorial:visible.filter(p=>!quotes(p).length).length};
}
