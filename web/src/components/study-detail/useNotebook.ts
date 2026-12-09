import { useState } from 'react'

export interface SavedStudy { id: string; title: string }

const storageKey = 'eclaire-carnet'

function readNotebook(): SavedStudy[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
    if (!Array.isArray(value)) return []
    const studies: SavedStudy[] = []
    for (const item of value) {
      if (item && typeof item.id === 'string' && typeof item.title === 'string'
        && !studies.some(study => study.id === item.id)) studies.push({ id: item.id, title: item.title })
    }
    return studies
  } catch { return [] } // Storage may be disabled or contain invalid JSON.
}

export function useNotebook() {
  const [studies, setStudies] = useState(readNotebook)

  function update(next: SavedStudy[]) {
    setStudies(next)
    try { localStorage.setItem(storageKey, JSON.stringify(next)) } catch { /* Keep the in-memory notebook when storage is unavailable. */ }
  }

  function remove(id: string) { update(studies.filter(study => study.id !== id)) }

  function toggle(study: SavedStudy) {
    if (studies.some(item => item.id === study.id)) remove(study.id)
    else update([...studies, study])
  }

  return { studies, remove, toggle }
}
