import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { isNorthKorea, latLonToWorld, worldToLatLon } from './KoreaProjection.js';
import {
  buildBoundaryLineSegments,
  computeOverallSentiment,
  createMunicipalityOverlayCanvas,
  findMunicipalityAt,
  loadKoreaMunicipalities,
  paintMunicipalityOverlay,
  sentimentToHex,
} from './KoreaMunicipalities.js';
import { buildKoreaTerrain } from './KoreaTerrainBuilder.js';
import {
  DEPOT_ROLES,
  FACILITY_COSTS,
  buildPlannedLineAnalysis,
  estimateBuiltLineMetrics,
  evaluateProposalPublicReaction,
} from './RailPlanner.js';
import {
  initFirebaseAuth,
  loadRailSaveFromCloud,
  saveRailToCloud,
  signInWithGoogle,
  signOutGoogle,
} from './RailCloudSave.js';
import { RailSceneRenderer } from './RailSceneRenderer.js';

const container = document.getElementById('rail-canvas-container');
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
let budgetJo = 50.0;
let terrainApi = null;
let municipalities = [];
let selectedMuni = null;
let boundaryGroup = null;
let flyAnim = null;

let activeTool = 'view';
let autoMode = 'balanced';
let defaultSpec = 300;
let stations = [];
let builtLines = [];
let draftStopIds = [];
let segmentSpecOverrides = {};
let draftAnalysis = null;
let selectedSegIdx = -1;
let editingStationId = null;
let selectedLineId = null;
let activeSideTab = 'muni';
let nextIdSeq = 1;
const undoStack = [];

// Cloud Auth & Save state
let currentUser = null;
let suppressAutoSave = true;
let autoSaveTimer = null;
let isSavingCloud = false;

function getDefaultLineName(stopIds) {
  const stMap = new Map(stations.map((s) => [s.id, s]));
  const stops = stopIds.map((id) => stMap.get(id)).filter(Boolean);
  if (stops.length >= 2) {
    const first = stops[0].name.replace(/역$/, '');
    const last = stops[stops.length - 1].name.replace(/역$/, '');
    return `${first}–${last}선`;
  }
  return `고속선 ${builtLines.length + 1}`;
}

function setSaveStatusText(text) {
  const el = document.getElementById('rail-save-status');
  if (el) el.textContent = text;
}

function serializeRailState() {
  return {
    version: 1,
    infiniteMode,
    budgetJo: Number(budgetJo.toFixed(4)),
    nextIdSeq,
    stations: stations.map((s) => ({
      id: s.id,
      name: s.name,
      type: s.type,
      depotRole: s.depotRole || null,
      x: Number(s.x.toFixed(4)),
      z: Number(s.z.toFixed(4)),
      cost: s.cost ?? 0,
    })),
    builtLines: builtLines.map((l) => ({
      id: l.id,
      name: l.name || getDefaultLineName(l.stopIds),
      stopIds: [...l.stopIds],
      segSpecs: l.analysis?.segments?.map((seg) => seg.specSpeed) || null,
    })),
    muniStates: municipalities
      .filter((m) => m.hasStation)
      .map((m) => ({
        id: m.id,
        hasStation: m.hasStation,
        sentiment: m.sentiment,
        petition: m.petition,
      })),
  };
}

