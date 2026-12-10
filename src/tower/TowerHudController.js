import * as THREE from 'three';

/**
 * Binds HUD interactions for the 151 Incheon Tower simulator:
 * camera presets, floor explorer (-2..151), 1st-person walk, layers, quality, and stats.
 */
export class TowerHudController {
  constructor(sceneManager, tower, walkController) {
    this.sceneManager = sceneManager;
    this.tower = tower;
    this.walkController = walkController;
    this.selectedZone = 'west';
    this.selectedFloor = 1;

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
    if (fl.floor <= -1) {
      this.sceneManager.flyTo(new THREE.Vector3(145, 10, 155), new THREE.Vector3(0, fl.y + 3, 0), 0.75);
      return;
    }
    if (this.selectedZone === 'mall' && fl.floor <= 6) {
      this.sceneManager.flyTo(new THREE.Vector3(125, fl.y + 24, 140), new THREE.Vector3(0, fl.y + 2, 0), 0.75);
      return;
    }
    const cx = this.selectedZone === 'east' ? fl.eastX : fl.westX;
    this.sceneManager.flyTo(
      new THREE.Vector3(cx + 95, fl.y + 22, 115),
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
        this.walkController.enter(this.selectedZone, this.selectedFloor);
      }
    });
  }

  _bindLayers() {
    document.querySelectorAll('input[data-layer]').forEach((checkbox) => {
      checkbox.addEventListener('change', () => {
        const key = checkbox.dataset.layer;
        const group = this.tower.layers[key];
        if (group) {
          group.visible = checkbox.checked;
        }
      });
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
