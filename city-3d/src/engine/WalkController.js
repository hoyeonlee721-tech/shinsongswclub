import * as THREE from 'three';
import { pickUnitPlanType } from '../builders/UnitInteriorBuilder.js';

const EYE_HEIGHT = 1.65;
const WALK_SPEED = 4.5;
const RUN_SPEED = 7.8;
const PLAYER_RADIUS = 0.42;
const UNIT_PLAYER_RADIUS = 0.26;
const UP_AXIS = new THREE.Vector3(0, 1, 0);

function playArrivalChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq, start, dur) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.08, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur);
    };

    playTone(880, now, 0.28);
    playTone(659.25, now + 0.18, 0.45);
    setTimeout(() => ctx.close().catch(() => {}), 800);
  } catch {
    // Ignore audio context block if user hasn't interacted
  }
}

/**
 * First-person real-scale walking controller (1.65m eye height),
 * building entrance portal interaction, and interactive multi-floor elevator riding.
 */
export class WalkController {
  constructor(sceneManager, district, coreInterior, uiRefs, unitInterior = null) {
    this.sceneManager = sceneManager;
    this.district = district;
    this.coreInterior = coreInterior;
    this.ui = uiRefs;
    this.unitInterior = unitInterior;

    this.active = false;
    this.mode = 'exterior'; // 'exterior' | 'interior' | 'unit'
    this.keys = new Set();
    this.isDragging = false;
    this.lastMouse = { x: 0, y: 0 };
    this.bobPhase = 0;

    // Coordinates stored in parcel-local space (or core/unit-local space while inside)
    this.playerParcelPos = new THREE.Vector3(-61.3, EYE_HEIGHT, 58.0);
    this.playerCorePos = new THREE.Vector3(0, EYE_HEIGHT, -0.8);
    this.playerUnitPos = new THREE.Vector3();
    this.unitState = null;
    this.yaw = 0;
    this.pitch = 0;

    this.currentEntrance = null;
    this.currentFloor = 1;
    this.elevFloor = 1;
    this.elevY = 0;
    this.doorOpen = 0;
    this.elevAnim = null; // { phase, targetFloor, elapsed, startY, endY, duration, stepTargetZ }
    this.pendingAction = null;
    this._fadeTimer = null;

    this._bindEvents();
  }

  _bindEvents() {
    const dom = this.sceneManager.renderer.domElement;

    window.addEventListener('keydown', (e) => {
      if (!this.active || e.target.tagName === 'INPUT') return;
      this.keys.add(e.code);
      if (e.code === 'KeyE' && !e.repeat) {
        this.triggerInteraction();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    dom.addEventListener('mousedown', (e) => {
      if (!this.active || e.button !== 0) return;
      if (this.ui.elevatorPanel.classList.contains('visible')) return;
      this.isDragging = true;
      this.lastMouse = { x: e.clientX, y: e.clientY };
      if (!document.pointerLockElement && dom.requestPointerLock) {
        dom.requestPointerLock();
      }
    });

    window.addEventListener('mouseup', () => {
      this.isDragging = false;
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.active) return;
      let dx = 0;
      let dy = 0;
      if (document.pointerLockElement === dom) {
        dx = e.movementX;
        dy = e.movementY;
      } else if (this.isDragging) {
        dx = e.clientX - this.lastMouse.x;
        dy = e.clientY - this.lastMouse.y;
        this.lastMouse = { x: e.clientX, y: e.clientY };
      } else {
        return;
      }

      const sensitivity = 0.0022;
      this.yaw -= dx * sensitivity;
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sensitivity, -Math.PI * 0.44, Math.PI * 0.44);
    });

    this.ui.interactBtn.addEventListener('click', () => this.triggerInteraction());
    this.ui.closeElevatorBtn.addEventListener('click', () => this._hideElevatorPanel());
    this.ui.doorToggleBtn.addEventListener('click', () => {
      if (!this.active || this.mode !== 'interior' || this.elevAnim) return;
      const target = this.doorOpen > 0.5 ? 0 : 1;
      this.elevAnim = { phase: target > 0 ? 'opening' : 'closing', elapsed: 0, duration: 0.45 };
    });
  }

  enable(spawnKey = 'unit-1502') {
    if (this.active) return;
    this.active = true;
    this.sceneManager.controls.enabled = false;
    this.sceneManager.transition = null;
    this.sceneManager.camera.near = 0.08;
    this.sceneManager.camera.fov = 62;
    this.sceneManager.camera.updateProjectionMatrix();
    this.spawnAt(spawnKey);
    this.ui.walkBanner.classList.add('visible');
    this.ui.crosshair.classList.add('visible');
    this.ui.walkControlsBox.classList.add('visible');
  }

  disable() {
    if (!this.active) return;
    if (this.mode === 'unit') {
      this.exitUnit();
    }
    if (this.mode === 'interior') {
      this.exitBuilding();
    }
    this.active = false;
    this.keys.clear();
    this.isDragging = false;
    this.elevAnim = null;
    this._hideElevatorPanel();
    this._setPrompt(null);
    this.ui.walkBanner.classList.remove('visible');
    this.ui.crosshair.classList.remove('visible');
    this.ui.walkControlsBox.classList.remove('visible');

    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }

    this.sceneManager.camera.near = 1.0;
    this.sceneManager.camera.fov = 46;
    this.sceneManager.camera.updateProjectionMatrix();
    this.sceneManager.camera.rotation.set(0, 0, 0);
    this.sceneManager.controls.enabled = true;
    const overview = this.district.presets.overview;
    this.sceneManager.flyTo(overview.position, overview.target, 0.7);
  }

