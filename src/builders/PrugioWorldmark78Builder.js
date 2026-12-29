import * as THREE from 'three';

const pw78TowerTexCache = new Map();
const pw78EndTexCache = new Map();
const pw78LowRiseTexCache = new Map();
const pw78PodiumTexCache = new Map();
let pw78CourtyardTexCache = null;
let pw78PromenadeTexCache = null;
let pw78ParkingTexCache = null;

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function pointInPolyXZ(wx, wz, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const zi = poly[i].z;
    const xj = poly[j].x;
    const zj = poly[j].z;
    const hit = zi > wz !== zj > wz && wx < ((xj - xi) * (wz - zi)) / (zj - zi + 1e-12) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}

/**
 * Ensures XZ polygon winding has negative signed area in (x, z), i.e., CCW in (x, -z),
 * so p0 -> p1 wall edges face outward with UVs running cleanly left-to-right.
 */
function ensureOutwardWindingXZ(pts) {
  if (!Array.isArray(pts) || pts.length < 3) return pts;
  const open = pts.length > 3 && Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].z - pts[pts.length - 1].z) < 0.05
    ? pts.slice(0, -1)
    : pts.slice();

  let twiceArea = 0;
  for (let i = 0; i < open.length; i += 1) {
    const a = open[i];
    const b = open[(i + 1) % open.length];
    twiceArea += a.x * b.z - b.x * a.z;
  }
  if (twiceArea > 0) open.reverse();
  open.push(open[0]);
  return open;
}

function insetPolygonXZ(pts, insetM = 1.4) {
  const open = pts.length > 3 && Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].z - pts[pts.length - 1].z) < 0.05
    ? pts.slice(0, -1)
    : pts.slice();
  let cx = 0;
  let cz = 0;
  for (const p of open) {
    cx += p.x;
    cz += p.z;
  }
  cx /= open.length;
  cz /= open.length;

  const res = open.map((p) => {
    const dx = p.x - cx;
    const dz = p.z - cz;
    const len = Math.hypot(dx, dz) || 1;
    const scale = Math.max(0.4, (len - insetM) / len);
    return { x: cx + dx * scale, z: cz + dz * scale };
  });
  res.push(res[0]);
  return res;
}

/**
 * 2025/2026 Roadview verified Songdo Prugio Worldmark 7·8단지 specs (AAA024):
 * - 7단지 (컨벤시아대로 116, 송도동 22-21): 701동 (19F), 702동 (19F), 7단지 상가·오피스텔동 (5F)
 * - 8단지 (컨벤시아대로 126, 송도동 22-22): 801동 (20F), 802동 (20F), 8단지 상가·오피스텔동 (5F)
 * Exterior: original silver-white/light-gray horizontal curtain-wall spandrels (#dce2e8),
 * sky-blue/teal ribbon glazing (#3b738c), and continuous dark charcoal granite 1F-2F retail podium (#27292d).
 */
const AAA024_SPECS = {
  '701': {
    name: '송도푸르지오월드마크 7단지 701동',
    complex: 7,
    dong: '701',
    floors: 19,
    wallH: 60.0,
    podiumH: 8.5,
    podiumSigns: [
      { bg: '#0f766e', txt: '설레이는의원 · 피부과' },
      { bg: '#b45309', txt: '소싯적 청춘을 요리하다' },
      { bg: '#4d7c0f', txt: 'PRUGIO WORLDMARK 7' },
      { bg: '#1e3a8a', txt: '행복나라 · 공인중개사' },
    ],
  },
  '702': {
    name: '송도푸르지오월드마크 7단지 702동',
    complex: 7,
    dong: '702',
    floors: 19,
    wallH: 60.0,
    podiumH: 8.5,
    podiumSigns: [
      { bg: '#1e3a8a', txt: '설레이는의원 2F' },
      { bg: '#334155', txt: '7단지 입주민 로비' },
      { bg: '#4d7c0f', txt: 'PRUGIO WORLDMARK 7' },
      { bg: '#7c2d12', txt: '베이커리 · 카페' },
    ],
  },
  '7-wing': {
    name: '송도푸르지오월드마크 7단지 상가·오피스텔동',
    complex: 7,
    dong: '703',
    floors: 5,
    wallH: 19.5,
    podiumH: 8.2,
    podiumSigns: [
      { bg: '#334155', txt: 'PRUGIO 7 ARCADE' },
      { bg: '#0369a1', txt: '치과 · 클리닉' },
      { bg: '#78350f', txt: '에스프레소 바 · 카페' },
      { bg: '#15803d', txt: 'GS25 · 생활편의' },
    ],
  },
  '801': {
    name: '송도푸르지오월드마크 8단지 801동',
    complex: 8,
    dong: '801',
    floors: 20,
    wallH: 63.0,
    podiumH: 8.5,
    podiumSigns: [
      { bg: '#1e3a8a', txt: '대양주 · 제철 해산물' },
      { bg: '#18181b', txt: '라무진 인천송도점' },
      { bg: '#4d7c0f', txt: 'PRUGIO WORLDMARK 8' },
      { bg: '#991b1b', txt: '마이 따 · 한식' },
    ],
  },
  '802': {
    name: '송도푸르지오월드마크 8단지 802동',
    complex: 8,
    dong: '802',
    floors: 20,
    wallH: 63.0,
    podiumH: 8.5,
    podiumSigns: [
      { bg: '#78350f', txt: '커넛츠 · DESSERT CAFE' },
      { bg: '#334155', txt: '8단지 입주민 로비' },
      { bg: '#4d7c0f', txt: 'PRUGIO WORLDMARK 8' },
      { bg: '#1e293b', txt: '안돈 오마카세' },
    ],
  },
  '8-wing': {
    name: '송도푸르지오월드마크 8단지 상가·오피스텔동',
    complex: 8,
    dong: '803',
    floors: 5,
    wallH: 19.5,
    podiumH: 8.2,
    podiumSigns: [
      { bg: '#334155', txt: 'PRUGIO 8 PLAZA' },
      { bg: '#1e40af', txt: '월드마크 공인중개사' },
      { bg: '#0f766e', txt: '필라테스 · 뷰티샵' },
      { bg: '#b45309', txt: '브런치 · 주점' },
    ],
  },
};

