import * as THREE from 'three';

const p3FrontTexCache = new Map();
const p3SideTexCache = new Map();
let p3SanggaTexCache = null;
let p3PaverTexCache = null;
let p3PlayTexCache = null;
let p3ParkingTexCache = null;
let p3CourtTexCache = null;

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Songdo Poonglim I-Want Complex 3 (송도풍림아이원 3단지, 301~307동) anchors in parcel-local coords.
 * Note: +pLocal.x runs South -> North (304동 at -136.7, 301동 at +23.4);
 *       +pLocal.z runs West -> East (West row ~158, East row ~235).
 */
export const POONGLIM3_ANCHORS = [
  { dong: '301', floors: 20, x: 23.4, z: 157.2 },
  { dong: '302', floors: 20, x: -19.7, z: 157.8 },
  { dong: '303', floors: 20, x: -78.4, z: 158.9 },
  { dong: '304', floors: 19, x: -136.7, z: 160.4 },
  { dong: '305', floors: 18, x: -117.4, z: 231.4 },
  { dong: '306', floors: 15, x: -47.9, z: 238.1 },
  { dong: '307', floors: 15, x: 24.1, z: 235.9 },
];

export function matchPoonglim3Anchor(pLocalX, pLocalZ) {
  let best = POONGLIM3_ANCHORS[0];
  let bestDist = Infinity;
  for (const a of POONGLIM3_ANCHORS) {
    const d = Math.hypot(pLocalX - a.x, pLocalZ - a.z);
    if (d < bestDist) {
      bestDist = d;
      best = a;
    }
  }
  return best;
}

/**
 * Latest 2026 Kakao Roadview repainted facade for Complex 3 (301~307동):
 * - Bright white / off-white base (#f0f3f6)
 * - Pastel sky-blue accent block (#a5c7e6) on lower-to-mid bays
 * - Dark taupe-gray vertical stairwell & window-bay trim (#5a626b)
 * - 1F brick/stone podium + portico entrance
 */
