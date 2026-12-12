import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { KOREA_CITIES, computePublicSentiment } from './KoreaCities.js';
import { isNorthKorea, latLonToWorld, worldToLatLon } from './KoreaProjection.js';
import { buildKoreaTerrain } from './KoreaTerrainBuilder.js';
import {
  DEPOT_ROLES,
  FACILITY_COSTS,
  buildPlannedLineAnalysis,
  evaluateProposalPublicReaction,
} from './RailPlanner.js';
import { RailSceneRenderer } from './RailSceneRenderer.js';

const container = document.getElementById('rail-canvas-container');
const labelsLayer = document.getElementById('city-labels-layer');
const loadingOverlay = document.getElementById('loading-overlay');
const loadingText = document.getElementById('loading-text');
const toastContainer = document.getElementById('toast-container');

function showToast(msg, level = 'info') {
  if (!toastContainer) return;
  const el = document.createElement('div');
  el.className = `toast ${level}`;
  el.textContent = msg;
  toastContainer.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b1929);
scene.fog = new THREE.FogExp2(0x0b1929, 0.00042);

const camera = new THREE.PerspectiveCamera(
  48,
  window.innerWidth / window.innerHeight,
  0.02,
  8000,
);
camera.position.set(140, 560, 480);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  logarithmicDepthBuffer: true,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI * 0.485;
controls.minDistance = 0.25;
controls.maxDistance = 1800;
controls.target.set(0, 0, 80);

const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.9);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.85);
sunLight.position.set(-280, 460, 260);
scene.add(sunLight);

const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.45);
fillLight.position.set(320, 180, -240);
scene.add(fillLight);

// State
let infiniteMode = false;
let budgetJo = 50.0; // 50조 원
let terrainApi = null;
let flyAnim = null;

let activeTool = 'view'; // 'view' | 'passenger' | 'junction' | 'depot' | 'route'
let autoMode = 'balanced'; // 'cost' | 'balanced' | 'premium' | 'manual'
let defaultSpec = 300;
let stations = [];
let builtLines = [];
let draftStopIds = [];
let segmentSpecOverrides = {};
let draftAnalysis = null;
let selectedSegIdx = -1;
let nextIdSeq = 1;

const railRenderer = new RailSceneRenderer(scene);

// WASD + QE Keyboard Movement
const keysDown = new Set();
window.addEventListener('keydown', (e) => {
  if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
  keysDown.add(e.code);
});
window.addEventListener('keyup', (e) => {
  keysDown.delete(e.code);
});

function flyToWorld(tx, ty, tz, dist = 120) {
  const startPos = camera.position.clone();
  const startTarget = controls.target.clone();
  const endTarget = new THREE.Vector3(tx, ty, tz);
  const endPos = new THREE.Vector3(tx + dist * 0.35, ty + dist * 0.72, tz + dist * 0.75);
  flyAnim = {
    start: performance.now(),
    duration: 750,
    startPos,
    endPos,
    startTarget,
    endTarget,
  };
}

const REGION_PRESETS = {
  peninsula: () => flyToWorld(0, 0, 20, 680),
  capital: () => {
    const p = latLonToWorld(37.48, 127.0);
    flyToWorld(p.x, 1, p.z, 95);
  },
  gangwon: () => {
    const p = latLonToWorld(37.65, 128.45);
    flyToWorld(p.x, 3, p.z, 130);
  },
  yeongnam: () => {
    const p = latLonToWorld(35.5, 128.8);
    flyToWorld(p.x, 2, p.z, 135);
  },
  honam: () => {
    const p = latLonToWorld(34.5, 126.8);
    flyToWorld(p.x, 1, p.z, 195);
  },
  north: () => {
    const p = latLonToWorld(39.4, 126.8);
    flyToWorld(p.x, 3, p.z, 280);
  },
};

// City markers + DOM labels
const cityGroup = new THREE.Group();
cityGroup.name = 'KoreaCityMarkers';
scene.add(cityGroup);

const cityEntries = [];
const stemGeo = new THREE.CylinderGeometry(0.18, 0.18, 1, 8);
const headGeo = new THREE.SphereGeometry(0.85, 14, 14);

