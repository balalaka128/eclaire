import { useState } from 'react'
import type { StudyCard, StudyDetail } from '../../api/client'
import ui from './approved-copy.json'
import StudyIcon from './StudyIcon'
import type { SavedStudy } from './useNotebook'
import { detailText as frenchText } from './fr'
import { detailText as englishText } from './en'

export default function PrepareStudy({ card, study, onRead, back, active, currentStudy, savedStudies, onRemove, locale }: {
  card: StudyCard | null; study: StudyDetail['study']; onRead: () => void; back: string; active: boolean
  currentStudy: SavedStudy; savedStudies: SavedStudy[]; onRemove: (id: string) => void; locale: 'fr' | 'en'
}) {
  const [stamps, setStamps] = useState([true, false, false, false])
  const [questions, setQuestions] = useState(() => card?.ask_doctor.filter(q => q.trim()) ?? [])
  const [newQuestion, setNewQuestion] = useState('')
  const [checked, setChecked] = useState<string[]>([])
  const id = study.nct_id ?? ''
  const closed = ['COMPLETED', 'TERMINATED', 'WITHDRAWN', 'SUSPENDED', 'ACTIVE_NOT_RECRUITING'].includes(study.overall_status ?? '')
  const letter = (closed ? ui.emailClosed : ui.email).replaceAll('{id}', id)
  const text = locale === 'en' ? englishText : frenchText
  const items = savedStudies.some(item => item.id === currentStudy.id) ? savedStudies : [currentStudy, ...savedStudies]
  if (!active) return null
  return <div className="prepare">
    <section className="prepare-heading"><span className="eyebrow">{ui.prepareStep}</span><h1>{ui.prepareTitleMe}</h1><p>{ui.prepareIntro}</p><span className="completion-seal"><StudyIcon name="book" /></span></section>
    <section className="passport"><div className="section-label">{ui.prepareVisitMe}<span>{stamps.filter(Boolean).length}/4</span></div>
      <div className="stamps">{ui.stampsMe.map((label, i) => <button key={label} className={`stamp ${stamps[i] ? 'stamped' : ''}`} aria-pressed={stamps[i]} onClick={() => setStamps(s => s.map((v, j) => j === i ? !v : v))}><span className="stamp-symbol"><StudyIcon name={stamps[i] ? 'check' : ['book', 'chat', 'print', 'mail'][i]} /></span><span>{label}</span></button>)}</div>
      {stamps.every(Boolean) && <div className="completion complete" role="status"><h2>{ui.completeTitle}</h2></div>}
    </section>
    <section className="prepare-block">
      <div className="section-heading"><div><span className="eyebrow">{ui.inNotebook}</span><h2>{text.notebookCount(items.length)}</h2></div></div>
      {items.map(item => <div className="saved-study" key={item.id}>
        <span>{item.id}</span><h3>{item.title}</h3>
        {item.id === currentStudy.id
          ? <button className="link-button" onClick={onRead}>{ui.readStudy}<StudyIcon name="arrow" /></button>
          : <a className="link-button" href={`/studies/${encodeURIComponent(item.id)}`}>{ui.readStudy}<StudyIcon name="arrow" /></a>}
        {savedStudies.some(saved => saved.id === item.id) && <button className="link-button" aria-label={text.removeStudyAria(item.title)} onClick={() => onRemove(item.id)}>{text.removeStudy}</button>}
      </div>)}
    </section>
    <section className="prepare-block questions-block"><span className="eyebrow">{ui.questionsEyebrow}</span><h2>{ui.questionsTitleMe}</h2><div className="questions-list">{questions.map((q, i) => <div className="doctor-question" key={`${i}-${q}`}><label><input type="checkbox" checked={checked.includes(q)} onChange={() => setChecked(v => v.includes(q) ? v.filter(x => x !== q) : [...v, q])} /><span>{q}</span></label><button className="icon-button" aria-label={ui.removeQuestionAria} onClick={() => setQuestions(v => v.filter((_, j) => i !== j))}><StudyIcon name="close" /></button></div>)}</div>
      <form className="composer" onSubmit={e => { e.preventDefault(); if (newQuestion.trim()) { setQuestions(v => [...v, newQuestion.trim()]); setNewQuestion('') } }}><input aria-label={ui.addQuestion} placeholder={ui.newQuestionPlaceholder} maxLength={300} value={newQuestion} onChange={e => setNewQuestion(e.target.value)} /><button className="send" aria-label={ui.addQuestion}><StudyIcon name="plus" /></button></form>
    </section>
    <section className="prepare-block letter-block"><div className="section-heading"><div><span className="eyebrow">{ui.letterEyebrow}</span><h2>{ui.letterTitle}</h2></div><StudyIcon name="mail" /></div><details className="letter" open><summary>{id}<StudyIcon name="plus" /></summary><div className="letter-text">{letter}</div><div className="letter-copy"><button className="secondary" onClick={() => navigator.clipboard?.writeText(letter)}><StudyIcon name="copy" />{ui.copy}</button></div>{study.registry_url && <div className="letter-actions"><a className="secondary" href={study.registry_url} target="_blank" rel="noopener noreferrer">{ui.seeContacts}<StudyIcon name="external" /></a></div>}</details></section>
    <p className="small-note">{card?.meta.safety_notice}</p>
    <section className="print-card coral"><span className="little-stamp"><StudyIcon name="print" /></span><h2>{ui.printTitle}</h2><p>{ui.printBody}</p><button className="primary" onClick={() => window.print()}>{ui.printDoctorMe}<StudyIcon name="arrow" /></button></section><div className="closing-note"><p>{ui.closing}</p></div><a className="link-button" href={back}><StudyIcon name="back" />{ui.backStudies}</a>
  </div>
}