  spawnAt(presetKey) {
    if (this.mode === 'unit') {
      this.exitUnit();
    }
    if (this.mode === 'interior') {
      this.exitBuilding();
    }
    if (presetKey === 'unit-1502') {
      const entrances = this.district.entrances || [];
      const ent = entrances.find((e) => e.id === '209-c1') || entrances[0];
      if (ent) {
        this.enterBuilding(ent, true);
        const floor = Math.min(15, ent.maxFloors);
        const floorY = (floor - 1) * ent.floorHeightM;
        this.currentFloor = floor;
        this.elevFloor = floor;
        this.elevY = floorY;
        this.doorOpen = 0;
        this.elevAnim = null;
        this.coreInterior.ensureFloorHallway(floor);
        this.coreInterior.setElevatorY(floorY, floor);
        this.coreInterior.setDoorOpen(0, floor);
        this.playerCorePos.set(3.05, floorY + EYE_HEIGHT, -2.7);
        this.yaw = -Math.PI / 2; // face +X directly toward 1502호 front door
        this.pitch = 0;
        this._syncCamera();
        this._updateLocationBadge();
        return;
      }
    }
    const spawns = {
      'bldg-209': { x: -61.3, z: 58.0, yaw: Math.PI }, // facing +Z toward 209동 1·2호 portal
      'tower-204': { x: -133.9, z: -67.5, yaw: Math.PI }, // facing +Z toward 204동 1·2·3호 portal
      'se-sidewalk': { x: -48.0, z: 91.5, yaw: 0 }, // facing -Z toward 209동 front & trees
      'central-plaza': { x: 12.0, z: 14.0, yaw: 0 },
    };
    const sp = spawns[presetKey] || spawns['bldg-209'];
    this.playerParcelPos.set(sp.x, EYE_HEIGHT, sp.z);
    this.yaw = sp.yaw;
    this.pitch = 0.04;
    this._syncCamera();
    this._updateLocationBadge();
  }

  _flashPortalFade() {
    const el = this.ui.portalFade;
    if (!el) return;
    clearTimeout(this._fadeTimer);
    el.classList.add('active');
    this._fadeTimer = setTimeout(() => el.classList.remove('active'), 180);
  }

