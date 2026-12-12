import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  KOREA_CITIES,
  computePublicSentiment,
  formatPopMan,
  getRegionalPopulationSummary,
} from './KoreaCities.js';
import { isNorthKorea, latLonToWorld, worldToLatLon } from './KoreaProjection.js';
import { buildKoreaTerrain } from './KoreaTerrainBuilder.js';

const container = document.getElementById('rail-canvas-container');
const labelsLayer = document.getElementById('city-labels-layer');
const loadingOverlay = document.getElementById('loading-overlay');
const loadingText = document.getElementById('loading-text');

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
controls.minDistance = 0.25; // Continuous zoom down to 250m above terrain
controls.maxDistance = 1800; // Full peninsula space overview
controls.target.set(0, 0, 80);

// Lighting
const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.9);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.85);
sunLight.position.set(-280, 460, 260);
scene.add(sunLight);

const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.45);
fillLight.position.set(320, 180, -240);
scene.add(fillLight);

let infiniteMode = false;
let showPopOverlay = true;
let terrainApi = null;
let flyAnim = null;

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

// Region camera presets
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
  const colorHex =
    city.petition >= 85 ? 0xef4444 : city.petition >= 65 ? 0xf59e0b : 0x22c55e;

  const pin = new THREE.Group();
  const stem = new THREE.Mesh(
    stemGeo,
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 }),
  );
  const head = new THREE.Mesh(
    headGeo,
    new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.45,
      roughness: 0.25,
    }),
  );
  stem.position.y = 2.0;
  stem.scale.y = 4.0;
  head.position.y = 4.3;
  pin.add(stem, head);
  cityGroup.add(pin);

  const labelEl = document.createElement('div');
  labelEl.className = 'city-label';
  const nameSpan = document.createElement('span');
  nameSpan.textContent = city.name;
  const petSpan = document.createElement('span');
  petSpan.className = `pet-tag ${city.petition >= 85 ? 'pet-high' : city.petition >= 65 ? 'pet-mid' : 'pet-ok'}`;
  petSpan.textContent = `${city.petition}%`;
  labelEl.append(nameSpan, petSpan);
  labelsLayer.appendChild(labelEl);

  cityEntries.push({ city, pin, labelEl });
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
    const { city, pin, labelEl } = entry;
    const active = infiniteMode || city.region === 'south';
    pin.visible = active;

    if (!active) {
      labelEl.style.display = 'none';
      continue;
    }

    const elev = Math.max(0, terrainApi.getElevationMeters(city.lat, city.lon));
    const groundY = elev * yScale;
    pin.position.set(city.x, groundY, city.z);
    const popScale = 0.72 + Math.sqrt(city.pop) * 0.24;
    pin.scale.setScalar(pinScale * popScale);

    // Project label above pin head
    proj.set(city.x, groundY + 5.2 * pinScale * popScale, city.z).project(camera);
    if (proj.z > 1 || proj.z < -1) {
      labelEl.style.display = 'none';
      continue;
    }

    const sx = (proj.x * 0.5 + 0.5) * w;
    const sy = (-proj.y * 0.5 + 0.5) * h;

    // Hide smaller-demand labels when zoomed very far out to prevent overlap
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

function refreshHud() {
  const budgetEl = document.getElementById('budget-value');
  const sentimentEl = document.getElementById('sentiment-value');
  const scopeNote = document.getElementById('mode-scope-note');
  const petitionList = document.getElementById('petition-list');

  if (budgetEl) {
    budgetEl.textContent = infiniteMode ? '∞ 무한 모드' : '₩50.0조';
  }
  if (sentimentEl) {
    const sent = computePublicSentiment(KOREA_CITIES, infiniteMode);
    sentimentEl.textContent = `${sent}%`;
  }
  if (scopeNote) {
    scopeNote.textContent = infiniteMode
      ? '무한 모드: 한반도 전체(남북한 전역) 개방 · 재정 제한 없음'
      : '일반 모드: 대한민국(남한) 개방 (북한은 무한 모드에서 개방)';
  }

  const popSummaryEl = document.getElementById('region-pop-summary');
  if (popSummaryEl) {
    popSummaryEl.innerHTML = '';
    for (const item of getRegionalPopulationSummary(KOREA_CITIES, infiniteMode)) {
      const chip = document.createElement('span');
      chip.className = 'pop-chip';
      chip.textContent = `${item.area} ${formatPopMan(item.popM)}`;
      popSummaryEl.appendChild(chip);
    }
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

      const popEl = document.createElement('span');
      popEl.className = 'petition-pop';
      popEl.textContent = `${city.area} · ${formatPopMan(city.pop)}`;

      left.append(nameEl, popEl);

      const scoreEl = document.createElement('span');
      scoreEl.className = `petition-score ${city.petition >= 85 ? 'high' : 'mid'}`;
      scoreEl.textContent = `요청 ${city.petition}%`;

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

// Mode switching
const modeStdBtn = document.getElementById('mode-standard-btn');
const modeInfBtn = document.getElementById('mode-infinite-btn');
const popOverlayBtn = document.getElementById('pop-overlay-btn');

const setMode = (isInfinite) => {
  infiniteMode = isInfinite;
  modeStdBtn?.classList.toggle('active', !isInfinite);
  modeInfBtn?.classList.toggle('active', isInfinite);
  terrainApi?.applyTerrainVisuals(terrainApi.getExaggeration(), infiniteMode, showPopOverlay);
  refreshHud();
};

modeStdBtn?.addEventListener('click', () => setMode(false));
modeInfBtn?.addEventListener('click', () => setMode(true));

popOverlayBtn?.addEventListener('click', () => {
  showPopOverlay = !showPopOverlay;
  popOverlayBtn.classList.toggle('active', showPopOverlay);
  terrainApi?.applyTerrainVisuals(terrainApi.getExaggeration(), infiniteMode, showPopOverlay);
});

// Exaggeration slider
const exagSlider = document.getElementById('exag-slider');
const exagValue = document.getElementById('exag-value');
exagSlider?.addEventListener('input', () => {
  const val = parseFloat(exagSlider.value);
  if (exagValue) exagValue.textContent = `${val.toFixed(1)}x`;
  terrainApi?.applyTerrainVisuals(val, infiniteMode, showPopOverlay);
});

// Region preset buttons
document.querySelectorAll('.preset-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.preset-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const key = btn.dataset.region;
    if (key === 'north' && !infiniteMode) {
      setMode(true);
    }
    REGION_PRESETS[key]?.();
  });
});

// Live terrain hover telemetry
const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();
const hoverCoordsEl = document.getElementById('hover-coords');
const hoverElevEl = document.getElementById('hover-elev');
const hoverZoneEl = document.getElementById('hover-zone');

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
    hoverElevEl.textContent = elev <= 0 ? `해저 ${Math.round(elev)}m` : `해발 ${Math.round(elev).toLocaleString()}m`;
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

function animate(now) {
  requestAnimationFrame(animate);

  if (flyAnim) {
    const t = Math.min(1, (now - flyAnim.start) / flyAnim.duration);
    const ease = 1 - (1 - t) ** 3;
    camera.position.lerpVectors(flyAnim.startPos, flyAnim.endPos, ease);
    controls.target.lerpVectors(flyAnim.startTarget, flyAnim.endTarget, ease);
    if (t >= 1) flyAnim = null;
  }

  // Keep continuous zoom speed proportional to camera altitude
  const dist = camera.position.distanceTo(controls.target);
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
