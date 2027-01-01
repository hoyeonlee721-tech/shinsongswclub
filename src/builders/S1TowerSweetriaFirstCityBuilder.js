import * as THREE from 'three';

const aaa029TexCache = new Map();
let aaa029PromenadeTexCache = null;
let aaa029ParkingTexCache = null;
let aaa029AlleyTexCache = null;
let aaa029CourtyardTexCache = null;
let aaa029HoardingTexCache = null;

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
 * 2026-08 Kakao Skyview & Roadview verified specs for AAA029:
 * - s1Tower: 에스원타워 (해돋이로 168-2, 송도동 21-32·33, 8F, way/1041122345)
 * - sweetriaParkview: 송도대경스위트리아파크뷰아파트 (해돋이로 160-7, 송도동 21-34·35, 2021년 준공, 10F, 64세대, way/1041122346)
 * - firstCitySongdo: 더퍼스트시티송도아파트 (해돋이로 160-15, 송도동 21-28, 2022년 준공, 10F, 144세대, 101~103동, way/1533551082)
 */
const AAA029_SPECS = {
  s1Tower: {
    name: '에스원타워 (S1 TOWER)',
    floors: 8,
    podiumH: 13.2,
    wallH: 34.4,
    roofHex: '#cfd4da',
  },
  sweetriaParkview: {
    name: '송도대경스위트리아파크뷰',
    floors: 10,
    podiumH: 8.6,
    wallH: 36.2,
    roofHex: '#dcd6cc',
  },
  firstCitySongdo: {
    name: '더퍼스트시티송도 (101~103동)',
    floors: 10,
    podiumH: 8.8,
    wallH: 36.5,
    roofHex: '#d3d7dd',
  },
};

function createS1TowerPodiumTexture() {
  const key = 's1-podium';
  if (aaa029TexCache.has(key)) return aaa029TexCache.get(key);

  const wPx = 1024;
  const hPx = 512;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Light gray granite / aluminum spandrel base (1F-3F)
  ctx.fillStyle = '#d3d7dc';
  ctx.fillRect(0, 0, wPx, hPx);

  const floors = 3; // 3F (top), 2F (mid), 1F (bottom)
  const floorH = hPx / floors;
  const bays = 8;
  const bayW = wPx / bays;

  // 3F: Light-gray aluminum spandrel + mint-blue clinical windows
  for (let b = 0; b < bays; b += 1) {
    const bx = b * bayW;
    ctx.fillStyle = '#4b6c7a';
    ctx.fillRect(bx + 6, 36, bayW - 12, floorH - 44);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.25)';
    ctx.fillRect(bx + 10, 40, (bayW - 20) * 0.48, floorH - 52);
    ctx.fillStyle = '#334155';
    ctx.fillRect(bx, 0, 4, floorH);
  }
  drawSign(ctx, 18, 4, 310, 28, '#334155', '#f8fafc', '안녕성형외과 · 모던필라테스 3F', 15);
  drawSign(ctx, 350, 4, 330, 28, '#0f766e', '#ffffff', '송도코엔이비인후과 · 치과 3F', 15);
  drawSign(ctx, 700, 4, 304, 28, '#1e3a8a', '#ffffff', '안녕에스테틱 · 클리닉 3F', 15);

  // 2F: Signature deep navy SC제일은행 & dark charcoal 고정현HAIR AVEDA band
  const y2 = floorH;
  ctx.fillStyle = '#0f294a';
  ctx.fillRect(0, y2, wPx * 0.65, 36);
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(wPx * 0.65, y2, wPx * 0.35, 36);
  drawSign(ctx, 18, y2 + 4, 620, 28, '#0f294a', '#ffffff', 'Standard Chartered  SC제일은행 송도국제도시지점 | 2F', 16);
  drawSign(ctx, 675, y2 + 4, 330, 28, '#18181b', '#e2e8f0', '고정현 HAIR  AVEDA 컨셉살롱', 15);
  for (let b = 0; b < bays; b += 1) {
    const bx = b * bayW;
    ctx.fillStyle = '#2d4b5e';
    ctx.fillRect(bx + 6, y2 + 38, bayW - 12, floorH - 46);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.22)';
    ctx.fillRect(bx + 10, y2 + 42, (bayW - 20) * 0.45, floorH - 54);
  }

  // 1F: 국제표준금거래소, 송도가로수약국 PHARMACY, FLOWER, Red pub fascia
  const y1 = floorH * 2;
  ctx.fillStyle = '#e2e5e9';
  ctx.fillRect(0, y1, wPx, floorH);
  drawSign(ctx, 12, y1 + 4, 270, 32, '#272c35', '#f8fafc', '국제표준금거래소', 16);
  drawSign(ctx, 294, y1 + 4, 270, 32, '#f8fafc', '#dc2626', '+ 송도가로수약국 PHARMACY', 15);
  drawSign(ctx, 576, y1 + 4, 210, 32, '#facc15', '#18181b', 'FLOWER · 에스원로비', 15);
  drawSign(ctx, 798, y1 + 4, 214, 32, '#b91c1c', '#ffffff', '요하루카츠 · Pub', 15);

  for (let b = 0; b < bays; b += 1) {
    const bx = b * bayW;
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(bx + 8, y1 + 40, bayW - 16, floorH - 44);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.16)';
    ctx.fillRect(bx + 12, y1 + 44, (bayW - 24) * 0.45, floorH - 52);
    // Light gray piloti column pier
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(bx, y1, 8, floorH);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa029TexCache.set(key, tex);
  return tex;
}

