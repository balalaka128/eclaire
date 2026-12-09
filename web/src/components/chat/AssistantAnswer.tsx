import type { AssistantReply } from '../../api/client'
import StudyResultCard from '../research/StudyResultCard'
import { chatText as t } from './content'

export default function AssistantAnswer({ reply, country }: { reply: AssistantReply; country?: string }) {
  return <div className="chat-results">
    <p role="status">{reply.notice}</p>
    {reply.status === 'answered' && <section className="chat-explanation" aria-label={t.assistantTitle} lang={reply.language}>
      <p className="chat-eyebrow">{reply.label}</p>
      <h3>{t.assistantTitle}</h3>
      {reply.sentences.map((sentence, index) => <div className="chat-prose" key={index}>
        <p>{sentence.text}</p>
        <details><summary>{t.assistantSources}</summary>
          {sentence.source_ids.map((id) => {
            const source = reply.sources.find((item) => item.id === id)
            return source ? <blockquote key={id} lang="">
              <p>{source.quote}</p>
              <a href={source.registry_url} target="_blank" rel="noopener noreferrer">{source.registry_id} ↗</a>
              <small>{t.originalEvidence}</small><small>{t.sourceFetched}: {source.as_of}</small>
            </blockquote> : null
          })}
        </details>
      </div>)}
      <p className="chat-safety">{reply.safety_notice}</p><p className="chat-validation">{reply.scope}</p>
    </section>}
    {!!reply.studies.length && <section className="chat-originals" aria-label={t.sources}>
      <div className="research-results-heading"><h3>{t.sources}</h3></div>
      <div className="research-grid">{reply.studies.map((study, index) => <StudyResultCard
        key={study.registry_id} study={study} position={index + 1} country={country}
        href={`/studies/${encodeURIComponent(study.registry_id)}${country ? `?${new URLSearchParams({ country })}` : ''}`} />)}</div>
    </section>}
  </div>
}