for (const city of KOREA_CITIES) {
  const pin = new THREE.Group();
  const stem = new THREE.Mesh(
    stemGeo,
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 }),
  );
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 0.45,
    roughness: 0.25,
  });
  const head = new THREE.Mesh(headGeo, headMat);
  stem.position.y = 2.0;
  stem.scale.y = 4.0;
  head.position.y = 4.3;
  pin.add(stem, head);
  cityGroup.add(pin);

  const labelEl = document.createElement('div');
  labelEl.className = 'city-label';
  const nameSpan = document.createElement('span');
  const petSpan = document.createElement('span');
  labelEl.append(nameSpan, petSpan);
  labelsLayer.appendChild(labelEl);

  cityEntries.push({ city, pin, headMat, labelEl, nameSpan, petSpan });
}

function updateCityPinsAndLabels() {
  if (!terrainApi) return;
  const yScale = terrainApi.getExaggeration() / 1000;
  const camDist = camera.position.distanceTo(controls.target);
  const pinScale = THREE.MathUtils.clamp(camDist / 260, 0.22, 2.2);

  const proj = new THREE.Vector3();
  const w = window.innerWidth;
  const h = window.innerHeight;

  for (const entry of cityEntries) {
    const { city, pin, headMat, labelEl, nameSpan, petSpan } = entry;
    const active = infiniteMode || city.region === 'south';
    pin.visible = active;

    if (!active) {
      labelEl.style.display = 'none';
      continue;
    }

    const colHex = city.hasStation
      ? 0x22c55e
      : city.petition >= 85
        ? 0xef4444
        : city.petition >= 65
          ? 0xf59e0b
          : 0x22c55e;
    headMat.color.setHex(colHex);
    headMat.emissive.setHex(colHex);

    nameSpan.textContent = city.name;
    petSpan.className = `pet-tag ${city.hasStation ? 'pet-ok' : city.petition >= 85 ? 'pet-high' : city.petition >= 65 ? 'pet-mid' : 'pet-ok'}`;
    petSpan.textContent = city.hasStation ? '역 완공' : `${city.petition}%`;

    const elev = Math.max(0, terrainApi.getElevationMeters(city.lat, city.lon));
    const groundY = elev * yScale;
    pin.position.set(city.x, groundY, city.z);
    pin.scale.setScalar(pinScale);

    proj.set(city.x, groundY + 5.2 * pinScale, city.z).project(camera);
    if (proj.z > 1 || proj.z < -1) {
      labelEl.style.display = 'none';
      continue;
    }

    const sx = (proj.x * 0.5 + 0.5) * w;
    const sy = (-proj.y * 0.5 + 0.5) * h;

    const hideByZoom = camDist > 520 && city.pop < 0.85;
    if (hideByZoom || sx < -40 || sx > w + 40 || sy < -20 || sy > h + 20) {
      labelEl.style.display = 'none';
      continue;
    }

    labelEl.style.display = 'inline-flex';
    labelEl.style.left = `${sx}px`;
    labelEl.style.top = `${sy}px`;
  }
}

function getDraftStops() {
  const map = new Map(stations.map((s) => [s.id, s]));
  return draftStopIds.map((id) => map.get(id)).filter(Boolean);
}

