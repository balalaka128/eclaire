import { useDialogKeyboard } from './useDialogKeyboard'
import { useState } from 'react'

interface NavbarProps {
  onOpenInfo?: () => void
  onOpenGlossary?: () => void
}

export default function Navbar({ onOpenInfo, onOpenGlossary }: NavbarProps) {
  const [localInfoOpen, setLocalInfoOpen] = useState(false)
  const [localGlossaryOpen, setLocalGlossaryOpen] = useState(false)
  const glossaryDialog = useDialogKeyboard(localGlossaryOpen, setLocalGlossaryOpen)

  const handleOpenInfo = () => {
    if (onOpenInfo) {
      onOpenInfo()
    } else {
      setLocalInfoOpen(true)
    }
  }

  const handleOpenGlossary = () => {
    if (onOpenGlossary) {
      onOpenGlossary()
    } else {
      setLocalGlossaryOpen(true)
    }
  }

  return (
    <>
      <header className="site-header w-full max-w-5xl mx-auto px-5 sm:px-8 pt-6 pb-4 flex items-center justify-between">
        {/* Brand Logo: Uploaded emblem + Eclaire. */}
        <a href="/" className="brand flex items-center gap-3 sm:gap-3.5 group" aria-label="Éclaire — accueil">
          <img
            src="/brand/eclaire-logo.png"
            alt="Éclaire"
            className="w-14 h-14 sm:w-16 sm:h-16 object-contain rounded-full transition-transform duration-300 group-hover:scale-105 shadow-2xs"
            width="64"
            height="64"
          />
          <span className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight text-forest">
            Eclaire<span className="text-amberDot">.</span>
          </span>
        </a>

        {/* Right Navigation Actions */}
        <div className="flex items-center gap-3 sm:gap-5">
          <button
            type="button"
            onClick={handleOpenInfo}
            className="text-sm font-medium text-forest/80 hover:text-forest transition-colors py-2 px-3 rounded-full hover:bg-forest/5 cursor-pointer"
          >
            Qu'est-ce qu'une étude clinique ?
          </button>

          <button
            type="button"
            onClick={handleOpenGlossary}
            aria-label="Lexique médical en mots simples"
            title="Lexique médical en mots simples"
            className="w-10 h-10 rounded-full border border-forest/15 bg-white/70 hover:bg-white flex items-center justify-center text-forest transition-all shadow-2xs hover:shadow-sm cursor-pointer"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
              <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
            </svg>
          </button>
        </div>
      </header>

      {/* Fallback info modal if not controlled externally */}
      {localInfoOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-forest/40 backdrop-blur-xs p-4"
          onClick={() => setLocalInfoOpen(false)}
        >
          <div
            className="bg-cream border border-forest/10 rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLocalInfoOpen(false)}
              aria-label="Fermer la boîte de dialogue"
              className="absolute top-5 right-5 w-9 h-9 rounded-full bg-forest/5 hover:bg-forest/10 flex items-center justify-center text-forest cursor-pointer"
            >
              ✕
            </button>
            <span className="inline-block text-xs font-bold uppercase tracking-wider text-forest/60 mb-2">En mots simples</span>
            <h3 className="font-display font-bold text-2xl text-forest mb-4">Qu'est-ce qu'une étude clinique ?</h3>
            <div className="space-y-3 text-sm text-forest/85 leading-relaxed">
              <p>
                Une étude clinique (ou essai clinique) est une recherche médicale menée par des médecins et des hôpitaux pour mieux comprendre une maladie ou évaluer l'efficacité et la sécurité d'un traitement.
              </p>
              <p>
                <strong>Toujours votre choix :</strong> La participation est 100% volontaire. Vous pouvez poser toutes vos questions à l'équipe médicale au préalable et quitter l'étude à tout moment sans avoir à vous justifier.
              </p>
            </div>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setLocalInfoOpen(false)}
                className="px-5 py-2.5 rounded-xl bg-forest text-cream text-sm font-semibold hover:bg-forestHover cursor-pointer"
              >
                Compris
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fallback glossary modal if not controlled externally */}
      {localGlossaryOpen && (
        <div
          ref={glossaryDialog}
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-forest/40 backdrop-blur-xs p-4"
          onClick={() => setLocalGlossaryOpen(false)}
        >
          <div
            className="bg-cream border border-forest/10 rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLocalGlossaryOpen(false)}
              aria-label="Fermer le lexique"
              className="absolute top-5 right-5 w-9 h-9 rounded-full bg-forest/5 hover:bg-forest/10 flex items-center justify-center text-forest cursor-pointer"
            >
              ✕
            </button>
            <span className="inline-block text-xs font-bold uppercase tracking-wider text-forest/60 mb-2">Lexique</span>
            <h3 className="font-display font-bold text-2xl text-forest mb-4">Les termes de recherche en clair</h3>
            <dl className="space-y-4 text-sm">
              <div className="bg-white/80 p-4 rounded-2xl border border-forest/5">
                <dt className="font-bold text-forest mb-1">Étude observationnelle</dt>
                <dd className="text-forest/80">Les médecins observent votre santé lors des consultations habituelles (prises de sang, questionnaires courts) sans modifier vos soins en cours.</dd>
              </div>
              <div className="bg-white/80 p-4 rounded-2xl border border-forest/5">
                <dt className="font-bold text-forest mb-1">Étude de traitement</dt>
                <dd className="text-forest/80">Les médecins comparent un nouveau médicament, une thérapie ou une chirurgie aux soins habituels pour voir ce qui fonctionne le mieux.</dd>
              </div>
              <div className="bg-white/80 p-4 rounded-2xl border border-forest/5">
                <dt className="font-bold text-forest mb-1">Critères d'éligibilité</dt>
                <dd className="text-forest/80">Conditions de santé précises (âge, diagnostic, antécédents) conçues pour assurer la sécurité des participants.</dd>
              </div>
            </dl>
          </div>
        </div>
      )}
    </>
  )
}