function createS1TowerUpperTexture() {
  const key = 's1-upper';
  if (aaa029TexCache.has(key)) return aaa029TexCache.get(key);

  const wPx = 1024;
  const hPx = 640;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Reflective sky-blue curtain wall base (4F-8F)
  ctx.fillStyle = '#3c6882';
  ctx.fillRect(0, 0, wPx, hPx);

  const grad = ctx.createLinearGradient(0, 0, wPx, hPx);
  grad.addColorStop(0.0, 'rgba(205, 236, 252, 0.28)');
  grad.addColorStop(0.5, 'rgba(60, 108, 136, 0.08)');
  grad.addColorStop(1.0, 'rgba(210, 238, 252, 0.24)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, wPx, hPx);

  const floors = 5; // 8F..4F
  const floorH = hPx / floors;
  const bays = 10;
  const bayW = wPx / bays;

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    // Aluminum / blue-gray spandrel band
    ctx.fillStyle = '#2d4455';
    ctx.fillRect(0, y, wPx, floorH * 0.22);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, y + floorH * 0.2, wPx, 3);

    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      ctx.fillStyle = (b + f) % 3 === 0 ? '#5b8aa4' : '#45738c';
      ctx.fillRect(bx + 3, y + floorH * 0.24, bayW - 6, floorH * 0.72);
      ctx.fillStyle = '#22313d';
      ctx.fillRect(bx, y, 3, floorH);
    }
  }

  // Upper floor tenant signage (8F, 7F, 6F, 5F, 4F)
  drawSign(ctx, 30, 4, 340, 26, '#1e3a8a', '#ffffff', '넛지외국어학원 · 유앤UP 8F', 15);
  drawSign(ctx, 410, 4, 280, 26, '#0369a1', '#ffffff', '송도 SLP 영어학원 7F', 15);
  drawSign(ctx, 730, 4, 260, 26, '#0f172a', '#e2e8f0', '에스원타워 S1 TOWER', 15);

  drawSign(ctx, 40, floorH * 3 + 4, 460, 28, '#1e40af', '#ffffff', '삼성본프라임정형외과 5F (도수·물리치료)', 16);
  drawSign(ctx, 540, floorH * 3 + 4, 420, 28, '#0284c7', '#ffffff', '송도코엔이비인후과 · 소아과 4F', 16);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa029TexCache.set(key, tex);
  return tex;
}

function createSweetriaPodiumTexture() {
  const key = 'sweetria-podium';
  if (aaa029TexCache.has(key)) return aaa029TexCache.get(key);

  const wPx = 1024;
  const hPx = 384;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Light cream / warm limestone commercial podium (1F-2F)
  ctx.fillStyle = '#dfd9cf';
  ctx.fillRect(0, 0, wPx, hPx);

  ctx.strokeStyle = 'rgba(110, 104, 96, 0.25)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= wPx; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, hPx);
    ctx.stroke();
  }

  // Top 3F glass terrace trim
  ctx.fillStyle = '#9ec5d8';
  ctx.fillRect(0, 0, wPx, 14);
  ctx.fillStyle = '#b5afa4';
  ctx.fillRect(0, 14, wPx, 6);

  // 2F storefront windows (Fortedu Spanish English / 소규모 정예 수업)
  const y2 = 26;
  const h2 = 154;
  const signs2F = [
    [18, 290, 'Fortedu Spanish English', '#1e293b', '#f8fafc'],
    [336, 320, '소규모 정예 수업 · 밀착 코칭', '#0f172a', '#e2e8f0'],
    [684, 318, '송도 스위트리아 클리닉 · 헤어 2F', '#334155', '#ffffff'],
  ];
  for (const [sx, sw, txt, bg, fg] of signs2F) {
    drawSign(ctx, sx, y2 + 4, sw, 30, bg, fg, txt, 15);
    ctx.fillStyle = '#294253';
    ctx.fillRect(sx + 4, y2 + 38, sw - 8, h2 - 44);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.24)';
    ctx.fillRect(sx + 10, y2 + 44, (sw - 20) * 0.45, h2 - 56);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 3;
    ctx.strokeRect(sx + 4, y2 + 38, sw - 8, h2 - 44);
  }

  // 1F street-level storefronts (카페 orange awning, 갈비탕에 진심, 오백국수, 아름다운가게, CU)
  const y1 = 192;
  const h1 = 186;
  const shops1F = [
    [12, 180, 'Cafe · 디저트', '#ea580c', '#ffffff'],
    [206, 220, '갈비탕에 진심', '#27272a', '#f8fafc'],
    [440, 185, '오백국수', '#b45309', '#fef3c7'],
    [638, 190, '아름다운가게', '#16a34a', '#ffffff'],
    [842, 170, 'CU · 리츠펫', '#6d28d9', '#bef264'],
  ];
  for (const [sx, sw, txt, bg, fg] of shops1F) {
    drawSign(ctx, sx, y1 + 4, sw, 34, bg, fg, txt, 15);
    ctx.fillStyle = '#202933';
    ctx.fillRect(sx + 4, y1 + 42, sw - 8, h1 - 52);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.16)';
    ctx.fillRect(sx + 10, y1 + 48, (sw - 20) * 0.45, h1 - 64);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa029TexCache.set(key, tex);
  return tex;
}