function createPoonglim3FrontTexture(floors = 20, dongLabel = '303') {
  const key = `${floors}-${dongLabel}`;
  if (p3FrontTexCache.has(key)) return p3FrontTexCache.get(key);

  const wPx = 1024;
  const hPx = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#f0f3f6';
  ctx.fillRect(0, 0, wPx, hPx);

  const fCount = Math.max(15, floors);
  const floorH = hPx / fCount;
  const oneFTop = hPx - floorH;
  const skyBlueTop = hPx - floorH * Math.min(7, Math.floor(fCount * 0.36));

  const bayCols = 2;
  const bayW = wPx / bayCols;
  for (let b = 0; b < bayCols; b += 1) {
    const bx = b * bayW;
    // Lower-to-mid pastel sky-blue accent block observed in 2026 Kakao Roadview
    ctx.fillStyle = '#a8cae8';
    ctx.fillRect(bx + 8, skyBlueTop, bayW * 0.64, oneFTop - skyBlueTop);

    // Dark taupe-gray vertical stairwell core shaft & pier trim
    ctx.fillStyle = '#5c646d';
    ctx.fillRect(bx + bayW * 0.72, 0, bayW * 0.22, hPx);
    ctx.fillStyle = '#7e8691';
    ctx.fillRect(bx + 2, 0, bayW * 0.05, oneFTop);
  }

  // 1F warm brick & gray granite podium
  ctx.fillStyle = '#7b685a';
  ctx.fillRect(0, oneFTop, wPx, floorH);
  ctx.fillStyle = '#d4d8de';
  ctx.fillRect(0, oneFTop - 4, wPx, 5);

  for (let f = 0; f < fCount; f += 1) {
    const y = f * floorH;
    const is1F = f === fCount - 1;

    ctx.fillStyle = is1F ? '#d8dce2' : 'rgba(92, 100, 109, 0.25)';
    ctx.fillRect(0, y, wPx, 2.5);

    for (let b = 0; b < bayCols; b += 1) {
      const bx = b * bayW;
      if (is1F) {
        const entX = bx + bayW * 0.35;
        const entW = bayW * 0.32;
        ctx.fillStyle = '#c5c9cf';
        ctx.fillRect(entX, y + 4, entW, floorH - 4);
        ctx.fillStyle = '#475569';
        ctx.fillRect(entX + 4, y + 4, entW - 8, floorH * 0.2);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 13px "Malgun Gothic", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(dongLabel, entX + entW * 0.5, y + floorH * 0.18);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(entX + entW * 0.2, y + floorH * 0.34, entW * 0.6, floorH * 0.64);
      } else {
        const winY = y + floorH * 0.16;
        const winH = floorH * 0.6;
        ctx.fillStyle = '#334d60';
        ctx.fillRect(bx + bayW * 0.12, winY, bayW * 0.34, winH);
        ctx.fillRect(bx + bayW * 0.5, winY, bayW * 0.16, winH);
        ctx.fillStyle = 'rgba(220, 238, 252, 0.26)';
        ctx.fillRect(bx + bayW * 0.14, winY + 2, bayW * 0.14, winH * 0.45);
        ctx.fillStyle = '#e6ebf0';
        ctx.fillRect(bx + bayW * 0.12, winY + winH, bayW * 0.34, floorH * 0.17);
        // Stairwell window shaft
        ctx.fillStyle = '#36414d';
        ctx.fillRect(bx + bayW * 0.76, y + floorH * 0.1, bayW * 0.14, floorH * 0.78);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  p3FrontTexCache.set(key, tex);
  return tex;
}

/**
 * Latest 2026 Kakao Roadview side gable wall for Complex 3:
 * - Bright white base + black sans-serif dong number near top
 * - Dark charcoal-gray horizontal accent bars below the dong number
 * - Lower pastel sky-blue band matching front/rear
 */
function createPoonglim3SideTexture(dongLabel = '303', floors = 20) {
  const key = `${dongLabel}-${floors}`;
  if (p3SideTexCache.has(key)) return p3SideTexCache.get(key);

  const wPx = 256;
  const hPx = 512;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#f0f3f6';
  ctx.fillRect(0, 0, wPx, hPx);

  // Subtle vertical edge trim
  ctx.fillStyle = '#dce2e8';
  ctx.fillRect(0, 0, 18, hPx);
  ctx.fillRect(wPx - 18, 0, 18, hPx);

  // Lower sky-blue accent block
  const skyTop = hPx * 0.66;
  ctx.fillStyle = '#a8cae8';
  ctx.fillRect(18, skyTop, wPx - 36, hPx - skyTop - 26);

  // 1F stone plinth
  ctx.fillStyle = '#7b685a';
  ctx.fillRect(0, hPx - 26, wPx, 26);

  // Black sans-serif 3-digit dong number near top
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 44px "Malgun Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(dongLabel, wPx * 0.5, 76);

  // Signature dark charcoal-gray horizontal accent bars below dong number (from step_59.png)
  ctx.fillStyle = '#474f59';
  for (let i = 0; i < 3; i += 1) {
    ctx.fillRect(34, 96 + i * 24, wPx - 68, 9);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  p3SideTexCache.set(key, tex);
  return tex;
}

/**
 * Modern 2F metal-panel commercial building (상가) matching Aug 2026 Kakao Roadview:
 * - Light silver-gray panels + dark-gray horizontal fascia bands
 * - 1F GS25 (navy/cyan), Superb Coffee Roasters (white + green/white striped awning), 2F 탁구클럽 (red)
 */
function createPoonglim3SanggaTexture() {
  if (p3SanggaTexCache) return p3SanggaTexCache;

  const wPx = 1024;
  const hPx = 384;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Light silver-gray metal cladding
  ctx.fillStyle = '#d2d7de';
  ctx.fillRect(0, 0, wPx, hPx);

  // Subtle panel grid seams
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.25)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= wPx; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, hPx);
    ctx.stroke();
  }

  // Dark gray fascia bands (top & mid)
  ctx.fillStyle = '#646c76';
  ctx.fillRect(0, 0, wPx, 30);
  ctx.fillRect(0, hPx * 0.48 - 10, wPx, 22);

  // 2F windows + 탁구클럽 sign
  ctx.fillStyle = '#334155';
  ctx.fillRect(42, 92, 420, 74);
  ctx.fillRect(520, 92, 460, 74);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(50, 98, 404, 62);
  ctx.fillRect(528, 98, 444, 62);

  // 2F 탁구클럽 sign
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(720, 42, 190, 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px "Malgun Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('탁구클럽', 815, 68);

  // 1F Storefronts
  const sy = hPx * 0.54;
  const shH = hPx * 0.44;
  // GS25
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(36, sy, 300, 46);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('GS25', 186, sy + 32);
  ctx.fillStyle = '#dbeafe';
  ctx.fillRect(42, sy + 50, 288, shH - 54);

  // Superb Coffee Roasters + striped awning
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(365, sy, 330, 40);
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('SUPERB COFFEE ROASTERS', 530, sy + 26);
  for (let i = 0; i < 22; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#3f6212' : '#f8fafc';
    ctx.fillRect(365 + i * 15, sy + 42, 15, 18);
  }
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(370, sy + 62, 320, shH - 66);

  // Real estate / shop
  ctx.fillStyle = '#0f766e';
  ctx.fillRect(725, sy, 265, 44);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px "Malgun Gothic", sans-serif';
  ctx.fillText('풍림부동산 · 헤어', 857, sy + 30);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(731, sy + 48, 253, shH - 52);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  p3SanggaTexCache = tex;
  return tex;
}

function createPoonglim3PaverTexture() {
  if (p3PaverTexCache) return p3PaverTexCache;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Red/terracotta clay-brick pavers + dark charcoal geometric grid bands (step_28_shot_2.png)
  ctx.fillStyle = '#7d4436';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(30, 20, 18, 0.35)';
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

  ctx.fillStyle = '#383436';
  ctx.fillRect(0, 114, 256, 28);
  ctx.fillRect(114, 0, 28, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  p3PaverTexCache = tex;
  return tex;
}

function createTealPlaygroundTexture() {
  if (p3PlayTexCache) return p3PlayTexCache;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#1f5c54';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#67e8f9';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(128, 128, 72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#0f766e';
  ctx.beginPath();
  ctx.arc(128, 128, 40, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  p3PlayTexCache = tex;
  return tex;
}

function createParkingTexture() {
  if (p3ParkingTexCache) return p3ParkingTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#474e57';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#3a4048';
  ctx.fillRect(78, 0, 100, 256);
  ctx.fillStyle = '#e2e8f0';
  for (let i = 0; i <= 10; i += 1) {
    const y = i * 25.6;
    ctx.fillRect(6, y - 1, 70, 2);
    ctx.fillRect(180, y - 1, 70, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  p3ParkingTexCache = tex;
  return tex;
}

function createBadmintonCourtTexture() {
  if (p3CourtTexCache) return p3CourtTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#25634b';
  ctx.fillRect(0, 0, 256, 192);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 16, 224, 160);
  ctx.beginPath();
  ctx.moveTo(128, 16);
  ctx.lineTo(128, 176);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  p3CourtTexCache = tex;
  return tex;
}

export function buildPoonglim3AptFromFootprint(pts, heightM = 59, dongLabel = '303') {
  const g = new THREE.Group();
  g.name = `OsmPoonglim3-${dongLabel}`;
  const floors = Math.max(15, Math.round(heightM / 2.95));
  const wallH = Math.max(40, heightM);
  const frontTileSpanM = 28;

  const frontPos = [];
  const frontUvs = [];
  const frontIdx = [];
  let frontV = 0;

  const sidePos = [];
  const sideUvs = [];
  const sideIdx = [];
  let sideV = 0;

  let s = 0;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const segLen = Math.hypot(p1.x - p0.x, p1.z - p0.z);
    if (segLen < 0.2) continue;

    if (segLen <= 16.5) {
      sidePos.push(p0.x, 0, p0.z, p1.x, 0, p1.z, p1.x, wallH, p1.z, p0.x, wallH, p0.z);
      sideUvs.push(0, 0, 1, 0, 1, 1, 0, 1);
      sideIdx.push(sideV, sideV + 1, sideV + 2, sideV, sideV + 2, sideV + 3);
      sideV += 4;
    } else {
      const u0 = s / frontTileSpanM;
      s += segLen;
      const u1 = s / frontTileSpanM;
      frontPos.push(p0.x, 0, p0.z, p1.x, 0, p1.z, p1.x, wallH, p1.z, p0.x, wallH, p0.z);
      frontUvs.push(u0, 0, u1, 0, u1, 1, u0, 1);
      frontIdx.push(frontV, frontV + 1, frontV + 2, frontV, frontV + 2, frontV + 3);
      frontV += 4;
    }
  }

  if (frontPos.length > 0) {
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.Float32BufferAttribute(frontPos, 3));
    fg.setAttribute('uv', new THREE.Float32BufferAttribute(frontUvs, 2));
    fg.setIndex(frontIdx);
    fg.computeVertexNormals();
    const fm = new THREE.Mesh(
      fg,
      new THREE.MeshStandardMaterial({
        map: createPoonglim3FrontTexture(floors, dongLabel),
        roughness: 0.78,
        metalness: 0.06,
        side: THREE.DoubleSide,
      }),
    );
    fm.castShadow = true;
    fm.receiveShadow = true;
    g.add(fm);
  }

  if (sidePos.length > 0) {
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sidePos, 3));
    sg.setAttribute('uv', new THREE.Float32BufferAttribute(sideUvs, 2));
    sg.setIndex(sideIdx);
    sg.computeVertexNormals();
    const sm = new THREE.Mesh(
      sg,
      new THREE.MeshStandardMaterial({
        map: createPoonglim3SideTexture(dongLabel, floors),
        roughness: 0.84,
        metalness: 0.04,
        side: THREE.DoubleSide,
      }),
    );
    sm.castShadow = true;
    sm.receiveShadow = true;
    g.add(sm);
  }

  const roofShape = new THREE.Shape();
  pts.forEach((p, idx) => {
    if (idx === 0) roofShape.moveTo(p.x, -p.z);
    else roofShape.lineTo(p.x, -p.z);
  });
  roofShape.closePath();

  const roofMesh = new THREE.Mesh(
    new THREE.ShapeGeometry(roofShape),
    new THREE.MeshStandardMaterial({ color: '#d8dde3', roughness: 0.88 }),
  );
  roofMesh.rotation.x = -Math.PI / 2;
  roofMesh.position.y = wallH;
  roofMesh.receiveShadow = true;
  g.add(roofMesh);

  let cx = 0;
  let cz = 0;
  for (const p of pts) {
    cx += p.x;
    cz += p.z;
  }
  cx /= pts.length;
  cz /= pts.length;

  const pent = new THREE.Mesh(
    new THREE.BoxGeometry(7.0, 3.4, 5.4),
    new THREE.MeshStandardMaterial({ color: '#e2e7ed', roughness: 0.84 }),
  );
  pent.position.set(cx, wallH + 1.7, cz);
  pent.castShadow = true;
  g.add(pent);

  const parapetPts = pts.map((p) => new THREE.Vector3(p.x, wallH + 0.65, p.z));
  g.add(
    new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(parapetPts),
      new THREE.LineBasicMaterial({ color: '#94a3b8' }),
    ),
  );

  return g;
}

