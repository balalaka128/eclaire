import type {Phrase,Study,Ranked} from './types.ts';
import {GLOSSARY} from './glossary.ts';
import {recruitmentLabel} from './rules.ts';
export const esc=(s:unknown)=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export const icons:Record<string,string>={
 arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>',back:'<path d="M19 12H5m6-6-6 6 6 6"/>',check:'<path d="m5 12 4 4L19 6"/>',plus:'<path d="M12 5v14M5 12h14"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',
 sun:'<path d="M5 17a7 7 0 0 1 14 0M3 20h18M12 2v3M4 6l2 2M20 6l-2 2M1 14h3M20 14h3"/>',pin:'<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
 shield:'<path d="M12 2 3 6v6c0 5 9 10 9 10s9-5 9-10V6Z"/><path d="m7 12 3 3 6-6"/>',sound:'<path d="M11 4 5 9H2v6h3l6 5ZM15 8c3 2 3 6 0 8m3-11c5 4 5 10 0 14"/>',
 leaf:'<path d="M19 3C9 1 2 7 5 15s16 8 14-12Z"/><path d="M5 21 15 9M9 16l-1-5m4 1h5"/>',circles:'<circle cx="9" cy="12" r="6"/><circle cx="16" cy="12" r="6"/>',
 mail:'<rect x="2" y="5" width="20" height="15" rx="3"/><path d="m3 7 9 7 9-7"/>',print:'<path d="M6 9V2h12v7M6 17H2v-8h20v8h-4M6 14h12v8H6Z"/><path d="M17 11h2"/>',copy:'<rect x="8" y="8" width="13" height="14" rx="2"/><path d="M16 8V2H3v14h5"/>',
 question:'<circle cx="12" cy="12" r="10"/><path d="M9 8a3 3 0 0 1 6 0c0 3-3 2-3 6m0 3v.5"/>',heart:'<path d="M12 21 3 12C-3 5 6-2 12 6c6-8 15-1 9 6Z"/>',mic:'<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8"/>',
 book:'<path d="M12 5C8 2 3 3 2 4v16c3-2 7-1 10 1 3-2 7-3 10-1V4c-1-1-6-2-10 1Zm0 0v16"/>',external:'<path d="M14 3h7v7m0-7L10 14M10 4H3v17h17v-7"/>',coin:'<circle cx="12" cy="12" r="10"/><path d="M16 7c-7-4-10 14 0 10M6 10h8M6 14h7"/>',clock:'<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',lock:'<rect x="5" y="10" width="14" height="12" rx="3"/><path d="M8 10V6a4 4 0 0 1 8 0v4m-4 5v3"/>'
};
export const icon=(name:string,cls='')=>`<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]??icons.sun}</svg>`;
export const arrow=()=>`<span class="arrow-disc">${icon('arrow')}</span>`;
export const quotes:Phrase[]=[];
export function registerQuote(p:Phrase){quotes.push(p);return quotes.length-1;}
const terms=Object.keys(GLOSSARY).sort((a,b)=>b.length-a.length);
const termRE=new RegExp(`(${terms.map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')})`,'gi');
export function termText(text:string):string {
 return text.split(termRE).map(t=>{const term=terms.find(k=>k.toLowerCase()===t.toLowerCase());return term?`<button class="term" data-term="${esc(term)}">${esc(t)}</button>`:esc(t).replace(/\n/g,'<br>');}).join('');
}
export function phrase(p:Phrase):string {
 if(!p.verified)return `<div class="human-phrase"><p>${termText(p.text)}</p></div>`;
 const id=registerQuote(p);
 return `<div class="verified-phrase" data-quote="${id}"><p>${termText(p.text)}</p><button class="source-mark" data-quote="${id}" aria-label="Voir la citation du registre pour cette phrase">${icon('check')}</button></div>`;
}
export function sectionContent(section:{simple:Phrase[];detailed:Phrase[]}|undefined) {
 if(!section)return '<p>Cette information est à demander à l’équipe.</p>';
 let wordCount=0;
 const shown:Phrase[]=[], expanded:Phrase[]=[];
 for(const p of section.simple){const words=p.text.trim().split(/\s+/).length;if(!shown.length||(shown.length<2&&wordCount+words<=36)){shown.push(p);wordCount+=words;}else expanded.push(p);}
 expanded.push(...section.detailed);
 return `${shown.map(phrase).join('')}${expanded.length?`<details class="more"><summary>En savoir plus ${icon('plus')}</summary><div>${expanded.map(phrase).join('')}</div></details>`:''}`;
}
export function kind(s:Study,full=false):string {
 if(s.type==='OBSERVATIONAL')return full?'Cette étude ne teste pas de nouveau traitement : elle observe.':'Elle observe, sans nouveau traitement';
 return full?'Cette étude teste un traitement.':'Elle teste un traitement';
}
export function card(r:Ranked,index=0,preview=false) {
 const {study:s,location,distance,partialAge}=r;
 const observing=s.type==='OBSERVATIONAL';
 return `<article class="study-card ${observing?'sage':'peach'} ${preview?'preview-card':''}">
 <div class="card-top"><span class="kind-label">${icon(observing?'leaf':'circles')}${observing?'Observer':'Tester un traitement'}</span><span class="card-number">${String(index+1).padStart(2,'0')}</span></div>
 <h3><button class="card-title" data-open="${s.id}">${esc(s.title.text)}</button></h3>
 <p class="card-kind">${kind(s)}${s.placebo?' · placebo possible':''}</p>
 ${partialAge?'<p class="age-note">Âge à vérifier avec l’équipe</p>':''}
 <div class="card-bottom"><span class="location">${icon('pin')}<span>${esc(location?.city??(s.openFrance?'France':'Voir les centres'))}${distance!==null?`<small>${Math.round(distance)} km à vol d’oiseau</small>`:''}</span></span><button class="card-go" data-open="${s.id}" aria-label="Comprendre : ${esc(s.title.text)}">${icon('arrow')}</button></div>
 ${!s.openFrance?`<span class="status-tag">${s.pendingFrance?'Pas encore ouverte en France':recruitmentLabel(s.status)}</span>`:''}
 </article>`;
}
export const logo=()=>`<span class="logo-sun">${icon('sun')}</span><span class="wordmark">eclaire<span class="logo-dot">.</span></span>`;
export const sunArt=()=>`<svg class="sun-art" viewBox="0 0 400 330" fill="none" aria-hidden="true"><defs><radialGradient id="dawn"><stop stop-color="#edbd6e" stop-opacity=".92"/><stop offset=".54" stop-color="#efb38b" stop-opacity=".65"/><stop offset="1" stop-color="#efb38b" stop-opacity="0"/></radialGradient><linearGradient id="arch" x1="130" y1="90" x2="250" y2="260" gradientUnits="userSpaceOnUse"><stop stop-color="#b35f40" stop-opacity=".25"/><stop offset="1" stop-color="#b35f40" stop-opacity=".05"/></linearGradient></defs><ellipse cx="205" cy="170" rx="190" ry="155" fill="url(#dawn)"/><path d="M100 254v-70a100 100 0 0 1 200 0v70" fill="url(#arch)" stroke="#b35f40" stroke-opacity=".25"/><path d="M123 254v-70a77 77 0 0 1 154 0v70M146 254v-70a54 54 0 0 1 108 0v70M169 254v-70a31 31 0 0 1 62 0v70" stroke="#9f5538" stroke-opacity=".3"/><path d="M55 254h290M200 30v20M87 77l15 16M313 77l-15 16M45 174h23M332 174h23" stroke="#9f5538" stroke-opacity=".5" stroke-linecap="round"/><circle cx="200" cy="180" r="30" fill="#f6dca5"/></svg>`;
