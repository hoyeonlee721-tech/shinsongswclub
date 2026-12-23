import * as THREE from 'three';

const pwTowerTexCache = new Map();
let pwPodiumTexCache = null;
let pwCourtyardTexCache = null;
let pwEndWallTexCache = null;

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function attachDevInfo(obj, code, heightM, name, floors) {
  obj.userData.devInfo = {
    code,
    name,
    heightM: Number(heightM.toFixed(1)),
    floors,
  };
  return obj;
}

function makeBox(w, h, d, mat, yOffset = h * 0.5) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.y = yOffset;
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/**
 * 2025/2026 Roadview verified Songdo Prugio Worldmark curtain-wall facade:
 * - Sky-blue / teal-tinted reflective glass ribbon windows (#3b738c)
 * - Light-gray / silver-white horizontal spandrel panels (#dce2e8)
 * - Clean light-gray vertical corner piers & narrow silver mullions
 */
function createPrugioCurtainWallTexture(floors = 20) {
  if (pwTowerTexCache.has(floors)) return pwTowerTexCache.get(floors);

  const wPx = 512;
  const hPx = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#dce2e8';
  ctx.fillRect(0, 0, wPx, hPx);

  const floorH = hPx / floors;
  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    // Horizontal sky-blue/teal ribbon window band
    ctx.fillStyle = '#3b738c';
    ctx.fillRect(18, y + floorH * 0.14, wPx - 36, floorH * 0.56);
    ctx.fillStyle = 'rgba(173, 222, 242, 0.28)';
    ctx.fillRect(24, y + floorH * 0.18, wPx - 48, floorH * 0.24);

    // Narrow white/silver vertical mullions
    ctx.fillStyle = '#cbd5e1';
    for (let x = 64; x < wPx - 24; x += 48) {
      ctx.fillRect(x, y + floorH * 0.14, 4, floorH * 0.56);
    }
  }

  // Light-gray concrete/stone vertical corner piers
  ctx.fillStyle = '#d5dae0';
  ctx.fillRect(0, 0, 22, hPx);
  ctx.fillRect(wPx - 22, 0, 22, hPx);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  pwTowerTexCache.set(floors, tex);
  return tex;
}

function createPrugioEndWallTexture() {
  if (pwEndWallTexCache) return pwEndWallTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#d5dae0';
  ctx.fillRect(0, 0, 256, 512);
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.25)';
  ctx.lineWidth = 2;
  for (let y = 0; y < 512; y += 24) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  pwEndWallTexCache = tex;
  return tex;
}

/**
 * 2025/2026 Roadview verified 1F-2F Dark Charcoal / Espresso-Black Granite Podium:
 * - Polished dark charcoal stone (#27292d) + medium-gray grooved louver bands
 * - Retail storefronts (DAVICH, Lussoso, MORI, photoism, 이순신통영김밥) + olive PRUGIO WORLDMARK plaque
 */