function recomputeDraftRoute() {
  if (!terrainApi) return;
  const stops = getDraftStops();
  railRenderer.renderStations(stations, terrainApi, draftStopIds);

  const draftStopsText = document.getElementById('draft-stops-text');
  const draftMetrics = document.getElementById('draft-metrics');
  const proposalBox = document.getElementById('proposal-feedback');
  proposalBox?.classList.add('hidden');

  if (stops.length === 0) {
    if (draftStopsText) draftStopsText.textContent = '역/시설을 2개 이상 클릭해 주세요.';
    draftMetrics?.classList.add('hidden');
    draftAnalysis = null;
    railRenderer.renderPreview(null, terrainApi);
    return;
  }

  if (draftStopsText) {
    draftStopsText.textContent = stops
      .map((s) => (s.type === 'junction' ? `${s.name}(분기)` : s.name))
      .join(' → ');
  }

  if (stops.length < 2) {
    draftMetrics?.classList.add('hidden');
    draftAnalysis = null;
    railRenderer.renderPreview(null, terrainApi);
    return;
  }

  draftAnalysis = buildPlannedLineAnalysis({
    stops,
    autoMode,
    segmentSpecs: segmentSpecOverrides,
    defaultSpec,
    terrainApi,
    infiniteMode,
  });

  railRenderer.renderPreview(draftAnalysis, terrainApi, selectedSegIdx);
  draftMetrics?.classList.remove('hidden');

  document.getElementById('m-ground').textContent = `지상 ${draftAnalysis.groundKm.toFixed(1)}km`;
  document.getElementById('m-bridge').textContent = `교량 ${draftAnalysis.bridgeKm.toFixed(1)}km`;
  document.getElementById('m-tunnel').textContent = `터널 ${draftAnalysis.tunnelKm.toFixed(1)}km`;
  document.getElementById('m-speed').textContent = `표정속도 ${Math.round(draftAnalysis.scheduledSpeedKmh)}km/h`;
  document.getElementById('m-cost').textContent = infiniteMode
    ? '무한 모드 (₩0)'
    : `예상 ₩${draftAnalysis.totalCostJo.toFixed(2)}조`;

  const warnEl = document.getElementById('local-warning');
  if (warnEl) {
    if (draftAnalysis.localTrainWarning) {
      warnEl.classList.remove('hidden');
      warnEl.textContent = `⚠️ 완행화 주의: 평균 역 간격(${draftAnalysis.avgStopSpacingKm.toFixed(1)}km)이 좁아 고속철도 효율이 떨어집니다.`;
    } else {
      warnEl.classList.add('hidden');
    }
  }

  const segList = document.getElementById('segment-list');
  if (segList) {
    segList.innerHTML = '';
    for (const seg of draftAnalysis.segments) {
      const li = document.createElement('li');
      li.className = 'segment-item';

      const label = document.createElement('span');
      label.textContent = `${seg.fromName}→${seg.toName} (${seg.lengthKm.toFixed(0)}km)`;

      const sel = document.createElement('select');
      for (const sp of [100, 200, 300, 400]) {
        const opt = document.createElement('option');
        opt.value = String(sp);
        opt.textContent = `${sp} km/h`;
        if (seg.specSpeed === sp) opt.selected = true;
        sel.appendChild(opt);
      }
      sel.addEventListener('change', () => {
        segmentSpecOverrides[seg.index] = parseInt(sel.value, 10);
        selectedSegIdx = seg.index;
        recomputeDraftRoute();
      });

      li.append(label, sel);
      segList.appendChild(li);
    }
  }
}

function refreshHud() {
  const budgetEl = document.getElementById('budget-value');
  const sentimentEl = document.getElementById('sentiment-value');
  const scopeNote = document.getElementById('mode-scope-note');
  const petitionList = document.getElementById('petition-list');

  if (budgetEl) {
    budgetEl.textContent = infiniteMode ? '∞ 무한 모드' : `₩${budgetJo.toFixed(2)}조`;
  }
  if (sentimentEl) {
    const sent = computePublicSentiment(KOREA_CITIES, infiniteMode);
    sentimentEl.textContent = `${sent}%`;
  }
  if (scopeNote) {
    scopeNote.textContent = infiniteMode
      ? '무한 모드: 한반도 전체 개방 · 재정 제한 없음'
      : '일반 모드: 대한민국(남한) 개방 (북한은 무한 모드에서 개방)';
  }

  if (petitionList) {
    petitionList.innerHTML = '';
    const visibleCities = KOREA_CITIES.filter(
      (c) => infiniteMode || c.region === 'south',
    ).sort((a, b) => b.petition - a.petition);

    for (const city of visibleCities) {
      const li = document.createElement('li');
      li.className = 'petition-item';

      const left = document.createElement('div');
      left.className = 'petition-left';

      const nameEl = document.createElement('span');
      nameEl.className = 'petition-city';
      nameEl.textContent = `${city.name}${city.region === 'north' ? ' (북한)' : ''}`;

      const areaEl = document.createElement('span');
      areaEl.className = 'petition-pop';
      areaEl.textContent = city.area;

      left.append(nameEl, areaEl);

      const scoreEl = document.createElement('span');
      scoreEl.className = `petition-score ${city.hasStation ? 'ok' : city.petition >= 85 ? 'high' : 'mid'}`;
      scoreEl.textContent = city.hasStation ? '완공' : `요청 ${city.petition}%`;

      li.append(left, scoreEl);
      li.addEventListener('click', () => {
        if (!terrainApi) return;
        const elev = Math.max(0, terrainApi.getElevationMeters(city.lat, city.lon));
        const y = elev * (terrainApi.getExaggeration() / 1000);
        flyToWorld(city.x, y, city.z, 52);
      });
      petitionList.appendChild(li);
    }
  }
}

