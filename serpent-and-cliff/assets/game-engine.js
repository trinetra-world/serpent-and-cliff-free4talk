/**
 * Pure deterministic game engine for Serpent and Cliff.
 * Zero DOM dependencies. Shared identically between host authority & local preview.
 */

import { LADDER_MAP, PLAYER_PALETTE, SNAKE_MAP, TOTAL_CELLS } from './board-config.js';

export const GAME_PHASE = {
  WAITING: 'WAITING',
  PLAYING: 'PLAYING',
  FINISHED: 'FINISHED',
};

export function createInitialState(hostId = '') {
  return {
    version: 0,
    phase: GAME_PHASE.WAITING,
    hostId,
    players: [],
    turnIndex: 0,
    consecutiveSixes: 0,
    lastRoll: null,
    winnerId: null,
    totalRolls: 0,
    logs: [],
  };
}

/**
 * Merge the local participant (`me`) with Free4Talk's PARTICIPANT_LIST.
 * Guarantees 1+ active players whenever the app is open, even if PARTICIPANT_LIST
 * arrives empty, delayed, or excludes the current user.
 */
export function mergeParticipants(me, participantList) {
  const byId = new Map();
  if (Array.isArray(participantList)) {
    for (const p of participantList) {
      if (!p || typeof p.id !== 'string' || p.id.length === 0) continue;
      if (!byId.has(p.id)) {
        byId.set(p.id, {
          id: p.id,
          role: p.role === 'OWNER' ? 'OWNER' : 'GUEST',
        });
      } else if (p.role === 'OWNER') {
        byId.get(p.id).role = 'OWNER';
      }
    }
  }
  if (me && typeof me.id === 'string' && me.id.length > 0) {
    if (!byId.has(me.id)) {
      byId.set(me.id, {
        id: me.id,
        role: me.role === 'OWNER' ? 'OWNER' : 'GUEST',
      });
    } else if (me.role === 'OWNER') {
      byId.get(me.id).role = 'OWNER';
    }
  }
  return Array.from(byId.values());
}

/**
 * Deterministic host election.
 * Always prefers Free4Talk's OWNER role when present; falls back to the lowest
 * lexicographical participant ID when the OWNER departs.
 */
export function electHost(participants) {
  if (!Array.isArray(participants) || participants.length === 0) return '';
  const owner = participants.find((p) => p && p.role === 'OWNER');
  if (owner && typeof owner.id === 'string') return owner.id;
  const sorted = [...participants].sort((a, b) => a.id.localeCompare(b.id));
  return sorted[0].id;
}

/**
 * Reconcile state.players with the latest Free4Talk participant list.
 * Preserves positions for continuing participants and assigns stable palette colors.
 */
export function syncPlayers(state, participantList) {
  const existingMap = new Map(state.players.map((p) => [p.id, p]));
  const currentActiveId = state.players[state.turnIndex]?.id || null;

  const usedColors = new Set(
    participantList
      .map((p) => existingMap.get(p.id)?.colorIndex)
      .filter((idx) => typeof idx === 'number')
  );

  const nextColorIndex = () => {
    for (let i = 0; i < PLAYER_PALETTE.length; i++) {
      if (!usedColors.has(i)) {
        usedColors.add(i);
        return i;
      }
    }
    return usedColors.size % PLAYER_PALETTE.length;
  };

  const nextPlayers = participantList.map((part, idx) => {
    const prev = existingMap.get(part.id);
    if (prev) {
      return {
        ...prev,
        role: part.role || prev.role,
        badge: String(idx + 1),
      };
    }
    const colorIndex = nextColorIndex();
    return {
      id: part.id,
      role: part.role || 'GUEST',
      label: part.label || '',
      isBot: Boolean(part.isBot),
      colorIndex,
      color: PLAYER_PALETTE[colorIndex],
      badge: String(idx + 1),
      position: 0,
      hasStarted: false,
      rolls: 0,
      laddersClimbed: 0,
      snakesBitten: 0,
    };
  });

  state.players = nextPlayers;

  if (nextPlayers.length === 0) {
    state.phase = GAME_PHASE.WAITING;
    state.turnIndex = 0;
    state.winnerId = null;
    state.consecutiveSixes = 0;
    return state;
  }

  // Keep turn pointer locked to the same player when others join or leave
  if (currentActiveId) {
    const newIdx = nextPlayers.findIndex((p) => p.id === currentActiveId);
    state.turnIndex = newIdx >= 0 ? newIdx : state.turnIndex % nextPlayers.length;
  } else {
    state.turnIndex = 0;
  }

  // Automatically start when at least 1 player is present (allows immediate solo dice testing too)
  if (state.phase === GAME_PHASE.WAITING && nextPlayers.length >= 1) {
    state.phase = GAME_PHASE.PLAYING;
  }

  // If winner left, reset to playing cleanly
  if (state.winnerId && !nextPlayers.some((p) => p.id === state.winnerId)) {
    state.winnerId = null;
    state.phase = GAME_PHASE.PLAYING;
  }

  // Keep host assigned to an active participant
  if (!nextPlayers.some((p) => p.id === state.hostId)) {
    state.hostId = electHost(nextPlayers);
  }

  return state;
}

export function getCurrentPlayer(state) {
  if (!state.players.length) return null;
  return state.players[state.turnIndex % state.players.length] || null;
}

export function rollDieValue() {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return (buf[0] % 6) + 1;
  }
  return Math.floor(Math.random() * 6) + 1;
}

/**
 * Resolve a dice roll for the current active player.
 * Returns { nextState, outcome } where outcome carries the complete animation plan.
 */
