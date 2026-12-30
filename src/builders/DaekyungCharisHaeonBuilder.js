import * as THREE from 'three';

const aaa026TexCache = new Map();
let aaa026PromenadeTexCache = null;
let aaa026ParkingTexCache = null;
let aaa026AlleyTexCache = null;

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
  const open =
    pts.length > 3 && Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].z - pts[pts.length - 1].z) < 0.05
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

function insetPolygonXZ(pts, insetM = 1.2) {
  const open =
    pts.length > 3 && Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].z - pts[pts.length - 1].z) < 0.05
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
    const scale = Math.max(0.45, (len - insetM) / len);
    return { x: cx + dx * scale, z: cz + dz * scale };
  });
  res.push(res[0]);
  return res;
}

/**
 * 2026-08 Kakao Roadview & Skyview verified specs for AAA026:
 * - daekyung: 대경스위트리아 (신송로 165-19, 송도동 21-24, 10F, way/318747463)
 * - haeon: 해온프라자 더파크 (신송로 157-20, 송도동 21-25, 9F, way/1533551086)
 * - charis: 카리스프라자 (해돋이로 160-19, 송도동 21-26·27, 9F, way/1533551085)
 */
const AAA026_SPECS = {
  daekyung: {
    name: '대경스위트리아',
    floors: 10,
    podiumH: 8.2,
    wallH: 36.0,
    roofHex: '#d4cdc1',
  },
  haeon: {
    name: '해온프라자 더파크',
    floors: 9,
    podiumH: 13.2,
    wallH: 38.5,
    roofHex: '#d6dce2',
  },
  charis: {
    name: '카리스프라자',
    floors: 9,
    podiumH: 13.5,
    wallH: 41.5,
    roofHex: '#dfe3e8',
  },
};

