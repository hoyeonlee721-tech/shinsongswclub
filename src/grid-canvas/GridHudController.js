import {
  CHARGE_AMOUNT_METERS,
  CHARGE_INTERVAL_SEC,
  MAX_INK_METERS,
  isFirebaseConfigured,
} from './config.js?v=2';

export class GridHudController {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.serverClockOffsetMs = 0;
    this.userState = null;
    this.syncRequestedForTick = -1;

    this.els = {
      inkValue: document.getElementById('ink-value'),
      inkBarFill: document.getElementById('ink-bar-fill'),
      rechargeTimer: document.getElementById('recharge-timer'),
      wsStatusDot: document.getElementById('ws-status-dot'),
      onlineCount: document.getElementById('online-count'),
      userBadge: document.getElementById('user-badge'),
      authBtn: document.getElementById('auth-btn'),
      coordReadout: document.getElementById('coord-readout'),
      zoomReadout: document.getElementById('zoom-readout'),
      originBtn: document.getElementById('origin-btn'),
      myStats: document.getElementById('my-stats'),
      highlightToggle: document.getElementById('highlight-mine-toggle'),
      loginModal: document.getElementById('login-modal'),
      modalCloseBtn: document.getElementById('modal-close-btn'),
      modalCancelBtn: document.getElementById('modal-cancel-btn'),
      modalLoginBtn: document.getElementById('modal-google-login-btn'),
      firebasePendingNote: document.getElementById('firebase-pending-note'),
      toastContainer: document.getElementById('toast-container'),
    };

