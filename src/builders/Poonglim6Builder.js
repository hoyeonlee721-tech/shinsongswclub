import * as THREE from 'three';

const p6FrontTexCache = new Map();
const p6SideTexCache = new Map();
let p6SanggaTexCache = null;
let p6PlazaTexCache = null;
let p6PlayTexCache = null;
let p6ParkingTexCache = null;

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Songdo Poonglim I-Want Complex 6 (송도풍림아이원 6단지, 601~610동) anchors in parcel-local coords.
 */
export const POONGLIM6_ANCHORS = [
  { dong: '601', floors: 14, x: -191.5, z: 296.6 },
  { dong: '602', floors: 15, x: -189.1, z: 351.0 },
  { dong: '603', floors: 15, x: -187.4, z: 394.4 },
  { dong: '604', floors: 15, x: -184.5, z: 450.9 },
  { dong: '605', floors: 10, x: -183.7, z: 499.4 },
  { dong: '606', floors: 10, x: -116.7, z: 483.0 },
  { dong: '607', floors: 10, x: -56.5, z: 479.9 },
  { dong: '608', floors: 15, x: -91.5, z: 419.6 },
  { dong: '609', floors: 13, x: -77.7, z: 359.4 },
  { dong: '610', floors: 14, x: -79.3, z: 298.8 },
];

export function matchPoonglim6Anchor(pLocalX, pLocalZ) {
  let best = POONGLIM6_ANCHORS[0];
  let bestDist = Infinity;
  for (const a of POONGLIM6_ANCHORS) {
    const d = Math.hypot(pLocalX - a.x, pLocalZ - a.z);
    if (d < bestDist) {
      bestDist = d;
      best = a;
    }
  }
  return best;
}

/**
 * Aug 2026 Kakao Roadview verified original paint (구도색) for ALL 10 buildings of Complex 6:
 * - Cream / off-white main walls (#eceae0)
 * - Sage-green vertical accent bands (#738e6f) along cores & window piers
 * - Warm brown/terracotta 1-2F stone base (#8c674f) & horizontal accent trim
 */
