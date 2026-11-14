export type {StudyLight as Study} from './types';
export interface Filters {france?:boolean;adult?:boolean;type2?:boolean;age?:[number,number]|null;near?:boolean}
export interface CardData {title:string;summary:string|null;verified:boolean;phrases:{text:string;original:{quote:string;source_path:string}[]}[];originalTitle:string;updated:string}
