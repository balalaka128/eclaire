import { chatText as t } from './content'

export default function TransparencyWarning({ onConfirm }: { onConfirm: () => void }) {
  return (
    <section className="chat-warning" aria-label={t.warningTitle}>
      <h3>{t.warningTitle}</h3>
      {t.warning.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      <button className="chat-primary" onClick={onConfirm}>{t.confirm}</button>
    </section>
  )
}
