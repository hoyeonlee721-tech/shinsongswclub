import * as THREE from 'three';
import { findRoadBlockAt } from '../builders/RoadBlockAnalyzer.js';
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
    const dock = document.getElementById('hud-dock');
    const btn = document.getElementById('toggle-hud-btn');
    const popovers = document.querySelectorAll('.dock-popover');
    const triggers = document.querySelectorAll('.dock-trigger');
    if (!dock || !btn) return;

    const closePopovers = () => {
      popovers.forEach((p) => p.classList.remove('open'));
      triggers.forEach((t) => t.classList.remove('active'));
    };

    triggers.forEach((trigger) => {
      trigger.addEventListener('click', (e) => {
        e.stopPropagation();
        const targetId = trigger.dataset.popover;
        const target = targetId ? document.getElementById(targetId) : null;
        if (!target) return;
        const wasOpen = target.classList.contains('open');
        closePopovers();
        if (!wasOpen) {
          target.classList.add('open');
          trigger.classList.add('active');
        }
      });
    });

    popovers.forEach((p) => {
      p.addEventListener('click', (e) => e.stopPropagation());
    });

    document.addEventListener('click', () => closePopovers());
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closePopovers();
    });

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      closePopovers();
      const collapsed = dock.classList.toggle('collapsed');
      btn.textContent = collapsed ? '메뉴 ▴' : '▾';
      btn.title = collapsed ? '하단 바 펼치기' : '하단 바 접기';
    });
  }

  _bindCameraPresets() {
    const buttons = document.querySelectorAll('.preset-btn, .dock-preset-quick');
    const syncActive = (key) => {
      buttons.forEach((b) => b.classList.toggle('active', b.dataset.preset === key));
    };

    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.preset;
        const preset = this.district.presets[key];
        if (!preset) return;

        if (this.walkController?.active) {
          this.walkController.disable();
          this._syncWalkToggleBtn(false);
        }

        syncActive(key);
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
        this._refreshDevBlocks?.();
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
    const searchForm = document.getElementById('dev-code-search-form');
    const searchInput = document.getElementById('dev-code-search-input');
    const scanBlocksBtn = document.getElementById('dev-scan-blocks-btn');
    const blocksPanel = document.getElementById('dev-blocks-panel');
    if (!toggle || !inspector || !body || !copyBtn) return;

    let devEnabled = false;
    let blocksVisible = false;
    let selectedBlockCode = null;
    let lastCodeText = '';
    let downPos = null;
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const blocksGroup = new THREE.Group();
    blocksGroup.name = 'DevRoadBlocksOverlay';
    blocksGroup.visible = false;
    this.sceneManager.scene.add(blocksGroup);

    const clearBlocksGroup = () => {
      while (blocksGroup.children.length > 0) {
        const child = blocksGroup.children[0];
        blocksGroup.remove(child);
        if (child.geometry) child.geometry.dispose();
        if (child.material) child.material.dispose();
      }
    };

    const selectBlock = (blk, fly = false, clickedPLocal = null) => {
      selectedBlockCode = blk.code;
      const sampleBldgs = blk.buildings.slice(0, 4).map((b) => b.name).join(', ');
      const roadList = blk.roadNames.slice(0, 4).join(', ') || '-';
      const coordLabel = clickedPLocal
        ? `클릭 (${clickedPLocal.x}, ${clickedPLocal.z}) / 중심 (${blk.pLocal.x}, ${blk.pLocal.z})`
        : `(${blk.pLocal.x}, ${blk.pLocal.z})`;
      lastCodeText = `${blk.code} | ${blk.label} | 면적 ${blk.areaM2}m² | 건물 ${blk.buildingCount}동 | pLocal ${coordLabel} | 도로: ${roadList}`;
      body.innerHTML = `
        <div><strong>단지 코드:</strong> <code>${blk.code}</code></div>
        <div><strong>단지/블록명:</strong> ${blk.label}</div>
        ${clickedPLocal ? `<div><strong>클릭 좌표:</strong> pLocal (${clickedPLocal.x}, ${clickedPLocal.z})</div>` : ''}
        <div><strong>중심 좌표:</strong> pLocal (${blk.pLocal.x}, ${blk.pLocal.z})</div>
        <div><strong>면적 / 둘레:</strong> ${blk.areaM2.toLocaleString()}m² / ${blk.perimeterM}m</div>
        <div><strong>포함 건물:</strong> ${blk.buildingCount}동${sampleBldgs ? ` (${sampleBldgs}${blk.buildingCount > 4 ? '…' : ''})` : ''}</div>
        <div><strong>둘레 도로:</strong> ${roadList}</div>
      `;
      copyBtn.disabled = false;

      if (blocksPanel) {
        blocksPanel.querySelectorAll('.dev-block-item').forEach((el) => {
          const matched = el.dataset.code === blk.code;
          el.classList.toggle('selected', matched);
          if (matched) el.scrollIntoView({ block: 'nearest' });
        });
      }
      blocksGroup.children.forEach((child) => {
        const b = child.userData?.devBlock;
        if (!b || !child.material) return;
        const isSel = b.code === selectedBlockCode;
        if (child.isMesh) {
          child.material.opacity = isSel ? 0.38 : 0.16;
        } else if (child.isLineLoop) {
          child.material.color.setHex(isSel ? 0xfbbf24 : child.userData.baseHex);
        }
      });

      if (fly) {
        const span = Math.max(70, Math.min(220, Math.sqrt(blk.areaM2) * 1.15));
        this.sceneManager.flyTo(
          new THREE.Vector3(blk.centroid.x + span * 0.55, span * 0.95, blk.centroid.z + span * 0.75),
          new THREE.Vector3(blk.centroid.x, 0, blk.centroid.z),
          0.85,
        );
      }
    };

    const renderRoadBlocks = () => {
      clearBlocksGroup();
      const blocks = this.district.osmLoader ? this.district.osmLoader.getRoadBlocks() : [];
      if (!blocksPanel) return;

      if (blocks.length === 0) {
        blocksPanel.innerHTML = '<div class="dev-blocks-summary">감지된 도로 둘러싸인 단지가 없습니다. (OSM 로드 대기 또는 데이터 없음)</div>';
        return;
      }

      lastCodeText = JSON.stringify(
        blocks.map((b) => ({
          code: b.code,
          label: b.label,
          areaM2: b.areaM2,
          perimeterM: b.perimeterM,
          buildingCount: b.buildingCount,
          pLocal: b.pLocal,
          roads: b.roadNames,
        })),
        null,
        2,
      );
      copyBtn.disabled = false;

      blocksPanel.innerHTML = `<div class="dev-blocks-summary">도로로 둘러싸인 단지: 총 ${blocks.length}개 (클릭 시 이동)</div>`;

      blocks.forEach((blk, idx) => {
        const hue = (idx * 0.61803398875) % 1;
        const col = new THREE.Color().setHSL(hue, 0.78, 0.56);
        const baseHex = col.getHex();
        const isSel = blk.code === selectedBlockCode;

        const shape = new THREE.Shape();
        blk.polygon.forEach((pt, i) => {
          if (i === 0) shape.moveTo(pt.x, -pt.z);
          else shape.lineTo(pt.x, -pt.z);
        });
        shape.closePath();

        const padGeo = new THREE.ShapeGeometry(shape);
        const padMat = new THREE.MeshBasicMaterial({
          color: baseHex,
          transparent: true,
          opacity: isSel ? 0.38 : 0.16,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const padMesh = new THREE.Mesh(padGeo, padMat);
        padMesh.rotation.x = -Math.PI / 2;
        padMesh.position.y = 0.55;
        padMesh.userData.devBlock = blk;
        padMesh.userData.baseHex = baseHex;
        blocksGroup.add(padMesh);

        const linePts = blk.polygon.map((pt) => new THREE.Vector3(pt.x, 0.72, pt.z));
        const lineGeo = new THREE.BufferGeometry().setFromPoints(linePts);
        const lineMat = new THREE.LineBasicMaterial({ color: isSel ? 0xfbbf24 : baseHex });
        const lineLoop = new THREE.LineLoop(lineGeo, lineMat);
        lineLoop.userData.devBlock = blk;
        lineLoop.userData.baseHex = baseHex;
        blocksGroup.add(lineLoop);

        const item = document.createElement('button');
        item.type = 'button';
        item.className = `dev-block-item${isSel ? ' selected' : ''}`;
        item.dataset.code = blk.code;
        item.innerHTML = `
          <span class="dev-block-item-title">[${blk.code}] ${blk.label}</span>
          <span class="dev-block-item-meta">${blk.areaM2.toLocaleString()}m² · 건물 ${blk.buildingCount}동 · pLocal(${blk.pLocal.x}, ${blk.pLocal.z})</span>
        `;
        item.addEventListener('click', () => selectBlock(blk, true));
        blocksPanel.appendChild(item);
      });
    };

    this._refreshDevBlocks = () => {
      if (blocksVisible) renderRoadBlocks();
    };

    if (scanBlocksBtn && blocksPanel) {
      scanBlocksBtn.addEventListener('click', () => {
        blocksVisible = !blocksVisible;
        scanBlocksBtn.classList.toggle('active', blocksVisible);
        blocksPanel.classList.toggle('visible', blocksVisible);
        blocksGroup.visible = devEnabled && blocksVisible;
        if (blocksVisible) {
          renderRoadBlocks();
        }
      });
    }

    if (searchForm && searchInput) {
      searchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const q = searchInput.value.trim().toUpperCase();
        searchInput.value = q;
        if (!/^[A-Z]{3}[0-9]{3}$/.test(q)) {
          body.innerHTML = '<div class="dev-info-muted">알파벳 3자리 + 숫자 3자리 형식으로 입력해 주세요. (예: <code>AAA001</code>)</div>';
          return;
        }
        const blocks = this.district.osmLoader ? this.district.osmLoader.getRoadBlocks() : [];
        if (!blocksVisible && scanBlocksBtn && blocksPanel) {
          blocksVisible = true;
          scanBlocksBtn.classList.add('active');
          blocksPanel.classList.add('visible');
          blocksGroup.visible = devEnabled;
          renderRoadBlocks();
        }
        const found = blocks.find((b) => b.code === q);
        if (!found) {
          body.innerHTML = `<div class="dev-info-muted">코드 <code>${q}</code>에 해당하는 단지가 없습니다. (총 ${blocks.length}개)</div>`;
          return;
        }
        selectBlock(found, true);
      });
    }

    toggle.addEventListener('change', () => {
      devEnabled = toggle.checked;
      inspector.classList.toggle('visible', devEnabled);
      blocksGroup.visible = devEnabled && blocksVisible;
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

      const targets = [
        this.district.layers.osm,
        this.district.layers.buildings,
        this.district.layers.school,
        this.district.layers.surroundings,
        this.district.layers.greenery,
        this.district.layers.road,
        this.district.layers.satellite,
        blocksVisible ? blocksGroup : null,
      ].filter(Boolean);
      const hits = raycaster.intersectObjects(targets, true);
      const blocks = this.district.osmLoader ? this.district.osmLoader.getRoadBlocks() : [];

      let hitPoint = hits.length > 0 ? hits[0].point : null;
      if (!hitPoint) {
        const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
        const planeHit = new THREE.Vector3();
        if (raycaster.ray.intersectPlane(groundPlane, planeHit)) {
          hitPoint = planeHit;
        }
      }
      if (!hitPoint) return;

      const blockHit = hits.find((h) => h.object.userData?.devBlock);
      const buildingHit = hits.find((h) => {
        let cur = h.object;
        while (cur) {
          if (cur.userData?.devInfo) return true;
          cur = cur.parent;
        }
        return false;
      });

      if (buildingHit) {
        let devInfo = null;
        let cur = buildingHit.object;
        while (cur) {
          if (cur.userData && cur.userData.devInfo) {
            devInfo = cur.userData.devInfo;
            break;
          }
          cur = cur.parent;
        }
        const blk = findRoadBlockAt(blocks, buildingHit.point.x, buildingHit.point.z);
        if (devInfo) {
          lastCodeText = `${devInfo.code}${blk ? ` [${blk.code}]` : ''} (${devInfo.name}, pLocal: ${devInfo.pLocalX}, ${devInfo.pLocalZ}, ${devInfo.heightM}m)`;
          body.innerHTML = `
            <div><strong>건물 코드:</strong> <code>${devInfo.code}</code></div>
            ${blk ? `<div><strong>소속 단지:</strong> <code>${blk.code}</code> (${blk.label})</div>` : ''}
            <div><strong>이름/유형:</strong> ${devInfo.name}</div>
            <div><strong>좌표:</strong> pLocal (${devInfo.pLocalX}, ${devInfo.pLocalZ})</div>
            <div><strong>높이:</strong> ${devInfo.heightM}m (${devInfo.floors}F)</div>
          `;
          copyBtn.disabled = false;
          return;
        }
      }

      const pt = blockHit ? blockHit.point : hitPoint;
      const pLoc = this.district.osmLoader ? this.district.osmLoader.worldToParcelLocal(pt.x, pt.z) : { x: pt.x, z: pt.z };
      const px = Math.round(pLoc.x * 10) / 10;
      const pz = Math.round(pLoc.z * 10) / 10;

      const matchedBlock = blockHit?.object.userData?.devBlock || findRoadBlockAt(blocks, pt.x, pt.z);
      if (matchedBlock) {
        selectBlock(matchedBlock, false, { x: px, z: pz });
        return;
      }

      lastCodeText = `부지 (구역 외부) | pLocal (${px}, ${pz})`;
      body.innerHTML = `
        <div><strong>구역:</strong> <code>부지 (도로 블록 외부)</code></div>
        <div><strong>클릭 좌표:</strong> pLocal (${px}, ${pz})</div>
      `;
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
    const dockFpsEl = document.getElementById('dock-fps-pill');

    this.sceneManager.setStatsCallback(({ fps, calls, triangles }) => {
      if (fpsEl) fpsEl.textContent = `${fps}`;
      if (dockFpsEl) dockFpsEl.textContent = `${fps}`;
      if (callsEl) callsEl.textContent = `${calls}`;
      if (trisEl) trisEl.textContent = triangles > 999 ? `${(triangles / 1000).toFixed(1)}k` : `${triangles}`;
    });
  }
}
