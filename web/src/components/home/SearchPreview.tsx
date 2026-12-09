import type { StudyPage } from '../../api/client'
import { studiesFound } from '../research/fr'
import { splitStudies } from '../research/search-matching'

export default function SearchPreview({ page, query, onClose }: { page: StudyPage; query: string; onClose: () => void }) {
  const { exact, close } = splitStudies(page.items, query)
  const empty = page.total === 0
  return <div data-search-preview className="mt-6 text-left bg-white/95 rounded-2xl p-4 sm:p-5 border border-forest/10 shadow-sm">
    <div className="flex items-center justify-between gap-2 mb-2">
      {empty ? <p className="text-sm text-mutedText">Aucune étude trouvée pour «&nbsp;{query.trim()}&nbsp;»</p>
        : <span className="text-xs font-semibold uppercase tracking-wider text-forest/60">Aperçu de la recherche IA</span>}
      <button type="button" onClick={onClose} className="text-xs text-forest/65 hover:text-forest underline cursor-pointer">Fermer</button>
    </div>
    {!empty && <>
      <p className="text-sm text-forest font-semibold mb-3">Analyse IA terminée pour : «&nbsp;{query.trim()}&nbsp;»</p>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <span className={`inline-flex items-center gap-1.5 text-xs ${exact.length ? 'bg-sage/80' : 'bg-cream'} text-forest px-3 py-1.5 rounded-full font-medium`}>
            {exact.length ? `✓ ${studiesFound(exact.length)}` : `Aucune étude exacte · ${close.length} ${close.length === 1 ? 'proche' : 'proches'} par le sens`}
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs bg-cream text-forest px-3 py-1.5 rounded-full font-medium">Résumés en langage clair prêts</span>
        </div>
        <a href="#studies-section" className="text-xs font-semibold text-forest underline underline-offset-4">Étape 2 : Voir les résultats →</a>
      </div>
    </>}
  </div>
}
