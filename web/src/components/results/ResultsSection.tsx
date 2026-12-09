import type { StudyFilters, StudyPage } from '../../api/client'
import StudyResultCard from '../research/StudyResultCard'
import { fr } from '../../i18n/fr'
import './ResultsSection.css'

interface ResultsSectionProps {
  page: StudyPage | null
  loading: boolean
  failed: boolean
  country: string
  phase: string
  recruitingOnly: boolean
  submittedFilters: StudyFilters
  setCountry: (value: string) => void
  setPhase: (value: string) => void
  setRecruitingOnly: (value: boolean) => void
  executeSearch: (filters: StudyFilters) => Promise<void>
  setConditionsModalOpen: (open: boolean) => void
  detailUrl: (registryId: string) => string
}

export default function ResultsSection({
  page,
  loading,
  failed,
  country,
  phase,
  recruitingOnly,
  submittedFilters,
  setCountry,
  setPhase,
  setRecruitingOnly,
  executeSearch,
  setConditionsModalOpen,
  detailUrl
}: ResultsSectionProps) {
  return (
    <>
      <section id="studies-section" className="results-section" aria-busy={loading}>
            <div>
              <header className="results-section__header nadia-results-header">
                <h2>{submittedFilters.q ? `Résultats pour «\u00a0${submittedFilters.q}\u00a0»` : fr.results}</h2>
                <p role="status" aria-live="polite">
                  {loading ? 'Recherche en cours…' : failed ? fr.failed : `${page?.total ?? 0} ${(page?.total ?? 0) === 1 ? 'étude trouvée' : 'études trouvées'}`}
                </p>
              </header>

              <div className="results-section__filters" role="group" aria-label={fr.locationFilter}>
                <div className="results-section__filter">
                  <label htmlFor="country-select" className="results-section__label">
                    Pays :
                  </label>
                  <select
                    id="country-select"
                    disabled={loading}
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
                    className="results-section__select"
                  >
                    <option value="">Tous les pays</option>
                    {fr.countrySuggestions.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="results-section__filter">
                  <label htmlFor="phase-select" className="results-section__label">
                    Phase :
                  </label>
                  <select
                    id="phase-select"
                    disabled={loading}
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
                    className="results-section__select"
                  >
                    <option value="">Toutes les phases</option>
                    {fr.phaseOptions.map(({ value, label }) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="results-section__checkbox">
                  <input
                    type="checkbox"
                    checked={recruitingOnly}
                    disabled={loading || !country.trim()}
                    onChange={(e) => {
                      const checked = e.target.checked
                      setRecruitingOnly(checked)
                      void executeSearch({
                        ...submittedFilters,
                        recruiting_in_country: !!country.trim() && checked,
                        offset: 0,
                      })
                    }}
                    className="results-section__check"
                  />
                  Uniquement les centres qui recrutent
                </label>
              </div>



              {/* Status and Error handling */}
              {loading && (
                <div className="results-section__state results-section__loading">
                  <span className="results-section__spinner" aria-hidden="true" /> Recherche en cours dans les registres officiels…
                </div>
              )}

              {!loading && failed && (
                <div className="results-section__state results-section__error" role="alert">
                  <p className="text-sm font-semibold text-forest mb-2">
                    Impossible de charger les études. Veuillez vérifier votre connexion et réessayer.
                  </p>
                  <button
                    onClick={() => void executeSearch(submittedFilters)}
                    className="primary"
                  >
                    Réessayer
                  </button>
                </div>
              )}

              {/* Empty state */}
              {!loading && !failed && page && page.items.length === 0 && (
                <div className="results-section__state">
                  <p className="font-semibold text-forest mb-2">{fr.empty}</p>
                  <button
                    type="button"
                    onClick={() => setConditionsModalOpen(true)}
                    className="primary"
                  >
                    Explorer les exemples de maladies
                  </button>
                </div>
              )}

              {/* Real Studies Grid */}
              {!loading && !failed && page && page.items.length > 0 && (
                <div className="results-section__grid nadia-grid">
                  {page.items.map((study, index) => (
                    <StudyResultCard
                      key={study.registry_id}
                      study={study}
                      position={page.offset + index + 1}
                      country={submittedFilters.country}
                      href={detailUrl(study.registry_id)}
                      onSelect={() => {
                        window.location.href = detailUrl(study.registry_id)
                      }}
                    />
                  ))}
                </div>
              )}

              {/* Pagination */}
              {!failed && page && page.limit > 0 && page.total > page.limit && (
                <nav
                  className="results-section__pagination"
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
                    className="secondary"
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
                    className="secondary"
                  >
                    Suivant
                  </button>
                </nav>
              )}

            </div>

      </section>
    </>
  )
}
