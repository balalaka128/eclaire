import { useEffect, useId, useRef, useState } from 'react'
import type { Explanation, ExplanationSentence } from '../../api/client'
import { chatText as t } from './content'

function Sentences({ sentences, language }: { sentences: ExplanationSentence[]; language: string }) {
  const [citation, setCitation] = useState<ExplanationSentence | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement | null>(null)
  const titleId = useId()
  useEffect(() => {
    if (citation) dialog.current?.showModal()
    else dialog.current?.close()
  }, [citation])
  return <>
    <div className="chat-prose">
      {sentences.map((sentence, index) => <span key={index} className={sentence.status === 'flagged' ? 'chat-fallback' : ''}>
        {sentence.status === 'flagged' && <strong lang="en">{t.flagged}: </strong>}
        <span lang={sentence.status === 'flagged' ? '' : language}>{sentence.text}</span>
        {!!sentence.sources.length && <button className="chat-citation" aria-label={t.sentenceSources(index + 1)}
          aria-haspopup="dialog" onClick={(event) => { trigger.current = event.currentTarget; setCitation(sentence) }}>[{index + 1}]</button>}
        {' '}
      </span>)}
    </div>
    <dialog className="chat-source-dialog" ref={dialog} aria-labelledby={titleId}
      onClose={() => { setCitation(null); trigger.current?.focus() }}>
      <div className="chat-dialog-heading"><h3 id={titleId}>{t.evidence}</h3><button onClick={() => dialog.current?.close()}>{t.close}</button></div>
      {citation && <>
        <p lang={citation.status === 'flagged' ? '' : language}>{citation.text}</p>
        {citation.sources.map((source, index) => <blockquote key={index} lang=""><p>{source.quote}</p>
          <details><summary>{t.sourcePath}</summary><small>{source.source_path}</small></details>
        </blockquote>)}
      </>}
    </dialog>
  </>
}

export default function ExplanationView({ explanation }: { explanation: Explanation }) {
  const [level, setLevel] = useState<'brief' | 'standard' | 'original'>('brief')
  return <article className="chat-explanation" aria-label={t.selectedExplanation}>
    <p className="chat-eyebrow" lang={explanation.language}>{explanation.label}</p>
    <small>{explanation.registry_id} · {t.frenchExplanation}</small>
    {/* A title that failed the checks arrives empty (docs/api.md): the registry's own title stands in. */}
    <h3 lang={explanation.title.status === 'flagged' ? '' : explanation.language}>{explanation.title.text || explanation.official_title}</h3>
    {explanation.title.status === 'flagged' && !!explanation.title.text && <p>{t.flagged}</p>}
    <details className="chat-validation"><summary>{t.aboutExplanation}</summary>
      <div lang={explanation.language}><p>{explanation.scope}</p></div>
      <Sentences sentences={[explanation.title]} language={explanation.language} />
    </details>
    <p className="chat-safety" lang={explanation.language}>{explanation.safety_notice}</p>
    <div className="chat-options" aria-label={t.explanations}>
      {(['brief', 'standard', 'original'] as const).map((value) => <button key={value}
        aria-pressed={level === value} onClick={() => setLevel(value)}>{t[value]}</button>)}
    </div>
    {level !== 'original' && !!explanation.summary.text && <Sentences sentences={[explanation.summary]} language={explanation.language} />}
    <div className="chat-explanation-sections">
      {explanation.sections.map((section, index) => <details className="chat-reading-section" key={index}>
        <summary lang={explanation.language}>{section.heading}</summary>
        {level === 'original' ? section.original.map((source, i) => <blockquote lang="" key={i}>
          <p>{source.quote}</p><small>{source.source_path}</small>
        </blockquote>) : section[level].length ? <Sentences sentences={section[level]} language={explanation.language} />
          : <p>{t.unavailableBrief}</p>}
      </details>)}
    </div>
  </article>
}