function applyRailState(saved) {
  if (!saved || typeof saved !== 'object' || !terrainApi) return;
  suppressAutoSave = true;
  try {
    infiniteMode = Boolean(saved.infiniteMode);
    budgetJo = typeof saved.budgetJo === 'number' ? saved.budgetJo : 50.0;
    nextIdSeq = Math.max(1, Number(saved.nextIdSeq) || 1);

    document
      .getElementById('mode-standard-btn')
      ?.classList.toggle('active', !infiniteMode);
    document
      .getElementById('mode-infinite-btn')
      ?.classList.toggle('active', infiniteMode);

    stations = Array.isArray(saved.stations)
      ? saved.stations.map((s) => ({ ...s }))
      : [];
    const stMap = new Map(stations.map((s) => [s.id, s]));

    builtLines = Array.isArray(saved.builtLines)
      ? saved.builtLines
          .map((bl) => {
            const stops = (bl.stopIds || []).map((id) => stMap.get(id)).filter(Boolean);
            if (stops.length < 2) return null;
            return {
              id: bl.id,
              name: bl.name || getDefaultLineName(bl.stopIds),
              stopIds: [...bl.stopIds],
              analysis: buildPlannedLineAnalysis({
                stops,
                autoMode: 'manual',
                segmentSpecs: bl.segSpecs || null,
                terrainApi,
                infiniteMode,
              }),
            };
          })
          .filter(Boolean)
      : [];

    if (Array.isArray(saved.muniStates)) {
      const msMap = new Map(saved.muniStates.map((ms) => [ms.id, ms]));
      for (const m of municipalities) {
        const ms = msMap.get(m.id);
        if (ms) {
          m.hasStation = Boolean(ms.hasStation);
          m.sentiment = Number(ms.sentiment ?? m.sentiment);
          m.petition = Number(ms.petition ?? m.petition);
        }
      }
    }

    draftStopIds = [];
    segmentSpecOverrides = {};
    selectedSegIdx = -1;
    undoStack.length = 0;
    selectedLineId = builtLines[0]?.id || null;

    railRenderer.renderStations(stations, terrainApi, new Set());
    railRenderer.renderBuiltLines(builtLines, terrainApi);
    recomputeDraftRoute();
    rebuildBoundariesAndOverlay();
    refreshHud();
  } finally {
    suppressAutoSave = false;
  }
}

async function performCloudSave(isManual = false) {
  if (!currentUser || !terrainApi || isSavingCloud) return;
  isSavingCloud = true;
  setSaveStatusText('저장 중...');
  try {
    const res = await saveRailToCloud(serializeRailState());
    if (res.ok) {
      const t = new Date(res.updatedAt || Date.now());
      const hh = String(t.getHours()).padStart(2, '0');
      const mm = String(t.getMinutes()).padStart(2, '0');
      setSaveStatusText(`저장됨 ${hh}:${mm}`);
      if (isManual) showToast('클라우드에 저장되었습니다.');
    } else {
      setSaveStatusText('저장 실패');
      if (isManual) showToast(`저장 실패: ${res.error}`, 'error');
    }
  } catch (err) {
    setSaveStatusText('저장 오류');
    if (isManual) showToast(`저장 오류: ${err?.message || err}`, 'error');
  } finally {
    isSavingCloud = false;
  }
}

function scheduleCloudSave() {
  if (suppressAutoSave || !currentUser || !terrainApi) return;
  if (autoSaveTimer) clearTimeout(autoSaveTimer);
  setSaveStatusText('변경됨 (자동 저장 대기)');
  autoSaveTimer = setTimeout(() => {
    autoSaveTimer = null;
    performCloudSave(false);
  }, 1200);
}

function pushUndoSnapshot() {
  undoStack.push({
    budgetJo,
    stations: stations.map((s) => ({ ...s })),
    builtLines: builtLines.map((l) => ({
      id: l.id,
      name: l.name,
      stopIds: [...l.stopIds],
      segSpecs: l.analysis?.segments?.map((s) => s.specSpeed) || null,
    })),
    draftStopIds: [...draftStopIds],
    segmentSpecOverrides: { ...segmentSpecOverrides },
    selectedSegIdx,
    muniStates: municipalities.map((m) => ({
      id: m.id,
      hasStation: m.hasStation,
      sentiment: m.sentiment,
      petition: m.petition,
    })),
  });
  if (undoStack.length > 30) {
    undoStack.shift();
  }
}

function performUndo() {
  if (undoStack.length === 0 || !terrainApi) {
    showToast('실행취소할 작업이 없습니다.', 'warn');
    return;
  }
  const snap = undoStack.pop();
  budgetJo = snap.budgetJo;
  stations = snap.stations;
  draftStopIds = snap.draftStopIds;
  segmentSpecOverrides = snap.segmentSpecOverrides;
  selectedSegIdx = snap.selectedSegIdx;

  const muniMap = new Map(municipalities.map((m) => [m.id, m]));
  for (const ms of snap.muniStates) {
    const m = muniMap.get(ms.id);
    if (m) {
      m.hasStation = ms.hasStation;
      m.sentiment = ms.sentiment;
      m.petition = ms.petition;
    }
  }

  const stMap = new Map(stations.map((s) => [s.id, s]));
  builtLines = snap.builtLines.map((bl) => {
    const stops = bl.stopIds.map((id) => stMap.get(id)).filter(Boolean);
    return {
      id: bl.id,
      name: bl.name || getDefaultLineName(bl.stopIds),
      stopIds: bl.stopIds,
      analysis:
        stops.length >= 2
          ? buildPlannedLineAnalysis({
              stops,
              autoMode: 'manual',
              segmentSpecs: bl.segSpecs,
              terrainApi,
              infiniteMode,
            })
          : null,
    };
  });

  if (editingStationId && !stMap.has(editingStationId)) {
    closeStationEdit();
  }

  railRenderer.renderBuiltLines(builtLines, terrainApi);
  recomputeDraftRoute();
  rebuildBoundariesAndOverlay();
  refreshHud();
  showToast('실행취소되었습니다. (Ctrl+Z)');
}