function createSweetriaTowerFrontTexture() {
  const key = 'sweetria-tower-front';
  if (aaa029TexCache.has(key)) return aaa029TexCache.get(key);

  const wPx = 1024;
  const hPx = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Warm ivory / cream concrete upper tower (3F-10F)
  ctx.fillStyle = '#e5dfd5';
  ctx.fillRect(0, 0, wPx, hPx);

  const floors = 8; // 10F..3F
  const floorH = hPx / floors;
  const bays = 8;
  const bayW = wPx / bays;

  // Vertical accent columns verified on 2026-08 Roadview:
  // bays 0-1 warm terracotta-ochre, bay 2 slate-blue accent, bays 3-7 warm ivory
  for (let b = 0; b < bays; b += 1) {
    const bx = b * bayW;
    if (b <= 1) {
      ctx.fillStyle = '#c4824d';
      ctx.fillRect(bx, 0, bayW, hPx);
    } else if (b === 2) {
      ctx.fillStyle = '#3b6285';
      ctx.fillRect(bx, 0, bayW, hPx);
    }
  }

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    // Crisp horizontal slab molding
    ctx.fillStyle = 'rgba(248, 246, 241, 0.72)';
    ctx.fillRect(0, y, wPx, floorH * 0.16);

    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      ctx.fillStyle = '#25313c';
      ctx.fillRect(bx + 10, y + floorH * 0.22, bayW - 20, floorH * 0.62);
      ctx.fillStyle = (f + b) % 3 === 0 ? '#4d667a' : '#3a5063';
      ctx.fillRect(bx + 14, y + floorH * 0.26, bayW - 28, floorH * 0.52);
      // Window mullion & safety glass bar
      ctx.fillStyle = 'rgba(226, 232, 240, 0.28)';
      ctx.fillRect(bx + 14, y + floorH * 0.62, bayW - 28, floorH * 0.16);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa029TexCache.set(key, tex);
  return tex;
}

function createSweetriaSideTexture() {
  const key = 'sweetria-side';
  if (aaa029TexCache.has(key)) return aaa029TexCache.get(key);

  const wPx = 512;
  const hPx = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#e5dfd5';
  ctx.fillRect(0, 0, wPx, hPx);

  // Left vertical terracotta stripe + right ivory panel
  ctx.fillStyle = '#c4824d';
  ctx.fillRect(0, 0, wPx * 0.28, hPx);

  const floors = 8;
  const floorH = hPx / floors;
  ctx.fillStyle = 'rgba(110, 100, 88, 0.2)';
  for (let f = 1; f < floors; f += 1) {
    ctx.fillRect(0, f * floorH, wPx, 3);
  }

  ctx.fillStyle = '#475569';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 28px "Malgun Gothic", sans-serif';
  ctx.fillText('대경 스위트리아', wPx * 0.64, hPx * 0.14);
  ctx.font = 'bold 26px "Malgun Gothic", sans-serif';
  ctx.fillText('파크뷰', wPx * 0.64, hPx * 0.2);

  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 54px "Malgun Gothic", sans-serif';
  ctx.fillText('101', wPx * 0.64, hPx * 0.29);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  aaa029TexCache.set(key, tex);
  return tex;
}

function createFirstCityPodiumTexture() {
  const key = 'fc-podium';
  if (aaa029TexCache.has(key)) return aaa029TexCache.get(key);

  const wPx = 1024;
  const hPx = 384;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Dark gray architectural granite panels (verified in 2026-08 Roadview)
  ctx.fillStyle = '#737981';
  ctx.fillRect(0, 0, wPx, hPx);

  ctx.strokeStyle = 'rgba(30, 36, 44, 0.35)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= wPx; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, hPx);
    ctx.stroke();
  }
  for (let y = 32; y < hPx; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(wPx, y);
    ctx.stroke();
  }

  // Mint-blue glass balustrade along top 3F terrace edge
  ctx.fillStyle = '#8cc7d8';
  ctx.fillRect(0, 0, wPx, 16);
  ctx.fillStyle = '#4f5760';
  ctx.fillRect(0, 16, wPx, 6);

  // 2F commercial band (실버라이닝의원 2F, 송도하버치과, 더퍼스트클라리넷)
  const y2 = 28;
  const h2 = 154;
  const signs2F = [
    [14, 305, '실버라이닝의원 2F · SILVER LINING', '#1e3a8a', '#ffffff'],
    [336, 225, '도란도란소아치과 2F', '#0369a1', '#ffffff'],
    [578, 220, '송도하버치과 2F', '#1e293b', '#fde047'],
    [814, 196, '에스테티아 · 클라리넷', '#334155', '#f8fafc'],
  ];
  for (const [sx, sw, txt, bg, fg] of signs2F) {
    drawSign(ctx, sx, y2 + 4, sw, 30, bg, fg, txt, 14);
    ctx.fillStyle = '#253947';
    ctx.fillRect(sx + 4, y2 + 38, sw - 8, h2 - 44);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.22)';
    ctx.fillRect(sx + 10, y2 + 44, (sw - 20) * 0.45, h2 - 56);
    ctx.strokeStyle = '#3f4750';
    ctx.lineWidth = 3;
    ctx.strokeRect(sx + 4, y2 + 38, sw - 8, h2 - 44);
  }

  // 1F street storefronts (101신미마라탕, 언양닭칼국수, 갤러리율, DEFAULT2)
  const y1 = 194;
  const h1 = 184;
  const shops1F = [
    [14, 210, '101 신미마라탕', '#b91c1c', '#ffffff'],
    [238, 260, '언양닭칼국수 송도점', '#1e293b', '#f8fafc'],
    [514, 240, '갤러리율 · 카페거리', '#78350f', '#fef3c7'],
    [770, 238, 'DEFAULT2 · 리빙상가', '#0f172a', '#e2e8f0'],
  ];
  for (const [sx, sw, txt, bg, fg] of shops1F) {
    drawSign(ctx, sx, y1 + 4, sw, 34, bg, fg, txt, 15);
    ctx.fillStyle = '#1f2933';
    ctx.fillRect(sx + 4, y1 + 42, sw - 8, h1 - 50);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.16)';
    ctx.fillRect(sx + 10, y1 + 48, (sw - 20) * 0.46, h1 - 62);
    // Piloti pier
    ctx.fillStyle = '#626870';
    ctx.fillRect(sx - 4, y1, 8, h1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa029TexCache.set(key, tex);
  return tex;
}

