export interface Phrase {text:string; originals:{quote:string;path:string}[]}
export interface Section {heading:string;simple:Phrase[];detailed:Phrase[];body?:string}
export interface Location {city:string; country:string;facility:string;status:string;geo?:{lat:number;lon:number};contacts:{name?:string;email?:string;phone?:string}[];km?:number|null}
export interface Study {id:string;title:string;officialTitle:string;summary:Phrase|null;titlePhrase?:Phrase;human:boolean;category?:string;sections:Section[];type:string;phases:string[];status:string;updated:string;minAge:string;maxAge:string;sex:string;criteria:string;conditions:string[];placebo:boolean;interventionTypes:string[];locations:Location[];contacts:Location['contacts'];url:string;nearest?:Location|null;ageVerify?:boolean}
