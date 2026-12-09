import { useRef, useState } from 'react'
import HomeHero, { type HomeSearchProps } from './HomeHero'
import copy from './home-copy.json'
import { icon, mark } from './home-icons'
import './HomeSearch.css'

// Match the reference's French typography without changing its wording.
const fr = (text: string) => text.replace(/[ \t\u00a0\u202f]*([?!:;»])/g, '\u00a0$1').replace(/«[ \t\u00a0\u202f]*/g, '«\u00a0')
const c = copy.copy
const s = copy.search
const ui = copy.controls
const view = copy.interface
function Icon({ name }: { name: string }) {
  return <span className="home-icon" dangerouslySetInnerHTML={{ __html: icon(name) }} />
}
function Mark() {
  return <span className="home-mark" dangerouslySetInnerHTML={{ __html: mark }} />
}
type Phrase = typeof copy.previews[number]['summary']
function SourcePhrase({ phrase, id }: { phrase: Phrase; id: string }) {
  const [open, setOpen] = useState(false)
  return <div className="home-card-phrase">
    <p>{fr(phrase.text)}</p>
    <button type="button" className="home-card-source" aria-expanded={open} aria-controls={id}
      onClick={() => setOpen(!open)}>{fr(open ? s.sourceHide : s.sourceButton)}</button>
    <div className="home-card-evidence" id={id} hidden={!open}>
      <p>{s.sourceNote}</p>
      {phrase.original.map((source, i) => <div key={i}>
        <p className="home-source-label">{(copy.sourceLabels as Record<string, string>)[source.source_path] ?? source.source_path}</p>
        <blockquote lang="en">{source.quote}</blockquote>
      </div>)}
    </div>
  </div>
}

export default function HomeSearch(props: HomeSearchProps) {
  const { hasActiveResults, setConditionsModalOpen } = props
  const aboutRef = useRef<HTMLDialogElement>(null)
  return <>
    <HomeHero {...props} />
    <div className="home-search" data-landing={!hasActiveResults}>
    <div className="home-body">
      {!hasActiveResults && <section className="home-preview-section" aria-labelledby="home-preview-title">
        <div className="home-section-heading"><div><span className="home-eyebrow">{c.previewEyebrow}</span><h2 id="home-preview-title">{c.previewTitle}</h2></div><span className="home-round-seal"><Icon name="leaf" /></span></div>
        <div className="home-study-list">{copy.previews.map(study => <article key={study.id} className={`home-study-card ${study.observation ? 'home-sage' : 'home-lavender'}`}>
          <div className="home-study-meta"><Icon name={study.observation ? 'leaf' : 'study'} />{study.observation ? c.etiquette_observation : c.etiquette_traitement}</div>
          <h3>{fr(study.title.text)}</h3>
          <SourcePhrase phrase={study.summary} id={`home-${study.id}-summary`} />
          <dl className="home-card-fields">
            <div><dt>{s.fieldDisease}</dt><dd>{s.diseaseType2}</dd></div>
            <div><dt>{study.observation ? s.fieldTestedObservation : s.fieldTestedTreatment}</dt><dd><SourcePhrase phrase={study.tested} id={`home-${study.id}-tested`} /></dd></div>
            <div><dt>{s.fieldStatus}</dt><dd>{s.statusRecruiting}</dd></div>
          </dl>
          <div className="home-study-bottom"><span><Icon name="pin" />{study.place}</span><a className="home-card-open" href={`/studies/${study.id}`} aria-label={fr(view.studyOpenAria.replace('{title}', study.title.text))}><Icon name="arrow" /></a></div>
        </article>)}</div>
        <button type="button" className="home-link-button" onClick={() => setConditionsModalOpen(true)}>{ui.otherDiseases}<Icon name="arrow" /></button>
      </section>}
    </div>
    {!hasActiveResults && <footer className="home-footer"><span><Mark />{view.footerStep}</span><button type="button" onClick={() => aboutRef.current?.showModal()}>{ui.aboutPrivacy}</button><small>{view.medicalNotice}</small></footer>}
    <dialog className="home-dialog" ref={aboutRef} aria-labelledby="home-about-title" onClick={event => { if (event.target === event.currentTarget) aboutRef.current?.close() }}>
      <div className="home-dialog-heading"><h2 id="home-about-title">{c.aboutTitle}</h2><button type="button" aria-label={ui.close} onClick={() => aboutRef.current?.close()}><Icon name="close" /></button></div>
      <p>{c.aboutBody}</p><p>{c.memoryBody}</p><p>{c.dataBody}</p><p>{fr(s.searchDisclaimer)}</p>
    </dialog>
  </div>
  </>
}
