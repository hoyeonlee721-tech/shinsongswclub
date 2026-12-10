import * as THREE from 'three';
import { getTowerProfileAtY } from './IncheonTowerBuilder.js';

const EYE_HEIGHT = 1.65;

const TAB_RANGES = {
  basement: [-6, -5, -4, -3],
  mall: [-2, -1, 1, 2, 3, 4, 5, 6],
  low: Array.from({ length: 44 }, (_, i) => 7 + i), // 7..50
  mid: Array.from({ length: 50 }, (_, i) => 51 + i), // 51..100
  high: Array.from({ length: 51 }, (_, i) => 101 + i), // 101..151
};

const BANK_META = {
  mall: {
    label: '백화점 층간 이동 전용 엘리베이터 (B6~6F)',
    allowedFloors: new Set([-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6]),
    defaultTab: 'mall',
  },
  office: {
    label: '서측 사무동 전용 허브 엘리베이터 (1F · 7F~80F)',
    allowedFloors: new Set([1, ...Array.from({ length: 74 }, (_, i) => 7 + i)]),
    defaultTab: 'low',
  },
  sky140: {
    label: '140F·151F 전망대 직통 초고속 셔틀 (1F ↔ 140F ↔ 151F)',
    allowedFloors: new Set([1, 140, 151]),
    defaultTab: 'high',
  },
  hotel: {
    label: '동측 호텔 전용 허브 엘리베이터 (1F · 81F~150F)',
    allowedFloors: new Set([
      1,
      ...Array.from({ length: 59 }, (_, i) => 81 + i), // 81..139
      ...Array.from({ length: 10 }, (_, i) => 141 + i), // 141..150
    ]),
    defaultTab: 'high',
  },
};

/**
 * Separated 3D Elevator controller for:
 *  - 'mall': Department-store internal bank (strictly B6..6F)
 *  - 'office': West external Office Hub (1F <-> 7F..80F, pre-opening lockable)
 *  - 'sky140': North external 140F Observatory & Cafe Hub (1F <-> 140F, always open)
 *  - 'hotel': East external Hotel Hub (1F <-> 81F..151F, pre-opening lockable)
 */
export class TowerElevatorController {
  constructor(sceneManager, tower, uiRefs, onArriveFloor = null) {
    this.sceneManager = sceneManager;
    this.tower = tower;
    this.uiRefs = uiRefs;
    this.onArriveFloor = onArriveFloor;

    this.active = false;
    this.bank = 'mall';
    this.currentFloor = 1;
    this.preOpeningLock = true;
    this.state = 'idle'; // 'idle' | 'boarding' | 'doorClosing' | 'traveling' | 'doorOpening'
    this.doorOpenRatio = 0;
    this.travelAnim = null;
    this.activeTab = 'mall';

    this._buildCabin();
    this._bindPanelEvents();
  }

  setPreOpeningLock(locked) {
    this.preOpeningLock = Boolean(locked);
    if (this.active) {
      this._renderFloorButtons();
    }
  }

