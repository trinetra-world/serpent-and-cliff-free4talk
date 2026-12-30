/**
 * Main controller for Serpent and Cliff.
 * Coordinates Free4Talk P2P sync, standalone local preview, procedural audio,
 * crisp SVG board rendering, and zero-jank rAF path animations.
 */

import { cellToCoords } from './board-config.js';
import { SoundEngine } from './audio.js';
import { BoardRenderer } from './board-renderer.js';
import { DISPLAY_MODE, Free4TalkBridge, isEmbeddedInParent } from './free4talk.js';
import {
  GAME_PHASE,
  applyRoll,
  cloneState,
  createInitialState,
  electHost,
  getCurrentPlayer,
  isValidOutcome,
  isValidSnapshot,
  mergeParticipants,
  resetMatch,
  rollDieValue,
  syncPlayers,
} from './game-engine.js';
import { ICONS, renderDieSvg, renderLocalAvatarSvg } from './icons.js';

const MSG = {
  REQUEST_SYNC: 'REQUEST_SYNC',
  SYNC_STATE: 'SYNC_STATE',
  ROLL_REQUEST: 'ROLL_REQUEST',
  ROLL_EVENT: 'ROLL_EVENT',
  RESET_EVENT: 'RESET_EVENT',
};

const prefersReducedMotion = () =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const easeOutQuad = (t) => 1 - (1 - t) * (1 - t);
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

class SerpentAndCliffApp {
  constructor() {
    this.dom = this._cacheDom();
    this.sound = new SoundEngine();
    this.board = new BoardRenderer(this.dom.boardSvg);

    this.env = 'standalone'; // 'free4talk' | 'standalone'
    this.previewMode = 'local'; // 'local' | 'bot'
    this.displayMode = DISPLAY_MODE.NORMAL;

    this.me = { id: '', role: 'GUEST' };
    this.rawParticipantList = [];
    this.participants = [];
    this.state = createInitialState('');

    this.animating = false;
    this.diceTimer = null;
    this.rafId = 0;
    this.botTimer = null;
    this.toastTimer = null;
    this.fallbackTimer = null;
    this.rollRequestTimer = null;

    this.lastRenderedRosterKey = '';
    this.lastPopoverRosterKey = '';
    this.popoverOpen = false;
    this.lastDieFace = 6;
    this.logs = [];

    this.bridge = new Free4TalkBridge({
      onMe: (me) => this._onFree4TalkMe(me),
      onParticipantList: (list) => this._onFree4TalkParticipants(list),
      onDisplayMode: (mode) => this._onDisplayMode(mode),
      onReady: () => this._onFree4TalkReady(),
      onMessage: (from, data) => this._onFree4TalkMessage(from, data),
    });

    this._mountStaticIcons();
    this._bindEvents();
    this._renderDie(6);
    this._boot();
  }

  _cacheDom() {
    return {
      body: document.body,
      boardFrame: document.querySelector('.board-frame'),
      boardSvg: document.getElementById('game-board'),
      joinedCount: document.getElementById('joined-count'),
      joinedLabel: document.getElementById('joined-label'),
      joinedBadge: document.getElementById('joined-badge'),
      playersMenuWrap: document.getElementById('players-menu-wrap'),
      playersPopover: document.getElementById('players-popover'),
      popoverCount: document.getElementById('popover-count'),
      popoverList: document.getElementById('popover-list'),
      popoverEmpty: document.getElementById('popover-empty'),
      btnSound: document.getElementById('btn-sound'),
      iconSound: document.getElementById('icon-sound'),
      btnRules: document.getElementById('btn-rules'),
      btnReset: document.getElementById('btn-reset'),
      btnRoll: document.getElementById('btn-roll'),
      rollBtnLabel: document.getElementById('roll-btn-label'),
      modeEyebrow: document.getElementById('mode-eyebrow'),
      turnTitle: document.getElementById('turn-title'),
      entryPill: document.getElementById('entry-pill'),
      iconLock: document.getElementById('icon-lock'),
      diceCube: document.getElementById('dice-cube'),
      diceShadow: document.getElementById('dice-shadow'),
      rollNumber: document.getElementById('roll-number'),
      rollNote: document.getElementById('roll-note'),
      previewBar: document.getElementById('preview-bar'),
      btnLocal2p: document.getElementById('mode-local-2p'),
      btnVsBot: document.getElementById('mode-vs-bot'),
      playerList: document.getElementById('player-list'),
      basecampSummary: document.getElementById('basecamp-summary'),
      logList: document.getElementById('log-list'),
      syncLabel: document.getElementById('sync-label'),
      eventToast: document.getElementById('event-toast'),
      miniStatus: document.getElementById('mini-status'),
      miniCount: document.getElementById('mini-count'),
      victoryModal: document.getElementById('victory-modal'),
      victoryWinner: document.getElementById('victory-winner'),
      victoryStats: document.getElementById('victory-stats'),
      btnPlayAgain: document.getElementById('btn-play-again'),
      btnCloseVictory: document.getElementById('btn-close-victory'),
      rulesModal: document.getElementById('rules-modal'),
      rulesList: document.getElementById('rules-list'),
      btnCloseRules: document.getElementById('btn-close-rules'),
      resetModal: document.getElementById('reset-modal'),
      resetCopy: document.getElementById('reset-copy'),
      resetStats: document.getElementById('reset-stats'),
      btnCancelReset: document.getElementById('btn-cancel-reset'),
      btnConfirmReset: document.getElementById('btn-confirm-reset'),
    };
  }

