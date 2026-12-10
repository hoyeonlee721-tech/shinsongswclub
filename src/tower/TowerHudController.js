import * as THREE from 'three';

/**
 * Binds HUD interactions for the 151 Incheon Tower simulator:
 * camera presets, floor explorer (-6..151), elevators, cutaway view, 1st-person walk, layers, quality, stats.
 */
export class TowerHudController {
  constructor(sceneManager, tower, walkController, elevatorController = null) {
    this.sceneManager = sceneManager;
    this.tower = tower;
    this.walkController = walkController;
    this.elevatorController = elevatorController;
    this.selectedZone = 'mall';
    this.selectedFloor = 1;
    this.cutawayMode = false;
    this.rootUserVisible = true;

    this._bindCollapse();
    this._bindPresets();
    this._bindFloorExplorer();
    this._bindLayers();
    this._bindQuality();
    this._bindStats();
  }

  _bindCollapse() {
    const panel = document.getElementById('hud-panel');
    const btn = document.getElementById('toggle-hud-btn');
    btn?.addEventListener('click', () => {
      const collapsed = panel.classList.toggle('collapsed');
      btn.textContent = collapsed ? '+' : '−';
    });
  }

  setCutawayMode(enabled) {
    this.cutawayMode = Boolean(enabled);
    const toggle = document.getElementById('parking-cutaway-toggle');
    if (toggle) toggle.checked = this.cutawayMode;

    if (this.tower.layers.siteGround) {
      this.tower.layers.siteGround.visible = !this.cutawayMode;
    }
    const activeFloor = this.walkController.active
      ? this.walkController.currentFloor
      : null;
    this.tower.parkingSystem?.updateParkingVisibility(
      this.sceneManager.camera.position,
      activeFloor,
      this.cutawayMode,
    );
    this.tower.updateAerialUndergroundMask?.(
      this.sceneManager.camera.position,
      activeFloor,
      this.cutawayMode,
      this.rootUserVisible,
    );
  }

