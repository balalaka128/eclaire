/** Headings of the study card, in French. They are not data: the site picks them from `has_results`. */
export const cardHeadings = {
  withResults: {
    summary: 'Présentation générale', explain: 'Pourquoi cette recherche a-t-elle été menée ?',
    who: 'Pour qui était-ce fait ?', participation: 'Comment ces résultats ont-ils été obtenus ?',
    steps: 'À quoi ressemblait la participation ?', results: 'Résultats', resultsDetailed: 'Résultats complets',
    where: 'Où ?', why: "Pourquoi participer à ce type d'études ?", askDoctor: 'Que demander à mon médecin ?',
  },
  withoutResults: {
    summary: null, explain: 'Explique-moi ce projet', who: 'Qui peut participer ?',
    participation: 'À quoi ressemblera ma participation ?', steps: null, where: 'Où ?',
    why: 'Pourquoi participer ?', askDoctor: 'Que demander à votre médecin ?',
  },
} as const
