import { frenchRegistryDate } from '../i18n/registry-date'
import { cleanInterventions, frenchCountry, frenchAge, frenchSex } from '../i18n/registry-fr'
import { useEffect, useState, type FormEvent } from 'react'
import { getStudy, getExplanation, getCard, type Explanation, type StudyCard, type StudyDetail } from '../api/client'
import Navbar from '../components/Navbar'
import StepProgress from '../components/StepProgress'
import StudyLocations from '../components/study-locations/StudyLocations'
import { frenchText as locationCopy } from '../components/study-locations/fr'
import { en } from '../i18n/en'
import { fr } from '../i18n/fr'
import DetailTile, { DetailIcon, DetailTileGroup } from '../components/study-detail/DetailTile'
import StudyCardView from '../components/study-detail/StudyCardView'
import StudyTypeBanner from '../components/study-detail/StudyTypeBanner'
import { detailText as enCopy } from '../components/study-detail/en'
import { detailText as frCopy } from '../components/study-detail/fr'
import ExplanationSection, { ExplainedSentence, type ReadingLevel } from '../components/study-detail/ExplanationSection'
import PrepareStudy from '../components/study-detail/PrepareStudy'
import { useNotebook } from '../components/study-detail/useNotebook'
import StudyIcon from '../components/study-detail/StudyIcon'
import ui from '../components/study-detail/approved-copy.json'
import './StudyDetailPage.css'


