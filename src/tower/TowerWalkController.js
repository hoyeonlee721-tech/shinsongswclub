import * as THREE from 'three';

const EYE_HEIGHT = 1.65;
const SKYBRIDGE_FLOORS = new Set([50, 100, 140]);

/**
 * First-person walking & floor-hopping controller for the 613m 151 Incheon Tower
 * and its lower cylindrical white shopping mall & sunken root plaza.
 */
export class TowerWalkController {
  constructor(sceneManager, tower, uiRefs, onFloorSync = null) {
    this.sceneManager = sceneManager;
    this.tower = tower;
    this.uiRefs = uiRefs;
    this.onFloorSync = onFloorSync;

    this.active = false;
    this.zone = 'west'; // 'west' | 'east' | 'mall'
    this.currentFloor = 1;
    this.yaw = 0;
    this.pitch = 0;
    this.keys = new Set();
    this.dragging = false;
    this.lastMouse = { x: 0, y: 0 };

    this._bindEvents();
  }

  _bindEvents() {
    const dom = this.sceneManager.renderer.domElement;

    dom.addEventListener('click', () => {
      if (this.active && document.pointerLockElement !== dom) {
        dom.requestPointerLock?.();
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.active) return;
      if (document.pointerLockElement === dom) {
        this.yaw -= e.movementX * 0.0022;
        this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * 0.0022, -1.35, 1.35);
      } else if (this.dragging) {
        const dx = e.clientX - this.lastMouse.x;
        const dy = e.clientY - this.lastMouse.y;
        this.lastMouse = { x: e.clientX, y: e.clientY };
        this.yaw -= dx * 0.004;
        this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.004, -1.35, 1.35);
      }
    });

    dom.addEventListener('mousedown', (e) => {
      if (!this.active || e.button !== 0) return;
      this.dragging = true;
      this.lastMouse = { x: e.clientX, y: e.clientY };
    });

    window.addEventListener('mouseup', () => {
      this.dragging = false;
    });

    window.addEventListener('keydown', (e) => {
      if (!this.active) return;
      this.keys.add(e.code);

      if (e.code === 'KeyE') {
        this.stepFloor(1);
      } else if (e.code === 'KeyQ') {
        this.stepFloor(-1);
      } else if (e.code === 'Escape' && document.pointerLockElement !== dom) {
        this.exit();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
  }

  enter(zone = 'west', floorNum = 1) {
    this.zone = zone;
    this.active = true;
    this.sceneManager.controls.enabled = false;
    this.sceneManager.transition = null;

    this.uiRefs.walkBanner?.classList.add('visible');
    this.uiRefs.crosshair?.classList.add('visible');
    this.uiRefs.walkBtn?.classList.add('active');
    if (this.uiRefs.walkBtn) {
      this.uiRefs.walkBtn.textContent = '⏹ 도보 모드 종료 (드론 시점 복귀)';
    }

    this.goToFloor(floorNum, { resetPosition: true });
  }

  exit() {
    if (!this.active) return;
    this.active = false;
    this.keys.clear();
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    this.sceneManager.controls.enabled = true;

    const camPos = this.sceneManager.camera.position;
    const dir = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ'));
    this.sceneManager.controls.target.copy(camPos).addScaledVector(dir, 30);
    this.sceneManager.controls.update();

    this.uiRefs.walkBanner?.classList.remove('visible');
    this.uiRefs.crosshair?.classList.remove('visible');
    this.uiRefs.walkBtn?.classList.remove('active');
    if (this.uiRefs.walkBtn) {
      this.uiRefs.walkBtn.textContent = '🚶 선택한 층 도보 진입 (1.65m)';
    }
  }

  setZone(zone) {
    this.zone = zone;
    if (this.active) {
      this.goToFloor(this.currentFloor, { resetPosition: true });
    }
  }

  stepFloor(delta) {
    let next = this.currentFloor + delta;
    if (next === 0) next = delta > 0 ? 1 : -1;
    next = THREE.MathUtils.clamp(next, -2, 151);
    if (next !== this.currentFloor) {
      this.goToFloor(next, { resetPosition: false });
    }
  }

  goToFloor(floorNum, { resetPosition = false } = {}) {
    if (floorNum === 0) floorNum = 1;
    const fl = this.tower.floorMap.get(floorNum);
    if (!fl) return;

    this.currentFloor = fl.floor;
    const eyeY = fl.y + (fl.floor <= -1 ? EYE_HEIGHT : 0.28 + EYE_HEIGHT);
    const cam = this.sceneManager.camera;

    if (resetPosition) {
      if (fl.floor === -2) {
        cam.position.set(0, eyeY, 96);
        this.yaw = 0;
        this.pitch = 0.08;
      } else if (fl.floor === -1) {
        cam.position.set(0, eyeY, 58);
        this.yaw = 0;
        this.pitch = 0;
      } else if (this.zone === 'mall' && fl.floor <= 6) {
        cam.position.set(0, eyeY, 60);
        this.yaw = 0;
        this.pitch = 0;
      } else {
        const cx = this.zone === 'east' ? fl.eastX : fl.westX;
        cam.position.set(cx, eyeY, fl.halfD * 0.68);
        this.yaw = 0;
        this.pitch = 0;
      }
    } else {
      cam.position.y = eyeY;
      this._clampHorizontal(fl);
    }

    this._updateBadge(fl);
    this.onFloorSync?.(fl);
  }

  _updateBadge(fl) {
    if (!this.uiRefs.locationBadge) return;
    const zoneLabel =
      fl.floor <= -1 ? '하부 뿌리 광장' : this.zone === 'mall' && fl.floor <= 6 ? '원기둥 쇼핑몰' : this.zone === 'east' ? '동측 타워' : '서측 타워';
    this.uiRefs.locationBadge.textContent = `${zoneLabel} · ${fl.label} (표고 ${fl.y.toFixed(1)}m · 1.65m 시점)`;
  }

  _clampHorizontal(fl) {
    const cam = this.sceneManager.camera;
    let x = cam.position.x;
    let z = cam.position.z;

    if (fl.floor === -2) {
      const r = Math.hypot(x, z);
      if (r > 122) {
        x *= 122 / r;
        z *= 122 / r;
      }
      cam.position.x = x;
      cam.position.z = z;
      return;
    }

    if (fl.floor === -1) {
      const r = Math.hypot(x, z);
      if (r > 72) {
        x *= 72 / r;
        z *= 72 / r;
      } else if (r < 37) {
        const s = 37 / Math.max(0.01, r);
        x *= s;
        z *= s;
      }
      cam.position.x = x;
      cam.position.z = z;
      return;
    }

    // Mall ring floors (1F..6F) when walking in mall zone or near central ring
    if (this.zone === 'mall' && fl.floor <= 6) {
      const r = Math.hypot(x, z);
      const onBridge = Math.abs(z) <= 3.6 && Math.abs(x) <= 86;
      if (!onBridge) {
        if (r > 86.5) {
          x *= 86.5 / r;
          z *= 86.5 / r;
        } else if (r < 27.2) {
          const s = 27.2 / Math.max(0.01, r);
          x *= s;
          z *= s;
        }
      }
      cam.position.x = x;
      cam.position.z = z;
      return;
    }

    // Skybridge floors allow walking cleanly across x between West & East towers
    if (SKYBRIDGE_FLOORS.has(fl.floor)) {
      const inBridgeBand = Math.abs(z) <= 6.2 && x >= fl.westX && x <= fl.eastX;
      if (inBridgeBand) {
        cam.position.x = THREE.MathUtils.clamp(x, fl.westX - fl.halfW + 1.4, fl.eastX + fl.halfW - 1.4);
        cam.position.z = THREE.MathUtils.clamp(z, -6.2, 6.2);
        return;
      }
    }

    // Standard tower floor slab (west or east, auto-switch if crossing skybridge)
    if (SKYBRIDGE_FLOORS.has(fl.floor)) {
      this.zone = x >= 0 ? 'east' : 'west';
    }
    const cx = this.zone === 'east' ? fl.eastX : fl.westX;
    const minX = cx - fl.halfW + 1.4;
    const maxX = cx + fl.halfW - 1.4;
    const maxZ = fl.halfD - 1.4;

    x = THREE.MathUtils.clamp(x, minX, maxX);
    z = THREE.MathUtils.clamp(z, -maxZ, maxZ);

    // Keep outside central elevator core box
    const coreHalfW = Math.max(3.75, fl.halfW * 0.22) + 0.55;
    const coreHalfD = Math.max(3.0, fl.halfD * 0.22) + 0.55;
    const dx = x - cx;
    if (Math.abs(dx) < coreHalfW && Math.abs(z) < coreHalfD) {
      const pushX = coreHalfW - Math.abs(dx);
      const pushZ = coreHalfD - Math.abs(z);
      if (pushX < pushZ) {
        x = cx + (dx >= 0 ? coreHalfW : -coreHalfW);
      } else {
        z = z >= 0 ? coreHalfD : -coreHalfD;
      }
    }

    cam.position.x = x;
    cam.position.z = z;
  }

  update(dt) {
    if (!this.active) return;

    const cam = this.sceneManager.camera;
    cam.rotation.order = 'YXZ';
    cam.rotation.y = this.yaw;
    cam.rotation.x = this.pitch;

    const speed = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 14 : 6) * dt;
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) cam.position.addScaledVector(forward, speed);
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) cam.position.addScaledVector(forward, -speed);
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) cam.position.addScaledVector(right, speed);
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) cam.position.addScaledVector(right, -speed);

    const fl = this.tower.floorMap.get(this.currentFloor);
    if (fl) {
      this._clampHorizontal(fl);
      cam.position.y = fl.y + (fl.floor <= -1 ? EYE_HEIGHT : 0.28 + EYE_HEIGHT);
    }
  }
}
