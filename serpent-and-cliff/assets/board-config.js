export const BOARD_SIZE = 10;
export const TOTAL_CELLS = 100;
export const CELL_SIZE = 100;
export const VIEWBOX_SIZE = BOARD_SIZE * CELL_SIZE;

/**
 * 8 handcrafted cliff ladders (bottom -> top).
 * All 32 snake/ladder endpoints are strictly unique and exclude cells 1 and 100.
 */
export const LADDERS = [
  { id: 'ladder-1', from: 4, to: 25, style: 'cedar' },
  { id: 'ladder-2', from: 13, to: 46, style: 'birch' },
  { id: 'ladder-3', from: 21, to: 42, style: 'cedar' },
  { id: 'ladder-4', from: 33, to: 49, style: 'oak' },
  { id: 'ladder-5', from: 50, to: 69, style: 'birch' },
  { id: 'ladder-6', from: 57, to: 76, style: 'oak' },
  { id: 'ladder-7', from: 62, to: 81, style: 'cedar' },
  { id: 'ladder-8', from: 74, to: 92, style: 'gold' },
];

/**
 * 8 distinct serpent species (head -> tail).
 * Control offsets define graceful sinuous S-curves in SVG board coordinates.
 */
export const SNAKES = [
  {
    id: 'snake-coral',
    name: 'Amber Coral',
    from: 27,
    to: 5,
    primary: '#d97706',
    secondary: '#fde68a',
    belly: '#fef3c7',
    accent: '#7c2d12',
    eye: '#fef08a',
    pattern: 'bands',
    thickness: 17,
    curve: [
      { dx: -44, dy: 46 },
      { dx: -102, dy: 96 },
      { dx: -158, dy: 148 },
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
    accent: '#134e4a',
    eye: '#fde047',
    pattern: 'diamonds',
    thickness: 17,
    curve: [
      { dx: 52, dy: 48 },
      { dx: -44, dy: 108 },
      { dx: 20, dy: 162 },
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
    thickness: 18,
    curve: [
      { dx: 64, dy: 64 },
      { dx: 188, dy: 106 },
      { dx: 242, dy: 158 },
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
    accent: '#14532d',
    eye: '#fef9c3',
    pattern: 'diamonds',
    thickness: 17,
    curve: [
      { dx: -54, dy: 42 },
      { dx: -12, dy: 108 },
      { dx: -82, dy: 164 },
    ],
  },
  {
    id: 'snake-krait',
    name: 'Azure Sea Krait',
    from: 79,
    to: 59,
    primary: '#0369a1',
    secondary: '#7dd3fc',
    belly: '#e0f2fe',
    accent: '#0c4a6e',
    eye: '#fde68a',
    pattern: 'bands',
    thickness: 16,
    curve: [
      { dx: 52, dy: 48 },
      { dx: -30, dy: 110 },
      { dx: 36, dy: 164 },
    ],
  },
  {
    id: 'snake-cobra',
    name: 'Royal Indigo Cobra',
    from: 87,
    to: 24,
    primary: '#4338ca',
    secondary: '#a5b4fc',
    belly: '#e0e7ff',
    accent: '#1e1b4b',
    eye: '#facc15',
    pattern: 'hood',
    thickness: 20,
    curve: [
      { dx: -126, dy: 60 },
      { dx: -242, dy: 190 },
      { dx: -292, dy: 345 },
      { dx: -240, dy: 492 },
    ],
  },
  {
    id: 'snake-obsidian',
    name: 'Obsidian Viper',
    from: 95,
    to: 72,
    primary: '#334155',
    secondary: '#94a3b8',
    belly: '#e2e8f0',
    accent: '#0f172a',
    eye: '#fb7185',
    pattern: 'chevrons',
    thickness: 17,
    curve: [
      { dx: 118, dy: 20 },
      { dx: 178, dy: 112 },
      { dx: 246, dy: 174 },
    ],
  },
  {
    id: 'snake-python',
    name: 'Golden Python',
    from: 99,
    to: 64,
    primary: '#92400e',
    secondary: '#f59e0b',
    belly: '#fef3c7',
    accent: '#451a03',
    eye: '#fde047',
    pattern: 'diamonds',
    thickness: 18,
    curve: [
      { dx: 64, dy: 68 },
      { dx: 162, dy: 148 },
      { dx: 140, dy: 242 },
    ],
  },
];

export const LADDER_MAP = new Map(LADDERS.map((l) => [l.from, l]));
export const SNAKE_MAP = new Map(SNAKES.map((s) => [s.from, s]));

export const PLAYER_PALETTE = [
  { name: 'Terracotta', fill: '#e0533c', rim: '#7f1d1d', light: '#fecaca' },
  { name: 'Lagoon', fill: '#0284c7', rim: '#0c4a6e', light: '#bae6fd' },
  { name: 'Marigold', fill: '#d97706', rim: '#78350f', light: '#fde68a' },
  { name: 'Pine', fill: '#15803d', rim: '#14532d', light: '#bbf7d0' },
  { name: 'Plum', fill: '#7e22ce', rim: '#3b0764', light: '#e9d5ff' },
  { name: 'Coral', fill: '#be185d', rim: '#500724', light: '#fbcfe8' },
  { name: 'Slate', fill: '#334155', rim: '#0f172a', light: '#cbd5e1' },
  { name: 'Teal', fill: '#0f766e', rim: '#134e4a', light: '#99f6e4' },
];

/**
 * Convert a 1..100 cell number to its grid row (0=bottom, 9=top) and col (0=left, 9=right).
 */
export function cellToRowCol(cell) {
  const clamped = Math.max(1, Math.min(TOTAL_CELLS, cell));
  const index = clamped - 1;
  const row = Math.floor(index / BOARD_SIZE);
  const offset = index % BOARD_SIZE;
  const col = row % 2 === 0 ? offset : BOARD_SIZE - 1 - offset;
  return { row, col };
}

/**
 * Convert a 1..100 cell number to SVG top-left tile origin and center coordinates.
 */
export function cellToCoords(cell) {
  if (cell <= 0) {
    // Basecamp staging dock just off the bottom-left edge of cell 1.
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
 * Build a smooth SVG cubic/Catmull-Rom-like path string through the snake head,
 * curated control waypoints (relative to head), and tail.
 */
export function buildSnakePathD(snake) {
  const start = cellToCoords(snake.from);
  const end = cellToCoords(snake.to);
  const pts = [
    { x: start.x, y: start.y },
    ...snake.curve.map((c) => ({
      x: Math.max(36, Math.min(964, start.x + c.dx)),
      y: Math.max(36, Math.min(964, start.y + c.dy)),
    })),
    { x: end.x, y: end.y },
  ];

  // Smooth quadratic chain using midpoints for organic serpentine flow.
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
