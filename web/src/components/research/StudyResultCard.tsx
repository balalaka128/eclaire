import { cleanInterventions, frenchConditions, frenchFacility } from '../../i18n/registry-fr'
import { useEffect, useState, type MouseEvent } from 'react'
import { getCard, type StudyCard, type StudyListItem, type StudySummary } from '../../api/client'
import { researchCardText as copy } from './fr'
import homeCopy from '../home/home-copy.json'
import './StudyResultCard.css'

interface StudyResultCardProps {
  study: StudySummary & Partial<Pick<StudyListItem, 'title_patient'>>
  position: number
  country?: string | null
  href: string
  onSelect?: () => void
}

export default function StudyResultCard({ study, country, href, onSelect }: StudyResultCardProps) {
  const [loadedCard, setLoadedCard] = useState<{ id: string; card: StudyCard | null } | null>(null)
  useEffect(() => {
    let current = true
    // Optional patient text comes from the current API card, never the local demo dataset.
    getCard(study.registry_id).then(card => {
      if (current) setLoadedCard({ id: study.registry_id, card })
    }).catch(() => {
      // A missing/unavailable optional card leaves the registry result usable.
      if (current) setLoadedCard({ id: study.registry_id, card: null })
    })
    return () => { current = false }
  }, [study.registry_id])

  const card = loadedCard?.id === study.registry_id ? loadedCard.card : null
  const patientTitle = study.title_patient || card?.title_patient
  const displayTitle = patientTitle || study.brief_title || study.registry_id
  const isObservation = study.study_type === 'OBSERVATIONAL'
  const isTreatment = study.study_type === 'INTERVENTIONAL'
  const fields = homeCopy.search
  const summary = card?.summary
    ? Array.from(new Intl.Segmenter('fr', { granularity: 'sentence' }).segment(card.summary))
      .slice(0, 2).map(({ segment }) => segment).join('').trim()
    : null
  const tested = cleanInterventions(card?.registry.interventions ?? []).map(item => item.name).filter(Boolean).join(' · ')
  const location = card?.registry.locations.find(item =>
    (!country || item.country === country) && (item.city?.trim() || item.facility?.trim()),
  )
  const place = location?.city?.trim() || frenchFacility(location?.facility?.trim()) || null
  const disease = frenchConditions(study.conditions).join(' · ')
  const status = study.overall_status
  const statusLabel = status === 'COMPLETED' && card?.results
    ? copy.completedWithResults
    : status === 'TERMINATED' && card?.results
      ? copy.terminatedWithResults
      : status ? copy.statuses[status] || status : null
  const statusTone = status === 'RECRUITING' ? 'recruiting'
    : status === 'COMPLETED' || status === 'TERMINATED' || status === 'WITHDRAWN' ? 'closed' : 'other'
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    // Keep normal link behavior for new tabs and modified clicks.
    if (onSelect && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && event.button === 0) {
      event.preventDefault()
      onSelect()
    }
  }

  return (
    <article className={`study-result-card nadia-card ${isObservation ? 'lavender' : isTreatment ? 'sage' : ''}`} data-study={study.registry_id}>
      <div className="nadia-card-copy">
        {(isObservation || isTreatment) && (
          <span className="type-label">
            <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={isObservation ? 'M20 3C9 2 3 7 5 14s14 7 15-11ZM4 21 16 8' : 'M9 3h6m-5 0v6l-6 9a2 2 0 0 0 2 3h12a2 2 0 0 0 2-3l-6-9V3M7 15h10'} />
            </svg>
            {isObservation ? copy.observation : copy.treatment}
          </span>
        )}
        <h3>
          <a href={href} onClick={handleClick} aria-label={copy.open(displayTitle)}>
            <span lang={patientTitle ? 'fr' : undefined}>
              {displayTitle.split(/(\S+[ \t\u00a0\u202f]+[:;?!»])/gu).map((part, index) =>
                index % 2 ? <span className="nadia-keep" key={index}>{part}</span> : part,
              )}
            </span>
          </a>
        </h3>
        {summary && <p className="nadia-summary" lang="fr">{summary}</p>}
        {study.registry_url && <a className="nadia-card-source" href={study.registry_url} target="_blank" rel="noopener noreferrer">{fields.sourceButton}</a>}
      </div>
      <div className="nadia-card-meta">
        <dl className="nadia-card-fields">
          {disease && <div><dt>{fields.fieldDisease}</dt><dd>{disease}</dd></div>}
          {tested && <div><dt>{fields.fieldTestedTreatment}</dt><dd>{tested}</dd></div>}
          {statusLabel && <div><dt>{fields.fieldStatus}</dt><dd className={`nadia-status--${statusTone}`}>{statusLabel}</dd></div>}
        </dl>
        <div className="nadia-card-bottom">
          {place && <span className="nadia-card-place">
            <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="3" /></svg>
            {place}
          </span>}
          <a className="card-open" href={href} onClick={handleClick} aria-label={copy.open(displayTitle)}>
            <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" /></svg>
          </a>
        </div>
      </div>
    </article>
  )
}
