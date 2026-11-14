import {t} from './ui';
export const questionType=(q:string)=>q.split(':')[0];
export function voteQuestion(q:string){
 const kind=questionType(q);
 const map={hero:{title:t('voteQuestionHero'),choices:[['claire',t('heroClaire')],['daughter',t('heroDaughter')],['doctor',t('heroDoctor')]]},diagnosis:{title:t('voteQuestionDiagnostic'),choices:[['type2',t('type2')],['unknown',t('unknown')]]},age:{title:t('voteQuestionAge'),choices:[['55',t('ageHero')],['18',t('ageUnder')],['75',t('ageOlder')],['unknown',t('unknown')]]},city:{title:t('voteQuestionCity'),choices:[['lyon',t('lyon')],['unknown',t('unknown')]]}};
 return map[kind as keyof typeof map]||null;
}
