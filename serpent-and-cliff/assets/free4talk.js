/**
 * Free4Talk External App SDK Wrapper.
 * Strictly follows https://github.com/daoquangphuong/app-store Integration-Guide.md
 * and Before-You-Start.md privacy/security rules.
 */

export const ROLE = {
  OWNER: 'OWNER',
  GUEST: 'GUEST',
};

export const DISPLAY_MODE = {
  NORMAL: 'NORMAL',
  MINIMIZED: 'MINIMIZED',
};

const PROD_ORIGIN = 'https://www.free4talk.com';
const DEV_ORIGIN = 'http://localhost:6969';

function normalizeParticipantList(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (const item of raw) {
    if (typeof item === 'string' && item.length > 0 && !seen.has(item)) {
      seen.add(item);
      out.push({ id: item, role: ROLE.GUEST });
    } else if (item && typeof item === 'object' && typeof item.id === 'string' && item.id.length > 0 && !seen.has(item.id)) {
      seen.add(item.id);
      out.push({
        id: item.id,
        role: item.role === ROLE.OWNER ? ROLE.OWNER : ROLE.GUEST,
      });
    }
  }
  return out;
}

export function isEmbeddedInParent() {
  try {
    return Boolean(window.parent && window.parent !== window);
  } catch {
    return true;
  }
}

function resolveParentOrigin() {
  const href = window.location.href;
  const isLocalDev = href.startsWith('http://localhost:3456/') || href.startsWith('http://127.0.0.1:3456/');
  if (!isLocalDev) return PROD_ORIGIN;
  const ref = document.referrer || '';
  if (ref.startsWith(DEV_ORIGIN)) return DEV_ORIGIN;
  return PROD_ORIGIN;
}

export class Free4TalkBridge {
  constructor(handlers = {}) {
    this.handlers = handlers;
    this.parentOrigin = resolveParentOrigin();
    this.readySent = false;
    this.connected = false;
    this.myId = '';
    this._boundMessage = this._handleMessage.bind(this);
  }

  start() {
    if (!isEmbeddedInParent()) {
      return false;
    }
    window.addEventListener('message', this._boundMessage);
    if (!this.readySent) {
      this.readySent = true;
      window.parent.postMessage({ cmd: 'READY' }, this.parentOrigin);
    }
    return true;
  }

  destroy() {
    window.removeEventListener('message', this._boundMessage);
  }

  _handleMessage(event) {
    if (event.source !== window.parent) return;
    if (event.origin !== this.parentOrigin) return;

    const message = event.data;
    if (!message || typeof message !== 'object') return;

    const { cmd, from, data } = message;
    switch (cmd) {
      case 'ME':
        this.connected = true;
        if (data && typeof data === 'object' && typeof data.id === 'string' && data.id.length > 0) {
          this.myId = data.id;
          this.handlers.onMe?.({
            id: data.id,
            role: data.role === ROLE.OWNER ? ROLE.OWNER : ROLE.GUEST,
          });
        }
        break;
      case 'PARTICIPANT_LIST': {
        this.connected = true;
        const normalized = normalizeParticipantList(data);
        this.handlers.onParticipantList?.(normalized);
        break;
      }
      case 'DISPLAY_MODE':
        this.handlers.onDisplayMode?.(
          data === DISPLAY_MODE.MINIMIZED ? DISPLAY_MODE.MINIMIZED : DISPLAY_MODE.NORMAL
        );
        break;
      case 'READY':
        this.connected = true;
        this.handlers.onReady?.();
        break;
      case 'MESSAGE':
        if (typeof from === 'string') {
          this.handlers.onMessage?.(from, data);
        }
        break;
      default:
        break;
    }
  }

  sendTcp(toIds, data) {
    if (!isEmbeddedInParent()) return;
    const list = (Array.isArray(toIds) ? toIds : [toIds])
      .filter((id) => typeof id === 'string' && id.length > 0 && id !== this.myId);
    if (list.length === 0) return;

    window.parent.postMessage(
      {
        cmd: 'MESSAGE',
        protocol: 'TCP',
        to: list.join('|'),
        data,
      },
      this.parentOrigin
    );
  }

  /**
   * Build Free4Talk's official sandboxed profile iframe for participant names/avatars.
   */
  createClientIframe(type, id, styleOptions = {}) {
    const safeType = type === 'avatar' ? 'avatar' : 'name';
    const params = new URLSearchParams({ type: safeType, id: String(id || '') });
    for (const [k, v] of Object.entries(styleOptions)) {
      if (v !== undefined && v !== null && v !== '') {
        params.set(k, String(v));
      }
    }
    const iframe = document.createElement('iframe');
    iframe.src = `${this.parentOrigin}/external-app-client.html?${params.toString()}`;
    iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin');
    iframe.setAttribute('loading', 'lazy');
    iframe.setAttribute('referrerpolicy', 'no-referrer');
    iframe.setAttribute('title', safeType === 'avatar' ? 'Participant avatar' : 'Participant name');
    iframe.style.border = 'none';
    iframe.style.background = 'transparent';
    return iframe;
  }
}