const overlayCanvasObj = createMunicipalityOverlayCanvas();
const railRenderer = new RailSceneRenderer(scene);

// WASD + QE Keyboard Movement
const keysDown = new Set();
window.addEventListener('keydown', (e) => {
  if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
  if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') {
    e.preventDefault();
    performUndo();
    return;
  }
  if (e.code === 'Escape' && editingStationId) {
    closeStationEdit();
    return;
  }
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

function rebuildBoundariesAndOverlay() {
  if (!terrainApi || municipalities.length === 0) return;

  paintMunicipalityOverlay(
    overlayCanvasObj.canvas,
    overlayCanvasObj.tex,
    municipalities,
    infiniteMode,
    terrainApi.bounds,
  );

  if (boundaryGroup) {
    scene.remove(boundaryGroup);
  }
  boundaryGroup = buildBoundaryLineSegments(
    municipalities,
    terrainApi,
    infiniteMode,
    selectedMuni?.id || null,
  );
  scene.add(boundaryGroup);
}

function renderSelectedMunicipalityCard() {
  const emptyEl = document.querySelector('.muni-empty');
  const detailEl = document.getElementById('muni-detail');
  if (!emptyEl || !detailEl) return;

  if (!selectedMuni) {
    emptyEl.classList.remove('hidden');
    detailEl.classList.add('hidden');
    return;
  }

  emptyEl.classList.add('hidden');
  detailEl.classList.remove('hidden');

  document.getElementById('muni-province').textContent = selectedMuni.province || '대한민국';
  document.getElementById('muni-name').textContent = selectedMuni.name;
  document.getElementById('muni-sentiment').textContent = `${selectedMuni.sentiment}%`;
  document.getElementById('muni-petition').textContent = `${selectedMuni.petition}%`;
  document.getElementById('muni-station').textContent = selectedMuni.hasStation ? '여객역 보유' : '미보유';
}

function setActiveSideTab(tab) {
  activeSideTab = tab === 'lines' ? 'lines' : 'muni';
  document
    .getElementById('tab-muni-btn')
    ?.classList.toggle('active', activeSideTab === 'muni');
  document
    .getElementById('tab-lines-btn')
    ?.classList.toggle('active', activeSideTab === 'lines');
  document
    .getElementById('muni-tab-view')
    ?.classList.toggle('hidden', activeSideTab !== 'muni');
  document
    .getElementById('lines-tab-view')
    ?.classList.toggle('hidden', activeSideTab !== 'lines');
}

function renderBuiltLinesPanel() {
  const countBadge = document.getElementById('lines-count-badge');
  if (countBadge) countBadge.textContent = String(builtLines.length);

  const netKmEl = document.getElementById('net-total-km');
  const netRidersEl = document.getElementById('net-total-riders');
  const netRevEl = document.getElementById('net-total-rev');
  const emptyEl = document.getElementById('built-lines-empty');
  const listEl = document.getElementById('built-lines-list');
  const detailEl = document.getElementById('built-line-detail');
  if (!listEl || !detailEl || !emptyEl) return;

  const stMap = new Map(stations.map((s) => [s.id, s]));
  let totalKm = 0;
  let totalRiders = 0;
  let totalRev = 0;

  const enriched = builtLines.map((line) => {
    const stops = line.stopIds.map((id) => stMap.get(id)).filter(Boolean);
    const metrics = estimateBuiltLineMetrics(
      line.analysis,
      stops,
      municipalities,
      infiniteMode,
    );
    totalKm += line.analysis?.totalLengthKm || 0;
    totalRiders += metrics.dailyRiders;
    totalRev += metrics.dailyRevenueEok;
    return { line, stops, metrics };
  });

  if (netKmEl) netKmEl.textContent = `${totalKm.toFixed(1)} km`;
  if (netRidersEl) netRidersEl.textContent = `${totalRiders.toLocaleString()}명`;
  if (netRevEl) netRevEl.textContent = `${totalRev.toFixed(1)}억`;

  listEl.innerHTML = '';
  if (enriched.length === 0) {
    emptyEl.classList.remove('hidden');
    detailEl.classList.add('hidden');
    selectedLineId = null;
    return;
  }

  emptyEl.classList.add('hidden');
  if (!selectedLineId || !builtLines.some((l) => l.id === selectedLineId)) {
    selectedLineId = builtLines[0].id;
  }

  for (const { line, metrics } of enriched) {
    const li = document.createElement('li');
    li.className = `built-line-item${line.id === selectedLineId ? ' active' : ''}`;
    const lineName = line.name || getDefaultLineName(line.stopIds);
    const km = line.analysis?.totalLengthKm?.toFixed(1) || '0.0';
    li.innerHTML = `
      <div class="built-line-item-top">
        <span>🚄 ${lineName}</span>
        <span>${km} km</span>
      </div>
      <div class="built-line-item-sub">
        <span>이용객 ${metrics.dailyRiders.toLocaleString()}명/일</span>
        <span>수익 ₩${metrics.dailyRevenueEok.toFixed(1)}억/일</span>
      </div>
    `;
    li.addEventListener('click', () => {
      selectedLineId = line.id;
      renderBuiltLinesPanel();
    });
    listEl.appendChild(li);
  }

  const activeEntry = enriched.find((e) => e.line.id === selectedLineId);
  if (!activeEntry || !activeEntry.line.analysis) {
    detailEl.classList.add('hidden');
    return;
  }

  detailEl.classList.remove('hidden');
  const { line, metrics } = activeEntry;
  const an = line.analysis;
  const renameInput = document.getElementById('line-rename-input');
  if (renameInput) renameInput.value = line.name || getDefaultLineName(line.stopIds);

  document.getElementById('line-detail-km').textContent = `${an.totalLengthKm.toFixed(1)} km`;
  document.getElementById('line-detail-riders').textContent = `${metrics.dailyRiders.toLocaleString()}명/일`;
  document.getElementById('line-detail-rev').textContent = `₩${metrics.dailyRevenueEok.toFixed(1)}억/일`;
  document.getElementById('line-detail-speed').textContent = `${Math.round(an.scheduledSpeedKmh)} km/h`;

  const breakdownEl = document.getElementById('line-detail-breakdown');
  if (breakdownEl) {
    breakdownEl.textContent = `지상 ${an.groundKm.toFixed(1)}km · 교량 ${an.bridgeKm.toFixed(1)}km · 터널 ${an.tunnelKm.toFixed(1)}km · 건설비 ₩${an.totalCostJo.toFixed(2)}조`;
  }
  const servedEl = document.getElementById('line-detail-served');
  if (servedEl) {
    const names = metrics.servedMuniNames.slice(0, 8).join(', ');
    const extra = metrics.servedMuniNames.length > 8 ? ` 외 ${metrics.servedMuniNames.length - 8}곳` : '';
    servedEl.textContent = `경유 권역(${metrics.servedPopMan.toLocaleString()}만명): ${names || '역 2개 이상 필요'}${extra}`;
  }

  const segListEl = document.getElementById('line-detail-segments');
  if (segListEl) {
    segListEl.innerHTML = '';
    for (const seg of an.segments) {
      const li = document.createElement('li');
      li.className = 'seg-item';
      li.innerHTML = `<span>${seg.fromName} → ${seg.toName}</span><span>${seg.lengthKm.toFixed(1)}km · ${seg.specSpeed}km/h</span>`;
      segListEl.appendChild(li);
    }
  }
}

function refreshHud() {
  const budgetEl = document.getElementById('budget-value');
  const sentDot = document.getElementById('sentiment-color-dot');
  const sentText = document.getElementById('sentiment-status-text');
  const scopeNote = document.getElementById('mode-scope-note');

  if (budgetEl) {
    budgetEl.textContent = infiniteMode ? '∞ 무한 모드' : `₩${budgetJo.toFixed(2)}조`;
  }

  if (municipalities.length > 0) {
    const overall = computeOverallSentiment(municipalities, infiniteMode);
    if (sentDot) sentDot.style.background = sentimentToHex(overall);
    if (sentText) {
      sentText.textContent =
        overall >= 70 ? '만족' : overall >= 50 ? '양호' : overall >= 36 ? '보통' : '불만';
    }
  }

  if (scopeNote) {
    scopeNote.textContent = infiniteMode
      ? '무한 모드: 한반도 전체 시·군 경계 & 민심 색상 표시'
      : '일반 모드: 남한 전 시·군·구 경계 표시 (북한은 무한 모드)';
  }

  renderSelectedMunicipalityCard();
  renderBuiltLinesPanel();
  scheduleCloudSave();
}

function placeFacilityAt(pt, toolType, forcedName = null) {
  const { lat, lon } = worldToLatLon(pt.x, pt.z);
  const elev = terrainApi.getElevationMeters(lat, lon);

  if (elev <= -5) {
    showToast('바다 위에는 역이나 사업소를 바로 지을 수 없습니다.', 'warn');
    return false;
  }
  if (!infiniteMode && isNorthKorea(lat, lon)) {
    showToast('일반 모드에서는 남한 지역에만 건설할 수 있습니다. (무한 모드에서 한반도 전체 개방)', 'warn');
    return false;
  }

  let cost = FACILITY_COSTS[toolType] ?? 0.15;
  let depotRole = null;
  let labelName = forcedName || '';

  if (toolType === 'passenger') {
    if (!labelName) {
      const muni = findMunicipalityAt(municipalities, pt.x, pt.z, infiniteMode);
      labelName = muni ? `${muni.name}역` : `신설역 #${nextIdSeq}`;
    }
  } else if (toolType === 'junction') {
    labelName = `분기점 #${nextIdSeq}`;
  } else if (toolType === 'depot') {
    depotRole = document.getElementById('depot-role-select')?.value || 'comprehensive';
    cost = DEPOT_ROLES[depotRole].cost;
    labelName = `차량사업소 #${nextIdSeq}`;
  }

  if (!infiniteMode && budgetJo < cost) {
    showToast(`건설 자금이 부족합니다. (필요 ₩${(cost * 10000).toFixed(0)}억)`, 'error');
    return false;
  }

  pushUndoSnapshot();
  if (!infiniteMode) budgetJo = Math.max(0, budgetJo - cost);

  const st = {
    id: `st-${nextIdSeq++}`,
    type: toolType,
    depotRole,
    cost,
    name: labelName,
    x: pt.x,
    z: pt.z,
  };
  stations.push(st);
  railRenderer.renderStations(stations, terrainApi, draftStopIds);
  refreshHud();
  showToast(`${labelName} 배치 완료!`);
  return true;
}

function getStationHighlightIds() {
  return editingStationId ? [...draftStopIds, editingStationId] : draftStopIds;
}

function openStationEdit(st) {
  editingStationId = st.id;
  const box = document.getElementById('station-edit-box');
  const input = document.getElementById('station-rename-input');
  box?.classList.remove('hidden');
  if (input) {
    input.value = st.name;
    input.focus();
    input.select();
  }
  railRenderer.renderStations(stations, terrainApi, getStationHighlightIds());
}

function closeStationEdit() {
  editingStationId = null;
  document.getElementById('station-edit-box')?.classList.add('hidden');
  if (terrainApi) {
    railRenderer.renderStations(stations, terrainApi, getStationHighlightIds());
  }
}

function refreshLinesUsingStation(stationId) {
  const stMap = new Map(stations.map((s) => [s.id, s]));
  let builtChanged = false;
  for (const line of builtLines) {
    if (line.stopIds.includes(stationId)) {
      const stops = line.stopIds.map((id) => stMap.get(id)).filter(Boolean);
      line.analysis = buildPlannedLineAnalysis({
        stops,
        autoMode: 'manual',
        segmentSpecs: line.analysis?.segments?.map((s) => s.specSpeed) || null,
        terrainApi,
        infiniteMode,
      });
      builtChanged = true;
    }
  }
  if (builtChanged) {
    railRenderer.renderBuiltLines(builtLines, terrainApi);
  }
  if (draftStopIds.includes(stationId)) {
    recomputeDraftRoute();
  }
}

function getDraftStops() {
  const map = new Map(stations.map((s) => [s.id, s]));
  return draftStopIds.map((id) => map.get(id)).filter(Boolean);
}

function recomputeDraftRoute() {
  if (!terrainApi) return;
  const stops = getDraftStops();
  railRenderer.renderStations(stations, terrainApi, getStationHighlightIds());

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
        pushUndoSnapshot();
        segmentSpecOverrides[seg.index] = parseInt(sel.value, 10);
        selectedSegIdx = seg.index;
        recomputeDraftRoute();
      });

      li.append(label, sel);
      segList.appendChild(li);
    }
  }
}

