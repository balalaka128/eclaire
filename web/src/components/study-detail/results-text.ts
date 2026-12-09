/** Slice, never rewrite, source text: even whitespace survives joining the paragraphs. */
export function resultsParagraphs(text: string): string[] {
  const paragraphs: string[] = []
  let start = 0
  let sentences = 0
  for (const match of text.matchAll(/[.!?…]+[»”"')\]]*(?:\s+|$)/gu)) {
    const end = match.index + match[0].length
    const before = text.slice(0, match.index + 1)
    // Decimal points have no following whitespace. Protect French abbreviations
    // and initials too, including the spaced spelling “p. ex.”.
    if (match[0].startsWith('.') && /(?:\b(?:p\s*\.\s*ex|p|ex|c\.-à-d|M|Mme|Mlle|Dr|Dre|Pr|Prof|env|etc|cf|fig|vol|vs)|\b[A-ZÀ-ÖØ-Þ])\.$/iu.test(before)) continue
    sentences += 1
    if (sentences === 2 || end - start > 220 || /[\r\n]/u.test(match[0])) {
      paragraphs.push(text.slice(start, end))
      start = end
      sentences = 0
    }
  }
  if (start < text.length) paragraphs.push(text.slice(start))
  return paragraphs
}

/** Keep decimal commas, grouped thousands and percent signs in one highlight. */
export function resultsNumbers(text: string): string[] {
  const months = 'janvier|janv\\.|février|févr\\.|mars|avril|avr\\.|mai|juin|juillet|juil\\.|août|septembre|sept\\.|octobre|oct\\.|novembre|nov\\.|décembre|déc\\.'
  const beforeYear = new RegExp(`\\b(?:en|${months})\\s+$`, 'iu')
  const afterYear = new RegExp(`^\\s+(?:${months})(?=\\s|[,.!?;:]|$)`, 'iu')
  const parts = ['']
  let start = 0
  for (const match of text.matchAll(/[−–+-]?\d+(?:[ \u00a0\u202f]\d{3})*(?:[.,]\d+)*(?:[ \u00a0\u202f]*%)?/gu)) {
    const end = match.index + match[0].length
    if (/^(?:19|20)\d{2}$/u.test(match[0]) &&
      (beforeYear.test(text.slice(0, match.index)) || afterYear.test(text.slice(end)))) continue
    parts[parts.length - 1] += text.slice(start, match.index)
    parts.push(match[0], '')
    start = end
  }
  parts[parts.length - 1] += text.slice(start)
  return parts
}
