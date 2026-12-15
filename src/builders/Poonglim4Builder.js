import * as THREE from 'three';

const p4FrontTexCache = new Map();
const p4SideTexCache = new Map();
let p4SanggaFrontCache = null;
let p4PaverTexCache = null;
let p4PlaygroundTexCache = null;
let p4ParkingTexCache = null;

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Songdo Poonglim I-Want Complex 4 (송도풍림아이원 4단지) anchors in parcel-local coords.
 */
export const POONGLIM4_ANCHORS = [
  { dong: '401', floors: 15, x: 280.6, z: 287.8 },
  { dong: '402', floors: 15, x: 339.4, z: 286.2 },
  { dong: '403', floors: 15, x: 372.4, z: 308.4 },
  { dong: '404', floors: 15, x: 227.5, z: 335.1 },
  { dong: '405', floors: 14, x: 311.9, z: 347.2 },
  { dong: '406', floors: 13, x: 369.3, z: 361.1 },
  { dong: '407', floors: 12, x: 367.1, z: 404.2 },
  { dong: '408', floors: 10, x: 246.1, z: 432.9 },
  { dong: '409', floors: 10, x: 322.9, z: 430.5 },
  { dong: '410', floors: 10, x: 359.8, z: 453.2 },
  { dong: '411', floors: 10, x: 240.5, z: 495.8 },
  { dong: '412', floors: 10, x: 298.6, z: 491.0 },
  { dong: '413', floors: 10, x: 340.4, z: 489.2 },
];

export function matchPoonglim4Anchor(pLocalX, pLocalZ) {
  let best = POONGLIM4_ANCHORS[0];
  let bestDist = Infinity;
  for (const a of POONGLIM4_ANCHORS) {
    const d = Math.hypot(pLocalX - a.x, pLocalZ - a.z);
    if (d < bestDist) {
      bestDist = d;
      best = a;
    }
  }
  return best;
}

function drawBrickBand(ctx, x, y, w, h, baseHex, darkHex, lightHex, rows = 8, cols = 20) {
  ctx.fillStyle = baseHex;
  ctx.fillRect(x, y, w, h);
  const bw = w / cols;
  const bh = h / rows;
  for (let r = 0; r < rows; r += 1) {
    const offset = (r % 2) * (bw * 0.5);
    for (let c = -1; c <= cols; c += 1) {
      const bx = x + c * bw + offset;
      const by = y + r * bh;
      const clampedX = Math.max(x, bx);
      const clampedW = Math.min(x + w, bx + bw - 1) - clampedX;
      if (clampedW <= 1) continue;
      ctx.fillStyle = (r + c) % 3 === 0 ? darkHex : (r + c) % 5 === 0 ? lightHex : baseHex;
      ctx.fillRect(clampedX, by + 0.8, clampedW, Math.max(1, bh - 1.5));
    }
  }
}

/**
 * Generates front/rear apartment facade texture matching Complex 4 real photos:
 * - Upper levels: cool off-white (#eaeef2) + sky/blue-gray vertical bay stripes + slate-gray stairwell shaft
 * - 1F: red terracotta brick podium + stone arch portico + blue-gray pediment + gold-frame glass door
 */
