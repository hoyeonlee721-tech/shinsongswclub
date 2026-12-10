import * as THREE from 'three';
import { updateBuildingLodDistances } from '../builders/BuildingBuilder.js';

/**
 * Binds HUD controls (camera presets, walk mode, layer toggles, satellite opacity, quality, stats).
 */
export class HudController {
  constructor(sceneManager, district, walkController = null) {
    this.sceneManager = sceneManager;
    this.district = district;
    this.walkController = walkController;

    this.sceneManager.onQualityChange = (preset) => {
      updateBuildingLodDistances(this.district.layers.buildings, preset.lodDistance);
    };

    this._populateSpecs();
    this._bindCollapse();
    this._bindCameraPresets();
    this._bindWalkMode();
    this._bindLayers();
    this._bindOsm();
    this._bindDevMode();
    this._bindQuality();
    this._bindStats();
  }

  _populateSpecs() {
    const { meta } = this.district;
    document.getElementById('district-title').textContent = meta.name;
    document.getElementById('spec-area').textContent = `${meta.areaSqm.toLocaleString()} m²`;
    document.getElementById('spec-perimeter').textContent = `${meta.perimeterM.toLocaleString()} m`;
    document.getElementById('spec-footprint').textContent = `${meta.parcelLengthM} × ${meta.parcelDepthM} m`;
  }

  _bindCollapse() {
    const panel = document.getElementById('hud-panel');
    const btn = document.getElementById('toggle-hud-btn');
    btn.addEventListener('click', () => {
      const collapsed = panel.classList.toggle('collapsed');
      btn.textContent = collapsed ? '+' : '−';
    });
  }