  _syncCamera(bobOffsetY = 0) {
    const cam = this.sceneManager.camera;

    if (this.mode === 'unit' || this.mode === 'interior') {
      const pocketGroup = this.sceneManager.interiorWorldGroup;
      const localPos = (this.mode === 'unit' ? this.playerUnitPos : this.playerCorePos).clone();
      localPos.y += bobOffsetY;
      cam.position.copy(pocketGroup.localToWorld(localPos));
      cam.rotation.order = 'YXZ';
      cam.rotation.y = this.yaw + pocketGroup.rotation.y;
      cam.rotation.x = this.pitch;
      cam.rotation.z = 0;
      return;
    }

    const parcelGroup = this.district.parcelGroup;
    const parcelPos = this.playerParcelPos.clone();
    parcelPos.y += bobOffsetY;
    cam.position.copy(parcelGroup.localToWorld(parcelPos));
    cam.rotation.order = 'YXZ';
    cam.rotation.y = this.yaw + parcelGroup.rotation.y;
    cam.rotation.x = this.pitch;
    cam.rotation.z = 0;
  }

  _isBlockedExterior(x, z) {
    if (x < -190 || x > 415 || z < -105 || z > 550) return true;

    for (const box of this.district.schoolColliders || []) {
      if (
        x >= box.minX - PLAYER_RADIUS &&
        x <= box.maxX + PLAYER_RADIUS &&
        z >= box.minZ - PLAYER_RADIUS &&
        z <= box.maxZ + PLAYER_RADIUS
      ) {
        return true;
      }
    }

    for (const b of this.district.buildingsList || []) {
      if (b.type === 'tower-l') {
        const wingDepth = b.depthM * 0.48;
        const wingWidth = b.lengthM * 0.48;
        // Bar A: Z in [b.localZ + 0.52, b.localZ + 13.0], X in [b.localX - 14, b.localX + 14]
        const inBarA =
          Math.abs(x - b.localX) <= b.lengthM * 0.5 + PLAYER_RADIUS &&
          z >= b.localZ + b.depthM * 0.26 - wingDepth * 0.5 - PLAYER_RADIUS &&
          z <= b.localZ + b.depthM * 0.26 + wingDepth * 0.5 + PLAYER_RADIUS;
        // Bar B: X in [b.localX + 0.56, b.localX + 14.0], Z in [b.localZ - 13.0, b.localZ + 0.52]
        const inBarB =
          x >= b.localX + b.lengthM * 0.26 - wingWidth * 0.5 - PLAYER_RADIUS &&
          x <= b.localX + b.lengthM * 0.26 + wingWidth * 0.5 + PLAYER_RADIUS &&
          z >= b.localZ - b.depthM * 0.5 - PLAYER_RADIUS &&
          z <= b.localZ + b.depthM * 0.26 - wingDepth * 0.5 + PLAYER_RADIUS;
        // Core in inner L-notch
        const coreX = b.localX - b.lengthM * 0.14;
        const coreZ = b.localZ - b.depthM * 0.14;
        const inCore =
          Math.abs(x - coreX) <= 3.6 + PLAYER_RADIUS &&
          Math.abs(z - coreZ) <= 3.6 + PLAYER_RADIUS;
        if (inBarA || inBarB || inCore) return true;
        continue;
      }

      const rot = ((b.rotYDeg || 0) % 180) !== 0;
      const halfW = (rot ? b.depthM : b.lengthM) * 0.5 + PLAYER_RADIUS;
      const halfD = (rot ? b.lengthM : b.depthM) * 0.5 + PLAYER_RADIUS;
      if (Math.abs(x - b.localX) <= halfW && Math.abs(z - b.localZ) <= halfD) {
        return true;
      }
    }
    return false;
  }

