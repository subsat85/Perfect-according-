// A single consistent line-icon set (24px grid, 1.8 stroke, round caps).
const P = {
  home: '<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5.5h4V20"/>',
  attempts: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 2"/><path d="M9.5 2.5h5"/><path d="M12 2.5v3"/>',
  challenges: '<path d="M5 21V4"/><path d="M5 4.5c3-2 6 2 9 0s4-.5 5 0v8c-1-.5-2-2-5 0s-6-2-9 0"/>',
  stats: '<path d="M4 20h16"/><rect x="5.5" y="11" width="3" height="6" rx="1"/><rect x="10.5" y="6" width="3" height="11" rx="1"/><rect x="15.5" y="13" width="3" height="4" rx="1"/>',
  more: '<circle cx="6" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18" cy="12" r="1.4"/>',
  wave: '<path d="M2 9c2.5-2.5 5-2.5 7.5 0s5 2.5 7.5 0 3.5-2 5-1"/><path d="M2 15c2.5-2.5 5-2.5 7.5 0s5 2.5 7.5 0 3.5-2 5-1"/>',
  noSmoke: '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/><path d="M7 13.5h6.5M15.5 13.5H17"/><path d="M15 9.5c0-1.2 1-1.6 1-2.8"/>',
  mask: '<path d="M4 8.5c0-1.5 1-2.5 2.5-2.5h11C19 6 20 7 20 8.5v3c0 2-1.5 3.5-3.5 3.5h-1.8L12 12.5 9.3 15H7.5C5.5 15 4 13.5 4 11.5z"/><path d="M20.5 5v8.5c0 3-2 5.5-5 5.5h-1.5"/>',
  breath: '<path d="M3 8h10a2.5 2.5 0 1 0-2.5-2.5"/><path d="M3 12h15a3 3 0 1 1-3 3"/><path d="M3 16h7"/>',
  water: '<path d="M12 3.5s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/><path d="M9 15a3 3 0 0 0 3 3"/>',
  walk: '<circle cx="13" cy="4.5" r="1.8"/><path d="M10 21l2-6-2.5-2.5 1-5 3 3 3 1"/><path d="M8 11l1.5-3.5"/><path d="M12 15l3 2 1 4"/>',
  place: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  swap: '<path d="M7 4 4 7l3 3"/><path d="M4 7h12"/><path d="M17 20l3-3-3-3"/><path d="M20 17H8"/>',
  users: '<circle cx="9" cy="8" r="3"/><path d="M3.5 19c.5-3 3-5 5.5-5s5 2 5.5 5"/><circle cx="17" cy="9" r="2.4"/><path d="M15.5 14.2c2.3-.4 4.6 1.2 5 4.3"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4"/><path d="M12 13v3.5"/><path d="M8.5 20h7l-1-3.5h-5z"/>',
  medal: '<circle cx="12" cy="15" r="5"/><path d="M8.5 3.5 10.5 10M15.5 3.5 13.5 10"/><path d="M12 13v4"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v2.5M12 19v2.5M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M2.5 12H5M19 12h2.5M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8"/>',
  export: '<path d="M12 15V3.5"/><path d="M7.5 8 12 3.5 16.5 8"/><path d="M4 14v5.5h16V14"/>',
  backup: '<path d="M4 7c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3z"/><path d="M4 7v10c0 1.7 3.6 3 8 3s8-1.3 8-3V7"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  trash: '<path d="M4 6.5h16"/><path d="M9.5 6.5V4h5v2.5"/><path d="M6 6.5 7 20h10l1-13.5"/>',
  shield: '<path d="M12 3 4.5 6v5.5c0 4.5 3.2 8 7.5 9.5 4.3-1.5 7.5-5 7.5-9.5V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><circle cx="12" cy="7.8" r=".6" fill="currentColor"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-4-4L4 16z"/><path d="M14 6l4 4"/>',
  back: '<path d="M9 5l7 7-7 7"/>',
  chevron: '<path d="M15 6l-6 6 6 6"/>',
  check: '<path d="M5 12.5 10 17.5 19.5 7"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M8.5 3v4M15.5 3v4"/>',
  coins: '<ellipse cx="9" cy="7" rx="5.5" ry="2.5"/><path d="M3.5 7v4c0 1.4 2.5 2.5 5.5 2.5s5.5-1.1 5.5-2.5V7"/><path d="M9.5 16c.6 1.2 2.9 2 5.5 2 3 0 5.5-1.1 5.5-2.5v-4c0-1.2-1.8-2.2-4.5-2.4"/>',
  cigarette: '<rect x="2.5" y="13" width="15" height="4" rx="1"/><path d="M14 13v4"/><path d="M20 13v4"/><path d="M19.5 10c0-1.5 1.5-2 1.5-3.5"/><path d="M17 10c0-1.5 1-2 1-3"/>',
  depth: '<path d="M12 3v15"/><path d="M6.5 13 12 18.5 17.5 13"/><path d="M4 21h16"/>',
  stopwatch: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4"/><path d="M10 2.5h4"/><path d="M18.5 6.5l1.5-1.5"/>',
  camera: '<path d="M4 8h3l1.5-2.5h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  video: '<rect x="3" y="6.5" width="12.5" height="11" rx="2"/><path d="m15.5 10.5 5-3v9l-5-3"/>',
  buddy: '<circle cx="8" cy="7.5" r="2.5"/><circle cx="16" cy="7.5" r="2.5"/><path d="M3.5 18c.4-3 2.2-5 4.5-5s4 1.6 4 4.5"/><path d="M12 17.5c0-2.9 1.7-4.5 4-4.5s4.1 2 4.5 5"/>',
  user: '<circle cx="12" cy="8" r="3.8"/><path d="M4.5 20.5c.8-4 3.8-6.5 7.5-6.5s6.7 2.5 7.5 6.5"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/><path d="M3.5 3.5l17 17"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z"/>',
  stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="2"/>',
  flag: '<path d="M5 21V4"/><path d="M5 4.5h12l-2.5 4 2.5 4H5"/>',
  sparkle: '<path d="M12 3.5l1.8 5.2 5.2 1.8-5.2 1.8L12 17.5l-1.8-5.2-5.2-1.8 5.2-1.8z"/><path d="M18.5 16.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>',
  fish: '<path d="M3 12c3-4.5 9-5.5 13-1.5l4-3v9l-4-3C12 17.5 6 16.5 3 12z"/><circle cx="7.5" cy="11.3" r=".7" fill="currentColor"/>',
  file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>',
  restore: '<path d="M4 12a8 8 0 1 0 2.5-5.8"/><path d="M4 4v4.5h4.5"/>',
};

export function icon(name, cls = '') {
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;
}

/** Breathe logo: two brushed waves over the wordmark. */
export function logo({ size = 'md', tagline = true } = {}) {
  return `<div class="logo logo-${size}" aria-label="Breathe">
    <svg class="logo-waves" viewBox="0 0 120 40" aria-hidden="true">
      <defs><linearGradient id="lgw" x1="0" x2="1"><stop offset="0" stop-color="#258F78"/><stop offset=".55" stop-color="#237DA7"/><stop offset="1" stop-color="#8CC8D9"/></linearGradient></defs>
      <path d="M6 18C26 2 52 4 66 12s38 10 50-2c-8 16-34 18-52 10S22 10 6 18z" fill="url(#lgw)"/>
      <path d="M14 30c18-10 40-8 54-2s30 6 40-2c-6 10-26 13-42 8S30 25 14 30z" fill="url(#lgw)" opacity=".75"/>
    </svg>
    <div class="logo-word" lang="en" dir="ltr">Breathe</div>
    ${tagline ? '<div class="logo-tag" lang="en" dir="ltr">BREATHE • QUIT • DIVE</div>' : ''}
  </div>`;
}