function createTowerCurtainWallTexture(floors = 19) {
  if (pw78TowerTexCache.has(floors)) return pw78TowerTexCache.get(floors);

  const wPx = 512;
  const hPx = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#dce2e8';
  ctx.fillRect(0, 0, wPx, hPx);

  const shaftFloors = Math.max(12, floors - 2);
  const floorH = hPx / shaftFloors;
  for (let f = 0; f < shaftFloors; f += 1) {
    const y = f * floorH;
    // Horizontal sky-blue / teal reflective curtain-wall ribbon window band
    ctx.fillStyle = '#3b738c';
    ctx.fillRect(16, y + floorH * 0.14, wPx - 32, floorH * 0.56);
    ctx.fillStyle = 'rgba(173, 222, 242, 0.28)';
    ctx.fillRect(22, y + floorH * 0.18, wPx - 44, floorH * 0.24);

    // Narrow silver-white vertical mullions
    ctx.fillStyle = '#cbd5e1';
    for (let x = 56; x < wPx - 20; x += 44) {
      ctx.fillRect(x, y + floorH * 0.14, 3.5, floorH * 0.56);
    }
    // Subtle spandrel horizontal seam
    ctx.fillStyle = 'rgba(100, 116, 139, 0.28)';
    ctx.fillRect(0, y, wPx, 2);
  }

  // Light-gray stone/panel vertical corner piers
  ctx.fillStyle = '#d5dae0';
  ctx.fillRect(0, 0, 20, hPx);
  ctx.fillRect(wPx - 20, 0, 20, hPx);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  pw78TowerTexCache.set(floors, tex);
  return tex;
}

function createTowerEndWallTexture(dongLabel = '701') {
  if (pw78EndTexCache.has(dongLabel)) return pw78EndTexCache.get(dongLabel);

  const wPx = 256;
  const hPx = 512;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#d5dae0';
  ctx.fillRect(0, 0, wPx, hPx);

  // Architectural stone joint lines
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.25)';
  ctx.lineWidth = 2;
  for (let y = 0; y < hPx; y += 24) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(wPx, y);
    ctx.stroke();
  }

  // Vertical accent slot
  ctx.fillStyle = '#b8c1cb';
  ctx.fillRect(wPx * 0.42, 0, wPx * 0.16, hPx);

  // Prugio olive/slate mark & dong numeral near upper shaft
  ctx.fillStyle = '#4d7c0f';
  ctx.fillRect(wPx * 0.28, 30, wPx * 0.44, 18);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PRUGIO', wPx * 0.5, 39);

  ctx.fillStyle = '#334155';
  ctx.font = 'bold 42px "Malgun Gothic", sans-serif';
  ctx.fillText(dongLabel, wPx * 0.5, 90);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  pw78EndTexCache.set(dongLabel, tex);
  return tex;
}

