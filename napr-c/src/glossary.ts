import approvedCopy from './copy.json';

// Textes fournis par Claude, catalogue approuvé dans editorial/.
export const glossary: Record<string, [string, string]> = Object.fromEntries(Object.entries(approvedCopy.glossary).map(([term, [definition, impact]]) => [term, [definition, impact]]));
