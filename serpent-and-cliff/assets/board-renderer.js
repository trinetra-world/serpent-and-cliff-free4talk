/**
 * High-craft SVG board renderer for Serpent and Cliff.
 * Single viewBox="0 0 1000 1000" guarantees razor-sharp alignment across every screen size.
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

const LADDER_STYLES = {
  cedar: { rail: '#9c5a2d', railHi: '#cf8c54', rung: '#b8723d', rope: '#e7d0a3' },
  birch: { rail: '#8f6944', railHi: '#d4b28a', rung: '#ad8459', rope: '#efe1c2' },
  oak: { rail: '#6f4828', railHi: '#aa7a4c', rung: '#8c5e35', rope: '#e2cba0' },
  gold: { rail: '#a36b19', railHi: '#f0be5b', rung: '#c78b2d', rope: '#fef0c7' },
};

const TOKEN_OFFSETS = [
  [{ dx: 0, dy: 0 }],
  [
    { dx: -15, dy: -6 },
    { dx: 15, dy: 8 },
  ],
  [
    { dx: 0, dy: -16 },
    { dx: -16, dy: 11 },
    { dx: 16, dy: 11 },
  ],
  [
    { dx: -15, dy: -14 },
    { dx: 15, dy: -14 },
    { dx: -15, dy: 14 },
    { dx: 15, dy: 14 },
  ],
];

export class BoardRenderer {
  constructor(svgElement) {
    this.svg = svgElement;
    this.defs = null;
    this.tileLayer = null;
    this.ladderLayer = null;
    this.snakeLayer = null;
    this.numberLayer = null;
    this.tokenLayer = null;
    this.fxLayer = null;

    this.snakeCurves = new Map(); // id -> { pathEl, length, groupEl, headCoords, tailCoords }
    this.ladderMeta = new Map(); // id -> { fromCoords, toCoords }
    this.tokenNodes = new Map(); // playerId -> { groupEl, ringEl, cell }
    this._renderStaticBoard();
  }

  _renderStaticBoard() {
    this.svg.textContent = '';

    this.defs = el('defs', {}, this.svg);
    this._buildDefs();

    this.tileLayer = el('g', { id: 'layer-tiles' }, this.svg);
    this.ladderLayer = el('g', { id: 'layer-ladders' }, this.svg);
    this.snakeLayer = el('g', { id: 'layer-snakes' }, this.svg);
    this.numberLayer = el('g', { id: 'layer-numbers', 'pointer-events': 'none' }, this.svg);
    this.tokenLayer = el('g', { id: 'layer-tokens' }, this.svg);
    this.fxLayer = el('g', { id: 'layer-fx', 'pointer-events': 'none' }, this.svg);

    this._renderTiles();
    this._renderLadders();
    this._renderSnakes();
  }

  _buildDefs() {
    // Soft contact drop shadow for ladders & snakes
    const drop = el('filter', { id: 'softDrop', x: '-20%', y: '-20%', width: '140%', height: '140%' }, this.defs);
    el('feDropShadow', { dx: 0, dy: 4, stdDeviation: 3.5, 'flood-color': '#1e140a', 'flood-opacity': 0.32 }, drop);

    // Subtle tile summit golden glow
    const summitGrad = el('radialGradient', { id: 'summitGlowGrad', cx: '50%', cy: '50%', r: '50%' }, this.defs);
    el('stop', { offset: '0%', 'stop-color': '#fde68a', 'stop-opacity': 0.92 }, summitGrad);
    el('stop', { offset: '60%', 'stop-color': '#f59e0b', 'stop-opacity': 0.35 }, summitGrad);
    el('stop', { offset: '100%', 'stop-color': '#f59e0b', 'stop-opacity': 0 }, summitGrad);

    // Alternating sandstone & sage limestone tile gradients
    const warmTile = el('linearGradient', { id: 'tileWarm', x1: 0, y1: 0, x2: 1, y2: 1 }, this.defs);
    el('stop', { offset: '0%', 'stop-color': '#f6ecd7' }, warmTile);
    el('stop', { offset: '100%', 'stop-color': '#e6d6b8' }, warmTile);

    const sageTile = el('linearGradient', { id: 'tileSage', x1: 0, y1: 0, x2: 1, y2: 1 }, this.defs);
    el('stop', { offset: '0%', 'stop-color': '#dbe7dd' }, sageTile);
    el('stop', { offset: '100%', 'stop-color': '#c3d6c9' }, sageTile);

    const ridgeTile = el('linearGradient', { id: 'tileRidge', x1: 0, y1: 0, x2: 1, y2: 1 }, this.defs);
    el('stop', { offset: '0%', 'stop-color': '#ebd4b3' }, ridgeTile);
    el('stop', { offset: '100%', 'stop-color': '#d7b98f' }, ridgeTile);

    const summitTile = el('linearGradient', { id: 'tileSummit', x1: 0, y1: 0, x2: 1, y2: 1 }, this.defs);
    el('stop', { offset: '0%', 'stop-color': '#fef08a' }, summitTile);
    el('stop', { offset: '55%', 'stop-color': '#eab308' }, summitTile);
    el('stop', { offset: '100%', 'stop-color': '#b45309' }, summitTile);

    const startTile = el('linearGradient', { id: 'tileStart', x1: 0, y1: 0, x2: 1, y2: 1 }, this.defs);
    el('stop', { offset: '0%', 'stop-color': '#a7f3d0' }, startTile);
    el('stop', { offset: '100%', 'stop-color': '#34d399' }, startTile);

    // Subtle pawn sheen
    const pawnSheen = el('radialGradient', { id: 'pawnSheen', cx: '34%', cy: '28%', r: '62%' }, this.defs);
    el('stop', { offset: '0%', 'stop-color': '#ffffff', 'stop-opacity': 0.55 }, pawnSheen);
    el('stop', { offset: '55%', 'stop-color': '#ffffff', 'stop-opacity': 0.08 }, pawnSheen);
    el('stop', { offset: '100%', 'stop-color': '#000000', 'stop-opacity': 0.25 }, pawnSheen);
  }

  _renderTiles() {
    // Background grout bed
    el('rect', { x: 0, y: 0, width: 1000, height: 1000, fill: '#b7a180' }, this.tileLayer);

    const snakeHeads = new Set(SNAKES.map((s) => s.from));
    const ladderBottoms = new Set(LADDERS.map((l) => l.from));

    for (let cell = 1; cell <= 100; cell++) {
      const { row, col } = cellToRowCol(cell);
      const x = col * CELL_SIZE;
      const y = (BOARD_SIZE - 1 - row) * CELL_SIZE;
      const isEven = (row + col) % 2 === 0;

      let fill = isEven ? 'url(#tileWarm)' : 'url(#tileSage)';
      if (row >= 8 && cell !== 100) {
        fill = isEven ? 'url(#tileRidge)' : 'url(#tileWarm)';
      }
      if (cell === 100) fill = 'url(#tileSummit)';
      if (cell === 1) fill = 'url(#tileStart)';

      const g = el('g', { 'data-cell': cell }, this.tileLayer);
      el(
        'rect',
        {
          x: x + 1.5,
          y: y + 1.5,
          width: CELL_SIZE - 3,
          height: CELL_SIZE - 3,
          rx: 7,
          fill,
          stroke: cell === 100 ? '#78350f' : 'rgba(66, 48, 28, 0.14)',
          'stroke-width': cell === 100 ? 2.5 : 1.2,
        },
        g
      );

      // Subtle inner highlight bevel
      el(
        'line',
        {
          x1: x + 8,
          y1: y + 4,
          x2: x + CELL_SIZE - 8,
          y2: y + 4,
          stroke: 'rgba(255,255,255,0.48)',
          'stroke-width': 1.4,
          'stroke-linecap': 'round',
        },
        g
      );

      // Subtle accent tint ring for special entry tiles
      if (snakeHeads.has(cell)) {
        el(
          'circle',
          {
            cx: x + 50,
            cy: y + 50,
            r: 31,
            fill: 'rgba(220, 38, 38, 0.08)',
            stroke: 'rgba(185, 28, 28, 0.25)',
            'stroke-width': 1.5,
            'stroke-dasharray': '4 4',
          },
          g
        );
      } else if (ladderBottoms.has(cell)) {
        el(
          'circle',
          {
            cx: x + 50,
            cy: y + 50,
            r: 31,
            fill: 'rgba(16, 185, 129, 0.1)',
            stroke: 'rgba(5, 150, 105, 0.28)',
            'stroke-width': 1.5,
            'stroke-dasharray': '4 4',
          },
          g
        );
      }

      // Cell number rendered in elevated top layer with crisp translucent halo so ZERO numbers are ever obscured
      const numColor =
        cell === 100
          ? '#451a03'
          : cell === 1
            ? '#064e3b'
            : snakeHeads.has(cell)
              ? '#991b1b'
              : ladderBottoms.has(cell)
                ? '#065f46'
                : '#332619';

      const haloFill =
        cell === 100
          ? 'rgba(254, 240, 138, 0.78)'
          : cell === 1
            ? 'rgba(167, 243, 208, 0.72)'
            : 'rgba(255, 250, 240, 0.68)';

      const textWidth = cell === 100 ? 38 : cell >= 10 ? 27 : 18;
      el(
        'rect',
        {
          x: x + 5.5,
          y: y + 6,
          width: textWidth,
          height: 21,
          rx: 5.5,
          fill: haloFill,
        },
        this.numberLayer
      );

      const text = el(
        'text',
        {
          x: x + 10,
          y: y + 22,
          fill: numColor,
          'font-size': cell === 100 ? 18 : 16.5,
          'font-weight': cell === 100 || cell === 1 ? 800 : 700,
          'font-family': 'ui-sans-serif, -apple-system, BlinkMacSystemFont, sans-serif',
          'letter-spacing': '-0.02em',
        },
        this.numberLayer
      );
      text.textContent = String(cell);

      // Subtle winding trail direction chevron
      if (cell < 100) {
        const next = cellToCoords(cell + 1);
        const cur = cellToCoords(cell);
        const angle = (Math.atan2(next.y - cur.y, next.x - cur.x) * 180) / Math.PI;
        el(
          'path',
          {
            d: 'M-3 -3 L2 0 L-3 3',
            transform: `translate(${x + 84}, ${y + 84}) rotate(${angle.toFixed(1)})`,
            fill: 'none',
            stroke: 'rgba(59, 47, 33, 0.2)',
            'stroke-width': 1.6,
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
          },
          g
        );
      }

      // Basecamp start emblem on cell 1
      if (cell === 1) {
        const flag = el('g', { transform: `translate(${x + 56}, ${y + 48})`, opacity: 0.9 }, g);
        el('path', { d: 'M-12 12 L-12 -14', stroke: '#065f46', 'stroke-width': 3, 'stroke-linecap': 'round' }, flag);
        el('path', { d: 'M-11 -13 L10 -6 L-11 2 Z', fill: '#059669' }, flag);
        const lbl = el(
          'text',
          {
            x: x + 71,
            y: y + 21,
            'text-anchor': 'middle',
            'font-size': 10,
            'font-weight': 800,
            'letter-spacing': '0.08em',
            fill: '#064e3b',
          },
          g
        );
        lbl.textContent = 'START';
      }

      // Summit peak & animated glow on cell 100
      if (cell === 100) {
        el('circle', { cx: x + 50, cy: y + 52, r: 44, fill: 'url(#summitGlowGrad)', class: 'summit-glow' }, g);
        const crest = el('g', { transform: `translate(${x + 50}, ${y + 58})` }, g);
        el('path', { d: 'M-24 18 L-6 -14 L6 4 L14 -9 L24 18 Z', fill: '#78350f', opacity: 0.9 }, crest);
        el('path', { d: 'M-12 -3 L-6 -14 L1 -1 L-4 -4 Z', fill: '#fef3c7' }, crest);
        el('line', { x1: -6, y1: -14, x2: -6, y2: -32, stroke: '#451a03', 'stroke-width': 2.6, 'stroke-linecap': 'round' }, crest);
        el('path', { d: 'M-5 -32 L13 -25 L-5 -18 Z', fill: '#dc2626', stroke: '#7f1d1d', 'stroke-width': 1 }, crest);
      }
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
      // Normal perpendicular vector for left/right rails
      const nx = -uy;
      const ny = ux;
      const halfWidth = 17;

      const palette = LADDER_STYLES[ladder.style] || LADDER_STYLES.cedar;
      const g = el(
        'g',
        { id: ladder.id, class: 'ladder-group', filter: 'url(#softDrop)' },
        this.ladderLayer
      );

      const leftX1 = from.x + nx * halfWidth;
      const leftY1 = from.y + ny * halfWidth;
      const leftX2 = to.x + nx * halfWidth;
      const leftY2 = to.y + ny * halfWidth;

      const rightX1 = from.x - nx * halfWidth;
      const rightY1 = from.y - ny * halfWidth;
      const rightX2 = to.x - nx * halfWidth;
      const rightY2 = to.y - ny * halfWidth;

      // Wooden rungs evenly spaced along the cliff ladder
      const rungCount = Math.max(4, Math.round(len / 44));
      for (let i = 1; i < rungCount; i++) {
        const t = i / rungCount;
        const rx = from.x + dx * t;
        const ry = from.y + dy * t;
        const x1 = rx + nx * (halfWidth + 2);
        const y1 = ry + ny * (halfWidth + 2);
        const x2 = rx - nx * (halfWidth + 2);
        const y2 = ry - ny * (halfWidth + 2);

        el(
          'line',
          {
            x1: x1.toFixed(1),
            y1: y1.toFixed(1),
            x2: x2.toFixed(1),
            y2: y2.toFixed(1),
            stroke: '#3a2210',
            'stroke-width': 9,
            'stroke-linecap': 'round',
            opacity: 0.35,
          },
          g
        );
        el(
          'line',
          {
            x1: x1.toFixed(1),
            y1: y1.toFixed(1),
            x2: x2.toFixed(1),
            y2: y2.toFixed(1),
            stroke: palette.rung,
            'stroke-width': 6.4,
            'stroke-linecap': 'round',
          },
          g
        );
        el(
          'line',
          {
            x1: x1.toFixed(1),
            y1: (y1 - 1).toFixed(1),
            x2: x2.toFixed(1),
            y2: (y2 - 1).toFixed(1),
            stroke: palette.railHi,
            'stroke-width': 1.8,
            'stroke-linecap': 'round',
            opacity: 0.72,
          },
          g
        );
      }

      // Side rails (shadow + core + highlight bevel)
      const drawRail = (x1, y1, x2, y2) => {
        el('line', { x1, y1, x2, y2, stroke: '#321e0f', 'stroke-width': 9.8, 'stroke-linecap': 'round', opacity: 0.45 }, g);
        el('line', { x1, y1, x2, y2, stroke: palette.rail, 'stroke-width': 7.6, 'stroke-linecap': 'round' }, g);
        el('line', { x1, y1, x2, y2, stroke: palette.railHi, 'stroke-width': 2.2, 'stroke-linecap': 'round', opacity: 0.78 }, g);
      };
      drawRail(leftX1, leftY1, leftX2, leftY2);
      drawRail(rightX1, rightY1, rightX2, rightY2);

      // Rope lashings at each rung joint
      for (let i = 1; i < rungCount; i++) {
        const t = i / rungCount;
        const rx = from.x + dx * t;
        const ry = from.y + dy * t;
        el('circle', { cx: rx + nx * halfWidth, cy: ry + ny * halfWidth, r: 3.1, fill: palette.rope, stroke: '#5a3b1f', 'stroke-width': 1 }, g);
        el('circle', { cx: rx - nx * halfWidth, cy: ry - ny * halfWidth, r: 3.1, fill: palette.rope, stroke: '#5a3b1f', 'stroke-width': 1 }, g);
      }

      // Small golden entry chevron at ladder base for instant readability
      const tipX = from.x + ux * 11;
      const tipY = from.y + uy * 11;
      el(
        'circle',
        { cx: tipX, cy: tipY, r: 4.2, fill: '#f59e0b', stroke: '#fffbeb', 'stroke-width': 1.4, opacity: 0.9 },
        g
      );
    }
  }

  _renderSnakes() {
    for (const snake of SNAKES) {
      const { d, start, end } = buildSnakePathD(snake);
      const g = el(
        'g',
        { id: snake.id, class: 'snake-group', filter: 'url(#softDrop)' },
        this.snakeLayer
      );

      // Outer dark rim for strong figure-ground contrast on any tile
      const rimPath = el(
        'path',
        {
          d,
          fill: 'none',
          stroke: snake.accent,
          'stroke-width': snake.thickness + 6,
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
        },
        g
      );

      // Primary muscular serpent body
      const bodyPath = el(
        'path',
        {
          d,
          fill: 'none',
          stroke: snake.primary,
          'stroke-width': snake.thickness,
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
        },
        g
      );

      // Measure path length for dorsal scale marks and exact bezier slide animation
      const length = bodyPath.getTotalLength();

      // Belly sheen ridge
      el(
        'path',
        {
          d,
          fill: 'none',
          stroke: snake.belly,
          'stroke-width': Math.max(4, snake.thickness * 0.28),
          'stroke-linecap': 'round',
          opacity: 0.32,
          transform: 'translate(-1.5, -1.5)',
        },
        g
      );

      // Distinct species markings sampled cleanly along path length
      const markingsLayer = el('g', { opacity: 0.9 }, g);
      const spacing = snake.pattern === 'bands' ? 24 : 26;
      const steps = Math.max(3, Math.floor((length - 36) / spacing));
      for (let i = 1; i < steps; i++) {
        const dist = 20 + i * spacing;
        if (dist >= length - 14) break;
        const p1 = bodyPath.getPointAtLength(Math.max(0, dist - 2));
        const p2 = bodyPath.getPointAtLength(Math.min(length, dist + 2));
        const ang = (Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI;
        const taper = Math.max(0.45, 1 - (dist / length) * 0.55);

        if (snake.pattern === 'bands') {
          el(
            'rect',
            {
              x: -3.5 * taper,
              y: -(snake.thickness * 0.44),
              width: 7 * taper,
              height: snake.thickness * 0.88,
              rx: 2,
              fill: snake.secondary,
              opacity: 0.78,
              transform: `translate(${p1.x.toFixed(1)}, ${p1.y.toFixed(1)}) rotate(${ang.toFixed(1)})`,
            },
            markingsLayer
          );
        } else if (snake.pattern === 'chevrons') {
          el(
            'path',
            {
              d: `M ${(-4 * taper).toFixed(1)} ${(-6.5 * taper).toFixed(1)} L ${(4 * taper).toFixed(1)} 0 L ${(-4 * taper).toFixed(1)} ${(6.5 * taper).toFixed(1)}`,
              fill: 'none',
              stroke: snake.secondary,
              'stroke-width': 3.2 * taper,
              'stroke-linecap': 'round',
              'stroke-linejoin': 'round',
              transform: `translate(${p1.x.toFixed(1)}, ${p1.y.toFixed(1)}) rotate(${ang.toFixed(1)})`,
            },
            markingsLayer
          );
        } else {
          // Diamonds / hood scales
          const s = 6.2 * taper;
          el(
            'polygon',
            {
              points: `0,${-s} ${s * 1.15},0 0,${s} ${-s * 1.15},0`,
              fill: snake.secondary,
              opacity: 0.85,
              transform: `translate(${p1.x.toFixed(1)}, ${p1.y.toFixed(1)}) rotate(${ang.toFixed(1)})`,
            },
            markingsLayer
          );
        }
      }

      // Sleek tapered tail tip extending cleanly from body curve
      const tailPrev = bodyPath.getPointAtLength(Math.max(0, length - 18));
      const tailAngle = (Math.atan2(end.y - tailPrev.y, end.x - tailPrev.x) * 180) / Math.PI;
      const tailHalf = snake.thickness * 0.48;
      el(
        'path',
        {
          d: `M -10 ${-tailHalf.toFixed(1)} Q 8 ${(-tailHalf * 0.45).toFixed(1)} 20 0 Q 8 ${(tailHalf * 0.45).toFixed(1)} -10 ${tailHalf.toFixed(1)} Z`,
          fill: snake.primary,
          stroke: snake.accent,
          'stroke-width': 2.6,
          'stroke-linejoin': 'round',
          transform: `translate(${end.x.toFixed(1)}, ${end.y.toFixed(1)}) rotate(${tailAngle.toFixed(1)})`,
        },
        g
      );

      // Head orientation points outward opposite the first body segment tangent
      const ahead = bodyPath.getPointAtLength(Math.min(length, 18));
      const headAngle = (Math.atan2(start.y - ahead.y, start.x - ahead.x) * 180) / Math.PI;

      const headWrap = el(
        'g',
        {
          class: 'snake-head-wrap',
          transform: `translate(${start.x.toFixed(1)}, ${start.y.toFixed(1)})`,
        },
        g
      );
      const headRot = el('g', { transform: `rotate(${headAngle.toFixed(1)})` }, headWrap);

      // Flared cobra hood behind head for Royal Indigo Cobra
      if (snake.pattern === 'hood') {
        el(
          'ellipse',
          {
            cx: -14,
            cy: 0,
            rx: 18,
            ry: 24,
            fill: snake.primary,
            stroke: snake.accent,
            'stroke-width': 3,
          },
          headRot
        );
        el(
          'circle',
          { cx: -16, cy: -9, r: 4, fill: 'none', stroke: snake.secondary, 'stroke-width': 2 },
          headRot
        );
        el(
          'circle',
          { cx: -16, cy: 9, r: 4, fill: 'none', stroke: snake.secondary, 'stroke-width': 2 },
          headRot
        );
      }

      // Forked animated crimson tongue (delayed stagger per serpent)
      const tongueDelay = (SNAKES.indexOf(snake) * 0.63).toFixed(2);
      const tongue = el(
        'path',
        {
          class: 'snake-tongue',
          d: 'M 14 0 L 29 0 M 29 0 L 36 -5 M 29 0 L 36 5',
          fill: 'none',
          stroke: '#ef4444',
          'stroke-width': 2.6,
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
          style: `animation-delay: ${tongueDelay}s`,
        },
        headRot
      );

      // Sculpted triangular serpent skull
      el(
        'path',
        {
          d: 'M -13 -13 C 0 -16 14 -10 18 0 C 14 10 0 16 -13 13 C -18 6 -18 -6 -13 -13 Z',
          fill: snake.primary,
          stroke: snake.accent,
          'stroke-width': 2.8,
        },
        headRot
      );

      // Crown highlight marking
      el(
        'ellipse',
        {
          cx: -2,
          cy: 0,
          rx: 7,
          ry: 4.5,
          fill: snake.secondary,
          opacity: 0.55,
        },
        headRot
      );

      // Expressive eyes with vertical slit pupils
      for (const ey of [-7.2, 7.2]) {
        el('circle', { cx: 4, cy: ey, r: 4.3, fill: snake.eye, stroke: snake.accent, 'stroke-width': 1.2 }, headRot);
        el('ellipse', { cx: 5.2, cy: ey, rx: 1.3, ry: 3.1, fill: '#0f172a' }, headRot);
        el('circle', { cx: 3.1, cy: ey - 1.3, r: 1, fill: '#ffffff', opacity: 0.85 }, headRot);
      }

      // Nostrils
      el('circle', { cx: 13.5, cy: -2.4, r: 1.1, fill: snake.accent }, headRot);
      el('circle', { cx: 13.5, cy: 2.4, r: 1.1, fill: snake.accent }, headRot);

      // Ensure rim path isn't flagged unused
      void rimPath;
      void tongue;

      this.snakeCurves.set(snake.id, {
        pathEl: bodyPath,
        length,
        groupEl: g,
        headCoords: start,
        tailCoords: end,
      });
    }
  }

  getSnakeCurve(snakeId) {
    return this.snakeCurves.get(snakeId) || null;
  }

  getLadderEndpoints(ladderId) {
    return this.ladderMeta.get(ladderId) || null;
  }

  /**
   * Synchronize player pawn tokens on the board.
   * Preserves an animating player's explicit transform when overridePos is provided.
   */
  renderTokens(players, currentPlayerId, overrideCoords = null) {
    const activeIds = new Set(players.map((p) => p.id));

    // Remove tokens for departed players
    for (const [id, entry] of this.tokenNodes.entries()) {
      if (!activeIds.has(id)) {
        entry.groupEl.remove();
        this.tokenNodes.delete(id);
      }
    }

    // Group players by cell for clean cluster offsets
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
      entry.badgeEl.style.opacity = p.position === 0 ? '0.78' : '1';

      if (overrideCoords && overrideCoords.playerId === p.id) {
        entry.groupEl.setAttribute(
          'transform',
          `translate(${overrideCoords.x.toFixed(1)}, ${overrideCoords.y.toFixed(1)}) scale(${(overrideCoords.scale || 1.12).toFixed(2)})`
        );
        // Bring moving pawn to top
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

      // Neat basecamp dock stacking when multiple players wait to roll 6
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

    // Active-turn halo ring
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
    // Ground contact shadow
    el('ellipse', { cx: 0, cy: 14, rx: 14, ry: 5.5, fill: 'rgba(15, 10, 5, 0.36)' }, badge);

    // Sculpted board-game pawn disc + inner crest
    el(
      'circle',
      {
        cx: 0,
        cy: -2,
        r: 17,
        fill: player.color.fill,
        stroke: '#fffdf8',
        'stroke-width': 3.2,
      },
      badge
    );
    el(
      'circle',
      {
        cx: 0,
        cy: -2,
        r: 17,
        fill: 'url(#pawnSheen)',
      },
      badge
    );
    el(
      'circle',
      {
        cx: 0,
        cy: -2,
        r: 10.5,
        fill: 'none',
        stroke: player.color.rim,
        'stroke-width': 1.8,
        opacity: 0.45,
      },
      badge
    );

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

  triggerSnakeBiteFx(snakeId) {
    const meta = this.snakeCurves.get(snakeId);
    if (!meta) return;

    meta.groupEl.classList.remove('bitten');
    // Force SVG animation restart cleanly
    void meta.groupEl.getBoundingClientRect();
    meta.groupEl.classList.add('bitten');
    setTimeout(() => meta.groupEl.classList.remove('bitten'), 1250);

    const { x, y } = meta.headCoords;
    const ring = el('circle', { cx: x, cy: y, r: 22, class: 'bite-ring' }, this.fxLayer);
    setTimeout(() => ring.remove(), 920);

    this._spawnSparks(x, y, ['#ef4444', '#fca5a5', '#fde047'], 10);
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

    this._spawnSparks(meta.toCoords.x, meta.toCoords.y, ['#fbbf24', '#fef08a', '#34d399'], 12);
  }

  spawnVictoryBurst() {
    const origin = cellToCoords(100);
    this._spawnSparks(
      origin.x,
      origin.y,
      ['#f59e0b', '#fef08a', '#34d399', '#e0533c', '#38bdf8'],
      22,
      130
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