// Tool & Mode bindings
const toolGuideMap = {
  view: '자유롭게 지형을 둘러보세요. (WASD / Q·E 이동)',
  passenger: '지도를 클릭해 여객역을 세우세요. (가까운 도시 근처 클릭 시 자동 연결)',
  junction: '지선이 갈라질 위치에 분기점(여객 미취급 역)을 세우세요.',
  depot: '열차 보관·정비용 차량사업소 위치를 클릭해 세우세요.',
  route: '배치한 역·분기점·차량사업소를 순서대로 클릭해 노선을 잇습니다.',
};

document.querySelectorAll('.tool-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tool-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    activeTool = btn.dataset.tool;
    document.getElementById('tool-guide').textContent = toolGuideMap[activeTool] || '';
    document
      .getElementById('depot-role-box')
      ?.classList.toggle('hidden', activeTool !== 'depot');
  });
});

document.querySelectorAll('.auto-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.auto-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    autoMode = btn.dataset.automode;
    segmentSpecOverrides = {};
    document
      .getElementById('manual-spec-row')
      ?.classList.toggle('hidden', autoMode !== 'manual');
    recomputeDraftRoute();
  });
});

document.querySelectorAll('.spec-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.spec-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    defaultSpec = parseInt(btn.dataset.spec, 10);
    segmentSpecOverrides = {};
    recomputeDraftRoute();
  });
});

document.getElementById('clear-draft-btn')?.addEventListener('click', () => {
  draftStopIds = [];
  segmentSpecOverrides = {};
  selectedSegIdx = -1;
  recomputeDraftRoute();
});

document.getElementById('announce-btn')?.addEventListener('click', () => {
  if (!draftAnalysis) return;
  const stops = getDraftStops();
  const evalRes = evaluateProposalPublicReaction(
    draftAnalysis,
    stops,
    KOREA_CITIES,
    infiniteMode,
  );
  const box = document.getElementById('proposal-feedback');
  const deltaEl = document.getElementById('proposal-delta');
  const listEl = document.getElementById('proposal-reactions');
  box?.classList.remove('hidden');

  if (deltaEl) {
    const sign = evalRes.delta >= 0 ? '+' : '';
    deltaEl.textContent = `민심 ${evalRes.beforeSentiment}% → ${evalRes.projectedSentiment}% (${sign}${evalRes.delta}%)`;
  }
  if (listEl) {
    listEl.innerHTML = '';
    for (const r of evalRes.reactions) {
      const li = document.createElement('li');
      li.textContent = r.text;
      listEl.appendChild(li);
    }
  }
});

document.getElementById('build-btn')?.addEventListener('click', () => {
  if (!draftAnalysis) return;
  const cost = draftAnalysis.totalCostJo;
  if (!infiniteMode && budgetJo < cost) {
    showToast(`재정이 부족합니다. (필요 ₩${cost.toFixed(2)}조 / 보유 ₩${budgetJo.toFixed(2)}조)`, 'error');
    return;
  }

  if (!infiniteMode) {
    budgetJo = Math.max(0, budgetJo - cost);
  }

  const stops = getDraftStops();
  const evalRes = evaluateProposalPublicReaction(
    draftAnalysis,
    stops,
    KOREA_CITIES,
    infiniteMode,
  );
  for (const cid of evalRes.servedCityIds) {
    const city = KOREA_CITIES.find((c) => c.id === cid);
    if (city) {
      city.hasStation = true;
      city.petition = Math.max(8, city.petition - 55);
    }
  }

  builtLines.push({
    id: `line-${nextIdSeq++}`,
    stopIds: [...draftStopIds],
    analysis: draftAnalysis,
  });

  draftStopIds = [];
  segmentSpecOverrides = {};
  selectedSegIdx = -1;
  railRenderer.renderBuiltLines(builtLines, terrainApi);
  recomputeDraftRoute();
  refreshHud();
  showToast('고속철도 노선 착공 및 개통 완료!');
});

// Mode switching
const modeStdBtn = document.getElementById('mode-standard-btn');
const modeInfBtn = document.getElementById('mode-infinite-btn');

const setMode = (isInfinite) => {
  infiniteMode = isInfinite;
  modeStdBtn?.classList.toggle('active', !isInfinite);
  modeInfBtn?.classList.toggle('active', isInfinite);
  terrainApi?.applyTerrainVisuals(terrainApi.getExaggeration(), infiniteMode, false);
  refreshHud();
};