function createFirstCityTowerFrontTexture() {
  const key = 'fc-tower-front';
  if (aaa029TexCache.has(key)) return aaa029TexCache.get(key);

  const wPx = 1024;
  const hPx = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Off-white / warm ivory base (3F-10F)
  ctx.fillStyle = '#e8e3d9';
  ctx.fillRect(0, 0, wPx, hPx);

  const floors = 8; // 10F..3F
  const floorH = hPx / floors;
  const bays = 8;
  const bayW = wPx / bays;

  // Vertical accent stripes verified on 2026-08 Roadview (102동 NW & 101/103동):
  // bays 1-2 warm terracotta-brown (#b7744c), bay 3 slate-blue (#395d80), rest warm ivory
  for (let b = 0; b < bays; b += 1) {
    const bx = b * bayW;
    if (b === 1 || b === 2) {
      ctx.fillStyle = '#b7744c';
      ctx.fillRect(bx, 0, bayW, hPx);
    } else if (b === 3) {
      ctx.fillStyle = '#395d80';
      ctx.fillRect(bx, 0, bayW, hPx);
    }
  }

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    // White-ivory horizontal floor band
    ctx.fillStyle = 'rgba(250, 248, 244, 0.78)';
    ctx.fillRect(0, y, wPx, floorH * 0.16);

    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      ctx.fillStyle = '#25313c';
      ctx.fillRect(bx + 10, y + floorH * 0.22, bayW - 20, floorH * 0.62);
      ctx.fillStyle = (f + b) % 4 === 0 ? '#506a80' : '#3a4f61';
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
  aaa029TexCache.set(key, tex);
  return tex;
}

function createFirstCitySideTexture(dongLabel = '101') {
  const key = `fc-side-${dongLabel}`;
  if (aaa029TexCache.has(key)) return aaa029TexCache.get(key);

  const wPx = 512;
  const hPx = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#e8e3d9';
  ctx.fillRect(0, 0, wPx, hPx);

  // Left terracotta strip
  ctx.fillStyle = '#b7744c';
  ctx.fillRect(0, 0, wPx * 0.26, hPx);

  const floors = 8;
  const floorH = hPx / floors;
  ctx.fillStyle = 'rgba(110, 100, 90, 0.2)';
  for (let f = 1; f < floors; f += 1) {
    ctx.fillRect(0, f * floorH, wPx, 3);
  }

  ctx.fillStyle = '#334155';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 26px "Malgun Gothic", sans-serif';
  ctx.fillText('THE FIRST CITY', wPx * 0.62, hPx * 0.14);
  ctx.font = 'bold 24px "Malgun Gothic", sans-serif';
  ctx.fillText('더퍼스트시티', wPx * 0.62, hPx * 0.2);

  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 58px "Malgun Gothic", sans-serif';
  ctx.fillText(dongLabel, wPx * 0.62, hPx * 0.29);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  aaa029TexCache.set(key, tex);
  return tex;
}

function getAAA029PromenadeTexture() {
  if (aaa029PromenadeTexCache) return aaa029PromenadeTexCache;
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
  aaa029PromenadeTexCache = tex;
  return tex;
}

function getAAA029ParkingTexture() {
  if (aaa029ParkingTexCache) return aaa029ParkingTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#3b414a';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.84)';
  ctx.lineWidth = 3;
  for (let x = 22; x <= 234; x += 30) {
    ctx.beginPath();
    ctx.moveTo(x, 12);
    ctx.lineTo(x, 78);
    ctx.moveTo(x, 178);
    ctx.lineTo(x, 244);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.84)';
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
  ctx.fillText('P  옥외주차장', 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  aaa029ParkingTexCache = tex;
  return tex;
}

function getAAA029AlleyTexture() {
  if (aaa029AlleyTexCache) return aaa029AlleyTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#8b9199';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(45, 55, 68, 0.25)';
  ctx.lineWidth = 2;
  for (let p = 0; p <= 256; p += 28) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 256);
    ctx.moveTo(0, p);
    ctx.lineTo(256, p);
    ctx.stroke();
  }
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(122, 0, 12, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 10);
  aaa029AlleyTexCache = tex;
  return tex;
}

function getAAA029CourtyardTexture() {
  if (aaa029CourtyardTexCache) return aaa029CourtyardTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#c8c3b8';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.22)';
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
  tex.repeat.set(4, 4);
  aaa029CourtyardTexCache = tex;
  return tex;
}

function getAAA029HoardingTexture() {
  if (aaa029HoardingTexCache) return aaa029HoardingTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#e5e9ee';
  ctx.fillRect(0, 0, 512, 128);
  // Steel vertical panel seams
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.35)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 512; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 128);
    ctx.stroke();
  }
  // Blue safety band & builder branding
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(0, 22, 512, 22);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px "Malgun Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('안전제일  |  대주종합건설 신축공사 (송도동 21-30·31)', 256, 33);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(4, 1);
  aaa029HoardingTexCache = tex;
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

function resolveAAA029Kind(wayId, pLocal) {
  if (wayId === 1041122345) return 's1Tower';
  if (wayId === 1041122346) return 'sweetriaParkview';
  if (wayId === 1533551082) return 'firstCitySongdo';
  if (pLocal.x < -199) return 's1Tower';
  if (pLocal.x < -133) return 'sweetriaParkview';
  return 'firstCitySongdo';
}

/**
 * Builds custom AAA029 buildings from OSM footprints & 2026-08 Kakao Skyview/Roadview details:
 * - 에스원타워 (way/1041122345): 8F main tower + 3F SE terrace wing (4F blue glass balustrade) + 1F piloti columns
 * - 송도대경스위트리아파크뷰 (way/1041122346): 1F-2F cream stone podium + 3F-10F west tower + east 3F green terrace
 * - 더퍼스트시티송도 (way/1533551082): 1F-2F dark-gray granite podium + U-shaped 101·102·103동 + 3F central courtyard
 */
