import { useEffect, useRef, useState, type FormEvent } from 'react'
import { startAssistantSearch, type AssistantOutcome, type AssistantReply } from '../../api/client'
import TransparencyWarning from './TransparencyWarning'
import AssistantAnswer from './AssistantAnswer'
import { chatText as t } from './content'

type Stage = 'loading' | 'warning' | 'results' | 'error'

export default function ResearchTurn({ question, initialRequest }: {
  question: string; initialRequest: Promise<AssistantOutcome>
}) {
  const [stage, setStage] = useState<Stage>('loading')
  const [reply, setReply] = useState<AssistantReply | null>(null)
  const [country, setCountry] = useState('')
  const [searchQuestion, setSearchQuestion] = useState(question)
  const [appliedCountry, setAppliedCountry] = useState<string | undefined>()
  const request = useRef(0)
  const response = useRef<HTMLDivElement>(null)
  useEffect(() => { response.current?.focus() }, [stage])
  useEffect(() => {
    let active = true
    void initialRequest.then((result) => {
      if (!active || request.current) return
      if (result.error) setStage('error')
      else { setReply(result.reply); setStage(result.reply.status === 'answered' ? 'warning' : 'results') }
    })
    return () => { active = false }
  }, [initialRequest])

  async function search(nextQuestion: string, nextCountry?: string) {
    const current = ++request.current
    setSearchQuestion(nextQuestion)
    setAppliedCountry(nextCountry)
    setStage('loading')
    setReply(null)
    const result = await startAssistantSearch(nextQuestion, nextCountry)
    if (current !== request.current) return
    if (result.error) setStage('error')
    else { setReply(result.reply); setStage(result.reply.status === 'answered' ? 'warning' : 'results') }
  }
  function submitCountry(event: FormEvent) {
    event.preventDefault()
    if (country.trim()) void search(searchQuestion, country.trim())
  }

  return <article className="chat-turn">
    <div className="chat-message chat-message--user"><strong>{t.you}</strong><p>{question}</p></div>
    <div ref={response} tabIndex={-1} className="chat-message chat-message--guide">
      <p className="chat-eyebrow">{t.guide}</p>
      {stage === 'loading' && <p role="status">{t.loading}</p>}
      {stage === 'error' && <div role="alert"><p>{t.failed}</p><button onClick={() => void search(searchQuestion, appliedCountry)}>{t.retry}</button></div>}
      {stage === 'warning' && <TransparencyWarning onConfirm={() => setStage('results')} />}
      {stage === 'results' && reply && <>
        {reply.status === 'needs_clarification' ? <>
          <p>{reply.notice}</p><p>{reply.clarification?.question}</p>
          <form className="chat-country" onSubmit={submitCountry}>
            <label>{t.countryLabel}<input value={country} maxLength={100} onChange={(event) => setCountry(event.target.value)} /></label>
            <button className="chat-primary" disabled={!country.trim()}>{t.countrySubmit}</button>
          </form>
          <button className="chat-link" onClick={() => void search('Diabetes research')}>{t.countrySkip}</button>
        </> : <AssistantAnswer reply={reply} country={appliedCountry} />}
      </>}
    </div>
  </article>
}