  _bindCameraPresets() {
    const buttons = document.querySelectorAll('.preset-btn');
    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.preset;
        const preset = this.district.presets[key];
        if (!preset) return;

        if (this.walkController?.active) {
          this.walkController.disable();
          this._syncWalkToggleBtn(false);
        }

        buttons.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.sceneManager.flyTo(preset.position, preset.target);
      });
    });
  }

  _syncWalkToggleBtn(isActive) {
    const walkBtn = document.getElementById('walk-mode-btn');
    if (!walkBtn) return;
    walkBtn.classList.toggle('active', isActive);
    walkBtn.textContent = isActive
      ? '🛰️ 조감(드론) 모드로 돌아가기'
      : '🚶 1인칭 도보 모드 시작 (1.65m)';
  }

  _bindWalkMode() {
    const walkBtn = document.getElementById('walk-mode-btn');
    const spawnBtns = document.querySelectorAll('.spawn-btn');
    if (!walkBtn || !this.walkController) return;

    walkBtn.addEventListener('click', () => {
      if (this.walkController.active) {
        this.walkController.disable();
        this._syncWalkToggleBtn(false);
      } else {
        this.walkController.enable('unit-1502');
        this._syncWalkToggleBtn(true);
      }
    });

    spawnBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!this.walkController.active) {
          this.walkController.enable(btn.dataset.spawn);
          this._syncWalkToggleBtn(true);
        } else {
          this.walkController.spawnAt(btn.dataset.spawn);
        }
      });
    });
  }

  _bindLayers() {
    const checkboxes = document.querySelectorAll('input[data-layer]');
    checkboxes.forEach((cb) => {
      cb.addEventListener('change', () => {
        const layer = this.district.layers[cb.dataset.layer];
        if (layer) layer.visible = cb.checked;
      });
    });

    const slider = document.getElementById('satellite-opacity');
    const label = document.getElementById('satellite-opacity-val');
    slider.addEventListener('input', () => {
      const pct = Number(slider.value);
      label.textContent = `${pct}%`;
      this.district.satelliteMaterial.opacity = pct / 100;
    });
  }

  _bindOsm() {
    const btn = document.getElementById('load-osm-btn');
    const status = document.getElementById('osm-status');
    const credit = document.getElementById('osm-credit');
    if (!btn || !this.district.osmLoader) return;

    const loadOsm = async (forceRefresh = false) => {
      btn.disabled = true;
      status.textContent = forceRefresh
        ? 'OpenStreetMap 최신 데이터 불러오는 중...'
        : 'OSM 1,100m 자동 불러오는 중...';
      try {
        const { bldgCount, roadCount, fromCache } = await this.district.osmLoader.loadAroundOrigin(1100, {
          forceRefresh,
        });
        const cullDist = this.sceneManager.getOsmCullDistance ? this.sceneManager.getOsmCullDistance() : 950;
        this.district.osmLoader.updateCulling(this.sceneManager.camera.position, cullDist);
        const srcTag = fromCache ? '캐시' : '실시간';
        status.textContent = `로드 완료 (${srcTag}): 주변 건물 ${bldgCount}개 · 도로 ${roadCount}개`;
        if (credit) credit.classList.add('visible');
      } catch (err) {
        status.textContent = `불러오기 실패: ${err.message}`;
      } finally {
        btn.disabled = false;
      }
    };

    btn.addEventListener('click', () => loadOsm(true));
    loadOsm(false);
  }

  _bindDevMode() {
    const toggle = document.getElementById('dev-mode-toggle');
    const inspector = document.getElementById('dev-inspector');
    const body = document.getElementById('dev-info-body');
    const copyBtn = document.getElementById('dev-copy-btn');
    if (!toggle || !inspector || !body || !copyBtn) return;

    let devEnabled = false;
    let lastCodeText = '';
    let downPos = null;
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    toggle.addEventListener('change', () => {
      devEnabled = toggle.checked;
      inspector.classList.toggle('visible', devEnabled);
    });

    copyBtn.addEventListener('click', async () => {
      if (!lastCodeText) return;
      try {
        await navigator.clipboard.writeText(lastCodeText);
        copyBtn.textContent = '복사됨 ✓';
        setTimeout(() => {
          copyBtn.textContent = '코드 복사';
        }, 1200);
      } catch {
        // Ignore clipboard errors
      }
    });

    const dom = this.sceneManager.renderer.domElement;
    dom.addEventListener('pointerdown', (e) => {
      if (!devEnabled || e.button !== 0) return;
      downPos = { x: e.clientX, y: e.clientY };
    });

    dom.addEventListener('pointerup', (e) => {
      if (!devEnabled || !downPos || e.button !== 0) return;
      const moved = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      downPos = null;
      if (moved > 5) return;

      const rect = dom.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, this.sceneManager.camera);

      const targets = [this.district.layers.osm, this.district.layers.buildings, this.district.layers.school, this.district.layers.surroundings].filter(Boolean);
      const hits = raycaster.intersectObjects(targets, true);
      if (hits.length === 0) return;

      let devInfo = null;
      let fallbackName = hits[0].object.name || 'building';
      let cur = hits[0].object;
      while (cur) {
        if (cur.userData && cur.userData.devInfo) {
          devInfo = cur.userData.devInfo;
          break;
        }
        if (!fallbackName && cur.name) fallbackName = cur.name;
        cur = cur.parent;
      }

      if (devInfo) {
        lastCodeText = `${devInfo.code} (${devInfo.name}, pLocal: ${devInfo.pLocalX}, ${devInfo.pLocalZ}, ${devInfo.heightM}m)`;
        body.innerHTML = `
          <div><strong>코드:</strong> <code>${devInfo.code}</code></div>
          <div><strong>이름/유형:</strong> ${devInfo.name}</div>
          <div><strong>좌표:</strong> pLocal (${devInfo.pLocalX}, ${devInfo.pLocalZ})</div>
          <div><strong>높이:</strong> ${devInfo.heightM}m (${devInfo.floors}F)</div>
        `;
      } else {
        const pt = hits[0].point;
        const pLoc = this.district.osmLoader ? this.district.osmLoader.worldToParcelLocal(pt.x, pt.z) : { x: pt.x, z: pt.z };
        const px = Math.round(pLoc.x * 10) / 10;
        const pz = Math.round(pLoc.z * 10) / 10;
        lastCodeText = `${fallbackName} (pLocal: ${px}, ${pz})`;
        body.innerHTML = `
          <div><strong>코드:</strong> <code>${fallbackName}</code></div>
          <div><strong>좌표:</strong> pLocal (${px}, ${pz})</div>
        `;
      }
      copyBtn.disabled = false;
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
    const callsEl = document.getElementById('stat-calls');
    const trisEl = document.getElementById('stat-tris');

    this.sceneManager.setStatsCallback(({ fps, calls, triangles }) => {
      fpsEl.textContent = `${fps}`;
      callsEl.textContent = `${calls}`;
      trisEl.textContent = triangles > 999 ? `${(triangles / 1000).toFixed(1)}k` : `${triangles}`;
    });
  }
}