modeStdBtn?.addEventListener('click', () => setMode(false));
modeInfBtn?.addEventListener('click', () => setMode(true));

const exagSlider = document.getElementById('exag-slider');
const exagValue = document.getElementById('exag-value');
exagSlider?.addEventListener('input', () => {
  const val = parseFloat(exagSlider.value);
  if (exagValue) exagValue.textContent = `${val.toFixed(1)}x`;
  terrainApi?.applyTerrainVisuals(val, infiniteMode, false);
  if (terrainApi) {
    railRenderer.renderStations(stations, terrainApi, draftStopIds);
    railRenderer.renderBuiltLines(builtLines, terrainApi);
    if (draftAnalysis) railRenderer.renderPreview(draftAnalysis, terrainApi, selectedSegIdx);
  }
});

document.querySelectorAll('.preset-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.preset-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const key = btn.dataset.region;
    if (key === 'north' && !infiniteMode) setMode(true);
    REGION_PRESETS[key]?.();
  });
});

// Canvas Click: Place facilities or connect route stops
const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();
const hoverCoordsEl = document.getElementById('hover-coords');
const hoverElevEl = document.getElementById('hover-elev');
const hoverZoneEl = document.getElementById('hover-zone');

let downPos = null;
renderer.domElement.addEventListener('pointerdown', (e) => {
  if (e.button === 0) downPos = { x: e.clientX, y: e.clientY };
});

renderer.domElement.addEventListener('pointerup', (e) => {
  if (e.button !== 0 || !downPos || !terrainApi || activeTool === 'view') return;
  if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 5) return;

  const rect = renderer.domElement.getBoundingClientRect();
  pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointerNdc, camera);

  if (activeTool === 'route') {
    // Check nearest station to ray hit on terrain
    const hits = raycaster.intersectObject(terrainApi.terrainMesh, false);
    if (hits.length === 0) return;
    const pt = hits[0].point;

    let nearest = null;
    let bestD = 18;
    for (const st of stations) {
      const d = Math.hypot(st.x - pt.x, st.z - pt.z);
      if (d < bestD) {
        bestD = d;
        nearest = st;
      }
    }
    if (!nearest) {
      showToast('먼저 배치된 역·분기점·차량사업소 근처를 클릭해 주세요.', 'warn');
      return;
    }
    if (draftStopIds[draftStopIds.length - 1] === nearest.id) return;
    draftStopIds.push(nearest.id);
    recomputeDraftRoute();
    return;
  }

  // Place passenger station, junction, or depot
  const hits = raycaster.intersectObject(terrainApi.terrainMesh, false);
  if (hits.length === 0) return;
  const pt = hits[0].point;
  const { lat, lon } = worldToLatLon(pt.x, pt.z);
  const elev = terrainApi.getElevationMeters(lat, lon);

  if (elev <= -5) {
    showToast('바다 위에는 역이나 사업소를 바로 지을 수 없습니다.', 'warn');
    return;
  }
  if (!infiniteMode && isNorthKorea(lat, lon)) {
    showToast('일반 모드에서는 남한 지역에만 건설할 수 있습니다. (무한 모드에서 한반도 전체 개방)', 'warn');
    return;
  }

  let cost = FACILITY_COSTS[activeTool] ?? 0.15;
  let depotRole = null;
  let labelName = '';

  if (activeTool === 'passenger') {
    let nearCity = null;
    let bestD = 16;
    for (const c of KOREA_CITIES) {
      if (!infiniteMode && c.region === 'north') continue;
      const d = Math.hypot(c.x - pt.x, c.z - pt.z);
      if (d < bestD) {
        bestD = d;
        nearCity = c;
      }
    }
    labelName = nearCity ? `${nearCity.name}역` : `신설역 #${nextIdSeq}`;
  } else if (activeTool === 'junction') {
    labelName = `분기점 #${nextIdSeq}`;
  } else if (activeTool === 'depot') {
    depotRole = document.getElementById('depot-role-select')?.value || 'comprehensive';
    const roleInfo = DEPOT_ROLES[depotRole];
    cost = roleInfo.cost;
    labelName = `차량사업소 #${nextIdSeq}`;
  }

  if (!infiniteMode && budgetJo < cost) {
    showToast(`건설 자금이 부족합니다. (필요 ₩${(cost * 10000).toFixed(0)}억)`, 'error');
    return;
  }

  if (!infiniteMode) budgetJo = Math.max(0, budgetJo - cost);

  const st = {
    id: `st-${nextIdSeq++}`,
    type: activeTool,
    depotRole,
    name: labelName,
    x: pt.x,
    z: pt.z,
  };
  stations.push(st);
  railRenderer.renderStations(stations, terrainApi, draftStopIds);
  refreshHud();
  showToast(`${labelName} 배치 완료!`);
});