function createPodiumTexture(kind = '701') {
  if (pw78PodiumTexCache.has(kind)) return pw78PodiumTexCache.get(kind);

  const spec = AAA024_SPECS[kind] || AAA024_SPECS['701'];
  const wPx = 1024;
  const hPx = 256;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Dark charcoal granite podium base
  ctx.fillStyle = '#27292d';
  ctx.fillRect(0, 0, wPx, hPx);

  // Medium-gray grooved horizontal louver band above storefronts
  ctx.fillStyle = '#646b73';
  ctx.fillRect(0, 10, wPx, 28);
  ctx.fillStyle = '#474e57';
  for (let y = 14; y < 36; y += 6) {
    ctx.fillRect(0, y, wPx, 2);
  }

  // 2F dark-framed glass storefronts
  ctx.fillStyle = '#2b4757';
  for (let x = 24; x < wPx - 36; x += 120) {
    ctx.fillRect(x, 48, 98, 72);
    ctx.fillStyle = 'rgba(253, 230, 138, 0.2)';
    ctx.fillRect(x + 6, 54, 42, 58);
    ctx.fillStyle = '#2b4757';
  }

  // 1F storefronts & signage
  const signs = spec.podiumSigns;
  const slotW = wPx / signs.length;
  signs.forEach((s, idx) => {
    const sx = idx * slotW + 14;
    const sw = slotW - 28;
    ctx.fillStyle = s.bg;
    ctx.fillRect(sx, 136, sw, 28);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.txt, sx + sw * 0.5, 150);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(sx + 4, 168, sw - 8, 84);
    ctx.fillStyle = 'rgba(254, 240, 138, 0.22)';
    ctx.fillRect(sx + 12, 176, sw - 24, 68);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  pw78PodiumTexCache.set(kind, tex);
  return tex;
}

function createLowRiseWingTexture(kind = '7-wing') {
  if (pw78LowRiseTexCache.has(kind)) return pw78LowRiseTexCache.get(kind);

  const spec = AAA024_SPECS[kind] || AAA024_SPECS['7-wing'];
  const wPx = 1024;
  const hPx = 512;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // 3F-5F light-gray curtain-wall officetel upper zone
  ctx.fillStyle = '#dce2e8';
  ctx.fillRect(0, 0, wPx, hPx * 0.6);

  // 1F-2F dark charcoal granite retail podium
  const podiumY = hPx * 0.6;
  ctx.fillStyle = '#27292d';
  ctx.fillRect(0, podiumY, wPx, hPx - podiumY);
  ctx.fillStyle = '#646b73';
  ctx.fillRect(0, podiumY + 4, wPx, 18);

  const floors = 5;
  const floorH = hPx / floors;
  const bays = 8;
  const bayW = wPx / bays;

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    const isPodium = f >= 3;
    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      if (isPodium) {
        ctx.fillStyle = f === 4 ? '#1e293b' : '#2b4757';
        ctx.fillRect(bx + 8, y + floorH * 0.24, bayW - 16, floorH * 0.7);
        ctx.fillStyle = 'rgba(254, 240, 138, 0.22)';
        ctx.fillRect(bx + 14, y + floorH * 0.3, (bayW - 28) * 0.48, floorH * 0.56);
      } else {
        ctx.fillStyle = '#3b738c';
        ctx.fillRect(bx + 8, y + floorH * 0.18, bayW - 16, floorH * 0.64);
        ctx.fillStyle = 'rgba(173, 222, 242, 0.28)';
        ctx.fillRect(bx + 12, y + floorH * 0.22, (bayW - 24) * 0.45, floorH * 0.32);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(bx + bayW * 0.5 - 2, y + floorH * 0.18, 4, floorH * 0.64);
      }
    }
  }

  // 1F signage banners
  const signs = spec.podiumSigns;
  const slotW = wPx / signs.length;
  const y1 = floorH * 4 + 2;
  signs.forEach((s, idx) => {
    const sx = idx * slotW + 14;
    const sw = slotW - 28;
    ctx.fillStyle = s.bg;
    ctx.fillRect(sx, y1, sw, 22);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.txt, sx + sw * 0.5, y1 + 11);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  pw78LowRiseTexCache.set(kind, tex);
  return tex;
}

function getCourtyardPaverTexture() {
  if (pw78CourtyardTexCache) return pw78CourtyardTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#b6b0a5';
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
  tex.repeat.set(6, 6);
  pw78CourtyardTexCache = tex;
  return tex;
}

function getPromenadeTexture() {
  if (pw78PromenadeTexCache) return pw78PromenadeTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#b4a595';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(72, 60, 48, 0.24)';
  ctx.lineWidth = 2;
  for (let p = 0; p <= 256; p += 32) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 256);
    ctx.moveTo(0, p);
    ctx.lineTo(256, p);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 2);
  pw78PromenadeTexCache = tex;
  return tex;
}