export function buildPoonglim3SanggaFromFootprint(pts, cx, cz) {
  const g = new THREE.Group();
  g.name = 'OsmPoonglim3-Sangga';
  const wallH = 7.8;
  const tileSpanM = 20;

  const wallPos = [];
  const wallUvs = [];
  const wallIdx = [];
  let vOff = 0;
  let s = 0;

  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const segLen = Math.hypot(p1.x - p0.x, p1.z - p0.z);
    if (segLen < 0.2) continue;
    const u0 = s / tileSpanM;
    s += segLen;
    const u1 = s / tileSpanM;
    wallPos.push(p0.x, 0, p0.z, p1.x, 0, p1.z, p1.x, wallH, p1.z, p0.x, wallH, p0.z);
    wallUvs.push(u0, 0, u1, 0, u1, 1, u0, 1);
    wallIdx.push(vOff, vOff + 1, vOff + 2, vOff, vOff + 2, vOff + 3);
    vOff += 4;
  }

  const wallGeo = new THREE.BufferGeometry();
  wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(wallPos, 3));
  wallGeo.setAttribute('uv', new THREE.Float32BufferAttribute(wallUvs, 2));
  wallGeo.setIndex(wallIdx);
  wallGeo.computeVertexNormals();

  const wallMesh = new THREE.Mesh(
    wallGeo,
    new THREE.MeshStandardMaterial({
      map: createPoonglim3SanggaTexture(),
      roughness: 0.72,
      metalness: 0.14,
      side: THREE.DoubleSide,
    }),
  );
  wallMesh.castShadow = true;
  wallMesh.receiveShadow = true;
  g.add(wallMesh);

  // Flat dark-slate commercial roof
  const roofShape = new THREE.Shape();
  pts.forEach((p, idx) => {
    if (idx === 0) roofShape.moveTo(p.x, -p.z);
    else roofShape.lineTo(p.x, -p.z);
  });
  roofShape.closePath();
  const roofMesh = new THREE.Mesh(
    new THREE.ShapeGeometry(roofShape),
    new THREE.MeshStandardMaterial({ color: '#474e57', roughness: 0.86 }),
  );
  roofMesh.rotation.x = -Math.PI / 2;
  roofMesh.position.y = wallH;
  g.add(roofMesh);

  return g;
}

