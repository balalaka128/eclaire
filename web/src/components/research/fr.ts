import homeCopy from '../home/home-copy.json'

// Interface copy from the approved copy.json and nadia-copy.json.
export const researchCardText = {
  observation: 'Observation',
  treatment: 'Traitement',
  theme: 'Thème',
  study: (id: string) => `Étude ${id}`,
  open: (title: string) => `Comprendre : ${title}`,
  completedWithResults: 'Étude terminée · résultats disponibles',
  terminatedWithResults: 'Étude arrêtée plus tôt que prévu · résultats disponibles',
  statuses: {
    RECRUITING: 'Recrute en ce moment',
    NOT_YET_RECRUITING: 'Ne recrute pas encore',
    ACTIVE_NOT_RECRUITING: 'Étude active, sans recrutement',
    ENROLLING_BY_INVITATION: 'Participation sur invitation',
    COMPLETED: 'Terminée',
    SUSPENDED: 'Suspendue',
    TERMINATED: 'Arrêtée',
    WITHDRAWN: 'Retirée',
    UNKNOWN: 'Recrutement inconnu',
  } as Record<string, string>,
}

export const studiesFound = (total: number) =>
  (total > 1 ? homeCopy.search.searchCountMany : homeCopy.search.searchCountOne).replace('{n}', String(total))
