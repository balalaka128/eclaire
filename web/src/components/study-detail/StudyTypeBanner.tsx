import { cleanInterventions } from '../../i18n/registry-fr'
import type { StudyDetail } from '../../api/client'
import { DetailIcon } from './DetailTile'
import { detailText as enText } from './en'
import { detailText as frText } from './fr'

export default function StudyTypeBanner({
  study,
  lang = 'fr',
}: {
  study: StudyDetail['study']
  lang?: 'fr' | 'en'
}) {
  const t = lang === 'en' ? enText : frText
  const observation = study.study_type === 'OBSERVATIONAL'
  const intervention = study.study_type === 'INTERVENTIONAL'
  const treatment = intervention && study.interventions.some((item) => item.type === 'DRUG' || item.type === 'BIOLOGICAL')
  // Only explicit placebo-named drug/biological entries support a placebo notice.
  // A mention elsewhere might instead say that no placebo is used.
  const placebos = intervention ? study.interventions.filter((item) =>
    (item.type === 'DRUG' || item.type === 'BIOLOGICAL') && /^placebo(?:\s|$)/i.test(item.name?.trim() ?? ''),
  ) : []
  return <aside className={`nature study-type-banner ${observation ? 'study-type-banner--observation' : intervention ? 'study-type-banner--intervention' : 'study-type-banner--unknown'}`}>
    <DetailIcon name={observation ? 'leaf' : 'flask'} />
    <div>
      <p>{observation ? t.observational : treatment ? t.treatment : intervention ? t.intervention : t.unknownType}</p>
      {!!placebos.length && <div className="study-type-banner__placebo">
        <p>{t.placebo}</p>
        <small>{t.placeboEvidence}: <span lang="">{(lang === 'fr' ? cleanInterventions(placebos) : placebos).map((item) => item.name).join(' · ')}</span></small>
      </div>}
    </div>
  </aside>
}