  _clampInteriorPosition(nextX, nextZ) {
    const inCabZone = nextZ < -4.95;
    const doorsOpen =
      !this.elevAnim && this.doorOpen > 0.65 && this.elevFloor === this.currentFloor;

    if (inCabZone && this.playerCorePos.z < -4.95) {
      // Currently inside spacious 2.6m x 2.6m cab
      const x = THREE.MathUtils.clamp(nextX, -0.95, 0.95);
      const minZ = -7.25;
      const maxZ = doorsOpen ? -4.5 : -5.42;
      return { x, z: THREE.MathUtils.clamp(nextZ, minZ, maxZ) };
    }

    if (inCabZone && doorsOpen && Math.abs(nextX) <= 0.68) {
      // Stepping from landing into cab through 1.7m doors
      return {
        x: THREE.MathUtils.clamp(nextX, -0.95, 0.95),
        z: THREE.MathUtils.clamp(nextZ, -7.25, -4.5),
      };
    }

    // Spacious 1F lobby (8.8m / 7.4m x 5.0m) or upper hallway (9.4m / 7.4m x 4.6m)
    const isTower = (this.currentEntrance?.unitsPerFloor || 2) >= 3;
    const maxW = isTower ? 3.25 : this.currentFloor === 1 ? 3.95 : 4.25;
    const maxZ = this.currentFloor === 1 ? -0.45 : -0.75;
    return {
      x: THREE.MathUtils.clamp(nextX, -maxW, maxW),
      z: THREE.MathUtils.clamp(nextZ, -4.7, maxZ),
    };
  }

  enterBuilding(entrance, silentFade = false) {
    this.currentEntrance = entrance;
    this.mode = 'interior';
    this.currentFloor = 1;
    this.elevFloor = 1;
    this.elevY = 0;
    this.doorOpen = 0;
    this.elevAnim = null;

    const worldRotY = entrance.rotY + this.district.parcelGroup.rotation.y;
    this.sceneManager.setInteriorCellMode(true, { rotY: worldRotY });
    this.coreInterior.mount(entrance);
    if (!silentFade) this._flashPortalFade();

    this.playerCorePos.set(0, EYE_HEIGHT, -1.2);
    this.yaw = 0; // face -Z toward elevator
    this.pitch = 0;
    this._syncCamera();
    this._updateLocationBadge();
  }

  exitBuilding() {
    if (!this.currentEntrance) return;
    const ent = this.currentEntrance;
    this.coreInterior.unmount();
    this._hideElevatorPanel();
    this.sceneManager.setInteriorCellMode(false);
    this._flashPortalFade();

    const outside = ent.parcelPos.clone().addScaledVector(ent.outwardDir, 2.8);
    this.playerParcelPos.set(outside.x, EYE_HEIGHT, outside.z);
    this.yaw = ent.rotY + Math.PI; // face outward from building
    this.pitch = 0;
    this.mode = 'exterior';
    this.currentEntrance = null;
    this.elevAnim = null;
    this._syncCamera();
    this._updateLocationBadge();
  }

