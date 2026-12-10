import * as THREE from 'three';
import { getTowerProfileAtY } from './IncheonTowerBuilder.js';

const EYE_HEIGHT = 1.65;
const MAX_OPERATIONAL_FLOOR = 6;

const TAB_RANGES = {
  basement: [-6, -5, -4, -3],
  mall: [-2, -1, 1, 2, 3, 4, 5, 6],
  low: Array.from({ length: 44 }, (_, i) => 7 + i), // 7..50
  mid: Array.from({ length: 50 }, (_, i) => 51 + i), // 51..100
  high: Array.from({ length: 51 }, (_, i) => 101 + i), // 101..151
};

const BANK_META = {
  west: { label: '서측 타워 승강기 (B6~6F 운행 · 고층 통제)', minFloor: -6, maxFloor: 151 },
  east: { label: '동측 타워 승강기 (B6~6F 운행 · 고층 통제)', minFloor: -6, maxFloor: 151 },
  mall: { label: '백화점 · 주차장 셔틀 승강기 (B6~6F)', minFloor: -6, maxFloor: 6 },
};

/**
 * 3D Panoramic Elevator cabin & UI controller serving B6 through 151F
 * across West Tower, East Tower, and Mall/Parking Shuttle banks.
 */
export class TowerElevatorController {
  constructor(sceneManager, tower, uiRefs, onArriveFloor = null) {
    this.sceneManager = sceneManager;
    this.tower = tower;
    this.uiRefs = uiRefs;
    this.onArriveFloor = onArriveFloor;

    this.active = false;
    this.bank = 'west';
    this.currentFloor = 1;
    this.state = 'idle'; // 'idle' | 'boarding' | 'doorClosing' | 'traveling' | 'doorOpening'
    this.doorOpenRatio = 0;
    this.travelAnim = null;
    this.activeTab = 'mall';

    this._buildCabin();
    this._bindPanelEvents();
  }

