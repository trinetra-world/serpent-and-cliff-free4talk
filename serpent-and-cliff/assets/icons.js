/**
 * Crisp inline SVG icon registry. Zero emojis, zero external icon fonts.
 */

const baseAttrs =
  'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';

export const ICONS = {
  logo: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <rect x="2" y="2" width="28" height="28" rx="8" fill="#173832" stroke="#d4a353" stroke-width="1.8"/>
    <path d="M8.5 24V11.5M14.5 24V11.5M8.5 14.5h6M8.5 18.5h6M8.5 22h6" stroke="#f0c97e" stroke-width="2" stroke-linecap="round"/>
    <path d="M23.5 9.2c-2.6 0-3.2 2.2-1.8 3.8 1.5 1.7 1.8 3.5.3 5.2-1.2 1.3-3.1 1.7-3.1 3.7" stroke="#4ade80" stroke-width="2.6" stroke-linecap="round"/>
    <circle cx="24" cy="9.2" r="2.2" fill="#4ade80"/>
    <circle cx="24.7" cy="8.7" r="0.55" fill="#0f2622"/>
    <path d="M26 9.2l2.1-.7M26 9.2l2.1.7" stroke="#fb7185" stroke-width="1.1" stroke-linecap="round"/>
  </svg>`,

  users: `<svg ${baseAttrs}>
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/>
    <circle cx="9" cy="7" r="4"/>
    <path d="M22 21v-2a4 4 0 0 0-3-3.87"/>
    <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
  </svg>`,

  soundOn: `<svg ${baseAttrs}>
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
    <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>
    <path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>
  </svg>`,

  soundOff: `<svg ${baseAttrs}>
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
    <line x1="23" y1="9" x2="17" y2="15"/>
    <line x1="17" y1="9" x2="23" y2="15"/>
  </svg>`,

  rules: `<svg ${baseAttrs}>
    <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>
    <line x1="9" y1="8" x2="16" y2="8"/>
    <line x1="9" y1="12" x2="14" y2="12"/>
  </svg>`,

  reset: `<svg ${baseAttrs}>
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8"/>
    <path d="M3 3v5h5"/>
  </svg>`,

  lock: `<svg ${baseAttrs}>
    <rect x="4" y="11" width="16" height="10" rx="2"/>
    <path d="M8 11V7a4 4 0 0 1 8 0v4"/>
  </svg>`,

  unlock: `<svg ${baseAttrs}>
    <rect x="4" y="11" width="16" height="10" rx="2"/>
    <path d="M8 11V7a4 4 0 0 1 7.75-1.5"/>
  </svg>`,

  diceIcon: `<svg ${baseAttrs}>
    <rect x="3" y="3" width="18" height="18" rx="4"/>
    <circle cx="8.5" cy="8.5" r="1.2" fill="currentColor" stroke="none"/>
    <circle cx="15.5" cy="8.5" r="1.2" fill="currentColor" stroke="none"/>
    <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/>
    <circle cx="8.5" cy="15.5" r="1.2" fill="currentColor" stroke="none"/>
    <circle cx="15.5" cy="15.5" r="1.2" fill="currentColor" stroke="none"/>
  </svg>`,

  crown: `<svg ${baseAttrs}>
    <path d="M3 18L5 7l5 4 2-6 2 6 5-4 2 11H3z"/>
    <line x1="4" y1="21" x2="20" y2="21"/>
  </svg>`,

  ladder: `<svg ${baseAttrs}>
    <line x1="7" y1="3" x2="7" y2="21"/>
    <line x1="17" y1="3" x2="17" y2="21"/>
    <line x1="7" y1="7" x2="17" y2="7"/>
    <line x1="7" y1="12" x2="17" y2="12"/>
    <line x1="7" y1="17" x2="17" y2="17"/>
  </svg>`,

  serpent: `<svg ${baseAttrs}>
    <path d="M18 5c-3 0-4 2.5-2 4.5s2 4.5 0 6.5-4.5 1.5-6.5 3.5"/>
    <circle cx="18.5" cy="5" r="1.8" fill="currentColor" stroke="none"/>
    <path d="M20.5 5l2-1M20.5 5l2 1"/>
  </svg>`,

  summit: `<svg ${baseAttrs}>
    <path d="M3 20l6-11 4 6 3-5 5 10H3z"/>
    <path d="M9 9V3l5 2-5 2"/>
  </svg>`,

  close: `<svg ${baseAttrs}>
    <line x1="18" y1="6" x2="6" y2="18"/>
    <line x1="6" y1="6" x2="18" y2="18"/>
  </svg>`,

  play: `<svg ${baseAttrs}>
    <polygon points="6 4 20 12 6 20 6 4"/>
  </svg>`,

  host: `<svg ${baseAttrs}>
    <path d="M12 2l7 4v6c0 5-3.5 9-7 10-3.5-1-7-5-7-10V6l7-4z"/>
  </svg>`,

  skip: `<svg ${baseAttrs}>
    <polyline points="5 12 19 12"/>
    <polyline points="13 6 19 12 13 18"/>
  </svg>`,

  bot: `<svg ${baseAttrs}>
    <rect x="4" y="8" width="16" height="12" rx="3"/>
    <line x1="12" y1="4" x2="12" y2="8"/>
    <circle cx="12" cy="3" r="1"/>
    <circle cx="9" cy="14" r="1.2" fill="currentColor" stroke="none"/>
    <circle cx="15" cy="14" r="1.2" fill="currentColor" stroke="none"/>
  </svg>`,
};

const PIP_LAYOUTS = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};

/**
 * Render a crisp tactile ivory SVG die face for value 1..6.
 */
export function renderDieSvg(value) {
  const safeVal = Math.max(1, Math.min(6, Number(value) || 6));
  const pips = PIP_LAYOUTS[safeVal];
  const isSix = safeVal === 6;
  const pipFill = isSix ? '#b45309' : safeVal === 1 ? '#b91c1c' : '#1e293b';

  const pipNodes = pips
    .map(
      ([cx, cy]) =>
        `<circle cx="${cx}" cy="${cy}" r="9.5" fill="${pipFill}"/>` +
        `<circle cx="${cx - 2.3}" cy="${cy - 2.5}" r="2.4" fill="rgba(255,255,255,0.28)"/>`
    )
    .join('');

  return `<svg viewBox="0 0 100 100" aria-hidden="true">
    <defs>
      <linearGradient id="dieIvory" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#fffdf8"/>
        <stop offset="65%" stop-color="#f3ead9"/>
        <stop offset="100%" stop-color="#dfd0b4"/>
      </linearGradient>
    </defs>
    <rect x="3" y="3" width="94" height="94" rx="20" fill="url(#dieIvory)" stroke="${isSix ? '#d97706' : '#c8b596'}" stroke-width="3.5"/>
    <rect x="9" y="9" width="82" height="82" rx="15" fill="none" stroke="rgba(255,255,255,0.72)" stroke-width="2"/>
    ${pipNodes}
  </svg>`;
}

/**
 * Render a minimal inline SVG avatar badge for standalone preview mode.
 * Inside Free4Talk, participant avatars MUST use external-app-client.html iframes.
 */
export function renderLocalAvatarSvg(colorObj, isBot = false) {
  if (isBot) {
    return `<svg viewBox="0 0 36 36" aria-hidden="true">
      <rect width="36" height="36" rx="10" fill="${colorObj.fill}"/>
      <rect x="9" y="12" width="18" height="14" rx="4" fill="#fffdf8" fill-opacity="0.95"/>
      <line x1="18" y1="7" x2="18" y2="12" stroke="#fffdf8" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="18" cy="6.5" r="2" fill="#fde68a"/>
      <circle cx="14.5" cy="19" r="2" fill="${colorObj.rim}"/>
      <circle cx="21.5" cy="19" r="2" fill="${colorObj.rim}"/>
    </svg>`;
  }
  return `<svg viewBox="0 0 36 36" aria-hidden="true">
    <rect width="36" height="36" rx="10" fill="${colorObj.fill}"/>
    <circle cx="18" cy="14" r="6" fill="#fffdf8" fill-opacity="0.95"/>
    <path d="M8 30c1.6-5.5 5.6-8 10-8s8.4 2.5 10 8" fill="#fffdf8" fill-opacity="0.95"/>
  </svg>`;
}