function pointInPolyXZ(wx, wz, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const zi = poly[i].z;
    const xj = poly[j].x;
    const zj = poly[j].z;
    const intersect =
      zi > wz !== zj > wz && wx < ((xj - xi) * (wz - zi)) / (zj - zi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Builds Complex 3 internal landscaping strictly in the apartment half of AAA004
 * (pLocal.x in [-165, 65], pLocal.z in [112, 248], leaving Meonugeum Elementary School untouched).
 */
export function buildPoonglim3Landscaping({
  parcelLocalToWorld,
  buildingFootprints,
}) {
  const group = new THREE.Group();
  group.name = 'Poonglim3LandscapingGroup';

  const toWorld = (px, pz) => parcelLocalToWorld(px, pz);
  const degRotY = (deg) => (deg * Math.PI) / 180;

  const wOrigin = toWorld(0, 0);
  const wPlusX = toWorld(10, 0);
  const parcelYaw = Math.atan2(-(wPlusX.z - wOrigin.z), wPlusX.x - wOrigin.x);

  const placeBox = (px, pz, w, d, h, y, mat, yawLocal = 0) => {
    const wp = toWorld(px, pz);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(wp.x, y, wp.z);
    m.rotation.y = parcelYaw + degRotY(yawLocal);
    m.castShadow = h > 0.25;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  const placePad = (px, pz, w, d, y, mat, yawLocal = 0) => {
    const wp = toWorld(px, pz);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    m.rotation.order = 'YXZ';
    m.rotation.y = parcelYaw + degRotY(yawLocal);
    m.rotation.x = -Math.PI / 2;
    m.position.set(wp.x, y, wp.z);
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  // 1. Green turf base strictly clipped to Complex 3 (west of Meonugeum Elementary School x=67)
  const grassMat = new THREE.MeshStandardMaterial({
    color: '#3f633b',
    roughness: 0.96,
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 2,
  });
  placePad(-50, 182, 232, 134, 0.035, grassMat);

  // 2. Central N-S internal drive lane + surface parking bays
  const roadMat = new THREE.MeshStandardMaterial({ color: '#4c525c', roughness: 0.92 });
  placePad(-42, 198, 206, 7.2, 0.055, roadMat); // Main spine along x from 301/307 to 304/상가
  placePad(-146, 206, 6.8, 54, 0.055, roadMat); // South connector behind 304동 to 상가

  const parkingMat = new THREE.MeshStandardMaterial({
    map: createParkingTexture(),
    roughness: 0.9,
  });
  placePad(-108, 178, 28, 16, 0.06, parkingMat); // South surface lot near 303/304
  placePad(10, 182, 24, 15, 0.06, parkingMat); // North parking bay near 301/307
  placePad(-156, 212, 14, 24, 0.06, parkingMat); // Commercial dedicated lot (상가 전용 주차장)

  // 3. Red clay-brick + charcoal grid plazas & garden walkways
  const paverMat = new THREE.MeshStandardMaterial({
    map: createPoonglim3PaverTexture(),
    roughness: 0.88,
  });
  placePad(-48, 194, 42, 34, 0.07, paverMat); // Central Plaza
  placePad(-152, 234, 26, 32, 0.065, paverMat); // SW Commercial pink/terracotta apron
  placePad(-42, 194, 176, 5.2, 0.068, paverMat); // Central walkway spine

  // 4. Central Water Feature, Granite Clock Tower (시계탑), Lighthouse (등대마을), Childcare/Mgmt Office
  const graniteLight = new THREE.MeshStandardMaterial({ color: '#cbc7be', roughness: 0.78 });
  const graniteDark = new THREE.MeshStandardMaterial({ color: '#464b53', roughness: 0.82 });
  const waterMat = new THREE.MeshStandardMaterial({
    color: '#2563eb',
    roughness: 0.18,
    metalness: 0.25,
  });

  // Central Plaza water pond + guardhouse
  const pondWp = toWorld(-48, 194);
  const pondBorder = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 6.8, 0.24, 24), graniteLight);
  pondBorder.position.set(pondWp.x, 0.12, pondWp.z);
  group.add(pondBorder);
  const pondWater = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 5.8, 0.27, 24), waterMat);
  pondWater.position.set(pondWp.x, 0.14, pondWp.z);
  group.add(pondWater);

  // Granite Clock Tower (step_30_shot_1.png) near 부대복리시설
  placeBox(-96, 184, 2.2, 2.2, 0.6, 0.3, graniteDark);
  placeBox(-96, 184, 1.0, 1.0, 4.4, 2.5, graniteLight);
  placeBox(-96, 184, 1.5, 1.5, 0.9, 5.0, graniteDark);

  // Pureunsol Childcare & Management Office (푸른솔어린이집 · 관리사무소, 2F) between 303동 & 304동
  const brickMat = new THREE.MeshStandardMaterial({ color: '#8f5a47', roughness: 0.86 });
  placeBox(-106, 194, 14, 18, 6.6, 3.3, brickMat);
  placeBox(-106, 194, 14.6, 18.6, 0.6, 6.8, graniteDark);

  // Haeoreum Childcare (해오름어린이집) at NW corner near 301동
  placeBox(44, 152, 11, 13, 5.2, 2.6, brickMat);

  // Lighthouse landmark (등대마을) near north entry
  const lhWp = toWorld(46, 194);
  const lhTower = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 1.4, 5.5, 12),
    new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.7 }),
  );
  lhTower.position.set(lhWp.x, 2.75, lhWp.z);
  lhTower.castShadow = true;
  group.add(lhTower);
  const lhCap = new THREE.Mesh(
    new THREE.ConeGeometry(1.2, 1.3, 12),
    new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.7 }),
  );
  lhCap.position.set(lhWp.x, 6.1, lhWp.z);
  group.add(lhCap);

  // Badminton Court (배드민턴장) near NE 307동
  placePad(48, 222, 14, 10, 0.068, new THREE.MeshStandardMaterial({ map: createBadmintonCourtTexture(), roughness: 0.88 }));

  // 5. Two Playgrounds (South ship-themed Lappset playground + North playground)
  const playMat = new THREE.MeshStandardMaterial({ map: createTealPlaygroundTexture(), roughness: 0.9 });
  const shipRedMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.7 });
  const shipBlueMat = new THREE.MeshStandardMaterial({ color: '#3b82f6', roughness: 0.7 });
  const slideBeigeMat = new THREE.MeshStandardMaterial({ color: '#e7d5be', roughness: 0.65 });

  // South Ship Playground (in front of 303동, pLocal (-74, 192))
  placePad(-74, 192, 17, 15, 0.08, playMat);
  placeBox(-74, 192, 6.5, 2.8, 2.4, 1.2, shipRedMat);
  placeBox(-74, 192, 3.2, 2.6, 1.6, 3.1, shipBlueMat);
  placeBox(-74, 195, 1.5, 3.2, 0.7, 1.4, slideBeigeMat);

  // North Playground (between 302동 and 306/307동, pLocal (-12, 192))
  placePad(-12, 192, 16, 14, 0.08, playMat);
  placeBox(-12, 192, 3.0, 3.0, 3.2, 1.6, shipBlueMat);
  placeBox(-12, 195, 1.4, 2.6, 0.6, 1.1, slideBeigeMat);

  // 6. North Main Granite Gate (between 301동 & 307동)
  const gateX = 58;
  const gateZ = 194;
  placeBox(gateX, gateZ - 6.5, 1.6, 1.6, 5.4, 2.7, graniteLight);
  placeBox(gateX, gateZ + 6.5, 1.6, 1.6, 5.4, 2.7, graniteLight);
  placeBox(gateX, gateZ, 1.8, 15.2, 1.4, 6.1, graniteDark);

  // 7. Rich Landscaping Trees (Cherry blossom + Pine + Deciduous) & Streetlamps
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c4033', roughness: 0.94 });
  const cherryMat = new THREE.MeshStandardMaterial({ color: '#f4a9bd', roughness: 0.9 });
  const pineMat = new THREE.MeshStandardMaterial({ color: '#214e34', roughness: 0.92 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#3b7537', roughness: 0.9 });
  const poleMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.55 });
  const lampBulbMat = new THREE.MeshBasicMaterial({ color: '#fef3c7' });

  const isBlocked = (wx, wz, margin = 3.2) => {
    for (const fp of buildingFootprints || []) {
      if (pointInPolyXZ(wx, wz, fp)) return true;
      for (const v of fp) {
        if (Math.hypot(wx - v.x, wz - v.z) < margin) return true;
      }
    }
    return false;
  };

  const addTree = (px, pz, kind = 'leaf', scale = 1.0) => {
    if (px > 64) return; // Never spill into Meonugeum Elementary School
    const wp = toWorld(px, pz);
    if (isBlocked(wp.x, wp.z)) return;
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18 * scale, 0.24 * scale, 2.3 * scale, 6),
      trunkMat,
    );
    trunk.position.set(wp.x, 1.15 * scale, wp.z);
    trunk.castShadow = true;
    group.add(trunk);

    const crown = new THREE.Mesh(
      kind === 'pine'
        ? new THREE.ConeGeometry(1.75 * scale, 4.2 * scale, 7)
        : new THREE.DodecahedronGeometry(1.85 * scale, 1),
      kind === 'cherry' ? cherryMat : kind === 'pine' ? pineMat : leafMat,
    );
    crown.position.set(wp.x, (kind === 'pine' ? 3.8 : 3.2) * scale, wp.z);
    crown.castShadow = true;
    group.add(crown);
  };

  const rand = seededRand(303);
  for (let x = -148; x <= 56; x += 14) {
    addTree(x, 183, x % 28 === 0 ? 'cherry' : 'leaf', 0.95 + rand() * 0.2);
    addTree(x, 206, x % 28 === 0 ? 'pine' : 'cherry', 0.95 + rand() * 0.2);
    // Outer perimeter tree belts along 하모니로 (z=122) & 해돋이로84번길 (z=245)
    addTree(x, 122, x % 28 === 0 ? 'pine' : 'leaf', 1.05);
    addTree(x, 245, x % 28 === 0 ? 'pine' : 'leaf', 1.05);
  }

  for (let x = -140; x <= 48; x += 24) {
    const wp = toWorld(x, 189);
    if (isBlocked(wp.x, wp.z, 1.5)) continue;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 3.6, 6), poleMat);
    pole.position.set(wp.x, 1.8, wp.z);
    group.add(pole);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), lampBulbMat);
    bulb.position.set(wp.x, 3.7, wp.z);
    group.add(bulb);
  }

  return group;
}
