export const BOARD_SIZE = 10;
export const TOTAL_CELLS = 100;
export const CELL_SIZE = 100;
export const VIEWBOX_SIZE = BOARD_SIZE * CELL_SIZE;

/**
 * 8 handcrafted cliff ladders (bottom -> top) using 4 visually distinct archetypes:
 *   - 'rope'   : braided hemp bridge ladder with weathered bowed planks
 *   - 'timber' : heavy notched oak rails with iron nailheads
 *   - 'bamboo' : segmented expedition bamboo poles with twine cross-lashings
 *   - 'gilded' : ornate bronze-and-gold summit approach ladder
 * All 32 snake/ladder endpoints are strictly unique and exclude cells 1 and 100.
 */
export const LADDERS = [
  { id: 'ladder-1', from: 4, to: 25, archetype: 'rope' },
  { id: 'ladder-2', from: 13, to: 46, archetype: 'timber' },
  { id: 'ladder-3', from: 21, to: 42, archetype: 'bamboo' },
  { id: 'ladder-4', from: 33, to: 49, archetype: 'rope' },
  { id: 'ladder-5', from: 50, to: 69, archetype: 'bamboo' },
  { id: 'ladder-6', from: 57, to: 76, archetype: 'timber' },
  { id: 'ladder-7', from: 62, to: 81, archetype: 'timber' },
  { id: 'ladder-8', from: 74, to: 92, archetype: 'gilded' },
];

/**
 * 8 distinct serpent species (head -> tail) rendered as true variable-width
 * tapered SVG ribbons clipped with species-specific dorsal markings and skulls.
 * Curves are tuned to sweep organically through open corridors, keeping tile numbers clear.
 */
export const SNAKES = [
  {
    id: 'snake-coral',
    name: 'Amber Coral',
    from: 27,
    to: 5,
    primary: '#d97706',
    secondary: '#fef3c7',
    bandDark: '#451a03',
    belly: '#fde68a',
    accent: '#5c2208',
    eye: '#fef08a',
    pattern: 'triband',
    headShape: 'sleek',
    maxWidth: 24,
    curve: [
      { dx: -16, dy: 58 },
      { dx: -92, dy: 112 },
      { dx: -158, dy: 162 },
    ],
  },
  {
    id: 'snake-jade',
    name: 'Jade Pit Viper',
    from: 38,
    to: 18,
    primary: '#0f766e',
    secondary: '#5eead4',
    belly: '#ccfbf1',
    accent: '#0a3d39',
    eye: '#fde047',
    pattern: 'diamonds',
    headShape: 'spade',
    maxWidth: 26,
    curve: [
      { dx: 48, dy: 50 },
      { dx: -36, dy: 112 },
      { dx: 22, dy: 166 },
    ],
  },
  {
    id: 'snake-crimson',
    name: 'Crimson Sidewinder',
    from: 54,
    to: 31,
    primary: '#b91c1c',
    secondary: '#fca5a5',
    belly: '#fee2e2',
    accent: '#450a0a',
    eye: '#fef08a',
    pattern: 'chevrons',
    headShape: 'horned',
    maxWidth: 26,
    curve: [
      { dx: 58, dy: 72 },
      { dx: 178, dy: 120 },
      { dx: 256, dy: 168 },
    ],
  },
  {
    id: 'snake-emerald',
    name: 'Emerald Mamba',
    from: 66,
    to: 45,
    primary: '#15803d',
    secondary: '#86efac',
    belly: '#dcfce7',
    accent: '#0d3e20',
    eye: '#fef9c3',
    pattern: 'emeraldDiamonds',
    headShape: 'sleek',
    maxWidth: 22,
    curve: [
      { dx: -42, dy: 48 },
      { dx: -14, dy: 114 },
      { dx: -80, dy: 168 },
    ],
  },
  {
    id: 'snake-krait',
    name: 'Azure Sea Krait',
    from: 79,
    to: 59,
    primary: '#0369a1',
    secondary: '#e0f2fe',
    bandDark: '#082f49',
    belly: '#bae6fd',
    accent: '#082f49',
    eye: '#fde68a',
    pattern: 'seabands',
    headShape: 'sleek',
    tailShape: 'paddle',
    maxWidth: 24,
    curve: [
      { dx: 46, dy: 52 },
      { dx: -24, dy: 116 },
      { dx: 36, dy: 168 },
    ],
  },
  {
    id: 'snake-cobra',
    name: 'Royal Indigo Cobra',
    from: 87,
    to: 24,
    primary: '#4338ca',
    secondary: '#c7d2fe',
    belly: '#e0e7ff',
    accent: '#1e1b4b',
    eye: '#facc15',
    pattern: 'hoodScales',
    headShape: 'cobra',
    maxWidth: 30,
    curve: [
      { dx: -116, dy: 72 },
      { dx: -248, dy: 210 },
      { dx: -286, dy: 360 },
      { dx: -236, dy: 500 },
    ],
  },
  {
    id: 'snake-obsidian',
    name: 'Obsidian Viper',
    from: 95,
    to: 72,
    primary: '#334155',
    secondary: '#94a3b8',
    belly: '#f87171',
    accent: '#0f172a',
    eye: '#fb7185',
    pattern: 'armor',
    headShape: 'spade',
    maxWidth: 25,
    curve: [
      { dx: 118, dy: 34 },
      { dx: 184, dy: 118 },
      { dx: 254, dy: 178 },
    ],
  },
  {
    id: 'snake-python',
    name: 'Golden Python',
    from: 99,
    to: 64,
    primary: '#92400e',
    secondary: '#fbbf24',
    belly: '#fef3c7',
    accent: '#3b1503',
    eye: '#fde047',
    pattern: 'saddles',
    headShape: 'python',
    maxWidth: 28,
    curve: [
      { dx: 64, dy: 76 },
      { dx: 158, dy: 152 },
      { dx: 146, dy: 246 },
    ],
  },
];

