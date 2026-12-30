/**
 * High-craft SVG tabletop board renderer for Serpent and Cliff (v2).
 * - Textured sandstone/sage/ridge tiles with etched natural numbers (zero sticker boxes!)
 * - 4 distinct ladder archetypes: rope bridge, heavy timber, bamboo expedition, gilded summit
 * - 8 variable-width tapered serpent silhouettes with clipped species markings & custom skulls
 * - Single viewBox="0 0 1000 1000" for zero misalignment at any screen size
 */

import {
  BOARD_SIZE,
  CELL_SIZE,
  LADDERS,
  SNAKES,
  buildSnakePathD,
  cellToCoords,
  cellToRowCol,
} from './board-config.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

function el(tag, attrs = {}, parent = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  if (parent) parent.appendChild(node);
  return node;
}

const TOKEN_OFFSETS = [
  [{ dx: 0, dy: 2 }],
  [
    { dx: -15, dy: -4 },
    { dx: 15, dy: 10 },
  ],
  [
    { dx: 0, dy: -14 },
    { dx: -16, dy: 12 },
    { dx: 16, dy: 12 },
  ],
  [
    { dx: -15, dy: -12 },
    { dx: 15, dy: -12 },
    { dx: -15, dy: 14 },
    { dx: 15, dy: 14 },
  ],
];

/**
 * Compute an organic variable-width snake body silhouette polygon from a centerline SVG path.
 */
function buildTaperedRibbonD(pathEl, totalLen, maxWidth, tailShape = 'pointed') {
  const samples = 56;
  const left = [];
  const right = [];

  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const dist = t * totalLen;
    const p = pathEl.getPointAtLength(dist);
    const pPrev = pathEl.getPointAtLength(Math.max(0, dist - 2.5));
    const pNext = pathEl.getPointAtLength(Math.min(totalLen, dist + 2.5));
    const dx = pNext.x - pPrev.x;
    const dy = pNext.y - pPrev.y;
    const mag = Math.hypot(dx, dy) || 1;
    const nx = -dy / mag;
    const ny = dx / mag;

    // Anatomical profile: slightly narrower neck behind skull -> muscular mid-torso -> tapered tail
    let widthFactor;
    if (t < 0.08) {
      widthFactor = 0.62 + (t / 0.08) * 0.28;
    } else if (t < 0.36) {
      widthFactor = 0.9 + Math.sin(((t - 0.08) / 0.28) * Math.PI) * 0.14;
    } else if (tailShape === 'paddle' && t > 0.88) {
      const pt = (t - 0.88) / 0.12;
      widthFactor = Math.max(0.18, 0.34 + Math.sin(pt * Math.PI) * 0.28 - pt * 0.16);
    } else {
      const tt = (t - 0.36) / 0.64;
      widthFactor = Math.max(0.08, 0.9 * Math.pow(1 - tt, 1.05));
    }

    const hw = (maxWidth * widthFactor) / 2;
    left.push([p.x + nx * hw, p.y + ny * hw]);
    right.push([p.x - nx * hw, p.y - ny * hw]);
  }

  let d = `M ${left[0][0].toFixed(1)} ${left[0][1].toFixed(1)}`;
  for (let i = 1; i < left.length; i++) {
    d += ` L ${left[i][0].toFixed(1)} ${left[i][1].toFixed(1)}`;
  }
  const tip = pathEl.getPointAtLength(totalLen);
  const prevTip = pathEl.getPointAtLength(Math.max(0, totalLen - 10));
  const tangMag = Math.hypot(tip.x - prevTip.x, tip.y - prevTip.y) || 1;
  const tx = (tip.x - prevTip.x) / tangMag;
  const ty = (tip.y - prevTip.y) / tangMag;
  const ext = tailShape === 'paddle' ? 14 : 11;
  d += ` L ${(tip.x + tx * ext).toFixed(1)} ${(tip.y + ty * ext).toFixed(1)}`;
  for (let i = right.length - 1; i >= 0; i--) {
    d += ` L ${right[i][0].toFixed(1)} ${right[i][1].toFixed(1)}`;
  }
  return `${d} Z`;
}

export class BoardRenderer {
  constructor(svgElement) {
    this.svg = svgElement;
    this.defs = null;
    this.tileLayer = null;
    this.contourLayer = null;
    this.ladderLayer = null;
    this.snakeLayer = null;
    this.tokenLayer = null;
    this.fxLayer = null;

    this.snakeCurves = new Map();
    this.ladderMeta = new Map();
    this.tokenNodes = new Map();
    this._renderStaticBoard();
  }

  _renderStaticBoard() {
    this.svg.textContent = '';

    this.defs = el('defs', {}, this.svg);
    this._buildDefs();

    this.tileLayer = el('g', { id: 'layer-tiles' }, this.svg);
    this.contourLayer = el('g', { id: 'layer-contours', 'pointer-events': 'none', opacity: 0.22 }, this.svg);
    // Strict physical z-order: printed tile numbers sit BELOW ladders, snakes, and tokens
    this.numberLayer = el('g', { id: 'layer-numbers', 'pointer-events': 'none' }, this.svg);
    this.ladderLayer = el('g', { id: 'layer-ladders' }, this.svg);
    this.snakeLayer = el('g', { id: 'layer-snakes' }, this.svg);
    this.tokenLayer = el('g', { id: 'layer-tokens' }, this.svg);
    this.fxLayer = el('g', { id: 'layer-fx', 'pointer-events': 'none' }, this.svg);

    this.obstacles = []; // Array<{ x, y, r }> for exact clearance-checked number placement

    this._renderTiles();
    this._renderContours();
    this._renderLadders();
    this._renderSnakes();
    this._renderPrintedNumbers();
  }

