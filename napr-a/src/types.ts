export interface Original {quote:string;path:string}
export interface Phrase {text:string;original:Original[];verified:boolean}
export interface Section {heading:string;simple:Phrase[];detailed:Phrase[]}
export interface Contact {name?:string;role?:string;phone?:string;email?:string}
export interface Location {city:string;facility:string;status:string;geo:{lat:number;lon:number}|null;contacts?:Contact[]}
export interface Study {
 id:string;source:'ai'|'human';category?:string;title:Phrase;summary?:Phrase|null;sections:Section[];
 topics:string[];conditions:string[];type:string;phases:string[];placebo:boolean;
 minAge:number|null;maxAge:number|null;ageAnomaly:boolean;pediatric:boolean;sex:string;eligibility:string;
 locations:Location[];contacts:Contact[];status:string;updated:string;url:string;openFrance:boolean;pendingFrance:boolean;verifiedCount:number;
}
export interface Answers {person:'me'|'close'|'';diagnosis:string;age:string;city:string;preference:'all'|'near'|'observe'}
export interface Ranked {study:Study;location:Location|undefined;distance:number|null;partialAge:boolean}