// Tool & Mode bindings
const toolGuideMap = {
  view: '지도의 행정구역(시·군·구)을 클릭하면 정확한 이름과 민심·요청 수치가 표시됩니다.',
  passenger: '지도를 클릭해 여객역을 세우세요.',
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

document.getElementById('station-edit-done-btn')?.addEventListener('click', () => {
  closeStationEdit();
});

document.getElementById('station-delete-btn')?.addEventListener('click', () => {
  if (!editingStationId || !terrainApi) return;
  const st = stations.find((s) => s.id === editingStationId);
  if (!st) return;

  pushUndoSnapshot();

  // Refund facility cost if not in infinite mode
  if (!infiniteMode) {
    const refund =
      st.cost ??
      (st.type === 'depot'
        ? DEPOT_ROLES[st.depotRole || 'comprehensive'].cost
        : FACILITY_COSTS[st.type] ?? 0.15);
    budgetJo += refund;
  }

  stations = stations.filter((s) => s.id !== st.id);
  draftStopIds = draftStopIds.filter((id) => id !== st.id);
  segmentSpecOverrides = {};

  const stMap = new Map(stations.map((s) => [s.id, s]));
  const nextBuilt = [];
  for (const line of builtLines) {
    if (!line.stopIds.includes(st.id)) {
      nextBuilt.push(line);
      continue;
    }
    const remainingIds = line.stopIds.filter((id) => id !== st.id);
    if (remainingIds.length >= 2) {
      const stops = remainingIds.map((id) => stMap.get(id)).filter(Boolean);
      nextBuilt.push({
        id: line.id,
        stopIds: remainingIds,
        analysis: buildPlannedLineAnalysis({
          stops,
          autoMode: 'manual',
          terrainApi,
          infiniteMode,
        }),
      });
    }
  }
  builtLines = nextBuilt;

  closeStationEdit();
  railRenderer.renderBuiltLines(builtLines, terrainApi);
  recomputeDraftRoute();
  refreshHud();
  showToast(`"${st.name}" 삭제되었습니다.`);
});

document.getElementById('station-rename-form')?.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!editingStationId) return;
  const st = stations.find((s) => s.id === editingStationId);
  const input = document.getElementById('station-rename-input');
  const nextName = input?.value.trim();
  if (!st || !nextName) return;
  pushUndoSnapshot();
  st.name = nextName;
  refreshLinesUsingStation(st.id);
  railRenderer.renderStations(stations, terrainApi, getStationHighlightIds());
  refreshHud();
  showToast(`역 이름이 "${nextName}"(으)로 변경되었습니다.`);
});

