import type { Explanation, ExplanationSentence } from '../../api/client'
import { detailText as copy } from './en'

export type ReadingLevel = 'brief' | 'standard' | 'original'
export type ExplanationSectionData = Explanation['sections'][number]

export function ExplainedSentence({ sentence, language }: { sentence: ExplanationSentence; language: string }) {
  return <div className={sentence.status === 'flagged' ? 'detail-explanation__fallback' : ''}>
    {sentence.status === 'flagged' && <strong>{copy.fallbackLabel}</strong>}
    <p lang={sentence.status === 'flagged' ? '' : language}>{sentence.text}</p>
    {!!sentence.sources.length && <details><summary>{copy.evidence}</summary>
      {sentence.sources.map((source, i) => <blockquote key={i} lang=""><p>{source.quote}</p><small>{source.source_path}</small></blockquote>)}
    </details>}
  </div>
}

export default function ExplanationSection({ section, level, language }: {
  section: ExplanationSectionData; level: ReadingLevel; language: string
}) {
  return <section className="detail-explanation">
    {level === 'original' ? section.original.map((source, i) => <blockquote key={i} lang="">
      <p>{source.quote}</p><small>{source.source_path}</small>
    </blockquote>) : <>
      <p className="study-detail__source-label">{copy.aiLabel}</p>
      {section[level].length ? section[level].map((sentence, i) => <ExplainedSentence key={i} sentence={sentence} language={language} />)
        : <p>{copy.unavailableLevel}</p>}
    </>}
  </section>
}