function getParkingApronTexture() {
  if (pw78ParkingTexCache) return pw78ParkingTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#40464f';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.8)';
  ctx.lineWidth = 3;
  for (let x = 22; x <= 234; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 12);
    ctx.lineTo(x, 78);
    ctx.moveTo(x, 178);
    ctx.lineTo(x, 244);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.78)';
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.moveTo(12, 128);
  ctx.lineTo(244, 128);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 16px "Malgun Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('7·8단지 지하주차장', 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  pw78ParkingTexCache = tex;
  return tex;
}

function buildExtrudedVolume(pts, yMin, yMax, wallMat, roofHex, name, tileSpanM = 34, endWallMat = null, endThresholdM = 20) {
  const g = new THREE.Group();
  g.name = name;
  const cleanPts = ensureOutwardWindingXZ(pts);

  const frontPos = [];
  const frontUvs = [];
  const frontIdx = [];
  let frontV = 0;
  let frontS = 0;

  const sidePos = [];
  const sideUvs = [];
  const sideIdx = [];
  let sideV = 0;

  for (let i = 0; i < cleanPts.length - 1; i += 1) {
    const p0 = cleanPts[i];
    const p1 = cleanPts[i + 1];
    const segLen = Math.hypot(p1.x - p0.x, p1.z - p0.z);
    if (segLen < 0.2) continue;

    if (endWallMat && segLen <= endThresholdM) {
      sidePos.push(p0.x, yMin, p0.z, p1.x, yMin, p1.z, p1.x, yMax, p1.z, p0.x, yMax, p0.z);
      sideUvs.push(0, 0, 1, 0, 1, 1, 0, 1);
      sideIdx.push(sideV, sideV + 1, sideV + 2, sideV, sideV + 2, sideV + 3);
      sideV += 4;
    } else {
      const u0 = frontS / tileSpanM;
      frontS += segLen;
      const u1 = frontS / tileSpanM;
      frontPos.push(p0.x, yMin, p0.z, p1.x, yMin, p1.z, p1.x, yMax, p1.z, p0.x, yMax, p0.z);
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
    const fm = new THREE.Mesh(fg, wallMat);
    fm.castShadow = true;
    fm.receiveShadow = true;
    g.add(fm);
  }

  if (sidePos.length > 0 && endWallMat) {
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sidePos, 3));
    sg.setAttribute('uv', new THREE.Float32BufferAttribute(sideUvs, 2));
    sg.setIndex(sideIdx);
    sg.computeVertexNormals();
    const sm = new THREE.Mesh(sg, endWallMat);
    sm.castShadow = true;
    sm.receiveShadow = true;
    g.add(sm);
  }

  if (roofHex) {
    const shape = new THREE.Shape();
    cleanPts.forEach((p, idx) => {
      if (idx === 0) shape.moveTo(p.x, -p.z);
      else shape.lineTo(p.x, -p.z);
    });
    shape.closePath();

    const roof = new THREE.Mesh(
      new THREE.ShapeGeometry(shape),
      new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.86 }),
    );
    roof.rotation.x = -Math.PI / 2;
    roof.position.y = yMax + 0.04;
    roof.receiveShadow = true;
    g.add(roof);
  }

  return g;
}

function addTowerRooftopCrown(g, towerWorldPts, yBase, parcelLocalToWorld, hasPrugioSign = false) {
  const open = towerWorldPts.slice(0, -1);
  let cx = 0;
  let cz = 0;
  for (const p of open) {
    cx += p.x;
    cz += p.z;
  }
  cx /= open.length;
  cz /= open.length;

  const wOrigin = parcelLocalToWorld(0, 0);
  const wPlusX = parcelLocalToWorld(10, 0);
  const parcelYaw = Math.atan2(-(wPlusX.z - wOrigin.z), wPlusX.x - wOrigin.x);

  const frameMat = new THREE.MeshStandardMaterial({ color: '#e8edf2', roughness: 0.55 });
  const crownH = 4.8;

  // Perimeter open-frame beams following exact tower footprint
  for (let i = 0; i < open.length; i += 1) {
    const a = open[i];
    const b = open[(i + 1) % open.length];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len < 1) continue;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(len, 1.05, 1.05), frameMat);
    beam.position.set((a.x + b.x) * 0.5, yBase + crownH, (a.z + b.z) * 0.5);
    beam.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
    beam.castShadow = true;
    g.add(beam);

    const col = new THREE.Mesh(new THREE.BoxGeometry(1.1, crownH, 1.1), frameMat);
    col.position.set(a.x, yBase + crownH * 0.5, a.z);
    col.castShadow = true;
    g.add(col);
  }

  // Mechanical / elevator penthouse core
  const pent = new THREE.Mesh(new THREE.BoxGeometry(9.5, 3.6, 8.2), frameMat);
  pent.position.set(cx, yBase + 1.8, cz);
  pent.rotation.y = parcelYaw;
  pent.castShadow = true;
  g.add(pent);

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
      new THREE.BoxGeometry(13.0, 2.8, 0.4),
      new THREE.MeshBasicMaterial({ map: stex }),
    );
    sign.position.set(cx, yBase + crownH + 0.1, cz);
    sign.rotation.y = parcelYaw;
    g.add(sign);
  }
}

