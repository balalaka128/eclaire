/** Ties follow displayed choice order, never object insertion order. */
export function leadingChoice(choices, counts) {
 return choices.reduce((best, [value]) => (counts[value] || 0) > (counts[best] || 0) ? value : best, choices[0]?.[0] || 'michel');
}
export function participantCount(summary) { return summary.present ?? summary.total; }
