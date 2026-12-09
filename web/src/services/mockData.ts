import type { ResearchResponse } from '../types'

export const mockResearchResponse: ResearchResponse = {
  answer: `
    Current research on ALS (Amyotrophic Lateral Sclerosis)
    is exploring several therapeutic approaches.

    Researchers are investigating genetic therapies,
    neuroprotective strategies and treatments targeting
    disease progression.

    However, many of these approaches remain experimental.
    Early research findings do not necessarily demonstrate
    clinical effectiveness in patients.
  `,

  sources: [
    {
      id: '1',
      title: 'Recent Advances in Amyotrophic Lateral Sclerosis Research',
      authors: 'Smith J, Brown A',
      year: 2025,
      journal: 'Journal of Neurology',
      summary: 'An overview of emerging therapeutic approaches for ALS.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/'
    },
    {
      id: '2',
      title: 'Emerging Therapeutic Strategies for ALS',
      authors: 'Johnson M, Wilson K',
      year: 2024,
      journal: 'Nature Reviews Neurology',
      summary: 'A review of experimental treatments and their limitations.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/'
    }
  ],

  clinicalTrials: [
    {
      id: '1',
      title: 'Investigational ALS Treatment Study',
      phase: 'Phase II',
      status: 'Recruiting',
      location: 'France',
      url: 'https://clinicaltrials.gov/'
    }
  ]
}
