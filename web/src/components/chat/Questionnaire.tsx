import { useEffect, useRef, useState } from 'react'
import { chatText as t, type ResearchContext } from './content'

export default function Questionnaire({ onComplete, onSkip }: {
  onComplete: (context: ResearchContext) => void
  onSkip: () => void
}) {
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [step, setStep] = useState(0)
  const question = t.questions[step]
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus() }, [step])
  function choose(value: string) {
    const next = { ...answers, [question.key]: value }
    if (step === 2) {
      onComplete({ disease: 'Diabetes', diabetes_type: next.diabetes_type,
        research_interest: next.research_interest, geographic_scope: next.geographic_scope,
        explanation_level: 'simple' })
    } else { setAnswers(next); setStep(step + 1) }
  }
  return (
    <section className="chat-card" aria-label={question.title}>
      <p className="chat-eyebrow" role="status">{t.progress(step + 1)}</p>
      <h3 ref={heading} tabIndex={-1}>{question.title}</h3>
      <div className="chat-options" key={step}>
        {question.options.map((option) => <button key={option.value} type="button" onClick={() => choose(option.value)}>{option.label}</button>)}
      </div>
      <button className="chat-link" onClick={onSkip}>{t.skip}</button>
    </section>
  )
}