document.getElementById('clear-draft-btn')?.addEventListener('click', () => {
  if (draftStopIds.length > 0) pushUndoSnapshot();
  draftStopIds = [];
  segmentSpecOverrides = {};
  selectedSegIdx = -1;
  recomputeDraftRoute();
});

document.getElementById('muni-build-station-btn')?.addEventListener('click', () => {
  if (!selectedMuni || !terrainApi) return;
  placeFacilityAt(
    { x: selectedMuni.centroid.x, z: selectedMuni.centroid.z },
    'passenger',
    `${selectedMuni.name}역`,
  );
});

document.getElementById('announce-btn')?.addEventListener('click', () => {
  if (!draftAnalysis) return;
  const stops = getDraftStops();
  const evalRes = evaluateProposalPublicReaction(
    draftAnalysis,
    stops,
    municipalities,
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

  pushUndoSnapshot();
  if (!infiniteMode) {
    budgetJo = Math.max(0, budgetJo - cost);
  }

  const stops = getDraftStops();
  const evalRes = evaluateProposalPublicReaction(
    draftAnalysis,
    stops,
    municipalities,
    infiniteMode,
  );
  for (const mid of evalRes.servedMuniIds) {
    const m = municipalities.find((x) => x.id === mid);
    if (m) {
      m.hasStation = true;
      m.sentiment = Math.min(95, m.sentiment + (evalRes.stationBoost ?? 42));
      m.petition = Math.max(5, m.petition - (evalRes.stationBoost ?? 42));
    }
  }
  for (const mid of evalRes.nearbyMuniIds || []) {
    const m = municipalities.find((x) => x.id === mid);
    if (m) {
      m.sentiment = Math.min(92, m.sentiment + (evalRes.nearbyBoost ?? 14));
      m.petition = Math.max(5, m.petition - (evalRes.nearbyBoost ?? 14));
    }
  }
  for (const mid of evalRes.bypassedMuniIds || []) {
    const m = municipalities.find((x) => x.id === mid);
    if (m) {
      m.sentiment = Math.max(10, m.sentiment - 4);
      m.petition = Math.min(95, m.petition + 4);
    }
  }

  const newLineId = `line-${nextIdSeq++}`;
  builtLines.push({
    id: newLineId,
    name: getDefaultLineName(draftStopIds),
    stopIds: [...draftStopIds],
    analysis: draftAnalysis,
  });
  selectedLineId = newLineId;
  setActiveSideTab('lines');

  draftStopIds = [];
  segmentSpecOverrides = {};
  selectedSegIdx = -1;
  railRenderer.renderBuiltLines(builtLines, terrainApi);
  recomputeDraftRoute();
  rebuildBoundariesAndOverlay();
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
  rebuildBoundariesAndOverlay();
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
    rebuildBoundariesAndOverlay();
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

// Canvas Click: Inspect Municipality in 'view' mode, or place facilities/connect routes
const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();
const hoverCoordsEl = document.getElementById('hover-coords');
const hoverElevEl = document.getElementById('hover-elev');
const hoverZoneEl = document.getElementById('hover-zone');

renderer.domElement.addEventListener('dblclick', (e) => {
  if (!terrainApi || stations.length === 0) return;
  const rect = renderer.domElement.getBoundingClientRect();
  pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointerNdc, camera);

  const hits = raycaster.intersectObject(terrainApi.terrainMesh, false);
  if (hits.length === 0) return;
  const pt = hits[0].point;

  const camDist = camera.position.distanceTo(controls.target);
  const pickRadius = Math.max(4.5, Math.min(22, camDist * 0.035));
  let nearest = null;
  let bestD = pickRadius;
  for (const st of stations) {
    const d = Math.hypot(st.x - pt.x, st.z - pt.z);
    if (d < bestD) {
      bestD = d;
      nearest = st;
    }
  }
  if (nearest) {
    openStationEdit(nearest);
    showToast(`"${nearest.name}" 선택됨 — 지도 클릭으로 이동하거나 이름을 바꿀 수 있습니다.`);
  }
});

let downPos = null;
renderer.domElement.addEventListener('pointerdown', (e) => {
  if (e.button === 0) downPos = { x: e.clientX, y: e.clientY };
});

renderer.domElement.addEventListener('pointerup', (e) => {
  if (e.button !== 0 || !downPos || !terrainApi) return;
  if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 5) return;

  const rect = renderer.domElement.getBoundingClientRect();
  pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointerNdc, camera);

  const hits = raycaster.intersectObject(terrainApi.terrainMesh, false);
  if (hits.length === 0) return;
  const pt = hits[0].point;

  // Move double-clicked station when editing
  if (editingStationId) {
    const st = stations.find((s) => s.id === editingStationId);
    if (st) {
      const { lat, lon } = worldToLatLon(pt.x, pt.z);
      const elev = terrainApi.getElevationMeters(lat, lon);
      if (elev <= -5) {
        showToast('바다 위로는 이동할 수 없습니다.', 'warn');
        return;
      }
      if (!infiniteMode && isNorthKorea(lat, lon)) {
        showToast('일반 모드에서는 남한 지역으로만 이동할 수 있습니다.', 'warn');
        return;
      }
      pushUndoSnapshot();
      st.x = pt.x;
      st.z = pt.z;
      railRenderer.renderStations(stations, terrainApi, getStationHighlightIds());
      refreshLinesUsingStation(st.id);
      showToast(`"${st.name}" 위치를 이동했습니다.`);
      return;
    }
  }

  if (activeTool === 'view') {
    const found = findMunicipalityAt(municipalities, pt.x, pt.z, infiniteMode);
    selectedMuni = found;
    rebuildBoundariesAndOverlay();
    renderSelectedMunicipalityCard();
    return;
  }

  if (activeTool === 'route') {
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
    pushUndoSnapshot();
    draftStopIds.push(nearest.id);
    recomputeDraftRoute();
    return;
  }

  placeFacilityAt(pt, activeTool);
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

  renderer.render(scene, camera);
}

(async () => {
  try {
    const [tApi, munis] = await Promise.all([
      buildKoreaTerrain(
        scene,
        (done, total) => {
          if (loadingText) {
            loadingText.textContent = `실제 한반도 지형 & 전국 시·군 경계를 불러오는 중... (${done}/${total})`;
          }
        },
        overlayCanvasObj.tex,
      ),
      loadKoreaMunicipalities(),
    ]);
    terrainApi = tApi;
    municipalities = munis;
    rebuildBoundariesAndOverlay();
    refreshHud();
    suppressAutoSave = false;
    loadingOverlay?.classList.add('hidden');
    requestAnimationFrame(animate);

    // Initialize Google Auth & Cloud Save
    const authBtn = document.getElementById('rail-auth-btn');
    const saveBtn = document.getElementById('rail-save-btn');
    const userBadge = document.getElementById('rail-user-badge');

    document.getElementById('tab-muni-btn')?.addEventListener('click', () => setActiveSideTab('muni'));
    document.getElementById('tab-lines-btn')?.addEventListener('click', () => setActiveSideTab('lines'));

    document.getElementById('line-rename-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!selectedLineId) return;
      const line = builtLines.find((l) => l.id === selectedLineId);
      const nextName = document.getElementById('line-rename-input')?.value.trim();
      if (!line || !nextName) return;
      pushUndoSnapshot();
      line.name = nextName;
      refreshHud();
      showToast(`노선 이름이 "${nextName}"(으)로 변경되었습니다.`);
    });

    document.getElementById('line-demolish-btn')?.addEventListener('click', () => {
      if (!selectedLineId || !terrainApi) return;
      const idx = builtLines.findIndex((l) => l.id === selectedLineId);
      if (idx === -1) return;
      const target = builtLines[idx];
      pushUndoSnapshot();
      builtLines.splice(idx, 1);
      selectedLineId = builtLines[0]?.id || null;
      railRenderer.renderBuiltLines(builtLines, terrainApi);
      refreshHud();
      showToast(`"${target.name || '노선'}"이(가) 철거되었습니다. (Ctrl+Z 복구 가능)`);
    });

    saveBtn?.addEventListener('click', () => {
      performCloudSave(true);
    });

    authBtn?.addEventListener('click', async () => {
      if (currentUser) {
        await signOutGoogle();
        showToast('로그아웃되었습니다.');
        return;
      }
      try {
        await signInWithGoogle();
      } catch (err) {
        if (err?.code !== 'auth/popup-closed-by-user') {
          showToast(`로그인 실패: ${err?.message || err}`, 'error');
        }
      }
    });

    initFirebaseAuth(async (user) => {
      currentUser = user;
      if (user) {
        if (userBadge) userBadge.textContent = user.displayName || user.email || '로그인됨';
        if (authBtn) authBtn.textContent = '로그아웃';
        if (saveBtn) saveBtn.disabled = false;
        setSaveStatusText('불러오는 중...');
        const loaded = await loadRailSaveFromCloud();
        if (loaded.ok && loaded.state) {
          applyRailState(loaded.state);
          setSaveStatusText('클라우드 불러옴');
          showToast(`${user.displayName || '사용자'}님의 저장된 노선망을 불러왔습니다.`);
        } else if (loaded.ok) {
          setSaveStatusText('새 저장 슬롯');
        } else {
          setSaveStatusText('불러오기 실패');
        }
      } else {
        if (userBadge) userBadge.textContent = '게스트';
        if (authBtn) authBtn.textContent = 'Google 로그인';
        if (saveBtn) saveBtn.disabled = true;
        setSaveStatusText('로그인 시 클라우드 저장');
      }
    });
  } catch (err) {
    if (loadingText) {
      loadingText.textContent = `데이터를 불러오지 못했습니다: ${err?.message || err}`;
    }
  }
})();