export default function StudyDetailPage({ registryId }: { registryId: string }) {
  const params = new URLSearchParams(window.location.search)
  const lang = params.get('lang') || 'fr'
  const copy = lang === 'en' ? enCopy : frCopy
  const i18n = lang === 'en' ? en : fr
  const country = params.get('country')?.trim() || undefined
  const returnTo = params.get('returnTo')
  const back = returnTo?.startsWith('/?') ? returnTo : '/'
  const [selectedCountry, setSelectedCountry] = useState(country ?? '')
  const [detail, setDetail] = useState<StudyDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [explanation, setExplanation] = useState<Explanation | null>(null)
  const [explanationState, setExplanationState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading')
  const [card, setCard] = useState<StudyCard | null>(null)
  const [cardState, setCardState] = useState<'loading' | 'ready' | 'none'>('loading')
  const [accepted, setAccepted] = useState(false)
  const [preparing, setPreparing] = useState(params.get('view') === 'prepare')
  const notebook = useNotebook()
  const saved = notebook.studies.some(study => study.id === registryId)
  const [listening, setListening] = useState(false)
  const [level, setLevel] = useState<ReadingLevel>('brief')

  useEffect(() => {
    let current = true
    const cardRequest = getCard(registryId).then((value) => {
      if (current) { setCard(value); setCardState(value ? 'ready' : 'none') }
      return value
    }).catch(() => {
      if (current) { setCard(null); setCardState('none') }
      return null
    })
    const studyRequest = getStudy(registryId, country).then((result) => {
      if (current) setDetail(result)
      return result
    }).catch(() => {
      if (current) setFailed(true)
      return null
    }).finally(() => {
      if (current) setLoading(false)
    })
    Promise.all([cardRequest, studyRequest]).then(([loadedCard, result]) => {
      if (!current || !result || loadedCard?.meta.content_hash === result.study.content_hash) return
      getExplanation(registryId).then((value) => {
        if (current) { setExplanation(value); setExplanationState(value ? 'ready' : 'missing') }
      }).catch(() => { if (current) setExplanationState('error') })
    })
    return () => { current = false }
  }, [registryId, country, attempt])

  useEffect(() => {
    try { sessionStorage.setItem('eclaire-current-study', window.location.pathname) } catch { /* Storage may be disabled. */ }
    return () => window.speechSynthesis?.cancel()
  }, [])

  useEffect(() => {
    const onPopState = () => setPreparing(new URLSearchParams(window.location.search).get('view') === 'prepare')
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  function showPrepare(value: boolean) {
    if (value === preparing) return
    setPreparing(value)
    const query = new URLSearchParams(window.location.search)
    if (value) query.set('view', 'prepare')
    else query.delete('view')
    window.history.pushState(null, '', `${window.location.pathname}?${query}`)
    window.scrollTo({ top: 0 })
  }

  function retry() {
    setLoading(true)
    setFailed(false)
    setAccepted(false)
    setExplanation(null)
    setExplanationState('loading')
    setCard(null)
    setCardState('loading')
    setAttempt((value) => value + 1)
  }

  function changeCountry(event: FormEvent) {
    event.preventDefault()
    const query = new URLSearchParams(window.location.search)
    if (selectedCountry.trim()) query.set('country', selectedCountry.trim())
    else query.delete('country')
    query.set('section', 'locations')
    window.location.assign(`${window.location.pathname}?${query}`)
  }

  const study = detail?.study
  const currentStudy = { id: registryId, title: card?.title_patient || study?.brief_title || study?.official_title || '' }
  const interventions = lang === 'en' ? study?.interventions ?? [] : cleanInterventions(study?.interventions ?? [])
  const modeReady = cardState !== 'loading'
  const cardMode = !!card && !!study && card.meta.content_hash === study.content_hash
  const showDate = (value: { date: string | null; type: string | null } | null | undefined) =>
    value?.date ? `${value.date}${value.type === 'ESTIMATED' ? ` (${copy.estimated})` : ''}` : copy.unknown
  const currentExplanation = !cardMode && explanation && explanation.content_hash === study?.content_hash ? explanation : null
  const visibleExplanation = accepted ? currentExplanation : null
  const sections = visibleExplanation?.sections ?? []
  const findSection = (pattern: RegExp) => sections.find((section) => pattern.test(section.heading))
  const overviewSection = findSection(/explique|projet|objectif/i)
  const participationSection = findSection(/participation|attend|visite/i)
  const costSection = findSection(/coût|cout|frais|financ/i)
  const eligibilitySection = findSection(/pour qui|qui peut|éligib/i)
  const whySection = findSection(/pourquoi/i)
  const doctorSection = findSection(/demander|médecin/i)
  const mapped = new Set([overviewSection, participationSection, costSection, eligibilitySection, whySection, doctorSection])
  const renderExplanation = (section: typeof overviewSection) => section && visibleExplanation
    ? <ExplanationSection section={section} level={level} language={visibleExplanation.language} /> : null

  return (
    <>
      <Navbar />
      {(loading || failed || study) && <StepProgress
        currentStep={preparing ? 4 : 3}
        lang={lang === 'en' ? 'en' : 'fr'}
        onStepClick={(stepId) => {
          if (stepId === 1) {
            window.location.assign('/')
          } else if (stepId === 2) {
            window.location.assign(back)
          } else if (stepId === 3) {
            showPrepare(false)
          } else if (stepId === 4) {
            showPrepare(true)
          }
        }}
      />}
      <main className="study-detail" lang={lang}>
        {!preparing && (loading || failed || study) && <div className="study-toolbar"><a className="back-button" href={back}><StudyIcon name="back" />{copy.back}</a><span>{registryId}</span></div>}
        {loading ? <p role="status">{copy.loading}</p> : failed ? (
          <div role="alert"><p>{copy.failed}</p><button onClick={retry}>{copy.retry}</button></div>
        ) : !study || !detail ? <section className="study-missing"><h1>{copy.missing}</h1><p>{ui.studyMissing}</p><a className="primary" href={back}>{ui.returnSearch}</a></section> : (
          <>
            <div hidden={!preparing}><PrepareStudy active={preparing} key={cardMode ? "card" : "registry"} card={cardMode ? card : null} study={study} back={back} onRead={() => showPrepare(false)} currentStudy={currentStudy} savedStudies={notebook.studies} onRemove={notebook.remove} locale={lang === 'en' ? 'en' : 'fr'} /></div>
            <div hidden={preparing}>
            <header className="study-detail__header study-heading">
              <span className="eyebrow">{copy.step}</span>
              <h1 lang={cardMode ? 'fr' : visibleExplanation?.title.status === 'validated' ? visibleExplanation.language : ''}>
                {cardMode && card ? card.title_patient : visibleExplanation?.title.status === 'validated' ? visibleExplanation.title.text : study.brief_title || study.official_title || registryId}
              </h1>
              <details className="study-detail__original-title title-source"><summary>{copy.originalTitle}</summary>
                <p lang="">{study.official_title || study.brief_title || registryId}</p>
              </details>
              {(country || study.locations?.length > 0) && <p className="study-detail__place"><DetailIcon name="pin" /><span>{[(country && study.locations?.find((site) => site.country?.trim().toLowerCase() === country.toLowerCase()) || study.locations?.[0])?.city, lang === 'en' ? country || study.locations[0]?.country : frenchCountry(country || study.locations[0]?.country)].filter(Boolean).join(' · ')}</span></p>}
              <p className={`study-detail__status ${study.overall_status === 'COMPLETED' || study.overall_status === 'TERMINATED' ? 'is-ended' : ''}`}>{study.overall_status === 'COMPLETED' ? ui.completed.replace(' · résultats disponibles', cardMode && card?.registry.has_results ? ' · résultats disponibles' : '') : study.overall_status === 'TERMINATED' ? ui.terminated.replace(' · résultats disponibles', cardMode && card?.registry.has_results ? ' · résultats disponibles' : '') : study.overall_status === 'RECRUITING' ? ui.recruiting : study.overall_status === 'NOT_YET_RECRUITING' ? ui.notYetRecruiting : study.overall_status === 'ACTIVE_NOT_RECRUITING' ? locationCopy.statuses.ACTIVE_NOT_RECRUITING : study.overall_status}</p>
            </header>
            <StudyTypeBanner study={study} lang={lang === 'en' ? 'en' : 'fr'} />
            <div className="study-actions">
              {'speechSynthesis' in window && <button className="link-button" onClick={() => {
                if (listening) { window.speechSynthesis.cancel(); setListening(false); return }
                const utterance = new SpeechSynthesisUtterance(cardMode && card ? [card.title_patient, card.summary, card.participation, card.results?.short].filter(Boolean).join('. ') : study.brief_summary || study.brief_title || '')
                utterance.lang = cardMode ? 'fr-FR' : lang
                utterance.onend = () => setListening(false)
                utterance.onerror = () => setListening(false)
                window.speechSynthesis.speak(utterance); setListening(true)
              }}><StudyIcon name="sound" />{listening ? ui.stopListening : ui.listen}</button>}
              <button className="link-button" aria-pressed={saved} onClick={() => notebook.toggle(currentStudy)}><StudyIcon name={saved ? 'check' : 'plus'} />{saved ? ui.savedStudy : ui.saveStudy}</button>
            </div>
            {!modeReady && <p role="status">{copy.textLoading}</p>}
            {modeReady && cardMode && card && <>
              <StudyCardView card={card} registryUrl={study.registry_url} nctId={study.nct_id} asOf={study.as_of} locale={lang === 'en' ? 'en' : 'fr'} />
              <section className="detail-consent detail-consent--accepted" aria-label={card.meta.origin === 'generated' ? copy.cardGeneratedLabel : copy.cardLabel}>
                {card.meta.origin === 'generated' ? <>
                  <p className="study-detail__source-label">{copy.cardGeneratedLabel}</p><p>{copy.cardGeneratedProvenance}</p>
                  {card.meta.status === 'partially_validated' && <p>{copy.cardPartial}</p>}
                </> : <>
                  <p className="study-detail__source-label">{copy.cardLabel}</p><p>{copy.cardProvenance}</p>
                </>}
                <p lang="fr">{card.meta.safety_notice}</p>
              </section>

            </>}
            {modeReady && !cardMode && <>
            {explanationState === 'loading' && <p role="status">{copy.explanationLoading}</p>}
            {(explanationState === 'missing' || (explanationState === 'ready' && !currentExplanation)) && <p>{copy.explanationMissing}</p>}
            {explanationState === 'error' && <div role="alert"><p>{copy.explanationError}</p><button onClick={retry}>{copy.retry}</button></div>}
            {currentExplanation && !accepted && <section className="detail-consent" aria-label={copy.aiWarningTitle}>
              <h2>{copy.aiWarningTitle}</h2><p>{copy.aiWarning}</p>
              <button onClick={() => setAccepted(true)}>{copy.aiConfirm}</button>
            </section>}
            {visibleExplanation && <section className="detail-consent detail-consent--accepted" aria-label={copy.aiLabel}>
              <p className="study-detail__source-label">{copy.aiLabel}</p><p>{copy.explanationLanguage}</p>
              <div lang={visibleExplanation.language}><p>{visibleExplanation.label}</p><p>{visibleExplanation.safety_notice}</p><p>{visibleExplanation.scope}</p></div>
              <div className="detail-reading-levels">
                {(['brief', 'standard', 'original'] as const).map((value) => <button key={value} aria-pressed={level === value} onClick={() => setLevel(value)}>{copy.levels[value]}</button>)}
              </div>
              {level !== 'original' && <ExplainedSentence sentence={visibleExplanation.summary} language={visibleExplanation.language} />}
            </section>}
            </>}
            {!cardMode && <DetailTileGroup initialSection={params.get('section') === 'locations' ? 'green' : null}>
              <DetailTile title={copy.overview} icon="flask" tone="yellow">
                {renderExplanation(overviewSection)}
                <p className="study-detail__source-label">{copy.original}</p>
                <h3>{copy.summary}</h3>
                <p className="study-detail__original" lang="">{study.brief_summary || copy.noSummary}</p>
                <h3>{copy.interventions}</h3>
                {interventions.length ? <ul>{interventions.map((item, i) => <li lang="" key={i}>{item.name || copy.unknown}{item.type ? ` · ${item.type}` : ''}</li>)}</ul> : <p>{copy.noInterventions}</p>}
                {!!study.primary_outcomes.length && <><h3>{copy.objectives}</h3>
                  <ul>{study.primary_outcomes.map((item, i) => <li lang="" key={i}>{item.measure || copy.unknown}</li>)}</ul></>}
                <dl className="study-detail__facts">
                  <div><dt>{copy.status}</dt><dd lang="">{study.overall_status || copy.unknown}</dd></div>
                  <div><dt>{copy.phase}</dt><dd lang="">{study.phases.join(', ') || copy.unknown}</dd></div>
                  <div><dt>{copy.startDate}</dt><dd lang="">{showDate(study.start_date)}</dd></div>
                  <div><dt>{copy.completionDate}</dt><dd lang="">{showDate(study.completion_date)}</dd></div>
                  <div><dt>{copy.sponsor}</dt><dd lang="">{study.lead_sponsor?.name || copy.unknown}</dd></div>
                  {study.why_stopped && <div><dt>{copy.whyStopped}</dt><dd lang="">{study.why_stopped}</dd></div>}
                </dl>
              </DetailTile>
              <DetailTile title={copy.expected} icon="clock" tone="purple">
                {participationSection ? renderExplanation(participationSection) : <p>{copy.expectations}</p>}<p>{copy.eligibilityNotice}</p>
              </DetailTile>
              <DetailTile title={copy.costs} icon="wallet" tone="coral">{lang === "en" ? (costSection ? renderExplanation(costSection) : <p>{copy.costsNotice}</p>) : <><p>{ui.tileCostBody}</p><details className="more"><summary>{ui.more}<StudyIcon name="plus" /></summary><p>{ui.travelReimbursement}</p></details></>}</DetailTile>
              <DetailTile title={copy.locations} icon="pin" tone="green" expanded={params.get('section') === 'locations'}>
                <form className="study-detail__country" onSubmit={changeCountry}>
                  <label htmlFor="detail-country">{copy.country}</label>
                  <div><input id="detail-country" list="detail-countries" value={selectedCountry}
                    onChange={(event) => setSelectedCountry(event.target.value)}
                    placeholder={copy.countryPlaceholder} maxLength={100} />
                    <datalist id="detail-countries">{i18n.countrySuggestions.map((name) => <option key={name} value={name} />)}</datalist>
                    <button type="submit">{copy.showSites}</button>
                  </div>
                </form>
                <StudyLocations detail={detail} locale={lang === 'en' ? 'en' : 'fr'} embedded />
              </DetailTile>
            </DetailTileGroup>}
            <div className="study-detail__accordions">
              {cardMode && <>
                <details><summary>{copy.original}<span aria-hidden="true">+</span></summary>
                <p className="study-detail__source-label">{copy.original}</p>
                <h3>{copy.summary}</h3>
                <p className="study-detail__original" lang="">{study.brief_summary || copy.noSummary}</p>
                <h3>{copy.interventions}</h3>
                {interventions.length ? <ul>{interventions.map((item, i) => <li lang="" key={i}>{item.name || copy.unknown}{item.type ? ` · ${item.type}` : ''}</li>)}</ul> : <p>{copy.noInterventions}</p>}
                {!!study.primary_outcomes.length && <><h3>{copy.objectives}</h3>
                  <ul>{study.primary_outcomes.map((item, i) => <li lang="" key={i}>{item.measure || copy.unknown}</li>)}</ul></>}
                <dl className="study-detail__facts">
                  <div><dt>{copy.status}</dt><dd lang="">{study.overall_status || copy.unknown}</dd></div>
                  <div><dt>{copy.phase}</dt><dd lang="">{study.phases.join(', ') || copy.unknown}</dd></div>
                  <div><dt>{copy.startDate}</dt><dd lang="">{showDate(study.start_date)}</dd></div>
                  <div><dt>{copy.completionDate}</dt><dd lang="">{showDate(study.completion_date)}</dd></div>
                  <div><dt>{copy.sponsor}</dt><dd lang="">{study.lead_sponsor?.name || copy.unknown}</dd></div>
                  {study.why_stopped && <div><dt>{copy.whyStopped}</dt><dd lang="">{study.why_stopped}</dd></div>}
                </dl>
                </details>
                <details open={params.get('section') === 'locations'}><summary>{copy.locations}<span aria-hidden="true">+</span></summary>
                  <StudyLocations detail={detail} locale={lang === 'en' ? 'en' : 'fr'} embedded />
                </details>
              </>}
              <details><summary>{copy.who}<span aria-hidden="true">+</span></summary>
                {renderExplanation(eligibilitySection)}
                <p>{copy.eligibilityNotice}</p>
                <dl className="study-detail__facts">
                  <div><dt>{copy.minimumAge}</dt><dd lang="">{(lang === 'en' ? study.minimum_age : frenchAge(study.minimum_age)) || copy.unknown}</dd></div>
                  <div><dt>{copy.maximumAge}</dt><dd lang="">{(lang === 'en' ? study.maximum_age : frenchAge(study.maximum_age, true)) || copy.unknown}</dd></div>
                  <div><dt>{copy.sex}</dt><dd lang="">{(lang === 'en' ? study.sex : frenchSex(study.sex)) || copy.unknown}</dd></div>
                </dl>
                <p className="study-detail__source-label">{copy.original}</p>
                <p className="study-detail__original" lang="">{study.eligibility_criteria || copy.noCriteria}</p>
              </details>
              {!cardMode && <details><summary>{copy.why}<span aria-hidden="true">+</span></summary>{whySection ? renderExplanation(whySection) : <p>{copy.whyNotice}</p>}</details>}
              {!cardMode && <details><summary>{copy.doctor}<span aria-hidden="true">+</span></summary>
                {doctorSection ? renderExplanation(doctorSection) : <ul>{copy.doctorQuestions.map((question) => <li key={question}>{question}</li>)}</ul>}
              </details>}
              {sections.filter((section) => !mapped.has(section)).map((section, i) => <details key={i}>
                <summary lang={visibleExplanation?.language}>{section.heading}<span aria-hidden="true">+</span></summary>
                {renderExplanation(section)}
              </details>)}
            </div>
            <div className="next-stop blue"><span className="eyebrow">{ui.nextStep}</span><h2>{ui.nextTitleMe}</h2><p>{ui.nextBody}</p><button className="primary light-button" onClick={() => showPrepare(true)}>{ui.prepareButton}<StudyIcon name="arrow" /></button></div>
            <footer className="study-detail__provenance">
              <p>{study.nct_id || registryId} · {copy.fetched}{lang === 'en' ? ': ' : '\u00a0: '}{study.as_of ? <time dateTime={study.as_of}>{lang === 'en' ? study.as_of : frenchRegistryDate(study.as_of)}</time> : copy.unknown}</p>
              {study.registry_url && /^https?:\/\//i.test(study.registry_url) && <a href={study.registry_url} target="_blank" rel="noopener noreferrer">{copy.source} ↗</a>}
            </footer>
            </div>
          </>
        )}
      </main>
    </>
  )
}