  isFloorLocked(bank, floorNum) {
    if (bank === 'mall' || bank === 'sky140') return false;
    if (!this.preOpeningLock) return false;
    return floorNum >= 7;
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

    const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.16, 3.2), darkMat);
    floorMesh.position.y = 0.08;
    const ceilMesh = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.16, 3.2), steelMat);
    ceilMesh.position.y = 2.85;
    const ceilLed = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.05, 2.2), ledMat);
    ceilLed.position.y = 2.75;

    const wallL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.75, 3.2), steelMat);
    wallL.position.set(-1.74, 1.45, 0);
    const wallR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.75, 3.2), steelMat);
    wallR.position.set(1.74, 1.45, 0);
    const backGlass = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.65), glassMat);
    backGlass.position.set(0, 1.45, -1.56);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.06, 0.06), steelMat);
    rail.position.set(0, 0.95, -1.42);

    this.doorLeft = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.45, 0.08), steelMat);
    this.doorLeft.position.set(-0.58, 1.32, 1.56);
    this.doorRight = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.45, 0.08), steelMat);
    this.doorRight.position.set(0.58, 1.32, 1.56);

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
    const anchors = this.tower.annexSystem?.hubElevatorAnchors;

    if (bank === 'mall') {
      return { x: 0, y: fl.y, z: 62, exitX: 0, exitZ: 56 };
    }
    if (bank === 'sky140') {
      if (floorNum === 151) {
        const aTop = anchors?.sky151Top;
        const prof = getTowerProfileAtY(fl.y);
        return {
          x: aTop ? aTop.x : prof.westX,
          y: fl.y,
          z: aTop ? aTop.z : 8.6,
          exitX: aTop ? aTop.x : prof.westX,
          exitZ: 13.5,
        };
      }
      if (floorNum === 140 && anchors?.sky140Top) {
        return { x: 0, y: fl.y, z: -6.2, exitX: 0, exitZ: -1.8 };
      }
      const a = anchors?.sky140 || { x: 0, y: 0, z: -157 };
      return { x: a.x, y: 0, z: a.z, exitX: 0, exitZ: -151 };
    }
    if (bank === 'office') {
      if (floorNum <= 1) {
        const a = anchors?.office || { x: -158, y: 0, z: 0 };
        return { x: a.x, y: 0, z: a.z, exitX: -151, exitZ: 0 };
      }
      const prof = getTowerProfileAtY(fl.y);
      return { x: prof.westX, y: fl.y, z: prof.halfD * 0.22 + 2.4, exitX: prof.westX, exitZ: prof.halfD * 0.22 + 6.0 };
    }
    if (bank === 'hotel') {
      if (floorNum <= 1) {
        const a = anchors?.hotel || { x: 158, y: 0, z: 0 };
        return { x: a.x, y: 0, z: a.z, exitX: 151, exitZ: 0 };
      }
      const prof = getTowerProfileAtY(fl.y);
      return { x: prof.eastX, y: fl.y, z: prof.halfD * 0.22 + 2.4, exitX: prof.eastX, exitZ: prof.halfD * 0.22 + 6.0 };
    }
    return { x: 0, y: fl.y, z: 62, exitX: 0, exitZ: 56 };
  }

  board(bank, floorNum = 1) {
    this.bank = BANK_META[bank] ? bank : 'mall';
    const meta = BANK_META[this.bank];
    const startCandidate = meta.allowedFloors.has(floorNum) ? floorNum : 1;
    this.currentFloor = this.isFloorLocked(this.bank, startCandidate) ? 1 : startCandidate;

    const anchor = this.getBankAnchor(this.bank, this.currentFloor);
    this.cabinGroup.position.set(anchor.x, anchor.y, anchor.z);
    this.cabinGroup.visible = true;
    this.active = true;
    this.state = 'boarding';
    this.doorOpenRatio = 1;
    this._applyDoorPositions();

    this.sceneManager.camera.position.set(anchor.x, anchor.y + EYE_HEIGHT + 0.16, anchor.z + 0.2);

    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }

    if (this.uiRefs.title) this.uiRefs.title.textContent = meta.label;
    this._updateLedBanner(this.currentFloor, '탑승 중');

    if (this.bank === 'mall') {
      this.activeTab = this.currentFloor <= -3 ? 'basement' : 'mall';
    } else {
      this.activeTab = meta.defaultTab;
    }

    this.uiRefs.tabs?.forEach((b) => {
      b.classList.toggle('active', b.dataset.elevTab === this.activeTab);
    });

    this._renderFloorButtons();
    this.uiRefs.panel?.classList.add('visible');
  }

  _showAccessDenied(targetFloor) {
    const fl = this.tower.floorMap.get(targetFloor);
    const lbl = fl ? fl.label : `${targetFloor}F`;
    this._drawCabinLed('⛔ 접근 통제', '오픈 준비중');
    if (this.uiRefs.display) {
      this.uiRefs.display.textContent = `⛔ ${lbl} 출입 통제 (오픈 전 · 백화점/140F 전망허브만 운영)`;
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
    const list =
      this.bank === 'sky140'
        ? [1, 140, 151]
        : (TAB_RANGES[this.activeTab] || []).filter((f) => meta.allowedFloors.has(f));

    if (list.length === 0) {
      const msg = document.createElement('div');
      msg.className = 'walk-mini-tip';
      msg.style.gridColumn = '1 / -1';
      if (this.bank === 'mall') {
        msg.textContent = '백화점 내부 엘리베이터는 B6~6F만 운행합니다. 타워·전망대는 외부 전용 로비(서·북·동 허브)를 이용하세요.';
      } else {
        msg.textContent = '이 엘리베이터 뱅크에서 운행하지 않는 층 구간입니다.';
      }
      grid.appendChild(msg);
      return;
    }

    for (const fNum of list) {
      const fl = this.tower.floorMap.get(fNum);
      const isLocked = this.isFloorLocked(this.bank, fNum);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'elev-floor-btn';
      if (isLocked) btn.classList.add('locked');
      if (fNum === this.currentFloor) btn.classList.add('active');
      if (!isLocked && (fNum === 140 || fNum === 151)) btn.style.borderColor = '#fbbf24';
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
    const meta = BANK_META[this.bank];
    if (!meta.allowedFloors.has(targetFloor) || targetFloor === 0) return;
    if (this.isFloorLocked(this.bank, targetFloor)) {
      this._showAccessDenied(targetFloor);
      return;
    }
    if (targetFloor === this.currentFloor && this.state !== 'traveling') return;

    const startAnchor = this.getBankAnchor(this.bank, this.currentFloor);
    const endAnchor = this.getBankAnchor(this.bank, targetFloor);
    const distM = Math.hypot(endAnchor.x - startAnchor.x, endAnchor.y - startAnchor.y, endAnchor.z - startAnchor.z);
    const duration = Math.min(4.6, Math.max(0.95, distM / 135 + 0.75));

    this.state = 'doorClosing';
    this.travelAnim = {
      startPos: new THREE.Vector3(startAnchor.x, startAnchor.y, startAnchor.z),
      endPos: new THREE.Vector3(endAnchor.x, endAnchor.y, endAnchor.z),
      startFloor: this.currentFloor,
      targetFloor,
      elapsed: 0,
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

    const anchor = this.getBankAnchor(this.bank, this.currentFloor);
    const fl = this.tower.floorMap.get(this.currentFloor);
    const eyeY = anchor.y + (fl && fl.floor <= -1 ? EYE_HEIGHT : 0.28 + EYE_HEIGHT);
    this.sceneManager.camera.position.set(anchor.exitX, eyeY, anchor.exitZ);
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

      const curX = THREE.MathUtils.lerp(anim.startPos.x, anim.endPos.x, ease);
      const curY = THREE.MathUtils.lerp(anim.startPos.y, anim.endPos.y, ease);
      const curZ = THREE.MathUtils.lerp(anim.startPos.z, anim.endPos.z, ease);

      this.cabinGroup.position.set(curX, curY, curZ);
      this.sceneManager.camera.position.set(curX, curY + EYE_HEIGHT + 0.16, curZ + 0.2);

      const curFloorEst = Math.round(THREE.MathUtils.lerp(anim.startFloor, anim.targetFloor, ease)) || 1;
      const dirArrow = anim.endPos.y > anim.startPos.y ? '▲' : '▼';
      const estFl = this.tower.floorMap.get(curFloorEst);
      this._updateLedBanner(curFloorEst, `${dirArrow} ${estFl ? estFl.label : `${curFloorEst}F`}`);

      if (rawT >= 1) {
        this.currentFloor = anim.targetFloor;
        this.cabinGroup.position.copy(anim.endPos);
        this.sceneManager.camera.position.set(anim.endPos.x, anim.endPos.y + EYE_HEIGHT + 0.16, anim.endPos.z + 0.2);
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