function drawSign(ctx, x, y, w, h, bg, fg, text, fontSize = 17) {
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fg;
  ctx.font = `bold ${fontSize}px "Malgun Gothic", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w * 0.5, y + h * 0.5, w - 12);
}

/**
 * 1F-2F dark charcoal brick & amber signboard podium for 대경스위트리아 (신송로 165-19).
 */
function createDaekyungPodiumTexture() {
  const key = 'daekyung-podium';
  if (aaa026TexCache.has(key)) return aaa026TexCache.get(key);

  const wPx = 1024;
  const hPx = 384;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // 2F dark charcoal brick masonry
  ctx.fillStyle = '#3b4046';
  ctx.fillRect(0, 0, wPx, hPx * 0.52);
  ctx.strokeStyle = 'rgba(20, 24, 28, 0.35)';
  ctx.lineWidth = 2;
  for (let y = 8; y < hPx * 0.52; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(wPx, y);
    ctx.stroke();
  }

  // 2F top glass terrace railing strip
  ctx.fillStyle = 'rgba(148, 197, 219, 0.35)';
  ctx.fillRect(0, 0, wPx, 18);
  ctx.fillStyle = '#525b66';
  ctx.fillRect(0, 18, wPx, 4);

  // 2F warm golden-amber translucent signboard band (라파엘 동물병원 777-0575)
  ctx.fillStyle = '#1e242b';
  ctx.fillRect(28, 28, wPx - 56, 72);
  ctx.fillStyle = '#d99324';
  ctx.fillRect(28, 104, wPx - 56, 62);
  ctx.strokeStyle = '#3b4046';
  ctx.lineWidth = 3;
  for (let x = 28; x <= wPx - 28; x += 120) {
    ctx.beginPath();
    ctx.moveTo(x, 28);
    ctx.lineTo(x, 166);
    ctx.stroke();
  }
  drawSign(ctx, 40, 32, 340, 30, '#2a3037', '#fbbf24', '라파엘 동물병원  777-0575', 16);
  drawSign(ctx, 640, 112, 310, 44, '#c48118', '#ffffff', 'Raphael Animal Hospital', 17);

  // Corrugated silver-gray metal louver fascia separating 1F & 2F
  ctx.fillStyle = '#8b9198';
  ctx.fillRect(0, hPx * 0.5, wPx, 28);
  ctx.fillStyle = '#5b626a';
  for (let y = hPx * 0.5 + 4; y < hPx * 0.5 + 26; y += 6) {
    ctx.fillRect(0, y, wPx, 2);
  }

  // 1F dark-framed glass storefronts
  const y1 = hPx * 0.5 + 28;
  ctx.fillStyle = '#22272e';
  ctx.fillRect(0, y1, wPx, hPx - y1);

  const groundSigns = [
    [20, 225, 'AVILLAGE COFFEE', '#1e3a8a', '#f8fafc'],
    [275, 225, '홀인원 부동산 832-1222', '#166534', '#fde047'],
    [530, 225, '마음북카페 · 상가', '#334155', '#ffffff'],
    [780, 220, '대경스위트리아 로비', '#1f2937', '#e2e8f0'],
  ];
  for (const [sx, sw, txt, bg, fg] of groundSigns) {
    drawSign(ctx, sx, y1 + 8, sw, 32, bg, fg, txt, 15);
    ctx.fillStyle = '#1f3342';
    ctx.fillRect(sx + 4, y1 + 46, sw - 8, hPx - y1 - 54);
    ctx.fillStyle = 'rgba(254, 240, 138, 0.22)';
    ctx.fillRect(sx + 10, y1 + 52, (sw - 16) * 0.45, hPx - y1 - 66);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa026TexCache.set(key, tex);
  return tex;
}

/**
 * 3F-10F warm sand-beige limestone & stucco apartment tower for 대경스위트리아.
 */
function createDaekyungTowerTexture() {
  const key = 'daekyung-tower';
  if (aaa026TexCache.has(key)) return aaa026TexCache.get(key);

  const wPx = 1024;
  const hPx = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Warm sand-beige exterior wall
  ctx.fillStyle = '#d6cbb9';
  ctx.fillRect(0, 0, wPx, hPx);

  // Subtle vertical dark charcoal accent column near left corner
  ctx.fillStyle = '#4f555d';
  ctx.fillRect(0, 0, 72, hPx);

  // Architectural stone panel seams
  ctx.strokeStyle = 'rgba(92, 82, 68, 0.24)';
  ctx.lineWidth = 2;
  for (let x = 72; x <= wPx; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, hPx);
    ctx.stroke();
  }

  const floors = 8; // 3F..10F
  const floorH = hPx / floors;
  const bays = 8;
  const bayW = (wPx - 80) / bays;

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    ctx.fillStyle = '#c5b8a4';
    ctx.fillRect(72, y, wPx - 72, 6);

    // Narrow white vent slit in dark corner strip
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(22, y + floorH * 0.35, 28, floorH * 0.18);

    for (let b = 0; b < bays; b += 1) {
      const bx = 80 + b * bayW;
      ctx.fillStyle = '#2d3f4d';
      ctx.fillRect(bx + 14, y + floorH * 0.24, bayW - 28, floorH * 0.56);
      ctx.fillStyle = 'rgba(186, 224, 246, 0.26)';
      ctx.fillRect(bx + 18, y + floorH * 0.28, (bayW - 36) * 0.48, floorH * 0.44);
      ctx.fillStyle = '#475569';
      ctx.fillRect(bx + bayW * 0.5 - 2, y + floorH * 0.24, 4, floorH * 0.56);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa026TexCache.set(key, tex);
  return tex;
}

/**
 * 1F-3F SE cream limestone podium with bhc/BEURRE/손오공마라탕/서산아구/DIALEGO/동양찻집/피지오트레이닝.
 */
function createHaeonPodiumCreamTexture() {
  const key = 'haeon-podium-cream';
  if (aaa026TexCache.has(key)) return aaa026TexCache.get(key);

  const wPx = 1024;
  const hPx = 512;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Warm cream/ivory limestone cladding
  ctx.fillStyle = '#e8decb';
  ctx.fillRect(0, 0, wPx, hPx);

  const floors = 3;
  const floorH = hPx / floors;
  const bays = 4;
  const bayW = wPx / bays;

  // Stone joint lines
  ctx.strokeStyle = 'rgba(120, 108, 92, 0.25)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= wPx; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, hPx);
    ctx.stroke();
  }

  // 3F: 피지오트레이닝 · Palm Tennis
  drawSign(ctx, 40, 10, 440, 32, '#f8fafc', '#1e293b', '피지오트레이닝 · Palm Tennis', 18);
  drawSign(ctx, 510, 12, 180, 28, '#0284c7', '#ffffff', 'T.811-7979', 16);
  for (let b = 0; b < bays; b += 1) {
    const bx = b * bayW;
    ctx.fillStyle = '#335c73';
    ctx.fillRect(bx + 14, 48, bayW - 28, floorH - 64);
    ctx.fillStyle = 'rgba(186, 228, 248, 0.28)';
    ctx.fillRect(bx + 18, 52, (bayW - 36) * 0.45, floorH - 72);
  }

  // 2F: DIALEGO 매쓰랩 & 동양찻집 (warm terracotta signboard)
  const y2 = floorH;
  drawSign(ctx, 30, y2 + 8, 460, 34, '#e2d7c3', '#1e293b', 'DIALEGO  디알레고 매쓰랩 학원', 17);
  drawSign(ctx, 528, y2 + 6, 464, 38, '#b46942', '#fff7ed', '동양찻집', 19);
  for (let b = 0; b < bays; b += 1) {
    const bx = b * bayW;
    ctx.fillStyle = '#2f5368';
    ctx.fillRect(bx + 14, y2 + 48, bayW - 28, floorH - 62);
    ctx.fillStyle = 'rgba(186, 228, 248, 0.24)';
    ctx.fillRect(bx + 18, y2 + 52, (bayW - 36) * 0.45, floorH - 70);
  }

  // 1F: Dark storefront recess behind piloti columns (bhc, BEURRE, 손오공 마라탕, 서산아구)
  const y1 = floorH * 2;
  ctx.fillStyle = '#232830';
  ctx.fillRect(0, y1, wPx, floorH);
  const signs1F = [
    [16, 232, 'bhc  CHICKEN·BEER', '#eab308', '#18181b'],
    [264, 232, 'BEURRE  아이스크림', '#2563eb', '#ffffff'],
    [516, 232, '손오공 마라탕', '#0284c7', '#ffffff'],
    [766, 240, '서산아구  831-7754', '#18181b', '#f8fafc'],
  ];
  for (const [sx, sw, txt, bg, fg] of signs1F) {
    drawSign(ctx, sx, y1 + 8, sw, 36, bg, fg, txt, 16);
    ctx.fillStyle = '#1b2b38';
    ctx.fillRect(sx + 6, y1 + 50, sw - 12, floorH - 58);
    ctx.fillStyle = 'rgba(254, 240, 138, 0.24)';
    ctx.fillRect(sx + 14, y1 + 56, (sw - 24) * 0.44, floorH - 70);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa026TexCache.set(key, tex);
  return tex;
}

/**
 * 1F-3F NE mint-cyan glass curtain-wall podium for 해온프라자 더파크.
 */
function createHaeonPodiumMintTexture() {
  const key = 'haeon-podium-mint';
  if (aaa026TexCache.has(key)) return aaa026TexCache.get(key);

  const wPx = 1024;
  const hPx = 512;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Mint-cyan spandrel glass backdrop
  ctx.fillStyle = '#53bfb3';
  ctx.fillRect(0, 0, wPx, hPx);

  const floors = 3;
  const floorH = hPx / floors;
  const bays = 8;
  const bayW = wPx / bays;

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    // Teal-mint spandrel band
    ctx.fillStyle = f === 0 ? '#5bc6ba' : '#65cfc3';
    ctx.fillRect(0, y, wPx, floorH * 0.24);
    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      ctx.fillStyle = f === 2 ? '#23424e' : '#356c78';
      ctx.fillRect(bx + 4, y + floorH * 0.24, bayW - 8, floorH * 0.72);
      ctx.fillStyle = 'rgba(186, 242, 236, 0.25)';
      ctx.fillRect(bx + 8, y + floorH * 0.28, (bayW - 16) * 0.45, floorH * 0.56);
    }
  }

  // Black curtain-wall grid mullions
  ctx.fillStyle = '#1f2933';
  for (let b = 0; b <= bays; b += 1) {
    ctx.fillRect(b * bayW - 2, 0, 4, hPx);
  }
  for (let f = 0; f <= floors; f += 1) {
    ctx.fillRect(0, f * floorH - 2, wPx, 4);
  }

  drawSign(ctx, 180, 12, 420, 34, '#1e3a8a', '#ffffff', '테니스 아카데미 T.811-7979 3F', 17);
  drawSign(ctx, 640, 12, 320, 34, '#991b1b', '#fde047', '뚝짬 송도본점', 17);
  drawSign(ctx, 140, floorH + 28, 620, 36, 'rgba(30,41,59,0.72)', '#f8fafc', '올슬림스파 · 피부관리 · 웨딩&산후관리', 18);
  drawSign(ctx, 60, floorH * 2 + 6, 320, 30, '#eab308', '#18181b', '해온프라자  THE PARK', 16);
  drawSign(ctx, 560, floorH * 2 + 6, 240, 30, '#18181b', '#bef264', '구도이 · 근린상가', 16);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa026TexCache.set(key, tex);
  return tex;
}

/**
 * 4F-9F sky-blue reflective glass curtain-wall upper tower for 해온프라자 더파크.
 */
function createHaeonTowerTexture() {
  const key = 'haeon-tower';
  if (aaa026TexCache.has(key)) return aaa026TexCache.get(key);

  const wPx = 1024;
  const hPx = 768;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#33708b';
  ctx.fillRect(0, 0, wPx, hPx);

  const floors = 6; // 4F..9F
  const floorH = hPx / floors;
  const bays = 8;
  const bayW = wPx / bays;

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    // Light silver spandrel strip
    ctx.fillStyle = '#6c91a3';
    ctx.fillRect(0, y, wPx, floorH * 0.2);

    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      ctx.fillStyle = '#265c75';
      ctx.fillRect(bx + 5, y + floorH * 0.2, bayW - 10, floorH * 0.74);
      ctx.fillStyle = 'rgba(173, 226, 248, 0.26)';
      ctx.fillRect(bx + 9, y + floorH * 0.24, (bayW - 18) * 0.48, floorH * 0.56);
    }
  }

  // Silver-white mullions
  ctx.fillStyle = '#c5d0da';
  for (let b = 0; b <= bays; b += 1) {
    ctx.fillRect(b * bayW - 2, 0, 4, hPx);
  }

  drawSign(ctx, 180, floorH * 0.35, 340, 32, '#f8fafc', '#1e3a8a', '명인수학학원 · 필라테스', 17);
  drawSign(ctx, 120, floorH * 4.35, 420, 32, '#1e40af', '#ffffff', '피지오트레이닝 · 에스원', 17);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa026TexCache.set(key, tex);
  return tex;
}

/**
 * 1F-3F light silver-gray granite podium for 카리스프라자 (해돋이로 160-19).
 */
function createCharisPodiumTexture() {
  const key = 'charis-podium';
  if (aaa026TexCache.has(key)) return aaa026TexCache.get(key);

  const wPx = 1024;
  const hPx = 512;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Light silver-gray granite stone cladding
  ctx.fillStyle = '#cfd5dc';
  ctx.fillRect(0, 0, wPx, hPx);

  const floors = 3;
  const floorH = hPx / floors;
  const bays = 8;
  const bayW = wPx / bays;

  // Stone seams
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.24)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= wPx; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, hPx);
    ctx.stroke();
  }

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      ctx.fillStyle = f === 2 ? '#243442' : '#2d4e61';
      ctx.fillRect(bx + 7, y + floorH * 0.24, bayW - 14, floorH * 0.7);
      ctx.fillStyle = f === 2 ? 'rgba(254, 240, 138, 0.22)' : 'rgba(186, 226, 248, 0.25)';
      ctx.fillRect(bx + 11, y + floorH * 0.28, (bayW - 22) * 0.45, floorH * 0.56);
    }
  }

  // 3F: NEOCAT 네오캣 미술학원 coral-pink band
  drawSign(ctx, 20, 6, 460, 34, '#e16c6c', '#ffffff', 'NEOCAT  네오캣 미술학원', 18);
  drawSign(ctx, 510, 6, 490, 34, '#0284c7', '#ffffff', '세계사 · 토론 · 문해력 전문', 17);

  // 2F: 송도 정탑 수학·영어학원
  drawSign(ctx, 24, floorH + 6, 460, 32, '#1d4ed8', '#fde047', '송도 정탑 수학·영어학원 2F', 17);
  drawSign(ctx, 520, floorH + 6, 470, 32, '#0369a1', '#ffffff', '외고·특목고·과학고 전문', 17);

  // 1F: 세븐일레븐, 양념소갈비살, 김풍집, 솔뚜껑 삼겹살
  const y1 = floorH * 2;
  drawSign(ctx, 14, y1 + 4, 210, 30, '#15803d', '#ffffff', '7-ELEVEN 세븐일레븐', 15);
  drawSign(ctx, 236, y1 + 4, 240, 30, '#b91c1c', '#ffffff', '양념소갈비살 전문점', 15);
  drawSign(ctx, 488, y1 + 4, 240, 30, '#92400e', '#fef3c7', '김풍집 · 만족', 15);
  drawSign(ctx, 742, y1 + 4, 265, 30, '#18181b', '#f87171', '솔뚜껑 삼겹살 · 카리스프라자', 15);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa026TexCache.set(key, tex);
  return tex;
}

/**
 * 4F-9F deep ocean-blue curtain-wall tower for 카리스프라자 (하비엘럭스 어린이수영장 7F).
 */
function createCharisTowerTexture() {
  const key = 'charis-tower';
  if (aaa026TexCache.has(key)) return aaa026TexCache.get(key);

  const wPx = 1024;
  const hPx = 768;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#1f5878';
  ctx.fillRect(0, 0, wPx, hPx);

  // Light-gray granite outer pilasters
  ctx.fillStyle = '#d8dde3';
  ctx.fillRect(0, 0, 28, hPx);
  ctx.fillRect(wPx - 28, 0, 28, hPx);

  const floors = 6; // 4F..9F
  const floorH = hPx / floors;
  const bays = 8;
  const bayW = (wPx - 56) / bays;

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    ctx.fillStyle = '#336b8a';
    ctx.fillRect(28, y, wPx - 56, floorH * 0.22);

    for (let b = 0; b < bays; b += 1) {
      const bx = 28 + b * bayW;
      ctx.fillStyle = '#1a4c69';
      ctx.fillRect(bx + 5, y + floorH * 0.22, bayW - 10, floorH * 0.72);
      ctx.fillStyle = 'rgba(165, 222, 248, 0.24)';
      ctx.fillRect(bx + 9, y + floorH * 0.26, (bayW - 18) * 0.45, floorH * 0.56);
    }
  }

  // Dark mullions
  ctx.fillStyle = '#142a38';
  for (let b = 0; b <= bays; b += 1) {
    ctx.fillRect(28 + b * bayW - 2, 0, 4, hPx);
  }

  drawSign(ctx, 180, floorH * 2.1, 660, 36, 'rgba(15, 23, 42, 0.72)', '#fde047', '하비엘럭스 어린이수영장  7F  T.833-7130', 18);
  drawSign(ctx, 220, floorH * 4.1, 560, 32, 'rgba(30, 58, 138, 0.76)', '#ffffff', 'S.J.엘리트 체육 · 브레인닥터짐', 17);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa026TexCache.set(key, tex);
  return tex;
}

/**
 * Off-white solid rear concrete core wall for 카리스프라자 NW facade.
 */
function createCharisRearCoreTexture() {
  const key = 'charis-rear-core';
  if (aaa026TexCache.has(key)) return aaa026TexCache.get(key);

  const wPx = 512;
  const hPx = 768;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#e3e6ea';
  ctx.fillRect(0, 0, wPx, hPx);

  ctx.strokeStyle = 'rgba(100, 116, 139, 0.25)';
  ctx.lineWidth = 2;
  for (let y = 0; y < hPx; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(wPx, y);
    ctx.stroke();
  }

  // Narrow vertical stairwell slit windows
  for (let y = 36; y < hPx - 48; y += 96) {
    ctx.fillStyle = '#364b5c';
    ctx.fillRect(wPx * 0.44, y, wPx * 0.12, 48);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  aaa026TexCache.set(key, tex);
  return tex;
}

function getAAA026PromenadeTexture() {
  if (aaa026PromenadeTexCache) return aaa026PromenadeTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#b9bec4';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#8b929b';
  ctx.fillRect(0, 118, 256, 20);
  ctx.strokeStyle = 'rgba(55, 65, 81, 0.24)';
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
  aaa026PromenadeTexCache = tex;
  return tex;
}

function getAAA026ParkingTexture() {
  if (aaa026ParkingTexCache) return aaa026ParkingTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#3b414a';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.82)';
  ctx.lineWidth = 3;
  for (let x = 22; x <= 234; x += 30) {
    ctx.beginPath();
    ctx.moveTo(x, 12);
    ctx.lineTo(x, 76);
    ctx.moveTo(x, 180);
    ctx.lineTo(x, 244);
    ctx.stroke();
  }
  // Green EV charging bay highlight
  ctx.fillStyle = 'rgba(34, 197, 94, 0.35)';
  ctx.fillRect(24, 14, 88, 60);
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.82)';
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
  ctx.fillText('EV 전기차충전소 · 주차장', 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  aaa026ParkingTexCache = tex;
  return tex;
}

function getAAA026AlleyTexture() {
  if (aaa026AlleyTexCache) return aaa026AlleyTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#8b9198';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.25)';
  ctx.lineWidth = 2;
  for (let y = 0; y <= 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 8);
  aaa026AlleyTexCache = tex;
  return tex;
}

/**
 * Extrudes an outward-wound XZ polygon from yMin to yMax, routing each wall face
 * to a directional material via `pickWallMat(edgeDirLocal)` when supplied.
 */
function buildExtrudedDirectionalVolume(pts, yMin, yMax, defaultMat, roofHex, name, tileSpanM, worldToParcelLocal, pickWallMat = null) {
  const g = new THREE.Group();
  g.name = name;
  const cleanPts = ensureOutwardWindingXZ(pts);

  const buckets = new Map();
  const getBucket = (mat) => {
    if (!buckets.has(mat)) {
      buckets.set(mat, { pos: [], uvs: [], idx: [], v: 0, s: 0 });
    }
    return buckets.get(mat);
  };

  for (let i = 0; i < cleanPts.length - 1; i += 1) {
    const p0 = cleanPts[i];
    const p1 = cleanPts[i + 1];
    const segLen = Math.hypot(p1.x - p0.x, p1.z - p0.z);
    if (segLen < 0.2) continue;

    let mat = defaultMat;
    if (pickWallMat && worldToParcelLocal) {
      const l0 = worldToParcelLocal(p0.x, p0.z);
      const l1 = worldToParcelLocal(p1.x, p1.z);
      // Outward normal in parcel-local space for negative-area XZ winding: (-(l1.z-l0.z), l1.x-l0.x)
      // Check: if edge goes +X in local (dx>0, dz=0), outward in negative-area winding:
      // Let's test rectangle [0,1]x[0,1]: (0,1)->(1,1)->(1,0)->(0,0)->(0,1) has twiceArea < 0.
      // Bottom edge (0,1)->(1,1) has dx=+1, dz=0 and faces +Z (0, +1) -> (dz, -dx) = (0, -1)? Wait: (0,1)->(1,1) is at z=1 so outward is +Z = (0, +1) = (-dz, dx)!
      const nx = -(l1.z - l0.z) / segLen;
      const nz = (l1.x - l0.x) / segLen;
      mat = pickWallMat(nx, nz, segLen);
    }

    const b = getBucket(mat);
    const u0 = b.s / tileSpanM;
    b.s += segLen;
    const u1 = b.s / tileSpanM;
    b.pos.push(p0.x, yMin, p0.z, p1.x, yMin, p1.z, p1.x, yMax, p1.z, p0.x, yMax, p0.z);
    b.uvs.push(u0, 0, u1, 0, u1, 1, u0, 1);
    b.idx.push(b.v, b.v + 1, b.v + 2, b.v, b.v + 2, b.v + 3);
    b.v += 4;
  }

  for (const [mat, b] of buckets.entries()) {
    if (b.pos.length === 0) continue;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.uvs, 2));
    geo.setIndex(b.idx);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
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

function resolveAAA026Kind(wayId, pLocal) {
  if (wayId === 318747463) return 'daekyung';
  if (wayId === 1533551086) return 'haeon';
  if (wayId === 1533551085) return 'charis';
  if (pLocal.z < -538) return 'daekyung';
  if (pLocal.x < -22) return 'charis';
  return 'haeon';
}

/**
 * Builds custom AAA026 buildings from their exact OSM footprints:
 * - 대경스위트리아 (way/318747463, 신송로 165-19, 10F)
 * - 해온프라자 더파크 (way/1533551086, 신송로 157-20, 9F)
 * - 카리스프라자 (way/1533551085, 해돋이로 160-19, 9F)
 */
export function buildAAA026BuildingFromFootprint(pts, cx, cz, wayId, pLocal, parcelLocalToWorld, worldToParcelLocal) {
  const kind = resolveAAA026Kind(wayId, pLocal);
  const spec = AAA026_SPECS[kind];
  const group = new THREE.Group();
  group.name = `OsmAAA026-${spec.name}`;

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

  const parapetMat = new THREE.MeshStandardMaterial({ color: '#d5dbe2', roughness: 0.78 });
  const phMat = new THREE.MeshStandardMaterial({ color: '#c4ccd4', roughness: 0.76 });
  const roofGardenMat = new THREE.MeshStandardMaterial({ color: '#4d7845', roughness: 0.9 });

  if (kind === 'daekyung') {
    const podiumMat = new THREE.MeshStandardMaterial({
      map: createDaekyungPodiumTexture(),
      roughness: 0.64,
      side: THREE.DoubleSide,
    });
    const towerMat = new THREE.MeshStandardMaterial({
      map: createDaekyungTowerTexture(),
      roughness: 0.7,
      side: THREE.DoubleSide,
    });
    group.add(
      buildExtrudedDirectionalVolume(pts, 0, spec.podiumH, podiumMat, '#b5ada0', `${spec.name}-Podium`, 30, worldToParcelLocal),
    );
    const towerPts = insetPolygonXZ(pts, 1.4);
    group.add(
      buildExtrudedDirectionalVolume(towerPts, spec.podiumH, spec.wallH, towerMat, spec.roofHex, `${spec.name}-Tower`, 28, worldToParcelLocal),
    );
    // NW 1F AVILLAGE COFFEE navy awning & rooftop penthouse/planter
    addLocalBox(-0.5, -567.3, 12.0, 1.6, 0.45, 3.6, new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.7 }));
    addLocalBox(0.5, -550.0, 8.2, 7.2, 2.8, spec.wallH + 1.4, phMat);
    addLocalBox(0.5, -560.5, 16.0, 5.5, 0.35, spec.wallH + 0.18, roofGardenMat);
  } else if (kind === 'haeon') {
    const creamMat = new THREE.MeshStandardMaterial({
      map: createHaeonPodiumCreamTexture(),
      roughness: 0.56,
      side: THREE.DoubleSide,
    });
    const mintMat = new THREE.MeshStandardMaterial({
      map: createHaeonPodiumMintTexture(),
      roughness: 0.28,
      metalness: 0.28,
      side: THREE.DoubleSide,
    });
    const towerMat = new THREE.MeshStandardMaterial({
      map: createHaeonTowerTexture(),
      roughness: 0.3,
      metalness: 0.32,
      side: THREE.DoubleSide,
    });

    // SE (+Z) and SW (-X) faces have cream limestone podium; NE (+X) and NW (-Z) have mint-cyan glass curtain wall
    const pickHaeonPodiumMat = (nx, nz) => (nz > 0.45 || nx < -0.55 ? creamMat : mintMat);
    group.add(
      buildExtrudedDirectionalVolume(pts, 0, spec.podiumH, creamMat, '#b8bec4', `${spec.name}-Podium`, 24, worldToParcelLocal, pickHaeonPodiumMat),
    );
    const towerPts = insetPolygonXZ(pts, 0.9);
    group.add(
      buildExtrudedDirectionalVolume(towerPts, spec.podiumH, spec.wallH, towerMat, spec.roofHex, `${spec.name}-Tower`, 22, worldToParcelLocal),
    );

    // 4 signature cylindrical piloti columns along SE facade facing 센트럴테라
    const colMat = new THREE.MeshStandardMaterial({ color: '#dde2e7', roughness: 0.65 });
    for (const cxLocal of [-11.5, -4.8, 1.8, 7.2]) {
      const wp = parcelLocalToWorld(cxLocal, -510.8);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 4.4, 14), colMat);
      col.position.set(wp.x, 2.2, wp.z);
      col.castShadow = true;
      col.receiveShadow = true;
      group.add(col);
    }
    addLocalBox(-2.2, -519.2, 7.8, 6.4, 2.7, spec.wallH + 1.35, phMat);
    addLocalBox(-2.2, -527.2, 18.0, 1.2, 1.1, spec.wallH + 0.55, parapetMat);
  } else {
    // 카리스프라자 (9F)
    const podiumMat = new THREE.MeshStandardMaterial({
      map: createCharisPodiumTexture(),
      roughness: 0.48,
      metalness: 0.16,
      side: THREE.DoubleSide,
    });
    const towerMat = new THREE.MeshStandardMaterial({
      map: createCharisTowerTexture(),
      roughness: 0.28,
      metalness: 0.34,
      side: THREE.DoubleSide,
    });
    const rearCoreMat = new THREE.MeshStandardMaterial({
      map: createCharisRearCoreTexture(),
      roughness: 0.78,
      side: THREE.DoubleSide,
    });

    group.add(
      buildExtrudedDirectionalVolume(pts, 0, spec.podiumH, podiumMat, '#c5cbd2', `${spec.name}-Podium`, 30, worldToParcelLocal),
    );
    const towerPts = insetPolygonXZ(pts, 0.75);
    const pickCharisTowerMat = (nx, nz) => (nz < -0.55 ? rearCoreMat : towerMat);
    group.add(
      buildExtrudedDirectionalVolume(towerPts, spec.podiumH, spec.wallH, towerMat, spec.roofHex, `${spec.name}-Tower`, 28, worldToParcelLocal, pickCharisTowerMat),
    );

    // Skyview-verified green rooftop garden on NW half of 카리스프라자 + penthouse
    addLocalBox(-39.8, -539.5, 13.5, 13.0, 0.35, spec.wallH + 0.18, roofGardenMat);
    addLocalBox(-39.8, -522.0, 8.5, 9.0, 2.8, spec.wallH + 1.4, phMat);
    addLocalBox(-39.8, -509.2, 17.5, 1.3, 1.2, spec.wallH + 0.6, parapetMat);
    addLocalBox(-39.8, -549.0, 17.5, 1.3, 1.2, spec.wallH + 0.6, parapetMat);
  }

  return { group, heightM: spec.wallH, floors: spec.floors, name: spec.name };
}

/**
 * Builds AAA026 landscaping & streetscape verified on 2026-08 Kakao Skyview & Roadview:
 * - Stone-paved commercial block deck clipped to AAA026 polygon
 * - NW EV charging & surface parking lot (송도동 21-21) with white perimeter fence & tree buffer
 * - Pedestrian walkway spine with dark tactile center band & bollards
 * - SE promenade along 센트럴테라 with linear shrub planters, wooden benches outside 7-Eleven, bollards
 * - NE parking barrier gate & guard canopy between 대경스위트리아 and 해온프라자 더파크
 */
export function buildAAA026Landscaping({
  blockPolygon,
  parcelLocalToWorld,
  buildingFootprints,
}) {
  const group = new THREE.Group();
  group.name = 'AAA026DaekyungCharisHaeonLandscaping';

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

  // 1. Clipped AAA026 stone-gray block base inside road-enclosed polygon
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
        color: '#848a92',
        roughness: 0.92,
        polygonOffset: true,
        polygonOffsetFactor: 2,
        polygonOffsetUnits: 2,
      }),
    );
    base.rotation.x = -Math.PI / 2;
    base.position.y = 0.026;
    base.receiveShadow = true;
    group.add(base);
  }

  const promenadeMat = new THREE.MeshStandardMaterial({
    map: getAAA026PromenadeTexture(),
    roughness: 0.88,
  });
  const parkingMat = new THREE.MeshStandardMaterial({
    map: getAAA026ParkingTexture(),
    roughness: 0.9,
  });
  const alleyMat = new THREE.MeshStandardMaterial({
    map: getAAA026AlleyTexture(),
    roughness: 0.88,
  });

  // 2. Perimeter granite promenades & pedestrian walkway spine
  placeBox(-20.0, -502.5, 72.0, 7.0, 0.07, 0.052, promenadeMat, 0);
  placeBox(-20.0, -567.8, 72.0, 5.2, 0.07, 0.05, promenadeMat, 0);
  placeBox(-54.2, -535.0, 5.8, 66.0, 0.07, 0.05, promenadeMat, 0);
  placeBox(16.2, -535.0, 5.8, 66.0, 0.07, 0.05, promenadeMat, 0);

  // Interior service & parking access alleys
  placeBox(-21.8, -532.0, 14.5, 52.0, 0.06, 0.044, alleyMat, 0);
  placeBox(-1.5, -530.5, 31.0, 4.8, 0.06, 0.046, alleyMat, 0);

  // 3. NW quadrant EV charging & public parking lot (송도동 21-21)
  placeBox(-35.5, -558.5, 30.0, 15.0, 0.07, 0.056, parkingMat, 0);
  // Green lawn edge & white metal fence around NW parking lot
  const lawnMat = new THREE.MeshStandardMaterial({ color: '#4f7a44', roughness: 0.92 });
  const fenceMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.55 });
  const chargerMat = new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.45 });
  const chargerBodyMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 });
  placeBox(-35.5, -566.6, 30.0, 2.2, 0.08, 0.06, lawnMat, 0);
  placeBox(-51.4, -558.5, 2.2, 16.0, 0.08, 0.06, lawnMat, 0);
  placeBox(-35.5, -566.0, 29.0, 0.14, 1.15, 0.6, fenceMat, 0);
  placeBox(-50.5, -558.5, 0.14, 14.5, 1.15, 0.6, fenceMat, 0);
  // 3 EV charging pedestals
  for (const ex of [-44.5, -40.5, -36.5]) {
    placeBox(ex, -564.2, 0.6, 0.45, 1.8, 0.9, chargerBodyMat, 0);
    placeBox(ex, -564.2, 0.64, 0.49, 0.35, 1.7, chargerMat, 0);
  }

  // 4. NE parking barrier gate & guard awning between 대경스위트리아 & 해온프라자 더파크
  const gatePostMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.6 });
  const barrierMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.5 });
  placeBox(12.2, -530.5, 1.4, 2.4, 2.5, 1.25, gatePostMat, 0);
  placeBox(11.0, -530.5, 0.18, 4.2, 0.16, 1.05, barrierMat, 0);
  placeBox(12.2, -530.5, 2.6, 3.2, 0.25, 2.75, gatePostMat, 0);

  // 5. SE promenade shrub planters, wooden picnic benches (7-Eleven), & bollards
  const planterMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.85 });
  const shrubMat = new THREE.MeshStandardMaterial({ color: '#47763f', roughness: 0.9 });
  for (const px of [-26.0, -14.0, -2.0, 9.0]) {
    placeBox(px, -499.6, 7.2, 1.8, 0.32, 0.18, planterMat, 0);
    placeBox(px, -499.6, 6.4, 1.2, 0.62, 0.48, shrubMat, 0);
  }
  const woodMat = new THREE.MeshStandardMaterial({ color: '#8a6240', roughness: 0.85 });
  for (const bx of [-46.5, -43.2]) {
    placeBox(bx, -504.2, 1.8, 1.2, 0.68, 0.36, woodMat, 0);
  }
  const bollardMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.5, roughness: 0.4 });
  for (let x = -50; x <= 14; x += 12) {
    placeBox(x, -500.2, 0.15, 0.15, 0.85, 0.45, bollardMat, 0);
  }

  // 6. Clipped perimeter street trees & NW courtyard trees
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5f4634', roughness: 0.92 });
  const pineMat = new THREE.MeshStandardMaterial({ color: '#2f5b34', roughness: 0.86 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#457640', roughness: 0.86 });

  const isInsideBuilding = (wx, wz) => {
    for (const poly of buildingFootprints || []) {
      if (pointInPolyXZ(wx, wz, poly)) return true;
    }
    return false;
  };

  const rand = seededRand(260801);
  const hasPoly = Array.isArray(blockPolygon) && blockPolygon.length >= 3;
  const addTree = (px, pz, isPine = false, scale = 1) => {
    const wp = toWorld(px, pz);
    if (isInsideBuilding(wp.x, wp.z)) return;
    if (hasPoly && !pointInPolyXZ(wp.x, wp.z, blockPolygon)) return;
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16 * scale, 0.22 * scale, 2.2 * scale, 6),
      trunkMat,
    );
    trunk.position.set(wp.x, 1.1 * scale, wp.z);
    trunk.castShadow = true;
    const crown = isPine
      ? new THREE.Mesh(new THREE.ConeGeometry(1.55 * scale, 3.1 * scale, 7), pineMat)
      : new THREE.Mesh(new THREE.DodecahedronGeometry(1.75 * scale, 1), leafMat);
    crown.position.set(wp.x, (isPine ? 3.35 : 3.1) * scale, wp.z);
    crown.castShadow = true;
    group.add(trunk, crown);
  };

  for (let x = -50; x <= 14; x += 14) {
    addTree(x, -567.6, rand() > 0.55, 0.88 + rand() * 0.16);
    addTree(x, -500.8, false, 0.9 + rand() * 0.15);
  }
  for (let z = -562; z <= -506; z += 14) {
    addTree(-53.5, z, false, 0.86 + rand() * 0.16);
    addTree(16.8, z, rand() > 0.6, 0.86 + rand() * 0.16);
  }

  return group;
}