export function buildAAA029BuildingFromFootprint(pts, cx, cz, wayId, pLocal, parcelLocalToWorld) {
  const kind = resolveAAA029Kind(wayId, pLocal);
  const spec = AAA029_SPECS[kind];
  const group = new THREE.Group();
  group.name = `OsmAAA029-${spec.name}`;

  const wOrigin = parcelLocalToWorld(0, 0);
  const wPlusX = parcelLocalToWorld(10, 0);
  const parcelYaw = Math.atan2(-(wPlusX.z - wOrigin.z), wPlusX.x - wOrigin.x);

  const addLocalBox = (lx, lz, w, d, h, y, mat, yawDeg = 0) => {
    const wp = parcelLocalToWorld(lx, lz);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(wp.x, y, wp.z);
    m.rotation.y = parcelYaw + (yawDeg * Math.PI) / 180;
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  const parapetMat = new THREE.MeshStandardMaterial({ color: '#e2e5ea', roughness: 0.78 });
  const phMat = new THREE.MeshStandardMaterial({ color: '#c8cfd6', roughness: 0.76 });
  const hvacMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.65 });
  const roofGardenMat = new THREE.MeshStandardMaterial({ color: '#4c7a44', roughness: 0.9 });
  const glassRailMat = new THREE.MeshStandardMaterial({
    color: '#7dd3fc',
    roughness: 0.18,
    metalness: 0.2,
    transparent: true,
    opacity: 0.56,
  });
  const pilotiColMat = new THREE.MeshStandardMaterial({ color: '#cfd5dc', roughness: 0.7 });
  const solarMat = new THREE.MeshStandardMaterial({
    color: '#1b3554',
    roughness: 0.25,
    metalness: 0.55,
  });

  let customFootprints = null;

  if (kind === 's1Tower') {
    // Skyview-verified: real 에스원타워 occupies SW half (z in [-546.5, -511.9]),
    // leaving z in [-571.5, -547.5] for the NW surface parking lot (P).
    const podiumMat = new THREE.MeshStandardMaterial({
      map: createS1TowerPodiumTexture(),
      roughness: 0.42,
      metalness: 0.22,
      side: THREE.DoubleSide,
    });
    const upperMat = new THREE.MeshStandardMaterial({
      map: createS1TowerUpperTexture(),
      roughness: 0.22,
      metalness: 0.42,
      side: THREE.DoubleSide,
    });

    const mainPolyLocal = [
      [-232.0, -546.5],
      [-207.8, -546.5],
      [-207.8, -512.0],
      [-232.0, -512.0],
      [-232.0, -546.5],
    ];
    const mainPts = mainPolyLocal.map(([lx, lz]) => parcelLocalToWorld(lx, lz));

    const wingPolyLocal = [
      [-207.8, -531.7],
      [-202.6, -531.7],
      [-202.6, -512.0],
      [-207.8, -512.0],
      [-207.8, -531.7],
    ];
    const wingPts = wingPolyLocal.map(([lx, lz]) => parcelLocalToWorld(lx, lz));

    // 1F-3F L-shaped podium + 3F SE terrace wing
    group.add(
      buildExtrudedVolume(mainPts, 0, spec.podiumH, podiumMat, '#c4cbd2', `${spec.name}-MainPodium`, 28),
    );
    group.add(
      buildExtrudedVolume(wingPts, 0, spec.podiumH, podiumMat, '#cfd5dc', `${spec.name}-SEWing3F`, 24),
    );
    // 4F blue-glass balustrade along SE 3F terrace roof
    addLocalBox(-205.2, -512.3, 5.2, 0.14, 1.15, spec.podiumH + 0.58, glassRailMat);
    addLocalBox(-202.8, -521.8, 0.14, 19.6, 1.15, spec.podiumH + 0.58, glassRailMat);
    addLocalBox(-205.2, -531.4, 5.2, 0.14, 1.15, spec.podiumH + 0.58, glassRailMat);

    // 4F-8F sky-blue glass curtain-wall tower
    group.add(
      buildExtrudedVolume(mainPts, spec.podiumH, spec.wallH, upperMat, spec.roofHex, `${spec.name}-Tower`, 28),
    );

    // 1F cylindrical piloti columns along SE corner (송도가로수약국 & 국제표준금거래소)
    for (const cxL of [-229.0, -222.0, -214.5, -206.5]) {
      const wp = parcelLocalToWorld(cxL, -511.2);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.48, 4.4, 12), pilotiColMat);
      col.position.set(wp.x, 2.2, wp.z);
      col.castShadow = true;
      group.add(col);
    }

    // Rooftop parapet, penthouse & HVAC chillers
    addLocalBox(-219.9, -512.4, 24.0, 0.7, 1.2, spec.wallH + 0.6, parapetMat);
    addLocalBox(-219.9, -546.1, 24.0, 0.7, 1.2, spec.wallH + 0.6, parapetMat);
    addLocalBox(-231.6, -529.2, 0.7, 34.0, 1.2, spec.wallH + 0.6, parapetMat);
    addLocalBox(-208.2, -529.2, 0.7, 34.0, 1.2, spec.wallH + 0.6, parapetMat);
    addLocalBox(-219.9, -529.0, 9.5, 8.0, 2.9, spec.wallH + 1.45, phMat);
    for (const dx of [-2.4, 2.4]) {
      addLocalBox(-219.9 + dx, -536.5, 2.2, 1.8, 1.2, spec.wallH + 0.6, hvacMat);
    }

    customFootprints = [mainPts, wingPts];
  } else if (kind === 'sweetriaParkview') {
    // 1. 1F-2F cream stone commercial podium over full OSM footprint
    const podiumMat = new THREE.MeshStandardMaterial({
      map: createSweetriaPodiumTexture(),
      roughness: 0.62,
      side: THREE.DoubleSide,
    });
    group.add(
      buildExtrudedVolume(pts, 0, spec.podiumH, podiumMat, '#c9c4ba', `${spec.name}-Podium`, 30),
    );

    // Round SE piloti columns along 신송로 (갈비탕에 진심 · 아름다운가게)
    for (const cxL of [-193.0, -181.0, -169.0, -157.0, -144.0]) {
      const wp = parcelLocalToWorld(cxL, -510.2);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 4.3, 12), pilotiColMat);
      col.position.set(wp.x, 2.15, wp.z);
      col.castShadow = true;
      group.add(col);
    }

    // 2. 3F-10F residential tower on west ~72% (x in [-195.5, -152.5], z in [-538.5, -512.5])
    const towerH = spec.wallH - spec.podiumH;
    const towerY = spec.podiumH + towerH * 0.5;
    const frontMat = new THREE.MeshStandardMaterial({
      map: createSweetriaTowerFrontTexture(),
      roughness: 0.68,
    });
    const sideMat = new THREE.MeshStandardMaterial({
      map: createSweetriaSideTexture(),
      roughness: 0.72,
    });
    const roofMat = new THREE.MeshStandardMaterial({ color: spec.roofHex, roughness: 0.86 });

    const tLx = -174.0;
    const tLz = -525.5;
    const tW = 43.0;
    const tD = 25.5;
    const towerWp = parcelLocalToWorld(tLx, tLz);
    const towerMesh = new THREE.Mesh(
      new THREE.BoxGeometry(tW, towerH, tD),
      [sideMat, sideMat, roofMat, roofMat, frontMat, frontMat],
    );
    towerMesh.position.set(towerWp.x, towerY, towerWp.z);
    towerMesh.rotation.y = parcelYaw;
    towerMesh.castShadow = true;
    towerMesh.receiveShadow = true;
    group.add(towerMesh);

    // Rooftop parapet, penthouse & pergola
    addLocalBox(tLx, tLz - tD * 0.48, tW, 0.7, 1.15, spec.wallH + 0.58, parapetMat);
    addLocalBox(tLx, tLz + tD * 0.48, tW, 0.7, 1.15, spec.wallH + 0.58, parapetMat);
    addLocalBox(tLx - tW * 0.48, tLz, 0.7, tD, 1.15, spec.wallH + 0.58, parapetMat);
    addLocalBox(tLx + tW * 0.48, tLz, 0.7, tD, 1.15, spec.wallH + 0.58, parapetMat);
    addLocalBox(tLx - 6.0, tLz, 8.2, 6.5, 2.7, spec.wallH + 1.35, phMat);

    // 3. Skyview-verified 3F green terrace garden on east ~28% (above 아름다운가게/리츠펫)
    addLocalBox(-145.8, -524.5, 11.5, 21.0, 0.36, spec.podiumH + 0.22, roofGardenMat);
    addLocalBox(-145.8, -511.2, 12.8, 0.16, 1.1, spec.podiumH + 0.56, glassRailMat);
    addLocalBox(-139.5, -524.5, 0.16, 26.5, 1.1, spec.podiumH + 0.56, glassRailMat);
    addLocalBox(-145.8, -537.5, 12.8, 0.16, 1.1, spec.podiumH + 0.56, glassRailMat);

    const gTreeWp = parcelLocalToWorld(-145.5, -524.5);
    const gTrunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.24, 2.2, 6),
      new THREE.MeshStandardMaterial({ color: '#5f4634', roughness: 0.9 }),
    );
    gTrunk.position.set(gTreeWp.x, spec.podiumH + 1.3, gTreeWp.z);
    const gCrown = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.9, 1),
      new THREE.MeshStandardMaterial({ color: '#3f733b', roughness: 0.85 }),
    );
    gCrown.position.set(gTreeWp.x, spec.podiumH + 3.2, gTreeWp.z);
    gCrown.castShadow = true;
    group.add(gTrunk, gCrown);
  } else {
    // 더퍼스트시티송도 (10F, 144세대, 101·102·103동 + 2F 다크그레이 포디움 + 3F 중앙정원)
    const podiumMat = new THREE.MeshStandardMaterial({
      map: createFirstCityPodiumTexture(),
      roughness: 0.54,
      side: THREE.DoubleSide,
    });
    group.add(
      buildExtrudedVolume(pts, 0, spec.podiumH, podiumMat, '#c4c8ce', `${spec.name}-Podium`, 32),
    );

    // 3F mint-glass terrace railing on SW open courtyard corner
    addLocalBox(-114.5, -510.0, 21.0, 0.16, 1.1, spec.podiumH + 0.55, glassRailMat);
    addLocalBox(-125.2, -522.0, 0.16, 24.0, 1.1, spec.podiumH + 0.55, glassRailMat);

    // Round piloti columns along SE (실버라이닝의원) & NW (언양닭칼국수) facades
    for (const cxL of [-121.0, -108.0, -95.0, -82.0]) {
      for (const czL of [-509.2, -562.8]) {
        const wp = parcelLocalToWorld(cxL, czL);
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 4.4, 12), pilotiColMat);
        col.position.set(wp.x, 2.2, wp.z);
        col.castShadow = true;
        group.add(col);
      }
    }

    // 3F central podium courtyard garden (SW open deck between 101·102·103동)
    const courtMat = new THREE.MeshStandardMaterial({ map: getAAA029CourtyardTexture(), roughness: 0.88 });
    addLocalBox(-112.5, -522.8, 22.0, 22.0, 0.18, spec.podiumH + 0.1, courtMat);
    addLocalBox(-114.5, -521.0, 11.5, 9.0, 0.34, spec.podiumH + 0.24, roofGardenMat);
    // Courtyard pergola & ornamental trees
    const woodMat = new THREE.MeshStandardMaterial({ color: '#8a6240', roughness: 0.85 });
    addLocalBox(-114.5, -526.8, 5.2, 2.6, 0.22, spec.podiumH + 2.75, woodMat);
    for (const dx of [-2.2, 2.2]) {
      for (const dz of [-1.0, 1.0]) {
        addLocalBox(-114.5 + dx, -526.8 + dz, 0.18, 0.18, 2.6, spec.podiumH + 1.4, woodMat);
      }
    }
    for (const [tx, tz] of [
      [-118.0, -518.5],
      [-111.0, -518.5],
      [-114.5, -522.5],
    ]) {
      const twp = parcelLocalToWorld(tx, tz);
      const tTrunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.22, 2.0, 6),
        new THREE.MeshStandardMaterial({ color: '#5f4634', roughness: 0.9 }),
      );
      tTrunk.position.set(twp.x, spec.podiumH + 1.2, twp.z);
      const tCrown = new THREE.Mesh(
        new THREE.DodecahedronGeometry(1.75, 1),
        new THREE.MeshStandardMaterial({ color: '#3f733b', roughness: 0.85 }),
      );
      tCrown.position.set(twp.x, spec.podiumH + 2.95, twp.z);
      tCrown.castShadow = true;
      group.add(tTrunk, tCrown);
    }

    // Three 3F-10F residential towers (101동 SE, 102동 NW, 103동 NE)
    const towerH = spec.wallH - spec.podiumH;
    const towerY = spec.podiumH + towerH * 0.5;
    const frontMat = new THREE.MeshStandardMaterial({
      map: createFirstCityTowerFrontTexture(),
      roughness: 0.66,
    });
    const roofMat = new THREE.MeshStandardMaterial({ color: spec.roofHex, roughness: 0.86 });

    const wings = [
      { dong: '101', lx: -88.5, lz: -520.5, w: 30.0, d: 21.0, solar: false },
      { dong: '102', lx: -112.0, lz: -548.5, w: 25.0, d: 26.0, solar: false },
      { dong: '103', lx: -85.0, lz: -549.0, w: 24.0, d: 25.0, solar: true },
    ];

    for (const wing of wings) {
      const sideMat = new THREE.MeshStandardMaterial({
        map: createFirstCitySideTexture(wing.dong),
        roughness: 0.72,
      });
      const isHorizontal = wing.w >= wing.d;
      const mats = isHorizontal
        ? [sideMat, sideMat, roofMat, roofMat, frontMat, frontMat]
        : [frontMat, frontMat, roofMat, roofMat, sideMat, sideMat];

      const wp = parcelLocalToWorld(wing.lx, wing.lz);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(wing.w, towerH, wing.d), mats);
      mesh.position.set(wp.x, towerY, wp.z);
      mesh.rotation.y = parcelYaw;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);

      // Rooftop white perimeter parapet frame & mechanical penthouse
      addLocalBox(wing.lx, wing.lz - wing.d * 0.48, wing.w, 0.7, 1.15, spec.wallH + 0.58, parapetMat);
      addLocalBox(wing.lx, wing.lz + wing.d * 0.48, wing.w, 0.7, 1.15, spec.wallH + 0.58, parapetMat);
      addLocalBox(wing.lx - wing.w * 0.48, wing.lz, 0.7, wing.d, 1.15, spec.wallH + 0.58, parapetMat);
      addLocalBox(wing.lx + wing.w * 0.48, wing.lz, 0.7, wing.d, 1.15, spec.wallH + 0.58, parapetMat);
      addLocalBox(wing.lx, wing.lz, 7.2, 6.2, 2.7, spec.wallH + 1.35, phMat);

      if (wing.solar) {
        addLocalBox(wing.lx + 4.5, wing.lz - 5.0, 9.5, 8.5, 0.35, spec.wallH + 0.25, solarMat);
      }
    }
  }

  return {
    group,
    heightM: spec.wallH,
    floors: spec.floors,
    name: spec.name,
    footprints: customFootprints,
  };
}