function resolveAAA024Kind(wayId, pLocal) {
  if (wayId === 311884725) return '701';
  if (wayId === 311884726) return '702';
  if (wayId === 311884728) return '7-wing';
  if (wayId === 312895049) return '801';
  if (wayId === 312895050) return '802';
  if (wayId === 372677309) return '8-wing';
  if (pLocal.x > -355) {
    if (pLocal.z > -374) return '701';
    return pLocal.x > -302 ? '7-wing' : '702';
  }
  if (pLocal.z > -378) return '801';
  return pLocal.x < -418 ? '8-wing' : '802';
}

/**
 * Builds custom AAA024 buildings (송도푸르지오월드마크 7·8단지) from exact OSM footprints:
 * - 7단지: 701동 (19F), 702동 (19F), 7단지 상가·오피스텔동 (5F)
 * - 8단지: 801동 (20F), 802동 (20F), 8단지 상가·오피스텔동 (5F)
 */
export function buildAAA024BuildingFromFootprint(pts, cx, cz, wayId, pLocal, parcelLocalToWorld) {
  const kind = resolveAAA024Kind(wayId, pLocal);
  const spec = AAA024_SPECS[kind];
  const group = new THREE.Group();
  group.name = `OsmAAA024-${spec.name}`;

  const toWorldRect = (x0, z0, x1, z1) => [
    parcelLocalToWorld(x0, z1),
    parcelLocalToWorld(x1, z1),
    parcelLocalToWorld(x1, z0),
    parcelLocalToWorld(x0, z0),
    parcelLocalToWorld(x0, z1),
  ];

  const wOrigin = parcelLocalToWorld(0, 0);
  const wPlusX = parcelLocalToWorld(10, 0);
  const parcelYaw = Math.atan2(-(wPlusX.z - wOrigin.z), wPlusX.x - wOrigin.x);

  const addLocalBox = (lx, lz, w, d, h, y, mat) => {
    const wp = parcelLocalToWorld(lx, lz);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(wp.x, y, wp.z);
    m.rotation.y = parcelYaw;
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  };

  if (kind === '7-wing' || kind === '8-wing') {
    const wingMat = new THREE.MeshStandardMaterial({
      map: createLowRiseWingTexture(kind),
      roughness: 0.42,
      metalness: 0.22,
      side: THREE.DoubleSide,
    });
    group.add(buildExtrudedVolume(pts, 0, spec.wallH, wingMat, '#cfd4da', `${spec.name}-Body`, 28));

    // Skyview-verified green rooftop garden terrace & parapet walls
    const gardenMat = new THREE.MeshStandardMaterial({ color: '#4f7b47', roughness: 0.9 });
    const tanDeckMat = new THREE.MeshStandardMaterial({ color: '#c79a74', roughness: 0.85 });
    const parapetMat = new THREE.MeshStandardMaterial({ color: '#d5dae0', roughness: 0.72 });
    if (kind === '7-wing') {
      addLocalBox(-283.5, -396.5, 16.0, 18.0, 0.35, spec.wallH + 0.18, gardenMat);
      addLocalBox(-283.5, -406.5, 14.0, 6.0, 0.32, spec.wallH + 0.16, tanDeckMat);
      addLocalBox(-283.5, -399.5, 7.5, 6.0, 2.4, spec.wallH + 1.2, parapetMat);
    } else {
      addLocalBox(-437.5, -400.5, 15.0, 12.0, 0.35, spec.wallH + 0.18, gardenMat);
      addLocalBox(-434.5, -404.5, 7.0, 5.5, 2.4, spec.wallH + 1.2, parapetMat);
    }

    return { group, heightM: spec.wallH, floors: spec.floors, name: spec.name };
  }

  // 2F dark charcoal granite commercial podium covering exact OSM footprint
  const podiumMat = new THREE.MeshStandardMaterial({
    map: createPodiumTexture(kind),
    roughness: 0.62,
    side: THREE.DoubleSide,
  });
  group.add(buildExtrudedVolume(pts, 0, spec.podiumH, podiumMat, '#c79a74', `${spec.name}-Podium`, 30));

  const towerMat = new THREE.MeshStandardMaterial({
    map: createTowerCurtainWallTexture(spec.floors),
    roughness: 0.35,
    metalness: 0.24,
    side: THREE.DoubleSide,
  });
  const endMat = new THREE.MeshStandardMaterial({
    map: createTowerEndWallTexture(spec.dong),
    roughness: 0.76,
    side: THREE.DoubleSide,
  });
  const greenRoofMat = new THREE.MeshStandardMaterial({ color: '#557d47', roughness: 0.9 });

  let towerPts;
  if (kind === '702') {
    // 19F rectangular bar-tower along NW street + planted 2F podium garden on courtyard south half
    towerPts = toWorldRect(-347.5, -412.8, -300.8, -392.2);
    addLocalBox(-324.2, -383.2, 42.0, 12.0, 0.35, spec.podiumH + 0.18, greenRoofMat);
  } else if (kind === '802') {
    // 20F rectangular bar-tower along NW street + planted 2F podium garden on courtyard south half
    towerPts = toWorldRect(-412.0, -406.5, -364.8, -387.8);
    addLocalBox(-388.4, -380.0, 42.0, 11.0, 0.35, spec.podiumH + 0.18, greenRoofMat);
  } else if (kind === '801') {
    // 20F main tower on SW/west shaft + 5F stepped east podium wing with planted terrace
    towerPts = toWorldRect(-446.8, -375.6, -419.5, -331.4);
    const stepWingPts = toWorldRect(-419.5, -365.0, -411.2, -331.4);
    group.add(buildExtrudedVolume(stepWingPts, spec.podiumH, 18.5, towerMat, '#557d47', `${spec.name}-StepWing`, 26));
  } else {
    // 701동: 19F stepped tower inset cleanly on top of exact 2F podium collar
    towerPts = insetPolygonXZ(pts, 1.5);
  }

  group.add(
    buildExtrudedVolume(
      towerPts,
      spec.podiumH,
      spec.wallH,
      towerMat,
      '#cfd4da',
      `${spec.name}-Tower`,
      26,
      endMat,
      20.5,
    ),
  );
  addTowerRooftopCrown(group, towerPts, spec.wallH, parcelLocalToWorld, kind === '701' || kind === '801');

  return { group, heightM: spec.wallH + 4.8, floors: spec.floors, name: spec.name };
}