  _mountStaticIcons() {
    document.getElementById('brand-logo').innerHTML = ICONS.logo;
    document.getElementById('mini-logo').innerHTML = ICONS.logo;
    document.getElementById('icon-users').innerHTML = ICONS.users;
    document.getElementById('icon-chevron').innerHTML = ICONS.chevronDown;
    document.getElementById('mini-users-icon').innerHTML = ICONS.users;
    document.getElementById('mini-mute-icon').innerHTML = ICONS.soundOff;
    document.getElementById('icon-rules').innerHTML = ICONS.rules;
    document.getElementById('icon-reset').innerHTML = ICONS.reset;
    document.getElementById('icon-roll-btn').innerHTML = ICONS.diceIcon;
    document.getElementById('icon-lock').innerHTML = ICONS.lock;
    document.getElementById('victory-crest').innerHTML = ICONS.crown;
    document.getElementById('icon-play-again').innerHTML = ICONS.play;
    document.getElementById('icon-close-rules').innerHTML = ICONS.close;
    document.getElementById('reset-crest').innerHTML = ICONS.warning;
    document.getElementById('icon-confirm-reset').innerHTML = ICONS.reset;
    this._updateSoundIcon();

    const rules = [
      { icon: ICONS.lock, text: 'Roll a 6 to leave basecamp and enter cell 1. Rolling 1 to 5 passes your turn.' },
      { icon: ICONS.diceIcon, text: 'Rolling a 6 earns a bonus roll (up to 3 consecutive sixes per turn).' },
      { icon: ICONS.ladder, text: 'Land at the base of a cliff ladder to climb swiftly upward.' },
      { icon: ICONS.serpent, text: 'Land on a serpent head and beware its forked-tongue hiss and slide down.' },
      { icon: ICONS.summit, text: 'Reach exact cell 100 to claim the summit. Overshooting holds your spot.' },
    ];
    this.dom.rulesList.innerHTML = rules
      .map(
        (r) => `<li class="rules-item">
          <span class="rules-icon" aria-hidden="true">${r.icon}</span>
          <span>${r.text}</span>
        </li>`
      )
      .join('');
  }