/**
 * Builds 2026-08 Kakao Skyview & Roadview verified AAA029 landscaping & streetscape:
 * - Stone-paved block deck clipped inside AAA029 road-enclosed polygon
 * - NW surface parking lot (에스원타워 옥외주차장, P) with barrier gate & perimeter trees
 * - North-central parcel (송도동 21-30·31) construction hoarding fence (대주종합건설) + tower crane
 * - Internal access alley & underground parking ramp canopy + barrier gate between 스위트리아파크뷰 & 더퍼스트시티송도
 * - SE granite promenade with linear boxwood shrub strips, cafe deck & street trees
 */
export function buildAAA029Landscaping({
  blockPolygon,
  parcelLocalToWorld,
  buildingFootprints,
}) {
  const group = new THREE.Group();
  group.name = 'AAA029S1TowerSweetriaFirstCityLandscaping';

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

  // 1. Clipped AAA029 stone-gray ground base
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

  const promenadeMat = new THREE.MeshStandardMaterial({ map: getAAA029PromenadeTexture(), roughness: 0.88 });
  const parkingMat = new THREE.MeshStandardMaterial({ map: getAAA029ParkingTexture(), roughness: 0.9 });
  const alleyMat = new THREE.MeshStandardMaterial({ map: getAAA029AlleyTexture(), roughness: 0.88 });
  const hoardingMat = new THREE.MeshStandardMaterial({ map: getAAA029HoardingTexture(), roughness: 0.72 });

  // 2. Perimeter granite promenades (해돋이로 SW, 신송로 SE & NW, NE alley)
  placeBox(-150.5, -504.5, 174.0, 7.2, 0.07, 0.052, promenadeMat);
  placeBox(-150.5, -571.2, 174.0, 6.2, 0.07, 0.052, promenadeMat);
  placeBox(-237.5, -538.0, 6.8, 68.0, 0.07, 0.052, promenadeMat);
  placeBox(-64.5, -538.0, 6.2, 68.0, 0.07, 0.052, promenadeMat);

  // 3. NW Surface Parking Lot (에스원타워 옥외주차장 P, x in [-230, -206], z in [-571, -547])
  placeBox(-218.5, -559.0, 23.5, 22.5, 0.07, 0.056, parkingMat);
  const fenceMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.4, roughness: 0.55 });
  const boothMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.55 });
  const boothRoofMat = new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.5 });
  const barrierMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.5 });
  placeBox(-218.5, -570.2, 22.5, 0.14, 1.1, 0.58, fenceMat);
  placeBox(-230.2, -559.0, 0.14, 22.0, 1.1, 0.58, fenceMat);
  placeBox(-207.8, -568.5, 2.2, 2.2, 2.3, 1.15, boothMat);
  placeBox(-207.8, -568.5, 2.6, 2.6, 0.25, 2.4, boothRoofMat);

  // 4. North-central fenced construction site (송도동 21-30·31, 대주종합건설 신축공사)
  const gravelMat = new THREE.MeshStandardMaterial({ color: '#9ca0a4', roughness: 0.96 });
  placeBox(-170.5, -557.2, 64.0, 27.5, 0.06, 0.048, gravelMat);
  // Perimeter steel hoarding fence
  placeBox(-170.5, -570.8, 64.0, 0.3, 3.2, 1.6, hoardingMat);
  placeBox(-170.5, -543.6, 64.0, 0.3, 3.2, 1.6, hoardingMat);
  placeBox(-202.4, -557.2, 0.3, 27.2, 3.2, 1.6, hoardingMat);
  placeBox(-138.6, -557.2, 0.3, 27.2, 3.2, 1.6, hoardingMat);
  // Site container office & yellow tower crane (subtle, crisp 2026-08 Roadview match)
  const containerMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.72 });
  const craneYellowMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.45, metalness: 0.3 });
  placeBox(-190.0, -562.0, 8.5, 3.2, 2.8, 1.4, containerMat);
  placeBox(-168.0, -556.0, 2.0, 2.0, 38.0, 19.0, craneYellowMat);
  placeBox(-162.0, -556.0, 24.0, 1.4, 1.6, 38.2, craneYellowMat);
  placeBox(-176.0, -556.0, 4.2, 2.4, 2.0, 37.8, new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.7 }));

  // 5. Internal pedestrian & underground parking access alley (between 스위트리아파크뷰 & 더퍼스트시티송도)
  placeBox(-132.5, -538.0, 11.5, 62.0, 0.06, 0.048, alleyMat);
  // Translucent arched underground parking ramp canopy
  const canopyPos = toWorld(-132.5, -551.0);
  const canopyGeo = new THREE.CylinderGeometry(3.4, 3.4, 13.0, 16, 1, true, 0, Math.PI);
  const canopyMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    roughness: 0.3,
    metalness: 0.25,
    transparent: true,
    opacity: 0.76,
    side: THREE.DoubleSide,
  });
  const canopy = new THREE.Mesh(canopyGeo, canopyMat);
  canopy.position.set(canopyPos.x, 2.6, canopyPos.z);
  canopy.rotation.order = 'YXZ';
  canopy.rotation.y = parcelYaw;
  canopy.rotation.z = Math.PI / 2;
  group.add(canopy);
  // Parking barrier gate & entrance pylon
  placeBox(-129.0, -534.0, 1.4, 2.2, 2.3, 1.15, new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.6 }));
  placeBox(-133.5, -534.0, 4.2, 0.16, 0.16, 1.05, barrierMat);
  placeBox(-137.0, -509.0, 1.8, 1.0, 2.6, 1.3, new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.6 }));

  // 6. SE 신송로 promenade linear boxwood shrub strips & outdoor cafe deck (verified on 2026-08 Roadview)
  const planterMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.85 });
  const shrubMat = new THREE.MeshStandardMaterial({ color: '#47763f', roughness: 0.9 });
  for (const px of [-225.0, -210.0, -190.0, -172.0, -154.0, -118.0, -98.0, -78.0]) {
    placeBox(px, -501.8, 7.0, 1.5, 0.28, 0.16, planterMat);
    placeBox(px, -501.8, 6.2, 1.0, 0.56, 0.44, shrubMat);
  }
  // Cafe wooden deck & terrace umbrella outside 스위트리아파크뷰 1F
  const woodMat = new THREE.MeshStandardMaterial({ color: '#8a6240', roughness: 0.85 });
  const umbrellaMat = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.75 });
  placeBox(-188.0, -508.5, 5.2, 2.8, 0.22, 0.14, woodMat);
  placeBox(-188.0, -508.5, 0.12, 0.12, 2.3, 1.2, woodMat);
  placeBox(-188.0, -508.5, 2.6, 2.6, 0.18, 2.42, umbrellaMat);

  // Bollards along SE & NW promenades
  const bollardMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.5, roughness: 0.4 });
  for (let x = -232; x <= -68; x += 14) {
    placeBox(x, -502.4, 0.15, 0.15, 0.82, 0.44, bollardMat);
  }

  // 7. Clipped perimeter street trees (avoiding building footprints & outside blockPolygon)
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5f4634', roughness: 0.92 });
  const pineMat = new THREE.MeshStandardMaterial({ color: '#2f5b34', roughness: 0.86 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#457640', roughness: 0.86 });

  const isInsideBuilding = (wx, wz) => {
    for (const poly of buildingFootprints || []) {
      if (pointInPolyXZ(wx, wz, poly)) return true;
    }
    return false;
  };

  const rand = seededRand(290801);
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

  // 해돋이로 SW boulevard street trees (dense zelkova row seen in Roadview)
  for (let z = -568; z <= -508; z += 13) {
    addTree(-238.5, z, false, 0.94 + rand() * 0.16);
  }
  // North 신송로 & East alley trees
  for (let x = -228; x <= -68; x += 16) {
    addTree(x, -571.2, rand() > 0.6, 0.86 + rand() * 0.14);
  }
  for (let z = -564; z <= -508; z += 15) {
    addTree(-64.2, z, rand() > 0.55, 0.88 + rand() * 0.14);
  }

  return group;
}
