const DOT_STEPS = [1, 2, 5, 10, 25, 50, 100, 250, 500];
const MAJOR_STEPS = [5, 10, 25, 50, 100, 250, 500, 1000, 2500];

export class CanvasRenderer {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.callbacks = callbacks;

    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);

    // Camera centered at (0, 0), 1 grid unit = 28 CSS px
    this.camX = 0;
    this.camY = 0;
    this.scale = 28;
    this.minScale = 1.5;
    this.maxScale = 140;

    this.lines = [];
    this.lineIdSet = new Set();
    this.currentUid = null;
    this.highlightMine = false;
    this.isLoggedIn = false;
    this.availableInk = 0;

    this.hoverGrid = { x: 0, y: 0 };
    this.hasHover = false;
    this.startPoint = null;

    this.activePointers = new Map();
    this.dragMoved = false;
    this.pinchHappened = false;
    this.prevPinchDist = 0;
    this.prevPinchMid = null;
    this.flyAnim = null;
    this.dirty = true;
    this.rafId = null;

    this._resizeObserver = new ResizeObserver(() => this._resize());
    this._resizeObserver.observe(this.canvas);
    this._resize();
    this._bindEvents();
    this._startLoop();
  }

  _resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(1, rect.width || window.innerWidth);
    this.height = Math.max(1, rect.height || window.innerHeight);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.requestRender();
  }

  worldToScreen(wx, wy) {
    return {
      x: this.width * 0.5 + (wx - this.camX) * this.scale,
      y: this.height * 0.5 - (wy - this.camY) * this.scale,
    };
  }

  screenToWorld(sx, sy) {
    return {
      x: this.camX + (sx - this.width * 0.5) / this.scale,
      y: this.camY - (sy - this.height * 0.5) / this.scale,
    };
  }

  requestRender() {
    this.dirty = true;
  }

  setLines(lines) {
    this.lines = Array.isArray(lines) ? lines : [];
    this.lineIdSet = new Set(this.lines.map((l) => l.id));
    this.requestRender();
  }

  addLine(line) {
    if (!line || this.lineIdSet.has(line.id)) return false;
    this.lineIdSet.add(line.id);
    this.lines.push(line);
    this.requestRender();
    return true;
  }

  setAuthState({ isLoggedIn, uid, availableInk }) {
    this.isLoggedIn = Boolean(isLoggedIn);
    this.currentUid = uid || null;
    this.availableInk = Number.isFinite(availableInk) ? availableInk : 0;
    if (!this.isLoggedIn) {
      this.startPoint = null;
    }
    this.requestRender();
  }

  setAvailableInk(ink) {
    this.availableInk = Number.isFinite(ink) ? ink : 0;
    if (this.startPoint) {
      this.requestRender();
    }
  }

  setHighlightMine(enabled) {
    this.highlightMine = Boolean(enabled);
    this.requestRender();
  }

  cancelSelection() {
    if (this.startPoint) {
      this.startPoint = null;
      this.requestRender();
    }
  }

  flyToOrigin() {
    this.flyAnim = {
      startTime: performance.now(),
      duration: 420,
      fromX: this.camX,
      fromY: this.camY,
      fromScale: this.scale,
      toX: 0,
      toY: 0,
      toScale: 28,
    };
    this.requestRender();
  }

  _updateHoverFromScreen(sx, sy) {
    const w = this.screenToWorld(sx, sy);
    const gx = Math.round(w.x);
    const gy = Math.round(w.y);
    const changed = !this.hasHover || this.hoverGrid.x !== gx || this.hoverGrid.y !== gy;
    this.hoverGrid = { x: gx, y: gy };
    this.hasHover = true;
    if (changed || this.startPoint) {
      this.callbacks.onHoverCoord?.(gx, gy, this.scale);
      this.requestRender();
    }
  }

  _zoomAt(sx, sy, zoomFactor) {
    const before = this.screenToWorld(sx, sy);
    const nextScale = Math.min(
      this.maxScale,
      Math.max(this.minScale, this.scale * zoomFactor),
    );
    if (Math.abs(nextScale - this.scale) < 1e-6) return;
    this.scale = nextScale;
    const after = this.screenToWorld(sx, sy);
    this.camX += before.x - after.x;
    this.camY += before.y - after.y;
    this.callbacks.onHoverCoord?.(this.hoverGrid.x, this.hoverGrid.y, this.scale);
    this.requestRender();
  }

  _handleTapAt(sx, sy) {
    this._updateHoverFromScreen(sx, sy);
    const { x, y } = this.hoverGrid;

    if (!this.isLoggedIn) {
      this.callbacks.onRequireLogin?.();
      return;
    }

    if (!this.startPoint) {
      this.startPoint = { x, y };
      this.requestRender();
      return;
    }

    if (this.startPoint.x === x && this.startPoint.y === y) {
      this.callbacks.onNotify?.(
        '시작점과 끝점이 같습니다. 다른 격자점을 클릭하거나 ESC/우클릭으로 취소하세요.',
        'warn',
      );
      return;
    }

    const dist = Math.hypot(x - this.startPoint.x, y - this.startPoint.y);
    if (dist > this.availableInk + 1e-6) {
      this.callbacks.onNotify?.(
        `남은 거리가 부족합니다. (필요 ${dist.toFixed(2)}m / 보유 ${this.availableInk.toFixed(1)}m)`,
        'error',
      );
      return;
    }

    const p1 = this.startPoint;
    this.startPoint = null;
    this.requestRender();
    this.callbacks.onCommitLine?.(p1.x, p1.y, x, y);
  }

  _bindEvents() {
    this.canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (this.startPoint) {
        this.cancelSelection();
        this.callbacks.onNotify?.('선 시작점 선택이 취소되었습니다.', 'info');
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.startPoint) {
        this.cancelSelection();
        this.callbacks.onNotify?.('선 시작점 선택이 취소되었습니다.', 'info');
      }
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      this.flyAnim = null;
      if (e.button === 2) return;
      this.canvas.setPointerCapture(e.pointerId);
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      this.activePointers.set(e.pointerId, {
        x,
        y,
        startX: x,
        startY: y,
        lastX: x,
        lastY: y,
      });

      if (this.activePointers.size === 1) {
        this.dragMoved = false;
        this.pinchHappened = false;
      } else if (this.activePointers.size === 2) {
        this.pinchHappened = true;
        const pts = [...this.activePointers.values()];
        this.prevPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        this.prevPinchMid = {
          x: (pts[0].x + pts[1].x) * 0.5,
          y: (pts[0].y + pts[1].y) * 0.5,
        };
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      if (this.activePointers.size === 2 && this.activePointers.has(e.pointerId)) {
        const pt = this.activePointers.get(e.pointerId);
        pt.x = x;
        pt.y = y;
        const pts = [...this.activePointers.values()];
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const mid = {
          x: (pts[0].x + pts[1].x) * 0.5,
          y: (pts[0].y + pts[1].y) * 0.5,
        };
        if (this.prevPinchMid) {
          this.camX -= (mid.x - this.prevPinchMid.x) / this.scale;
          this.camY += (mid.y - this.prevPinchMid.y) / this.scale;
        }
        if (this.prevPinchDist > 10 && dist > 10) {
          this._zoomAt(mid.x, mid.y, dist / this.prevPinchDist);
        }
        this.prevPinchDist = dist;
        this.prevPinchMid = mid;
        this.requestRender();
        return;
      }

      if (this.activePointers.size === 1 && this.activePointers.has(e.pointerId)) {
        const pt = this.activePointers.get(e.pointerId);
        const dx = x - pt.lastX;
        const dy = y - pt.lastY;
        if (Math.hypot(x - pt.startX, y - pt.startY) > 5) {
          this.dragMoved = true;
        }
        if (this.dragMoved) {
          this.camX -= dx / this.scale;
          this.camY += dy / this.scale;
          this.requestRender();
        }
        pt.x = x;
        pt.y = y;
        pt.lastX = x;
        pt.lastY = y;
      }

      this._updateHoverFromScreen(x, y);
    });

    const handlePointerEnd = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      const wasTracked = this.activePointers.has(e.pointerId);
      this.activePointers.delete(e.pointerId);

      if (this.activePointers.size < 2) {
        this.prevPinchDist = 0;
        this.prevPinchMid = null;
      }

      if (
        wasTracked &&
        e.type === 'pointerup' &&
        e.button === 0 &&
        !this.dragMoved &&
        !this.pinchHappened &&
        this.activePointers.size === 0
      ) {
        this._handleTapAt(x, y);
      }
    };

    this.canvas.addEventListener('pointerup', handlePointerEnd);
    this.canvas.addEventListener('pointercancel', handlePointerEnd);

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.flyAnim = null;
        const rect = this.canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        const factor = Math.exp(-e.deltaY * 0.0014);
        this._zoomAt(sx, sy, factor);
      },
      { passive: false },
    );
  }

  _startLoop() {
    const tick = (now) => {
      if (this.flyAnim) {
        const t = Math.min(1, (now - this.flyAnim.startTime) / this.flyAnim.duration);
        const ease = 1 - (1 - t) ** 3;
        this.camX = this.flyAnim.fromX + (this.flyAnim.toX - this.flyAnim.fromX) * ease;
        this.camY = this.flyAnim.fromY + (this.flyAnim.toY - this.flyAnim.fromY) * ease;
        this.scale =
          this.flyAnim.fromScale +
          (this.flyAnim.toScale - this.flyAnim.fromScale) * ease;
        this.dirty = true;
        if (t >= 1) {
          this.flyAnim = null;
          this.callbacks.onHoverCoord?.(this.hoverGrid.x, this.hoverGrid.y, this.scale);
        }
      }

      if (this.dirty) {
        this.dirty = false;
        this._render();
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  _pickStep(candidates, minPixelSpacing) {
    for (let i = 0; i < candidates.length; i++) {
      if (candidates[i] * this.scale >= minPixelSpacing) {
        return candidates[i];
      }
    }
    return candidates[candidates.length - 1];
  }

  _render() {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Warm drafting paper background
    ctx.fillStyle = '#faf8f3';
    ctx.fillRect(0, 0, w, h);

    const halfWWorld = (w * 0.5) / this.scale;
    const halfHWorld = (h * 0.5) / this.scale;
    const minX = this.camX - halfWWorld;
    const maxX = this.camX + halfWWorld;
    const minY = this.camY - halfHWorld;
    const maxY = this.camY + halfHWorld;

    // 1. Major grid lines (viewport culled)
    const majorStep = this._pickStep(MAJOR_STEPS, 85);
    const startMajorX = Math.floor(minX / majorStep) * majorStep;
    const startMajorY = Math.floor(minY / majorStep) * majorStep;

    ctx.strokeStyle = 'rgba(15, 23, 42, 0.065)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let gx = startMajorX; gx <= maxX; gx += majorStep) {
      const sx = w * 0.5 + (gx - this.camX) * this.scale;
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, h);
    }
    for (let gy = startMajorY; gy <= maxY; gy += majorStep) {
      const sy = h * 0.5 - (gy - this.camY) * this.scale;
      ctx.moveTo(0, sy);
      ctx.lineTo(w, sy);
    }
    ctx.stroke();

    // 2. Grid dots with automatic zoom-out culling/spacing
    const dotStep = this._pickStep(DOT_STEPS, 22);
    const estCols = Math.ceil((maxX - minX) / dotStep);
    const estRows = Math.ceil((maxY - minY) / dotStep);
    if (this.scale >= 3.2 && estCols * estRows <= 3800) {
      const startDotX = Math.floor(minX / dotStep) * dotStep;
      const startDotY = Math.floor(minY / dotStep) * dotStep;
      const dotRadius = Math.min(2.1, Math.max(1.0, this.scale * 0.055));

      ctx.fillStyle =
        dotStep === 1 ? 'rgba(51, 65, 85, 0.24)' : 'rgba(51, 65, 85, 0.18)';
      ctx.beginPath();
      for (let gx = startDotX; gx <= maxX; gx += dotStep) {
        const sx = w * 0.5 + (gx - this.camX) * this.scale;
        for (let gy = startDotY; gy <= maxY; gy += dotStep) {
          const sy = h * 0.5 - (gy - this.camY) * this.scale;
          ctx.moveTo(sx + dotRadius, sy);
          ctx.arc(sx, sy, dotRadius, 0, Math.PI * 2);
        }
      }
      ctx.fill();
    }

    // 3. Axes (x = 0, y = 0) & Origin marker
    const originScreen = this.worldToScreen(0, 0);
    ctx.strokeStyle = 'rgba(37, 99, 235, 0.22)';
    ctx.lineWidth = 1.4;
    if (minX <= 0 && maxX >= 0) {
      ctx.beginPath();
      ctx.moveTo(originScreen.x, 0);
      ctx.lineTo(originScreen.x, h);
      ctx.stroke();
    }
    if (minY <= 0 && maxY >= 0) {
      ctx.beginPath();
      ctx.moveTo(0, originScreen.y);
      ctx.lineTo(w, originScreen.y);
      ctx.stroke();
    }
    if (
      originScreen.x >= -40 &&
      originScreen.x <= w + 40 &&
      originScreen.y >= -40 &&
      originScreen.y <= h + 40
    ) {
      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.arc(originScreen.x, originScreen.y, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '700 11px "Pretendard Variable", sans-serif';
      ctx.fillStyle = 'rgba(37, 99, 235, 0.8)';
      ctx.fillText('(0, 0)', originScreen.x + 8, originScreen.y - 8);
    }

    // 4. Drawn lines (Viewport Culled + Highlight Mine mode)
    const cullPad = 16 / this.scale;
    const baseLineWidth = Math.max(1.6, Math.min(4.2, this.scale * 0.14));
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const drawSingleLine = (line, widthPx) => {
      const p1 = this.worldToScreen(line.x1, line.y1);
      const p2 = this.worldToScreen(line.x2, line.y2);
      ctx.strokeStyle = line.color || '#2563eb';
      ctx.lineWidth = widthPx;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      if (this.scale >= 14) {
        const endR = Math.max(1.8, widthPx * 0.72);
        ctx.fillStyle = line.color || '#2563eb';
        ctx.beginPath();
        ctx.arc(p1.x, p1.y, endR, 0, Math.PI * 2);
        ctx.arc(p2.x, p2.y, endR, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    if (this.highlightMine && this.currentUid) {
      // Pass 1: Other contributors faded to 15%
      ctx.globalAlpha = 0.15;
      for (let i = 0; i < this.lines.length; i++) {
        const line = this.lines[i];
        if (line.uid === this.currentUid) continue;
        if (
          Math.max(line.x1, line.x2) < minX - cullPad ||
          Math.min(line.x1, line.x2) > maxX + cullPad ||
          Math.max(line.y1, line.y2) < minY - cullPad ||
          Math.min(line.y1, line.y2) > maxY + cullPad
        ) {
          continue;
        }
        drawSingleLine(line, baseLineWidth);
      }

      // Pass 2: Own lines crisp & bold
      ctx.globalAlpha = 1.0;
      for (let i = 0; i < this.lines.length; i++) {
        const line = this.lines[i];
        if (line.uid !== this.currentUid) continue;
        if (
          Math.max(line.x1, line.x2) < minX - cullPad ||
          Math.min(line.x1, line.x2) > maxX + cullPad ||
          Math.max(line.y1, line.y2) < minY - cullPad ||
          Math.min(line.y1, line.y2) > maxY + cullPad
        ) {
          continue;
        }
        drawSingleLine(line, baseLineWidth * 1.28);
      }
    } else {
      ctx.globalAlpha = 1.0;
      for (let i = 0; i < this.lines.length; i++) {
        const line = this.lines[i];
        if (
          Math.max(line.x1, line.x2) < minX - cullPad ||
          Math.min(line.x1, line.x2) > maxX + cullPad ||
          Math.max(line.y1, line.y2) < minY - cullPad ||
          Math.min(line.y1, line.y2) > maxY + cullPad
        ) {
          continue;
        }
        drawSingleLine(line, baseLineWidth);
      }
    }
    ctx.globalAlpha = 1.0;

    // 5. Snap highlight at hovered integer coordinate
    if (this.hasHover) {
      const hs = this.worldToScreen(this.hoverGrid.x, this.hoverGrid.y);
      ctx.strokeStyle = this.startPoint ? '#0f172a' : '#2563eb';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(hs.x, hs.y, 6.5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(hs.x, hs.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. Selected start point + dashed preview + cost tooltip
    if (this.startPoint) {
      const p1 = this.worldToScreen(this.startPoint.x, this.startPoint.y);

      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.arc(p1.x, p1.y, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();

      if (this.hasHover) {
        const p2 = this.worldToScreen(this.hoverGrid.x, this.hoverGrid.y);
        const dist = Math.hypot(
          this.hoverGrid.x - this.startPoint.x,
          this.hoverGrid.y - this.startPoint.y,
        );
        const affordable = dist > 0 && dist <= this.availableInk + 1e-6;
        const previewColor =
          dist === 0 ? '#64748b' : affordable ? '#16a34a' : '#dc2626';

        ctx.save();
        ctx.strokeStyle = previewColor;
        ctx.lineWidth = 2.6;
        ctx.setLineDash([7, 6]);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
        ctx.restore();

        const label =
          dist === 0
            ? '끝점 선택'
            : `${dist.toFixed(2)}m${affordable ? '' : ' (부족)'}`;
        ctx.font = '800 12px "Pretendard Variable", sans-serif';
        const metrics = ctx.measureText(label);
        const padX = 9;
        const boxW = metrics.width + padX * 2;
        const boxH = 24;
        const tx = Math.min(w - boxW - 10, Math.max(10, p2.x + 14));
        const ty = Math.max(14 + boxH, p2.y - 14);

        ctx.fillStyle = previewColor;
        ctx.beginPath();
        ctx.roundRect(tx, ty - boxH, boxW, boxH, 8);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.fillText(label, tx + padX, ty - 7);
      }
    }

    ctx.restore();
  }

  destroy() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this._resizeObserver.disconnect();
  }
}
