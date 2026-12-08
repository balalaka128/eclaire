import approvedCopy from './copy.json';

// Textes du glossaire, en français simple.
export const glossaryAliases: Record<string,string> = approvedCopy.glossaryAliases;
export const glossary: Record<string, [string, string]> = Object.fromEntries(Object.entries(approvedCopy.glossary).filter(([term])=>!glossaryAliases[term]).map(([term, [definition, impact]]) => [term, [definition, impact]]));
