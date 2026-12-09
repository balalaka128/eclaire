import type { Explanation, StudyPage } from '../../api/client'
import StudyResultCard from '../research/StudyResultCard'
import { chatText as t } from './content'

export interface StudyExplanation { id: string; value: Explanation | null; failed: boolean }

export default function ResearchResults({ page, explanations, country, onPage }: {
  page: StudyPage; explanations: StudyExplanation[]; country?: string
  onPage: (offset: number) => void
}) {
  const available = explanations.filter((item) => item.value !== null)
  const missingCount = explanations.filter((item) => !item.value && !item.failed).length
  const failedCount = explanations.filter((item) => item.failed).length
  return (
    <div className="chat-results">
      <p role="status">{t.results(page.total, page.items.length)}</p>
      {!page.total && <p>{t.empty}</p>}
      {!!page.items.length && <>
        <section className="chat-originals" aria-label={t.sources}>
          <div className="research-results-heading"><h3>{t.sources}</h3>
          </div>
          <div className="research-grid">
            {page.items.map((study, index) => <StudyResultCard key={study.registry_id} study={study}
              position={page.offset + index + 1} country={country}
              href={`/studies/${encodeURIComponent(study.registry_id)}${country ? `?${new URLSearchParams({ country })}` : ''}`} />)}
          </div>
        </section>
        <div className="chat-availability">
          {missingCount > 0 && <p className="chat-availability">{available.length ? t.someMissing(missingCount) : t.missing}</p>}
          {failedCount > 0 && <p role="alert">{t.explanationError}</p>}
        </div>
      </>}
      {page.total > page.limit && <nav className="chat-options" aria-label={t.pagination}>
        <button disabled={page.offset === 0} onClick={() => onPage(Math.max(0, page.offset - page.limit))}>{t.previous}</button>
        <button disabled={page.offset + page.limit >= page.total} onClick={() => onPage(page.offset + page.limit)}>{t.next}</button>
      </nav>}
    </div>
  )
}