function createPoonglim4FrontTexture(floors = 15, dongLabel = '404') {
  const key = `${floors}-${dongLabel}`;
  if (p4FrontTexCache.has(key)) return p4FrontTexCache.get(key);

  const wPx = 1024;
  const hPx = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Cool off-white repainted exterior base
  ctx.fillStyle = '#eaedf1';
  ctx.fillRect(0, 0, wPx, hPx);

  const fCount = Math.max(10, floors);
  const floorH = hPx / fCount;
  const oneFTop = hPx - floorH;

  // Vertical blue-gray & slate-gray architectural bands (two line bays)
  const bayCols = 2;
  const bayW = wPx / bayCols;
  for (let b = 0; b < bayCols; b += 1) {
    const bx = b * bayW;
    // Sky-blue-gray vertical accent stripe on outer pier
    ctx.fillStyle = '#9db1c4';
    ctx.fillRect(bx + 6, 0, bayW * 0.085, oneFTop);
    // Darker slate-gray stairwell core shaft on inner edge
    ctx.fillStyle = '#6f7782';
    ctx.fillRect(bx + bayW * 0.72, 0, bayW * 0.24, hPx);
    // Subtle vertical light-blue panel beside living window
    ctx.fillStyle = '#cfd9e3';
    ctx.fillRect(bx + bayW * 0.1, 0, bayW * 0.58, oneFTop);
  }

  // 1F red-terracotta brick wall base
  drawBrickBand(ctx, 0, oneFTop, wPx, floorH, '#9b503c', '#823f2f', '#b2634c', 8, 28);

  // Horizontal slab joint lines & balcony windows on upper floors
  for (let f = 0; f < fCount; f += 1) {
    const y = f * floorH;
    const is1F = f === fCount - 1;

    ctx.fillStyle = is1F ? '#d6d4ce' : 'rgba(110, 120, 132, 0.28)';
    ctx.fillRect(0, y, wPx, 3);

    for (let b = 0; b < bayCols; b += 1) {
      const bx = b * bayW;
      if (is1F) {
        // 1F Stone arch portico entrance + blue-gray trapezoidal pediment + gold door
        const entX = bx + bayW * 0.36;
        const entW = bayW * 0.3;
        ctx.fillStyle = '#c8c3ba';
        ctx.fillRect(entX, y + 6, entW, floorH - 6);
        // Pediment
        ctx.fillStyle = '#6d8299';
        ctx.fillRect(entX + 4, y + 4, entW - 8, floorH * 0.19);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 14px "Malgun Gothic", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${dongLabel}`, entX + entW * 0.5, y + floorH * 0.17);
        // Gold-framed glass door
        ctx.fillStyle = '#a38043';
        ctx.fillRect(entX + entW * 0.16, y + floorH * 0.32, entW * 0.68, floorH * 0.68);
        ctx.fillStyle = '#1b2836';
        ctx.fillRect(entX + entW * 0.22, y + floorH * 0.37, entW * 0.56, floorH * 0.61);

        // Stairwell window beside door
        ctx.fillStyle = '#475569';
        ctx.fillRect(bx + bayW * 0.76, y + floorH * 0.18, bayW * 0.16, floorH * 0.72);
      } else {
        // Wide apartment balcony window + adjacent bedroom window
        const winY = y + floorH * 0.16;
        const winH = floorH * 0.62;
        ctx.fillStyle = '#334e63';
        ctx.fillRect(bx + bayW * 0.12, winY, bayW * 0.34, winH);
        ctx.fillRect(bx + bayW * 0.5, winY, bayW * 0.16, winH);

        // Window mullion & sky reflection highlight
        ctx.fillStyle = 'rgba(205, 228, 245, 0.25)';
        ctx.fillRect(bx + bayW * 0.14, winY + 3, bayW * 0.14, winH * 0.45);
        ctx.fillStyle = '#d4dbe3';
        ctx.fillRect(bx + bayW * 0.28, winY, 3, winH);

        // White/silver balcony railing below window
        ctx.fillStyle = '#e5e9ef';
        ctx.fillRect(bx + bayW * 0.12, winY + winH, bayW * 0.34, floorH * 0.17);
        ctx.fillStyle = 'rgba(71, 85, 105, 0.45)';
        ctx.fillRect(bx + bayW * 0.12, winY + winH + 2, bayW * 0.34, 2);

        // Stairwell vertical glass window shaft
        ctx.fillStyle = '#3b4a59';
        ctx.fillRect(bx + bayW * 0.76, y + floorH * 0.1, bayW * 0.16, floorH * 0.8);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  p4FrontTexCache.set(key, tex);
  return tex;
}

/**
 * Generates side gable wall texture matching Complex 4 real photos:
 * - Cool off-white base with slate-gray & sky-blue-gray vertical edge stripes
 * - 1F-2F red-terracotta brick corner base
 * - Top blue-teal oval cursive "i-want" emblem + dark gray sans-serif 3-digit dong number
 */
function createPoonglim4SideTexture(dongLabel = '404', floors = 15) {
  const key = `${dongLabel}-${floors}`;
  if (p4SideTexCache.has(key)) return p4SideTexCache.get(key);

  const wPx = 256;
  const hPx = 512;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Cool off-white gable wall
  ctx.fillStyle = '#eaeef2';
  ctx.fillRect(0, 0, wPx, hPx);

  // Left/right slate-gray & sky-blue-gray vertical stripes
  ctx.fillStyle = '#737b86';
  ctx.fillRect(0, 0, 26, hPx);
  ctx.fillStyle = '#9bb0c4';
  ctx.fillRect(26, 0, 18, hPx);
  ctx.fillRect(wPx - 44, 0, 18, hPx);
  ctx.fillStyle = '#737b86';
  ctx.fillRect(wPx - 26, 0, 26, hPx);

  // 1F-2F red brick base
  const brickH = Math.round((hPx / Math.max(10, floors)) * 1.8);
  drawBrickBand(ctx, 0, hPx - brickH, wPx, brickH, '#9b503c', '#823f2f', '#b2634c', 10, 12);

  // Oval "i-want" emblem near top center (teal-slate blue)
  ctx.save();
  ctx.translate(wPx * 0.5, 60);
  ctx.rotate(-0.14);
  ctx.strokeStyle = '#2d688a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 44, 17, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#2d688a';
  ctx.font = 'italic bold 19px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('i-want', 0, 1);
  ctx.restore();

  // Prominent 3-digit dong number below emblem
  ctx.fillStyle = '#334155';
  ctx.font = 'bold 46px "Malgun Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(dongLabel, wPx * 0.5, 124);

  // Subtle floor joint lines
  ctx.fillStyle = 'rgba(100, 116, 139, 0.16)';
  for (let i = 1; i < floors; i += 1) {
    const y = (hPx / floors) * i;
    if (y < hPx - brickH) ctx.fillRect(44, y, wPx - 88, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  p4SideTexCache.set(key, tex);
  return tex;
}

/**
 * Corner 2F shopping building texture matching Complex 4 real photos:
 * - Light pink-beige brick tiles (#c8b1a7)
 * - 2F academy/church signage + 1F beige LED/orange/magenta/green shop signs
 */
function createPoonglim4SanggaTexture() {
  if (p4SanggaFrontCache) return p4SanggaFrontCache;

  const wPx = 1024;
  const hPx = 384;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Light pink-beige brick wall base
  drawBrickBand(ctx, 0, 0, wPx, hPx, '#c7b0a6', '#b39a90', '#d8c5bd', 20, 32);

  // Dark brown masonry plinth at very bottom
  ctx.fillStyle = '#5c463d';
  ctx.fillRect(0, hPx - 20, wPx, 20);

  // Mid-floor concrete band
  const midY = hPx * 0.48;
  ctx.fillStyle = '#dcd4ce';
  ctx.fillRect(0, midY - 4, wPx, 8);

  // 2F windows & signs
  const f2Y = hPx * 0.14;
  const f2H = hPx * 0.25;
  const sign2F = [
    { x: 30, w: 210, bg: '#1e3a8a', fg: '#f8fafc', text: '기쁨이있는교회' },
    { x: 265, w: 210, bg: '#facc15', fg: '#1e293b', text: '뮤엠영어' },
    { x: 510, w: 220, bg: '#1e293b', fg: '#fde047', text: '두서 토론교실' },
    { x: 760, w: 230, bg: '#0f766e', fg: '#f8fafc', text: '피아노 · 미술' },
  ];
  for (const s of sign2F) {
    ctx.fillStyle = '#2d3f4f';
    ctx.fillRect(s.x, f2Y, s.w, f2H);
    ctx.fillStyle = '#a3b8c8';
    ctx.fillRect(s.x + 6, f2Y + 6, s.w - 12, f2H * 0.45);
    ctx.fillStyle = s.bg;
    ctx.fillRect(s.x + 8, f2Y + f2H - 26, s.w - 16, 26);
    ctx.fillStyle = s.fg;
    ctx.font = 'bold 16px "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(s.text, s.x + s.w * 0.5, f2Y + f2H - 7);
  }

  // 1F corner shops: 건원공인중개사 (beige + warm white LED rim), 유니온, 아이스크림, 법원부동산
  const shops1F = [
    { x: 24, w: 225, bg: '#b49a84', rim: '#fff7ed', fg: '#ffffff', text: '건원공인중개사' },
    { x: 270, w: 215, bg: '#ea580c', rim: '#fdba74', fg: '#ffffff', text: '유니온공인중개사' },
    { x: 505, w: 235, bg: '#db2777', rim: '#fbcfe8', fg: '#ffffff', text: '아이스크림 할인점' },
    { x: 762, w: 235, bg: '#166534', rim: '#86efac', fg: '#fef08a', text: '법원부동산' },
  ];
  for (const sh of shops1F) {
    const sy = hPx * 0.54;
    const shH = hPx * 0.41;
    // Outer frame + warm LED border
    ctx.fillStyle = sh.rim;
    ctx.fillRect(sh.x - 3, sy - 3, sh.w + 6, shH + 4);
    // Shop signboard band
    ctx.fillStyle = sh.bg;
    ctx.fillRect(sh.x, sy, sh.w, 46);
    ctx.fillStyle = sh.fg;
    ctx.font = 'bold 19px "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(sh.text, sh.x + sh.w * 0.5, sy + 30);
    // Illuminated glass storefront below
    ctx.fillStyle = '#dce7f0';
    ctx.fillRect(sh.x + 6, sy + 50, sh.w - 12, shH - 54);
    ctx.fillStyle = 'rgba(30, 41, 59, 0.28)';
    ctx.fillRect(sh.x + sh.w * 0.5 - 2, sy + 50, 4, shH - 54);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  p4SanggaFrontCache = tex;
  return tex;
}

/**
 * Red-brown terracotta interlocking pavers + light gray square grid diamond accents
 * observed in Complex 4 central clock-tower plaza & walkway photos.
 */
function createTerracottaGridPaverTexture() {
  if (p4PaverTexCache) return p4PaverTexCache;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#7e483c';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle brick grid joints
  ctx.strokeStyle = 'rgba(42, 22, 18, 0.35)';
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

  // Signature light-gray square grid accent tiles
  const drawAccentSquare = (cx, cy) => {
    ctx.fillStyle = '#b8b6b0';
    ctx.fillRect(cx - 28, cy - 28, 56, 56);
    ctx.fillStyle = '#7e483c';
    ctx.fillRect(cx - 16, cy - 16, 32, 32);
    ctx.fillStyle = '#c8c6bf';
    ctx.fillRect(cx - 6, cy - 6, 12, 12);
  };
  drawAccentSquare(64, 64);
  drawAccentSquare(192, 192);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  p4PaverTexCache = tex;
  return tex;
}

function createGreenPlaygroundTexture() {
  if (p4PlaygroundTexCache) return p4PlaygroundTexCache;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#2d6a4f';
  ctx.fillRect(0, 0, 256, 256);

  // Yellow, orange, and blue geometric urethane motifs
  ctx.fillStyle = '#eab308';
  ctx.beginPath();
  ctx.arc(82, 92, 32, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.arc(172, 118, 26, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(124, 178, 22, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  p4PlaygroundTexCache = tex;
  return tex;
}

function createParkingBayTexture() {
  if (p4ParkingTexCache) return p4ParkingTexCache;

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
  p4ParkingTexCache = tex;
  return tex;
}

/**
 * Builds a Complex 4 apartment building directly on its exact OSM polygon footprint.
 */
export function buildPoonglim4AptFromFootprint(pts, heightM = 44.2, dongLabel = '404') {
  const g = new THREE.Group();
  g.name = `OsmPoonglim4-${dongLabel}`;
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
        map: createPoonglim4FrontTexture(floors, dongLabel),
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
        map: createPoonglim4SideTexture(dongLabel, floors),
        roughness: 0.84,
        metalness: 0.04,
        side: THREE.DoubleSide,
      }),
    );
    sm.castShadow = true;
    sm.receiveShadow = true;
    g.add(sm);
  }

  // Rooftop slab + parapet + elevator penthouse
  const roofShape = new THREE.Shape();
  pts.forEach((p, idx) => {
    if (idx === 0) roofShape.moveTo(p.x, -p.z);
    else roofShape.lineTo(p.x, -p.z);
  });
  roofShape.closePath();

  const roofMesh = new THREE.Mesh(
    new THREE.ShapeGeometry(roofShape),
    new THREE.MeshStandardMaterial({ color: '#cfd4da', roughness: 0.88 }),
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
    new THREE.BoxGeometry(6.8, 3.0, 5.2),
    new THREE.MeshStandardMaterial({ color: '#dbe0e6', roughness: 0.85 }),
  );
  pent.position.set(cx, wallH + 1.5, cz);
  pent.castShadow = true;
  g.add(pent);

  const parapetPts = pts.map((p) => new THREE.Vector3(p.x, wallH + 0.55, p.z));
  g.add(
    new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(parapetPts),
      new THREE.LineBasicMaterial({ color: '#8f98a3' }),
    ),
  );

  return g;
}

/**
 * Builds the 2F corner commercial building (상가) with pink-beige brick facade & charcoal pitched roof.
 */
export function buildPoonglim4SanggaFromFootprint(pts, cx, cz) {
  const g = new THREE.Group();
  g.name = 'OsmPoonglim4-Sangga';
  const wallH = 7.6;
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
      map: createPoonglim4SanggaTexture(),
      roughness: 0.78,
      metalness: 0.06,
      side: THREE.DoubleSide,
    }),
  );
  wallMesh.castShadow = true;
  wallMesh.receiveShadow = true;
  g.add(wallMesh);

  // Dark charcoal hipped roof matching photos
  const eavePts = pts.map((p) => {
    const dx = p.x - cx;
    const dz = p.z - cz;
    const len = Math.hypot(dx, dz) || 1;
    return { x: p.x + (dx / len) * 0.7, z: p.z + (dz / len) * 0.7 };
  });
  const ridgePts = pts.map((p) => ({
    x: cx + (p.x - cx) * 0.34,
    z: cz + (p.z - cz) * 0.34,
  }));

  const roofPos = [];
  const roofIdx = [];
  let rIdx = 0;
  const eaveY = wallH + 0.15;
  const ridgeY = wallH + 2.4;
  for (let i = 0; i < eavePts.length - 1; i += 1) {
    const e0 = eavePts[i];
    const e1 = eavePts[i + 1];
    const r0 = ridgePts[i];
    const r1 = ridgePts[i + 1];
    roofPos.push(e0.x, eaveY, e0.z, e1.x, eaveY, e1.z, r1.x, ridgeY, r1.z, r0.x, ridgeY, r0.z);
    roofIdx.push(rIdx, rIdx + 1, rIdx + 2, rIdx, rIdx + 2, rIdx + 3);
    rIdx += 4;
  }
  const slopeGeo = new THREE.BufferGeometry();
  slopeGeo.setAttribute('position', new THREE.Float32BufferAttribute(roofPos, 3));
  slopeGeo.setIndex(roofIdx);
  slopeGeo.computeVertexNormals();

  const roofMat = new THREE.MeshStandardMaterial({
    color: '#3b3a3f',
    roughness: 0.82,
    side: THREE.DoubleSide,
  });
  const slopeMesh = new THREE.Mesh(slopeGeo, roofMat);
  slopeMesh.castShadow = true;
  slopeMesh.receiveShadow = true;
  g.add(slopeMesh);

  const ridgeShape = new THREE.Shape();
  ridgePts.forEach((p, idx) => {
    if (idx === 0) ridgeShape.moveTo(p.x, -p.z);
    else ridgeShape.lineTo(p.x, -p.z);
  });
  ridgeShape.closePath();
  const ridgeCap = new THREE.Mesh(new THREE.ShapeGeometry(ridgeShape), roofMat);
  ridgeCap.rotation.x = -Math.PI / 2;
  ridgeCap.position.y = ridgeY;
  g.add(ridgeCap);

  return g;
}

/**
 * Builds the 2F Management Office / Daycare / Fitness building (관리사무소).
 */
export function buildPoonglim4MgmtFromFootprint(pts) {
  const shape = new THREE.Shape();
  pts.forEach((p, idx) => {
    if (idx === 0) shape.moveTo(p.x, -p.z);
    else shape.lineTo(p.x, -p.z);
  });
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, { depth: 6.8, bevelEnabled: false });
  const mat = new THREE.MeshStandardMaterial({ color: '#c4b8ac', roughness: 0.85 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = 'OsmPoonglim4-MgmtOffice';
  return mesh;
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
 * Builds the complete interior landscaping, walkways, central clock-tower fountain plaza,
 * 4 playgrounds, Pado Children's Park, parking bays, main granite arch gate, and trees for AAA023.
 */
export function buildPoonglim4Landscaping({
  blockPolygon,
  parcelLocalToWorld,
  buildingFootprints,
}) {
  const group = new THREE.Group();
  group.name = 'Poonglim4LandscapingGroup';

  const toWorld = (px, pz) => parcelLocalToWorld(px, pz);
  const degRotY = (deg) => (deg * Math.PI) / 180;

  // Determine parcel rotation angle in world space from two local X-axis points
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

  // 1. Lush park grass base clipped neatly inside AAA023 block polygon (inset ~5.5m from public roads)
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
        color: '#3f633b',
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

  // 2. Internal gray asphalt service road & rear gate lane
  const roadMat = new THREE.MeshStandardMaterial({ color: '#4c525c', roughness: 0.92 });
  const stoneCurbMat = new THREE.MeshStandardMaterial({ color: '#a8a29e', roughness: 0.88 });
  // Main gate avenue: x=250 from z=262 to z=332, branching N-S & E-W
  placePad(250, 302, 7.4, 80, 0.055, roadMat);
  placePad(282, 344, 7.2, 68, 0.055, roadMat, 90);
  placePad(282, 412, 7.0, 90, 0.055, roadMat, 90);
  placePad(276, 466, 6.8, 76, 0.055, roadMat);
  // Rear gate connector between 411동 and 412동 (z=485..506, x=269)
  placePad(269, 496, 6.4, 28, 0.055, roadMat, 90);

  // 3. Surface parking bays (using striped parking texture)
  const parkingMat = new THREE.MeshStandardMaterial({
    map: createParkingBayTexture(),
    roughness: 0.9,
  });
  placePad(312, 318, 16, 42, 0.06, parkingMat); // Between 401·402 and 405
  placePad(332, 392, 16, 36, 0.06, parkingMat); // North-center between 405 and 409
  placePad(288, 464, 16, 44, 0.06, parkingMat); // East bay between 408/409 and 411/412
  placePad(236, 300, 12, 18, 0.06, parkingMat); // Commercial visitor parking

  // 4. Red-brown terracotta + gray checker paver plazas & pedestrian walkways
  const paverMat = new THREE.MeshStandardMaterial({
    map: createTerracottaGridPaverTexture(),
    roughness: 0.88,
  });
  // Central Plaza (between 405동 and 408/409동)
  placePad(286, 386, 36, 42, 0.07, paverMat);
  // N-S pedestrian spine through plaza (x=282, z=276..490)
  placePad(282, 386, 6.2, 196, 0.068, paverMat);
  // E-W cross walkways (z=316, z=386, z=458)
  placePad(306, 316, 124, 4.8, 0.068, paverMat);
  placePad(260, 458, 76, 4.6, 0.068, paverMat);

  // 5. Central Clock Tower + Curved Tiered Fountain (시계탑 & 계단형 분수대)
  const graniteLight = new THREE.MeshStandardMaterial({ color: '#cbc7be', roughness: 0.78 });
  const graniteDark = new THREE.MeshStandardMaterial({ color: '#4b5058', roughness: 0.82 });
  const waterMat = new THREE.MeshStandardMaterial({
    color: '#2563eb',
    roughness: 0.18,
    metalness: 0.25,
  });

  // Clock tower at pLocal (284, 372)
  placeBox(284, 372, 2.2, 2.2, 0.55, 0.28, graniteDark);
  placeBox(284, 372, 0.9, 0.9, 4.2, 2.4, graniteLight);
  placeBox(284, 372, 1.4, 1.4, 1.1, 4.9, graniteDark);

  // Curved stepped fountain at pLocal (290, 400)
  for (let tier = 0; tier < 3; tier += 1) {
    const r = 6.2 - tier * 1.4;
    const wp = toWorld(290, 400);
    const cyl = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r + 0.25, 0.35, 24),
      tier === 0 ? graniteDark : graniteLight,
    );
    cyl.position.set(wp.x, 0.18 + tier * 0.34, wp.z);
    cyl.castShadow = true;
    cyl.receiveShadow = true;
    group.add(cyl);
  }
  const ftnWp = toWorld(290, 400);
  const ftnPool = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.12, 20), waterMat);
  ftnPool.position.set(ftnWp.x, 1.24, ftnWp.z);
  group.add(ftnPool);
  // Planter greenery in fountain center + backdrop stone wall
  const bushMat = new THREE.MeshStandardMaterial({ color: '#2b5e2e', roughness: 0.92 });
  const centerPlanter = new THREE.Mesh(new THREE.ConeGeometry(1.4, 2.0, 9), bushMat);
  centerPlanter.position.set(ftnWp.x, 2.1, ftnWp.z);
  group.add(centerPlanter);
  placeBox(298, 400, 1.2, 11.5, 2.4, 1.2, graniteLight);

  // North pond between 403/405/406 at pLocal (350, 336)
  const northPondWp = toWorld(350, 336);
  const northPondBorder = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.2, 0.22, 20), stoneCurbMat);
  northPondBorder.position.set(northPondWp.x, 0.11, northPondWp.z);
  group.add(northPondBorder);
  const northPondWater = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.2, 0.25, 20), waterMat);
  northPondWater.position.set(northPondWp.x, 0.14, northPondWp.z);
  group.add(northPondWater);

  // 6. Pergola near main avenue (pLocal (274, 304) — wood lattice roof + white pillars)
  const woodMat = new THREE.MeshStandardMaterial({ color: '#7c3f2c', roughness: 0.85 });
  const whiteColMat = new THREE.MeshStandardMaterial({ color: '#e5e7eb', roughness: 0.72 });
  for (const dx of [-3.2, 0, 3.2]) {
    for (const dz of [-1.8, 1.8]) {
      const pWp = toWorld(274 + dx, 304 + dz);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 3.0, 10), whiteColMat);
      col.position.set(pWp.x, 1.5, pWp.z);
      col.castShadow = true;
      group.add(col);
    }
  }
  placeBox(274, 304, 7.6, 4.6, 0.28, 3.1, woodMat);

  // 7. Four Internal Playgrounds (초록 우레탄 바닥 + 놀이대/미끄럼틀)
  const playFloorMat = new THREE.MeshStandardMaterial({
    map: createGreenPlaygroundTexture(),
    roughness: 0.9,
  });
  const slideMat = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.65 });
  const roofAccentMat = new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.7 });
  const playgroundSpecs = [
    { px: 332, pz: 374, w: 15, d: 13 }, // Center-north between 405 & 409
    { px: 354, pz: 468, w: 14, d: 13 }, // Northeast between 410 & 413
    { px: 229, pz: 396, w: 14, d: 14 }, // Center-south between 404 & 408
    { px: 229, pz: 468, w: 14, d: 13 }, // Southeast between 408 & 411
  ];
  for (const pg of playgroundSpecs) {
    placePad(pg.px, pg.pz, pg.w, pg.d, 0.08, playFloorMat);
    // Play tower + slide + roof
    placeBox(pg.px, pg.pz, 2.8, 2.8, 3.2, 1.6, slideMat);
    placeBox(pg.px, pg.pz, 3.3, 3.3, 0.7, 3.5, roofAccentMat);
    placeBox(pg.px + 2.4, pg.pz, 2.2, 1.1, 0.4, 1.0, slideMat, 0);
  }

  // 8. South Edge Pado Children's Park (파도놀이공원: pLocal x=209, z=370..480)
  const sandFloorMat = new THREE.MeshStandardMaterial({ color: '#d8be98', roughness: 0.94 });
  placePad(209, 425, 12, 92, 0.075, sandFloorMat);
  // Signature Pado Park multi-tier wave tower slide
  placeBox(209, 422, 4.0, 4.8, 5.4, 2.7, woodMat);
  placeBox(209, 422, 4.6, 5.4, 0.9, 5.8, roofAccentMat);
  placeBox(209, 428, 1.8, 4.4, 0.8, 1.6, slideMat);

  // 9. Main Granite Arch Gate & Side Stone Sign Wall (정문 문주 + 보행자 아치 + 사인월 + 경비실)
  // Positioned between 상가 (z=266..303, x=210..232) and 401동 (x=260..311, z=282..295)
  const gateX = 247;
  const gateZ = 266;
  const archPlinthMat = new THREE.MeshStandardMaterial({ color: '#272a30', roughness: 0.75 });
  const archGraniteMat = new THREE.MeshStandardMaterial({ color: '#c4bfb5', roughness: 0.8 });
  const gateSignCanvas = document.createElement('canvas');
  gateSignCanvas.width = 512;
  gateSignCanvas.height = 96;
  const gCtx = gateSignCanvas.getContext('2d');
  gCtx.fillStyle = '#bfb9ae';
  gCtx.fillRect(0, 0, 512, 96);
  // Blue oval logo + complex title
  gCtx.strokeStyle = '#1d4ed8';
  gCtx.lineWidth = 4;
  gCtx.beginPath();
  gCtx.ellipse(105, 48, 36, 15, -0.12, 0, Math.PI * 2);
  gCtx.stroke();
  gCtx.fillStyle = '#1d4ed8';
  gCtx.font = 'italic bold 16px Georgia, serif';
  gCtx.textAlign = 'center';
  gCtx.fillText('i-want', 105, 53);
  gCtx.fillStyle = '#1e293b';
  gCtx.font = 'bold 28px "Malgun Gothic", sans-serif';
  gCtx.fillText('송도 풍림아이원 4단지 아파트', 310, 57);
  const gateSignTex = new THREE.CanvasTexture(gateSignCanvas);
  gateSignTex.colorSpace = THREE.SRGBColorSpace;

  // Vehicle Arch Pillars (Left & Right) + Top Beam
  placeBox(gateX - 6.8, gateZ, 1.8, 1.8, 1.2, 0.6, archPlinthMat);
  placeBox(gateX + 6.8, gateZ, 1.8, 1.8, 1.2, 0.6, archPlinthMat);
  placeBox(gateX - 6.8, gateZ, 1.5, 1.5, 5.2, 3.8, archGraniteMat);
  placeBox(gateX + 6.8, gateZ, 1.5, 1.5, 5.2, 3.8, archGraniteMat);
  placeBox(
    gateX,
    gateZ,
    16.2,
    1.9,
    1.55,
    6.9,
    new THREE.MeshStandardMaterial({ map: gateSignTex, roughness: 0.72 }),
  );
  // Pedestrian smaller arch on 401동 side (+x)
  placeBox(gateX + 11.2, gateZ, 1.2, 1.2, 4.6, 2.3, archGraniteMat);
  placeBox(gateX + 9.0, gateZ, 4.8, 1.4, 1.0, 4.7, archGraniteMat);
  // Left stone sign wall near 404동/상가 corner
  placeBox(gateX + 15.8, gateZ + 0.5, 6.2, 0.7, 2.2, 1.1, archGraniteMat);
  // Security Guard Booth inside gate
  placeBox(gateX + 4.8, gateZ + 18, 3.2, 2.6, 2.6, 1.3, whiteColMat);
  placeBox(gateX + 4.8, gateZ + 18, 3.8, 3.2, 0.45, 2.8, archPlinthMat);

  // 10. Trees (Cherry blossom pink + Pine dark green + Deciduous) & Streetlamps
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c4033', roughness: 0.94 });
  const cherryMat = new THREE.MeshStandardMaterial({ color: '#f4a9bd', roughness: 0.9 });
  const pineMat = new THREE.MeshStandardMaterial({ color: '#214e34', roughness: 0.92 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#3b7537', roughness: 0.9 });
  const poleMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.55 });
  const lampBulbMat = new THREE.MeshBasicMaterial({ color: '#fef3c7' });

  const isBlockedByBuilding = (wx, wz, margin = 3.2) => {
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
    if (isBlockedByBuilding(wp.x, wp.z)) return;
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

  const rand = seededRand(404);
  // Gate boulevard flowerpots / pine corridor
  for (let z = 274; z <= 326; z += 10) {
    addTree(243.5, z, 'pine', 0.95);
    addTree(256.5, z, 'pine', 0.95);
  }
  // Cherry blossom line along E-W central walkway & plaza
  for (let z = 310; z <= 485; z += 14) {
    addTree(275.5, z, 'cherry', 0.9 + rand() * 0.25);
    addTree(288.5, z, z % 28 === 0 ? 'leaf' : 'cherry', 0.95 + rand() * 0.2);
  }
  // Perimeter shade & pine trees along all four block edges
  for (let x = 212; x <= 378; x += 15) {
    addTree(x, 268, x % 30 === 0 ? 'pine' : 'leaf', 1.0);
    addTree(x, 505, x % 30 === 0 ? 'pine' : 'leaf', 1.0);
  }
  for (let z = 278; z <= 496; z += 15) {
    addTree(198, z, z % 30 === 0 ? 'cherry' : 'leaf', 1.05);
    addTree(384, z, z % 30 === 0 ? 'pine' : 'leaf', 1.0);
  }

  // Interior pedestrian lamps along central spine & plaza
  for (let z = 284; z <= 484; z += 22) {
    const wp = toWorld(278.5, z);
    if (isBlockedByBuilding(wp.x, wp.z, 1.5)) continue;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 3.6, 6), poleMat);
    pole.position.set(wp.x, 1.8, wp.z);
    group.add(pole);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), lampBulbMat);
    bulb.position.set(wp.x, 3.7, wp.z);
    group.add(bulb);
  }

  return group;
}
