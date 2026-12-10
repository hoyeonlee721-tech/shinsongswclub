import * as THREE from 'three';

const EYE_HEIGHT = 1.65;
const SKYBRIDGE_FLOORS = new Set([50, 100, 140, 151]);

/**
 * First-person walking, escalator-riding, exit-portal, and floor-hopping controller
 * for the widened 151 Incheon Tower, cylindrical white mall, and 3 external lobby hubs.
 */
export class TowerWalkController {
  constructor(sceneManager, tower, uiRefs, onFloorSync = null) {
    this.sceneManager = sceneManager;
    this.tower = tower;
    this.uiRefs = uiRefs;
    this.onFloorSync = onFloorSync;
    this.elevatorController = null;

    this.active = false;
    this.zone = 'mall'; // 'mall' | 'office' | 'sky140' | 'hotel' | 'parking' | 'west' | 'east'
    this.currentFloor = 1;
    this.yaw = 0;
    this.pitch = 0;
    this.keys = new Set();
    this.dragging = false;
    this.lastMouse = { x: 0, y: 0 };
    this.activeInteract = null;
    this.escalatorRide = null;
    this.escalatorCooldown = 0;

    this._bindEvents();
  }

  resetView() {
    this.pitch = 0;
    const cam = this.sceneManager.camera;
    cam.up.set(0, 1, 0);
    cam.rotation.order = 'YXZ';
    cam.rotation.z = 0;
    cam.rotation.x = 0;
    cam.rotation.y = this.yaw;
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
        // Guard against Chromium PointerLock first-frame movement spikes
        if (Math.abs(e.movementX) > 120 || Math.abs(e.movementY) > 120) return;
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
      } else if (e.code === 'KeyR') {
        this.resetView();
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

  enter(zone = 'mall', floorNum = 1) {
    this.zone = zone;
    this.active = true;
    this.escalatorRide = null;
    this.sceneManager.controls.enabled = false;
    this.sceneManager.transition = null;

    const cam = this.sceneManager.camera;
    cam.up.set(0, 1, 0);
    cam.rotation.order = 'YXZ';
    cam.rotation.z = 0;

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
    this.escalatorRide = null;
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
    this.escalatorRide = null;
    const eyeY = fl.y + (fl.floor <= -1 ? EYE_HEIGHT : 0.28 + EYE_HEIGHT);
    const cam = this.sceneManager.camera;

    if (resetPosition) {
      if (fl.floor <= -3) {
        cam.position.set(0, eyeY, 54);
        this.yaw = 0;
        this.pitch = 0;
      } else if (fl.floor === -2) {
        cam.position.set(0, eyeY, 128);
        this.yaw = 0;
        this.pitch = 0.08;
      } else if (fl.floor === -1) {
        cam.position.set(0, eyeY, 72);
        this.yaw = 0;
        this.pitch = 0;
      } else if (this.zone === 'office' && fl.floor === 1) {
        cam.position.set(-140, eyeY, 0);
        this.yaw = Math.PI / 2;
        this.pitch = 0;
      } else if (this.zone === 'sky140' && fl.floor === 1) {
        cam.position.set(0, eyeY, -140);
        this.yaw = 0;
        this.pitch = 0;
      } else if (this.zone === 'hotel' && fl.floor === 1) {
        cam.position.set(140, eyeY, 0);
        this.yaw = -Math.PI / 2;
        this.pitch = 0;
      } else if (fl.floor <= 6) {
        cam.position.set(0, eyeY, 52);
        this.yaw = 0;
        this.pitch = 0;
      } else if (fl.floor === 140 && (this.zone === 'sky140' || this.zone === 'mall')) {
        cam.position.set(0, eyeY, 0);
        this.yaw = 0;
        this.pitch = 0;
      } else if (fl.floor === 151) {
        cam.position.set(fl.westX, eyeY, 13.5);
        this.yaw = 0;
        this.pitch = 0;
      } else {
        const cx = this.zone === 'east' || this.zone === 'hotel' ? fl.eastX : fl.westX;
        cam.position.set(cx, eyeY, fl.halfD * 0.65);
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
    if (bank === 'office' || bank === 'sky140' || bank === 'hotel' || bank === 'mall') {
      this.zone = bank;
    } else if (fl.floor <= -3) {
      this.zone = 'parking';
    }
    this._updateBadge(fl);
    this.onFloorSync?.(fl);
  }

  _updateBadge(fl) {
    if (!this.uiRefs.locationBadge) return;
    const x = this.sceneManager.camera.position.x;
    const z = this.sceneManager.camera.position.z;
    let zoneLabel = '원기둥 백화점';
    if (fl.floor <= -3) zoneLabel = '지하주차장';
    else if (fl.floor <= -1) zoneLabel = '하부 뿌리 광장';
    else if (fl.floor === 1 && x <= -122) zoneLabel = '서측 사무동 전용 로비';
    else if (fl.floor === 1 && z <= -122) zoneLabel = '북측 140F 전망·카페 허브';
    else if (fl.floor === 1 && x >= 122) zoneLabel = '동측 호텔 전용 로비';
    else if (fl.floor === 140 && Math.abs(x) <= 28) zoneLabel = '140F 스카이브릿지 전망·카페';
    else if (fl.floor === 151) zoneLabel = '151F 스카이데크 · 유리 스카이워크';
    else if (fl.floor >= 7) zoneLabel = x >= 0 ? '동측 타워 (호텔)' : '서측 타워 (사무)';

    this.uiRefs.locationBadge.textContent = `${zoneLabel} · ${fl.label} (표고 ${fl.y.toFixed(1)}m · 1.65m 시점)`;
  }

  _clampHorizontal(fl) {
    const cam = this.sceneManager.camera;
    let x = cam.position.x;
    let z = cam.position.z;

    if (fl.floor <= -3) {
      x = THREE.MathUtils.clamp(x, -134, 134);
      z = THREE.MathUtils.clamp(z, -134, 134);
      for (const cx of [fl.westX, fl.eastX]) {
        const coreHalfW = 9.0;
        const coreHalfD = 7.2;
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
      if (r > 152) {
        x *= 152 / r;
        z *= 152 / r;
      }
      cam.position.x = x;
      cam.position.z = z;
      return;
    }

    if (fl.floor === -1) {
      const r = Math.hypot(x, z);
      if (r > 92) {
        x *= 92 / r;
        z *= 92 / r;
      } else if (r < 41) {
        const s = 41 / Math.max(0.01, r);
        x *= s;
        z *= s;
      }
      cam.position.x = x;
      cam.position.z = z;
      return;
    }

    // Ground 1F: cylindrical mall (r=31..116) + 3 exterior hub buildings + South bridge
    if (fl.floor === 1) {
      const inWestHub = x <= -110 && x >= -164 && Math.abs(z) <= 21;
      const inNorthHub = z <= -110 && z >= -164 && Math.abs(x) <= 21;
      const inEastHub = x >= 110 && x <= 164 && Math.abs(z) <= 21;
      const inSouthBridge = z >= 110 && z <= 162 && Math.abs(x) <= 13;

      if (inWestHub || inNorthHub || inEastHub || inSouthBridge) {
        cam.position.x = THREE.MathUtils.clamp(x, -163, 163);
        cam.position.z = THREE.MathUtils.clamp(z, -163, 163);
        return;
      }
    }

    // Mall 1F..6F interior ring + crossover bridges + escalator zones
    if (fl.floor >= 1 && fl.floor <= 6) {
      const onEscalatorBridge = Math.abs(Math.abs(x) - 22.5) <= 2.4 && Math.abs(z) <= 12;
      const onWalkwayBridge = fl.floor >= 2 && Math.abs(z) <= 4.2 && Math.abs(x) <= 32;
      if (!onEscalatorBridge && !onWalkwayBridge) {
        const r = Math.hypot(x, z);
        if (r > 114.5) {
          x *= 114.5 / r;
          z *= 114.5 / r;
        } else if (r < 31.2) {
          const s = 31.2 / Math.max(0.01, r);
          x *= s;
          z *= s;
        }
      }
      cam.position.x = x;
      cam.position.z = z;
      return;
    }

    // Skybridges on 50F, 100F, 140F allow walking across West <-> East towers
    if (SKYBRIDGE_FLOORS.has(fl.floor)) {
      const inBridgeBand = Math.abs(z) <= 8.2 && x >= fl.westX && x <= fl.eastX;
      if (inBridgeBand) {
        cam.position.x = THREE.MathUtils.clamp(x, fl.westX - fl.halfW + 1.6, fl.eastX + fl.halfW - 1.6);
        cam.position.z = THREE.MathUtils.clamp(z, -8.2, 8.2);
        return;
      }
    }

    const onEast = x >= 0;
    const cx = onEast ? fl.eastX : fl.westX;
    const minX = cx - fl.halfW + 1.6;
    const maxX = cx + fl.halfW - 1.6;
    const maxZ = fl.halfD - 1.6;

    x = THREE.MathUtils.clamp(x, minX, maxX);
    z = THREE.MathUtils.clamp(z, -maxZ, maxZ);

    const coreHalfW = Math.max(3.75, fl.halfW * 0.22) + 0.55;
    const coreHalfD = Math.max(3.0, fl.halfD * 0.22) + 0.55;
    const dx = x - cx;
    if (Math.abs(dx) < coreHalfW && Math.abs(z) < coreHalfD) {
      if (coreHalfW - Math.abs(dx) < coreHalfD - Math.abs(z)) {
        x = cx + (dx >= 0 ? coreHalfW : -coreHalfW);
      } else {
        z = z >= 0 ? coreHalfD : -coreHalfD;
      }
    }

    cam.position.x = x;
    cam.position.z = z;
  }

  _tryStartEscalatorRide() {
    if (this.escalatorCooldown > 0 || this.escalatorRide || !this.tower.escalatorSpecs) return false;
    if (this.currentFloor < 1 || this.currentFloor > 6) return false;

    const pos = this.sceneManager.camera.position;
    for (const spec of this.tower.escalatorSpecs) {
      if (spec.fromFloor !== this.currentFloor) continue;
      if (Math.abs(pos.x - spec.x) <= 1.35 && Math.abs(pos.z - spec.startZ) <= 1.65) {
        this.escalatorRide = {
          spec,
          progress: 0,
          duration: 2.35,
        };
        return true;
      }
    }
    return false;
  }

  _hideInteractPrompt() {
    this.activeInteract = null;
    this.uiRefs.interactPrompt?.classList.remove('visible');
  }

  _updateInteractPrompt() {
    if (!this.active || this.elevatorController?.isRiding() || this.escalatorRide) {
      this._hideInteractPrompt();
      return;
    }

    const cam = this.sceneManager.camera.position;
    let found = null;

    if (this.elevatorController) {
      // Strictly separate Mall elevator (inside mall/parking) vs 3 External Hub elevators
      const candidates = [];
      if (this.currentFloor <= 6) {
        candidates.push(['mall', '백화점 층간 엘리베이터 (B6~6F)']);
        if (this.currentFloor === 1) {
          candidates.push(['office', '서측 사무동 허브 엘리베이터']);
          candidates.push(['sky140', '140F 스카이 전망·카페 직통 셔틀']);
          candidates.push(['hotel', '동측 호텔 허브 엘리베이터']);
        }
      } else {
        if (this.currentFloor === 140 || this.currentFloor === 151) {
          candidates.push(['sky140', '140F·151F 전망대 직통 셔틀']);
        }
        candidates.push([cam.x < 0 ? 'office' : 'hotel', cam.x < 0 ? '사무동 엘리베이터' : '호텔 엘리베이터']);
      }

      let bestDist = 7.8;
      for (const [bank, label] of candidates) {
        const a = this.elevatorController.getBankAnchor(bank, this.currentFloor);
        const d = Math.hypot(cam.x - a.x, cam.z - a.z);
        if (d < bestDist) {
          bestDist = d;
          found = {
            type: 'elevator',
            bank,
            label: `[E] ${label} 탑승`,
          };
        }
      }
    }

    if (!found && this.tower.parkingSystem?.exitPortals) {
      let bestDist = 8.5;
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
    cam.up.set(0, 1, 0);
    cam.rotation.order = 'YXZ';
    cam.rotation.y = this.yaw;
    cam.rotation.x = this.pitch;
    cam.rotation.z = 0;

    if (this.escalatorCooldown > 0) {
      this.escalatorCooldown = Math.max(0, this.escalatorCooldown - dt);
    }

    if (this.elevatorController?.isRiding()) {
      return;
    }

    // Active animated escalator riding between 1F <-> 6F
    if (this.escalatorRide) {
      const ride = this.escalatorRide;
      ride.progress = Math.min(1, ride.progress + dt / ride.duration);
      const t = ride.progress;
      const s = ride.spec;

      cam.position.x = s.x;
      cam.position.y = THREE.MathUtils.lerp(s.startY, s.endY, t) + 0.35 + EYE_HEIGHT;
      cam.position.z = THREE.MathUtils.lerp(s.startZ, s.endZ, t);

      if (t >= 1) {
        this.escalatorRide = null;
        this.escalatorCooldown = 1.4;
        // Step 2.2m forward off the escalator landing onto the floor slab
        cam.position.z = s.endZ + (s.endZ > s.startZ ? 2.2 : -2.2);
        const destFl = this.tower.floorMap.get(s.toFloor);
        if (destFl) {
          this.currentFloor = destFl.floor;
          cam.position.y = destFl.y + 0.28 + EYE_HEIGHT;
          this._updateBadge(destFl);
          this.onFloorSync?.(destFl);
        }
      }
      return;
    }

    const speed = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 16 : 6.8) * dt;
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
      this._updateBadge(fl);
      this._tryStartEscalatorRide();
    }

    this._updateInteractPrompt();
  }
}