/**
 * Builds Skyview & Roadview verified AAA024 (송도푸르지오월드마크 7·8단지) landscaping:
 * - Clipped green grass block base inside road-enclosed polygon
 * - Wide SE Convensia-daero promenade, circular pocket plaza, & white tensile canopy
 * - Central vehicle-free striped stone courtyard between 7단지 and 8단지
 * - Children's playground, raised granite planters, pergolas & benches
 * - Main NW granite gatehouse arch & underground parking ramp between 702동 & 802동
 * - Double-row Korean red pines along Convensia-daero & perimeter street trees
 */
export function buildAAA024Landscaping({
  blockPolygon,
  parcelLocalToWorld,
  buildingFootprints,
}) {
  const group = new THREE.Group();
  group.name = 'AAA024PrugioWorldmark78Landscaping';

  const toWorld = (px, pz) => parcelLocalToWorld(px, pz);
  const wOrigin = toWorld(0, 0);
  const wPlusX = toWorld(10, 0);
  const parcelYaw = Math.atan2(-(wPlusX.z - wOrigin.z), wPlusX.x - wOrigin.x);

  const placeBox = (px, pz, w, d, h, y, mat, yawDeg = 0) => {
    const wp = toWorld(px, pz);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(wp.x, y, wp.z);
    m.rotation.y = parcelYaw + (yawDeg * Math.PI) / 180;
    m.castShadow = h > 0.25;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  // 1. Clipped lush grass base inside AAA024 road-enclosed polygon
  if (Array.isArray(blockPolygon) && blockPolygon.length >= 3) {
    const shape = new THREE.Shape();
    blockPolygon.forEach((p, i) => {
      if (i === 0) shape.moveTo(p.x, -p.z);
      else shape.lineTo(p.x, -p.z);
    });
    shape.closePath();

    const base = new THREE.Mesh(
      new THREE.ShapeGeometry(shape),
      new THREE.MeshStandardMaterial({
        color: '#496642',
        roughness: 0.94,
        polygonOffset: true,
        polygonOffsetFactor: 2,
        polygonOffsetUnits: 2,
      }),
    );
    base.rotation.x = -Math.PI / 2;
    base.position.y = 0.03;
    base.receiveShadow = true;
    group.add(base);
  }

  const courtyardMat = new THREE.MeshStandardMaterial({
    map: getCourtyardPaverTexture(),
    roughness: 0.88,
  });
  const promenadeMat = new THREE.MeshStandardMaterial({
    map: getPromenadeTexture(),
    roughness: 0.88,
  });
  const parkingMat = new THREE.MeshStandardMaterial({
    map: getParkingApronTexture(),
    roughness: 0.9,
  });

  // 2. SE Convensia-daero pedestrian promenade & perimeter granite walkways
  placeBox(-358.0, -321.5, 202.0, 9.5, 0.07, 0.052, promenadeMat, 0);
  placeBox(-358.0, -415.5, 200.0, 6.2, 0.07, 0.05, promenadeMat, 0);
  placeBox(-458.5, -369.0, 7.6, 98.0, 0.07, 0.05, promenadeMat, 0);
  placeBox(-258.5, -364.0, 7.2, 96.0, 0.07, 0.05, promenadeMat, 0);

  // 3. Central vehicle-free courtyard between 7단지 (701/702동) & 8단지 (801/802동)
  placeBox(-356.5, -356.0, 88.0, 56.0, 0.08, 0.056, courtyardMat, 0);
  placeBox(-356.5, -388.0, 12.0, 48.0, 0.08, 0.058, courtyardMat, 0);

  // Central circular stone plaza + wooden pergola & seating
  const wpPlaza = toWorld(-357.0, -356.0);
  const plazaRing = new THREE.Mesh(
    new THREE.CylinderGeometry(12.5, 12.5, 0.1, 24),
    new THREE.MeshStandardMaterial({ color: '#c4bdb0', roughness: 0.86 }),
  );
  plazaRing.position.set(wpPlaza.x, 0.08, wpPlaza.z);
  plazaRing.receiveShadow = true;
  group.add(plazaRing);

  const innerMedallion = new THREE.Mesh(
    new THREE.CylinderGeometry(5.6, 5.6, 0.12, 20),
    new THREE.MeshStandardMaterial({ color: '#6b8ba4', roughness: 0.45 }),
  );
  innerMedallion.position.set(wpPlaza.x, 0.1, wpPlaza.z);
  group.add(innerMedallion);

  // Raised granite shrub planters along central N-S promenade spine
  const planterMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.85 });
  const shrubMat = new THREE.MeshStandardMaterial({ color: '#45733e', roughness: 0.9 });
  for (const [px, pz] of [
    [-357.0, -374.0],
    [-357.0, -338.0],
    [-382.0, -356.0],
  ]) {
    placeBox(px, pz, 11.5, 4.2, 0.52, 0.28, planterMat, 0);
    placeBox(px, pz, 10.2, 3.0, 0.68, 0.72, shrubMat, 0);
  }

  // 4. SE Convensia-daero pocket park plaza + white hexagonal tensile shade canopy
  const wpPocket = toWorld(-355.0, -327.0);
  const pocketPad = new THREE.Mesh(
    new THREE.CylinderGeometry(10.5, 10.5, 0.1, 24),
    new THREE.MeshStandardMaterial({ color: '#ccc4b7', roughness: 0.86 }),
  );
  pocketPad.position.set(wpPocket.x, 0.08, wpPocket.z);
  pocketPad.receiveShadow = true;
  group.add(pocketPad);

  const wpSail = toWorld(-376.0, -329.0);
  const sail = new THREE.Mesh(
    new THREE.ConeGeometry(5.6, 1.8, 6),
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.55 }),
  );
  sail.position.set(wpSail.x, 4.1, wpSail.z);
  sail.castShadow = true;
  group.add(sail);
  placeBox(-376.0, -329.0, 0.3, 0.3, 3.4, 1.7, new THREE.MeshStandardMaterial({ color: '#64748b' }), 0);

  // 5. Children's playground (어린이 놀이터) in 7·8단지 central courtyard east lawn
  placeBox(-327.5, -357.0, 18.0, 14.0, 0.1, 0.075, new THREE.MeshStandardMaterial({ color: '#c87148', roughness: 0.9 }), 0);
  placeBox(-327.5, -357.0, 13.0, 9.5, 0.12, 0.09, new THREE.MeshStandardMaterial({ color: '#4c8c9e', roughness: 0.88 }), 0);
  // Slide tower & roof
  placeBox(-329.5, -356.5, 2.8, 2.8, 3.1, 1.55, new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.6 }), 0);
  placeBox(-329.5, -356.5, 3.3, 3.3, 0.6, 3.3, new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.6 }), 0);
  placeBox(-327.2, -356.5, 2.4, 0.9, 1.5, 0.9, new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.5 }), -18);
  // Swing frame
  placeBox(-323.0, -358.0, 3.8, 0.25, 2.5, 1.25, new THREE.MeshStandardMaterial({ color: '#475569' }), 0);

  // 6. NW Main Entrance Gatehouse & Underground Parking Ramp (between 702동 & 802동)
  placeBox(-356.2, -412.5, 13.5, 14.0, 0.09, 0.064, parkingMat, 0);
  const gateMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.68 });
  const gateTrimMat = new THREE.MeshStandardMaterial({ color: '#4d7c0f', roughness: 0.55 });
  const rampGlassMat = new THREE.MeshStandardMaterial({
    color: '#7dd3fc',
    transparent: true,
    opacity: 0.55,
    roughness: 0.2,
  });
  // Gate pillars & overhead PRUGIO arch
  placeBox(-362.0, -414.5, 1.2, 2.4, 4.4, 2.2, gateMat, 0);
  placeBox(-350.5, -414.5, 1.2, 2.4, 4.4, 2.2, gateMat, 0);
  placeBox(-356.2, -414.5, 12.8, 2.2, 1.1, 4.7, gateMat, 0);
  placeBox(-356.2, -414.5, 10.6, 2.3, 0.35, 5.1, gateTrimMat, 0);
  // Guardhouse booth & curved/sloped glass underground ramp canopy
  placeBox(-356.2, -413.2, 2.4, 3.2, 2.6, 1.3, gateMat, 0);
  placeBox(-356.2, -404.5, 8.2, 9.5, 0.25, 2.6, rampGlassMat, 0);
  placeBox(-352.3, -404.5, 0.3, 9.5, 2.6, 1.3, gateMat, 0);
  placeBox(-360.1, -404.5, 0.3, 9.5, 2.6, 1.3, gateMat, 0);

  // Wooden courtyard benches & perimeter bollards
  const woodMat = new THREE.MeshStandardMaterial({ color: '#8a6240', roughness: 0.86 });
  const bollardMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.5, roughness: 0.4 });
  for (const [bx, bz] of [
    [-346.0, -349.0],
    [-368.0, -349.0],
    [-346.0, -363.0],
    [-368.0, -363.0],
    [-344.0, -327.0],
    [-366.0, -327.0],
  ]) {
    placeBox(bx, bz, 2.2, 0.7, 0.5, 0.28, woodMat, 0);
  }
  for (let x = -450; x <= -266; x += 18) {
    placeBox(x, -317.2, 0.14, 0.14, 0.85, 0.45, bollardMat, 0);
  }

  // 7. Korean Red Pines (소나무) & Deciduous Street/Courtyard Trees
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5f4634', roughness: 0.92 });
  const pineMat = new THREE.MeshStandardMaterial({ color: '#2f5b34', roughness: 0.86 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#457640', roughness: 0.86 });

  const isInsideBuilding = (wx, wz) => {
    for (const poly of buildingFootprints || []) {
      if (pointInPolyXZ(wx, wz, poly)) return true;
    }
    return false;
  };

  const rand = seededRand(240708);
  const hasPoly = Array.isArray(blockPolygon) && blockPolygon.length >= 3;
  const addTree = (px, pz, isPine = false, scale = 1) => {
    const wp = toWorld(px, pz);
    if (isInsideBuilding(wp.x, wp.z)) return;
    if (hasPoly && !pointInPolyXZ(wp.x, wp.z, blockPolygon)) return;
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17 * scale, 0.24 * scale, 2.2 * scale, 6),
      trunkMat,
    );
    trunk.position.set(wp.x, 1.1 * scale, wp.z);
    trunk.castShadow = true;
    const crown = isPine
      ? new THREE.Mesh(new THREE.ConeGeometry(1.7 * scale, 3.3 * scale, 7), pineMat)
      : new THREE.Mesh(new THREE.DodecahedronGeometry(1.85 * scale, 1), leafMat);
    crown.position.set(wp.x, (isPine ? 3.45 : 3.2) * scale, wp.z);
    crown.castShadow = true;
    group.add(trunk, crown);
  };

  // SE Convensia-daero double-row Korean red pines & park trees
  for (let x = -456; x <= -264; x += 13) {
    addTree(x, -315.5, true, 1.02 + rand() * 0.14);
    addTree(x + 6, -327.0, rand() > 0.35, 0.92 + rand() * 0.16);
  }
  // SW 컨벤시아대로130번길, NE 해돋이로, & NW street trees
  for (let z = -410; z <= -324; z += 14) {
    addTree(-457.5, z, false, 0.96 + rand() * 0.15);
    addTree(-259.5, z, false, 0.96 + rand() * 0.15);
  }
  for (let x = -450; x <= -266; x += 15) {
    if (Math.abs(x - -356) < 10) continue; // keep main gate driveway clear
    addTree(x, -415.0, false, 0.92 + rand() * 0.15);
  }
  // Central courtyard groves (avoiding central plaza & playground)
  for (const [tx, tz] of [
    [-396, -342],
    [-398, -365],
    [-376, -344],
    [-376, -368],
    [-340, -342],
    [-340, -370],
    [-316, -342],
    [-316, -370],
  ]) {
    addTree(tx, tz, rand() > 0.45, 0.9 + rand() * 0.2);
  }

  return group;
}