function createPrugioPodiumTexture() {
  if (pwPodiumTexCache) return pwPodiumTexCache;
  const wPx = 1024;
  const hPx = 256;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#27292d';
  ctx.fillRect(0, 0, wPx, hPx);

  // Medium-gray grooved horizontal louver band above 1F/2F storefronts
  ctx.fillStyle = '#646b73';
  ctx.fillRect(0, 12, wPx, 28);
  ctx.fillStyle = '#474e57';
  for (let y = 16; y < 38; y += 6) {
    ctx.fillRect(0, y, wPx, 2);
  }

  // 2F dark-framed glass storefronts
  ctx.fillStyle = '#2b4757';
  for (let x = 28; x < wPx - 40; x += 120) {
    ctx.fillRect(x, 52, 98, 72);
    ctx.fillStyle = 'rgba(253, 230, 138, 0.2)';
    ctx.fillRect(x + 6, 58, 42, 58);
    ctx.fillStyle = '#2b4757';
  }

  // 1F storefronts & residential portal
  const signs = [
    { x: 24, w: 210, bg: '#1d4ed8', txt: 'DAVICH · 안경' },
    { x: 256, w: 220, bg: '#7c5c3e', txt: 'Lussoso · CAFE' },
    { x: 500, w: 230, bg: '#65a30d', txt: 'PRUGIO WORLDMARK' },
    { x: 756, w: 240, bg: '#334155', txt: 'MORI · 이순신김밥' },
  ];
  for (const s of signs) {
    ctx.fillStyle = s.bg;
    ctx.fillRect(s.x, 140, s.w, 26);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(s.txt, s.x + s.w * 0.5, 158);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(s.x + 6, 170, s.w - 12, 82);
    ctx.fillStyle = 'rgba(254, 240, 138, 0.22)';
    ctx.fillRect(s.x + 14, 178, s.w - 28, 66);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  pwPodiumTexCache = tex;
  return tex;
}

/**
 * Skyview-verified gray/beige geometric striped paver courtyard between 1단지 & 2단지:
 */
function createCourtyardPaverTexture() {
  if (pwCourtyardTexCache) return pwCourtyardTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#b4aea3';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#928c82';
  for (let y = 0; y < 256; y += 32) {
    ctx.fillRect(0, y, 256, 12);
  }
  ctx.strokeStyle = 'rgba(60, 56, 50, 0.22)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 256; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 10);
  pwCourtyardTexCache = tex;
  return tex;
}

function createRooftopCrown({ w, d, yBase, hasPrugioSign = false }) {
  const cg = new THREE.Group();
  cg.position.y = yBase;
  const frameMat = new THREE.MeshStandardMaterial({ color: '#e8edf2', roughness: 0.55 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#cfd4da', roughness: 0.86 });

  cg.add(makeBox(w, 0.6, d, roofMat, 0.3));
  // Open rectangular architectural crown frame
  const crownH = 5.4;
  const bN = makeBox(w, 1.2, 1.2, frameMat, crownH);
  bN.position.z = -d * 0.5 + 0.6;
  const bS = makeBox(w, 1.2, 1.2, frameMat, crownH);
  bS.position.z = d * 0.5 - 0.6;
  const bW = makeBox(1.2, 1.2, d, frameMat, crownH);
  bW.position.x = -w * 0.5 + 0.6;
  const bE = makeBox(1.2, 1.2, d, frameMat, crownH);
  bE.position.x = w * 0.5 - 0.6;
  cg.add(bN, bS, bW, bE);

  for (const [px, pz] of [
    [-w * 0.5 + 0.6, -d * 0.5 + 0.6],
    [w * 0.5 - 0.6, -d * 0.5 + 0.6],
    [-w * 0.5 + 0.6, d * 0.5 - 0.6],
    [w * 0.5 - 0.6, d * 0.5 - 0.6],
  ]) {
    const col = makeBox(1.2, crownH, 1.2, frameMat, crownH * 0.5);
    col.position.set(px, crownH * 0.5, pz);
    cg.add(col);
  }

  // Mechanical / elevator penthouse core
  cg.add(makeBox(w * 0.42, 3.8, d * 0.45, frameMat, 1.9));

  if (hasPrugioSign) {
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 256;
    signCanvas.height = 64;
    const sctx = signCanvas.getContext('2d');
    sctx.fillStyle = '#e8edf2';
    sctx.fillRect(0, 0, 256, 64);
    sctx.fillStyle = '#334155';
    sctx.font = 'bold 34px sans-serif';
    sctx.textAlign = 'center';
    sctx.fillText('PRUGIO', 128, 44);
    const stex = new THREE.CanvasTexture(signCanvas);
    stex.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 3.2),
      new THREE.MeshBasicMaterial({ map: stex }),
    );
    sign.position.set(0, crownH, d * 0.5 + 0.1);
    cg.add(sign);
  }

  return cg;
}

/**
 * Builds 201동 + 2단지 오피스텔 (L-shaped stepped tower wrapping 신송로 × 컨벤시아대로)
 * + 7F stepped wing with double-height sky-void & planted rooftop garden.
 */
function buildDong201({ x, z }) {
  const g = new THREE.Group();
  g.name = 'PrugioWorldmark-201';
  g.position.set(x, 0, z);

  const podiumMat = new THREE.MeshStandardMaterial({ map: createPrugioPodiumTexture(), roughness: 0.65 });
  const towerMat = new THREE.MeshStandardMaterial({
    map: createPrugioCurtainWallTexture(19),
    roughness: 0.35,
    metalness: 0.24,
  });
  const endMat = new THREE.MeshStandardMaterial({ map: createPrugioEndWallTexture(), roughness: 0.78 });
  const tanRoofMat = new THREE.MeshStandardMaterial({ color: '#c79a74', roughness: 0.85 });
  const greenRoofMat = new THREE.MeshStandardMaterial({ color: '#557d47', roughness: 0.9 });

  const podH = 8.5;
  const towerH = 60;

  // 2F dark granite podium base
  g.add(makeBox(42, podH, 34, podiumMat));

  // Main 19F tower along 컨벤시아대로 + L-wing along 신송로
  const mainWing = makeBox(38, towerH - podH, 16, [endMat, endMat, endMat, endMat, towerMat, towerMat], podH + (towerH - podH) * 0.5);
  mainWing.position.z = 7;
  const sideWing = makeBox(16, towerH - podH - 5, 20, [towerMat, towerMat, endMat, endMat, endMat, endMat], podH + (towerH - podH - 5) * 0.5);
  sideWing.position.set(-11, podH + (towerH - podH - 5) * 0.5, -9);
  g.add(mainWing, sideWing);

  // Stepped 7F wing along 신송로 with planted rooftop garden + sky-void terrace
  const wing7 = makeBox(14, 22, 24, towerMat, 11);
  wing7.position.set(-14, 11, -30);
  const wing7Garden = makeBox(11, 0.4, 21, greenRoofMat, 22.2);
  wing7Garden.position.set(-14, 22.2, -30);
  g.add(wing7, wing7Garden);

  // Tan/terracotta-paved rooftop terrace + PRUGIO crown
  const crown = createRooftopCrown({ w: 38, d: 16, yBase: towerH, hasPrugioSign: true });
  crown.position.z = 7;
  const tanTerrace = makeBox(14, 0.3, 16, tanRoofMat, towerH - 4.8);
  tanTerrace.position.set(-11, towerH - 4.8, -9);
  g.add(crown, tanTerrace);

  return attachDevInfo(g, '푸르지오WM-201동', towerH + 5.4, '송도푸르지오월드마크 2단지 201동·오피스텔', 19);
}

/**
 * Builds 202동 (stepped 19F rectangular bar-tower on 신송로150번길) + tan/circular podium terrace.
 */
function buildDong202({ x, z }) {
  const g = new THREE.Group();
  g.name = 'PrugioWorldmark-202';
  g.position.set(x, 0, z);

  const podiumMat = new THREE.MeshStandardMaterial({ map: createPrugioPodiumTexture(), roughness: 0.65 });
  const towerMat = new THREE.MeshStandardMaterial({
    map: createPrugioCurtainWallTexture(19),
    roughness: 0.35,
    metalness: 0.24,
  });
  const endMat = new THREE.MeshStandardMaterial({ map: createPrugioEndWallTexture(), roughness: 0.78 });
  const tanRoofMat = new THREE.MeshStandardMaterial({ color: '#c79a74', roughness: 0.85 });
  const greenRoofMat = new THREE.MeshStandardMaterial({ color: '#557d47', roughness: 0.9 });

  const podH = 8.5;
  const towerH = 60;

  // 2F retail podium extending toward interior courtyard
  g.add(makeBox(44, podH, 26, podiumMat));
  // Tan-paved podium rooftop terrace + circular greenery planter
  const terrace = makeBox(40, 0.25, 10, tanRoofMat, podH + 0.13);
  terrace.position.z = 8;
  const planter = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 0.45, 16), greenRoofMat);
  planter.position.set(0, podH + 0.35, 8);
  g.add(terrace, planter);

  // 19F bar-tower
  const tower = makeBox(40, towerH - podH, 16, [endMat, endMat, endMat, endMat, towerMat, towerMat], podH + (towerH - podH) * 0.5);
  tower.position.z = -3;
  g.add(tower);

  const crown = createRooftopCrown({ w: 40, d: 16, yBase: towerH, hasPrugioSign: false });
  crown.position.z = -3;
  g.add(crown);

  return attachDevInfo(g, '푸르지오WM-202동', towerH + 5.4, '송도푸르지오월드마크 2단지 202동', 19);
}