  _buildDefs() {
    // Grounded soft shadow for ladders & serpents
    const drop = el('filter', { id: 'softDrop', x: '-22%', y: '-22%', width: '144%', height: '144%' }, this.defs);
    el('feDropShadow', { dx: 1.5, dy: 4.5, stdDeviation: 3.4, 'flood-color': '#1f150b', 'flood-opacity': 0.34 }, drop);

    // Subtle stone micro-grain texture overlay baked once
    const grain = el('filter', { id: 'stoneGrain', x: '0%', y: '0%', width: '100%', height: '100%' }, this.defs);
    el('feTurbulence', { type: 'fractalNoise', baseFrequency: '0.78', numOctaves: 2, seed: 11, result: 'noise' }, grain);
    el('feColorMatrix', {
      type: 'matrix',
      values: '0 0 0 0 0.34  0 0 0 0 0.24  0 0 0 0 0.14  0 0 0 0.055 0',
      in: 'noise',
    }, grain);

    // Rich tabletop stone tile palettes
    const makeGrad = (id, stops) => {
      const g = el('linearGradient', { id, x1: 0, y1: 0, x2: 1, y2: 1 }, this.defs);
      for (const [offset, color] of stops) el('stop', { offset, 'stop-color': color }, g);
    };

    makeGrad('tileWarm', [
      ['0%', '#f6ecd6'],
      ['55%', '#ecdec2'],
      ['100%', '#dfd0b0'],
    ]);
    makeGrad('tileSage', [
      ['0%', '#d9e7dc'],
      ['55%', '#cadbcd'],
      ['100%', '#b6cabd'],
    ]);
    makeGrad('tileRidge', [
      ['0%', '#edd5b4'],
      ['55%', '#e0c29a'],
      ['100%', '#cfa97a'],
    ]);
    makeGrad('tileSlate', [
      ['0%', '#e1d7c6'],
      ['100%', '#c9bca5'],
    ]);
    makeGrad('tileSummit', [
      ['0%', '#fef08a'],
      ['48%', '#eab308'],
      ['100%', '#b45309'],
    ]);
    makeGrad('tileStart', [
      ['0%', '#6ee7b7'],
      ['55%', '#34d399'],
      ['100%', '#059669'],
    ]);

    // Metallic gold gradient for gilded summit ladder
    makeGrad('goldRail', [
      ['0%', '#fef08a'],
      ['38%', '#d99826'],
      ['78%', '#92570f'],
      ['100%', '#f5c45e'],
    ]);

    // Pawn dome sheen
    const pawnSheen = el('radialGradient', { id: 'pawnSheen', cx: '32%', cy: '26%', r: '65%' }, this.defs);
    el('stop', { offset: '0%', 'stop-color': '#ffffff', 'stop-opacity': 0.58 }, pawnSheen);
    el('stop', { offset: '55%', 'stop-color': '#ffffff', 'stop-opacity': 0.06 }, pawnSheen);
    el('stop', { offset: '100%', 'stop-color': '#000000', 'stop-opacity': 0.28 }, pawnSheen);

    // Summit radial glow
    const summitGlow = el('radialGradient', { id: 'summitGlowGrad', cx: '50%', cy: '50%', r: '50%' }, this.defs);
    el('stop', { offset: '0%', 'stop-color': '#fef9c3', 'stop-opacity': 0.95 }, summitGlow);
    el('stop', { offset: '58%', 'stop-color': '#f59e0b', 'stop-opacity': 0.32 }, summitGlow);
    el('stop', { offset: '100%', 'stop-color': '#f59e0b', 'stop-opacity': 0 }, summitGlow);
  }

  _renderTiles() {
    // Deep carved stone mortar bed
    el('rect', { x: 0, y: 0, width: 1000, height: 1000, fill: '#9f8767' }, this.tileLayer);

    const snakeHeads = new Set(SNAKES.map((s) => s.from));
    const ladderBottoms = new Set(LADDERS.map((l) => l.from));

    for (let cell = 1; cell <= 100; cell++) {
      const { row, col } = cellToRowCol(cell);
      const x = col * CELL_SIZE;
      const y = (BOARD_SIZE - 1 - row) * CELL_SIZE;
      const isEven = (row + col) % 2 === 0;

      let fill = isEven ? 'url(#tileWarm)' : 'url(#tileSage)';
      if (row === 8 || row === 9) {
        fill = isEven ? 'url(#tileRidge)' : 'url(#tileSlate)';
      } else if (row === 4 || row === 5) {
        fill = isEven ? 'url(#tileWarm)' : 'url(#tileSage)';
      }
      if (cell === 100) fill = 'url(#tileSummit)';
      if (cell === 1) fill = 'url(#tileStart)';

      const g = el('g', { 'data-cell': cell }, this.tileLayer);

      // Recessed carved tile shadow rim
      el(
        'rect',
        {
          x: x + 2,
          y: y + 2,
          width: CELL_SIZE - 4,
          height: CELL_SIZE - 4,
          rx: 8,
          fill,
          stroke: cell === 100 ? '#78350f' : cell === 1 ? '#065f46' : 'rgba(62, 43, 22, 0.22)',
          'stroke-width': cell === 100 || cell === 1 ? 2.4 : 1.15,
        },
        g
      );

      // Top inner light bevel & bottom depth bevel
      el(
        'path',
        {
          d: `M ${x + 10} ${y + 4.5} L ${x + CELL_SIZE - 10} ${y + 4.5}`,
          stroke: 'rgba(255, 252, 240, 0.56)',
          'stroke-width': 1.5,
          'stroke-linecap': 'round',
        },
        g
      );
      el(
        'path',
        {
          d: `M ${x + 10} ${y + CELL_SIZE - 4.5} L ${x + CELL_SIZE - 10} ${y + CELL_SIZE - 4.5}`,
          stroke: 'rgba(60, 40, 20, 0.14)',
          'stroke-width': 1.4,
          'stroke-linecap': 'round',
        },
        g
      );

      // Subtle hazard/opportunity indicator ring printed on tile surface
      if (snakeHeads.has(cell)) {
        el(
          'circle',
          {
            cx: x + 56,
            cy: y + 58,
            r: 28,
            fill: 'rgba(185, 28, 28, 0.09)',
            stroke: 'rgba(185, 28, 28, 0.28)',
            'stroke-width': 1.4,
            'stroke-dasharray': '4 3',
          },
          g
        );
      } else if (ladderBottoms.has(cell)) {
        el(
          'circle',
          {
            cx: x + 52,
            cy: y + 56,
            r: 28,
            fill: 'rgba(16, 185, 129, 0.11)',
            stroke: 'rgba(5, 150, 105, 0.34)',
            'stroke-width': 1.4,
            'stroke-dasharray': '4 3',
          },
          g
        );
      }

      // Cell 1 Basecamp trailhead emblem
      if (cell === 1) {
        const flag = el('g', { transform: `translate(${x + 58}, ${y + 52})` }, g);
        el('ellipse', { cx: 0, cy: 18, rx: 22, ry: 7, fill: 'rgba(6, 78, 59, 0.22)' }, flag);
        el('path', { d: 'M-12 16 L-12 -14', stroke: '#064e3b', 'stroke-width': 3.2, 'stroke-linecap': 'round' }, flag);
        el('path', { d: 'M-11 -13 L12 -5 L-11 4 Z', fill: '#065f46' }, flag);
        const lbl = el(
          'text',
          {
            x: x + 68,
            y: y + 22,
            'text-anchor': 'middle',
            'font-size': 10.5,
            'font-weight': 800,
            'letter-spacing': '0.07em',
            fill: '#064e3b',
          },
          g
        );
        lbl.textContent = 'START';
      }

      // Cell 100 Gilded Summit Peak
      if (cell === 100) {
        el('circle', { cx: x + 50, cy: y + 52, r: 44, fill: 'url(#summitGlowGrad)', class: 'summit-glow' }, g);
        const crest = el('g', { transform: `translate(${x + 50}, ${y + 62})` }, g);
        el('path', { d: 'M-26 18 L-7 -16 L5 4 L15 -11 L26 18 Z', fill: '#78350f', opacity: 0.92 }, crest);
        el('path', { d: 'M-13 -4 L-7 -16 L0 -2 L-5 -5 Z', fill: '#fef3c7' }, crest);
        el('line', { x1: -7, y1: -16, x2: -7, y2: -36, stroke: '#451a03', 'stroke-width': 2.8, 'stroke-linecap': 'round' }, crest);
        el('path', { d: 'M-6 -36 L14 -28 L-6 -20 Z', fill: '#dc2626', stroke: '#7f1d1d', 'stroke-width': 1.1 }, crest);
      }
    }

    // Subtle procedural stone grain pass across the whole board
    el('rect', { x: 0, y: 0, width: 1000, height: 1000, filter: 'url(#stoneGrain)', 'pointer-events': 'none' }, this.tileLayer);
  }

