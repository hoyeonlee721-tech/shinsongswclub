import * as THREE from 'three';

const fwTowerTexCache = new Map();
const fwWingTexCache = new Map();
let fwSanggaGTexCache = null;
let fwSanggaHTexCache = null;
let fwHelipadTexCache = null;
let fwPlayTexCache = null;
let fwCourtTexCache = null;
let fwPaverTexCache = null;
let fwParkingTexCache = null;

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Exact OSM outer ring coordinates of 1동 (relation/5488678 -> way/314588044).
 * Overpass way["building"] skips 1동 because its tags reside on the multipolygon relation.
 */
const DONG1_LAT_LON = [
  [37.3911579, 126.6460556],
  [37.3909054, 126.6464006],
  [37.3908279, 126.6465078],
  [37.3909387, 126.6466366],
  [37.3910200, 126.6465334],
  [37.3911322, 126.6466635],
  [37.3913847, 126.6463186],
];

/**
 * Songdo The Sharp First World (송도 더샵 퍼스트월드, AAA015) building inventory
 * verified via Overpass OSM, Namuwiki, and Kakao Map (2026-08 Roadview / Skyview).
 */
export const FIRST_WORLD_ANCHORS = [
  { dong: '1', kind: 'tower', floors: 64, heightM: 237, helipad: true, wayId: 314588044, x: -514.0, z: -204.0 },
  { dong: '2', kind: 'slab', floors: 26, heightM: 88, helipad: false, wayId: 314588046, x: -437.2, z: -171.3 },
  { dong: '3', kind: 'tower', floors: 64, heightM: 237, helipad: true, wayId: 314588047, x: -346.4, z: -139.7 },
  { dong: '4', kind: 'tower', floors: 64, heightM: 237, helipad: true, wayId: 314588048, x: -475.7, z: -17.0 },
  { dong: '5', kind: 'slab', floors: 26, heightM: 88, helipad: false, wayId: 314588052, x: -355.3, z: -0.1 },
  { dong: '6', kind: 'tower', floors: 64, heightM: 237, helipad: true, wayId: 314588053, x: -303.5, z: 53.9 },
  { dong: 'A', kind: 'podium-wing', floors: 7, heightM: 24, helipad: false, wayId: 314588045, x: -452.5, z: -249.8 },
  { dong: 'B', kind: 'podium-wing', floors: 7, heightM: 24, helipad: false, wayId: 376797432, x: -349.8, z: -249.5 },
  { dong: 'C', kind: 'officetel', floors: 22, heightM: 68, helipad: false, wayId: 314588043, x: -299.0, z: -209.1 },
  { dong: 'D', kind: 'podium-wing', floors: 7, heightM: 26, helipad: false, wayId: 314588054, x: -361.9, z: 84.7 },
  { dong: 'E', kind: 'podium-wing', floors: 8, heightM: 30, helipad: false, wayId: 376922765, x: -461.7, z: 84.0 },
  { dong: 'F', kind: 'officetel', floors: 22, heightM: 74, helipad: false, wayId: 314588049, x: -517.0, z: 48.4 },
  { dong: 'G상가', kind: 'sangga-g', floors: 5, heightM: 20, helipad: false, wayId: 314588050, x: -500.7, z: -91.8 },
  { dong: 'H상가', kind: 'sangga-h', floors: 5, heightM: 22, helipad: false, wayId: 314588051, x: -308.6, z: -74.5 },
  { dong: 'I', kind: 'slab', floors: 26, heightM: 88, helipad: false, wayId: 314589313, x: -420.3, z: -125.5 },
];

export function matchFirstWorldAnchor(pLocalX, pLocalZ, wayId = null) {
  if (wayId) {
    const exact = FIRST_WORLD_ANCHORS.find((a) => a.wayId === wayId);
    if (exact) return exact;
  }
  let best = FIRST_WORLD_ANCHORS[0];
  let bestDist = Infinity;
  for (const a of FIRST_WORLD_ANCHORS) {
    const d = Math.hypot(pLocalX - a.x, pLocalZ - a.z);
    if (d < bestDist) {
      bestDist = d;
      best = a;
    }
  }
  return best;
}

/**
 * 2026-08 Kakao Roadview verified high-rise tower & slab facade:
 * - Warm cream / off-white grid cladding (#ebe5d9) or cool metallic-gray accent wing (#8c97a4)
 * - Reflective blue-green / teal curtain-wall glazing (#355f6f) with horizontal mullions
 * - Mechanical refuge louver bands & 1F-2F marble/dark-glass hotel-style podium
 */
