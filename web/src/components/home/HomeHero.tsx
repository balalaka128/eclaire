import SearchPreview from './SearchPreview'
import type { FormEvent, RefObject } from 'react'
import type { StudyPage } from '../../api/client'
import './HomeSearch.css'

export interface HomeSearchProps {
  question: string
  mode: 'standard' | 'no-diagnosis' | 'relative'
  page: StudyPage | null
  helperSubtitle: string
  searchPlaceholder: string
  previewVisible: boolean
  previewMessage: string
  hasActiveResults: boolean
  loading?: boolean
  searchInputRef: RefObject<HTMLInputElement | null>
  setQuestion: (value: string) => void
  handleSearchSubmit: (event: FormEvent) => void
  clearSearch: () => void
  toggleHelperMode: (mode: 'standard' | 'no-diagnosis' | 'relative') => void
  setPreviewVisible: (visible: boolean) => void
  setConditionsModalOpen: (open: boolean) => void
}

export default function HomeHero({
  question,
  mode,
  page,
  helperSubtitle,
  searchPlaceholder,
  previewVisible,
  loading = false,
  searchInputRef,
  setQuestion,
  handleSearchSubmit,
  clearSearch,
  toggleHelperMode,
  setPreviewVisible,
}: HomeSearchProps) {
  return (
    <>
        {/* Main Centered Hero Card */}
        <section className="home-original-hero home-mobile-hero max-w-2xl mx-auto">
          <div className="bg-amberCard rounded-[28px] px-6 py-9 sm:px-12 sm:py-12 shadow-soft text-center relative overflow-hidden">
            {/* Top Pill Badge */}
            <div className="home-hero-badge inline-flex items-center gap-2 bg-white/85 backdrop-blur-xs text-forest text-xs font-semibold px-3.5 py-1.5 rounded-full mb-5 shadow-2xs">
              <span aria-hidden="true">✨</span>
              <span>Recherche par IA</span>
              <span className="text-forest/35">•</span>
              <span>100% anonyme</span>
            </div>

            {/* Main Headline */}
            <h1 className="font-display font-extrabold text-3xl sm:text-[42px] leading-[1.15] tracking-tight text-forest mb-3">
              Trouver une étude clinique
            </h1>

            <p className="home-hero-subtitle text-forest/85 text-sm sm:text-base max-w-md mx-auto mb-7 transition-all duration-200">
              {helperSubtitle}
            </p>

            {/* Inline Search Bar */}
            <form
              role="search"
              onSubmit={event => { if (loading) { event.preventDefault(); return }; handleSearchSubmit(event) }}
              className="flex flex-col sm:flex-row items-stretch gap-2.5 max-w-xl mx-auto"
            >
              <div className="relative flex-1">
                <input
                  ref={searchInputRef}
                  type="search"
                  aria-label="Trouver une étude clinique"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder={mode === 'standard' ? 'Ex. : migraine, épilepsie…' : searchPlaceholder}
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
                aria-label="Rechercher"
                disabled={loading}
                aria-busy={loading}
                className="home-search-submit h-13 sm:h-14 px-7 rounded-2xl bg-forest hover:bg-forestHover active:scale-[0.99] text-cream font-semibold text-sm sm:text-base transition-all cursor-pointer shrink-0 flex items-center justify-center gap-2"
              >
                <span className="home-search-label">Rechercher</span>
                <span className="home-search-spinner" aria-hidden="true" />
                <svg
                  className="home-search-arrow w-4 h-4"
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
            {previewVisible && !loading && page && <SearchPreview page={page} query={question} onClose={() => setPreviewVisible(false)} />}
          </div>

          {/* Privacy Reassurance Line */}
          <div className="home-hero-privacy mt-4 flex items-center justify-center gap-2 text-center px-3 text-xs sm:text-[13px] text-mutedText">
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
          <span className="home-search-sr-only" role="status">{loading ? 'Recherche en cours…' : ''}</span>
        </section>

    </>
  )
}
