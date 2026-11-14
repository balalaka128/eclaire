export const esc=(s:unknown)=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const paths:Record<string,string>={arrow:'<path d="m9 5 7 7-7 7"/>',back:'<path d="m15 5-7 7 7 7"/>',send:'<path d="M12 19V5m-6 6 6-6 6 6"/>',check:'<path d="m5 12 4 4L19 6"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>',pin:'<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.5"/>',leaf:'<path d="M19 4C8 2 3 7 5 14s15 8 14-10ZM5 20 15 10"/>',flask:'<path d="M9 3h6m-5 0v7l-5 9a1.5 1.5 0 0 0 1.4 2h11.2a1.5 1.5 0 0 0 1.4-2l-5-9V3M8 15h8"/>',heart:'<path d="M12 20S3 14 3 8a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 6-9 12-9 12Z"/>',book:'<path d="M12 5c-3-2-6-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1Zm0 0v15"/>',shield:'<path d="m12 2 8 4v6c0 5-8 10-8 10S4 17 4 12V6Z"/><path d="m8 11 3 3 5-5"/>',mic:'<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8"/>',sound:'<path d="m11 4-6 5H2v6h3l6 5Zm5 4c2 2 2 6 0 8m3-11c4 4 4 10 0 14"/>',copy:'<rect x="8" y="8" width="12" height="13" rx="3"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',mail:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m3 7 9 6 9-6"/>',print:'<path d="M7 8V3h10v5M7 17H3v-7h18v7h-4M7 14h10v7H7Z"/>',plus:'<path d="M12 5v14M5 12h14"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 10v7M12 7v.1"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',coins:'<circle cx="12" cy="12" r="9"/><path d="M15 8a5 5 0 1 0 0 8M6 11h7m-7 3h7"/>',people:'<circle cx="9" cy="7" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m2-16a3 3 0 0 1 0 6m1 4a5 5 0 0 1 4 5"/>'};
export const icon=(name:string,cls='')=>`<svg class="icon ${cls}" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]||paths.info}</svg>`;
export const spark=(cls='')=>`<svg class="spark ${cls}" viewBox="0 0 64 64" aria-hidden="true"><path d="M32 5c3 18 9 24 27 27-18 3-24 9-27 27C29 41 23 35 5 32 23 29 29 23 32 5Z" fill="currentColor"/><circle cx="53" cy="10" r="4" fill="currentColor"/></svg>`;
export const glossary:Record<string,[string,string]> = {
  "placebo": [
    "Un produit qui ne contient pas le traitement étudié. Il sert à comparer les résultats.",
    "Si l’étude le prévoit, un participant peut en recevoir. Demandez à l’équipe quel suivi est assuré."
  ],
  "étude observationnelle": [
    "Les chercheurs suivent la santé ou les soins des participants, sans leur donner de nouveau traitement.",
    "L’étude n’ajoute pas de traitement. Elle peut demander des examens ou des questionnaires."
  ],
  "phase 2": [
    "Une étape de la recherche. Elle étudie les effets et la sécurité d’un traitement sur un groupe de participants.",
    "Le traitement est encore en cours d’évaluation."
  ],
  "phase 3": [
    "Une étape de la recherche qui compare un traitement sur un plus grand nombre de personnes.",
    "Le traitement peut être comparé aux soins habituels ou à un placebo. Demandez à quoi il est comparé."
  ],
  "randomisé": [
    "Les participants sont répartis dans les groupes par tirage au sort.",
    "Personne ne choisit le groupe du participant."
  ],
  "double aveugle": [
    "Pendant l’étude, ni le participant ni l’équipe qui le suit ne savent dans quel groupe il se trouve.",
    "Demandez comment cette information peut être retrouvée en cas de besoin."
  ],
  "critères d’inclusion": [
    "Les conditions à remplir pour entrer dans une étude.",
    "L’équipe les vérifie avec le participant avant toute participation."
  ],
  "consentement éclairé": [
    "L’accord libre du participant, donné après avoir reçu et compris les informations sur l’étude.",
    "Il est possible de poser ses questions avant de décider, et de refuser de participer."
  ],
  "investigateur": [
    "Le médecin responsable de l’étude dans un centre.",
    "Il peut répondre aux questions sur la participation."
  ],
  "promoteur": [
    "L’organisme qui organise l’étude et en porte la responsabilité.",
    "Son nom figure dans le registre de l’étude."
  ],
  "HbA1c": [
    "Une mesure qui reflète le niveau moyen de sucre dans le sang sur les derniers mois.",
    "Certaines études demandent une valeur précise pour participer."
  ],
  "IMC": [
    "Un indice calculé à partir du poids et de la taille.",
    "Il peut faire partie des critères pour participer."
  ],
  "chirurgie bariatrique": [
    "Une opération utilisée pour traiter l’obésité.",
    "Les risques et les effets attendus sont à discuter avec le médecin."
  ],
  "insuline": [
    "Une hormone qui aide le sucre à passer du sang vers les cellules.",
    "Pour toute question sur l’insuline, parlez-en au médecin avant de changer quoi que ce soit."
  ],
  "syndrome métabolique": [
    "Un ensemble de troubles qui touchent notamment le sucre, la tension ou les graisses dans le sang.",
    "Le centre vérifie les critères précis demandés par l’étude."
  ],
  "PBMC": [
    "Un groupe de cellules du sang. Certaines participent aux défenses du corps.",
    "Une prise de sang permet de les étudier."
  ]
};