export function applyRoll(state, playerId, rawValue) {
  const value = Number(rawValue);
  if (!Number.isInteger(value) || value < 1 || value > 6) {
    return { ok: false, reason: 'Invalid die value' };
  }
  if (state.phase !== GAME_PHASE.PLAYING) {
    return { ok: false, reason: 'Match is not active' };
  }
  const active = getCurrentPlayer(state);
  if (!active || active.id !== playerId) {
    return { ok: false, reason: 'Not your turn' };
  }

  const next = cloneState(state);
  const player = next.players[next.turnIndex];
  const fromPos = player.position;

  next.version += 1;
  next.totalRolls += 1;
  player.rolls += 1;
  next.lastRoll = { playerId: player.id, value };

  const outcome = {
    version: next.version,
    playerId: player.id,
    value,
    from: fromPos,
    to: fromPos,
    steps: [],
    status: 'MOVE', // 'UNLOCK' | 'LOCKED_PASS' | 'MOVE' | 'OVERSHOOT' | 'TRIPLE_SIX' | 'WIN'
    special: null, // { type: 'ladder' | 'snake', id, name?, from, to }
    bonusTurn: false,
  };

  // Rule: MUST roll 6 to enter the board from basecamp (cell 0 -> cell 1)
  if (!player.hasStarted || fromPos === 0) {
    if (value === 6) {
      player.hasStarted = true;
      player.position = 1;
      outcome.status = 'UNLOCK';
      outcome.to = 1;
      outcome.steps = [1];
      outcome.bonusTurn = next.players.length > 0;
      next.consecutiveSixes = 1;
    } else {
      outcome.status = 'LOCKED_PASS';
      outcome.bonusTurn = false;
      next.consecutiveSixes = 0;
      advanceTurn(next);
    }
    return { ok: true, nextState: next, outcome };
  }

  // Already on the board: track consecutive sixes (3rd six ends bonus streak)
  const isSix = value === 6;
  const target = fromPos + value;

  if (target > TOTAL_CELLS) {
    outcome.status = 'OVERSHOOT';
    outcome.to = fromPos;
    if (isSix && next.consecutiveSixes < 2) {
      outcome.bonusTurn = true;
      next.consecutiveSixes += 1;
    } else {
      outcome.bonusTurn = false;
      next.consecutiveSixes = 0;
      advanceTurn(next);
    }
    return { ok: true, nextState: next, outcome };
  }

  // Generate hop-by-hop cell path
  for (let c = fromPos + 1; c <= target; c++) {
    outcome.steps.push(c);
  }
  player.position = target;
  outcome.to = target;

  // Check exact summit victory
  if (target === TOTAL_CELLS) {
    outcome.status = 'WIN';
    next.phase = GAME_PHASE.FINISHED;
    next.winnerId = player.id;
    next.consecutiveSixes = 0;
    return { ok: true, nextState: next, outcome };
  }

  // Check ladder climb
  const ladder = LADDER_MAP.get(target);
  if (ladder) {
    player.position = ladder.to;
    player.laddersClimbed += 1;
    outcome.special = {
      type: 'ladder',
      id: ladder.id,
      from: ladder.from,
      to: ladder.to,
    };
    outcome.to = ladder.to;
  } else {
    // Check serpent bite
    const snake = SNAKE_MAP.get(target);
    if (snake) {
      player.position = snake.to;
      player.snakesBitten += 1;
      outcome.special = {
        type: 'snake',
        id: snake.id,
        name: snake.name,
        from: snake.from,
        to: snake.to,
      };
      outcome.to = snake.to;
    }
  }

  // Bonus turn on rolling a 6 (max 3 consecutive sixes)
  if (isSix) {
    if (next.consecutiveSixes >= 2) {
      outcome.bonusTurn = false;
      outcome.status = 'TRIPLE_SIX';
      next.consecutiveSixes = 0;
      advanceTurn(next);
    } else {
      outcome.bonusTurn = true;
      next.consecutiveSixes += 1;
    }
  } else {
    outcome.bonusTurn = false;
    next.consecutiveSixes = 0;
    advanceTurn(next);
  }

  return { ok: true, nextState: next, outcome };
}

export function resetMatch(state) {
  const next = cloneState(state);
  next.version += 1;
  next.phase = next.players.length > 0 ? GAME_PHASE.PLAYING : GAME_PHASE.WAITING;
  next.turnIndex = 0;
  next.consecutiveSixes = 0;
  next.lastRoll = null;
  next.winnerId = null;
  next.totalRolls = 0;
  next.logs = [];
  next.players = next.players.map((p) => ({
    ...p,
    position: 0,
    hasStarted: false,
    rolls: 0,
    laddersClimbed: 0,
    snakesBitten: 0,
  }));
  return next;
}

export function advanceTurn(state) {
  if (!state.players.length) {
    state.turnIndex = 0;
    return;
  }
  state.turnIndex = (state.turnIndex + 1) % state.players.length;
}

export function cloneState(state) {
  return {
    ...state,
    lastRoll: state.lastRoll ? { ...state.lastRoll } : null,
    players: state.players.map((p) => ({ ...p, color: { ...p.color } })),
    logs: Array.isArray(state.logs) ? state.logs.slice(0, 18) : [],
  };
}

export function isValidSnapshot(raw) {
  if (!raw || typeof raw !== 'object') return false;
  if (typeof raw.version !== 'number') return false;
  if (!Array.isArray(raw.players)) return false;
  if (!Object.values(GAME_PHASE).includes(raw.phase)) return false;
  return true;
}

export function isValidOutcome(raw) {
  if (!raw || typeof raw !== 'object') return false;
  if (typeof raw.playerId !== 'string') return false;
  if (!Number.isInteger(raw.value) || raw.value < 1 || raw.value > 6) return false;
  if (typeof raw.version !== 'number') return false;
  return true;
}