renderer.domElement.addEventListener('pointermove', (e) => {
  if (!terrainApi) return;
  const rect = renderer.domElement.getBoundingClientRect();
  pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointerNdc, camera);
  const hits = raycaster.intersectObject(terrainApi.terrainMesh, false);
  if (hits.length === 0) return;

  const pt = hits[0].point;
  const { lat, lon } = worldToLatLon(pt.x, pt.z);
  const elev = terrainApi.getElevationMeters(lat, lon);

  if (hoverCoordsEl) {
    hoverCoordsEl.textContent = `위도 ${lat.toFixed(2)}°N · 경도 ${lon.toFixed(2)}°E`;
  }
  if (hoverElevEl) {
    hoverElevEl.textContent =
      elev <= 0 ? `해저 ${Math.round(elev)}m` : `해발 ${Math.round(elev).toLocaleString()}m`;
  }
  if (hoverZoneEl) {
    hoverZoneEl.textContent =
      elev <= 0
        ? '해상'
        : isNorthKorea(lat, lon)
          ? infiniteMode
            ? '북한 지역 (개방됨)'
            : '북한 지역 (무한 모드 전용)'
          : '대한민국';
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  if (flyAnim) {
    const t = Math.min(1, (now - flyAnim.start) / flyAnim.duration);
    const ease = 1 - (1 - t) ** 3;
    camera.position.lerpVectors(flyAnim.startPos, flyAnim.endPos, ease);
    controls.target.lerpVectors(flyAnim.startTarget, flyAnim.endTarget, ease);
    if (t >= 1) flyAnim = null;
  }

  const dist = camera.position.distanceTo(controls.target);

  // WASD / Q·E keyboard free movement
  if (keysDown.size > 0) {
    const speedBoost = keysDown.has('ShiftLeft') || keysDown.has('ShiftRight') ? 2.2 : 1.0;
    const moveSpeed = Math.max(0.4, dist * 0.55) * speedBoost * dt;

    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward);
    forward.y = 0;
    if (forward.lengthSq() > 1e-6) forward.normalize();

    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
    const delta = new THREE.Vector3();

    if (keysDown.has('KeyW') || keysDown.has('ArrowUp')) delta.addScaledVector(forward, moveSpeed);
    if (keysDown.has('KeyS') || keysDown.has('ArrowDown')) delta.addScaledVector(forward, -moveSpeed);
    if (keysDown.has('KeyD') || keysDown.has('ArrowRight')) delta.addScaledVector(right, moveSpeed);
    if (keysDown.has('KeyA') || keysDown.has('ArrowLeft')) delta.addScaledVector(right, -moveSpeed);
    if (keysDown.has('KeyE')) delta.y += moveSpeed * 0.7;
    if (keysDown.has('KeyQ')) delta.y -= moveSpeed * 0.7;

    if (delta.lengthSq() > 0) {
      flyAnim = null;
      camera.position.add(delta);
      controls.target.add(delta);
      camera.position.y = Math.max(0.3, camera.position.y);
      controls.target.y = Math.max(-2, controls.target.y);
    }
  }

  controls.zoomSpeed = dist < 15 ? 0.65 : dist < 120 ? 0.9 : 1.15;
  controls.update();

  updateCityPinsAndLabels();
  renderer.render(scene, camera);
}

(async () => {
  try {
    terrainApi = await buildKoreaTerrain(scene, (done, total) => {
      if (loadingText) {
        loadingText.textContent = `실제 한반도 지형 고도 데이터(DEM)를 불러오는 중... (${done}/${total})`;
      }
    });
    refreshHud();
    loadingOverlay?.classList.add('hidden');
    requestAnimationFrame(animate);
  } catch (err) {
    if (loadingText) {
      loadingText.textContent = `지형 데이터를 불러오지 못했습니다: ${err?.message || err}`;
    }
  }
})();