  _renderContours() {
    // Delicate topographic cliff lines echoing a mountain ascent
    const paths = [
      'M -20 820 Q 190 760 320 840 T 680 790 T 1040 860',
      'M -20 620 Q 160 560 380 650 T 760 570 T 1040 640',
      'M -20 390 Q 220 320 440 410 T 800 320 T 1040 390',
      'M -20 180 Q 180 120 420 200 T 790 130 T 1040 190',
    ];
    for (const d of paths) {
      el(
        'path',
        {
          d,
          fill: 'none',
          stroke: '#7c5c39',
          'stroke-width': 1.4,
          'stroke-dasharray': '6 6',
        },
        this.contourLayer
      );
    }
  }

  _renderLadders() {
    for (const ladder of LADDERS) {
      const from = cellToCoords(ladder.from);
      const to = cellToCoords(ladder.to);
      this.ladderMeta.set(ladder.id, { fromCoords: from, toCoords: to });

      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const len = Math.hypot(dx, dy);
      const ux = dx / len;
      const uy = dy / len;
      const nx = -uy;
      const ny = ux;
      const g = el('g', { id: ladder.id, class: 'ladder-group', filter: 'url(#softDrop)' }, this.ladderLayer);

      if (ladder.archetype === 'rope') {
        this._drawRopeBridgeLadder(g, from, to, dx, dy, len, nx, ny);
      } else if (ladder.archetype === 'bamboo') {
        this._drawBambooLadder(g, from, to, dx, dy, len, nx, ny);
      } else if (ladder.archetype === 'gilded') {
        this._drawGildedSummitLadder(g, from, to, dx, dy, len, nx, ny);
      } else {
        this._drawTimberLadder(g, from, to, dx, dy, len, nx, ny);
      }

      // Record ladder obstacle corridor for natural unobstructed printed numbers
      const ladderSamples = Math.max(8, Math.ceil(len / 14));
      for (let i = 0; i <= ladderSamples; i++) {
        const t = i / ladderSamples;
        const cx = from.x + dx * t;
        const cy = from.y + dy * t;
        this.obstacles.push({ x: cx, y: cy, r: ladder.archetype === 'bamboo' ? 24 : 23 });
      }

      // Base entry marker ring
      el(
        'circle',
        {
          cx: (from.x + ux * 9).toFixed(1),
          cy: (from.y + uy * 9).toFixed(1),
          r: 4,
          fill: ladder.archetype === 'gilded' ? '#fde047' : '#34d399',
          stroke: '#064e3b',
          'stroke-width': 1.2,
        },
        g
      );
    }
  }