function createFirstWorldTowerTexture(floors = 64, metallicWing = false) {
  const key = `${floors}-${metallicWing ? 'metal' : 'cream'}`;
  if (fwTowerTexCache.has(key)) return fwTowerTexCache.get(key);

  const wPx = 512;
  const hPx = floors >= 40 ? 2048 : 1024;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = metallicWing ? '#8e99a6' : '#ebe5d9';
  ctx.fillRect(0, 0, wPx, hPx);

  const fCount = Math.max(18, floors);
  const floorH = hPx / fCount;
  const podiumTop = hPx - floorH * 2.4;

  // Vertical structural frame columns (KPF traditional Korean wall grid motif)
  const bayCols = 4;
  const bayW = wPx / bayCols;
  for (let b = 0; b < bayCols; b += 1) {
    const bx = b * bayW;
    ctx.fillStyle = metallicWing ? '#717d8a' : '#d8d0c2';
    ctx.fillRect(bx, 0, 8, podiumTop);
    ctx.fillRect(bx + bayW - 8, 0, 8, podiumTop);
  }

  // 1F-2F hotel-style marble & dark-glass lobby podium
  ctx.fillStyle = '#c8bca9';
  ctx.fillRect(0, podiumTop, wPx, hPx - podiumTop);
  ctx.fillStyle = '#24323f';
  ctx.fillRect(14, podiumTop + 8, wPx - 28, hPx - podiumTop - 16);
  ctx.fillStyle = 'rgba(253, 230, 138, 0.22)';
  for (let b = 0; b < bayCols; b += 1) {
    ctx.fillRect(b * bayW + 16, podiumTop + 14, bayW - 32, hPx - podiumTop - 28);
  }

  for (let f = 0; f < fCount; f += 1) {
    const y = f * floorH;
    if (y >= podiumTop - 2) continue;

    const isMech = fCount >= 40 && (f === 21 || f === 42);
    // Horizontal grid spandrel
    ctx.fillStyle = metallicWing ? '#66717d' : '#dcd3c4';
    ctx.fillRect(0, y, wPx, Math.max(2, floorH * 0.18));

    for (let b = 0; b < bayCols; b += 1) {
      const gx = b * bayW + 9;
      const gw = bayW - 18;
      const gy = y + floorH * 0.18;
      const gh = floorH * 0.74;

      if (isMech) {
        // Mechanical / refuge louver floor
        ctx.fillStyle = '#525d69';
        ctx.fillRect(gx, gy, gw, gh);
        ctx.fillStyle = '#73808e';
        for (let lx = gx + 6; lx < gx + gw - 4; lx += 10) {
          ctx.fillRect(lx, gy + 2, 4, gh - 4);
        }
      } else {
        // Blue-green reflective curtain-wall glass
        ctx.fillStyle = metallicWing ? '#325868' : '#3a6676';
        ctx.fillRect(gx, gy, gw, gh);
        ctx.fillStyle = 'rgba(155, 212, 228, 0.26)';
        ctx.fillRect(gx + 3, gy + 2, gw * 0.44, gh * 0.6);
        // Thin dark vertical mullions
        ctx.fillStyle = '#253845';
        ctx.fillRect(gx + gw * 0.33, gy, 2, gh);
        ctx.fillRect(gx + gw * 0.67, gy, 2, gh);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  fwTowerTexCache.set(key, tex);
  return tex;
}

/**
 * 2026-08 Kakao Roadview verified perimeter wing facade (A~F동):
 * - 1F-2F: dark-framed retail & lobby curtain wall glass
 * - 3F-4F (or up to 7F): warm golden-ochre horizontally ribbed stone/terracotta cladding (#c9a362)
 *   with narrow vertical blue-green glass slits
 * - 5F+: (on 22F C동/F동) blue-green curtain-wall band + warm cream grid upper shaft
 */
function createFirstWorldPodiumWingTexture(floors = 7, dongLabel = 'A') {
  const key = `${floors}-${dongLabel}`;
  if (fwWingTexCache.has(key)) return fwWingTexCache.get(key);

  const wPx = 1024;
  const hPx = floors > 12 ? 1024 : 512;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  const fCount = Math.max(6, floors);
  const floorH = hPx / fCount;
  const p2Top = hPx - floorH * 2;
  const p4Top = hPx - floorH * 4.5;

  // Upper base: cream grid for tall officetels (C/F), ochre panel for 7-8F wings (A/B/D/E)
  ctx.fillStyle = fCount > 12 ? '#ebe5d9' : '#c9a362';
  ctx.fillRect(0, 0, wPx, hPx);

  // Warm golden-ochre horizontally ribbed 3F-4F band
  const ochreTop = fCount > 12 ? p4Top : 0;
  ctx.fillStyle = '#c9a362';
  ctx.fillRect(0, ochreTop, wPx, p2Top - ochreTop);
  ctx.fillStyle = 'rgba(130, 88, 38, 0.28)';
  for (let y = ochreTop; y < p2Top; y += 8) {
    ctx.fillRect(0, y, wPx, 2);
  }

  // 1F-2F Dark-framed retail glass & stone columns
  ctx.fillStyle = '#c4b8a6';
  ctx.fillRect(0, p2Top, wPx, hPx - p2Top);
  ctx.fillStyle = '#253846';
  ctx.fillRect(0, p2Top + 6, wPx, hPx - p2Top - 10);

  const cols = 6;
  const colW = wPx / cols;
  for (let c = 0; c < cols; c += 1) {
    const cx = c * colW;
    ctx.fillStyle = '#c4b8a6';
    ctx.fillRect(cx, p2Top, 16, hPx - p2Top);
    ctx.fillStyle = 'rgba(165, 216, 232, 0.24)';
    ctx.fillRect(cx + 22, p2Top + 14, colW - 36, (hPx - p2Top) * 0.44);
    ctx.fillStyle = 'rgba(253, 224, 138, 0.22)';
    ctx.fillRect(cx + 22, p2Top + (hPx - p2Top) * 0.56, colW - 36, (hPx - p2Top) * 0.36);

    // Subtle ground-floor tenant signboard
    if (c === 1 || c === 4) {
      ctx.fillStyle = dongLabel === 'F' || dongLabel === 'C' ? '#15803d' : '#1e293b';
      ctx.fillRect(cx + 24, hPx - floorH * 0.92, colW - 44, 18);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 11px "Malgun Gothic", sans-serif';
      ctx.textAlign = 'center';
      const signText =
        dongLabel === 'F'
          ? 'CU 송도포스코2호점'
          : dongLabel === 'C'
            ? 'GS25 퍼스트월드점'
            : 'FIRST WORLD ARCADE';
      ctx.fillText(signText, cx + colW * 0.5, hPx - floorH * 0.92 + 13);
    }
  }

  // Narrow vertical blue-green glass slits through the ochre 3F-4F cladding
  for (let c = 0; c < cols; c += 1) {
    const sx = c * colW + colW * 0.62;
    ctx.fillStyle = '#335d6e';
    ctx.fillRect(sx, ochreTop + 6, colW * 0.2, p2Top - ochreTop - 12);
    ctx.fillStyle = 'rgba(165, 216, 232, 0.26)';
    ctx.fillRect(sx + 3, ochreTop + 8, colW * 0.08, p2Top - ochreTop - 16);
  }

  // Upper 5F+ curtain wall for 22F officetel wings (C동, F동)
  if (fCount > 12) {
    for (let f = 0; f < fCount; f += 1) {
      const y = f * floorH;
      if (y >= ochreTop - 2) continue;
      const isBand5F = y >= ochreTop - floorH * 1.4;
      ctx.fillStyle = isBand5F ? '#315b6b' : '#dcd4c6';
      ctx.fillRect(0, y, wPx, floorH * 0.2);

      for (let c = 0; c < cols; c += 1) {
        const gx = c * colW + (isBand5F ? 2 : 10);
        const gw = colW - (isBand5F ? 4 : 20);
        ctx.fillStyle = '#386475';
        ctx.fillRect(gx, y + floorH * 0.2, gw, floorH * 0.72);
        ctx.fillStyle = 'rgba(165, 216, 232, 0.24)';
        ctx.fillRect(gx + 3, y + floorH * 0.22, gw * 0.44, floorH * 0.56);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  fwWingTexCache.set(key, tex);
  return tex;
}

/**
 * G동상가 (FWC 스포츠센터 · 은혜의교회):
 * Light cream stone piers + wide cool-gray horizontal louver / glass bays across 1F-5F.
 */
function createFirstWorldSanggaGTexture() {
  if (fwSanggaGTexCache) return fwSanggaGTexCache;
  const wPx = 1024;
  const hPx = 384;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#e5dfd3';
  ctx.fillRect(0, 0, wPx, hPx);

  const bays = 4;
  const bayW = wPx / bays;
  for (let b = 0; b < bays; b += 1) {
    const bx = b * bayW + 18;
    const bw = bayW - 36;
    ctx.fillStyle = '#4a5c6a';
    ctx.fillRect(bx, 22, bw, hPx - 34);
    // Horizontal cool-gray aluminum louvers
    ctx.fillStyle = '#9aa5b1';
    for (let ly = 26; ly < hPx - 18; ly += 12) {
      ctx.fillRect(bx + 2, ly, bw - 4, 4);
    }
    // 1F storefront signage
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(bx + 12, hPx - 84, bw - 24, 24);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 14px "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    const label = b < 2 ? 'FWC 스포츠센터' : b === 2 ? '은혜의교회' : '송도바베큐광장 · CAFE';
    ctx.fillText(label, bx + bw * 0.5, hPx - 67);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  fwSanggaGTexCache = tex;
  return tex;
}

/**
 * H동상가 (해돋이로 스트리트몰):
 * Light cool-gray stone panels + deep blue glass + real tenant signs (파리바게뜨·한샘마트·송도신세계약국·CU).
 */
function createFirstWorldSanggaHTexture() {
  if (fwSanggaHTexCache) return fwSanggaHTexCache;
  const wPx = 1024;
  const hPx = 384;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#d3d8de';
  ctx.fillRect(0, 0, wPx, hPx);

  const floors = 5;
  const floorH = hPx / floors;
  const shops = [
    ['파리바게뜨', '#1d4ed8', '#ffffff'],
    ['한샘마트', '#dc2626', '#fef08a'],
    ['송도신세계약국', '#15803d', '#ffffff'],
    ['CU 송도포스코1호점', '#6d28d9', '#bef264'],
  ];

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    ctx.fillStyle = '#aeb6bf';
    ctx.fillRect(0, y, wPx, floorH * 0.22);
    for (let b = 0; b < 4; b += 1) {
      const bx = b * (wPx / 4) + 12;
      const bw = wPx / 4 - 24;
      ctx.fillStyle = '#2d4b63';
      ctx.fillRect(bx, y + floorH * 0.24, bw, floorH * 0.7);
      ctx.fillStyle = 'rgba(186, 230, 253, 0.24)';
      ctx.fillRect(bx + 4, y + floorH * 0.26, bw * 0.42, floorH * 0.54);
      if (f === floors - 1) {
        const [txt, bg, fg] = shops[b];
        ctx.fillStyle = bg;
        ctx.fillRect(bx + 8, y + 4, bw - 16, 22);
        ctx.fillStyle = fg;
        ctx.font = 'bold 13px "Malgun Gothic", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(txt, bx + bw * 0.5, y + 20);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  fwSanggaHTexCache = tex;
  return tex;
}

function createHelipadTexture() {
  if (fwHelipadTexCache) return fwHelipadTexCache;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2f6845';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 98, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(128, 128, 82, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 110px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('H', 128, 132);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  fwHelipadTexCache = tex;
  return tex;
}

function createFirstWorldPaverTexture() {
  if (fwPaverTexCache) return fwPaverTexCache;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#b9ad9b';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(71, 63, 53, 0.22)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 256; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 12);
  fwPaverTexCache = tex;
  return tex;
}

function createFirstWorldPlaygroundTexture() {
  if (fwPlayTexCache) return fwPlayTexCache;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#387654';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#d97706';
  ctx.beginPath();
  ctx.arc(128, 128, 72, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f3e8d2';
  ctx.beginPath();
  ctx.arc(128, 128, 36, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  fwPlayTexCache = tex;
  return tex;
}

function createFirstWorldCourtTexture() {
  if (fwCourtTexCache) return fwCourtTexCache;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2e6f5e';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 24, 216, 208);
  ctx.beginPath();
  ctx.moveTo(20, 128);
  ctx.lineTo(236, 128);
  ctx.moveTo(128, 24);
  ctx.lineTo(128, 232);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  fwCourtTexCache = tex;
  return tex;
}

function createFirstWorldParkingTexture() {
  if (fwParkingTexCache) return fwParkingTexCache;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#474e57';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.78)';
  ctx.lineWidth = 3;
  for (let x = 22; x <= 234; x += 26) {
    ctx.beginPath();
    ctx.moveTo(x, 12);
    ctx.lineTo(x, 90);
    ctx.moveTo(x, 166);
    ctx.lineTo(x, 244);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  fwParkingTexCache = tex;
  return tex;
}

function buildTexturedWalls(pts, wallH, mat, repeatSpanM = 20) {
  const pos = [];
  const uvs = [];
  const idx = [];
  let v = 0;

  for (let i = 0; i < pts.length; i += 1) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len < 0.25) continue;
    const repU = Math.max(1, Math.round(len / repeatSpanM));
    pos.push(a.x, 0, a.z, b.x, 0, b.z, b.x, wallH, b.z, a.x, wallH, a.z);
    uvs.push(0, 0, repU, 0, repU, 1, 0, 1);
    idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
    v += 4;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function buildFlatRoof(pts, roofY, colorHex) {
  const shape = new THREE.Shape();
  pts.forEach((p, idx) => {
    if (idx === 0) shape.moveTo(p.x, -p.z);
    else shape.lineTo(p.x, -p.z);
  });
  shape.closePath();

  const roofMesh = new THREE.Mesh(
    new THREE.ShapeGeometry(shape),
    new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.86 }),
  );
  roofMesh.rotation.x = -Math.PI / 2;
  roofMesh.position.y = roofY;
  roofMesh.receiveShadow = true;
  return roofMesh;
}

/**
 * Builds one Songdo The Sharp First World building from its OSM polygon footprint.
 * - 64F towers (1,3,4,6동): cream + metallic-gray curtain-wall wings, open-center crown (219→237m) + helipad
 * - 26F slabs (2,5,I동) & 22F officetels (C,F동): cream curtain-wall / ochre podium + flat mechanical roof
 * - 5-8F commercial/podium wings (A,B,D,E,G,H동): warm ochre / stone retail podium + green rooftop garden
 */
export function buildFirstWorldBuildingFromFootprint(pts, anchor) {
  const { dong, kind, floors, heightM, helipad } = anchor;
  const g = new THREE.Group();
  g.name = `OsmFirstWorld-${dong}`;

  let cx = 0;
  let cz = 0;
  for (const p of pts) {
    cx += p.x;
    cz += p.z;
  }
  cx /= pts.length;
  cz /= pts.length;

  // Estimate primary axis angle from longest edge
  let bestLen = 0;
  let mainAngle = 0;
  for (let i = 0; i < pts.length; i += 1) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const l = Math.hypot(b.x - a.x, b.z - a.z);
    if (l > bestLen) {
      bestLen = l;
      mainAngle = -Math.atan2(b.z - a.z, b.x - a.x);
    }
  }

  if (kind === 'tower') {
    const shaftH = heightM - 18; // 219m shaft + 18m iconic open-center crown = 237m
    const creamPos = [];
    const creamUvs = [];
    const creamIdx = [];
    let creamV = 0;

    const metalPos = [];
    const metalUvs = [];
    const metalIdx = [];
    let metalV = 0;

    for (let i = 0; i < pts.length; i += 1) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len < 0.25) continue;
      const repU = Math.max(1, Math.round(len / 14));
      // Alternate shorter side wing facets with metallic gray cladding (matching Roadview)
      const isMetallic = len < 22 && i % 2 === 1;
      if (isMetallic) {
        metalPos.push(a.x, 0, a.z, b.x, 0, b.z, b.x, shaftH, b.z, a.x, shaftH, a.z);
        metalUvs.push(0, 0, repU, 0, repU, 1, 0, 1);
        metalIdx.push(metalV, metalV + 1, metalV + 2, metalV, metalV + 2, metalV + 3);
        metalV += 4;
      } else {
        creamPos.push(a.x, 0, a.z, b.x, 0, b.z, b.x, shaftH, b.z, a.x, shaftH, a.z);
        creamUvs.push(0, 0, repU, 0, repU, 1, 0, 1);
        creamIdx.push(creamV, creamV + 1, creamV + 2, creamV, creamV + 2, creamV + 3);
        creamV += 4;
      }
    }

    if (creamPos.length > 0) {
      const cg = new THREE.BufferGeometry();
      cg.setAttribute('position', new THREE.Float32BufferAttribute(creamPos, 3));
      cg.setAttribute('uv', new THREE.Float32BufferAttribute(creamUvs, 2));
      cg.setIndex(creamIdx);
      cg.computeVertexNormals();
      const cm = new THREE.Mesh(
        cg,
        new THREE.MeshStandardMaterial({
          map: createFirstWorldTowerTexture(floors, false),
          roughness: 0.42,
          metalness: 0.2,
          side: THREE.DoubleSide,
        }),
      );
      cm.castShadow = true;
      cm.receiveShadow = true;
      g.add(cm);
    }

    if (metalPos.length > 0) {
      const mg = new THREE.BufferGeometry();
      mg.setAttribute('position', new THREE.Float32BufferAttribute(metalPos, 3));
      mg.setAttribute('uv', new THREE.Float32BufferAttribute(metalUvs, 2));
      mg.setIndex(metalIdx);
      mg.computeVertexNormals();
      const mm = new THREE.Mesh(
        mg,
        new THREE.MeshStandardMaterial({
          map: createFirstWorldTowerTexture(floors, true),
          roughness: 0.38,
          metalness: 0.32,
          side: THREE.DoubleSide,
        }),
      );
      mm.castShadow = true;
      mm.receiveShadow = true;
      g.add(mm);
    }

    g.add(buildFlatRoof(pts, shaftH, '#cfd4da'));

    // Iconic open-center rectangular rooftop crown with warm terracotta soffit & night-lit frame
    const crownGroup = new THREE.Group();
    crownGroup.position.set(cx, shaftH, cz);
    crownGroup.rotation.y = mainAngle;

    const creamFrameMat = new THREE.MeshStandardMaterial({ color: '#ece6da', roughness: 0.55 });
    const soffitMat = new THREE.MeshStandardMaterial({
      color: '#a86544',
      emissive: '#4d2814',
      emissiveIntensity: 0.25,
      roughness: 0.65,
    });
    const spanW = 28;
    const depthD = 18;
    const pierH = 18;

    const pierL = new THREE.Mesh(new THREE.BoxGeometry(5.5, pierH, depthD), creamFrameMat);
    pierL.position.set(-spanW * 0.5 + 2.75, pierH * 0.5, 0);
    pierL.castShadow = true;
    const pierR = new THREE.Mesh(new THREE.BoxGeometry(5.5, pierH, depthD), creamFrameMat);
    pierR.position.set(spanW * 0.5 - 2.75, pierH * 0.5, 0);
    pierR.castShadow = true;

    const topBeam = new THREE.Mesh(new THREE.BoxGeometry(spanW, 3.6, depthD), creamFrameMat);
    topBeam.position.set(0, pierH - 1.8, 0);
    topBeam.castShadow = true;

    const innerSoffit = new THREE.Mesh(new THREE.BoxGeometry(spanW - 11, 1.2, depthD - 1.5), soffitMat);
    innerSoffit.position.set(0, pierH - 3.9, 0);

    crownGroup.add(pierL, pierR, topBeam, innerSoffit);

    if (helipad) {
      const heliPad = new THREE.Mesh(
        new THREE.PlaneGeometry(11.5, 11.5),
        new THREE.MeshStandardMaterial({ map: createHelipadTexture(), roughness: 0.85 }),
      );
      heliPad.rotation.x = -Math.PI / 2;
      heliPad.position.set(0, pierH + 0.08, 0);
      crownGroup.add(heliPad);
    }

    g.add(crownGroup);
    return g;
  }

  // Mid-rise slabs, officetels, and street-facing retail podiums
  let wallTex;
  let repeatSpan = 20;
  let roofColor = '#d4d8dd';

  if (kind === 'slab') {
    wallTex = createFirstWorldTowerTexture(floors, false);
    repeatSpan = 16;
    roofColor = '#cfd4da';
  } else if (kind === 'officetel' || kind === 'podium-wing') {
    wallTex = createFirstWorldPodiumWingTexture(floors, dong);
    repeatSpan = 22;
    roofColor = floors <= 10 ? '#4e7545' : '#cfd4da';
  } else if (kind === 'sangga-g') {
    wallTex = createFirstWorldSanggaGTexture();
    repeatSpan = 26;
    roofColor = '#4e7545';
  } else {
    wallTex = createFirstWorldSanggaHTexture();
    repeatSpan = 24;
    roofColor = '#4e7545';
  }

  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex,
    roughness: kind === 'slab' ? 0.44 : 0.62,
    metalness: kind === 'slab' ? 0.2 : 0.14,
    side: THREE.DoubleSide,
  });
  g.add(buildTexturedWalls(pts, heightM, wallMat, repeatSpan));
  g.add(buildFlatRoof(pts, heightM, roofColor));

  // Mechanical penthouse & roof louver on 22F-26F mid-rise buildings
  if (floors >= 20) {
    const pent = new THREE.Mesh(
      new THREE.BoxGeometry(10, 3.4, 8),
      new THREE.MeshStandardMaterial({ color: '#e5e2da', roughness: 0.65 }),
    );
    pent.position.set(cx, heightM + 1.7, cz);
    pent.rotation.y = mainAngle;
    pent.castShadow = true;
    g.add(pent);
  }

  return g;
}

/**
 * Synthesizes 1동 (relation/5488678, 64F) from its exact 7 OSM lat/lon corners when
 * Overpass way["building"] omits it.
 */
export function buildFirstWorldDong1({ latLonToWorld }) {
  const pts = DONG1_LAT_LON.map(([lat, lon]) => latLonToWorld(lat, lon));
  let cx = 0;
  let cz = 0;
  for (const p of pts) {
    cx += p.x;
    cz += p.z;
  }
  cx /= pts.length;
  cz /= pts.length;

  const anchor = FIRST_WORLD_ANCHORS[0]; // 1동
  const group = buildFirstWorldBuildingFromFootprint(pts, anchor);
  return { group, footprint: pts, cx, cz, anchor };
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
 * Builds Skyview & Namuwiki verified landscaping for AAA015 (송도 더샵 퍼스트월드):
 * - NW-SE central water canal (수로) with pedestrian footbridge & central tea house (티하우스)
 * - 4-Season theme gardens (봄·여름·가을·겨울) & SE reflecting pond (수경시설)
 * - 2 playgrounds (SW & NE) + 2 outdoor badminton courts + Posco Daycare (포스코어린이집)
 * - 4 underground parking ramp loops, East Gate (동문, 해돋이로) & West Gate (서문, 센트럴로)
 */
export function buildFirstWorldLandscaping({
  blockPolygon,
  parcelLocalToWorld,
  buildingFootprints,
}) {
  const group = new THREE.Group();
  group.name = 'FirstWorldLandscapingGroup';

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

  // 1. Lush park base clipped inside AAA015 road-enclosed polygon (inset ~5.5m)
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
      const shrink = Math.max(0.84, (len - 5.5) / len);
      return { x: cx + dx * shrink, z: cz + dz * shrink };
    });

    const shape = new THREE.Shape();
    insetPoly.forEach((p, idx) => {
      if (idx === 0) shape.moveTo(p.x, -p.z);
      else shape.lineTo(p.x, -p.z);
    });
    shape.closePath();

    const lawn = new THREE.Mesh(
      new THREE.ShapeGeometry(shape),
      new THREE.MeshStandardMaterial({
        color: '#43633f',
        roughness: 0.95,
        polygonOffset: true,
        polygonOffsetFactor: 2,
        polygonOffsetUnits: 2,
      }),
    );
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.y = 0.035;
    lawn.receiveShadow = true;
    group.add(lawn);
  }

  // 2. Central courtyard stone promenade & sunken plaza paving
  const paverMat = new THREE.MeshStandardMaterial({
    map: createFirstWorldPaverTexture(),
    roughness: 0.88,
  });
  placePad(-408, -95, 118, 172, 0.052, paverMat);
  placePad(-312, -138, 42, 34, 0.054, paverMat); // East gate plaza (해돋이로)
  placePad(-522, -142, 34, 44, 0.054, paverMat); // West gate / G동 drop-off plaza (센트럴로)

  // 3. Central Water Canal (수로) + Stone Curb + Footbridge + Tea House (티하우스)
  const canalBorderMat = new THREE.MeshStandardMaterial({ color: '#47505a', roughness: 0.84 });
  const waterMat = new THREE.MeshStandardMaterial({
    color: '#256c85',
    roughness: 0.16,
    metalness: 0.28,
  });
  placeBox(-396, -88, 15.5, 152, 0.12, 0.06, canalBorderMat, 8);
  placeBox(-396, -88, 12.6, 149, 0.15, 0.075, waterMat, 8);

  // Pedestrian wooden/stone footbridge crossing the water canal
  const bridgeMat = new THREE.MeshStandardMaterial({ color: '#8f6544', roughness: 0.8 });
  placeBox(-396, -88, 20, 5.2, 0.45, 0.42, bridgeMat, 8);

  // Central Tea House Pavilion (티하우스) beside the canal
  const teaStoneMat = new THREE.MeshStandardMaterial({ color: '#d6cfc4', roughness: 0.8 });
  const teaGlassMat = new THREE.MeshStandardMaterial({ color: '#335566', roughness: 0.3, metalness: 0.2 });
  const teaRoofMat = new THREE.MeshStandardMaterial({ color: '#3b424d', roughness: 0.72 });
  placeBox(-379, -86, 12, 12, 0.35, 0.18, teaStoneMat);
  placeBox(-379, -86, 9.2, 9.2, 3.8, 2.25, teaGlassMat);
  placeBox(-379, -86, 12.8, 12.8, 0.65, 4.45, teaRoofMat);

  // SE Reflecting Pool (수경시설) between 5동 & D동
  placeBox(-358, 42, 32, 14, 0.12, 0.06, canalBorderMat);
  placeBox(-358, 42, 29, 11, 0.15, 0.075, waterMat);

  // 4. Posco Daycare (포스코어린이집, 2F) + 2 Playgrounds + 2 Outdoor Badminton Courts
  const daycareMat = new THREE.MeshStandardMaterial({ color: '#d9c5b2', roughness: 0.82 });
  placeBox(-342, -72, 18, 14, 6.2, 3.1, daycareMat);
  placeBox(-342, -72, 18.8, 14.8, 0.7, 6.4, teaRoofMat);

  const playMat = new THREE.MeshStandardMaterial({ map: createFirstWorldPlaygroundTexture(), roughness: 0.9 });
  const slideMat = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.68 });
  const roofBlueMat = new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.7 });

  for (const [px, pz, w, d] of [
    [-448, -50, 18, 16], // SW playground (near G동 / 4동)
    [-332, -98, 18, 15], // NE playground (near 3동 / H동 / 어린이집)
  ]) {
    placePad(px, pz, w, d, 0.075, playMat);
    placeBox(px, pz, 3.0, 3.0, 3.0, 1.5, slideMat);
    placeBox(px, pz, 3.5, 3.5, 0.7, 3.3, roofBlueMat);
  }

  // Two side-by-side badminton courts NW of 5동
  const courtMat = new THREE.MeshStandardMaterial({ map: createFirstWorldCourtTexture(), roughness: 0.88 });
  placePad(-368, -46, 13, 18, 0.072, courtMat);
  placePad(-352, -46, 13, 18, 0.072, courtMat);

  // 5. Four Underground Parking Ramp Loops & Commercial Surface Parking
  const roadMat = new THREE.MeshStandardMaterial({ color: '#454c55', roughness: 0.9 });
  const rampMat = new THREE.MeshStandardMaterial({ color: '#9c4c40', roughness: 0.85 });
  const parkMat = new THREE.MeshStandardMaterial({ map: createFirstWorldParkingTexture(), roughness: 0.9 });

  // North ramp loop (B/C동 - 2/3동), West ramp (A/1동 - 2동), South ramp (4동 - E/F동), East ramp (5/6동 - D동)
  for (const [rx, rz, rw, rd] of [
    [-372, -195, 42, 16],
    [-475, -182, 22, 34],
    [-448, 38, 42, 16],
    [-332, 38, 36, 16],
  ]) {
    placePad(rx, rz, rw, rd, 0.058, roadMat);
    placePad(rx, rz, rw * 0.48, rd * 0.56, 0.064, rampMat);
  }
  placePad(-296, -135, 16, 26, 0.06, parkMat); // Commercial parking off 해돋이로
  placePad(-518, -148, 14, 24, 0.06, parkMat); // G동 parking off 센트럴로

  // 6. East Gate (동문, 해돋이로) & West Gate (서문, 센트럴로) Granite Portals + Guardhouses
  const gatePillarMat = new THREE.MeshStandardMaterial({ color: '#cfc8bc', roughness: 0.78 });
  const gateBeamMat = new THREE.MeshStandardMaterial({ color: '#333b44', roughness: 0.65 });
  const buildGate = (gx, gz, yawDeg) => {
    placeBox(gx, gz - 5.8, 1.8, 1.8, 5.4, 2.7, gatePillarMat, yawDeg);
    placeBox(gx, gz + 5.8, 1.8, 1.8, 5.4, 2.7, gatePillarMat, yawDeg);
    placeBox(gx, gz, 2.2, 13.6, 1.4, 5.8, gateBeamMat, yawDeg);
    placeBox(gx + (gx < -400 ? 6 : -6), gz - 8.5, 4.4, 3.2, 2.8, 1.4, gateBeamMat, yawDeg);
  };
  buildGate(-276, -135, 0); // 동문 (해돋이로)
  buildGate(-546, -145, 0); // 서문 (센트럴로)

  // 7. Four-Season Landscaping Trees & Perimeter Hedges (filtered out of all building footprints)
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5e4332', roughness: 0.92 });
  const pineMat = new THREE.MeshStandardMaterial({ color: '#2b5532', roughness: 0.88 });
  const summerMat = new THREE.MeshStandardMaterial({ color: '#3f763b', roughness: 0.86 });
  const springMat = new THREE.MeshStandardMaterial({ color: '#f3a8bc', roughness: 0.88 });
  const autumnMat = new THREE.MeshStandardMaterial({ color: '#d97724', roughness: 0.86 });
  const hedgeMat = new THREE.MeshStandardMaterial({ color: '#2d5a2e', roughness: 0.92 });

  const isInsideAnyBuilding = (wx, wz) => {
    for (const poly of buildingFootprints || []) {
      if (pointInPolyXZ(wx, wz, poly)) return true;
    }
    return false;
  };

  const rand = seededRand(15064);
  const addTree = (px, pz, seasonType = 0, scale = 1.0) => {
    const wp = toWorld(px, pz);
    if (isInsideAnyBuilding(wp.x, wp.z)) return;
    const t = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18 * scale, 0.26 * scale, 2.4 * scale, 6),
      trunkMat,
    );
    t.position.set(wp.x, 1.2 * scale, wp.z);
    t.castShadow = true;
    group.add(t);

    let crown;
    if (seasonType === 3) {
      crown = new THREE.Mesh(new THREE.ConeGeometry(1.7 * scale, 3.6 * scale, 7), pineMat);
      crown.position.set(wp.x, 3.7 * scale, wp.z);
    } else {
      const mat = seasonType === 1 ? springMat : seasonType === 2 ? autumnMat : summerMat;
      crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.85 * scale, 1), mat);
      crown.position.set(wp.x, 3.4 * scale, wp.z);
    }
    crown.castShadow = true;
    group.add(crown);
  };

  // Perimeter street-edge trees & boxwood hedges along Convensia-daero, Haedoji-ro, Harmony-ro, Central-ro
  for (let x = -548; x <= -278; x += 18) {
    addTree(x, -268, 0, 1.05);
    addTree(x, 102, 0, 1.05);
    placeBox(x, -264, 12, 1.4, 0.7, 0.35, hedgeMat);
    placeBox(x, 98, 12, 1.4, 0.7, 0.35, hedgeMat);
  }
  for (let z = -255; z <= 92; z += 18) {
    addTree(-270, z, 0, 1.05);
    addTree(-552, z, 0, 1.05);
  }

  // Four-season courtyard groves framing the canal & plazas
  for (let i = 0; i < 88; i += 1) {
    const px = -515 + rand() * 215;
    const pz = -230 + rand() * 295;
    // Keep water canal clear
    if (px > -406 && px < -386 && pz > -165 && pz < -10) continue;
    let seasonType = 0;
    if (px < -420 && pz < -95) seasonType = 1; // Spring cherry grove (NW)
    else if (px >= -420 && pz < -95) seasonType = 0; // Summer lush green (NE)
    else if (px >= -420 && pz >= -95) seasonType = 2; // Autumn maple grove (SE)
    else seasonType = 3; // Winter Korean red pines (SW)
    addTree(px, pz, seasonType, 0.85 + rand() * 0.32);
  }

  return group;
}
