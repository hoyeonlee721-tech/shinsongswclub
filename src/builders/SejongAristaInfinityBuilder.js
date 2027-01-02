import * as THREE from 'three';

const aaa031TexCache = new Map();
let aaa031PromenadeTexCache = null;
let aaa031ParkingTexCache = null;
let aaa031PedestrianTexCache = null;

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
 * Ensures XZ polygon winding has negative signed area in (x, z),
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

function insetPolygonXZ(pts, insetM = 0.85) {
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

function drawSign(ctx, x, y, w, h, bg, fg, text, fontSize = 16) {
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fg;
  ctx.font = `bold ${fontSize}px "Malgun Gothic", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w * 0.5, y + h * 0.5, w - 10);
}

/**
 * 2025-08 / 2026-08 Kakao Skyview & Roadview verified specs for AAA031:
 * - sejong: 세종프라자 (해돋이로 161, 송도동 22-5, 8F, way/314950380)
 * - gaonnuri: 가온누리기독학교 · 구 백제원 송도점 (해돋이로 157, 송도동 22-8, 3F, way/312895883)
 * - infinity: 인피니티타워 · 브런치빈 (해돋이로151번길 4, 송도동 22-9, 9F, way/1533548856)
 * - arista: 송도아리스타프라임아파트 (해돋이로171번길 9-4, 송도동 22-1, 2023년 준공, 10F, 90세대, way/1533548855)
 * - chaoreum: 차오름프라자 (해돋이로 165, 송도동 22-4, 8F, infill 송도본한의원·캐서린뮤직아카데미)
 */
const AAA031_SPECS = {
  sejong: {
    name: '세종프라자',
    floors: 8,
    wallH: 33.5,
    roofHex: '#cfd4da',
  },
  gaonnuri: {
    name: '가온누리기독학교 (구 백제원)',
    floors: 3,
    wallH: 14.5,
    roofHex: '#c6cbd1',
  },
  infinity: {
    name: '인피니티타워 (브런치빈)',
    floors: 9,
    podiumH: 9.2,
    wallH: 38.5,
    roofHex: '#d0d5dc',
  },
  arista: {
    name: '송도아리스타프라임아파트',
    floors: 10,
    podiumH: 9.0,
    wallH: 37.5,
    roofHex: '#dcd8cf',
  },
  chaoreum: {
    name: '차오름프라자 (송도본한의원)',
    floors: 8,
    wallH: 33.2,
    roofHex: '#cdd2d8',
  },
};

function createSejongFacadeTexture() {
  const key = 'sejong-facade';
  if (aaa031TexCache.has(key)) return aaa031TexCache.get(key);

  const wPx = 1024;
  const hPx = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Sky-blue reflective curtain wall verified on 2025-08 Roadview
  ctx.fillStyle = '#3b7491';
  ctx.fillRect(0, 0, wPx, hPx);

  const grad = ctx.createLinearGradient(0, 0, wPx, hPx);
  grad.addColorStop(0.0, 'rgba(205, 236, 252, 0.28)');
  grad.addColorStop(0.5, 'rgba(59, 116, 145, 0.08)');
  grad.addColorStop(1.0, 'rgba(210, 238, 252, 0.24)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, wPx, hPx);

  const floors = 8;
  const floorH = hPx / floors;
  const bays = 8;
  const bayW = wPx / bays;

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    const is1F = f === floors - 1;
    ctx.fillStyle = is1F ? '#9aa2ab' : '#c8ced5';
    ctx.fillRect(0, y, wPx, floorH * 0.24);
    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      ctx.fillStyle = is1F ? '#1f2937' : (f + b) % 3 === 0 ? '#5b92ad' : '#437c99';
      ctx.fillRect(bx + 4, y + floorH * 0.26, bayW - 8, floorH * 0.7);
      ctx.fillStyle = '#253542';
      ctx.fillRect(bx, y, 4, floorH);
    }
  }

  // Real-world signage from 2025-08 Roadview
  drawSign(ctx, 20, 4, 340, 26, '#1e3a8a', '#ffffff', 'GHT DESIGN · 남문석내과의원 6F', 15);
  drawSign(ctx, 390, 4, 320, 26, '#0f172a', '#fde047', '세종프라자  SEJONG PLAZA', 15);
  drawSign(ctx, 740, 4, 260, 26, '#0369a1', '#ffffff', '국가대표 복싱센터 4F', 15);

  drawSign(ctx, 30, floorH * 5 + 4, 320, 26, '#f8fafc', '#1e293b', '원당한의원 · 2F', 15);
  drawSign(ctx, 380, floorH * 5 + 4, 310, 26, '#334155', '#ffffff', '설백금거래소 · 클리닉', 15);

  // 1F street storefronts & parking gate
  const y1 = floorH * 7;
  drawSign(ctx, 14, y1 + 4, 210, 28, '#1e293b', '#f8fafc', '송도 김밥 · 떡볶이', 14);
  drawSign(ctx, 238, y1 + 4, 220, 28, '#94a3b8', '#fef08a', 'P 세종프라자 주차장', 14);
  drawSign(ctx, 474, y1 + 4, 250, 28, '#7c2d12', '#fef3c7', '빚은 · 송도실비', 14);
  drawSign(ctx, 740, y1 + 4, 268, 28, '#b91c1c', '#ffffff', '60계치킨 송도점', 14);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa031TexCache.set(key, tex);
  return tex;
}

function createChaoreumFacadeTexture() {
  const key = 'chaoreum-facade';
  if (aaa031TexCache.has(key)) return aaa031TexCache.get(key);

  const wPx = 1024;
  const hPx = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Dark charcoal granite vertical piers + blue-silver glass curtain wall (2025-08 Roadview)
  ctx.fillStyle = '#53585e';
  ctx.fillRect(0, 0, wPx, hPx);

  const floors = 8;
  const floorH = hPx / floors;
  const bays = 8;
  const bayW = wPx / bays;

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    ctx.fillStyle = '#626870';
    ctx.fillRect(0, y, wPx, floorH * 0.24);
    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      ctx.fillStyle = (f + b) % 3 === 0 ? '#507285' : '#3d5d70';
      ctx.fillRect(bx + 8, y + floorH * 0.26, bayW - 16, floorH * 0.68);
      ctx.fillStyle = 'rgba(205, 232, 248, 0.2)';
      ctx.fillRect(bx + 12, y + floorH * 0.3, (bayW - 24) * 0.44, floorH * 0.56);
    }
  }

  drawSign(ctx, 20, 4, 340, 26, '#1e293b', '#f8fafc', 'AURA 요가&필라테스 · 차오름프라자', 15);
  drawSign(ctx, 390, 4, 300, 26, '#0f766e', '#ffffff', '송도본한의원 · 캐서린뮤직', 15);
  drawSign(ctx, 720, 4, 280, 26, '#1e3a8a', '#ffffff', 'A토스 영어학원 · 치과', 15);

  const y1 = floorH * 7;
  drawSign(ctx, 16, y1 + 4, 300, 28, '#0284c7', '#ffffff', '양동통합어시장 · 해산물', 15);
  drawSign(ctx, 338, y1 + 4, 320, 28, '#334155', '#f8fafc', '송도바른치과의원 · 로비', 15);
  drawSign(ctx, 680, y1 + 4, 326, 28, '#1e293b', '#fde047', '차오름프라자 근린상가', 15);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa031TexCache.set(key, tex);
  return tex;
}

function createGaonnuriFacadeTexture() {
  const key = 'gaonnuri-facade';
  if (aaa031TexCache.has(key)) return aaa031TexCache.get(key);

  const wPx = 1024;
  const hPx = 512;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Modern-classic dark bronze-brown stone cladding (가온누리기독학교 / 구 백제원)
  ctx.fillStyle = '#4f4841';
  ctx.fillRect(0, 0, wPx, hPx);

  // Subtle horizontal stone ashlar courses
  ctx.strokeStyle = 'rgba(25, 22, 18, 0.32)';
  ctx.lineWidth = 2;
  for (let y = 24; y < hPx; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(wPx, y);
    ctx.stroke();
  }

  // Top dark bronze cornice & gold lettering (PGI CHRISTIAN GLOBAL CAMPUS)
  ctx.fillStyle = '#38322c';
  ctx.fillRect(0, 0, wPx, 58);
  ctx.fillStyle = '#e5d4a1';
  ctx.font = 'bold 22px "Malgun Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PGI CHRISTIAN GLOBAL CAMPUS  ·  가온누리기독학교', wPx * 0.5, 30);

  const floors = 3;
  const floorH = (hPx - 58) / floors;
  const bays = 8;
  const bayW = wPx / bays;

  for (let f = 0; f < floors; f += 1) {
    const y = 58 + f * floorH;
    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      ctx.fillStyle = '#24313a';
      ctx.fillRect(bx + 10, y + 16, bayW - 20, floorH - 28);
      ctx.fillStyle = 'rgba(186, 224, 248, 0.18)';
      ctx.fillRect(bx + 14, y + 20, (bayW - 28) * 0.46, floorH - 36);
    }
  }

  // 1F entrance canopy banner
  const y1 = 58 + floorH * 2;
  drawSign(ctx, 24, y1 + 4, 440, 30, '#272320', '#fef3c7', '가온누리기독학교 · 송도캠퍼스', 15);
  drawSign(ctx, 510, y1 + 4, 480, 30, '#3f362d', '#f8fafc', '백제원 디딤타운 로비 · 주차출입구', 15);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa031TexCache.set(key, tex);
  return tex;
}

function createInfinityPodiumTexture() {
  const key = 'infinity-podium';
  if (aaa031TexCache.has(key)) return aaa031TexCache.get(key);

  const wPx = 1024;
  const hPx = 384;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Dark charcoal granite commercial podium (1F-2F)
  ctx.fillStyle = '#3c424a';
  ctx.fillRect(0, 0, wPx, hPx);

  const y2 = 20;
  const h2 = 160;
  const signs2F = [
    [18, 310, '기요향 아레나한의원 2F', '#1e3a8a', '#ffffff'],
    [354, 310, '인피니티타워 메디컬 · 뷰티', '#0f766e', '#ffffff'],
    [690, 314, '송도 프리미엄 클리닉 2F', '#334155', '#f8fafc'],
  ];
  for (const [sx, sw, txt, bg, fg] of signs2F) {
    drawSign(ctx, sx, y2 + 4, sw, 30, bg, fg, txt, 15);
    ctx.fillStyle = '#253c4c';
    ctx.fillRect(sx + 4, y2 + 38, sw - 8, h2 - 44);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.22)';
    ctx.fillRect(sx + 10, y2 + 44, (sw - 20) * 0.45, h2 - 56);
  }

  const y1 = 194;
  const h1 = 184;
  const shops1F = [
    [14, 290, 'BRUNCH BEAN  브런치빈', '#d97706', '#ffffff'],
    [324, 220, '스시사쿠', '#18181b', '#f8fafc'],
    [564, 210, '오로시', '#334155', '#fef3c7'],
    [794, 214, '인피니티 로비', '#0f172a', '#e2e8f0'],
  ];
  for (const [sx, sw, txt, bg, fg] of shops1F) {
    drawSign(ctx, sx, y1 + 4, sw, 34, bg, fg, txt, 15);
    ctx.fillStyle = '#1f2933';
    ctx.fillRect(sx + 4, y1 + 42, sw - 8, h1 - 50);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.16)';
    ctx.fillRect(sx + 10, y1 + 48, (sw - 20) * 0.45, h1 - 62);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa031TexCache.set(key, tex);
  return tex;
}

function createInfinityTowerTexture() {
  const key = 'infinity-tower';
  if (aaa031TexCache.has(key)) return aaa031TexCache.get(key);

  const wPx = 1024;
  const hPx = 896;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Modern blue-gray glass curtain wall (3F-9F)
  ctx.fillStyle = '#3f5f73';
  ctx.fillRect(0, 0, wPx, hPx);

  const floors = 7; // 9F..3F
  const floorH = hPx / floors;
  const bays = 8;
  const bayW = wPx / bays;

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    ctx.fillStyle = '#cfd5dc';
    ctx.fillRect(0, y, wPx, floorH * 0.22);
    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      ctx.fillStyle = (f + b) % 3 === 0 ? '#5b8299' : '#456a80';
      ctx.fillRect(bx + 4, y + floorH * 0.24, bayW - 8, floorH * 0.72);
      ctx.fillStyle = '#25333f';
      ctx.fillRect(bx, y, 4, floorH);
    }
  }

  drawSign(ctx, 260, 4, 500, 26, '#0f172a', '#f8fafc', 'INFINITY TOWER  인피니티타워', 16);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa031TexCache.set(key, tex);
  return tex;
}

function createAristaPodiumTexture() {
  const key = 'arista-podium';
  if (aaa031TexCache.has(key)) return aaa031TexCache.get(key);

  const wPx = 1024;
  const hPx = 384;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Dark bronze-charcoal stone masonry podium (verified on 2026-08 Roadview)
  ctx.fillStyle = '#4e4b47';
  ctx.fillRect(0, 0, wPx, hPx);

  ctx.strokeStyle = 'rgba(20, 18, 16, 0.35)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= wPx; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, hPx);
    ctx.stroke();
  }

  // 3F glass terrace trim
  ctx.fillStyle = '#9ec5d8';
  ctx.fillRect(0, 0, wPx, 14);

  // 2F: supreme / 슈프림고등영어
  const y2 = 22;
  const h2 = 158;
  drawSign(ctx, 18, y2 + 4, 320, 30, '#3e3b37', '#f8fafc', '슈프림고등영어  2F', 15);
  drawSign(ctx, 360, y2 + 4, 300, 30, '#3e3b37', '#ffffff', 'supreme  ACADEMY', 17);
  drawSign(ctx, 684, y2 + 4, 320, 30, '#3e3b37', '#e2e8f0', '송도아리스타프라임 2F', 15);
  for (let b = 0; b < 6; b += 1) {
    const bx = b * (wPx / 6);
    ctx.fillStyle = '#253d4e';
    ctx.fillRect(bx + 8, y2 + 38, wPx / 6 - 16, h2 - 44);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.22)';
    ctx.fillRect(bx + 12, y2 + 44, (wPx / 6 - 24) * 0.45, h2 - 56);
  }

  // 1F: 닭화부대1974 (orange), 지리산아랫마을 (white), 베이커리율교 P3120
  const y1 = 192;
  const h1 = 186;
  const shops1F = [
    [14, 290, '닭火부대 1974 부대찌개', '#ea580c', '#ffffff'],
    [322, 260, '지리산아랫마을', '#f1f5f9', '#1e293b'],
    [600, 240, '베이커리율교 P3120', '#27272a', '#fef3c7'],
    [856, 154, '프라임 로비', '#1e293b', '#f8fafc'],
  ];
  for (const [sx, sw, txt, bg, fg] of shops1F) {
    drawSign(ctx, sx, y1 + 4, sw, 34, bg, fg, txt, 15);
    ctx.fillStyle = '#1f2933';
    ctx.fillRect(sx + 4, y1 + 42, sw - 8, h1 - 50);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.16)';
    ctx.fillRect(sx + 10, y1 + 48, (sw - 20) * 0.45, h1 - 62);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa031TexCache.set(key, tex);
  return tex;
}

function createAristaTowerTexture() {
  const key = 'arista-tower';
  if (aaa031TexCache.has(key)) return aaa031TexCache.get(key);

  const wPx = 1024;
  const hPx = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Warm light-ivory concrete with golden-ochre & soft slate-gray accent columns (verified on 2026-08 Roadview)
  ctx.fillStyle = '#ebe7df';
  ctx.fillRect(0, 0, wPx, hPx);

  const floors = 8; // 10F..3F
  const floorH = hPx / floors;
  const bays = 8;
  const bayW = wPx / bays;

  for (let b = 0; b < bays; b += 1) {
    const bx = b * bayW;
    if (b === 1) {
      ctx.fillStyle = '#e0b254';
      ctx.fillRect(bx, 0, bayW, hPx);
    } else if (b === 6) {
      ctx.fillStyle = '#8b96a3';
      ctx.fillRect(bx, 0, bayW, hPx);
    }
  }

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    ctx.fillStyle = 'rgba(250, 248, 244, 0.78)';
    ctx.fillRect(0, y, wPx, floorH * 0.16);
    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      ctx.fillStyle = '#26323d';
      ctx.fillRect(bx + 10, y + floorH * 0.22, bayW - 20, floorH * 0.62);
      ctx.fillStyle = (f + b) % 3 === 0 ? '#506a80' : '#3a4f61';
      ctx.fillRect(bx + 14, y + floorH * 0.26, bayW - 28, floorH * 0.52);
      ctx.fillStyle = 'rgba(226, 232, 240, 0.28)';
      ctx.fillRect(bx + 14, y + floorH * 0.62, bayW - 28, floorH * 0.16);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa031TexCache.set(key, tex);
  return tex;
}

function getAAA031PromenadeTexture() {
  if (aaa031PromenadeTexCache) return aaa031PromenadeTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#bcc2c9';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#8b939c';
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
  tex.repeat.set(16, 2);
  aaa031PromenadeTexCache = tex;
  return tex;
}

function getAAA031ParkingTexture() {
  if (aaa031ParkingTexCache) return aaa031ParkingTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#3b414a';
  ctx.fillRect(0, 0, 256, 512);
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.84)';
  ctx.lineWidth = 3;
  for (let y = 24; y <= 488; y += 28) {
    ctx.beginPath();
    ctx.moveTo(10, y);
    ctx.lineTo(74, y);
    ctx.moveTo(182, y);
    ctx.lineTo(246, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.84)';
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.moveTo(128, 12);
  ctx.lineTo(128, 500);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 18px "Malgun Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('P 공영주차장', 128, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  aaa031ParkingTexCache = tex;
  return tex;
}

function getAAA031PedestrianTexture() {
  if (aaa031PedestrianTexCache) return aaa031PedestrianTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#b4b9c0';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#9ca3af';
  ctx.fillRect(0, 96, 256, 64);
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
  tex.repeat.set(10, 2);
  aaa031PedestrianTexCache = tex;
  return tex;
}

function buildExtrudedVolume(pts, yMin, yMax, wallMat, roofHex, name, tileSpanM = 28) {
  const g = new THREE.Group();
  g.name = name;
  const cleanPts = ensureOutwardWindingXZ(pts);

  const pos = [];
  const uvs = [];
  const idx = [];
  let v = 0;
  let s = 0;

  for (let i = 0; i < cleanPts.length - 1; i += 1) {
    const p0 = cleanPts[i];
    const p1 = cleanPts[i + 1];
    const segLen = Math.hypot(p1.x - p0.x, p1.z - p0.z);
    if (segLen < 0.2) continue;

    const u0 = s / tileSpanM;
    s += segLen;
    const u1 = s / tileSpanM;
    pos.push(p0.x, yMin, p0.z, p1.x, yMin, p1.z, p1.x, yMax, p1.z, p0.x, yMax, p0.z);
    uvs.push(u0, 0, u1, 0, u1, 1, u0, 1);
    idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
    v += 4;
  }

  if (pos.length > 0) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, wallMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
  }

  if (roofHex) {
    const shape = new THREE.Shape();
    cleanPts.forEach((p, i) => {
      if (i === 0) shape.moveTo(p.x, -p.z);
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

function resolveAAA031Kind(wayId, pLocal) {
  if (wayId === 314950380) return 'sejong';
  if (wayId === 312895883) return 'gaonnuri';
  if (wayId === 1533548856) return 'infinity';
  if (wayId === 1533548855) return 'arista';
  if (pLocal.x < -305) return 'arista';
  if (pLocal.z < -505) return 'sejong';
  if (pLocal.z < -453) return 'gaonnuri';
  return 'infinity';
}

/**
 * Builds custom AAA031 buildings from exact OSM footprints & 2025/2026 Kakao Skyview/Roadview details:
 * - 세종프라자 (way/314950380, 8F)
 * - 가온누리기독학교 · 구 백제원 (way/312895883, 3F)
 * - 인피니티타워 · 브런치빈 (way/1533548856, 9F)
 * - 송도아리스타프라임아파트 (way/1533548855, 10F, 90세대)
 */
export function buildAAA031BuildingFromFootprint(pts, cx, cz, wayId, pLocal, parcelLocalToWorld) {
  const kind = resolveAAA031Kind(wayId, pLocal);
  const spec = AAA031_SPECS[kind];
  const group = new THREE.Group();
  group.name = `OsmAAA031-${spec.name}`;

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
    return m;
  };

  const phMat = new THREE.MeshStandardMaterial({ color: '#c8cfd6', roughness: 0.76 });
  const roofGardenMat = new THREE.MeshStandardMaterial({ color: '#4c7a44', roughness: 0.9 });
  const solarMat = new THREE.MeshStandardMaterial({ color: '#1b3554', roughness: 0.25, metalness: 0.55 });

  if (kind === 'sejong') {
    const facadeMat = new THREE.MeshStandardMaterial({
      map: createSejongFacadeTexture(),
      roughness: 0.28,
      metalness: 0.36,
      side: THREE.DoubleSide,
    });
    group.add(buildExtrudedVolume(pts, 0, spec.wallH, facadeMat, spec.roofHex, `${spec.name}-Tower`, 32));
    addLocalBox(-281.0, -526.0, 9.5, 8.0, 2.8, spec.wallH + 1.4, phMat);
  } else if (kind === 'gaonnuri') {
    const facadeMat = new THREE.MeshStandardMaterial({
      map: createGaonnuriFacadeTexture(),
      roughness: 0.58,
      metalness: 0.16,
      side: THREE.DoubleSide,
    });
    group.add(buildExtrudedVolume(pts, 0, spec.wallH, facadeMat, spec.roofHex, `${spec.name}-Main`, 32));
    addLocalBox(-281.0, -478.0, 10.0, 8.5, 2.4, spec.wallH + 1.2, phMat);
  } else if (kind === 'infinity') {
    const podiumMat = new THREE.MeshStandardMaterial({
      map: createInfinityPodiumTexture(),
      roughness: 0.5,
      side: THREE.DoubleSide,
    });
    const towerMat = new THREE.MeshStandardMaterial({
      map: createInfinityTowerTexture(),
      roughness: 0.28,
      metalness: 0.34,
      side: THREE.DoubleSide,
    });
    group.add(buildExtrudedVolume(pts, 0, spec.podiumH, podiumMat, '#c4cbd2', `${spec.name}-Podium`, 28));
    const towerPts = insetPolygonXZ(pts, 0.85);
    group.add(buildExtrudedVolume(towerPts, spec.podiumH, spec.wallH, towerMat, spec.roofHex, `${spec.name}-Tower`, 26));
    addLocalBox(-284.5, -436.0, 8.0, 7.2, 2.8, spec.wallH + 1.4, phMat);
    addLocalBox(-276.0, -442.0, 9.5, 8.0, 0.35, spec.wallH + 0.2, roofGardenMat);
  } else {
    // 송도아리스타프라임아파트 (10F, 90세대)
    const podiumMat = new THREE.MeshStandardMaterial({
      map: createAristaPodiumTexture(),
      roughness: 0.55,
      side: THREE.DoubleSide,
    });
    const towerMat = new THREE.MeshStandardMaterial({
      map: createAristaTowerTexture(),
      roughness: 0.68,
      side: THREE.DoubleSide,
    });
    group.add(buildExtrudedVolume(pts, 0, spec.podiumH, podiumMat, '#c8c4bc', `${spec.name}-Podium`, 30));
    const towerPts = insetPolygonXZ(pts, 1.1);
    group.add(buildExtrudedVolume(towerPts, spec.podiumH, spec.wallH, towerMat, spec.roofHex, `${spec.name}-Tower`, 28));
    // Skyview-verified solar panel rows on south half & rooftop penthouse
    addLocalBox(-326.8, -549.0, 8.2, 7.0, 2.7, spec.wallH + 1.35, phMat);
    for (let j = 0; j < 4; j += 1) {
      addLocalBox(-326.8, -533.0 + j * 5.2, 14.5, 3.2, 0.35, spec.wallH + 0.25, solarMat);
    }
  }

  return { group, heightM: spec.wallH, floors: spec.floors, name: spec.name };
}

/**
 * Builds the infill 차오름프라자 (해돋이로 165, 송도동 22-4, 8F, 송도본한의원 · 캐서린뮤직아카데미)
 * missing from OSM in the NE corner of AAA031, complete with its Skyview-verified green rooftop garden.
 */
export function buildAAA031InfillBuildings(parcelLocalToWorld) {
  const group = new THREE.Group();
  group.name = 'OsmAAA031-차오름프라자';

  const wOrigin = parcelLocalToWorld(0, 0);
  const wPlusX = parcelLocalToWorld(10, 0);
  const parcelYaw = Math.atan2(-(wPlusX.z - wOrigin.z), wPlusX.x - wOrigin.x);

  const wallH = AAA031_SPECS.chaoreum.wallH;
  const facadeMat = new THREE.MeshStandardMaterial({
    map: createChaoreumFacadeTexture(),
    roughness: 0.38,
    metalness: 0.26,
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: AAA031_SPECS.chaoreum.roofHex, roughness: 0.86 });
  const mats = [facadeMat, facadeMat, roofMat, roofMat, facadeMat, facadeMat];

  const addLocalBox = (lx, lz, w, d, h, y, mat) => {
    const wp = parcelLocalToWorld(lx, lz);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(wp.x, y, wp.z);
    m.rotation.y = parcelYaw;
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  // Main 8F rectangular volume (x in [-302, -258.5], z in [-572, -547.5])
  addLocalBox(-280.2, -559.8, 43.5, 24.5, wallH, wallH * 0.5, mats);
  // Skyview-verified lush green rooftop garden + penthouse
  addLocalBox(-285.0, -560.0, 22.0, 16.0, 0.36, wallH + 0.2, new THREE.MeshStandardMaterial({ color: '#4c7a44', roughness: 0.9 }));
  addLocalBox(-268.0, -560.0, 8.5, 7.2, 2.7, wallH + 1.35, new THREE.MeshStandardMaterial({ color: '#c8cfd6', roughness: 0.76 }));

  const fp = [
    parcelLocalToWorld(-302.0, -572.0),
    parcelLocalToWorld(-258.5, -572.0),
    parcelLocalToWorld(-258.5, -547.5),
    parcelLocalToWorld(-302.0, -547.5),
    parcelLocalToWorld(-302.0, -572.0),
  ];

  return {
    group,
    name: AAA031_SPECS.chaoreum.name,
    pLocalX: -280.2,
    pLocalZ: -559.8,
    heightM: wallH,
    floors: AAA031_SPECS.chaoreum.floors,
    footprint: fp,
  };
}

/**
 * Builds 2025/2026 Kakao Skyview & Roadview verified AAA031 landscaping & streetscape:
 * - Clipped stone-gray block deck inside AAA031 road-enclosed polygon
 * - Large SW public surface parking lot (송도 공영주차장 P) with white mesh fence, barrier gates & pay booth
 * - Central east-west pedestrian walkway (z ≈ -503) with benches, bollards & trees
 * - Perimeter granite promenades & street trees along 해돋이로, 신송로, and 해돋이로151번길
 */
export function buildAAA031Landscaping({
  blockPolygon,
  parcelLocalToWorld,
  buildingFootprints,
}) {
  const group = new THREE.Group();
  group.name = 'AAA031SejongAristaInfinityLandscaping';

  const toWorld = (px, pz) => parcelLocalToWorld(px, pz);
  const wOrigin = toWorld(0, 0);
  const wPlusX = toWorld(10, 0);
  const parcelYaw = Math.atan2(-(wPlusX.z - wOrigin.z), wPlusX.x - wOrigin.x);

  const placeBox = (px, pz, w, d, h, y, mat) => {
    const wp = toWorld(px, pz);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(wp.x, y, wp.z);
    m.rotation.y = parcelYaw;
    m.castShadow = h > 0.25;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  // 1. Clipped AAA031 stone-gray ground base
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
        color: '#868d95',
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

  const promenadeMat = new THREE.MeshStandardMaterial({ map: getAAA031PromenadeTexture(), roughness: 0.88 });
  const parkingMat = new THREE.MeshStandardMaterial({ map: getAAA031ParkingTexture(), roughness: 0.9 });
  const pedMat = new THREE.MeshStandardMaterial({ map: getAAA031PedestrianTexture(), roughness: 0.88 });

  // 2. Perimeter granite promenades
  placeBox(-252.0, -499.0, 6.8, 152.0, 0.07, 0.052, promenadeMat);
  placeBox(-347.5, -499.0, 6.0, 152.0, 0.07, 0.052, promenadeMat);
  placeBox(-300.0, -573.5, 102.0, 5.8, 0.07, 0.052, promenadeMat);
  placeBox(-300.0, -424.0, 102.0, 6.0, 0.07, 0.052, promenadeMat);

  // 3. Central E-W pedestrian walkway (z ≈ -503) & N-S inner service lane (x ≈ -308)
  placeBox(-300.0, -503.2, 96.0, 6.2, 0.07, 0.055, pedMat);
  placeBox(-308.0, -539.0, 10.0, 66.0, 0.06, 0.048, pedMat);

  // 4. SW Public Surface Parking Lot (송도 공영주차장 P, x in [-346, -304], z in [-496, -428])
  placeBox(-325.0, -462.0, 41.0, 65.0, 0.07, 0.056, parkingMat);
  const fenceMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.35, roughness: 0.55 });
  const boothMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.55 });
  const boothRoofMat = new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.5 });
  const barrierMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.5 });
  const gatePostMat = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.55 });
  // White metal mesh perimeter fence (verified on 2026-08 Roadview)
  placeBox(-325.0, -494.5, 41.0, 0.16, 1.25, 0.65, fenceMat);
  placeBox(-345.5, -462.0, 0.16, 65.0, 1.25, 0.65, fenceMat);
  placeBox(-304.5, -462.0, 0.16, 65.0, 1.25, 0.65, fenceMat);
  placeBox(-335.5, -429.5, 20.0, 0.16, 1.25, 0.65, fenceMat);
  // Entrance barrier gates & pay booth on SE side (해돋이로151번길)
  placeBox(-316.0, -430.5, 2.2, 2.4, 2.3, 1.15, boothMat);
  placeBox(-316.0, -430.5, 2.6, 2.8, 0.25, 2.42, boothRoofMat);
  placeBox(-311.5, -430.5, 0.6, 0.6, 1.2, 0.6, gatePostMat);
  placeBox(-308.5, -430.5, 4.5, 0.14, 0.14, 1.0, barrierMat);

  // 5. Central pedestrian benches & bollards
  const woodMat = new THREE.MeshStandardMaterial({ color: '#8a6240', roughness: 0.85 });
  const bollardMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.5, roughness: 0.4 });
  for (const bx of [-332.0, -312.0, -288.0, -268.0]) {
    placeBox(bx, -503.2, 2.4, 0.9, 0.55, 0.3, woodMat);
  }
  for (let z = -568; z <= -430; z += 18) {
    placeBox(-250.5, z, 0.15, 0.15, 0.82, 0.44, bollardMat);
  }

  // 6. Clipped street trees & central walkway trees
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5f4634', roughness: 0.92 });
  const pineMat = new THREE.MeshStandardMaterial({ color: '#2f5b34', roughness: 0.86 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#457640', roughness: 0.86 });

  const isInsideBuilding = (wx, wz) => {
    for (const poly of buildingFootprints || []) {
      if (pointInPolyXZ(wx, wz, poly)) return true;
    }
    return false;
  };

  const rand = seededRand(310802);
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

  // 해돋이로 NE boulevard street trees & SW residential street trees
  for (let z = -568; z <= -430; z += 14) {
    addTree(-250.2, z, false, 0.94 + rand() * 0.16);
    addTree(-348.2, z, rand() > 0.65, 0.88 + rand() * 0.16);
  }
  // SE & NW perimeter trees + central walkway trees
  for (let x = -342; x <= -258; x += 15) {
    addTree(x, -424.5, false, 0.9 + rand() * 0.14);
    addTree(x, -573.2, rand() > 0.55, 0.86 + rand() * 0.14);
    addTree(x, -503.2, false, 0.82 + rand() * 0.14);
  }

  return group;
}