export const LADDER_MAP = new Map(LADDERS.map((l) => [l.from, l]));
export const SNAKE_MAP = new Map(SNAKES.map((s) => [s.from, s]));

export const PLAYER_PALETTE = [
  { name: 'Terracotta', fill: '#dc4f38', rim: '#7f1d1d', light: '#fecaca' },
  { name: 'Lagoon', fill: '#0284c7', rim: '#0c4a6e', light: '#bae6fd' },
  { name: 'Marigold', fill: '#d97706', rim: '#78350f', light: '#fde68a' },
  { name: 'Pine', fill: '#15803d', rim: '#14532d', light: '#bbf7d0' },
  { name: 'Plum', fill: '#7e22ce', rim: '#3b0764', light: '#e9d5ff' },
  { name: 'Coral', fill: '#be185d', rim: '#500724', light: '#fbcfe8' },
  { name: 'Slate', fill: '#334155', rim: '#0f172a', light: '#cbd5e1' },
  { name: 'Teal', fill: '#0f766e', rim: '#134e4a', light: '#99f6e4' },
];

export function cellToRowCol(cell) {
  const clamped = Math.max(1, Math.min(TOTAL_CELLS, cell));
  const index = clamped - 1;
  const row = Math.floor(index / BOARD_SIZE);
  const offset = index % BOARD_SIZE;
  const col = row % 2 === 0 ? offset : BOARD_SIZE - 1 - offset;
  return { row, col };
}

export function cellToCoords(cell) {
  if (cell <= 0) {
    return { x: 24, y: 976, tileX: 0, tileY: 900, row: 0, col: -1 };
  }
  const { row, col } = cellToRowCol(cell);
  const tileX = col * CELL_SIZE;
  const tileY = (BOARD_SIZE - 1 - row) * CELL_SIZE;
  return {
    x: tileX + CELL_SIZE / 2,
    y: tileY + CELL_SIZE / 2,
    tileX,
    tileY,
    row,
    col,
  };
}

/**
 * Build a smooth centerline SVG path string through head, control waypoints, and tail.
 * Endpoints are nudged gently toward the center-right of tiles so top-left numbers stay clear.
 */
export function buildSnakePathD(snake) {
  const rawStart = cellToCoords(snake.from);
  const rawEnd = cellToCoords(snake.to);
  const start = { x: rawStart.x + 8, y: rawStart.y + 9 };
  const end = { x: rawEnd.x + 4, y: rawEnd.y + 6 };

  const pts = [
    start,
    ...snake.curve.map((c) => ({
      x: Math.max(42, Math.min(958, start.x + c.dx)),
      y: Math.max(44, Math.min(958, start.y + c.dy)),
    })),
    end,
  ];

  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const midX = (pts[i].x + pts[i + 1].x) / 2;
    const midY = (pts[i].y + pts[i + 1].y) / 2;
    d += ` Q ${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)}`;
  }
  const last = pts[pts.length - 1];
  const prev = pts[pts.length - 2];
  d += ` Q ${prev.x.toFixed(1)} ${prev.y.toFixed(1)} ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return { d, start, end, pts };
}
