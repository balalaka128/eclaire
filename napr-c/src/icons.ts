export function icon(name: string, cls = ''): string {
  const paths: Record<string, string> = {
    spark: '<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5Z"/>',
    arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
    back: '<path d="M19 12H5m6-6-6 6 6 6"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    close: '<path d="m6 6 12 12M6 18 18 6"/>',
    pin: '<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.5"/>',
    book: '<path d="M12 5v15M3 4c4-1 7 0 9 2 2-2 5-3 9-2v14c-4-1-7 0-9 2-2-2-5-3-9-2Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
    leaf: '<path d="M20 3C9 2 3 7 5 14s14 7 15-11ZM4 21 16 8"/>',
    study: '<path d="M9 3h6m-5 0v6l-6 9a2 2 0 0 0 2 3h12a2 2 0 0 0 2-3l-6-9V3M7 15h10"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    wallet: '<path d="M3 7h17v13H3V7Zm0 0V4l14-2v5m-1 6h5v4h-5Z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 6 9 7 9-7"/>',
    print: '<path d="M6 8V3h12v5M6 17H3V8h18v9h-3M6 13h12v8H6Zm11-2h1"/>',
    sound: '<path d="m4 9 5 0 5-5v16l-5-5H4Zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
    mic: '<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2m-7 9v3m-4 0h8"/>',
    shield: '<path d="m12 2 8 4v6c0 5-8 9-8 9s-8-4-8-9V6l8-4Z"/><path d="m8 11 3 3 5-6"/>',
    copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 8V3H3v12h5"/>',
    external: '<path d="M14 3h7v7m0-7L10 14M9 3H3v18h18v-6"/>',
    chat: '<path d="M4 4h16v12H9l-5 4V4Z"/><path d="M8 9h8m-8 3h5"/>',
  };
  return `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${name==='spark'?'1.5':'1.7'}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.sun}</svg>`;
}
export const mark = `<svg class="brand-mark" viewBox="0 0 48 48" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="3.5"><path d="M24 3v42M3 24h42M9 9l30 30M9 39 39 9"/><circle cx="24" cy="24" r="9"/></g></svg>`;
export const journeyArt = `<svg class="journey-art" viewBox="0 0 300 210" aria-hidden="true"><path d="M20 175h64c76 0 28-127 109-127h88" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="3 7"/><circle cx="28" cy="175" r="10" fill="#32473b"/><circle cx="150" cy="112" r="15" fill="#e8967c"/><circle cx="265" cy="48" r="29" fill="#f6f4e9"/><g stroke="#32473b" stroke-width="2"><path d="M265 11v74M228 48h74m-63-26 52 52m-52 0 52-52"/></g><circle cx="265" cy="48" r="11" fill="#f1c66d"/><path d="m23 175 4 4 7-8" fill="none" stroke="#f7f5ed" stroke-width="2"/></svg>`;