/**
 * Builds 102동 (20F bar-tower on 신송로150번길) above continuous 2F retail podium with green terrace deck.
 */
function buildDong102({ x, z }) {
  const g = new THREE.Group();
  g.name = 'PrugioWorldmark-102';
  g.position.set(x, 0, z);

  const podiumMat = new THREE.MeshStandardMaterial({ map: createPrugioPodiumTexture(), roughness: 0.65 });
  const towerMat = new THREE.MeshStandardMaterial({
    map: createPrugioCurtainWallTexture(20),
    roughness: 0.35,
    metalness: 0.24,
  });
  const endMat = new THREE.MeshStandardMaterial({ map: createPrugioEndWallTexture(), roughness: 0.78 });
  const greenRoofMat = new THREE.MeshStandardMaterial({ color: '#557d47', roughness: 0.9 });

  const podH = 8.5;
  const towerH = 63;

  g.add(makeBox(46, podH, 26, podiumMat));
  const garden = makeBox(42, 0.3, 9, greenRoofMat, podH + 0.15);
  garden.position.z = 8;
  g.add(garden);

  const tower = makeBox(42, towerH - podH, 16, [endMat, endMat, endMat, endMat, towerMat, towerMat], podH + (towerH - podH) * 0.5);
  tower.position.z = -3;
  g.add(tower);

  const crown = createRooftopCrown({ w: 42, d: 16, yBase: towerH, hasPrugioSign: false });
  crown.position.z = -3;
  g.add(crown);

  return attachDevInfo(g, '푸르지오WM-102동', towerH + 5.4, '송도푸르지오월드마크 1단지 102동', 20);
}

