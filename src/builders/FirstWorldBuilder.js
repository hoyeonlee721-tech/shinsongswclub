import * as THREE from 'three';

const fwTowerTexCache = new Map();
const fwGridTexCache = new Map();
let fwSandstoneTexCache = null;
let fwTealRetailTexCache = null;
let fwHelipadTexCache = null;
let fwPaverTexCache = null;
let fwPlayTexCache = null;
let fwParkingTexCache = null;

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

/**
 * 2026-08 Roadview verified 64F super-tall tower facade (1, 3, 4, 6동):
 * - Blue-gray / greenish-blue reflective curtain-wall glazing (#365b6b)
 * - Crisp silver-gray / light-cream vertical structural fins & corner piers
 * - Thin horizontal mullions & mechanical refuge louver bands
 */
function createSuperTowerTexture(floors = 64, warmPiers = false) {
  const key = `${floors}-${warmPiers ? 'warm' : 'silver'}`;
  if (fwTowerTexCache.has(key)) return fwTowerTexCache.get(key);

  const wPx = 512;
  const hPx = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Blue-gray / greenish-blue reflective curtain wall
  ctx.fillStyle = '#365b6b';
  ctx.fillRect(0, 0, wPx, hPx);

  const floorH = hPx / floors;
  const pierColor = warmPiers ? '#e5dfd3' : '#d4dae2';

  // Crisp vertical structural piers & mullions
  ctx.fillStyle = pierColor;
  ctx.fillRect(0, 0, 42, hPx);
  ctx.fillRect(wPx - 42, 0, 42, hPx);
  ctx.fillRect(wPx * 0.46, 0, 36, hPx);

  for (let x = 68; x < wPx - 50; x += 48) {
    ctx.fillStyle = 'rgba(218, 226, 235, 0.72)';
    ctx.fillRect(x, 0, 6, hPx);
  }

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    const isRefuge = f === 20 || f === 42;
    if (isRefuge) {
      ctx.fillStyle = '#526273';
      ctx.fillRect(42, y, wPx - 84, floorH);
    } else {
      ctx.fillStyle = 'rgba(135, 194, 214, 0.25)';
      ctx.fillRect(48, y + floorH * 0.16, wPx - 96, floorH * 0.48);
      ctx.fillStyle = 'rgba(222, 228, 235, 0.65)';
      ctx.fillRect(0, y + floorH * 0.78, wPx, Math.max(2, floorH * 0.2));
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  fwTowerTexCache.set(key, tex);
  return tex;
}

/**
 * 2026-08 Roadview verified precast cream grid facade (2동, 5동, 오피스텔, F동 mid-wing):
 * - Deep warm cream / off-white precast grid (#e8e0cf) creating shadow boxes
 * - Sky-blue / blue-gray reflective glass (#416f8c)
 */
function createCreamGridTexture(floors = 26) {
  if (fwGridTexCache.has(floors)) return fwGridTexCache.get(floors);

  const wPx = 512;
  const hPx = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#e8e0cf';
  ctx.fillRect(0, 0, wPx, hPx);

  const floorH = hPx / floors;
  const cols = 6;
  const colW = wPx / cols;

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    for (let c = 0; c < cols; c += 1) {
      const x = c * colW;
      ctx.fillStyle = '#3f6a85';
      ctx.fillRect(x + 7, y + floorH * 0.16, colW - 14, floorH * 0.68);
      ctx.fillStyle = 'rgba(165, 210, 235, 0.28)';
      ctx.fillRect(x + 10, y + floorH * 0.2, (colW - 20) * 0.55, floorH * 0.42);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  fwGridTexCache.set(floors, tex);
  return tex;
}

/**
 * 2026-08 Roadview verified golden-ochre horizontal sandstone podium (A, B, D, E, F, tower bases):
 */
function createSandstonePodiumTexture() {
  if (fwSandstoneTexCache) return fwSandstoneTexCache;

  const wPx = 512;
  const hPx = 256;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#b9935a';
  ctx.fillRect(0, 0, wPx, hPx);

  // Horizontal stratified sandstone courses
  for (let y = 0; y < hPx; y += 14) {
    ctx.fillStyle = y % 28 === 0 ? 'rgba(130, 94, 46, 0.28)' : 'rgba(235, 212, 168, 0.18)';
    ctx.fillRect(0, y, wPx, 3);
  }

  // Vertical glass window slits (2F-4F) + 1F dark-bronze retail bays
  for (let x = 22; x < wPx - 20; x += 64) {
    ctx.fillStyle = '#2d4554';
    ctx.fillRect(x, 22, 34, 134);
    ctx.fillStyle = 'rgba(175, 218, 235, 0.25)';
    ctx.fillRect(x + 4, 28, 12, 90);
    // 1F dark-bronze storefront
    ctx.fillStyle = '#262b33';
    ctx.fillRect(x - 6, 174, 48, 78);
    ctx.fillStyle = 'rgba(253, 224, 138, 0.22)';
    ctx.fillRect(x, 184, 36, 56);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  fwSandstoneTexCache = tex;
  return tex;
}

/**
 * 2026-08 Roadview verified NE Retail Strip (H동 along 해돋이로):
 * - 4F reflective greenish-blue/teal glass curtain wall + thick warm-cream top cornice
 * - 1F NH농협은행 / 송도우리치과 / 파리바게뜨 signage
 */
function createTealRetailStripTexture() {
  if (fwTealRetailTexCache) return fwTealRetailTexCache;

  const wPx = 1024;
  const hPx = 256;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Thick warm-cream/beige top cornice
  ctx.fillStyle = '#e5decb';
  ctx.fillRect(0, 0, wPx, 38);
  ctx.fillStyle = '#c9bfa8';
  ctx.fillRect(0, 34, wPx, 5);

  // Reflective greenish-blue glass curtain wall
  ctx.fillStyle = '#2f6270';
  ctx.fillRect(0, 39, wPx, 152);
  ctx.fillStyle = 'rgba(162, 222, 232, 0.22)';
  ctx.fillRect(0, 48, wPx, 58);

  // Slender silver-gray mullions
  ctx.fillStyle = '#cbd5e1';
  for (let x = 0; x < wPx; x += 44) {
    ctx.fillRect(x, 39, 4, 152);
  }
  for (const y of [88, 138]) {
    ctx.fillRect(0, y, wPx, 4);
  }

  // 1F Storefronts (NH농협은행, 송도우리치과, 파리바게뜨)
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 191, wPx, 65);
  const shops = [
    { x: 18, w: 300, bg: '#15803d', txt: 'NH 농협은행' },
    { x: 344, w: 320, bg: '#1d4ed8', txt: '송도우리치과 · 필라테스' },
    { x: 690, w: 310, bg: '#0f766e', txt: '파리바게뜨 · 신세계약국' },
  ];
  for (const s of shops) {
    ctx.fillStyle = s.bg;
    ctx.fillRect(s.x, 194, s.w, 26);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(s.txt, s.x + s.w * 0.5, 212);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(s.x + 8, 222, s.w - 16, 30);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  fwTealRetailTexCache = tex;
  return tex;
}

/**
 * Skyview-verified bright green (H) helipad on 1, 3, 4, 6동 roofs:
 */
function createGreenHelipadTexture() {
  if (fwHelipadTexCache) return fwHelipadTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#2f855a';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 228, 228);
  ctx.beginPath();
  ctx.arc(128, 128, 76, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(88, 66, 20, 124);
  ctx.fillRect(148, 66, 20, 124);
  ctx.fillRect(108, 118, 40, 20);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  fwHelipadTexCache = tex;
  return tex;
}

function createPaverTexture() {
  if (fwPaverTexCache) return fwPaverTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#a89a87';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(72, 64, 54, 0.25)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 256; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  fwPaverTexCache = tex;
  return tex;
}

function createPlaygroundTexture() {
  if (fwPlayTexCache) return fwPlayTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#c89d7c';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(128, 128, 86, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(128, 128, 36, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  fwPlayTexCache = tex;
  return tex;
}

function createParkingTexture() {
  if (fwParkingTexCache) return fwParkingTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#474e59';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.78)';
  ctx.lineWidth = 3;
  for (let x = 20; x <= 236; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 12);
    ctx.lineTo(x, 96);
    ctx.moveTo(x, 160);
    ctx.lineTo(x, 244);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  fwParkingTexCache = tex;
  return tex;
}

function makeBoxMesh(w, h, d, mat, yOffset = h * 0.5) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.y = yOffset;
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/**
 * Builds a 64F Super-Tall Tower (1, 3, 4, 6동) with:
 * - 4F golden-ochre sandstone podium base
 * - Stepped silver/cream vertical-fin curtain-wall shaft
 * - Asymmetrical stepped white/silver rooftop crown & bright green (H) helipad
 * - Top corner bronze soffit notch on 6동
 */
function buildSuperTower({ dong, x, z, yawDeg, floors = 64, warmPiers = false, hasNotch = false }) {
  const g = new THREE.Group();
  g.name = `FirstWorld-${dong}동`;
  g.position.set(x, 0, z);
  g.rotation.y = (yawDeg * Math.PI) / 180;

  const podiumH = 14;
  const shaftH = 219;
  const crownH = 18;
  const totalH = shaftH + crownH; // 237m

  const sandMat = new THREE.MeshStandardMaterial({ map: createSandstonePodiumTexture(), roughness: 0.72 });
  const shaftMat = new THREE.MeshStandardMaterial({
    map: createSuperTowerTexture(floors, warmPiers),
    roughness: 0.36,
    metalness: 0.25,
  });
  const crownMat = new THREE.MeshStandardMaterial({ color: '#e6eaef', roughness: 0.55, metalness: 0.15 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#cfd4da', roughness: 0.85 });

  // 4F Golden-Ochre Sandstone Base Podium
  g.add(makeBoxMesh(50, podiumH, 28, sandMat));

  // Main 64F Stepped Curtain-Wall Shaft (main core + shoulder wing setbacks)
  const mainShaft = makeBoxMesh(44, shaftH - podiumH, 22, shaftMat, podiumH + (shaftH - podiumH) * 0.5);
  const shoulderW = makeBoxMesh(12, shaftH - podiumH - 18, 17, shaftMat, podiumH + (shaftH - podiumH - 18) * 0.5);
  shoulderW.position.x = -21;
  const shoulderE = makeBoxMesh(12, shaftH - podiumH - 10, 17, shaftMat, podiumH + (shaftH - podiumH - 10) * 0.5);
  shoulderE.position.x = 21;
  g.add(mainShaft, shoulderW, shoulderE);

  // Roof slab + White/Silver Stepped Parapet Crown
  const roofSlab = makeBoxMesh(44, 0.8, 22, roofMat, shaftH + 0.4);
  g.add(roofSlab);

  const parapetN = makeBoxMesh(44, crownH * 0.65, 1.4, crownMat, shaftH + crownH * 0.325);
  parapetN.position.z = -10.3;
  const parapetS = makeBoxMesh(44, crownH * 0.65, 1.4, crownMat, shaftH + crownH * 0.325);
  parapetS.position.z = 10.3;
  const parapetW = makeBoxMesh(1.4, crownH, 22, crownMat, shaftH + crownH * 0.5);
  parapetW.position.x = -21.3;
  const parapetE = makeBoxMesh(1.4, crownH * 0.75, 22, crownMat, shaftH + crownH * 0.375);
  parapetE.position.x = 21.3;
  g.add(parapetN, parapetS, parapetW, parapetE);

  if (hasNotch) {
    // 6동 signature top corner notch with warm bronze/wood soffit
    const notchBeam = makeBoxMesh(
      14,
      1.6,
      14,
      new THREE.MeshStandardMaterial({ color: '#a86544', roughness: 0.65 }),
      shaftH + crownH - 1.2,
    );
    notchBeam.position.set(-14, shaftH + crownH - 1.2, -4);
    g.add(notchBeam);
  }

  // Bright green (H) helipad on main roof
  const heli = new THREE.Mesh(
    new THREE.PlaneGeometry(15, 15),
    new THREE.MeshStandardMaterial({ map: createGreenHelipadTexture(), roughness: 0.8 }),
  );
  heli.rotation.x = -Math.PI / 2;
  heli.position.set(2, shaftH + 0.9, 0);
  g.add(heli);

  return attachDevInfo(g, `퍼스트월드-${dong}동`, totalH, `송도 더샵 퍼스트월드 ${dong}동`, floors);
}

/**
 * Builds a 26F Portal Slab Tower (2동, 5동) with:
 * - 1-2F golden-ochre sandstone base + dark-bronze piloti underpass
 * - Warm cream precast grid over sky-blue reflective glass
 * - Massive open rectangular sky-cutout portal piercing the upper-mid shaft
 * - Taller slender rear spine + cyan skylight roof deck on 5동
 */
function buildPortalTower({ dong, x, z, yawDeg, hasSkylight = false }) {
  const g = new THREE.Group();
  g.name = `FirstWorld-${dong}동`;
  g.position.set(x, 0, z);
  g.rotation.y = (yawDeg * Math.PI) / 180;

  const sandMat = new THREE.MeshStandardMaterial({ map: createSandstonePodiumTexture(), roughness: 0.72 });
  const gridMat = new THREE.MeshStandardMaterial({
    map: createCreamGridTexture(26),
    roughness: 0.48,
    metalness: 0.14,
  });
  const spineMat = new THREE.MeshStandardMaterial({
    map: createCreamGridTexture(30),
    roughness: 0.46,
    metalness: 0.16,
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: '#ece6da', roughness: 0.6 });

  // 1-2F Sandstone base (with central dark-bronze piloti gap)
  const baseL = makeBoxMesh(22, 8.5, 22, sandMat);
  baseL.position.x = -16;
  const baseR = makeBoxMesh(22, 8.5, 22, sandMat);
  baseR.position.x = 16;
  const baseDeck = makeBoxMesh(54, 2.5, 22, sandMat, 9.75);
  g.add(baseL, baseR, baseDeck);

  // Lower-mid continuous body (11m -> 58m)
  g.add(makeBoxMesh(52, 47, 19, gridMat, 11 + 23.5));

  // Massive open rectangular sky-cutout portal (58m -> 78m): Left & Right piers + Top skybridge lintel (78m -> 88m)
  const pierL = makeBoxMesh(14, 20, 19, gridMat, 58 + 10);
  pierL.position.x = -19;
  const pierR = makeBoxMesh(14, 20, 19, gridMat, 58 + 10);
  pierR.position.x = 19;
  const lintel = makeBoxMesh(52, 10, 19, gridMat, 78 + 5);
  const roofCap = makeBoxMesh(53, 1.2, 20, frameMat, 88.6);
  g.add(pierL, pierR, lintel, roofCap);

  // Taller slender rear spine rising to 102m
  const spine = makeBoxMesh(15, 92, 13, spineMat, 10 + 46);
  spine.position.set(0, 56, -12);
  const spineCrown = makeBoxMesh(16, 2.2, 14, frameMat, 103);
  spineCrown.position.set(0, 103, -12);
  g.add(spine, spineCrown);

  if (hasSkylight) {
    // 5동 cyan/blue-tinted skylight band on attached lower roof deck
    const pod = makeBoxMesh(28, 12, 24, sandMat, 6);
    pod.position.set(0, 6, 20);
    const sky = makeBoxMesh(
      18,
      0.5,
      8,
      new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.25, metalness: 0.2 }),
      12.3,
    );
    sky.position.set(0, 12.3, 20);
    g.add(pod, sky);
  }

  return attachDevInfo(g, `퍼스트월드-${dong}동`, 102, `송도 더샵 퍼스트월드 ${dong}동`, 26);
}

/**
 * Builds a 4F Golden-Ochre Sandstone Podium (A, B, D, E, I동) with green rooftop garden.
 * B동 includes the monumental central 3F-4F portal opening facing Convensia-daero.
 */
function buildSandstonePodiumWing({ dong, x, z, w, d, h = 15, yawDeg = 0, hasPortal = false }) {
  const g = new THREE.Group();
  g.name = `FirstWorld-${dong}`;
  g.position.set(x, 0, z);
  g.rotation.y = (yawDeg * Math.PI) / 180;

  const sandMat = new THREE.MeshStandardMaterial({ map: createSandstonePodiumTexture(), roughness: 0.72 });
  const parapetMat = new THREE.MeshStandardMaterial({ color: '#dfd9cc', roughness: 0.8 });
  const greenRoofMat = new THREE.MeshStandardMaterial({ color: '#557d47', roughness: 0.9 });

  if (hasPortal) {
    const wingW = (w - 18) * 0.5;
    const left = makeBoxMesh(wingW, h, d, sandMat);
    left.position.x = -(w * 0.5 - wingW * 0.5);
    const right = makeBoxMesh(wingW, h, d, sandMat);
    right.position.x = w * 0.5 - wingW * 0.5;
    const bridge = makeBoxMesh(18, 4.2, d, sandMat, h - 2.1);
    g.add(left, right, bridge);
  } else {
    g.add(makeBoxMesh(w, h, d, sandMat));
  }

  const parapet = makeBoxMesh(w + 0.6, 1.0, d + 0.6, parapetMat, h + 0.5);
  const lawn = makeBoxMesh(w - 3, 0.3, d - 3, greenRoofMat, h + 0.16);
  g.add(parapet, lawn);

  const label = dong.endsWith('동') ? dong : `${dong}동`;
  return attachDevInfo(g, `퍼스트월드-${label}`, h, `송도 더샵 퍼스트월드 ${label}`, 4);
}

/**
 * Builds an Off-White/Cream Precast Mid-Rise Officetel Wing (C동/오피스텔, F동) above a 4F sandstone podium.
 */
function buildOfficetelWing({ dong, x, z, w, d, floors, heightM, yawDeg = 0 }) {
  const g = new THREE.Group();
  g.name = `FirstWorld-${dong}동`;
  g.position.set(x, 0, z);
  g.rotation.y = (yawDeg * Math.PI) / 180;

  const sandMat = new THREE.MeshStandardMaterial({ map: createSandstonePodiumTexture(), roughness: 0.72 });
  const gridMat = new THREE.MeshStandardMaterial({ map: createCreamGridTexture(floors), roughness: 0.52 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#d7dbe0', roughness: 0.85 });

  g.add(makeBoxMesh(w + 8, 14, d + 8, sandMat));
  g.add(makeBoxMesh(w, heightM - 14, d, gridMat, 14 + (heightM - 14) * 0.5));
  g.add(makeBoxMesh(w + 0.8, 1.2, d + 0.8, roofMat, heightM + 0.6));

  return attachDevInfo(g, `퍼스트월드-${dong}동`, heightM, `송도 더샵 퍼스트월드 ${dong}동`, floors);
}

/**
 * Builds G동 (SW Courtyard Block along 센트럴로):
 * - Hollow-square 4F perimeter block with expansive green rooftop garden around an open tree courtyard
 */
function buildG동CourtyardBlock({ x, z }) {
  const g = new THREE.Group();
  g.name = 'FirstWorld-G상가';
  g.position.set(x, 0, z);

  const sandMat = new THREE.MeshStandardMaterial({ map: createSandstonePodiumTexture(), roughness: 0.72 });
  const greenRoofMat = new THREE.MeshStandardMaterial({ color: '#557d47', roughness: 0.9 });
  const parapetMat = new THREE.MeshStandardMaterial({ color: '#dfd9cc', roughness: 0.8 });

  const h = 15;
  const outer = 56;
  const wing = 14;
  const half = outer * 0.5 - wing * 0.5;

  const wings = [
    [0, -half, outer, wing],
    [0, half, outer, wing],
    [-half, 0, wing, outer - wing * 2],
    [half, 0, wing, outer - wing * 2],
  ];
  for (const [wx, wz, ww, wd] of wings) {
    const m = makeBoxMesh(ww, h, wd, sandMat);
    m.position.set(wx, h * 0.5, wz);
    const r = makeBoxMesh(ww - 2, 0.35, wd - 2, greenRoofMat, h + 0.18);
    r.position.set(wx, h + 0.18, wz);
    const p = makeBoxMesh(ww + 0.4, 0.9, wd + 0.4, parapetMat, h + 0.45);
    p.position.set(wx, h + 0.45, wz);
    g.add(m, r, p);
  }

  return attachDevInfo(g, '퍼스트월드-G상가', h, '송도 더샵 퍼스트월드 G상가', 4);
}

/**
 * Builds H동 (NE 4F Retail Strip along 해돋이로):
 * - Reflective greenish-blue/teal glass curtain wall + thick warm-cream cornice + green rooftop garden
 */
function buildH동RetailStrip({ x, z, w, d, yawDeg = 0 }) {
  const g = new THREE.Group();
  g.name = 'FirstWorld-H상가';
  g.position.set(x, 0, z);
  g.rotation.y = (yawDeg * Math.PI) / 180;

  const h = 16;
  const retailMat = new THREE.MeshStandardMaterial({
    map: createTealRetailStripTexture(),
    roughness: 0.32,
    metalness: 0.22,
  });
  const corniceMat = new THREE.MeshStandardMaterial({ color: '#e5decb', roughness: 0.72 });
  const greenRoofMat = new THREE.MeshStandardMaterial({ color: '#557d47', roughness: 0.9 });

  g.add(makeBoxMesh(w, h, d, retailMat));
  g.add(makeBoxMesh(w + 0.8, 1.8, d + 0.8, corniceMat, h + 0.9));
  g.add(makeBoxMesh(w - 3, 0.3, d - 3, greenRoofMat, h + 1.85));

  return attachDevInfo(g, '퍼스트월드-H상가', h + 1.8, '송도 더샵 퍼스트월드 H상가', 4);
}

/**
 * Builds the ENTIRE standalone Songdo The Sharp First World (AAA015) complex
 * in parcel-local coordinates so it is 100% visible even without OSM Overpass loaded.
 */
export function buildFirstWorldComplex() {
  const group = new THREE.Group();
  group.name = 'FirstWorldStandaloneComplex';

  const buildingBoxes = [];
  const registerBox = (x, z, hw, hd) => {
    buildingBoxes.push({ minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd });
  };

  // 1. 4 Super-Tall 64F Towers (1, 3, 4, 6동)
  group.add(buildSuperTower({ dong: '1', x: -514.0, z: -204.0, yawDeg: -38, floors: 64, warmPiers: true }));
  registerBox(-514.0, -204.0, 28, 22);

  group.add(buildSuperTower({ dong: '3', x: -346.4, z: -139.7, yawDeg: -38, floors: 64, warmPiers: false }));
  registerBox(-346.4, -139.7, 28, 22);

  group.add(buildSuperTower({ dong: '4', x: -475.7, z: -17.0, yawDeg: -38, floors: 64, warmPiers: true }));
  registerBox(-475.7, -17.0, 28, 22);

  group.add(buildSuperTower({ dong: '6', x: -303.5, z: 53.9, yawDeg: 52, floors: 64, warmPiers: true, hasNotch: true }));
  registerBox(-303.5, 53.9, 28, 22);

  // 2. 2 Iconic 26F Portal Towers (2동, 5동)
  group.add(buildPortalTower({ dong: '2', x: -437.2, z: -171.3, yawDeg: 0, hasSkylight: false }));
  registerBox(-437.2, -171.3, 28, 18);

  group.add(buildPortalTower({ dong: '5', x: -355.3, z: -0.1, yawDeg: 0, hasSkylight: true }));
  registerBox(-355.3, -0.1, 28, 26);

  // 3. Mid-Rise Officetels (C동/오피스텔 & F동 South Corner)
  group.add(buildOfficetelWing({ dong: 'C', x: -299.0, z: -209.1, w: 36, d: 18, floors: 20, heightM: 64, yawDeg: 0 }));
  registerBox(-299.0, -209.1, 22, 14);

  group.add(buildOfficetelWing({ dong: 'F', x: -517.0, z: 48.4, w: 42, d: 18, floors: 15, heightM: 48, yawDeg: 0 }));
  registerBox(-517.0, 48.4, 24, 14);

  // 4. 4F Golden-Ochre Sandstone Podiums (A, B with Portal, D, E, I)
  group.add(buildSandstonePodiumWing({ dong: 'A', x: -452.5, z: -249.8, w: 82, d: 18, hasPortal: false }));
  registerBox(-452.5, -249.8, 42, 10);

  group.add(buildSandstonePodiumWing({ dong: 'B', x: -349.8, z: -249.5, w: 74, d: 18, hasPortal: true }));
  registerBox(-349.8, -249.5, 38, 10);

  group.add(buildSandstonePodiumWing({ dong: 'D', x: -361.9, z: 84.7, w: 68, d: 18, hasPortal: false }));
  registerBox(-361.9, 84.7, 35, 10);

  group.add(buildSandstonePodiumWing({ dong: 'E', x: -461.7, z: 84.0, w: 68, d: 18, hasPortal: false }));
  registerBox(-461.7, 84.0, 35, 10);

  group.add(buildSandstonePodiumWing({ dong: 'I', x: -420.3, z: -125.5, w: 44, d: 14, h: 12 }));
  registerBox(-420.3, -125.5, 23, 8);

  // 5. G동 Courtyard Block (SW) & H동 Teal Curtain-Wall Retail Strip (NE)
  group.add(buildG동CourtyardBlock({ x: -500.7, z: -91.8 }));
  registerBox(-500.7, -91.8, 28, 28);

  group.add(buildH동RetailStrip({ x: -308.6, z: -74.5, w: 20, d: 84 }));
  registerBox(-308.6, -74.5, 11, 43);

  // 6. Base Ground, Plazas & Skyview Landscaping
  const lawn = makeBoxMesh(
    288,
    0.06,
    366,
    new THREE.MeshStandardMaterial({ color: '#5c7150', roughness: 0.94 }),
    0.03,
  );
  lawn.position.set(-412, 0.03, -82);
  group.add(lawn);

  const plaza = makeBoxMesh(
    236,
    0.09,
    310,
    new THREE.MeshStandardMaterial({ map: createPaverTexture(), roughness: 0.88 }),
    0.045,
  );
  plaza.position.set(-410, 0.045, -82);
  group.add(plaza);

  // 7. Linear NW-SE Central Canal (NW Reflection Pool -> Central Canal -> SE Fountain Basin)
  const waterMat = new THREE.MeshStandardMaterial({
    color: '#2d7aa6',
    roughness: 0.16,
    metalness: 0.2,
  });
  const copingMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.78 });

  // NW Reflection Pool inside Convensia-daero grand portal plaza
  const nwPool = makeBoxMesh(24, 0.14, 44, waterMat, 0.09);
  nwPool.position.set(-402, 0.09, -222);
  group.add(nwPool);

  // Central canal spine
  const canal = makeBoxMesh(12, 0.14, 210, waterMat, 0.09);
  canal.position.set(-402, 0.09, -95);
  group.add(canal);

  // SE Fountain Basin with central island
  const sePool = makeBoxMesh(26, 0.14, 42, waterMat, 0.09);
  sePool.position.set(-402, 0.09, 34);
  const fountainIsland = makeBoxMesh(8, 0.65, 8, copingMat, 0.35);
  fountainIsland.position.set(-402, 0.35, 34);
  group.add(sePool, fountainIsland);

  // 3 Pedestrian Bridges across the central canal
  const bridgeMat = new THREE.MeshStandardMaterial({ color: '#8b5e3c', roughness: 0.8 });
  for (const bz of [-165, -95, -25]) {
    const br = makeBoxMesh(18, 0.45, 5.5, bridgeMat, 0.36);
    br.position.set(-402, 0.36, bz);
    group.add(br);
  }

  // 8. Two Playgrounds (NE near Posco Daycare & SW near 4동-G동)
  const playMat = new THREE.MeshStandardMaterial({ map: createPlaygroundTexture(), roughness: 0.86 });
  for (const [px, pz, pw, pd] of [
    [-324, -108, 18, 16],
    [-456, -54, 20, 18],
  ]) {
    const pg = makeBoxMesh(pw, 0.1, pd, playMat, 0.08);
    pg.position.set(px, 0.08, pz);
    group.add(pg);
  }

  // 9. Surface Parking Loops (N corner between C동 & 3동, and S beside 4동)
  const parkMat = new THREE.MeshStandardMaterial({ map: createParkingTexture(), roughness: 0.9 });
  for (const [px, pz, pw, pd] of [
    [-312, -172, 24, 28],
    [-492, 18, 22, 26],
  ]) {
    const pk = makeBoxMesh(pw, 0.09, pd, parkMat, 0.07);
    pk.position.set(px, 0.07, pz);
    group.add(pk);
  }

  // 10. Street Trees & Courtyard Trees (skipping inside buildings & canal)
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#6b4f3a', roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#4d7c47', roughness: 0.86 });
  const pineMat = new THREE.MeshStandardMaterial({ color: '#335c36', roughness: 0.86 });

  const isBlocked = (tx, tz) => {
    if (tx >= -414 && tx <= -390 && tz >= -246 && tz <= 58) return true; // canal
    for (const b of buildingBoxes) {
      // Allow trees inside G동's hollow center courtyard (-500.7 +- 11, -91.8 +- 11)
      if (tx >= -512 && tx <= -489 && tz >= -103 && tz <= -80) return false;
      if (tx >= b.minX - 2 && tx <= b.maxX + 2 && tz >= b.minZ - 2 && tz <= b.maxZ + 2) {
        return true;
      }
    }
    return false;
  };

  const rand = seededRand(15064);
  const addTree = (tx, tz, isPine = false, s = 1) => {
    if (isBlocked(tx, tz)) return;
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

  // Perimeter avenue tree rows
  for (let x = -548; x <= -276; x += 15) {
    addTree(x, -264, false, 1.05);
    addTree(x, 98, false, 1.05);
  }
  for (let z = -255; z <= 90; z += 15) {
    addTree(-548, z, true, 1.0);
    addTree(-276, z, false, 1.0);
  }
  // Canal-side tree rows & G동 courtyard trees
  for (let z = -220; z <= 45; z += 16) {
    addTree(-416, z, false, 0.95);
    addTree(-388, z, false, 0.95);
  }
  for (let i = 0; i < 6; i += 1) {
    addTree(-508 + rand() * 15, -99 + rand() * 15, rand() > 0.5, 0.9);
  }

  return group;
}
