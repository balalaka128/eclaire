import { useRef, useState, type FormEvent } from 'react'
import Navbar from '../Navbar'
import { startAssistantSearch } from '../../api/client'
import MessageList, { type ChatMessage } from './MessageList'
import { chatText as t } from './content'
import '../../App.css'
import './chat.css'

export default function ChatInterface() {
  const [draft, setDraft] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const nextId = useRef(0)
  const input = useRef<HTMLTextAreaElement>(null)
  function send(event?: FormEvent) {
    event?.preventDefault()
    const question = draft.trim()
    if (!question || question.length > 200) return
    // Start outside the state updater: React StrictMode may evaluate updaters twice.
    const message = { id: ++nextId.current, question, initialRequest: startAssistantSearch(question) }
    setMessages((previous) => [...previous, message])
    setDraft('')
  }
  return (
    <>
      <Navbar />
      <div className="chat-page">
      <main className="chat-shell">
        <section className="chat-search-cover" aria-label={t.title}>
        <header>
          <svg className="chat-star" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 0 63 37 100 50 63 63 50 100 37 63 0 50 37 37Z" fill="currentColor" /></svg>
          <h1><span>{t.titleLead}</span><span>{t.titleEnd}</span></h1><p>{t.intro}</p>
        </header>
        <form className="chat-composer" onSubmit={send}>
          <label className="chat-input-label" htmlFor="chat-question">{t.label}</label>
          <textarea ref={input} id="chat-question" rows={2} value={draft} maxLength={200}
            placeholder={t.placeholder} aria-describedby="chat-hint chat-privacy"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault(); send()
              }
            }} />
          <div className="chat-composer-footer">
            <button className="chat-primary" type="submit" aria-label={t.send} disabled={!draft.trim()}><span aria-hidden="true">→</span></button>
          </div>
        </form>
        <p className="chat-input-hint" id="chat-hint">{t.hint}</p>
        <div className="chat-examples" role="group" aria-label={t.examplesLabel}>
          <span>{t.examplesLabel}</span>
          {t.examples.map((topic) => <button key={topic} type="button" aria-label={t.useExample(topic)}
            onClick={() => { setDraft(topic); input.current?.focus() }}>{topic}</button>)}
        </div>
        <p className="chat-search-note">{t.scope}</p>
        </section>
        <p className="chat-privacy" id="chat-privacy">{t.privacySummary}</p>
        <details id="about" className="chat-search-details">
          <summary>{t.searchDetails}</summary>
          <p>{t.capability}</p><p>{t.privacy}</p>
        </details>
        <a href="/research">{t.browse}</a>
        <MessageList messages={messages} />
      </main>
      </div>
    </>
  )
}
