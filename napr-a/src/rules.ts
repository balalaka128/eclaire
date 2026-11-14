import type { Answers, Study, Location, Ranked } from './types.ts';
export const CITIES:Record<string,[number,number]>={Paris:[48.8566,2.3522],Lyon:[45.764,4.8357],Marseille:[43.2965,5.3698],Toulouse:[43.6047,1.4442],Lille:[50.6292,3.0573],Bordeaux:[44.8378,-.5792],Nantes:[47.2184,-1.5536],Strasbourg:[48.5734,7.7521],Montpellier:[43.6108,3.8767],Brest:[48.3904,-4.4861]};
export const AGES:Record<string,[number,number]>={'18–39':[18,39],'40–54':[40,54],'55–64':[55,64],'65–74':[65,74],'75 et plus':[75,125]};
export const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’']/g,' ');
export function classifyMessage(text:string):'urgent'|'treatment'|'other' {
 const n=normalize(text);
 if(/suicid|mourir|en finir|me tuer|me faire du mal|tuer (?:moi|mon)|douleur.{0,25}(forte|intense|insupportable|poitrine)|insupportable|(?:ne |n )?(?:respire|respirer|respirons).{0,12}(?:plus|pas)|(?:plus|pas).{0,12}respirer|(?:du mal|difficulte).{0,12}respirer|etouff|malaise|overdose|surdose|urgence|perte de connaissance|inconscient/.test(n))return 'urgent';
 if(/arret|chang|\bdose|medicament|traitement|insuline/.test(n))return 'treatment';
 return 'other';
}
export function ageMatch(study:Study,age:string):{allowed:boolean;partial:boolean} {
 if(study.pediatric)return {allowed:false,partial:false};
 if(study.ageAnomaly)return {allowed:true,partial:true};
 const range=AGES[age];
 if(!range)return {allowed:true,partial:study.minAge!==null||study.maxAge!==null};
 const min=study.minAge??0,max=study.maxAge??Infinity;
 return {allowed:range[1]>=min&&range[0]<=max,partial:range[0]<min||range[1]>max};
}
export function distanceKm(a:[number,number],b:[number,number]):number {
 const rad=(v:number)=>v*Math.PI/180;
 const dlat=rad(b[0]-a[0]),dlon=rad(b[1]-a[1]);
 const h=Math.sin(dlat/2)**2+Math.cos(rad(a[0]))*Math.cos(rad(b[0]))*Math.sin(dlon/2)**2;
 return 6371*2*Math.atan2(Math.sqrt(h),Math.sqrt(1-h));
}
export function nearest(study:Study,city:string,onlyRecruiting=true):{location:Location|undefined;distance:number|null} {
 const choices=study.locations.filter(l=>!onlyRecruiting||l.status==='RECRUITING');
 const origin=CITIES[city];
 if(!origin)return {location:choices[0],distance:null};
 const ranked=choices.map(location=>({location,distance:location.geo?distanceKm(origin,[location.geo.lat,location.geo.lon]):null})).sort((a,b)=>(a.distance??Infinity)-(b.distance??Infinity));
 return ranked[0]??{location:undefined,distance:null};
}
export function matchesDiagnosis(study:Study,diagnosis:string) {return !diagnosis||study.topics.includes(diagnosis);}
export function selectStudies(studies:Study[],answers:Answers,mode:'open'|'pending'|'library'='open'):Ranked[] {
 return studies.filter(s=>{
  if(mode==='open'&&(!s.openFrance||['COMPLETED','TERMINATED','WITHDRAWN','SUSPENDED'].includes(s.status)))return false;
  if(mode==='pending'&&!s.pendingFrance)return false;
  if(mode==='library'&&s.source!=='human')return false;
  if(!matchesDiagnosis(s,answers.diagnosis)||!ageMatch(s,answers.age).allowed)return false;
  if(answers.preference==='observe'&&s.type!=='OBSERVATIONAL')return false;
  return true;
 }).map(study=>({study,...nearest(study,answers.city,mode==='open'),partialAge:ageMatch(study,answers.age).partial})).filter(r=>answers.preference!=='near'||r.distance!==null&&r.distance<=150).sort((a,b)=>(a.distance??Infinity)-(b.distance??Infinity)||a.study.id.localeCompare(b.study.id));
}
export function recruitmentLabel(status:string) {
 return ({RECRUITING:'Recrutement ouvert',NOT_YET_RECRUITING:'Pas encore ouverte',ACTIVE_NOT_RECRUITING:'Recrutement fermé',COMPLETED:'Terminée',TERMINATED:'Arrêtée',WITHDRAWN:'Retirée',SUSPENDED:'Suspendue',UNKNOWN:'Statut à vérifier',ENROLLING_BY_INVITATION:'Sur invitation'} as Record<string,string>)[status]??'Statut à vérifier';
}
