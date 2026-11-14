export type Quote = { quote: string; source_path: string; fact_id?: string };
export type Phrase = { text: string; original: Quote[] };
export type Section = { heading: string; simple: Phrase[]; detailed: Phrase[]; fullText?: string };
export type Contact = { name: string; email: string; phone: string; role: string };
export type Location = { country: string; city: string; facility: string; status: string; point: {lat:number;lon:number}|null; contacts: Contact[] };
export type StudyLight = {
  id: string; title: string; frenchTitle?: string; type: string;
  min: number|null; max: number|null; france: boolean; city: string; country: string; km: number|null;
  diagnoses: string[]; diagnosisExclusion: {field:string;evidence:string}|null;
  locations: Pick<Location, 'country'|'city'|'status'|'point'>[];
};
export type Study = {
  id: string; human: boolean; category: string; title: Phrase; summary: Phrase|null; sections: Section[];
  disease?: 'type2'|'endometriosis'|null; tested?: Phrase|null;
  search?: { terms: Record<string,number>; length: number; drug: boolean; surgery: boolean };
  type: string; purpose: string; phase: string[]; placebo: boolean; status: string; updated: string;
  conditions: string[]; minAge: number|null; maxAge:number|null; sex:string; criteria:string;
  locations: Location[]; otherCountries:string[]; contacts:Contact[]; centralContacts:Contact[]; registryUrl:string;
  verifiedCount:number; omittedCount:number;
  world?: StudyLight; retellingSource?: 'prostoy-uroven'|'nasha-versiya'|'nadia'|'endometriose'; registryComplete?: boolean;
};
export type Answers = { who: 'me'|'close'; diagnosis: string; age: string; city: string; preference: string };
