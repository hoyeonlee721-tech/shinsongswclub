import * as THREE from 'three';

const EYE_HEIGHT = 1.65;
const SKYBRIDGE_FLOORS = new Set([50, 100, 140]);

/**
 * First-person walking & floor-hopping controller for the 613m 151 Incheon Tower,
 * lower cylindrical shopping mall, underground parking (B3-B6), exits, and elevators.
 */
export class TowerWalkController {
  constructor(sceneManager, tower, uiRefs, onFloorSync = null) {
    this.sceneManager = sceneManager;
    this.tower = tower;
    this.uiRefs = uiRefs;
    this.onFloorSync = onFloorSync;
    this.elevatorController = null;

    this.active = false;
    this.zone = 'west'; // 'west' | 'east' | 'mall' | 'parking'
    this.currentFloor = 1;
    this.yaw = 0;
    this.pitch = 0;
    this.keys = new Set();
    this.dragging = false;
    this.lastMouse = { x: 0, y: 0 };
    this.activeInteract = null;

    this._bindEvents();
  }

  setElevatorController(elevCtrl) {
    this.elevatorController = elevCtrl;
  }

  _bindEvents() {
    const dom = this.sceneManager.renderer.domElement;

    dom.addEventListener('click', () => {
      if (this.active && !this.elevatorController?.isRiding() && document.pointerLockElement !== dom) {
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

    this.uiRefs.interactBtn?.addEventListener('click', () => {
      this._triggerInteract();
    });

    window.addEventListener('keydown', (e) => {
      if (!this.active) return;
      this.keys.add(e.code);

      if (e.code === 'KeyE') {
        if (this.elevatorController?.isRiding()) return;
        if (this.activeInteract) {
          this._triggerInteract();
        } else {
          this.stepFloor(1);
        }
      } else if (e.code === 'KeyQ') {
        if (this.elevatorController?.isRiding()) return;
        this.stepFloor(-1);
      } else if (e.code === 'PageUp') {
        if (!this.elevatorController?.isRiding()) this.stepFloor(1);
      } else if (e.code === 'PageDown') {
        if (!this.elevatorController?.isRiding()) this.stepFloor(-1);
      } else if (e.code === 'Escape' && document.pointerLockElement !== dom) {
        if (this.elevatorController?.isRiding()) {
          this.elevatorController.disembark();
        } else {
          this.exit();
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
  }

  _triggerInteract() {
    if (!this.activeInteract || !this.active) return;
    if (this.activeInteract.type === 'elevator' && this.elevatorController) {
      this._hideInteractPrompt();
      this.elevatorController.board(this.activeInteract.bank, this.currentFloor);
      return;
    }
    if (this.activeInteract.type === 'exit') {
      const p = this.activeInteract.portal;
      const destFl = this.tower.floorMap.get(p.destFloor);
      if (destFl) {
        this.currentFloor = destFl.floor;
        this.zone = destFl.floor <= -3 ? 'parking' : destFl.floor <= 6 ? 'mall' : 'west';
        const eyeY = destFl.y + (destFl.floor <= -1 ? EYE_HEIGHT : 0.28 + EYE_HEIGHT);
        this.sceneManager.camera.position.set(p.destX, eyeY, p.destZ);
        this._updateBadge(destFl);
        this.onFloorSync?.(destFl);
      }
    }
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
    if (this.elevatorController?.isRiding()) {
      this.elevatorController.disembark();
    }
    this.active = false;
    this.keys.clear();
    this._hideInteractPrompt();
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
    if (this.active && !this.elevatorController?.isRiding()) {
      this.goToFloor(this.currentFloor, { resetPosition: true });
    }
  }

  stepFloor(delta) {
    let next = this.currentFloor + delta;
    if (next === 0) next = delta > 0 ? 1 : -1;
    next = THREE.MathUtils.clamp(next, -6, 151);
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
      if (fl.floor <= -3) {
        cam.position.set(-40, eyeY, 24);
        this.yaw = 0;
        this.pitch = 0;
      } else if (fl.floor === -2) {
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

  syncExternalFloor(fl, bank = null) {
    if (!fl) return;
    this.currentFloor = fl.floor;
    if (bank === 'west' || bank === 'east') {
      this.zone = bank;
    } else if (fl.floor <= -3) {
      this.zone = 'parking';
    } else if (fl.floor <= 6 && bank === 'mall') {
      this.zone = 'mall';
    }
    this._updateBadge(fl);
    this.onFloorSync?.(fl);
  }

  _updateBadge(fl) {
    if (!this.uiRefs.locationBadge) return;
    const zoneLabel =
      fl.floor <= -3
        ? '지하주차장'
        : fl.floor <= -1
          ? '하부 뿌리 광장'
          : this.zone === 'mall' && fl.floor <= 6
            ? '원기둥 쇼핑몰'
            : this.zone === 'east'
              ? '동측 타워'
              : '서측 타워';
    this.uiRefs.locationBadge.textContent = `${zoneLabel} · ${fl.label} (표고 ${fl.y.toFixed(1)}m · 1.65m 시점)`;
  }

  _clampHorizontal(fl) {
    const cam = this.sceneManager.camera;
    let x = cam.position.x;
    let z = cam.position.z;

    if (fl.floor <= -3) {
      x = THREE.MathUtils.clamp(x, -116, 116);
      z = THREE.MathUtils.clamp(z, -116, 116);
      for (const cx of [fl.westX, fl.eastX]) {
        const coreHalfW = 5.4;
        const coreHalfD = 4.2;
        const dx = x - cx;
        if (Math.abs(dx) < coreHalfW && Math.abs(z) < coreHalfD) {
          if (coreHalfW - Math.abs(dx) < coreHalfD - Math.abs(z)) {
            x = cx + (dx >= 0 ? coreHalfW : -coreHalfW);
          } else {
            z = z >= 0 ? coreHalfD : -coreHalfD;
          }
        }
      }
      cam.position.x = x;
      cam.position.z = z;
      return;
    }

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

    if ((this.zone === 'mall' || this.zone === 'parking') && fl.floor <= 6) {
      const r = Math.hypot(x, z);
      if (fl.floor === 1 && r <= 160 && r >= 120 && Math.abs(x) < 15 && Math.abs(z) > 120) {
        // Walk along ground/entrance promenade out to exits
        cam.position.x = THREE.MathUtils.clamp(x, -155, 155);
        cam.position.z = THREE.MathUtils.clamp(z, -155, 155);
        return;
      }
      const onBridge = Math.abs(z) <= 3.6 && Math.abs(x) <= 86;
      if (!onBridge) {
        if (r > 148 && fl.floor === 1) {
          x *= 148 / r;
          z *= 148 / r;
        } else if (fl.floor > 1 && r > 86.5) {
          x *= 86.5 / r;
          z *= 86.5 / r;
        } else if (r < 27.2 && fl.floor > 1) {
          const s = 27.2 / Math.max(0.01, r);
          x *= s;
          z *= s;
        }
      }
      cam.position.x = x;
      cam.position.z = z;
      return;
    }

    if (SKYBRIDGE_FLOORS.has(fl.floor)) {
      const inBridgeBand = Math.abs(z) <= 6.2 && x >= fl.westX && x <= fl.eastX;
      if (inBridgeBand) {
        cam.position.x = THREE.MathUtils.clamp(x, fl.westX - fl.halfW + 1.4, fl.eastX + fl.halfW - 1.4);
        cam.position.z = THREE.MathUtils.clamp(z, -6.2, 6.2);
        return;
      }
    }

    if (SKYBRIDGE_FLOORS.has(fl.floor)) {
      this.zone = x >= 0 ? 'east' : 'west';
    }
    const cx = this.zone === 'east' ? fl.eastX : fl.westX;
    const minX = cx - fl.halfW + 1.4;
    const maxX = cx + fl.halfW - 1.4;
    const maxZ = fl.halfD - 1.4;

    x = THREE.MathUtils.clamp(x, minX, maxX);
    z = THREE.MathUtils.clamp(z, -maxZ, maxZ);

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

  _hideInteractPrompt() {
    this.activeInteract = null;
    this.uiRefs.interactPrompt?.classList.remove('visible');
  }

  _updateInteractPrompt() {
    if (!this.active || this.elevatorController?.isRiding()) {
      this._hideInteractPrompt();
      return;
    }

    const cam = this.sceneManager.camera.position;
    let found = null;

    if (this.elevatorController) {
      const banks = ['west', 'east'];
      if (this.currentFloor <= 6) banks.push('mall');

      let bestDist = 7.2;
      for (const b of banks) {
        const a = this.elevatorController.getBankAnchor(b, this.currentFloor);
        const d = Math.hypot(cam.x - a.x, cam.z - a.z);
        if (d < bestDist) {
          bestDist = d;
          const bName = b === 'west' ? '서측 타워' : b === 'east' ? '동측 타워' : '쇼핑몰 셔틀';
          found = {
            type: 'elevator',
            bank: b,
            label: `[E] ${bName} 엘리베이터 탑승`,
          };
        }
      }
    }

    if (!found && this.tower.parkingSystem?.exitPortals) {
      let bestDist = 8.0;
      for (const p of this.tower.parkingSystem.exitPortals) {
        if (Math.abs(p.y - (cam.y - EYE_HEIGHT)) > 3.5) continue;
        const d = Math.hypot(cam.x - p.x, cam.z - p.z);
        if (d < bestDist) {
          bestDist = d;
          found = {
            type: 'exit',
            portal: p,
            label: `[E] ${p.label}`,
          };
        }
      }
    }

    if (found) {
      this.activeInteract = found;
      if (this.uiRefs.interactText) this.uiRefs.interactText.textContent = found.label;
      this.uiRefs.interactPrompt?.classList.add('visible');
    } else {
      this._hideInteractPrompt();
    }
  }

  update(dt) {
    if (!this.active) return;

    const cam = this.sceneManager.camera;
    cam.rotation.order = 'YXZ';
    cam.rotation.y = this.yaw;
    cam.rotation.x = this.pitch;

    if (this.elevatorController?.isRiding()) {
      return;
    }

    const speed = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 15 : 6.5) * dt;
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

    this._updateInteractPrompt();
  }
}
