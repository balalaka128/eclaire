export interface ResearchPaper {
  id: string
  title: string
  authors: string
  year: number
  journal: string
  summary: string
  url: string
}

export interface ClinicalTrial {
  id: string
  title: string
  phase: string
  status: string
  location: string
  url: string
}

export interface ResearchResponse {
  answer: string
  sources: ResearchPaper[]
  clinicalTrials: ClinicalTrial[]
}