  /**
   * Render all 100 cell numbers strictly BELOW ladders & snakes, printed flat
   * on each tile with ZERO sticker rectangles and ZERO floating halo outlines.
   * Each tile picks its cleanest unobstructed corner (preferring top-left).
   */
  _renderPrintedNumbers() {
    const snakeHeads = new Set(SNAKES.map((s) => s.from));
    const ladderBottoms = new Set(LADDERS.map((l) => l.from));
    const minClearanceFor = (bx1, by1, bx2, by2) => {
      const pts = [
        [bx1, by1],
        [bx2, by1],
        [bx1, by2],
        [bx2, by2],
        [(bx1 + bx2) / 2, (by1 + by2) / 2],
        [(bx1 + bx2) / 2, by1],
        [(bx1 + bx2) / 2, by2],
      ];
      let minDist = Infinity;
      for (const obs of this.obstacles) {
        // Fast bounding reject
        if (
          obs.x + obs.r + 30 < bx1 ||
          obs.x - obs.r - 30 > bx2 ||
          obs.y + obs.r + 30 < by1 ||
          obs.y - obs.r - 30 > by2
        ) {
          continue;
        }
        for (const [px, py] of pts) {
          const d = Math.hypot(px - obs.x, py - obs.y) - obs.r;
          if (d < minDist) minDist = d;
        }
      }
      return minDist;
    };

    for (let cell = 1; cell <= 100; cell++) {
      const { row, col } = cellToRowCol(cell);
      const x = col * CELL_SIZE;
      const y = (BOARD_SIZE - 1 - row) * CELL_SIZE;
      const fontSize = cell === 100 ? 22 : 23;
      const estW = cell === 100 ? 40 : cell >= 10 ? 29 : 15;
      const estH = 19;

      // Candidate natural positions printed flat inside the tile
      const candidates =
        cell === 1 || cell === 100
          ? [{ anchor: 'start', tx: x + 9, ty: y + 27, bx1: x + 9, by1: y + 8, bx2: x + 9 + estW, by2: y + 27 }]
          : [
              // 1. Top-left (preferred classic reading anchor)
              { anchor: 'start', tx: x + 9, ty: y + 27, bx1: x + 9, by1: y + 8, bx2: x + 9 + estW, by2: y + 27 },
              // 2. Top-right
              { anchor: 'end', tx: x + 91, ty: y + 27, bx1: x + 91 - estW, by1: y + 8, bx2: x + 91, by2: y + 27 },
              // 3. Bottom-right
              { anchor: 'end', tx: x + 91, ty: y + 90, bx1: x + 91 - estW, by1: y + 90 - estH, bx2: x + 91, by2: y + 90 },
              // 4. Bottom-left
              { anchor: 'start', tx: x + 9, ty: y + 90, bx1: x + 9, by1: y + 90 - estH, bx2: x + 9 + estW, by2: y + 90 },
              // 5. Mid-left fallback
              { anchor: 'start', tx: x + 9, ty: y + 58, bx1: x + 9, by1: y + 39, bx2: x + 9 + estW, by2: y + 58 },
              // 6. Mid-right fallback
              { anchor: 'end', tx: x + 91, ty: y + 58, bx1: x + 91 - estW, by1: y + 39, bx2: x + 91, by2: y + 58 },
              // 7. Top-center fallback
              { anchor: 'middle', tx: x + 50, ty: y + 27, bx1: x + 50 - estW / 2, by1: y + 8, bx2: x + 50 + estW / 2, by2: y + 27 },
              // 8. Bottom-center fallback
              { anchor: 'middle', tx: x + 50, ty: y + 90, bx1: x + 50 - estW / 2, by1: y + 90 - estH, bx2: x + 50 + estW / 2, by2: y + 90 },
            ];

      let chosen = candidates[0];
      let bestClearance = minClearanceFor(chosen.bx1, chosen.by1, chosen.bx2, chosen.by2);

      // Prefer TL whenever it has comfortable clearance (>= 4px); otherwise pick clearest spot
      if (bestClearance < 4 && candidates.length > 1) {
        for (let i = 1; i < candidates.length; i++) {
          const c = candidates[i];
          const clr = minClearanceFor(c.bx1, c.by1, c.bx2, c.by2);
          if (clr > bestClearance) {
            bestClearance = clr;
            chosen = c;
          }
        }
      }

      const numColor =
        cell === 100
          ? '#451a03'
          : cell === 1
            ? '#064e3b'
            : snakeHeads.has(cell)
              ? '#8f1d1d'
              : ladderBottoms.has(cell)
                ? '#065f46'
                : '#3a2b1c';

      const text = el(
        'text',
        {
          x: chosen.tx,
          y: chosen.ty,
          'text-anchor': chosen.anchor,
          fill: numColor,
          'font-size': fontSize,
          'font-weight': 800,
          'font-family': 'ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          'letter-spacing': '-0.03em',
          'data-cell-number': cell,
          'data-clearance': Math.round(bestClearance),
        },
        this.numberLayer
      );
      text.textContent = String(cell);

      // Subtle small status indicator dot tucked cleanly next to hazard/climb tile number
      if (snakeHeads.has(cell) || ladderBottoms.has(cell)) {
        const dotX = chosen.anchor === 'end' ? chosen.bx1 - 7 : chosen.anchor === 'middle' ? x + 89 : chosen.bx2 + 7;
        const dotY = chosen.ty - 7.5;
        el(
          'circle',
          {
            cx: Math.max(x + 9, Math.min(x + 91, dotX)),
            cy: dotY,
            r: 3.6,
            fill: snakeHeads.has(cell) ? '#dc2626' : '#059669',
            opacity: 0.85,
          },
          this.numberLayer
        );
      }

      // Subtle winding direction chevron placed in an opposite open corner
      if (cell < 100 && cell !== 1) {
        const next = cellToCoords(cell + 1);
        const cur = cellToCoords(cell);
        const angle = (Math.atan2(next.y - cur.y, next.x - cur.x) * 180) / Math.PI;
        const chevX = chosen.tx > x + 50 ? x + 13 : x + 87;
        const chevY = chosen.ty > y + 50 ? y + 13 : y + 87;
        if (minClearanceFor(chevX - 5, chevY - 5, chevX + 5, chevY + 5) > 2) {
          el(
            'path',
            {
              d: 'M-3 -3 L2.2 0 L-3 3',
              transform: `translate(${chevX}, ${chevY}) rotate(${angle.toFixed(1)})`,
              fill: 'none',
              stroke: 'rgba(63, 48, 32, 0.24)',
              'stroke-width': 1.5,
              'stroke-linecap': 'round',
              'stroke-linejoin': 'round',
            },
            this.numberLayer
          );
        }
      }
    }
  }

  _drawRopeBridgeLadder(g, from, to, dx, dy, len, nx, ny) {
    const hw = 16;
    const steps = Math.max(4, Math.round(len / 42));

    // Slightly curved hemp side ropes
    const drawRope = (sign) => {
      const mx = (from.x + to.x) / 2 + nx * sign * (hw + 4);
      const my = (from.y + to.y) / 2 + ny * sign * (hw + 4);
      const x1 = from.x + nx * sign * hw;
      const y1 = from.y + ny * sign * hw;
      const x2 = to.x + nx * sign * hw;
      const y2 = to.y + ny * sign * hw;
      const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
      el('path', { d, fill: 'none', stroke: '#4b3319', 'stroke-width': 6.6, 'stroke-linecap': 'round' }, g);
      el('path', { d, fill: 'none', stroke: '#c7a46e', 'stroke-width': 4.4, 'stroke-linecap': 'round' }, g);
      el('path', { d, fill: 'none', stroke: '#8c6638', 'stroke-width': 4.4, 'stroke-dasharray': '5 6', 'stroke-linecap': 'round' }, g);
    };

    // Weathered wooden planks slightly skewed for organic rope-bridge charm
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const rx = from.x + dx * t;
      const ry = from.y + dy * t;
      const skew = ((i % 2 === 0 ? 1 : -1) * 1.4);
      const extra = 3.5 * Math.sin(t * Math.PI);
      const x1 = rx + nx * (hw + extra + skew);
      const y1 = ry + ny * (hw + extra + skew);
      const x2 = rx - nx * (hw + extra - skew);
      const y2 = ry - ny * (hw + extra - skew);
      el('line', { x1, y1, x2, y2, stroke: '#3c2411', 'stroke-width': 10, 'stroke-linecap': 'round' }, g);
      el('line', { x1, y1, x2, y2, stroke: '#a77442', 'stroke-width': 7.5, 'stroke-linecap': 'round' }, g);
      el('line', { x1, y1: y1 - 1, x2, y2: y2 - 1, stroke: '#d6a975', 'stroke-width': 2, 'stroke-linecap': 'round', opacity: 0.72 }, g);
    }

