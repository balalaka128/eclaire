// Theme names and decorative artwork from the approved F reference.
// Study records and counts always belong to the API, never this shelf.
export const homeThemes = ['cancers', 'brain', 'heart', 'diabetes', 'belly', 'wounds', 'mental'] as const
type ThemeKey = typeof homeThemes[number]

// Small, coloured paper-cut shapes. All artwork is local and decorative.
export function themeIcon(key: ThemeKey) {
  const shapes: Record<ThemeKey, string> = {
    cancers: `<ellipse cx="36" cy="59" rx="22" ry="4" fill="#89503c" opacity=".09"/>
      <path d="M22 44C10 29 21 13 36 19c15-6 26 10 14 25-6 7-11 11-14 15-3-4-8-8-14-15Z" fill="#c27e64"/>
      <path d="M24 31c2-13 22-14 26 0-6-4-11-6-15-6-4 0-8 2-11 6Z" fill="#f7e9da"/>
      <path d="m28 26 22 28-10 5-18-25Z" fill="#ab5f4d"/>
      <path d="M43 25 22 53l10 6 18-25Z" fill="#dfab8d"/>`,
    brain: `<ellipse cx="36" cy="59" rx="23" ry="4" fill="#705a88" opacity=".09"/>
      <path d="M34 17c-9-7-18 2-16 10-10 1-13 17-4 22-1 12 14 16 20 8Z" fill="#a58dbb"/>
      <path d="M38 17c9-7 18 2 16 10 10 1 13 17 4 22 1 12-14 16-20 8Z" fill="#c0acd3"/>
      <path d="M25 23c6 0 7 6 3 9m-11 4c7-2 11 2 9 8m-3 7c4-4 8-3 11 0m13-28c-6 0-7 6-3 9m11 4c-7-2-11 2-9 8m3 7c-4-4-8-3-11 0" stroke="#f3edf7" stroke-width="3" stroke-linecap="round" fill="none"/>`,
    heart: `<ellipse cx="36" cy="59" rx="23" ry="4" fill="#8b5835" opacity=".09"/>
      <path d="M36 58S10 43 10 28c0-15 18-21 26-8 8-13 26-7 26 8 0 15-26 30-26 30Z" fill="#cc866c"/>
      <path d="M36 20c8-13 26-7 26 8 0 15-26 30-26 30 15-20 16-32 0-38Z" fill="#b97058" opacity=".5"/>
      <path d="M18 35h10l5-9 6 18 5-9h10" fill="none" stroke="#fff0d7" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`,
    diabetes: `<ellipse cx="36" cy="59" rx="21" ry="4" fill="#526c44" opacity=".09"/>
      <path d="M36 10c-6 11-21 24-21 34a21 21 0 0 0 42 0c0-10-15-23-21-34Z" fill="#95b47b"/>
      <path d="M36 10c-1 18 13 24 13 36 0 8-4 13-11 18 13-1 19-10 19-20 0-10-15-23-21-34Z" fill="#6e925c" opacity=".55"/>
      <path d="M24 40c-3 5-1 11 3 13" fill="none" stroke="#edf3df" stroke-width="4" stroke-linecap="round"/>
      <circle cx="42" cy="43" r="7" fill="#dce9c8"/>`,
    belly: `<ellipse cx="36" cy="59" rx="23" ry="4" fill="#527567" opacity=".09"/>
      <path d="M30 12v15c0 8-10 9-13 17-6 17 18 24 33 12 15-12 15-32 2-34-8-1-10 7-12 6-2-2-1-12-1-16Z" fill="#91b4a1"/>
      <path d="M39 12c0 4-1 14 1 16 2 1 4-7 12-6 9 1 12 10 8 20-4-8-7-9-13-6-10 5-17 0-17-9V12Z" fill="#6c9682"/>
      <path d="M24 45c-3 8 8 12 16 7" stroke="#e8f0e5" stroke-width="4" stroke-linecap="round" fill="none"/>`,
    wounds: `<ellipse cx="36" cy="59" rx="23" ry="4" fill="#536f84" opacity=".09"/>
      <g transform="rotate(-37 36 36)"><rect x="9" y="23" width="54" height="27" rx="13.5" fill="#8da9ba"/>
      <rect x="26" y="23" width="20" height="27" rx="5" fill="#e5eceb"/>
      <g fill="#5f7f92"><circle cx="18" cy="32" r="1.8"/><circle cx="18" cy="41" r="1.8"/><circle cx="54" cy="32" r="1.8"/><circle cx="54" cy="41" r="1.8"/></g>
      <path d="M36 30v13m-6.5-6.5h13" stroke="#8da9ba" stroke-width="3" stroke-linecap="round"/></g>`,
    mental: `<ellipse cx="36" cy="59" rx="23" ry="4" fill="#76683b" opacity=".09"/>
      <path d="M36 58C12 58 6 35 14 26c12-1 22 10 22 32Z" fill="#a9b17c"/>
      <path d="M36 58C60 58 66 35 58 26c-12-1-22 10-22 32Z" fill="#8e9c66"/>
      <path d="M36 58C18 45 21 22 36 12c15 10 18 33 0 46Z" fill="#d3b76e"/>
      <path d="M36 22v29" stroke="#f5e9c3" stroke-width="3" stroke-linecap="round"/>`,
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 72" fill="none" aria-hidden="true" focusable="false">${shapes[key]}</svg>`;
}

