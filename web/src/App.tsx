import { useDialogKeyboard } from './components/useDialogKeyboard'
import SearchPreview from './components/home/SearchPreview'
import { splitStudies, stripTrailingCity } from './components/research/search-matching'
import { SEARCH_EXAMPLES } from './components/home/search-examples'
import { studiesFound, researchCardText } from './components/research/fr'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import Navbar from './components/Navbar'
import StepProgress from './components/StepProgress'
import StudyResultCard from './components/research/StudyResultCard'
import { fr } from './i18n/fr'
import { listStudies, type StudyFilters, type StudyPage } from './api/client'
// Verbatim preview fields from /api/v1/studies/{id}/card (2026-11-15).
import sampleStudies from './components/home/sample-studies.json'
import './App.css'
import './components/home/HomeSearch.css'

const PAGE_SIZE = 10
// Hidden for the demo, logic kept.
const SHOW_RESULT_FILTERS = false

type HelperMode = 'standard' | 'no-diagnosis' | 'relative'

export default function App() {
  const [initialParams] = useState(() => new URLSearchParams(window.location.search))
  const [initialFilters] = useState<StudyFilters>(() => {
    const keyword = initialParams.get('q')?.trim()
    const offset = Number(initialParams.get('offset'))
    return {
      q: keyword && keyword.length <= 200 ? keyword : undefined,
      country: initialParams.get('country') || undefined,
      phase: initialParams.get('phase') || undefined,
      recruiting_in_country: !!initialParams.get('country') && initialParams.get('recruiting_in_country') === 'true',
      limit: PAGE_SIZE,
      offset: Number.isSafeInteger(offset) && offset >= 0 ? offset : 0,
    }
  })

  const [question, setQuestion] = useState(initialParams.get('q') ?? '')
  const [emptySubmit, setEmptySubmit] = useState(false)
  const [mode, setMode] = useState<HelperMode>('standard')
  const [page, setPage] = useState<StudyPage | null>(null)
  const [country, setCountry] = useState(initialParams.get('country') ?? '')
  const [phase, setPhase] = useState(initialParams.get('phase') ?? '')
  const [recruitingOnly, setRecruitingOnly] = useState(initialParams.get('recruiting_in_country') === 'true')
  const [submittedFilters, setSubmittedFilters] = useState<StudyFilters>(initialFilters)
  const [loading, setLoading] = useState(!!initialFilters.q)
  const [failed, setFailed] = useState(false)
  const [previewVisible, setPreviewVisible] = useState(false)

  // Modals state
  const [infoModalOpen, setInfoModalOpen] = useState(false)
  const [glossaryModalOpen, setGlossaryModalOpen] = useState(false)
  const glossaryDialog = useDialogKeyboard(glossaryModalOpen, setGlossaryModalOpen)
  const [conditionsModalOpen, setConditionsModalOpen] = useState(false)

  const scrollToResultsPending = useRef(!!initialFilters.q)
  const latestRequest = useRef(0)
  const searchInputRef = useRef<HTMLInputElement>(null)

  // Subtitle and placeholder based on helper mode in French
  const helperSubtitle =
    mode === 'no-diagnosis'
      ? 'Pas besoin de terme médical : décrivez un symptôme en quelques mots.'
      : mode === 'relative'
        ? 'Écrivez le problème de santé de votre proche, en quelques mots.'
        : 'Décrivez votre situation avec vos propres mots.'

  const searchPlaceholder =
    mode === 'no-diagnosis'
      ? 'Ex. : crises convulsives…'
      : mode === 'relative'
        ? 'Ex. : mon fils épileptique…'
        : 'Ex. : migraine, épilepsie…'

  const toggleHelperMode = (nextMode: HelperMode) => {
    const updated = mode === nextMode ? 'standard' : nextMode
    setMode(updated)
    searchInputRef.current?.focus()
  }

  const clearSearch = () => {
    setQuestion('')
    setPreviewVisible(false)
    searchInputRef.current?.focus()
  }

  const executeSearch = async (filters: StudyFilters) => {
    const keyword = filters.q?.trim() ?? ''
    if (!keyword || keyword.length > 200) return
    const request = ++latestRequest.current
    const searchParams = new URLSearchParams()
    for (const key of ['q', 'country', 'phase', 'recruiting_in_country', 'offset'] as const) {
      const value = key === 'q' ? keyword : filters[key]
      if (value !== undefined) searchParams.set(key, String(value))
    }
    window.history.replaceState(null, '', `/?${searchParams}`)
    setSubmittedFilters({ ...filters, q: keyword })
    setLoading(true)
    setFailed(false)
    setPreviewVisible(true)

    try {
      const result = await listStudies({ ...filters, q: stripTrailingCity(keyword) })
      if (request === latestRequest.current) {
        setPage(result)
      }
    } catch {
      if (request === latestRequest.current) {
        setFailed(true)
      }
    } finally {
      if (request === latestRequest.current) {
        setLoading(false)
      }
    }
  }

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault()
    const query = question.trim()
    if (!query) {
      setEmptySubmit(true)
      searchInputRef.current?.focus()
      return
    }
    setEmptySubmit(false)
    const filters: StudyFilters = {
      q: query,
      country: country.trim() || undefined,
      phase: phase || undefined,
      recruiting_in_country: !!country.trim() && recruitingOnly,
      limit: PAGE_SIZE,
      offset: 0,
    }
    scrollToResultsPending.current = true
    void executeSearch(filters)
  }

  const applyQuickQuery = (query: string) => {
    setConditionsModalOpen(false)
    setQuestion(query)
    setEmptySubmit(false)
    const filters: StudyFilters = {
      q: query,
      country: country.trim() || undefined,
      phase: phase || undefined,
      recruiting_in_country: !!country.trim() && recruitingOnly,
      limit: PAGE_SIZE,
      offset: 0,
    }
    void executeSearch(filters)
    scrollToResultsPending.current = true
  }

  // Wait for the results heading and the closed modal to be committed to the DOM.
  useEffect(() => {
    if (!scrollToResultsPending.current) return
    const frame = requestAnimationFrame(() => {
      const section = document.getElementById('studies-section')
      if (!section) return
      if (!loading) scrollToResultsPending.current = false
      const header = document.querySelector('header.site-header')
      const position = header ? getComputedStyle(header).position : ''
      const headerOffset = header && (position === 'sticky' || position === 'fixed')
        ? header.getBoundingClientRect().height : 0
      window.scrollTo({
        top: window.scrollY + section.getBoundingClientRect().top - headerOffset - 16,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      })
    })
    return () => cancelAnimationFrame(frame)
  }, [submittedFilters, loading])

  // Initial load if query in URL
  useEffect(() => {
    if (!initialFilters.q) return
    const request = ++latestRequest.current
    listStudies({ ...initialFilters, q: stripTrailingCity(initialFilters.q) })
      .then((result) => {
        if (request === latestRequest.current) {
          setPage(result)
          setPreviewVisible(true)
        }
      })
      .catch(() => {
        if (request === latestRequest.current) setFailed(true)
      })
      .finally(() => {
        if (request === latestRequest.current) setLoading(false)
      })
  }, [initialFilters])

  function detailUrl(registryId: string) {
    const searchParams = new URLSearchParams()
    for (const [key, value] of Object.entries(submittedFilters)) {
      if (value !== undefined) searchParams.set(key, String(value))
    }
    const params = new URLSearchParams({ returnTo: `/?${searchParams}` })
    if (submittedFilters.country) params.set('country', submittedFilters.country)
    return `/studies/${encodeURIComponent(registryId)}?${params}`
  }

  const { exact, close } = splitStudies(page?.items ?? [], submittedFilters.q ?? '')
  const renderStudy = (study: StudyPage['items'][number], index: number) => (
    <StudyResultCard key={study.registry_id} study={study} position={(page?.offset ?? 0) + index + 1}
      country={submittedFilters.country} href={detailUrl(study.registry_id)}
      onSelect={() => { window.location.href = detailUrl(study.registry_id) }} />
  )

  // Active step calculation
  const hasActiveResults = !!submittedFilters.q || !!page
  const activeStep = hasActiveResults ? 2 : 1

  return (
    <div className="bg-cream text-forest font-sans antialiased selection:bg-forest selection:text-cream min-h-screen flex flex-col">
      {/* Minimalist Header */}
      <Navbar
        onOpenInfo={() => setInfoModalOpen(true)}
        onOpenGlossary={() => setGlossaryModalOpen(true)}
      />

      {/* Global User Journey Progress Bar */}
      <StepProgress
        currentStep={activeStep}
        lang="fr"
        onStepClick={(stepId) => {
          if (stepId === 1) {
            window.scrollTo({ top: 0, behavior: 'smooth' })
            searchInputRef.current?.focus()
          } else if (stepId === 2) {
            document.getElementById('studies-section')?.scrollIntoView({ behavior: 'smooth' })
          } else if (stepId === 3 || stepId === 4) {
            let selected: string | null = null
            try { selected = sessionStorage.getItem('eclaire-current-study') } catch { /* Storage may be disabled. */ }
            if (selected?.startsWith('/studies/')) {
              const target = new URL(selected, window.location.origin)
              if (stepId === 4) target.searchParams.set('view', 'prepare')
              else target.searchParams.delete('view')
              window.location.assign(target.pathname + target.search)
            } else {
              document.getElementById('studies-section')?.scrollIntoView({ behavior: 'smooth' })
              if (!hasActiveResults) searchInputRef.current?.focus()
            }
          }
        }}
      />

      {/* Main Content */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-5 sm:px-8 pb-20">

        {/* Main Centered Hero Card */}
        <section className="home-mobile-hero max-w-2xl mx-auto">
          <div className="bg-amberCard rounded-[28px] px-6 py-9 sm:px-12 sm:py-12 shadow-soft text-center relative overflow-hidden">
            {/* Top Pill Badge */}
            <div className="inline-flex items-center gap-2 bg-white/85 backdrop-blur-xs text-forest text-xs font-semibold px-3.5 py-1.5 rounded-full mb-5 shadow-2xs">
              <span aria-hidden="true">✨</span>
              <span>Recherche par IA</span>
              <span className="text-forest/35">•</span>
              <span>100% anonyme</span>
            </div>

            {/* Main Headline */}
            <h1 className="font-display font-extrabold text-3xl sm:text-[42px] leading-[1.15] tracking-tight text-forest mb-3">
              Trouver une étude clinique
            </h1>

            <p className="text-forest/85 text-sm sm:text-base max-w-md mx-auto mb-7 transition-all duration-200">
              {helperSubtitle}
            </p>

            {/* Inline Search Bar */}
            <form
              onSubmit={handleSearchSubmit}
              className="flex flex-col sm:flex-row items-stretch gap-2.5 max-w-xl mx-auto"
            >
              <div className="relative flex-1">
                <input
                  ref={searchInputRef}
                  type="text"
                  value={question}
                  onChange={(e) => { setQuestion(e.target.value); setEmptySubmit(false) }}
                  aria-describedby={emptySubmit ? 'empty-search-message' : undefined}
                  placeholder={searchPlaceholder}
                  className="w-full h-13 sm:h-14 pl-4 pr-10 rounded-2xl bg-white text-forest placeholder:text-forest/45 text-sm sm:text-base font-medium focus:outline-none focus:ring-2 focus:ring-forest/30 shadow-2xs transition-all"
                />
                {question.trim().length > 0 && (
                  <button
                    type="button"
                    onClick={clearSearch}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-forest/45 hover:text-forest p-1.5 cursor-pointer"
                    aria-label="Effacer la recherche"
                  >
                    ✕
                  </button>
                )}
              </div>
              <button
                type="submit"
                className="h-13 sm:h-14 px-7 rounded-2xl bg-forest hover:bg-forestHover active:scale-[0.99] text-cream font-semibold text-sm sm:text-base transition-all cursor-pointer shrink-0 flex items-center justify-center gap-2"
              >
                <span>Rechercher</span>
                <svg
                  className="w-4 h-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </button>
            </form>
            <p id="empty-search-message" aria-live="polite" className="text-sm mt-2">
              {emptySubmit ? 'Écrivez une maladie ou un symptôme pour lancer la recherche.' : ''}
            </p>

            {/* Helper Mode Toggle Links */}
            <div className="home-hero-links mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs sm:text-[13px] font-medium text-forest/85">
              <button
                type="button"
                onClick={() => toggleHelperMode('no-diagnosis')}
                className={`underline decoration-forest/35 underline-offset-4 hover:text-forest hover:decoration-forest transition-colors cursor-pointer ${
                  mode === 'no-diagnosis' ? 'font-bold text-forest' : ''
                }`}
              >
                Pas encore de diagnostic précis ?
              </button>
              <span className="text-forest/30 hidden sm:inline">•</span>
              <button
                type="button"
                onClick={() => toggleHelperMode('relative')}
                className={`underline decoration-forest/35 underline-offset-4 hover:text-forest hover:decoration-forest transition-colors cursor-pointer ${
                  mode === 'relative' ? 'font-bold text-forest' : ''
                }`}
              >
                Vous cherchez pour un proche ?
              </button>
              {mode !== 'standard' && (
                <button
                  type="button"
                  onClick={() => toggleHelperMode('standard')}
                  className="underline decoration-forest/50 underline-offset-4 text-forest font-semibold hover:opacity-80 transition-opacity cursor-pointer ml-1"
                >
                  Retour à la recherche standard
                </button>
              )}
            </div>

            {/* AI Match Preview Box */}
            {previewVisible && !loading && !failed && page && <SearchPreview page={page} query={submittedFilters.q ?? ''} onClose={() => setPreviewVisible(false)} />}
          </div>

          {/* Privacy Reassurance Line */}
          <div className="mt-4 flex items-center justify-center gap-2 text-center px-3 text-xs sm:text-[13px] text-mutedText">
            <svg
              className="w-4 h-4 text-forest/75 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
            <p>
              Pas besoin de nom ni de coordonnées. Vos réponses restent sur cet appareil et s'effacent quand
              vous fermez la page.
            </p>
          </div>
        </section>

        {/* Gentle Divider */}
        <div className="max-w-4xl mx-auto my-12 sm:my-16 border-t border-forest/10"></div>

        {/* Dynamic Section: Search Results OR Sample Study Cards */}
        <section id="studies-section" className="max-w-4xl mx-auto" style={hasActiveResults ? { minHeight: 'calc(100svh - 16px)' } : undefined}>
          {hasActiveResults ? (
            <div>
              {/* Results Heading */}
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-7">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-mutedText mb-1">
                    Études cliniques correspondantes
                  </p>
                  <h2 className="font-display font-bold text-2xl sm:text-[28px] text-forest tracking-tight">
                    {loading ? 'Recherche des études en cours…' : exact.length > 0 ? studiesFound(exact.length) : close.length > 0
                      ? <>Aucune étude sur «&nbsp;{submittedFilters.q?.trim()}&nbsp;» pour l’instant</>
                      : studiesFound(0)}
                  </h2>
                </div>
                {submittedFilters.q && (
                  <p className="text-xs text-mutedText">
                    Recherche : « {submittedFilters.q} »
                  </p>
                )}
              </div>

              {/* Filters toolbar */}
              {SHOW_RESULT_FILTERS && <div className="mb-6 p-4 bg-white/70 rounded-2xl border border-forest/10 flex flex-wrap items-center gap-4 text-xs">
                <div className="flex items-center gap-2">
                  <label htmlFor="country-select" className="font-semibold text-forest">
                    Pays :
                  </label>
                  <select
                    id="country-select"
                    value={country}
                    onChange={(e) => {
                      const nextCountry = e.target.value
                      setCountry(nextCountry)
                      void executeSearch({
                        ...submittedFilters,
                        country: nextCountry || undefined,
                        recruiting_in_country: !!nextCountry && recruitingOnly,
                        offset: 0,
                      })
                    }}
                    className="bg-cream border border-forest/20 rounded-lg px-2.5 py-1 text-forest"
                  >
                    <option value="">Tous les pays</option>
                    {fr.countrySuggestions.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <label htmlFor="phase-select" className="font-semibold text-forest">
                    Phase :
                  </label>
                  <select
                    id="phase-select"
                    value={phase}
                    onChange={(e) => {
                      const nextPhase = e.target.value
                      setPhase(nextPhase)
                      void executeSearch({
                        ...submittedFilters,
                        phase: nextPhase || undefined,
                        offset: 0,
                      })
                    }}
                    className="bg-cream border border-forest/20 rounded-lg px-2.5 py-1 text-forest"
                  >
                    <option value="">Toutes les phases</option>
                    {fr.phaseOptions.map(({ value, label }) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex items-center gap-1.5 cursor-pointer text-forest font-medium">
                  <input
                    type="checkbox"
                    checked={recruitingOnly}
                    disabled={!country.trim()}
                    onChange={(e) => {
                      const checked = e.target.checked
                      setRecruitingOnly(checked)
                      void executeSearch({
                        ...submittedFilters,
                        recruiting_in_country: !!country.trim() && checked,
                        offset: 0,
                      })
                    }}
                    className="rounded text-forest"
                  />
                  Uniquement les centres qui recrutent
                </label>
              </div>}

              {/* Status and Error handling */}
              {loading && (
                <div className="py-12 text-center text-forest/70 font-medium">
                  <span className="inline-block animate-spin mr-2">⏳</span> Recherche en cours dans les registres officiels…
                </div>
              )}

              {failed && (
                <div className="p-6 bg-amberCard/30 rounded-2xl border border-amberDot text-center my-4">
                  <p className="text-sm font-semibold text-forest mb-2">
                    Impossible de charger les études. Veuillez vérifier votre connexion et réessayer.
                  </p>
                  <button
                    onClick={() => void executeSearch(submittedFilters)}
                    className="px-4 py-2 bg-forest text-cream rounded-xl text-xs font-semibold hover:bg-forestHover"
                  >
                    Réessayer
                  </button>
                </div>
              )}

              {/* Empty state */}
              {!loading && page && page.items.length === 0 && (
                <div className="p-8 bg-white/80 rounded-2xl border border-forest/10 text-center my-4">
                  <p className="font-semibold text-forest mb-2">Aucune étude ne correspond à ces mots pour l’instant.</p>
                  <p className="text-sm text-mutedText mb-4">
                    Essayez le nom de la maladie, ou un seul symptôme en quelques mots. Par exemple :
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {SEARCH_EXAMPLES.map(example => <button key={example} type="button" onClick={() => applyQuickQuery(example)}
                      className="text-xs font-medium bg-white hover:bg-amberCard/40 border border-forest/10 px-3.5 py-2 rounded-full text-forest transition-colors cursor-pointer">{example}</button>)}
                  </div>
                </div>
              )}

              {/* Preserve registry order within each relevance group on this page. */}
              {!loading && page && page.items.length > 0 && <>
                {exact.length > 0 && <div className="grid grid-cols-1 md:grid-cols-2 gap-6" data-result-group="exact">
                  {exact.map(renderStudy)}
                </div>}
                {close.length > 0 && <section className="mt-8" aria-labelledby="close-results-title" data-result-group="close">
                  <h3 id="close-results-title" className="font-display font-bold text-xl mb-2">Proches de votre recherche</h3>
                  <p className="text-sm text-mutedText mb-5">Ces études ne citent pas exactement «&nbsp;{submittedFilters.q?.trim()}&nbsp;», mais elles en sont proches par le sens.</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">{close.map((study, index) => renderStudy(study, exact.length + index))}</div>
                </section>}
              </>}

              {/* Pagination */}
              {page && page.total > page.limit && (
                <nav
                  className="mt-8 pt-4 border-t border-forest/10 flex items-center justify-between"
                  aria-label="Pages de résultats"
                >
                  <button
                    type="button"
                    disabled={loading || page.offset === 0}
                    onClick={() =>
                      void executeSearch({
                        ...submittedFilters,
                        offset: Math.max(0, page.offset - page.limit),
                      })
                    }
                    className="px-4 py-2 rounded-xl bg-white border border-forest/15 text-xs font-semibold text-forest hover:bg-cream disabled:opacity-40 cursor-pointer"
                  >
                    Précédent
                  </button>
                  <span className="text-xs text-mutedText">
                    Page {Math.floor(page.offset / page.limit) + 1} sur{' '}
                    {Math.ceil(page.total / page.limit)}
                  </span>
                  <button
                    type="button"
                    disabled={loading || page.offset + page.limit >= page.total}
                    onClick={() =>
                      void executeSearch({
                        ...submittedFilters,
                        offset: page.offset + page.limit,
                      })
                    }
                    className="px-4 py-2 rounded-xl bg-white border border-forest/15 text-xs font-semibold text-forest hover:bg-cream disabled:opacity-40 cursor-pointer"
                  >
                    Suivant
                  </button>
                </nav>
              )}

              {/* Nadia's "À retenir" Caveat Box */}
              <div className="mt-10 p-5 sm:p-6 bg-sage/60 rounded-2xl border border-forest/10 flex items-start gap-4">
                <span className="text-xl">💡</span>
                <div className="text-xs sm:text-sm text-forest/90 leading-relaxed">
                  <strong className="block text-forest font-semibold mb-1">
                    À retenir
                  </strong>
                  Une étude clinique ne remplace pas votre suivi médical habituel. La participation
                  est toujours volontaire. Discutez de vos questions et de toute étude avec votre médecin
                  avant d'entreprendre des démarches.
                </div>
              </div>
            </div>
          ) : (
            <div>
              {/* Sample Study Cards Section Header */}
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-7">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-mutedText mb-1">
                    Deux vraies études
                  </p>
                  <h2 className="font-display font-bold text-2xl sm:text-[28px] text-forest tracking-tight">
                    À quoi ressemble une fiche
                  </h2>
                </div>
                <p className="text-xs text-mutedText">
                  Traduites des registres officiels en mots simples
                </p>
              </div>

              {/* Side-by-Side Study Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {sampleStudies.map((study, index) => (
                  <article
                    key={study.nct_id}
                    onClick={() => { window.location.href = detailUrl(study.nct_id) }}
                    className={`group ${study.study_type === 'OBSERVATIONAL' ? 'bg-lavender' : 'bg-sage'} rounded-[22px] p-6 sm:p-7 flex flex-col justify-between min-h-[250px] transition-all duration-300 hover:-translate-y-1 hover:shadow-cardHover cursor-pointer text-left relative overflow-hidden`}
                  >
                    <div>
                      {/* Meta Bar */}
                      <div className="flex items-center justify-between mb-3.5">
                        <div className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider uppercase text-forest/85">
                          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d={study.study_type === 'OBSERVATIONAL' ? 'M20 3C9 2 3 7 5 14s14 7 15-11ZM4 21 16 8' : 'M9 3h6m-5 0v6l-6 9a2 2 0 0 0 2 3h12a2 2 0 0 0 2-3l-6-9V3M7 15h10'} />
                          </svg>
                          {study.study_type && <span>{study.study_type === 'OBSERVATIONAL' ? researchCardText.observation : researchCardText.treatment}</span>}
                          <span className="text-forest/35 ml-0.5">·</span>
                          <span className="text-[11px] font-semibold text-forest/60 normal-case tracking-normal">
                            {study.nct_id}
                          </span>
                        </div>
                        <span className="font-display text-2xl font-extrabold text-forest/25 group-hover:text-forest/40 transition-colors">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                      </div>

                      {/* Big Plain-Language Patient Title */}
                      <h3 className="font-display font-bold text-xl sm:text-[23px] leading-snug text-forest mb-3.5 group-hover:text-forestHover">
                        {study.title_patient}
                      </h3>

                      {/* API card summary */}
                      {study.summary && <p className="text-sm leading-relaxed text-forest/80 mb-5">
                        {study.summary}
                      </p>}
                    </div>

                    {/* Card Footer: Location + Arrow Button */}
                    <div className="pt-4 mt-auto border-t border-forest/10 flex items-center justify-between gap-3">
                      {study.where_text && <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-forest/80 min-w-0">
                        <svg
                          className="w-4 h-4 shrink-0 text-forest/70"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                          <circle cx="12" cy="10" r="3" />
                        </svg>
                        <span className="home-preview-caption">{study.where_text}</span>
                      </div>}

                      <button
                        type="button"
                        aria-label={study.title_patient}
                        className="w-10 h-10 rounded-full bg-white text-forest flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:translate-x-1 shadow-2xs cursor-pointer focus:outline-none"
                      >
                        <svg
                          className="w-4 h-4"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <line x1="5" y1="12" x2="19" y2="12" />
                          <polyline points="12 5 19 12 12 19" />
                        </svg>
                      </button>
                    </div>
                  </article>
                ))}
              </div>

              {/* Footer Link Below Cards */}
              <div className="mt-7 text-center sm:text-left">
                <button
                  type="button"
                  onClick={() => setConditionsModalOpen(true)}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-forest/85 hover:text-forest py-2 px-3 -ml-3 rounded-xl hover:bg-forest/5 transition-all cursor-pointer group"
                >
                  <span>Explorer d'autres maladies</span>
                  <span className="transition-transform duration-200 group-hover:translate-x-1">
                    →
                  </span>
                </button>
              </div>
            </div>
          )}
        </section>
      </main>

      {/* Minimalist Footer */}
      <footer className="site-footer w-full max-w-5xl mx-auto px-5 sm:px-8 py-6 border-t border-forest/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-mutedText">
        <p>Eclaire. — Données issues des registres publics d'essais cliniques (ClinicalTrials.gov, EU CTR).</p>
        <p>Outil d'information pédagogique · Ne remplace pas un avis médical.</p>
      </footer>

      {/* Modal 1: Qu'est-ce qu'une étude clinique ? */}
      {infoModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-forest/40 backdrop-blur-xs p-4"
          onClick={() => setInfoModalOpen(false)}
        >
          <div
            className="bg-cream border border-forest/10 rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setInfoModalOpen(false)}
              aria-label="Fermer la boîte de dialogue"
              className="absolute top-5 right-5 w-9 h-9 rounded-full bg-forest/5 hover:bg-forest/10 flex items-center justify-center text-forest cursor-pointer"
            >
              ✕
            </button>
            <span className="inline-block text-xs font-bold uppercase tracking-wider text-forest/60 mb-2">
              En mots simples
            </span>
            <h3 className="font-display font-bold text-2xl text-forest mb-4">
              Qu'est-ce qu'une étude clinique ?
            </h3>
            <div className="space-y-3 text-sm text-forest/85 leading-relaxed">
              <p>
                Une étude clinique (ou essai clinique) est une recherche médicale menée par des médecins et
                des hôpitaux pour mieux comprendre une maladie ou évaluer l'efficacité et la sécurité d'un
                traitement.
              </p>
              <p>
                <strong>Toujours votre choix :</strong> La participation est 100% volontaire. Vous pouvez
                poser toutes vos questions à l'équipe médicale au préalable et quitter l'étude à tout moment
                sans avoir à vous justifier.
              </p>
            </div>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setInfoModalOpen(false)}
                className="px-5 py-2.5 rounded-xl bg-forest text-cream text-sm font-semibold hover:bg-forestHover cursor-pointer"
              >
                Compris
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Lexique médical en mots simples */}
      {glossaryModalOpen && (
        <div
          ref={glossaryDialog}
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-forest/40 backdrop-blur-xs p-4"
          onClick={() => setGlossaryModalOpen(false)}
        >
          <div
            className="bg-cream border border-forest/10 rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setGlossaryModalOpen(false)}
              aria-label="Fermer le lexique"
              className="absolute top-5 right-5 w-9 h-9 rounded-full bg-forest/5 hover:bg-forest/10 flex items-center justify-center text-forest cursor-pointer"
            >
              ✕
            </button>
            <span className="inline-block text-xs font-bold uppercase tracking-wider text-forest/60 mb-2">
              Lexique
            </span>
            <h3 className="font-display font-bold text-2xl text-forest mb-4">
              Les termes de recherche en clair
            </h3>
            <dl className="space-y-4 text-sm max-h-[65vh] overflow-y-auto pr-1">
              <div className="bg-white/80 p-4 rounded-2xl border border-forest/5">
                <dt className="font-bold text-forest mb-1">Étude observationnelle</dt>
                <dd className="text-forest/80">
                  Les médecins observent votre santé lors des consultations habituelles (prises de sang,
                  questionnaires courts) sans modifier vos soins en cours.
                </dd>
              </div>
              <div className="bg-white/80 p-4 rounded-2xl border border-forest/5">
                <dt className="font-bold text-forest mb-1">Étude de traitement</dt>
                <dd className="text-forest/80">
                  Les médecins comparent un nouveau médicament, une thérapie ou une chirurgie aux soins
                  habituels pour voir ce qui fonctionne le mieux.
                </dd>
              </div>
              <div className="bg-white/80 p-4 rounded-2xl border border-forest/5">
                <dt className="font-bold text-forest mb-1">Critères d'éligibilité</dt>
                <dd className="text-forest/80">
                  Conditions de santé précises (âge, diagnostic, antécédents) conçues pour assurer la sécurité
                  des participants.
                </dd>
              </div>
              <div className="bg-white/80 p-4 rounded-2xl border border-forest/5">
                <dt className="font-bold text-forest mb-1">Placebo</dt>
                <dd className="text-forest/80">
                  Un produit sans substance active (comme une gélule de sucre) d'apparence identique au traitement
                  étudié, permettant de mesurer scientifiquement l'effet réel de la molécule.
                </dd>
              </div>
              <div className="bg-white/80 p-4 rounded-2xl border border-forest/5">
                <dt className="font-bold text-forest mb-1">Randomisé</dt>
                <dd className="text-forest/80">
                  Le groupe de chaque participant est attribué par tirage au sort (comme à pile ou face), garantissant
                  une comparaison strictement objective entre les groupes.
                </dd>
              </div>
              <div className="bg-white/80 p-4 rounded-2xl border border-forest/5">
                <dt className="font-bold text-forest mb-1">Consentement éclairé</dt>
                <dd className="text-forest/80">
                  Une explication claire et détaillée de l'étude vous est remise par l'équipe médicale avant que vous
                  ne décidiez librement d'y participer ou non.
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}

      {/* Modal 4: Explorer d'autres maladies */}
      {conditionsModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-forest/40 backdrop-blur-xs p-4"
          onClick={() => setConditionsModalOpen(false)}
        >
          <div
            className="bg-cream border border-forest/10 rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setConditionsModalOpen(false)}
              aria-label="Fermer la sélection de maladies"
              className="absolute top-5 right-5 w-9 h-9 rounded-full bg-forest/5 hover:bg-forest/10 flex items-center justify-center text-forest cursor-pointer"
            >
              ✕
            </button>
            <h3 className="font-display font-bold text-xl text-forest mb-2 mr-10">
              Essayer un exemple de recherche
            </h3>
            <p className="text-xs text-mutedText mb-4">
              Sélectionnez une maladie ci-dessous pour tester la recherche dans les registres publics :
            </p>
            <div className="flex flex-wrap gap-2">
              {SEARCH_EXAMPLES.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => applyQuickQuery(example)}
                  className="text-xs font-medium bg-white hover:bg-amberCard/40 border border-forest/10 px-3.5 py-2 rounded-full text-forest transition-colors cursor-pointer"
                >
                  {example}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
