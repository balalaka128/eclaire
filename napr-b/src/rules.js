export const cities = {Paris:[48.8566,2.3522],Lyon:[45.764,4.8357],Marseille:[43.2965,5.3698],Toulouse:[43.6047,1.4442],Lille:[50.6292,3.0573],Bordeaux:[44.8378,-0.5792],Nantes:[47.2184,-1.5536],Strasbourg:[48.5734,7.7521],Montpellier:[43.6108,3.8767],Brest:[48.3904,-4.4861]};
export const normalize = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’']/g,' ');
export function classifyText(text) {
 const t=normalize(text);
 if(/suicid|mourir|me tuer|me faire du mal|en finir|(?:douleur|mal)\s+(?:tres\s+)?(?:forte?|insupportable)|(?:peux|arrive) plus (?:a )?respirer|ne respire plus|mal a respirer|malaise|overdose|surdose|etouff|douleur (?:dans la |a la )?poitrine/.test(t)) return 'urgent';
 if(/arret|chang|dose|medicament|traitement|insuline/.test(t)) return 'treatment';
 return 'other';
}
export function ageYears(value) {
 if(!value)return null;
 const n=parseFloat(value);return /month/i.test(value)?n/12:/day/i.test(value)?n/365:n;
}
export const frenchRecruiting = s => !['COMPLETED','TERMINATED','WITHDRAWN','SUSPENDED'].includes(s.status) && s.locations.some(l=>l.country==='France'&&l.status==='RECRUITING');
export function ageRule(s, range) {
 const min=ageYears(s.minAge),max=ageYears(s.maxAge);
 const anomalous=min!==null&&min>=18&&min===max;
 if(anomalous)return {allowed:true,verify:true};
 if(max!==null&&max<=18)return {allowed:false,verify:false};
 if(!range)return {allowed:true,verify:true};
 // The interval must be fully inside the registry bounds. Never infer an exact age.
 const allowed=(min===null||range[0]>=min)&&(max===null||range[1]<=max);
 return {allowed,verify:false};
}
export function diagnosisMatches(s,diagnosis) {
 if(!diagnosis)return true;
 if(diagnosis.startsWith('topic:'))return s.human&&s.category===diagnosis.slice(6);
 if(s.human)return false;
 const t=normalize(s.conditions.join(' ')+' '+s.title);
 const type1=/type\s*(?:1|i)(?![i\d])|t1d/.test(t),type2=/type\s*(?:2|ii)(?!i)|t2d/.test(t);
 if(diagnosis==='t1')return type1;
 if(diagnosis==='t2'&&/already diagnosed with type 2 diabetes/i.test((s.criteria||'').split(/Exclusion Criteria:/i)[1]||''))return false;
 if(diagnosis==='t2')return type2 || (!type1&&/diabet/.test(t));
 return false;
}
export function distance(a,b) {
 const rad=n=>n*Math.PI/180,dl=rad(b[0]-a[0]),dn=rad(b[1]-a[1]);
 const h=Math.sin(dl/2)**2+Math.cos(rad(a[0]))*Math.cos(rad(b[0]))*Math.sin(dn/2)**2;
 return 6371*2*Math.atan2(Math.sqrt(h),Math.sqrt(1-h));
}
export function nearest(s, city) {
 const list=s.locations.filter(l=>l.country==='France'&&l.status==='RECRUITING').map(l=>({...l,km:city&&cities[city]&&l.geo?Math.round(distance(cities[city],[l.geo.lat,l.geo.lon])):null}));
 list.sort((a,b)=>(a.km??Infinity)-(b.km??Infinity));return list[0]||null;
}
export function selectStudies(studies, profile) {
 return studies.filter(s=>frenchRecruiting(s)&&diagnosisMatches(s,profile.diagnosis)&&ageRule(s,profile.age).allowed&&(profile.preference!=='observe'||s.type==='OBSERVATIONAL'))
 .map(s=>({...s,nearest:nearest(s,profile.city),ageVerify:ageRule(s,profile.age).verify})).sort((a,b)=>(a.nearest?.km??Infinity)-(b.nearest?.km??Infinity));
}