  _buildCabin() {
    this.cabinGroup = new THREE.Group();
    this.cabinGroup.name = 'TowerPanoramicElevatorCabin';
    this.cabinGroup.visible = false;

    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.72,
      roughness: 0.28,
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.34,
      roughness: 0.1,
      metalness: 0.4,
      side: THREE.DoubleSide,
    });
    const ledMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xe0f2fe,
      emissiveIntensity: 1.0,
    });

    // Floor & ceiling
    const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.16, 3.2), darkMat);
    floorMesh.position.y = 0.08;
    const ceilMesh = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.16, 3.2), steelMat);
    ceilMesh.position.y = 2.85;
    const ceilLed = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.05, 2.2), ledMat);
    ceilLed.position.y = 2.75;

    // Side walls (stainless steel) & panoramic back window
    const wallL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.75, 3.2), steelMat);
    wallL.position.set(-1.74, 1.45, 0);
    const wallR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.75, 3.2), steelMat);
    wallR.position.set(1.74, 1.45, 0);
    const backGlass = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.65), glassMat);
    backGlass.position.set(0, 1.45, -1.56);

    // Stainless handrail inside cabin
    const rail = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.06, 0.06), steelMat);
    rail.position.set(0, 0.95, -1.42);

    // Animated front twin sliding doors (at +z = 1.56)
    this.doorLeft = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.45, 0.08), steelMat);
    this.doorLeft.position.set(-0.58, 1.32, 1.56);
    this.doorRight = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.45, 0.08), steelMat);
    this.doorRight.position.set(0.58, 1.32, 1.56);

    // Live cabin header LED display
    this.cabinCanvas = document.createElement('canvas');
    this.cabinCanvas.width = 256;
    this.cabinCanvas.height = 64;
    this.cabinCtx = this.cabinCanvas.getContext('2d');
    this.cabinTex = new THREE.CanvasTexture(this.cabinCanvas);
    this.cabinTex.colorSpace = THREE.SRGBColorSpace;
    const ledScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.3, 0.34),
      new THREE.MeshBasicMaterial({ map: this.cabinTex }),
    );
    ledScreen.position.set(0, 2.52, 1.48);
    ledScreen.rotation.y = Math.PI;

    this.cabinGroup.add(
      floorMesh,
      ceilMesh,
      ceilLed,
      wallL,
      wallR,
      backGlass,
      rail,
      this.doorLeft,
      this.doorRight,
      ledScreen,
    );
    this.sceneManager.scene.add(this.cabinGroup);
    this._drawCabinLed('1F', '대기');
  }

  _drawCabinLed(floorLabel, statusText) {
    const ctx = this.cabinCtx;
    ctx.fillStyle = '#090f18';
    ctx.fillRect(0, 0, 256, 64);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, 252, 60);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 26px "Pretendard", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${floorLabel} · ${statusText}`, 128, 33);
    this.cabinTex.needsUpdate = true;
  }

  _bindPanelEvents() {
    this.uiRefs.tabs?.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeTab = btn.dataset.elevTab;
        this.uiRefs.tabs.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this._renderFloorButtons();
      });
    });

    this.uiRefs.doorToggleBtn?.addEventListener('click', () => {
      if (!this.active || this.state === 'traveling') return;
      this.doorOpenRatio = this.doorOpenRatio > 0.5 ? 0 : 1;
      this._applyDoorPositions();
    });

    this.uiRefs.closeBtn?.addEventListener('click', () => {
      this.disembark();
    });
  }

  getBankAnchor(bank, floorNum) {
    const fl = this.tower.floorMap.get(floorNum) || this.tower.floorMap.get(1);
    const prof = getTowerProfileAtY(Math.max(0, fl.y));
    if (bank === 'mall') {
      return { x: 0, y: fl.y, z: 52 };
    }
    const cx = bank === 'east' ? prof.eastX : prof.westX;
    const cz = fl.floor <= -1 ? 12 : Math.max(3.6, prof.halfD * 0.22) + 2.1;
    return { x: cx, y: fl.y, z: cz };
  }

  board(bank, floorNum) {
    this.bank = BANK_META[bank] ? bank : 'west';
    const meta = BANK_META[this.bank];
    const requested = THREE.MathUtils.clamp(floorNum, meta.minFloor, meta.maxFloor);
    const wasRestricted = requested > MAX_OPERATIONAL_FLOOR;
    this.currentFloor = Math.min(MAX_OPERATIONAL_FLOOR, requested);
    if (this.currentFloor === 0) this.currentFloor = 1;

    const anchor = this.getBankAnchor(this.bank, this.currentFloor);
    this.cabinGroup.position.set(anchor.x, anchor.y, anchor.z);
    this.cabinGroup.visible = true;
    this.active = true;
    this.state = 'boarding';
    this.doorOpenRatio = 1;
    this._applyDoorPositions();

    // Place camera inside the panoramic cabin
    this.sceneManager.camera.position.set(anchor.x, anchor.y + EYE_HEIGHT + 0.16, anchor.z + 0.2);

    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }

    if (this.uiRefs.title) this.uiRefs.title.textContent = meta.label;
    this._updateLedBanner(this.currentFloor, wasRestricted ? '고층 통제(6F 제한)' : '탑승 중');

    if (this.currentFloor <= -3) this.activeTab = 'basement';
    else this.activeTab = 'mall';

    this.uiRefs.tabs?.forEach((b) => {
      b.classList.toggle('active', b.dataset.elevTab === this.activeTab);
    });

    this._renderFloorButtons();
    this.uiRefs.panel?.classList.add('visible');
    if (wasRestricted) {
      this._showAccessDenied(requested);
    }
  }

  _showAccessDenied(targetFloor) {
    const fl = this.tower.floorMap.get(targetFloor);
    const lbl = fl ? fl.label : `${targetFloor}F`;
    this._drawCabinLed('⛔ 접근 통제', '오픈 준비중');
    if (this.uiRefs.display) {
      this.uiRefs.display.textContent = `⛔ ${lbl} 출입 통제 (고층 7F~151F 오픈 전 · B6~6F만 운행)`;
      this.uiRefs.display.classList.add('denied');
      setTimeout(() => this.uiRefs.display?.classList.remove('denied'), 1800);
    }
  }

  _updateLedBanner(floorNum, status) {
    const fl = this.tower.floorMap.get(floorNum);
    const label = fl ? fl.label : `${floorNum}F`;
    this._drawCabinLed(label, status);
    if (this.uiRefs.display) {
      this.uiRefs.display.classList.remove('denied');
      this.uiRefs.display.textContent = `${label} · ${status}`;
    }
  }

  _renderFloorButtons() {
    const grid = this.uiRefs.floorGrid;
    if (!grid) return;
    grid.innerHTML = '';

    const meta = BANK_META[this.bank];
    const list = (TAB_RANGES[this.activeTab] || []).filter(
      (f) => f >= meta.minFloor && f <= meta.maxFloor,
    );

    if (list.length === 0) {
      const msg = document.createElement('div');
      msg.className = 'walk-mini-tip';
      msg.style.gridColumn = '1 / -1';
      msg.textContent = '백화점 셔틀 승강기는 B6~6F만 운행합니다. (고층 타워 7F~151F는 오픈 전 출입 통제)';
      grid.appendChild(msg);
      return;
    }

    if (this.activeTab === 'low' || this.activeTab === 'mid' || this.activeTab === 'high') {
      const notice = document.createElement('div');
      notice.className = 'walk-mini-tip';
      notice.style.gridColumn = '1 / -1';
      notice.style.color = '#fbbf24';
      notice.textContent = '⛔ 고층 타워(7F~151F)는 아직 오픈 전으로 엘리베이터 이동이 통제됩니다.';
      grid.appendChild(notice);
    }

    for (const fNum of list) {
      const fl = this.tower.floorMap.get(fNum);
      const isLocked = fNum > MAX_OPERATIONAL_FLOOR;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'elev-floor-btn';
      if (isLocked) btn.classList.add('locked');
      if (fNum === this.currentFloor) btn.classList.add('active');
      const labelText = fl ? fl.label : `${fNum}F`;
      btn.textContent = isLocked ? `🔒${labelText}` : labelText;
      btn.addEventListener('click', () => {
        if (isLocked) {
          this._showAccessDenied(fNum);
        } else {
          this.travelToFloor(fNum);
        }
      });
      grid.appendChild(btn);
    }
  }

  travelToFloor(targetFloor) {
    if (targetFloor > MAX_OPERATIONAL_FLOOR) {
      this._showAccessDenied(targetFloor);
      return;
    }
    const meta = BANK_META[this.bank];
    if (targetFloor < meta.minFloor || targetFloor > meta.maxFloor || targetFloor === 0) return;
    if (targetFloor === this.currentFloor && this.state !== 'traveling') return;

    const startFl = this.tower.floorMap.get(this.currentFloor);
    const endFl = this.tower.floorMap.get(targetFloor);
    if (!startFl || !endFl) return;

    const startY = this.cabinGroup.position.y;
    const endY = endFl.y;
    const distM = Math.abs(endY - startY);
    const duration = Math.min(4.6, Math.max(0.95, distM / 135 + 0.75));

    this.state = 'doorClosing';
    this.travelAnim = {
      startY,
      endY,
      startFloor: this.currentFloor,
      targetFloor,
      elapsed: 0,
      doorTimer: 0,
      duration,
    };
  }

  disembark() {
    if (!this.active) return;
    this.active = false;
    this.state = 'idle';
    this.travelAnim = null;
    this.cabinGroup.visible = false;
    this.uiRefs.panel?.classList.remove('visible');

    // Step camera 2.4m in front of the cabin doors onto the floor slab
    const anchor = this.getBankAnchor(this.bank, this.currentFloor);
    const fl = this.tower.floorMap.get(this.currentFloor);
    const eyeY = anchor.y + (fl && fl.floor <= -1 ? EYE_HEIGHT : 0.28 + EYE_HEIGHT);
    this.sceneManager.camera.position.set(anchor.x, eyeY, anchor.z + 3.2);
    this.onArriveFloor?.(fl, this.bank);
  }

  isRiding() {
    return this.active;
  }

  _applyDoorPositions() {
    const gap = this.doorOpenRatio * 0.95;
    this.doorLeft.position.x = -0.58 - gap;
    this.doorRight.position.x = 0.58 + gap;
  }

  update(dt) {
    if (!this.active) return;

    if (this.state === 'doorClosing' && this.travelAnim) {
      this.doorOpenRatio = Math.max(0, this.doorOpenRatio - dt * 3.2);
      this._applyDoorPositions();
      if (this.doorOpenRatio <= 0.01) {
        this.state = 'traveling';
      }
      return;
    }

    if (this.state === 'traveling' && this.travelAnim) {
      const anim = this.travelAnim;
      anim.elapsed += dt;
      const rawT = Math.min(1, anim.elapsed / anim.duration);
      const ease = rawT < 0.5 ? 4 * rawT * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 3) / 2;

      const curY = THREE.MathUtils.lerp(anim.startY, anim.endY, ease);
      const curFloorEst = Math.round(THREE.MathUtils.lerp(anim.startFloor, anim.targetFloor, ease)) || 1;
      const anchor = this.getBankAnchor(this.bank, curFloorEst);

      this.cabinGroup.position.set(anchor.x, curY, anchor.z);
      this.sceneManager.camera.position.set(anchor.x, curY + EYE_HEIGHT + 0.16, anchor.z + 0.2);

      const dirArrow = anim.endY > anim.startY ? '▲' : '▼';
      const estFl = this.tower.floorMap.get(curFloorEst);
      this._updateLedBanner(curFloorEst, `${dirArrow} ${estFl ? estFl.label : `${curFloorEst}F`}`);

      if (rawT >= 1) {
        this.currentFloor = anim.targetFloor;
        const finalAnchor = this.getBankAnchor(this.bank, this.currentFloor);
        this.cabinGroup.position.set(finalAnchor.x, anim.endY, finalAnchor.z);
        this.sceneManager.camera.position.set(finalAnchor.x, anim.endY + EYE_HEIGHT + 0.16, finalAnchor.z + 0.2);
        this.state = 'doorOpening';
        this.onArriveFloor?.(this.tower.floorMap.get(this.currentFloor), this.bank);
        this._renderFloorButtons();
      }
      return;
    }

    if (this.state === 'doorOpening') {
      this.doorOpenRatio = Math.min(1, this.doorOpenRatio + dt * 2.8);
      this._applyDoorPositions();
      if (this.doorOpenRatio >= 0.99) {
        this.state = 'boarding';
        this._updateLedBanner(this.currentFloor, '도착');
      }
    }
  }
}