  _bindPresets() {
    const buttons = document.querySelectorAll('.preset-btn');
    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.preset;
        const preset = this.tower.presets[key];
        if (!preset) return;

        if (this.walkController.active) {
          this.walkController.exit();
        }
        if (key === 'parking') {
          this.setCutawayMode(true);
        } else if (this.cutawayMode && key !== 'parking') {
          this.setCutawayMode(false);
        }
        buttons.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.sceneManager.flyTo(preset.position, preset.target, 0.95);
      });
    });
  }

  syncFloorDisplay(fl) {
    if (!fl) return;
    this.selectedFloor = fl.floor;

    const slider = document.getElementById('floor-slider');
    const readout = document.getElementById('floor-readout');
    const statFloor = document.getElementById('stat-floor');
    if (slider) slider.value = String(fl.floor);
    if (readout) readout.textContent = `${fl.label} · ${fl.y.toFixed(1)}m (${fl.note})`;
    if (statFloor) statFloor.textContent = fl.label;
  }

  _focusDroneOnFloor(fl) {
    if (!fl) return;
    if (fl.floor <= -3) {
      this.setCutawayMode(true);
      this.sceneManager.flyTo(new THREE.Vector3(165, 14, 185), new THREE.Vector3(0, fl.y + 2, 0), 0.75);
      return;
    }
    if (fl.floor <= -1) {
      this.setCutawayMode(false);
      this.sceneManager.flyTo(new THREE.Vector3(175, 10, 185), new THREE.Vector3(0, fl.y + 3, 0), 0.75);
      return;
    }
    if (this.cutawayMode) this.setCutawayMode(false);

    if (this.selectedZone === 'office' && fl.floor <= 6) {
      this.sceneManager.flyTo(new THREE.Vector3(-205, 28, 45), new THREE.Vector3(-148, 6, 0), 0.75);
      return;
    }
    if (this.selectedZone === 'sky140' && fl.floor <= 6) {
      this.sceneManager.flyTo(new THREE.Vector3(48, 30, -205), new THREE.Vector3(0, 8, -148), 0.75);
      return;
    }
    if (this.selectedZone === 'hotel' && fl.floor <= 6) {
      this.sceneManager.flyTo(new THREE.Vector3(205, 28, 45), new THREE.Vector3(148, 6, 0), 0.75);
      return;
    }
    if (fl.floor === 140) {
      this.sceneManager.flyTo(new THREE.Vector3(18, fl.y + 5, 16), new THREE.Vector3(0, fl.y + 2, 0), 0.75);
      return;
    }
    if (fl.floor === 151) {
      this.sceneManager.flyTo(new THREE.Vector3(-24, fl.y + 6.5, 42), new THREE.Vector3(0, fl.y + 2.2, 0), 0.75);
      return;
    }
    if (this.selectedZone === 'mall' && fl.floor <= 6) {
      this.sceneManager.flyTo(new THREE.Vector3(48, fl.y + 10, 56), new THREE.Vector3(0, fl.y + 2, 0), 0.75);
      return;
    }
    const cx = this.selectedZone === 'east' || this.selectedZone === 'hotel' ? fl.eastX : fl.westX;
    this.sceneManager.flyTo(
      new THREE.Vector3(cx + 125, fl.y + 26, 135),
      new THREE.Vector3(cx, fl.y + 2, 0),
      0.75,
    );
  }

  _bindFloorExplorer() {
    const zoneButtons = document.querySelectorAll('.zone-btn');
    zoneButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        zoneButtons.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.selectedZone = btn.dataset.zone;
        if (this.selectedZone === 'parking' && this.selectedFloor > -3) {
          const fl = this.tower.floorMap.get(-3);
          if (fl) this.syncFloorDisplay(fl);
        }
        this.walkController.setZone(this.selectedZone);
        if (!this.walkController.active) {
          this._focusDroneOnFloor(this.tower.floorMap.get(this.selectedFloor));
        }
      });
    });

    const slider = document.getElementById('floor-slider');
    slider?.addEventListener('input', () => {
      let num = parseInt(slider.value, 10);
      if (num === 0) {
        num = this.selectedFloor < 0 ? 1 : -1;
      }
      const fl = this.tower.floorMap.get(num);
      if (!fl) return;
      this.syncFloorDisplay(fl);
      this.tower.updateFloorWindow(
        this.sceneManager.camera.position,
        fl.floor,
        this.sceneManager.getFloorWindowRadius(),
      );
      if (this.walkController.active) {
        this.walkController.goToFloor(fl.floor, { resetPosition: false });
      }
    });

    slider?.addEventListener('change', () => {
      if (!this.walkController.active) {
        this._focusDroneOnFloor(this.tower.floorMap.get(this.selectedFloor));
      }
    });

    document.querySelectorAll('.quick-floor-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const num = parseInt(btn.dataset.floor, 10);
        const fl = this.tower.floorMap.get(num);
        if (!fl) return;
        this.syncFloorDisplay(fl);
        if (this.walkController.active) {
          this.walkController.goToFloor(num, { resetPosition: true });
        } else {
          this._focusDroneOnFloor(fl);
        }
      });
    });

    const walkBtn = document.getElementById('toggle-walk-btn');
    walkBtn?.addEventListener('click', () => {
      if (this.walkController.active) {
        this.walkController.exit();
      } else {
        if (this.cutawayMode) this.setCutawayMode(false);
        this.walkController.enter(this.selectedZone, this.selectedFloor);
      }
    });

    const elevBtn = document.getElementById('board-elev-btn');
    elevBtn?.addEventListener('click', () => {
      if (!this.elevatorController) return;
      if (this.cutawayMode) this.setCutawayMode(false);
      if (!this.walkController.active) {
        this.walkController.enter(this.selectedZone, this.selectedFloor);
      }
      const bank =
        this.selectedZone === 'office'
          ? 'office'
          : this.selectedZone === 'sky140'
            ? 'sky140'
            : this.selectedZone === 'hotel'
              ? 'hotel'
              : 'mall';
      this.elevatorController.board(bank, this.selectedFloor);
    });
  }

  _bindLayers() {
    document.querySelectorAll('input[data-layer]').forEach((checkbox) => {
      checkbox.addEventListener('change', () => {
        const key = checkbox.dataset.layer;
        if (key === 'rootStructures') {
          this.rootUserVisible = checkbox.checked;
        }
        const group = this.tower.layers[key];
        if (group) {
          group.visible = checkbox.checked;
        }
      });
    });

    const cutawayToggle = document.getElementById('parking-cutaway-toggle');
    cutawayToggle?.addEventListener('change', () => {
      this.setCutawayMode(cutawayToggle.checked);
    });

    const unlockToggle = document.getElementById('unlock-highrise-toggle');
    unlockToggle?.addEventListener('change', () => {
      this.elevatorController?.setPreOpeningLock(!unlockToggle.checked);
    });
  }

  _bindQuality() {
    const buttons = document.querySelectorAll('.quality-btn');
    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        buttons.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.sceneManager.applyQuality(btn.dataset.quality);
      });
    });
  }

  _bindStats() {
    const fpsEl = document.getElementById('stat-fps');
    const trisEl = document.getElementById('stat-tris');
    this.sceneManager.setStatsCallback(({ fps, triangles }) => {
      if (fpsEl) fpsEl.textContent = String(fps);
      if (trisEl) trisEl.textContent = triangles.toLocaleString();
    });
  }
}