/**
 * Builds 101동 + 1단지 오피스텔 (stepped 20F L-shaped tower on 컨벤시아대로 × 컨벤시아대로42번길)
 * + 6-7F glazed corner podium wing with green roof terrace.
 */
function buildDong101({ x, z }) {
  const g = new THREE.Group();
  g.name = 'PrugioWorldmark-101';
  g.position.set(x, 0, z);

  const podiumMat = new THREE.MeshStandardMaterial({ map: createPrugioPodiumTexture(), roughness: 0.65 });
  const towerMat = new THREE.MeshStandardMaterial({
    map: createPrugioCurtainWallTexture(20),
    roughness: 0.35,
    metalness: 0.24,
  });
  const endMat = new THREE.MeshStandardMaterial({ map: createPrugioEndWallTexture(), roughness: 0.78 });
  const greenRoofMat = new THREE.MeshStandardMaterial({ color: '#557d47', roughness: 0.9 });

  const podH = 8.5;
  const towerH = 63;

  g.add(makeBox(44, podH, 38, podiumMat));

  const mainWing = makeBox(38, towerH - podH, 16, [endMat, endMat, endMat, endMat, towerMat, towerMat], podH + (towerH - podH) * 0.5);
  mainWing.position.z = 8;
  const sideWing = makeBox(16, towerH - podH - 4, 22, [towerMat, towerMat, endMat, endMat, endMat, endMat], podH + (towerH - podH - 4) * 0.5);
  sideWing.position.set(11, podH + (towerH - podH - 4) * 0.5, -9);
  g.add(mainWing, sideWing);

  // 7F glazed corner podium wing + planted green roof terrace
  const wing7 = makeBox(18, 22, 16, towerMat, 11);
  wing7.position.set(-10, 11, -10);
  const garden = makeBox(15, 0.35, 13, greenRoofMat, 22.18);
  garden.position.set(-10, 22.18, -10);
  g.add(wing7, garden);

  const crown = createRooftopCrown({ w: 38, d: 16, yBase: towerH, hasPrugioSign: false });
  crown.position.z = 8;
  g.add(crown);

  return attachDevInfo(g, '푸르지오WM-101동', towerH + 5.4, '송도푸르지오월드마크 1단지 101동·오피스텔', 20);
}

/**
 * Builds the ENTIRE standalone Songdo Prugio Worldmark 1·2 (AAA021) complex
 * in parcel-local coordinates so it is 100% visible even without OSM Overpass loaded.
 */
