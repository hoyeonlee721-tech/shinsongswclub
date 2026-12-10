import { API_BASE_URL, WS_URL } from './config.js?v=2';

export class GridSocketClient {
  constructor(handlers = {}) {
    this.handlers = handlers;
    this.ws = null;
    this.reconnectAttempts = 0;
    this.reconnectTimer = null;
    this.pingTimer = null;
    this.destroyed = false;
    this.getIdToken = null;
  }

  setTokenProvider(fn) {
    this.getIdToken = fn;
  }

  async loadFallbackSnapshot() {
    try {
      const res = await fetch(`${API_BASE_URL}/api/snapshot`);
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.lines)) {
        this.handlers.onInit?.({
          lines: data.lines,
          onlineCount: data.onlineCount ?? 1,
          onlineUsers: data.onlineUsers ?? [],
          guestCount: data.guestCount ?? 0,
          serverNow: data.serverNow ?? Date.now(),
          config: { authConfigured: Boolean(data.authConfigured) },
        });
      }
    } catch {
      // Ignore fallback error if WS succeeds
    }
  }

  connect() {
    if (this.destroyed) return;
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN ||
        this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    this.handlers.onStatusChange?.('connecting');
    const ws = new WebSocket(WS_URL);
    this.ws = ws;

    ws.addEventListener('open', async () => {
      if (this.ws !== ws) return;
      this.reconnectAttempts = 0;
      this.handlers.onStatusChange?.('connected');
      this._startHeartbeat();

      if (this.getIdToken) {
        try {
          const token = await this.getIdToken(false);
          if (token) {
            this.authenticate(token);
          }
        } catch {
          // Ignore silent auth check failure
        }
      }
    });

    ws.addEventListener('message', (event) => {
      if (event.data === 'pong') return;
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      switch (msg.type) {
        case 'init':
          this.handlers.onInit?.(msg);
          break;
        case 'presence':
          this.handlers.onPresence?.(msg);
          break;
        case 'line_added':
          this.handlers.onLineAdded?.(msg.line);
          break;
        case 'auth_ok':
          this.handlers.onAuthOk?.(msg.user);
          break;
        case 'user_state':
          this.handlers.onUserState?.(msg.user);
          break;
        case 'logged_out':
          this.handlers.onLoggedOut?.();
          break;
        case 'auth_error':
          this.handlers.onError?.(msg);
          break;
        case 'draw_error':
          this.handlers.onDrawError?.(msg);
          break;
        default:
          break;
      }
    });

    ws.addEventListener('close', () => {
      if (this.ws !== ws) return;
      this._stopHeartbeat();
      this.handlers.onStatusChange?.('offline');
      this._scheduleReconnect();
    });

    ws.addEventListener('error', () => {
      // close handler handles backoff
    });
  }

  _startHeartbeat() {
    this._stopHeartbeat();
    this.pingTimer = window.setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send('ping');
      }
    }, 25000);
  }

  _stopHeartbeat() {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  _scheduleReconnect() {
    if (this.destroyed || this.reconnectTimer !== null) return;
    const delayMs = Math.min(12000, 1000 * 1.5 ** this.reconnectAttempts);
    this.reconnectAttempts += 1;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delayMs);
  }

  _sendJson(payload) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return false;
    }
    this.ws.send(JSON.stringify(payload));
    return true;
  }

  authenticate(idToken) {
    return this._sendJson({ type: 'auth', idToken });
  }

  syncUser(idToken = null) {
    return this._sendJson({ type: 'sync_user', idToken });
  }

  logout() {
    return this._sendJson({ type: 'logout' });
  }

  drawLine(idToken, x1, y1, x2, y2) {
    return this._sendJson({
      type: 'draw_line',
      idToken,
      x1,
      y1,
      x2,
      y2,
    });
  }

  destroy() {
    this.destroyed = true;
    this._stopHeartbeat();
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close(1000, 'Destroyed');
      this.ws = null;
    }
  }
}
