import { frenchRegistryDate } from '../../i18n/registry-date'
import { useEffect, useRef, type ReactNode } from 'react'
import type { StudyCard } from '../../api/client'
import ui from './approved-copy.json'
import StudyIcon from './StudyIcon'
import { cardHeadings } from './card-fr'
import { detailText as copy } from './fr'
import { detailText as englishCopy } from './en'
import DetailTile, { DetailTileGroup } from './DetailTile'
import { resultsNumbers, resultsParagraphs } from './results-text'
import './results-dialog.css'

function Text({ children }: { children: string }) {
  return <p className="study-card__text">{children}</p>
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <details className="section-accordion"><summary>{title}<StudyIcon name="plus" /></summary><div>{children}</div></details>
}

function updateScrollEdges(element: HTMLDialogElement, scroll: HTMLDivElement) {
  element.dataset.scrolled = String(scroll.scrollTop > 1)
  element.dataset.more = String(scroll.scrollHeight - scroll.clientHeight - scroll.scrollTop > 2)
}

/** Display API text verbatim; missing fields never become invented patient advice. */
export default function StudyCardView({ card, registryUrl, nctId, asOf, locale = 'fr' }: {
  card: StudyCard
  registryUrl?: string | null
  nctId?: string | null
  asOf?: string | null
  locale?: 'en' | 'fr'
}) {
  const sourceCopy = locale === 'en' ? englishCopy : copy
  const dialog = useRef<HTMLDialogElement>(null)
  const dialogScroll = useRef<HTMLDivElement>(null)
  const dialogBody = useRef<HTMLDivElement>(null)
  const h = card.registry.has_results ? cardHeadings.withResults : cardHeadings.withoutResults
  const has = (text: string | undefined) => !!text?.trim()
  const short = card.registry.has_results ? card.results?.short ?? '' : ''
  const detailed = card.registry.has_results ? card.results?.detailed ?? '' : ''
  const steps = card.participation_steps.filter(has)
  const questions = card.ask_doctor.filter(has)

  useEffect(() => {
    const element = dialog.current
    const unlock = () => { document.body.style.overflow = previousOverflow }
    const previousOverflow = document.body.style.overflow
    element?.addEventListener('close', unlock)
    return () => { element?.removeEventListener('close', unlock); unlock() }
  }, [])

  useEffect(() => {
    const element = dialog.current
    const scroll = dialogScroll.current
    const body = dialogBody.current
    if (!element || !scroll || !body) return
    const update = () => updateScrollEdges(element, scroll)
    const observer = new ResizeObserver(update)
    observer.observe(scroll)
    observer.observe(body)
    scroll.addEventListener('scroll', update, { passive: true })
    return () => { observer.disconnect(); scroll.removeEventListener('scroll', update) }
  }, [])

  return (
    <div className="study-card" lang="fr">
      {(has(short) || has(detailed)) && <section className="study-card__results">
        <h2>{cardHeadings.withResults.results}</h2>
        {has(short) && <Text>{short}</Text>}
        {has(detailed) && <button type="button" onClick={() => {
          dialog.current?.showModal()
          dialog.current?.querySelector('h2')?.focus({ preventScroll: true })
          if (dialog.current && dialogScroll.current) {
            dialogScroll.current.scrollTop = 0
            updateScrollEdges(dialog.current, dialogScroll.current)
          }
          document.body.style.overflow = 'hidden'
        }}>{cardHeadings.withResults.resultsDetailed}</button>}
      </section>}
      {card.registry.has_results && card.meta.origin === 'generated' && !has(short) && !has(detailed) && <p>{copy.resultsWithheld}</p>}
      <DetailTileGroup initialSection={null}>
        {(has(card.summary) || has(card.explain)) && <DetailTile title={ui.tileTest} icon="flask" tone="yellow">{has(card.summary) && <Text>{card.summary}</Text>}{has(card.explain) && <details className="more"><summary>{ui.more}<StudyIcon name="plus" /></summary><Text>{card.explain}</Text></details>}</DetailTile>}
        {has(card.participation) && <DetailTile title={ui.tileParticipationMe} icon="clock" tone="purple">
          {has(card.participation) && <Text>{card.participation}</Text>}
        </DetailTile>}
        {/* The card API has no cost field; omit that tile instead of supplying advice. */}
        {steps.length > 0 && <DetailTile title={ui.tileExpected} icon="clock" tone="green"><ol className="study-card__list">{steps.map((step, i) => <li key={i}>{step}</li>)}</ol></DetailTile>}
      </DetailTileGroup>
      <div className="study-detail__accordions study-rest">
        {has(card.who) && <Section title={h.who}><Text>{card.who}</Text></Section>}
        {has(card.where_text) && <Section title={h.where}><Text>{card.where_text}</Text></Section>}
        {has(card.why) && <Section title={h.why}><Text>{card.why}</Text></Section>}
        {questions.length > 0 && <Section title={h.askDoctor}><ul className="study-card__list">{questions.map((question, i) => <li key={i}>{question}</li>)}</ul></Section>}
      </div>
      <dialog ref={dialog} className="study-card__dialog dialog" aria-labelledby="study-card-results-title" onClick={(event) => {
        if (event.target === event.currentTarget) {
          const bounds = event.currentTarget.getBoundingClientRect()
          if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) event.currentTarget.close()
        }
      }}>
        <div ref={dialogScroll} className="study-card__dialog-scroll">
          <div className="study-card__dialog-heading"><h2 id="study-card-results-title" tabIndex={-1}>{cardHeadings.withResults.resultsDetailed}</h2>
            <button type="button" aria-label={ui.close} onClick={() => dialog.current?.close()}><StudyIcon name="close" /></button>
          </div>
          <div ref={dialogBody} className="study-card__dialog-body">
            {resultsParagraphs(detailed).map((paragraph, index) => <p key={index}>
              {resultsNumbers(paragraph).map((part, partIndex) => partIndex % 2
                ? <strong className="study-card__number" key={partIndex}>{part}</strong>
                : part)}
            </p>)}
            {has(detailed) && asOf && registryUrl && /^https?:\/\//i.test(registryUrl) && (
              <div className="study-card__dialog-provenance" lang={locale}>
                <p className="study-card__dialog-fetched">
                  {sourceCopy.fetched}{locale === 'fr' ? '\u00a0: ' : ': '}<time dateTime={asOf}>{locale === 'fr' ? frenchRegistryDate(asOf) : asOf.replace('T', ' ').replace(/Z$/, ' UTC')}</time>
                </p>
                <a className="study-card__dialog-source" href={registryUrl} target="_blank" rel="noopener noreferrer" lang={locale}>
                  {sourceCopy.registrySource}{nctId ? ` (${nctId})` : ''}
                </a>
              </div>
            )}
          </div>
        </div>
      </dialog>
    </div>
  )
}