export function buildPrugioWorldmarkComplex() {
  const group = new THREE.Group();
  group.name = 'PrugioWorldmarkStandaloneComplex';

  const buildingBoxes = [];
  const registerBox = (x, z, hw, hd) => {
    buildingBoxes.push({ minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd });
  };

  // 1. SW Half: 송도푸르지오월드마크 2단지 (201동·오피스텔, 202동, 2F 디옵터뮤지엄)
  group.add(buildDong201({ x: 248, z: -346 }));
  registerBox(248, -356, 22, 32);

  group.add(buildDong202({ x: 274, z: -388 }));
  registerBox(274, -388, 23, 14);

  // 2F Corner Retail Pavilion (디옵터뮤지엄) at 신송로 × 신송로150번길
  const pavilionMat = new THREE.MeshStandardMaterial({ color: '#2b3038', roughness: 0.72 });
  const pav = makeBox(16, 8, 14, pavilionMat);
  pav.position.set(238, 4, -392);
  group.add(attachDevInfo(pav, '푸르지오WM-2단지상가', 8, '송도푸르지오월드마크 2단지 코너상가', 2));
  registerBox(238, -392, 9, 8);

  // 2. NE Half: 송도푸르지오월드마크 1단지 (102동, 101동·오피스텔)
  group.add(buildDong102({ x: 344, z: -388 }));
  registerBox(344, -388, 24, 14);

  group.add(buildDong101({ x: 382, z: -346 }));
  registerBox(382, -346, 23, 20);

  // Underground parking ramp & gatehouse on 신송로150번길
  const gate = makeBox(14, 3.2, 8, new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.7 }));
  gate.position.set(309, 1.6, -396);
  group.add(gate);
  registerBox(309, -396, 8, 5);

  // 3. Base Ground & Central Vehicle-Free Striped Paver Courtyard
  const baseLawn = makeBox(
    182,
    0.06,
    92,
    new THREE.MeshStandardMaterial({ color: '#4b6643', roughness: 0.94 }),
    0.03,
  );
  baseLawn.position.set(314, 0.03, -360);
  group.add(baseLawn);

  const centralCourtyard = makeBox(
    158,
    0.09,
    72,
    new THREE.MeshStandardMaterial({ map: createCourtyardPaverTexture(), roughness: 0.88 }),
    0.045,
  );
  centralCourtyard.position.set(314, 0.045, -360);
  group.add(centralCourtyard);

  // Raised granite planters along central pedestrian spine
  const planterMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.85 });
  const shrubMat = new THREE.MeshStandardMaterial({ color: '#4f7a44', roughness: 0.9 });
  for (const pz of [-370, -350, -334]) {
    const pl = makeBox(14, 0.55, 5, planterMat, 0.275);
    pl.position.set(312, 0.275, pz);
    const sh = makeBox(12.5, 0.7, 3.8, shrubMat, 0.75);
    sh.position.set(312, 0.75, pz);
    group.add(pl, sh);
  }

  // Curved pocket plaza node along 컨벤시아대로 (SE) park belt
  const pocketPlaza = new THREE.Mesh(
    new THREE.CylinderGeometry(11, 11, 0.1, 24),
    new THREE.MeshStandardMaterial({ color: '#c4bdb0', roughness: 0.88 }),
  );
  pocketPlaza.position.set(314, 0.09, -322);
  pocketPlaza.receiveShadow = true;
  group.add(pocketPlaza);

  // 4. Mature Korean Red Pines (SE 컨벤시아대로 park belt) & Deciduous Street Trees
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#6b4f3a', roughness: 0.9 });
  const pineMat = new THREE.MeshStandardMaterial({ color: '#335c36', roughness: 0.85 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#4d7c47', roughness: 0.86 });

  const isInsideBldg = (tx, tz) => {
    for (const b of buildingBoxes) {
      if (tx >= b.minX - 2 && tx <= b.maxX + 2 && tz >= b.minZ - 2 && tz <= b.maxZ + 2) {
        return true;
      }
    }
    return false;
  };

  const rand = seededRand(210102);
  const addTree = (tx, tz, isPine = false, s = 1) => {
    if (isInsideBldg(tx, tz)) return;
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * s, 0.25 * s, 2.2 * s, 6), trunkMat);
    t.position.set(tx, 1.1 * s, tz);
    t.castShadow = true;
    const c = isPine
      ? new THREE.Mesh(new THREE.ConeGeometry(1.7 * s, 3.4 * s, 7), pineMat)
      : new THREE.Mesh(new THREE.SphereGeometry(1.85 * s, 7, 6), leafMat);
    c.position.set(tx, (isPine ? 3.5 : 3.2) * s, tz);
    c.castShadow = true;
    group.add(t, c);
  };

  // SE 컨벤시아대로 pine & deciduous buffer
  for (let x = 230; x <= 398; x += 13) {
    addTree(x, -318, true, 1.05);
    addTree(x + 5, -326, rand() > 0.4, 0.95);
  }
  // NW 신송로150번길 & SW 신송로 & NE 컨벤시아대로42번길 street trees
  for (let x = 230; x <= 398; x += 15) {
    addTree(x, -403, false, 0.95);
  }
  for (let z = -396; z <= -324; z += 14) {
    addTree(227, z, false, 0.95);
    addTree(402, z, false, 0.95);
  }
  // Central courtyard trees
  for (let z = -384; z <= -332; z += 16) {
    addTree(298, z, false, 0.9);
    addTree(326, z, false, 0.9);
  }

  return group;
}