  _isBlockedInUnit(x, z) {
    if (!this.unitState) return false;
    const b = this.unitState.walkBounds;
    if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) return true;
    for (const box of this.unitState.wallBoxes) {
      if (
        x >= box.minX - UNIT_PLAYER_RADIUS &&
        x <= box.maxX + UNIT_PLAYER_RADIUS &&
        z >= box.minZ - UNIT_PLAYER_RADIUS &&
        z <= box.maxZ + UNIT_PLAYER_RADIUS
      ) {
        return true;
      }
    }
    return false;
  }

  enterUnit(unitLabel, returnHallPos) {
    if (!this.unitInterior || !this.currentEntrance) return;
    const planType = pickUnitPlanType(this.currentEntrance.buildingId, unitLabel);

    const balconyClearDist = (this.currentEntrance.unitsPerFloor || 2) >= 3 ? 21.5 : 16.5;
    const yBase = (this.currentFloor - 1) * this.currentEntrance.floorHeightM;
    const parcelViewPos = new THREE.Vector3(0, yBase + 1.85, -balconyClearDist)
      .applyAxisAngle(UP_AXIS, this.currentEntrance.rotY)
      .add(this.currentEntrance.parcelPos);
    const worldViewPos = this.district.parcelGroup.localToWorld(parcelViewPos);
    const panoTex = this.sceneManager.captureExteriorPanorama(worldViewPos);

    const worldRotY = this.currentEntrance.rotY + this.district.parcelGroup.rotation.y;
    this.sceneManager.setInteriorCellMode(true, { rotY: worldRotY, background: panoTex });

    const layout = this.unitInterior.mount(this.currentEntrance, this.currentFloor, unitLabel, planType);

    if (this.coreInterior.coreGroup) {
      this.coreInterior.coreGroup.visible = false;
    }

    this.unitState = {
      unitLabel,
      ...layout,
      returnHallPos: returnHallPos.clone(),
    };
    this.playerUnitPos.copy(layout.startPos);
    this.yaw = layout.startYaw;
    this.pitch = 0;
    this.mode = 'unit';
    this._flashPortalFade();
    this._syncCamera();
    this._updateLocationBadge();
  }

  exitUnit() {
    if (!this.unitState) return;
    this.unitInterior?.unmount();
    if (this.coreInterior.coreGroup) {
      this.coreInterior.coreGroup.visible = true;
    }
    if (this.currentEntrance) {
      const worldRotY = this.currentEntrance.rotY + this.district.parcelGroup.rotation.y;
      this.sceneManager.setInteriorCellMode(true, { rotY: worldRotY });
    }
    this.playerCorePos.copy(this.unitState.returnHallPos);
    this.unitState = null;
    this.yaw = 0;
    this.pitch = 0;
    this.mode = 'interior';
    this._flashPortalFade();
    this._syncCamera();
    this._updateLocationBadge();
  }

  _updateLocationBadge() {
    if (!this.ui.locationBadge) return;
    if (this.mode === 'unit' && this.currentEntrance && this.unitState) {
      this.ui.locationBadge.textContent = `${this.currentEntrance.label} ${this.unitState.unitLabel} (${this.unitState.planName})`;
    } else if (this.mode === 'interior' && this.currentEntrance) {
      this.ui.locationBadge.textContent = `${this.currentEntrance.label} ${this.currentEntrance.lineLabel} · ${this.currentFloor}층`;
    } else {
      this.ui.locationBadge.textContent = '단지 외부 (1.65m 도보 시점)';
    }
  }

  _setPrompt(promptObj) {
    this.pendingAction = promptObj;
    if (!promptObj) {
      this.ui.interactPrompt.classList.remove('visible');
      return;
    }
    this.ui.interactText.textContent = promptObj.text;
    this.ui.interactPrompt.classList.add('visible');
  }

  triggerInteraction() {
    if (!this.active || !this.pendingAction) return;
    this.pendingAction.run();
  }

  _openElevatorPanel() {
    if (!this.currentEntrance) return;
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }

    const panel = this.ui.elevatorPanel;
    const grid = this.ui.elevatorFloorGrid;
    const maxF = this.currentEntrance.maxFloors;

    this.ui.elevatorTitle.textContent = `${this.currentEntrance.label} ${this.currentEntrance.lineLabel} 엘리베이터`;
    this.ui.elevatorDisplay.textContent = `${this.elevFloor}F`;

    grid.innerHTML = '';
    for (let f = 1; f <= maxF; f += 1) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'elev-floor-btn' + (f === this.currentFloor ? ' current' : '');
      btn.textContent = `${f}F`;
      btn.addEventListener('click', () => {
        this._hideElevatorPanel();
        this.rideToFloor(f);
      });
      grid.appendChild(btn);
    }

    panel.classList.add('visible');

    // Automatically open elevator doors if closed
    if (this.doorOpen < 0.9 && !this.elevAnim) {
      this.elevAnim = { phase: 'opening', elapsed: 0, duration: 0.45 };
    }
  }

  _hideElevatorPanel() {
    this.ui.elevatorPanel.classList.remove('visible');
  }

  rideToFloor(targetFloor) {
    if (!this.currentEntrance || this.elevAnim) return;
    if (targetFloor === this.currentFloor) {
      if (this.doorOpen < 0.9) {
        this.elevAnim = { phase: 'opening', elapsed: 0, duration: 0.45 };
      }
      return;
    }

    // Step player safely inside cab center if standing in front of elevator
    if (this.playerCorePos.z > -5.3) {
      this.playerCorePos.set(0, this.elevY + EYE_HEIGHT, -6.25);
      this.yaw = 0;
    }

    const startY = (this.currentFloor - 1) * this.currentEntrance.floorHeightM;
    const endY = (targetFloor - 1) * this.currentEntrance.floorHeightM;
    const travelDist = Math.abs(endY - startY);
    const travelDur = Math.max(0.9, travelDist / 4.2);

    this.elevAnim = {
      phase: 'closing',
      targetFloor,
      startY,
      endY,
      elapsed: 0,
      duration: 0.45,
      travelDur,
    };
  }

  _updateElevatorAnim(dt) {
    if (!this.elevAnim || !this.currentEntrance) return;
    const a = this.elevAnim;
    a.elapsed += dt;

    if (a.phase === 'closing') {
      const t = Math.min(1, a.elapsed / a.duration);
      this.doorOpen = 1 - t;
      this.coreInterior.setDoorOpen(this.doorOpen, this.currentFloor);
      if (t >= 1) {
        if (a.targetFloor !== undefined) {
          a.phase = 'moving';
          a.elapsed = 0;
          a.duration = a.travelDur;
        } else {
          this.elevAnim = null;
        }
      }
    } else if (a.phase === 'moving') {
      const rawT = Math.min(1, a.elapsed / a.duration);
      const t = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;
      this.elevY = THREE.MathUtils.lerp(a.startY, a.endY, t);
      this.elevFloor = Math.max(
        1,
        Math.min(this.currentEntrance.maxFloors, Math.round(this.elevY / this.currentEntrance.floorHeightM) + 1),
      );
      this.coreInterior.setElevatorY(this.elevY, this.elevFloor);
      this.playerCorePos.y = this.elevY + EYE_HEIGHT;
      this.ui.locationBadge.textContent = `${this.currentEntrance.label} · 이동 중 (${this.elevFloor}F)`;

      if (rawT >= 1) {
        this.currentFloor = a.targetFloor;
        this.elevFloor = a.targetFloor;
        this.elevY = a.endY;
        this.coreInterior.ensureFloorHallway(this.currentFloor);
        this.coreInterior.setElevatorY(this.elevY, this.currentFloor);
        playArrivalChime();
        this._updateLocationBadge();
        a.phase = 'opening';
        a.elapsed = 0;
        a.duration = 0.5;
      }
    } else if (a.phase === 'opening') {
      const t = Math.min(1, a.elapsed / a.duration);
      this.doorOpen = t;
      this.coreInterior.setDoorOpen(this.doorOpen, this.currentFloor);
      if (t >= 1) {
        this.elevAnim = null;
      }
    }
  }

  update(dt) {
    if (!this.active) return;

    if (this.elevAnim) {
      this._updateElevatorAnim(dt);
    }

    // Movement input (disabled while traveling in elevator or selecting floor)
    let moveForward = 0;
    let moveRight = 0;
    if (!this.elevAnim || this.elevAnim.phase !== 'moving') {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveForward += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveForward -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveRight += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveRight -= 1;
    }

    let bobOffset = 0;
    if (moveForward !== 0 || moveRight !== 0) {
      const speed = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? RUN_SPEED : WALK_SPEED) * dt;
      const forwardVec = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const rightVec = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

      const moveDir = new THREE.Vector3()
        .addScaledVector(forwardVec, moveForward)
        .addScaledVector(rightVec, moveRight)
        .normalize();

      if (this.mode === 'exterior') {
        const nx = this.playerParcelPos.x + moveDir.x * speed;
        const nz = this.playerParcelPos.z + moveDir.z * speed;
        if (!this._isBlockedExterior(nx, this.playerParcelPos.z)) this.playerParcelPos.x = nx;
        if (!this._isBlockedExterior(this.playerParcelPos.x, nz)) this.playerParcelPos.z = nz;
      } else if (this.mode === 'unit') {
        const nx = this.playerUnitPos.x + moveDir.x * speed;
        const nz = this.playerUnitPos.z + moveDir.z * speed;
        if (!this._isBlockedInUnit(nx, this.playerUnitPos.z)) this.playerUnitPos.x = nx;
        if (!this._isBlockedInUnit(this.playerUnitPos.x, nz)) this.playerUnitPos.z = nz;
      } else {
        const clamped = this._clampInteriorPosition(
          this.playerCorePos.x + moveDir.x * speed,
          this.playerCorePos.z + moveDir.z * speed,
        );
        this.playerCorePos.x = clamped.x;
        this.playerCorePos.z = clamped.z;
      }

      this.bobPhase += dt * (speed / dt > 6 ? 13 : 9);
      bobOffset = Math.sin(this.bobPhase) * 0.032;
    }

    this._syncCamera(bobOffset);

    // Contextual interaction prompt
    if (this.mode === 'exterior') {
      let nearest = null;
      let minDist = 4.6;
      for (const ent of this.district.entrances || []) {
        const d = Math.hypot(
          this.playerParcelPos.x - ent.parcelPos.x,
          this.playerParcelPos.z - ent.parcelPos.z,
        );
        if (d < minDist) {
          minDist = d;
          nearest = ent;
        }
      }
      if (nearest) {
        this._setPrompt({
          text: `[E] ${nearest.label} ${nearest.lineLabel} 공동현관 들어가기`,
          run: () => this.enterBuilding(nearest),
        });
      } else {
        this._setPrompt(null);
      }
    } else if (this.mode === 'unit' && this.unitState) {
      const ex = this.unitState.exitPos;
      if (Math.hypot(this.playerUnitPos.x - ex.x, this.playerUnitPos.z - ex.z) < 1.85) {
        this._setPrompt({
          text: `[E] ${this.unitState.unitLabel} 나가기 (복도로 이동)`,
          run: () => this.exitUnit(),
        });
      } else {
        this._setPrompt(null);
      }
    } else if (!this.elevAnim) {
      let nearestUnitDoor = null;
      if (this.currentFloor >= 2 && this.unitInterior && this.currentEntrance) {
        const isTower = (this.currentEntrance.unitsPerFloor || 2) >= 3;
        const halfW = (isTower ? 7.4 : 9.4) * 0.5;
        const zMid = -2.7;
        const makeUnit = (idx) =>
          `${this.currentFloor}${String(this.currentEntrance.unitOffset + idx).padStart(2, '0')}호`;
        const candidates = [
          { label: makeUnit(0), x: -halfW + 0.1, z: zMid },
          { label: makeUnit(1), x: halfW - 0.1, z: zMid },
        ];
        if (isTower) {
          candidates.push({ label: makeUnit(2), x: 0, z: -0.4 });
        }
        let bestDist = 2.2;
        for (const c of candidates) {
          const d = Math.hypot(this.playerCorePos.x - c.x, this.playerCorePos.z - c.z);
          if (d < bestDist) {
            bestDist = d;
            nearestUnitDoor = c;
          }
        }
      }

      if (nearestUnitDoor) {
        this._setPrompt({
          text: `[E] ${nearestUnitDoor.label} 현관문 열고 들어가기`,
          run: () => this.enterUnit(nearestUnitDoor.label, this.playerCorePos),
        });
      } else if (this.currentFloor === 1 && this.playerCorePos.z > -1.6) {
        this._setPrompt({
          text: '[E] 단지 밖으로 나가기',
          run: () => this.exitBuilding(),
        });
      } else if (this.playerCorePos.z < -3.0) {
        this._setPrompt({
          text: `[E] 엘리베이터 탑승 · 층 선택 (현재 ${this.currentFloor}층)`,
          run: () => this._openElevatorPanel(),
        });
      } else {
        this._setPrompt(null);
      }
    } else {
      this._setPrompt(null);
    }
  }
}