function createPoonglim6FrontTexture(floors = 15, dongLabel = '610') {
  const key = `${floors}-${dongLabel}`;
  if (p6FrontTexCache.has(key)) return p6FrontTexCache.get(key);

  const wPx = 1024;
  const hPx = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Cream / off-white original exterior base
  ctx.fillStyle = '#eceae0';
  ctx.fillRect(0, 0, wPx, hPx);

  const fCount = Math.max(10, floors);
  const floorH = hPx / fCount;
  const podiumTop = hPx - floorH * 2;

  // Vertical sage-green accent bands along stairwell core & outer piers
  const bayCols = 2;
  const bayW = wPx / bayCols;
  for (let b = 0; b < bayCols; b += 1) {
    const bx = b * bayW;
    ctx.fillStyle = '#738e6f';
    ctx.fillRect(bx + 6, 0, bayW * 0.08, podiumTop);
    ctx.fillRect(bx + bayW * 0.72, 0, bayW * 0.22, hPx);
  }

  // 1-2F Warm brown/terracotta stone podium
  ctx.fillStyle = '#8b6850';
  ctx.fillRect(0, podiumTop, wPx, hPx - podiumTop);
  ctx.fillStyle = '#a88367';
  ctx.fillRect(0, podiumTop - 5, wPx, 7);

  for (let f = 0; f < fCount; f += 1) {
    const y = f * floorH;
    const is1F = f === fCount - 1;

    ctx.fillStyle = y >= podiumTop ? '#6f513d' : 'rgba(138, 128, 114, 0.28)';
    ctx.fillRect(0, y, wPx, 3);

    for (let b = 0; b < bayCols; b += 1) {
      const bx = b * bayW;
      if (is1F) {
        const entX = bx + bayW * 0.35;
        const entW = bayW * 0.32;
        ctx.fillStyle = '#c4baa8';
        ctx.fillRect(entX, y + 4, entW, floorH - 4);
        ctx.fillStyle = '#5c493b';
        ctx.fillRect(entX + 4, y + 4, entW - 8, floorH * 0.2);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 14px "Malgun Gothic", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(dongLabel, entX + entW * 0.5, y + floorH * 0.18);
        ctx.fillStyle = '#1f2937';
        ctx.fillRect(entX + entW * 0.2, y + floorH * 0.34, entW * 0.6, floorH * 0.64);
      } else {
        const winY = y + floorH * 0.16;
        const winH = floorH * 0.62;
        ctx.fillStyle = '#334a58';
        ctx.fillRect(bx + bayW * 0.12, winY, bayW * 0.34, winH);
        ctx.fillRect(bx + bayW * 0.5, winY, bayW * 0.16, winH);
        ctx.fillStyle = 'rgba(220, 236, 244, 0.24)';
        ctx.fillRect(bx + bayW * 0.14, winY + 2, bayW * 0.14, winH * 0.45);
        ctx.fillStyle = '#e5e2d7';
        ctx.fillRect(bx + bayW * 0.12, winY + winH, bayW * 0.34, floorH * 0.16);
        // Stairwell window shaft inside sage-green core
        ctx.fillStyle = '#3c4d49';
        ctx.fillRect(bx + bayW * 0.77, y + floorH * 0.1, bayW * 0.12, floorH * 0.78);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  p6FrontTexCache.set(key, tex);
  return tex;
}

/**
 * Side gable wall for Complex 6 (구도색):
 * - Cream base + sage-green vertical edge stripes + brown 1-2F base
 * - Top oval "i-want" emblem + 3-digit dong number (601~610)
 */
function createPoonglim6SideTexture(dongLabel = '610', floors = 14) {
  const key = `${dongLabel}-${floors}`;
  if (p6SideTexCache.has(key)) return p6SideTexCache.get(key);

  const wPx = 256;
  const hPx = 512;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#eceae0';
  ctx.fillRect(0, 0, wPx, hPx);

  // Sage-green vertical edge bands matching Roadview (step_400_shot_1.png)
  ctx.fillStyle = '#738e6f';
  ctx.fillRect(0, 0, 32, hPx);
  ctx.fillRect(wPx - 32, 0, 32, hPx);

  // Brown 1-2F base
  const brickH = Math.round((hPx / Math.max(10, floors)) * 2.0);
  ctx.fillStyle = '#8b6850';
  ctx.fillRect(0, hPx - brickH, wPx, brickH);

  // Top oval "i-want" emblem
  ctx.save();
  ctx.translate(wPx * 0.5, 58);
  ctx.rotate(-0.14);
  ctx.strokeStyle = '#5f7a5c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 42, 16, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#5f7a5c';
  ctx.font = 'italic bold 18px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('i-want', 0, 1);
  ctx.restore();

  ctx.fillStyle = '#3f4a44';
  ctx.font = 'bold 44px "Malgun Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(dongLabel, wPx * 0.5, 120);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  p6SideTexCache.set(key, tex);
  return tex;
}

function createPoonglim6SanggaTexture() {
  if (p6SanggaTexCache) return p6SanggaTexCache;

  const wPx = 1024;
  const hPx = 384;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Light grey / silver panel cladding (step_400_shot_1.png)
  ctx.fillStyle = '#cfd4da';
  ctx.fillRect(0, 0, wPx, hPx);

  ctx.strokeStyle = 'rgba(71, 85, 105, 0.28)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= wPx; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, hPx);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, hPx * 0.48);
  ctx.lineTo(wPx, hPx * 0.48);
  ctx.stroke();

  // 2F windows + sign
  ctx.fillStyle = '#475569';
  ctx.fillRect(48, 86, 420, 74);
  ctx.fillRect(530, 86, 440, 74);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(56, 92, 404, 62);
  ctx.fillRect(538, 92, 424, 62);

  ctx.fillStyle = '#b91c1c';
  ctx.font = 'bold 26px "Malgun Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('송도신도서 · 피아노학원', 260, 178);

  // 1F Storefronts (Design studio + Real estate)
  const sy = hPx * 0.54;
  const shH = hPx * 0.42;
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(48, sy, 420, 44);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('DESIGN STUDIO · 풍림6단지공인중개사', 258, sy + 29);
  ctx.fillStyle = '#dbe4ee';
  ctx.fillRect(54, sy + 48, 408, shH - 52);

  ctx.fillStyle = '#0f766e';
  ctx.fillRect(530, sy, 440, 44);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('논술학원 · 생활편의', 750, sy + 29);
  ctx.fillStyle = '#dbe4ee';
  ctx.fillRect(536, sy + 48, 428, shH - 52);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  p6SanggaTexCache = tex;
  return tex;
}

function createPoonglim6PlazaPaverTexture() {
  if (p6PlazaTexCache) return p6PlazaTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Reddish-brown & beige/grey interlocking pavers (step_333_shot_4.png)
  ctx.fillStyle = '#9c6e5b';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#b8b2a6';
  ctx.fillRect(0, 96, 256, 64);
  ctx.strokeStyle = 'rgba(40, 32, 28, 0.3)';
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
  tex.repeat.set(5, 5);
  p6PlazaTexCache = tex;
  return tex;
}

function createBluePlaygroundTexture() {
  if (p6PlayTexCache) return p6PlayTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#2563eb';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#60a5fa';
  ctx.beginPath();
  ctx.arc(128, 128, 72, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  p6PlayTexCache = tex;
  return tex;
}

function createParkingTexture() {
  if (p6ParkingTexCache) return p6ParkingTexCache;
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
  p6ParkingTexCache = tex;
  return tex;
}

export function buildPoonglim6AptFromFootprint(pts, heightM = 41.3, dongLabel = '610') {
  const g = new THREE.Group();
  g.name = `OsmPoonglim6-${dongLabel}`;
  const floors = Math.max(10, Math.round(heightM / 2.95));
  const wallH = Math.max(28, heightM);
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

    if (segLen <= 17.5) {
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
        map: createPoonglim6FrontTexture(floors, dongLabel),
        roughness: 0.78,
        metalness: 0.05,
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
        map: createPoonglim6SideTexture(dongLabel, floors),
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
    new THREE.MeshStandardMaterial({ color: '#d5d2c8', roughness: 0.88 }),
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
    new THREE.BoxGeometry(6.8, 3.1, 5.2),
    new THREE.MeshStandardMaterial({ color: '#e2dfd5', roughness: 0.85 }),
  );
  pent.position.set(cx, wallH + 1.55, cz);
  pent.castShadow = true;
  g.add(pent);

  const parapetPts = pts.map((p) => new THREE.Vector3(p.x, wallH + 0.6, p.z));
  g.add(
    new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(parapetPts),
      new THREE.LineBasicMaterial({ color: '#94a391' }),
    ),
  );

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
 * Builds complete interior landscaping, plazas, 3 tensile canopy pergolas,
 * 2 blue-surfaced playgrounds, 2F NW corner commercial building, management office,
 * curved main gate & guardhouse, parking bays, and trees for AAA016 (송도풍림아이원 6단지).
 */
export function buildPoonglim6Landscaping({
  blockPolygon,
  parcelLocalToWorld,
  buildingFootprints,
}) {
  const group = new THREE.Group();
  group.name = 'Poonglim6LandscapingGroup';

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

  // 1. Green turf base clipped neatly inside AAA016 block polygon (inset ~5.5m from public roads)
  if (Array.isArray(blockPolygon) && blockPolygon.length >= 3) {
    let cx = 0;
    let cz = 0;
    for (const p of blockPolygon) {
      cx += p.x;
      cz += p.z;
    }
    cx /= blockPolygon.length;
    cz /= blockPolygon.length;

    const insetPoly = blockPolygon.map((p) => {
      const dx = p.x - cx;
      const dz = p.z - cz;
      const len = Math.hypot(dx, dz) || 1;
      const shrink = Math.max(0.8, (len - 5.5) / len);
      return { x: cx + dx * shrink, z: cz + dz * shrink };
    });

    const lawnShape = new THREE.Shape();
    insetPoly.forEach((p, idx) => {
      if (idx === 0) lawnShape.moveTo(p.x, -p.z);
      else lawnShape.lineTo(p.x, -p.z);
    });
    lawnShape.closePath();

    const lawnMesh = new THREE.Mesh(
      new THREE.ShapeGeometry(lawnShape),
      new THREE.MeshStandardMaterial({
        color: '#3c6138',
        roughness: 0.96,
        polygonOffset: true,
        polygonOffsetFactor: 2,
        polygonOffsetUnits: 2,
      }),
    );
    lawnMesh.rotation.x = -Math.PI / 2;
    lawnMesh.position.y = 0.035;
    lawnMesh.receiveShadow = true;
    group.add(lawnMesh);
  }

  // 2. Internal driveway network & surface parking bays
  const roadMat = new THREE.MeshStandardMaterial({ color: '#4f5660', roughness: 0.92 });
  placePad(-134, 344, 7.4, 152, 0.055, roadMat); // Main gate entrance road inward (z=268..420)
  placePad(-138, 424, 56, 7.2, 0.055, roadMat); // South loop toward 604/605/606
  placePad(-94, 456, 7.0, 74, 0.055, roadMat); // Connector toward 606/607

  const parkingMat = new THREE.MeshStandardMaterial({
    map: createParkingTexture(),
    roughness: 0.9,
  });
  placePad(-110, 332, 16, 48, 0.06, parkingMat); // Between 610/609 and entrance road
  placePad(-146, 456, 22, 34, 0.06, parkingMat); // Large surface lot between 604/605 and 606
  placePad(-52, 502, 22, 16, 0.06, parkingMat); // North-east lot beside 607

  // 3. Central Plaza, Interlocking Pavers, 3 Tensile Canopy Pergolas & Pond
  const paverMat = new THREE.MeshStandardMaterial({
    map: createPoonglim6PlazaPaverTexture(),
    roughness: 0.88,
  });
  // Circular-feel central plaza at pLocal (-142, 375) (between 602/603 and 608/609)
  placePad(-142, 375, 36, 40, 0.07, paverMat);
  placePad(-136, 385, 6.0, 178, 0.068, paverMat); // Main E-W/N-S pedestrian walkway
  placePad(-108, 396, 86, 5.2, 0.068, paverMat);

  // 3 White Tensile Canopy Pergolas on Central Plaza (step_333_shot_4.png)
  const canopyMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.72, side: THREE.DoubleSide });
  const poleMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.55 });
  for (const [cx, cz] of [
    [-148, 368],
    [-140, 378],
    [-132, 368],
  ]) {
    const cWp = toWorld(cx, cz);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 3.2, 8), poleMat);
    pole.position.set(cWp.x, 1.6, cWp.z);
    group.add(pole);
    const tent = new THREE.Mesh(new THREE.ConeGeometry(3.1, 1.5, 6), canopyMat);
    tent.position.set(cWp.x, 3.6, cWp.z);
    tent.castShadow = true;
    group.add(tent);
  }

  // Water feature in central plaza
  const waterMat = new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.18, metalness: 0.25 });
  const stoneRimMat = new THREE.MeshStandardMaterial({ color: '#cbc7be', roughness: 0.8 });
  const pondWp = toWorld(-140, 392);
  const pondRim = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 5.8, 0.24, 20), stoneRimMat);
  pondRim.position.set(pondWp.x, 0.12, pondWp.z);
  group.add(pondRim);
  const pondWater = new THREE.Mesh(new THREE.CylinderGeometry(4.9, 4.9, 0.27, 20), waterMat);
  pondWater.position.set(pondWp.x, 0.14, pondWp.z);
  group.add(pondWater);

  // 4. NW Corner 2F Commercial Building (상가: pLocal (-152, 279)) & Management Office (pLocal (-76, 446))
  placeBox(
    -152,
    279,
    18,
    13,
    7.6,
    3.8,
    new THREE.MeshStandardMaterial({
      map: createPoonglim6SanggaTexture(),
      roughness: 0.72,
      metalness: 0.12,
    }),
  );
  placeBox(-152, 279, 18.6, 13.6, 0.5, 7.8, new THREE.MeshStandardMaterial({ color: '#474e57', roughness: 0.85 }));

  // Management Office / Senior Center (관리사무소/경로당) NE of 608동
  const mgmtWallMat = new THREE.MeshStandardMaterial({ color: '#d8d0c4', roughness: 0.84 });
  placeBox(-76, 446, 14, 12, 5.6, 2.8, mgmtWallMat);
  placeBox(-76, 446, 14.6, 12.6, 0.5, 5.8, new THREE.MeshStandardMaterial({ color: '#525860', roughness: 0.84 }));

  // 5. Two Blue-Surfaced Playgrounds (between 601/610 plaza and between 606/607)
  const playMat = new THREE.MeshStandardMaterial({ map: createBluePlaygroundTexture(), roughness: 0.9 });
  const redPlayMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.65 });
  const yellowPlayMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.65 });

  for (const [px, pz] of [
    [-146, 336],
    [-86, 480],
  ]) {
    placePad(px, pz, 15, 13, 0.08, playMat);
    placeBox(px, pz, 3.0, 3.0, 2.8, 1.4, redPlayMat);
    placeBox(px, pz, 3.4, 3.4, 0.8, 3.1, yellowPlayMat);
    placeBox(px + 2.5, pz, 2.2, 1.0, 0.4, 1.0, redPlayMat);
  }

  // 6. NW Main Gate Sign Wall & Stone-Clad Guardhouse (해돋이로84번길 입구: pLocal (-134, 266))
  const gateBrickMat = new THREE.MeshStandardMaterial({ color: '#9c7c63', roughness: 0.86 });
  const guardRoofMat = new THREE.MeshStandardMaterial({ color: '#646b75', roughness: 0.84 });
  // Curved sign wall
  placeBox(-123, 267, 8.2, 0.8, 2.5, 1.25, gateBrickMat);
  // Stone-clad guardhouse in center median
  placeBox(-134, 272, 3.6, 4.2, 2.7, 1.35, gateBrickMat);
  placeBox(-134, 272, 4.2, 4.8, 0.6, 2.95, guardRoofMat);

  // 7. Dense Pine, Maple & Deciduous Landscaping Trees + Lamps
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c4033', roughness: 0.94 });
  const pineMat = new THREE.MeshStandardMaterial({ color: '#1e4a30', roughness: 0.92 });
  const mapleMat = new THREE.MeshStandardMaterial({ color: '#c2593f', roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#3b7537', roughness: 0.9 });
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
        ? new THREE.ConeGeometry(1.75 * scale, 4.4 * scale, 7)
        : new THREE.DodecahedronGeometry(1.85 * scale, 1),
      kind === 'maple' ? mapleMat : kind === 'pine' ? pineMat : leafMat,
    );
    crown.position.set(wp.x, (kind === 'pine' ? 3.8 : 3.2) * scale, wp.z);
    crown.castShadow = true;
    group.add(crown);
  };

  const rand = seededRand(606);
  // Central green spine & children's park (어린이공원 around -58, 418)
  for (let z = 286; z <= 510; z += 15) {
    addTree(-128, z, z % 30 === 0 ? 'pine' : 'maple', 1.0 + rand() * 0.2);
    addTree(-158, z, z % 30 === 0 ? 'leaf' : 'pine', 0.95 + rand() * 0.2);
  }
  for (let x = -170; x <= -55; x += 16) {
    addTree(x, 412, x % 32 === 0 ? 'pine' : 'leaf', 1.05);
    addTree(x, 266, x % 32 === 0 ? 'pine' : 'leaf', 1.0);
    addTree(x, 526, x % 32 === 0 ? 'pine' : 'leaf', 1.0);
  }
  // SW & NE perimeter tree belts
  for (let z = 280; z <= 515; z += 16) {
    addTree(-206, z, z % 32 === 0 ? 'pine' : 'leaf', 1.05);
    addTree(-44, z, z % 32 === 0 ? 'pine' : 'maple', 1.0);
  }

  for (let z = 290; z <= 490; z += 24) {
    const wp = toWorld(-138, z);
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
