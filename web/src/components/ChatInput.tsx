import type { KeyboardEvent } from 'react'
import { en } from '../i18n/en'

interface ChatInputProps {
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
}

function ChatInput({ value, onChange, onSubmit }: ChatInputProps) {
  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      onSubmit()
    }
  }

  return (
    <div className="search-container">
      <textarea
        aria-label={en.researchQuestion}
        maxLength={200}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={en.searchPlaceholder}
        rows={3}
      />

      <div className="search-footer">
        <span>{en.searchHint}</span>

        <button
          onClick={onSubmit}
          disabled={!value.trim() || value.trim().length > 200}
          aria-label={en.search}
        >
          ➜
        </button>
      </div>
    </div>
  )
}

export default ChatInput