  _bindEvents() {
    this.dom.btnRoll.addEventListener('click', () => {
      this.sound.unlock();
      this._handleRollClick();
    });

    this.dom.btnSound.addEventListener('click', () => {
      this.sound.setUserMuted(!this.sound.userMuted);
      if (!this.sound.userMuted) this.sound.unlock();
      this._updateSoundIcon();
    });

    this.dom.joinedBadge.addEventListener('click', (e) => {
      e.stopPropagation();
      this._setPopoverOpen(!this.popoverOpen);
    });

    document.addEventListener('click', (e) => {
      if (this.popoverOpen && !this.dom.playersMenuWrap.contains(e.target)) {
        this._setPopoverOpen(false);
      }
    });

    this.dom.btnRules.addEventListener('click', () => {
      this._setPopoverOpen(false);
      this.dom.rulesModal.hidden = false;
    });

    this.dom.btnCloseRules.addEventListener('click', () => {
      this.dom.rulesModal.hidden = true;
    });

    this.dom.rulesModal.addEventListener('click', (e) => {
      if (e.target === this.dom.rulesModal) this.dom.rulesModal.hidden = true;
    });

    this.dom.btnReset.addEventListener('click', () => this._openResetModal());
    this.dom.btnCancelReset.addEventListener('click', () => {
      this.dom.resetModal.hidden = true;
    });
    this.dom.resetModal.addEventListener('click', (e) => {
      if (e.target === this.dom.resetModal) this.dom.resetModal.hidden = true;
    });
    this.dom.btnConfirmReset.addEventListener('click', () => {
      this.dom.resetModal.hidden = true;
      this._handleReset();
    });
    this.dom.btnPlayAgain.addEventListener('click', () => {
      this.dom.victoryModal.hidden = true;
      this._handleReset();
    });
    this.dom.btnCloseVictory.addEventListener('click', () => {
      this.dom.victoryModal.hidden = true;
    });

    this.dom.btnLocal2p.addEventListener('click', () => this._setPreviewMode('local'));
    this.dom.btnVsBot.addEventListener('click', () => this._setPreviewMode('bot'));

    // Spacebar / Enter shortcut to roll when focused on board/body
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this._setPopoverOpen(false);
        this.dom.rulesModal.hidden = true;
        this.dom.victoryModal.hidden = true;
        this.dom.resetModal.hidden = true;
        return;
      }
      if (
        (e.key === ' ' || e.key === 'Enter') &&
        e.target === document.body &&
        !this.dom.btnRoll.disabled &&
        this.dom.rulesModal.hidden &&
        this.dom.victoryModal.hidden &&
        this.dom.resetModal.hidden
      ) {
        e.preventDefault();
        this.sound.unlock();
        this._handleRollClick();
      }
    });

    window.addEventListener('beforeunload', () => {
      this._cancelAnimations();
      this.sound.dispose();
      this.bridge.destroy();
    });
  }

  _boot() {
    if (isEmbeddedInParent()) {
      this.env = 'free4talk';
      this.dom.body.dataset.env = 'free4talk';
      this.dom.syncLabel.textContent = 'Connecting';
      this.dom.modeEyebrow.textContent = 'Free4Talk Room';
      this.bridge.start();

      // If embedded in a generic iframe (not Free4Talk), fall back cleanly after timeout.
      this.fallbackTimer = setTimeout(() => {
        if (!this.bridge.connected) {
          this._activateStandaloneMode();
        }
      }, 1800);
    } else {
      this._activateStandaloneMode();
    }
  }

  _activateStandaloneMode() {
    this.env = 'standalone';
    this.dom.body.dataset.env = 'standalone';
    this.dom.previewBar.hidden = false;
    this.dom.syncLabel.textContent = 'Local Preview';
    this.dom.modeEyebrow.textContent = 'Local Preview';
    this._setPreviewMode(this.previewMode);
  }

  _setPreviewMode(mode) {
    this._cancelAnimations();
    this.previewMode = mode;
    this.dom.btnLocal2p.classList.toggle('active', mode === 'local');
    this.dom.btnVsBot.classList.toggle('active', mode === 'bot');

    this.me = { id: 'local-p1', role: 'OWNER' };
    this.participants =
      mode === 'bot'
        ? [
            { id: 'local-p1', role: 'OWNER', label: 'You', isBot: false },
            { id: 'local-bot', role: 'GUEST', label: 'Cliff Bot', isBot: true },
          ]
        : [
            { id: 'local-p1', role: 'OWNER', label: 'Player 1', isBot: false },
            { id: 'local-p2', role: 'GUEST', label: 'Player 2', isBot: false },
          ];

    this.state = createInitialState('local-p1');
    syncPlayers(this.state, this.participants);
    this.logs = [];
    this.lastRenderedRosterKey = '';
    this.dom.victoryModal.hidden = true;
    this.dom.rollNumber.textContent = '-';
    this.dom.rollNote.textContent = 'Roll 6 to unlock';
    this._addLog('Match ready. Roll a 6 to leave basecamp.', 'info', ICONS.lock);
    this._renderAll();
  }

  /* ---------------- Free4Talk Protocol Handlers ---------------- */

  _onFree4TalkMe(me) {
    if (this.fallbackTimer) {
      clearTimeout(this.fallbackTimer);
      this.fallbackTimer = null;
    }
    this.env = 'free4talk';
    this.dom.body.dataset.env = 'free4talk';
    this.dom.previewBar.hidden = true;
    this.dom.syncLabel.textContent = 'Live Sync';
    this.dom.modeEyebrow.textContent = 'Free4Talk Room';
    if (me && typeof me.id === 'string' && me.id.length > 0) {
      this.me = { id: me.id, role: me.role || 'GUEST' };
    }
    this._reconcileParticipants(this.rawParticipantList);
  }

  _onFree4TalkParticipants(list) {
    this.rawParticipantList = Array.isArray(list) ? list : [];
    this._reconcileParticipants(this.rawParticipantList);
  }

  _reconcileParticipants(list) {
    // Always guarantee the current user (`me`) is counted (1+ player invariant)
    const clean = mergeParticipants(this.me?.id ? this.me : null, list);
    const prevHostId = this.state.hostId;
    const prevCount = this.state.players.length;
    this.participants = clean;
    syncPlayers(this.state, clean);

    // Deterministic host election (prefers OWNER role, falls back to lowest ID)
    const owner = clean.find((p) => p.role === 'OWNER');
    const hostAlive = clean.some((p) => p.id === prevHostId);
    if (owner && this.state.hostId !== owner.id) {
      this.state.hostId = owner.id;
    } else if (!hostAlive && clean.length > 0) {
      this.state.hostId = electHost(clean);
      if (this._isHost()) {
        this._addLog('Host updated to keep the match synced.', 'info', ICONS.host);
      }
    }

    if (this._isHost() && (clean.length !== prevCount || this.state.hostId !== prevHostId)) {
      this.state.version += 1;
      this._broadcastState();
    }

    this._renderAll();
  }

  _onDisplayMode(mode) {
    this.displayMode = mode;
    this.dom.body.dataset.displayMode = mode;
    // Strictly mute ALL audio whenever Free4Talk minimizes the app
    this.sound.setMinimized(mode === DISPLAY_MODE.MINIMIZED);
    this._updateMiniView();
  }

  _onFree4TalkReady() {
    this._reconcileParticipants(this.rawParticipantList);
    if (this.participants.length > 0 && !this.state.hostId) {
      this.state.hostId = electHost(this.participants);
    }
    if (this._isHost()) {
      this._broadcastState();
    } else if (this.state.hostId) {
      this.bridge.sendTcp(this.state.hostId, { type: MSG.REQUEST_SYNC });
    }
    const count = this.state.players.length;
    this._addLog(
      count === 1
        ? 'You joined the cliff. Roll solo or wait for friends!'
        : `Connected with ${count} climbers ready.`,
      'info',
      ICONS.users
    );
    this._renderAll();
  }

  _onFree4TalkMessage(from, data) {
    if (!data || typeof data !== 'object') return;

    switch (data.type) {
      case MSG.REQUEST_SYNC:
        if (this._isHost()) {
          this.bridge.sendTcp(from, {
            type: MSG.SYNC_STATE,
            state: this.state,
          });
        }
        break;

      case MSG.SYNC_STATE: {
        // Accept snapshot from current host, or from the authoritative OWNER role
        const senderIsOwner = this.participants.some((p) => p.id === from && p.role === 'OWNER');
        if (from === this.state.hostId || !this.state.hostId || senderIsOwner) {
          if (isValidSnapshot(data.state) && data.state.version >= this.state.version) {
            this._cancelAnimations();
            this._clearRollRequestTimer();
            this.state = cloneState(data.state);
            this._renderAll();
          }
        }
        break;
      }

      case MSG.ROLL_REQUEST:
        // Host executes authoritative roll for sender (`from` verified by Free4Talk)
        if (this._isHost() && !this.animating) {
          const dieValue = rollDieValue();
          const res = applyRoll(this.state, from, dieValue);
          if (res.ok) {
            this._broadcastAll({
              type: MSG.ROLL_EVENT,
              state: res.nextState,
              outcome: res.outcome,
            });
            this._presentRoll(res.nextState, res.outcome);
          }
        }
        break;

      case MSG.ROLL_EVENT: {
        const senderIsOwner = this.participants.some((p) => p.id === from && p.role === 'OWNER');
        if (
          (from === this.state.hostId || senderIsOwner) &&
          isValidSnapshot(data.state) &&
          isValidOutcome(data.outcome)
        ) {
          this._clearRollRequestTimer();
          this._presentRoll(cloneState(data.state), data.outcome);
        }
        break;
      }

      case MSG.RESET_EVENT: {
        const senderIsOwner = this.participants.some((p) => p.id === from && p.role === 'OWNER');
        if ((from === this.state.hostId || senderIsOwner) && isValidSnapshot(data.state)) {
          this._cancelAnimations();
          this._clearRollRequestTimer();
          this.state = cloneState(data.state);
          this.logs = [];
          this.dom.victoryModal.hidden = true;
          this.dom.rollNumber.textContent = '-';
          this.dom.rollNote.textContent = 'Roll 6 to unlock';
          this._addLog('Host started a fresh match.', 'info', ICONS.reset);
          this._renderAll();
        }
        break;
      }

      default:
        break;
    }
  }

  _isHost() {
    if (this.env === 'standalone') return true;
    return Boolean(this.me.id && this.state.hostId === this.me.id);
  }

  _otherParticipantIds() {
    return this.participants.map((p) => p.id).filter((id) => id !== this.me.id);
  }

  _broadcastAll(payload) {
    if (this.env !== 'free4talk') return;
    this.bridge.sendTcp(this._otherParticipantIds(), payload);
  }

  _broadcastState() {
    this._broadcastAll({
      type: MSG.SYNC_STATE,
      state: this.state,
    });
  }

  /* ---------------- Turn & Reset Actions ---------------- */

  _canLocalRoll() {
    if (this.animating || this.state.phase !== GAME_PHASE.PLAYING) return false;
    const active = getCurrentPlayer(this.state);
    if (!active) return false;
    if (this.env === 'standalone') {
      return !active.isBot;
    }
    return active.id === this.me.id;
  }

  _handleRollClick() {
    if (!this._canLocalRoll()) return;
    const active = getCurrentPlayer(this.state);
    if (!active) return;

    if (this.env === 'free4talk' && !this._isHost()) {
      this.dom.btnRoll.disabled = true;
      this.dom.rollBtnLabel.textContent = 'Rolling...';
      this.bridge.sendTcp(this.state.hostId, { type: MSG.ROLL_REQUEST });
      this._clearRollRequestTimer();
      // Safety recovery if host disconnects or drops the roll request
      this.rollRequestTimer = setTimeout(() => {
        this.rollRequestTimer = null;
        if (!this.animating) {
          this._renderAll();
        }
      }, 2800);
      return;
    }

    const value = rollDieValue();
    const res = applyRoll(this.state, active.id, value);
    if (!res.ok) return;

    if (this.env === 'free4talk') {
      this._broadcastAll({
        type: MSG.ROLL_EVENT,
        state: res.nextState,
        outcome: res.outcome,
      });
    }
    this._presentRoll(res.nextState, res.outcome);
  }

  _openResetModal() {
    if (this.env === 'free4talk' && !this._isHost()) return;
    if (this.animating || this.state.players.length === 0) return;

    this._setPopoverOpen(false);
    const count = this.state.players.length;
    const rolls = this.state.totalRolls || 0;
    const leaderPos = this.state.players.reduce((max, p) => Math.max(max, p.position || 0), 0);

    if (this.env === 'free4talk' && count > 1) {
      this.dom.resetCopy.textContent = `This will send all ${count} climbers back to basecamp and erase the current match. Everyone in the room will restart together.`;
    } else if (this.env === 'free4talk') {
      this.dom.resetCopy.textContent = 'This will return your climber to basecamp and clear the current trail log.';
    } else {
      this.dom.resetCopy.textContent = 'This will send all climbers back to basecamp and clear the current progress.';
    }

    if (rolls > 0) {
      const posText = leaderPos > 0 ? `Leader on cell ${leaderPos}` : 'All at basecamp';
      this.dom.resetStats.textContent = `${rolls} ${rolls === 1 ? 'roll' : 'rolls'} played  |  ${posText}`;
      this.dom.resetStats.hidden = false;
    } else {
      this.dom.resetStats.textContent = 'No rolls played yet — game is already at basecamp';
      this.dom.resetStats.hidden = false;
    }

    this.dom.resetModal.hidden = false;
    // Focus safe cancel option so accidental Enter/Space never wipes the match
    this.dom.btnCancelReset.focus();
  }

  _handleReset() {
    if (this.env === 'free4talk' && !this._isHost()) return;
    this._cancelAnimations();
    this.state = resetMatch(this.state);
    this.logs = [];
    this.dom.victoryModal.hidden = true;
    this.dom.rollNumber.textContent = '-';
    this.dom.rollNote.textContent = 'Roll 6 to unlock';
    this._addLog('New climb begun. Roll a 6 to start.', 'info', ICONS.lock);
    if (this.env === 'free4talk') {
      this._broadcastAll({ type: MSG.RESET_EVENT, state: this.state });
    }
    this._renderAll();
  }

  _scheduleBotTurnIfNeeded() {
    if (this.botTimer) {
      clearTimeout(this.botTimer);
      this.botTimer = null;
    }
    if (this.env !== 'standalone' || this.state.phase !== GAME_PHASE.PLAYING || this.animating) {
      return;
    }
    const active = getCurrentPlayer(this.state);
    if (!active || !active.isBot) return;

    this.botTimer = setTimeout(() => {
      if (this.animating || this.state.phase !== GAME_PHASE.PLAYING) return;
      const value = rollDieValue();
      const res = applyRoll(this.state, active.id, value);
      if (res.ok) this._presentRoll(res.nextState, res.outcome);
    }, 680);
  }

  /* ---------------- Smooth 60fps Dice + Movement Animations ---------------- */

  _clearRollRequestTimer() {
    if (this.rollRequestTimer) {
      clearTimeout(this.rollRequestTimer);
      this.rollRequestTimer = null;
    }
  }

  _cancelAnimations() {
    this._clearRollRequestTimer();
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    if (this.diceTimer) {
      clearInterval(this.diceTimer);
      this.diceTimer = null;
    }
    if (this.botTimer) {
      clearTimeout(this.botTimer);
      this.botTimer = null;
    }
    this.animating = false;
  }

  async _presentRoll(nextState, outcome) {
    this._cancelAnimations();
    this.animating = true;

    const prevPlayers = this.state.players.map((p) => ({ ...p, color: { ...p.color } }));
    const movingPlayer = prevPlayers.find((p) => p.id === outcome.playerId);
    const label = this._playerDisplayName(movingPlayer);

    this.dom.btnRoll.disabled = true;
    this.dom.rollBtnLabel.textContent = 'Rolling...';

    // 1. Tactile dice tumble & wooden rattle SFX
    this.sound.playDiceRoll();
    await this._animateDiceRoll(outcome.value);

    this.dom.rollNumber.textContent = String(outcome.value);

    // 2. Resolve outcome animation & sound effects
    if (outcome.status === 'LOCKED_PASS') {
      this.sound.playTurnPass();
      this.dom.rollNote.textContent = 'Need a 6 to enter';
      this._addLog(`${label} rolled ${outcome.value} - needs a 6 to start.`, 'info', ICONS.skip);
      this._showToast(`${label} needs a 6 to enter`, 'info');
      await this._wait(360);
    } else if (outcome.status === 'UNLOCK') {
      this.sound.playSixUnlock();
      this.dom.rollNote.textContent = 'Entered cell 1! Roll again';
      this._addLog(`${label} rolled a 6 and entered cell 1.`, 'ladder', ICONS.unlock);
      this._showToast(`${label} unlocked cell 1! Roll again`, 'ladder');
      await this._animateHopPath(prevPlayers, outcome.playerId, outcome.from, [1]);
    } else if (outcome.status === 'OVERSHOOT') {
      this.sound.playTurnPass();
      this.dom.rollNote.textContent = outcome.bonusTurn
        ? 'Past 100 - roll again'
        : 'Need exact 100';
      this._addLog(
        `${label} rolled ${outcome.value} - overshot cell 100.`,
        'info',
        ICONS.skip
      );
      this._showToast(`${label} needs exact 100`, 'info');
      await this._wait(320);
    } else if (outcome.steps.length > 0) {
      this.dom.rollNote.textContent = outcome.bonusTurn
        ? `Moved ${outcome.value} - bonus roll!`
        : `Moved ${outcome.value}`;

      this.board.flashTargetCell(outcome.steps[outcome.steps.length - 1]);
      await this._animateHopPath(prevPlayers, outcome.playerId, outcome.from, outcome.steps);

      if (outcome.special?.type === 'ladder') {
        this._addLog(
          `${label} climbed ladder ${outcome.special.from} to ${outcome.special.to}.`,
          'ladder',
          ICONS.ladder
        );
        this._showToast(
          `${label} climbed ${outcome.special.from} to ${outcome.special.to}`,
          'ladder'
        );
        this.sound.playLadderClimb();
        this.board.triggerLadderClimbFx(outcome.special.id);
        await this._animateLadderClimb(prevPlayers, outcome.playerId, outcome.special.id);
      } else if (outcome.special?.type === 'snake') {
        const snakeName = outcome.special.name || 'Serpent';
        this._addLog(
          `${snakeName} bit ${label} (${outcome.special.from} to ${outcome.special.to}).`,
          'snake',
          ICONS.serpent
        );
        this._showToast(
          `${snakeName} hiss! ${outcome.special.from} to ${outcome.special.to}`,
          'snake'
        );
        this.sound.playSnakeHiss();
        this._triggerBoardShake();
        this.board.triggerSnakeBiteFx(outcome.special.id);
        await this._wait(220);
        await this._animateSnakeSlide(prevPlayers, outcome.playerId, outcome.special.id);
      } else if (outcome.status === 'TRIPLE_SIX') {
        this._addLog(`${label} rolled 3 sixes - turn passes.`, 'info', ICONS.skip);
        this._showToast('3 sixes in a row - turn passes', 'info');
      } else if (outcome.status !== 'WIN') {
        this._addLog(`${label} rolled ${outcome.value} to cell ${outcome.to}.`, 'info', ICONS.diceIcon);
      }
    }

    // Commit final authoritative state
    this.state = nextState;
    this.animating = false;

    if (outcome.status === 'WIN') {
      this.sound.playVictory();
      this.board.spawnVictoryBurst();
      this._addLog(`${label} reached summit cell 100!`, 'win', ICONS.crown);
      this._showToast(`${label} reached the summit!`, 'win');
      this._renderAll();
      this._openVictoryModal(this.state.players.find((p) => p.id === outcome.playerId));
      return;
    }

    this._renderAll();
    this._scheduleBotTurnIfNeeded();
  }

  _animateDiceRoll(finalValue) {
    if (prefersReducedMotion()) {
      this._renderDie(finalValue);
      return Promise.resolve();
    }

    this.dom.diceCube.classList.remove('rolling', 'pop-six');
    this.dom.diceShadow.classList.remove('rolling');
    void this.dom.diceCube.offsetWidth;
    this.dom.diceCube.classList.add('rolling');
    this.dom.diceShadow.classList.add('rolling');

    return new Promise((resolve) => {
      let ticks = 0;
      const totalTicks = 8;
      this.diceTimer = setInterval(() => {
        ticks += 1;
        if (ticks >= totalTicks) {
          clearInterval(this.diceTimer);
          this.diceTimer = null;
          this._renderDie(finalValue);
          this.dom.diceCube.classList.remove('rolling');
          this.dom.diceShadow.classList.remove('rolling');
          if (finalValue === 6) {
            this.dom.diceCube.classList.add('pop-six');
          }
          resolve();
        } else {
          const fake = ((this.lastDieFace + Math.floor(Math.random() * 5)) % 6) + 1;
          this._renderDie(fake);
        }
      }, 78);
    });
  }

  async _animateHopPath(playersSnapshot, playerId, fromCell, steps) {
    if (prefersReducedMotion() || steps.length === 0) return;

    let currentCell = fromCell;
    for (let i = 0; i < steps.length; i++) {
      const nextCell = steps[i];
      const start = cellToCoords(currentCell);
      const end = cellToCoords(nextCell);
      this.sound.playHop(i);
      await this._runRaf(165, (t) => {
        const e = easeOutQuad(t);
        const arc = Math.sin(t * Math.PI) * 26;
        const x = start.x + (end.x - start.x) * e;
        const y = start.y + (end.y - start.y) * e - arc;
        const scale = 1.04 + Math.sin(t * Math.PI) * 0.16;
        this.board.renderTokens(playersSnapshot, playerId, { playerId, x, y, scale });
      });
      currentCell = nextCell;
    }
  }

  _animateLadderClimb(playersSnapshot, playerId, ladderId) {
    const meta = this.board.getLadderEndpoints(ladderId);
    if (!meta || prefersReducedMotion()) return Promise.resolve();

    const { fromCoords, toCoords } = meta;
    return this._runRaf(760, (t) => {
      const e = easeInOutCubic(t);
      // Slight rhythmic rung-by-rung bob during the climb
      const bob = Math.sin(t * Math.PI * 6) * 4;
      const x = fromCoords.x + (toCoords.x - fromCoords.x) * e;
      const y = fromCoords.y + (toCoords.y - fromCoords.y) * e - Math.abs(bob);
      const scale = 1.12 + Math.sin(t * Math.PI) * 0.1;
      this.board.renderTokens(playersSnapshot, playerId, { playerId, x, y, scale });
    });
  }

  _animateSnakeSlide(playersSnapshot, playerId, snakeId) {
    const curve = this.board.getSnakeCurve(snakeId);
    if (!curve || prefersReducedMotion()) return Promise.resolve();

    const { pathEl, length } = curve;
    return this._runRaf(880, (t) => {
      const e = easeInOutCubic(t);
      const pt = pathEl.getPointAtLength(e * length);
      const scale = 1.14 - Math.sin(t * Math.PI) * 0.14;
      this.board.renderTokens(playersSnapshot, playerId, {
        playerId,
        x: pt.x,
        y: pt.y,
        scale,
      });
    });
  }

  _runRaf(durationMs, onFrame) {
    return new Promise((resolve) => {
      const startTime = performance.now();
      const tick = (now) => {
        const raw = Math.min(1, (now - startTime) / durationMs);
        onFrame(raw);
        if (raw < 1) {
          this.rafId = requestAnimationFrame(tick);
        } else {
          this.rafId = 0;
          resolve();
        }
      };
      this.rafId = requestAnimationFrame(tick);
    });
  }

  _wait(ms) {
    if (prefersReducedMotion()) return Promise.resolve();
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  _triggerBoardShake() {
    if (prefersReducedMotion()) return;
    this.dom.boardFrame.classList.remove('shake');
    void this.dom.boardFrame.offsetWidth;
    this.dom.boardFrame.classList.add('shake');
    setTimeout(() => this.dom.boardFrame.classList.remove('shake'), 480);
  }

  /* ---------------- UI Rendering ---------------- */

  _renderDie(value) {
    this.lastDieFace = value;
    this.dom.diceCube.dataset.value = String(value);
    this.dom.diceCube.innerHTML = renderDieSvg(value);
  }

  _renderAll() {
    const count = this.state.players.length;
    this.dom.joinedCount.textContent = String(count);
    this.dom.miniCount.textContent = String(count);
    this.dom.joinedLabel.textContent = count === 1 ? 'player' : 'joined';

    if (this.env === 'free4talk' && count === 1) {
      this.dom.modeEyebrow.textContent = 'Solo Ready - Friends Can Join';
    } else if (this.env === 'free4talk') {
      this.dom.modeEyebrow.textContent = `Free4Talk Room (${count})`;
    }

    const active = getCurrentPlayer(this.state);
    this.board.renderTokens(this.state.players, active?.id || null);

    this._renderTurnHeader(active);
    this._renderRoster(active);
    this._renderPopoverRoster(active);
    this._renderLogs();
    this._updateMiniView();

    const canReset = this._isHost() && this.state.players.length > 0 && !this.animating;
    this.dom.btnReset.disabled = !canReset;
  }

  _renderTurnHeader(active) {
    if (!active) {
      this.dom.turnTitle.textContent = 'Waiting for climbers';
      this.dom.btnRoll.disabled = true;
      this.dom.rollBtnLabel.textContent = 'Waiting...';
      this.dom.entryPill.hidden = false;
      this.dom.iconLock.innerHTML = ICONS.lock;
      return;
    }

    if (this.state.phase === GAME_PHASE.FINISHED) {
      const winner = this.state.players.find((p) => p.id === this.state.winnerId);
      this.dom.turnTitle.textContent = `${this._playerDisplayName(winner)} won!`;
      this.dom.btnRoll.disabled = true;
      this.dom.rollBtnLabel.textContent = 'Summit Reached';
      this.dom.entryPill.hidden = true;
      return;
    }

    const isMyTurn = this._canLocalRoll();
    const label = this._playerDisplayName(active);
    if (this.env === 'free4talk' && active.id === this.me.id) {
      this.dom.turnTitle.textContent = 'Your Turn';
    } else if (this.env === 'free4talk') {
      this.dom.turnTitle.textContent = `Climber ${active.badge}'s Turn`;
    } else {
      this.dom.turnTitle.textContent = `${label}'s Turn`;
    }

    this.dom.btnRoll.disabled = !isMyTurn;
    this.dom.rollBtnLabel.textContent = isMyTurn
      ? 'Roll Dice'
      : active.isBot
        ? 'Bot Rolling...'
        : 'Wait Turn';

    const needsSix = !active.hasStarted || active.position === 0;
    this.dom.entryPill.hidden = !needsSix;
    this.dom.iconLock.innerHTML = ICONS.lock;
  }

  _setPopoverOpen(open) {
    this.popoverOpen = Boolean(open);
    this.dom.playersPopover.hidden = !this.popoverOpen;
    this.dom.joinedBadge.setAttribute('aria-expanded', String(this.popoverOpen));
    if (this.popoverOpen) {
      this._renderPopoverRoster(getCurrentPlayer(this.state));
    }
  }

  _buildPlayerRowElement(p) {
    const li = document.createElement('li');
    li.className = 'player-row';
    li.dataset.playerId = p.id;
    li.style.setProperty('--player-color', p.color.fill);

    const avatarWrap = document.createElement('div');
    avatarWrap.className = 'avatar-wrap';
    if (this.env === 'free4talk') {
      avatarWrap.appendChild(
        this.bridge.createClientIframe('avatar', p.id, {
          width: '30px',
          height: '30px',
        })
      );
    } else {
      avatarWrap.innerHTML = renderLocalAvatarSvg(p.color, p.isBot);
    }

    const meta = document.createElement('div');
    meta.className = 'player-meta';

    const nameSlot = document.createElement('div');
    nameSlot.className = 'player-name-slot';
    if (this.env === 'free4talk') {
      nameSlot.appendChild(
        this.bridge.createClientIframe('name', p.id, {
          fontSize: '13px',
          fontWeight: '600',
          color: '#f7f2e7',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        })
      );
    } else {
      const span = document.createElement('span');
      span.className = 'player-name-text';
      span.textContent = p.label || `Player ${p.badge}`;
      nameSlot.appendChild(span);
    }

    const sub = document.createElement('div');
    sub.className = 'player-sub';
    sub.textContent = `Token ${p.badge}`;

    if (p.id === this.me.id && this.env === 'free4talk') {
      const you = document.createElement('span');
      you.className = 'you-tag';
      you.textContent = 'You';
      sub.appendChild(you);
    }
    if (p.id === this.state.hostId) {
      const host = document.createElement('span');
      host.className = 'host-tag';
      host.innerHTML = `${ICONS.host}`;
      host.title = 'Session host';
      host.style.width = '12px';
      host.style.height = '12px';
      sub.appendChild(host);
    }

    meta.appendChild(nameSlot);
    meta.appendChild(sub);

    const pos = document.createElement('div');
    pos.className = 'player-pos';
    pos.innerHTML = `<span class="pos-num"></span><span class="pos-state"></span>`;

    li.appendChild(avatarWrap);
    li.appendChild(meta);
    li.appendChild(pos);
    return li;
  }

  _updatePlayerListState(containerEl, active) {
    const rows = containerEl.querySelectorAll('.player-row');
    for (const row of rows) {
      const pid = row.dataset.playerId;
      const p = this.state.players.find((x) => x.id === pid);
      if (!p) continue;
      row.classList.toggle('active', active?.id === pid && this.state.phase === GAME_PHASE.PLAYING);
      row.classList.toggle('winner', this.state.winnerId === pid);

      const posNum = row.querySelector('.pos-num');
      const posState = row.querySelector('.pos-state');
      if (posNum) posNum.textContent = p.position === 0 ? 'Base' : String(p.position);
      if (posState) {
        if (this.state.winnerId === pid) {
          posState.textContent = 'Winner';
          posState.className = 'pos-state';
        } else if (p.position === 0) {
          posState.textContent = 'Need 6';
          posState.className = 'pos-state locked';
        } else {
          posState.textContent = `Cell ${p.position}`;
          posState.className = 'pos-state';
        }
      }
    }
  }

  _renderPopoverRoster(active) {
    const count = this.state.players.length;
    this.dom.popoverCount.textContent = String(count);
    this.dom.popoverEmpty.hidden = count > 0;

    const rosterKey = this.state.players.map((p) => `${p.id}:${p.colorIndex}:${p.badge}:${p.id === this.state.hostId ? 'H' : ''}`).join('|');
    if (rosterKey !== this.lastPopoverRosterKey) {
      this.lastPopoverRosterKey = rosterKey;
      this.dom.popoverList.textContent = '';
      for (const p of this.state.players) {
        this.dom.popoverList.appendChild(this._buildPlayerRowElement(p));
      }
    }
    this._updatePlayerListState(this.dom.popoverList, active);
  }

  _renderRoster(active) {
    const waitingCount = this.state.players.filter((p) => p.position === 0).length;
    this.dom.basecampSummary.textContent = `Basecamp: ${waitingCount}`;

    const rosterKey = this.state.players.map((p) => `${p.id}:${p.colorIndex}:${p.badge}:${p.id === this.state.hostId ? 'H' : ''}`).join('|');

    // Rebuild DOM nodes only when membership changes so Free4Talk iframes never flicker/reload
    if (rosterKey !== this.lastRenderedRosterKey) {
      this.lastRenderedRosterKey = rosterKey;
      this.dom.playerList.textContent = '';

      for (const p of this.state.players) {
        this.dom.playerList.appendChild(this._buildPlayerRowElement(p));
      }
    }

    // Fast in-place update of active highlight & cell number (zero iframe reload!)
    this._updatePlayerListState(this.dom.playerList, active);
  }

  _addLog(text, tone = 'info', iconSvg = ICONS.diceIcon) {
    this.logs.unshift({ text, tone, iconSvg });
    if (this.logs.length > 10) this.logs.length = 10;
    this._renderLogs();
  }

  _renderLogs() {
    this.dom.logList.textContent = '';
    for (const entry of this.logs) {
      const li = document.createElement('li');
      li.className = 'log-item';
      li.dataset.tone = entry.tone;
      li.innerHTML = `<span class="log-icon" aria-hidden="true">${entry.iconSvg}</span><span></span>`;
      li.lastChild.textContent = entry.text;
      this.dom.logList.appendChild(li);
    }
  }

  _showToast(text, tone = 'info') {
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.dom.eventToast.textContent = text;
    this.dom.eventToast.dataset.tone = tone;
    this.dom.eventToast.classList.add('visible');
    this.toastTimer = setTimeout(() => {
      this.dom.eventToast.classList.remove('visible');
    }, 2400);
  }

  _openVictoryModal(winner) {
    if (!winner) return;
    this.dom.victoryWinner.textContent = '';
    if (this.env === 'free4talk') {
      this.dom.victoryWinner.appendChild(
        this.bridge.createClientIframe('name', winner.id, {
          fontSize: '18px',
          fontWeight: '700',
          color: '#34d399',
          textAlign: 'center',
        })
      );
    } else {
      this.dom.victoryWinner.textContent = this._playerDisplayName(winner);
    }

    this.dom.victoryStats.textContent = `${winner.rolls} rolls | ${winner.laddersClimbed} ladders climbed | ${winner.snakesBitten} serpent bites`;
    this.dom.btnPlayAgain.hidden = this.env === 'free4talk' && !this._isHost();
    this.dom.victoryModal.hidden = false;
  }

  _updateMiniView() {
    const active = getCurrentPlayer(this.state);
    if (this.state.phase === GAME_PHASE.FINISHED) {
      this.dom.miniStatus.textContent = 'Match finished - Summit reached';
    } else if (!active) {
      this.dom.miniStatus.textContent = 'Waiting for players';
    } else if (this.env === 'free4talk' && active.id === this.me.id) {
      this.dom.miniStatus.textContent = 'Your turn - Audio muted';
    } else {
      this.dom.miniStatus.textContent = `${this._playerDisplayName(active)} turn - Audio muted`;
    }
  }

  _updateSoundIcon() {
    const muted = this.sound.userMuted;
    this.dom.iconSound.innerHTML = muted ? ICONS.soundOff : ICONS.soundOn;
    this.dom.btnSound.setAttribute('aria-pressed', String(muted));
    this.dom.btnSound.setAttribute(
      'aria-label',
      muted ? 'Unmute sound effects' : 'Mute sound effects'
    );
  }

  _playerDisplayName(player) {
    if (!player) return 'Climber';
    if (player.label) return player.label;
    if (this.env === 'free4talk' && player.id === this.me.id) return 'You';
    return `Climber ${player.badge}`;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new SerpentAndCliffApp();
});