    drawRope(1);
    drawRope(-1);

    // Hemp knots over every plank end
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const rx = from.x + dx * t;
      const ry = from.y + dy * t;
      const extra = 3.5 * Math.sin(t * Math.PI);
      for (const s of [-1, 1]) {
        el('circle', { cx: rx + nx * s * (hw + extra), cy: ry + ny * s * (hw + extra), r: 3.8, fill: '#ebd4aa', stroke: '#5a3b1f', 'stroke-width': 1.2 }, g);
      }
    }
  }

  _drawTimberLadder(g, from, to, dx, dy, len, nx, ny) {
    const hw = 17.5;
    const steps = Math.max(4, Math.round(len / 44));

    // Notched thick oak rungs
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const rx = from.x + dx * t;
      const ry = from.y + dy * t;
      const x1 = rx + nx * (hw + 3);
      const y1 = ry + ny * (hw + 3);
      const x2 = rx - nx * (hw + 3);
      const y2 = ry - ny * (hw + 3);
      el('line', { x1, y1, x2, y2, stroke: '#2c180a', 'stroke-width': 9.8, 'stroke-linecap': 'square', opacity: 0.55 }, g);
      el('line', { x1, y1, x2, y2, stroke: '#7c4c26', 'stroke-width': 7.2, 'stroke-linecap': 'round' }, g);
      el('line', { x1, y1: y1 - 1.2, x2, y2: y2 - 1.2, stroke: '#b88250', 'stroke-width': 2.2, 'stroke-linecap': 'round', opacity: 0.8 }, g);
    }

    // Thick beveled side beams with iron nailheads
    for (const s of [-1, 1]) {
      const x1 = from.x + nx * s * hw;
      const y1 = from.y + ny * s * hw;
      const x2 = to.x + nx * s * hw;
      const y2 = to.y + ny * s * hw;
      el('line', { x1, y1, x2, y2, stroke: '#281508', 'stroke-width': 11.4, 'stroke-linecap': 'round' }, g);
      el('line', { x1, y1, x2, y2, stroke: '#6c411f', 'stroke-width': 8.4, 'stroke-linecap': 'round' }, g);
      el('line', { x1, y1, x2, y2, stroke: '#a97444', 'stroke-width': 2.8, 'stroke-linecap': 'round', opacity: 0.78 }, g);
    }

    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const rx = from.x + dx * t;
      const ry = from.y + dy * t;
      for (const s of [-1, 1]) {
        el('circle', { cx: rx + nx * s * hw, cy: ry + ny * s * hw, r: 2.3, fill: '#334155', stroke: '#cbd5e1', 'stroke-width': 0.8 }, g);
      }
    }
  }

  _drawBambooLadder(g, from, to, dx, dy, len, nx, ny) {
    const hw = 16.5;
    const steps = Math.max(4, Math.round(len / 42));

    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const rx = from.x + dx * t;
      const ry = from.y + dy * t;
      const x1 = rx + nx * (hw + 5);
      const y1 = ry + ny * (hw + 5);
      const x2 = rx - nx * (hw + 5);
      const y2 = ry - ny * (hw + 5);
      el('line', { x1, y1, x2, y2, stroke: '#2f3d17', 'stroke-width': 8.2, 'stroke-linecap': 'round' }, g);
      el('line', { x1, y1, x2, y2, stroke: '#8f9e44', 'stroke-width': 5.6, 'stroke-linecap': 'round' }, g);
      el('line', { x1, y1: y1 - 1, x2, y2: y2 - 1, stroke: '#d4df89', 'stroke-width': 1.6, 'stroke-linecap': 'round', opacity: 0.7 }, g);
    }

    // Hollow bamboo poles with dark node joints
    for (const s of [-1, 1]) {
      const x1 = from.x + nx * s * hw;
      const y1 = from.y + ny * s * hw;
      const x2 = to.x + nx * s * hw;
      const y2 = to.y + ny * s * hw;
      el('line', { x1, y1, x2, y2, stroke: '#2b3814', 'stroke-width': 10.6, 'stroke-linecap': 'round' }, g);
      el('line', { x1, y1, x2, y2, stroke: '#7b8c38', 'stroke-width': 7.8, 'stroke-linecap': 'round' }, g);
      el('line', { x1, y1, x2, y2, stroke: '#c7d67b', 'stroke-width': 2.2, 'stroke-linecap': 'round', opacity: 0.72 }, g);

      const nodeCount = Math.max(3, Math.round(len / 52));
      for (let j = 1; j < nodeCount; j++) {
        const nt = j / nodeCount;
        const px = x1 + (x2 - x1) * nt;
        const py = y1 + (y2 - y1) * nt;
        el('line', {
          x1: (px + nx * 4.5).toFixed(1),
          y1: (py + ny * 4.5).toFixed(1),
          x2: (px - nx * 4.5).toFixed(1),
          y2: (py - ny * 4.5).toFixed(1),
          stroke: '#3f4f1c',
          'stroke-width': 2.4,
          'stroke-linecap': 'round',
        }, g);
      }
    }

    // Diagonal twine X-lashings
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const rx = from.x + dx * t;
      const ry = from.y + dy * t;
      for (const s of [-1, 1]) {
        const cx = rx + nx * s * hw;
        const cy = ry + ny * s * hw;
        el('path', { d: `M ${cx - 4} ${cy - 4} L ${cx + 4} ${cy + 4} M ${cx + 4} ${cy - 4} L ${cx - 4} ${cy + 4}`, stroke: '#efe0ba', 'stroke-width': 2, 'stroke-linecap': 'round' }, g);
      }
    }
  }

  _drawGildedSummitLadder(g, from, to, dx, dy, len, nx, ny) {
    const hw = 18;
    const steps = Math.max(5, Math.round(len / 38));

    // Ornate glowing brass/gold rungs
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const rx = from.x + dx * t;
      const ry = from.y + dy * t;
      const x1 = rx + nx * (hw + 2);
      const y1 = ry + ny * (hw + 2);
      const x2 = rx - nx * (hw + 2);
      const y2 = ry - ny * (hw + 2);
      el('line', { x1, y1, x2, y2, stroke: '#451a03', 'stroke-width': 9.2, 'stroke-linecap': 'round' }, g);
      el('line', { x1, y1, x2, y2, stroke: 'url(#goldRail)', 'stroke-width': 6.4, 'stroke-linecap': 'round' }, g);
      el('circle', { cx: rx, cy: ry, r: 2.3, fill: '#fef9c3' }, g);
    }

    for (const s of [-1, 1]) {
      const x1 = from.x + nx * s * hw;
      const y1 = from.y + ny * s * hw;
      const x2 = to.x + nx * s * hw;
      const y2 = to.y + ny * s * hw;
      el('line', { x1, y1, x2, y2, stroke: '#451a03', 'stroke-width': 11.4, 'stroke-linecap': 'round' }, g);
      el('line', { x1, y1, x2, y2, stroke: 'url(#goldRail)', 'stroke-width': 8.2, 'stroke-linecap': 'round' }, g);
      el('circle', { cx: to.x + nx * s * hw, cy: to.y + ny * s * hw, r: 5.5, fill: '#fde047', stroke: '#78350f', 'stroke-width': 1.5 }, g);
    }
  }

  _renderSnakes() {
    for (const snake of SNAKES) {
      const { d, start, end } = buildSnakePathD(snake);
      const g = el('g', { id: snake.id, class: 'snake-group', filter: 'url(#softDrop)' }, this.snakeLayer);

      // Invisible smooth centerline path used for exact bezier sliding & ribbon sampling
      const centerPath = el('path', { d, fill: 'none', stroke: 'none' }, g);
      const length = centerPath.getTotalLength();

      // Compute true anatomical variable-width tapered body silhouette
      const ribbonD = buildTaperedRibbonD(centerPath, length, snake.maxWidth, snake.tailShape);

      // Create unique clipPath so dorsal scales & stripes conform cleanly inside tapered body
      const clipId = `clip-${snake.id}`;
      const clip = el('clipPath', { id: clipId }, this.defs);
      el('path', { d: ribbonD }, clip);

      // Dark outer silhouette outline + primary muscular body fill
      el(
        'path',
        {
          d: ribbonD,
          fill: snake.primary,
          stroke: snake.accent,
          'stroke-width': 2.6,
          'stroke-linejoin': 'round',
        },
        g
      );

      // Clipped species-specific dorsal art
      const artLayer = el('g', { 'clip-path': `url(#${clipId})` }, g);

      // Soft lower belly shade edge for 3D cylindrical volume
      el(
        'path',
        {
          d,
          fill: 'none',
          stroke: snake.belly,
          'stroke-width': snake.maxWidth * 0.42,
          'stroke-linecap': 'round',
          opacity: snake.pattern === 'armor' ? 0.28 : 0.22,
          transform: 'translate(2.5, 3.5)',
        },
        artLayer
      );

      this._drawSnakeMarkings(artLayer, centerPath, length, snake);

      // Glossy specular ridge highlight running down the dorsal spine
      el(
        'path',
        {
          d,
          fill: 'none',
          stroke: '#ffffff',
          'stroke-width': Math.max(2, snake.maxWidth * 0.14),
          'stroke-linecap': 'round',
          opacity: 0.24,
          transform: 'translate(-2, -2.5)',
        },
        artLayer
      );

      // Crisp silhouette rim re-stroked neatly over clipped markings
      el(
        'path',
        {
          d: ribbonD,
          fill: 'none',
          stroke: snake.accent,
          'stroke-width': 2.2,
          'stroke-linejoin': 'round',
        },
        g
      );

      // Sculpted species-specific head oriented along initial neck tangent
      const ahead = centerPath.getPointAtLength(Math.min(length, 20));
      const headAngle = (Math.atan2(start.y - ahead.y, start.x - ahead.x) * 180) / Math.PI;
      this._drawSnakeHead(g, snake, start, headAngle);

      // Record exact tapered serpent obstacle envelope for unobstructed printed numbers
      const obsSamples = Math.max(12, Math.ceil(length / 13));
      for (let i = 0; i <= obsSamples; i++) {
        const t = i / obsSamples;
        const pt = centerPath.getPointAtLength(t * length);
        const widthFactor = t < 0.36 ? 0.95 : Math.max(0.28, 0.95 * Math.pow(1 - (t - 0.36) / 0.64, 0.9));
        const r = (snake.maxWidth * widthFactor) / 2 + 5;
        this.obstacles.push({ x: pt.x, y: pt.y, r });
      }
      // Head skull (+ wider cobra hood) obstacle
      this.obstacles.push({
        x: start.x,
        y: start.y,
        r: snake.headShape === 'cobra' ? 38 : 25,
      });

      this.snakeCurves.set(snake.id, {
        pathEl: centerPath,
        length,
        groupEl: g,
        headCoords: start,
        tailCoords: end,
      });
    }
  }

  _drawSnakeMarkings(layer, centerPath, length, snake) {
    const spacing =
      snake.pattern === 'triband' || snake.pattern === 'seabands'
        ? 22
        : snake.pattern === 'armor'
          ? 16
          : 26;
    const count = Math.max(3, Math.floor((length - 26) / spacing));

    for (let i = 1; i <= count; i++) {
      const dist = 16 + i * spacing;
      if (dist >= length - 8) break;
      const p1 = centerPath.getPointAtLength(Math.max(0, dist - 2));
      const p2 = centerPath.getPointAtLength(Math.min(length, dist + 2));
      const ang = (Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI;
      const t = dist / length;
      const taper = Math.max(0.32, 1 - t * 0.68);
      const tf = `translate(${p1.x.toFixed(1)}, ${p1.y.toFixed(1)}) rotate(${ang.toFixed(1)})`;

      if (snake.pattern === 'triband' || snake.pattern === 'seabands') {
        const isDark = i % 2 === 0;
        el(
          'rect',
          {
            x: -5.5,
            y: -snake.maxWidth,
            width: 11,
            height: snake.maxWidth * 2,
            fill: isDark ? snake.bandDark : snake.secondary,
            opacity: isDark ? 0.92 : 0.88,
            transform: tf,
          },
          layer
        );
      } else if (snake.pattern === 'chevrons') {
        el(
          'path',
          {
            d: `M -7 ${(-12 * taper).toFixed(1)} L 5 0 L -7 ${(12 * taper).toFixed(1)}`,
            fill: 'none',
            stroke: snake.secondary,
            'stroke-width': (4.2 * taper).toFixed(1),
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
            opacity: 0.9,
            transform: tf,
          },
          layer
        );
      } else if (snake.pattern === 'saddles') {
        el(
          'ellipse',
          {
            cx: 0,
            cy: 0,
            rx: (8.5 * taper).toFixed(1),
            ry: (10.5 * taper).toFixed(1),
            fill: snake.secondary,
            stroke: snake.accent,
            'stroke-width': 1.4,
            opacity: 0.88,
            transform: tf,
          },
          layer
        );
      } else if (snake.pattern === 'armor') {
        el(
          'path',
          {
            d: `M -5 ${(-10 * taper).toFixed(1)} Q 5 0 -5 ${(10 * taper).toFixed(1)}`,
            fill: 'none',
            stroke: snake.secondary,
            'stroke-width': 2.2,
            opacity: 0.65,
            transform: tf,
          },
          layer
        );
      } else {
        const s = 8.4 * taper;
        el(
          'polygon',
          {
            points: `0,${-s} ${s * 1.15},0 0,${s} ${-s * 1.15},0`,
            fill: snake.secondary,
            stroke: snake.accent,
            'stroke-width': 1,
            opacity: 0.86,
            transform: tf,
          },
          layer
        );
      }
    }
  }

  _drawSnakeHead(g, snake, start, headAngle) {
    const headWrap = el(
      'g',
      {
        class: 'snake-head-wrap',
        transform: `translate(${start.x.toFixed(1)}, ${start.y.toFixed(1)})`,
      },
      g
    );
    const headRot = el('g', { transform: `rotate(${headAngle.toFixed(1)})` }, headWrap);

    // Royal Cobra spectacled flared hood
    if (snake.headShape === 'cobra') {
      el(
        'path',
        {
          d: 'M -36 -18 C -24 -32 -4 -28 2 -12 L 2 12 C -4 28 -24 32 -36 18 C -42 8 -42 -8 -36 -18 Z',
          fill: snake.primary,
          stroke: snake.accent,
          'stroke-width': 2.8,
        },
        headRot
      );
      el('circle', { cx: -20, cy: -11, r: 4.5, fill: 'none', stroke: snake.secondary, 'stroke-width': 2.2 }, headRot);
      el('circle', { cx: -20, cy: 11, r: 4.5, fill: 'none', stroke: snake.secondary, 'stroke-width': 2.2 }, headRot);
      el('path', { d: 'M -15 -8 Q -10 0 -15 8', fill: 'none', stroke: snake.secondary, 'stroke-width': 1.8 }, headRot);
    }

    // Animated forked crimson tongue
    const tongueDelay = (SNAKES.indexOf(snake) * 0.61).toFixed(2);
    el(
      'path',
      {
        class: 'snake-tongue',
        d: 'M 15 0 L 31 0 M 31 0 L 39 -5.5 M 31 0 L 39 5.5',
        fill: 'none',
        stroke: '#ef4444',
        'stroke-width': 2.6,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        style: `animation-delay: ${tongueDelay}s`,
      },
      headRot
    );

    // Species skull geometry
    let skullD;
    if (snake.headShape === 'spade') {
      skullD = 'M -15 -16 C -2 -18 14 -11 20 0 C 14 11 -2 18 -15 16 C -19 7 -19 -7 -15 -16 Z';
    } else if (snake.headShape === 'horned') {
      skullD = 'M -14 -15 C -2 -17 13 -10 19 0 C 13 10 -2 17 -14 15 C -18 6 -18 -6 -14 -15 Z';
    } else if (snake.headShape === 'python') {
      skullD = 'M -14 -14 C 2 -16 18 -10 21 0 C 18 10 2 16 -14 14 C -19 6 -19 -6 -14 -14 Z';
    } else {
      skullD = 'M -13 -12 C 1 -15 15 -9 20 0 C 15 9 1 15 -13 12 C -17 5 -17 -5 -13 -12 Z';
    }

    el('path', { d: skullD, fill: snake.primary, stroke: snake.accent, 'stroke-width': 2.8 }, headRot);

    // Horned brow ridges for Crimson Sidewinder
    if (snake.headShape === 'horned') {
      el('path', { d: 'M 0 -13 L -5 -22 L 5 -14 Z', fill: snake.secondary, stroke: snake.accent, 'stroke-width': 1.2 }, headRot);
      el('path', { d: 'M 0 13 L -5 22 L 5 14 Z', fill: snake.secondary, stroke: snake.accent, 'stroke-width': 1.2 }, headRot);
    }

    // Crown ridge highlight
    el('ellipse', { cx: -1, cy: 0, rx: 7.5, ry: 4.8, fill: snake.secondary, opacity: 0.52 }, headRot);

    // Eyes with vertical slit pupils & specular glints
    for (const ey of [-7.4, 7.4]) {
      el('circle', { cx: 4.5, cy: ey, r: 4.5, fill: snake.eye, stroke: snake.accent, 'stroke-width': 1.2 }, headRot);
      el('ellipse', { cx: 5.8, cy: ey, rx: 1.35, ry: 3.2, fill: '#0f172a' }, headRot);
      el('circle', { cx: 3.5, cy: ey - 1.4, r: 1.15, fill: '#ffffff', opacity: 0.9 }, headRot);
    }

    // Nostrils
    el('circle', { cx: 14.5, cy: -2.5, r: 1.15, fill: snake.accent }, headRot);
    el('circle', { cx: 14.5, cy: 2.5, r: 1.15, fill: snake.accent }, headRot);
  }

  getSnakeCurve(snakeId) {
    return this.snakeCurves.get(snakeId) || null;
  }

  getLadderEndpoints(ladderId) {
    return this.ladderMeta.get(ladderId) || null;
  }

  renderTokens(players, currentPlayerId, overrideCoords = null) {
    const activeIds = new Set(players.map((p) => p.id));
    for (const [id, entry] of this.tokenNodes.entries()) {
      if (!activeIds.has(id)) {
        entry.groupEl.remove();
        this.tokenNodes.delete(id);
      }
    }

    const cellGroups = new Map();
    for (const p of players) {
      if (overrideCoords && overrideCoords.playerId === p.id) continue;
      const key = p.position;
      if (!cellGroups.has(key)) cellGroups.set(key, []);
      cellGroups.get(key).push(p);
    }

    for (const p of players) {
      let entry = this.tokenNodes.get(p.id);
      if (!entry) {
        entry = this._createTokenNode(p);
        this.tokenNodes.set(p.id, entry);
      }

      const isCurrent = p.id === currentPlayerId;
      entry.ringEl.style.display = isCurrent ? 'block' : 'none';
      entry.badgeEl.style.opacity = p.position === 0 ? '0.86' : '1';

      if (overrideCoords && overrideCoords.playerId === p.id) {
        entry.groupEl.setAttribute(
          'transform',
          `translate(${overrideCoords.x.toFixed(1)}, ${overrideCoords.y.toFixed(1)}) scale(${(overrideCoords.scale || 1.14).toFixed(2)})`
        );
        this.tokenLayer.appendChild(entry.groupEl);
        continue;
      }

      const coords = cellToCoords(p.position);
      const group = cellGroups.get(p.position) || [p];
      const idx = group.indexOf(p);
      const offsets = TOKEN_OFFSETS[Math.min(group.length, TOKEN_OFFSETS.length) - 1];
      const off = offsets[idx % offsets.length] || { dx: 0, dy: 0 };

      let tx = coords.x + off.dx;
      let ty = coords.y + off.dy;

      if (p.position === 0) {
        tx = 22 + (idx % 3) * 24;
        ty = 975 - Math.floor(idx / 3) * 24;
      }

      const scale = group.length > 2 && p.position > 0 ? 0.86 : p.position === 0 ? 0.72 : 1;
      entry.groupEl.setAttribute(
        'transform',
        `translate(${tx.toFixed(1)}, ${ty.toFixed(1)}) scale(${scale})`
      );
      if (isCurrent) {
        this.tokenLayer.appendChild(entry.groupEl);
      }
    }
  }

  _createTokenNode(player) {
    const g = el('g', { class: 'pawn-group', 'data-player-id': player.id }, this.tokenLayer);

    const ring = el(
      'circle',
      {
        class: 'pawn-halo',
        cx: 0,
        cy: 0,
        r: 26,
        fill: 'none',
        stroke: '#fef08a',
        'stroke-width': 4,
      },
      g
    );

    const badge = el('g', {}, g);
    el('ellipse', { cx: 0, cy: 14, rx: 14.5, ry: 5.8, fill: 'rgba(15, 10, 5, 0.38)' }, badge);
    el('circle', { cx: 0, cy: -2, r: 17.5, fill: player.color.fill, stroke: '#fffdf8', 'stroke-width': 3.2 }, badge);
    el('circle', { cx: 0, cy: -2, r: 17.5, fill: 'url(#pawnSheen)' }, badge);
    el('circle', { cx: 0, cy: -2, r: 11, fill: 'none', stroke: player.color.rim, 'stroke-width': 1.7, opacity: 0.48 }, badge);

    const initial = el(
      'text',
      {
        x: 0,
        y: 3.5,
        'text-anchor': 'middle',
        fill: '#ffffff',
        'font-size': 15,
        'font-weight': 800,
        'font-family': 'ui-sans-serif, -apple-system, BlinkMacSystemFont, sans-serif',
      },
      badge
    );
    initial.textContent = String(player.badge || '1');

    return { groupEl: g, ringEl: ring, badgeEl: badge };
  }

  flashTargetCell(cell) {
    if (!cell || cell < 1 || cell > 100) return;
    const { x, y } = cellToCoords(cell);
    const pulse = el(
      'circle',
      { cx: x, cy: y, r: 24, class: 'climb-ring', stroke: '#38bdf8' },
      this.fxLayer
    );
    setTimeout(() => pulse.remove(), 800);
  }

  triggerSnakeBiteFx(snakeId) {
    const meta = this.snakeCurves.get(snakeId);
    if (!meta) return;

    meta.groupEl.classList.remove('bitten');
    void meta.groupEl.getBoundingClientRect();
    meta.groupEl.classList.add('bitten');
    setTimeout(() => meta.groupEl.classList.remove('bitten'), 1250);

    const { x, y } = meta.headCoords;
    const ring = el('circle', { cx: x, cy: y, r: 24, class: 'bite-ring' }, this.fxLayer);
    setTimeout(() => ring.remove(), 920);
    this._spawnSparks(x, y, ['#ef4444', '#fca5a5', '#fde047'], 12);
  }

  triggerLadderClimbFx(ladderId) {
    const meta = this.ladderMeta.get(ladderId);
    if (!meta) return;

    const ring = el(
      'circle',
      { cx: meta.fromCoords.x, cy: meta.fromCoords.y, r: 22, class: 'climb-ring' },
      this.fxLayer
    );
    setTimeout(() => ring.remove(), 920);
    this._spawnSparks(meta.toCoords.x, meta.toCoords.y, ['#fbbf24', '#fef08a', '#34d399'], 14);
  }

  spawnVictoryBurst() {
    const origin = cellToCoords(100);
    this._spawnSparks(
      origin.x,
      origin.y,
      ['#f59e0b', '#fef08a', '#34d399', '#e0533c', '#38bdf8'],
      24,
      135
    );
  }

  _spawnSparks(x, y, colors, count = 10, spread = 66) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const dist = spread * (0.55 + Math.random() * 0.65);
      const tx = (Math.cos(ang) * dist).toFixed(1);
      const ty = (Math.sin(ang) * dist).toFixed(1);
      const fill = colors[i % colors.length];
      const size = (4 + Math.random() * 4).toFixed(1);
      const node = el(
        'circle',
        {
          cx: x.toFixed(1),
          cy: y.toFixed(1),
          r: size,
          fill,
          class: 'fx-spark',
          style: `--tx: ${tx}px; --ty: ${ty}px;`,
        },
        this.fxLayer
      );
      setTimeout(() => node.remove(), 860);
    }
  }
}