    this._bindEvents();
    this._startCountdownLoop();
    this._updateFirebaseNotice();
  }

  _updateFirebaseNotice() {
    if (!this.els.firebasePendingNote) return;
    this.els.firebasePendingNote.classList.toggle('hidden', isFirebaseConfigured());
  }

  _bindEvents() {
    this.els.authBtn?.addEventListener('click', () => {
      if (this.userState) {
        this.callbacks.onSignOut?.();
      } else {
        this.openLoginModal();
      }
    });

    this.els.originBtn?.addEventListener('click', () => {
      this.callbacks.onFlyOrigin?.();
    });

    this.els.highlightToggle?.addEventListener('change', () => {
      this.callbacks.onToggleHighlightMine?.(this.els.highlightToggle.checked);
    });

    this.els.modalCloseBtn?.addEventListener('click', () => this.closeLoginModal());
    this.els.modalCancelBtn?.addEventListener('click', () => this.closeLoginModal());
    this.els.loginModal?.addEventListener('click', (e) => {
      if (e.target === this.els.loginModal) this.closeLoginModal();
    });

    this.els.modalLoginBtn?.addEventListener('click', () => {
      this.callbacks.onSignIn?.();
    });
  }

  _startCountdownLoop() {
    window.setInterval(() => {
      this._renderInkAndCountdown();
    }, 500);
  }

  getEstimatedServerNow() {
    return Date.now() + this.serverClockOffsetMs;
  }

  getProjectedInk() {
    if (!this.userState) return 0;
    const { inkMeters, lastChargedAt } = this.userState;
    if (inkMeters >= MAX_INK_METERS - 1e-6) {
      return MAX_INK_METERS;
    }
    const intervalMs = CHARGE_INTERVAL_SEC * 1000;
    const now = this.getEstimatedServerNow();
    const elapsed = Math.max(0, now - lastChargedAt);
    const ticks = Math.floor(elapsed / intervalMs);

    if (ticks > 0 && ticks !== this.syncRequestedForTick) {
      this.syncRequestedForTick = ticks;
      this.callbacks.onRequestSync?.();
    }

    return Math.min(
      MAX_INK_METERS,
      inkMeters + ticks * CHARGE_AMOUNT_METERS,
    );
  }

  _renderInkAndCountdown() {
    if (!this.userState) {
      if (this.els.inkValue) this.els.inkValue.textContent = '로그인 필요';
      if (this.els.inkBarFill) this.els.inkBarFill.style.width = '0%';
      if (this.els.rechargeTimer) {
        this.els.rechargeTimer.textContent =
          'Google 로그인 시 200m 지급 · 10분마다 +10m (최대 1,000m)';
      }
      return;
    }

    const ink = this.getProjectedInk();
    const pct = Math.max(0, Math.min(100, (ink / MAX_INK_METERS) * 100));

    if (this.els.inkValue) {
      this.els.inkValue.textContent = `${ink.toFixed(1)}m / 1,000m`;
    }
    if (this.els.inkBarFill) {
      this.els.inkBarFill.style.width = `${pct.toFixed(2)}%`;
    }
    this.callbacks.onInkUpdated?.(ink);

    if (this.els.rechargeTimer) {
      if (ink >= MAX_INK_METERS - 1e-6) {
        this.els.rechargeTimer.textContent = '다음 +10m 충전까지 MAX';
      } else {
        const intervalMs = CHARGE_INTERVAL_SEC * 1000;
        const now = this.getEstimatedServerNow();
        const elapsed = Math.max(0, now - this.userState.lastChargedAt);
        const remMs = intervalMs - (elapsed % intervalMs);
        const remSec = Math.ceil(remMs / 1000);
        const mins = String(Math.floor(remSec / 60)).padStart(2, '0');
        const secs = String(remSec % 60).padStart(2, '0');
        this.els.rechargeTimer.textContent = `다음 +10m 충전까지 ${mins}:${secs}`;
      }
    }
  }

  setServerClock(serverNow) {
    if (typeof serverNow === 'number' && Number.isFinite(serverNow)) {
      this.serverClockOffsetMs = serverNow - Date.now();
    }
  }

  setConnectionStatus(status) {
    if (!this.els.wsStatusDot) return;
    this.els.wsStatusDot.className = `ws-dot ${status}`;
  }

  setOnlineCount(count) {
    if (this.els.onlineCount) {
      this.els.onlineCount.textContent = `접속자 ${Math.max(1, count || 1)}명`;
    }
  }

  setHoverCoord(x, y, scale) {
    if (this.els.coordReadout) {
      this.els.coordReadout.textContent = `(${x}, ${y})`;
    }
    if (this.els.zoomReadout && Number.isFinite(scale)) {
      this.els.zoomReadout.textContent = `${Math.round(scale)}px/m`;
    }
  }

  setUserState(user) {
    this.userState = user || null;
    this.syncRequestedForTick = -1;

    if (user?.serverNow) {
      this.setServerClock(user.serverNow);
    }

    if (this.userState) {
      this.els.userBadge?.classList.remove('hidden');
      if (this.els.userBadge) {
        this.els.userBadge.textContent = this.userState.displayName || '참여자';
      }
      if (this.els.authBtn) {
        this.els.authBtn.textContent = '로그아웃';
        this.els.authBtn.classList.add('signed-in');
      }
      if (this.els.myStats) {
        this.els.myStats.textContent = `내가 그린 선 ${this.userState.totalLines}개 / ${Number(this.userState.totalLength || 0).toFixed(1)}m`;
      }
      this.closeLoginModal();
    } else {
      this.els.userBadge?.classList.add('hidden');
      if (this.els.authBtn) {
        this.els.authBtn.textContent = 'Google 로그인';
        this.els.authBtn.classList.remove('signed-in');
      }
      if (this.els.myStats) {
        this.els.myStats.textContent = '내가 그린 선 0개 / 0.0m';
      }
    }

    this._renderInkAndCountdown();
  }

  openLoginModal() {
    this._updateFirebaseNotice();
    this.els.loginModal?.classList.remove('hidden');
  }

  closeLoginModal() {
    this.els.loginModal?.classList.add('hidden');
  }

  showToast(message, level = 'info') {
    if (!this.els.toastContainer || !message) return;
    const toast = document.createElement('div');
    toast.className = `toast ${level}`;
    toast.textContent = message;
    this.els.toastContainer.appendChild(toast);
    window.setTimeout(() => {
      toast.remove();
    }, 3200);
  }
}
