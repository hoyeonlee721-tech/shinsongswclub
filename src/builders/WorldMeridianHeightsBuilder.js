import * as THREE from 'three';

const aaa027TexCache = new Map();
let aaa027PromenadeTexCache = null;
let aaa027ParkingTexCache = null;
let aaa027PlazaTexCache = null;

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
 * Ensures XZ polygon winding has negative signed area in (x, z)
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

function insetPolygonXZ(pts, insetM = 1.0) {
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
 * Kakao Map & Skyview verified specs for AAA027:
 * - worldMeridian: 월드메르디앙 송도 (에클라 상가, 신송로 165-17, 송도동 21-16~20, 2023년 준공, 10F, 128세대, 101~104동, way/1533551087)
 * - songdoHeights: 송도 더하이츠 (송도하이츠, 신송로 161, 송도동 21-14·15·22·23, 2020년 준공, 9F, way/1533551088)
 */
const AAA027_SPECS = {
  worldMeridian: {
    name: '월드메르디앙 송도 (101~104동 · 에클라)',
    floors: 10,
    podiumH: 9.2,
    wallH: 36.5,
    roofHex: '#dcd8cf',
  },
  songdoHeights: {
    name: '송도 더하이츠 (신송로 161)',
    floors: 9,
    podiumH: 13.5,
    wallH: 40.5,
    roofHex: '#d3d9df',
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
 * 1F-2F street-mall commercial podium texture for 월드메르디앙 송도 에클라 (ECLAT).
 */
function createWorldMeridianPodiumTexture() {
  const key = 'wm-podium';
  if (aaa027TexCache.has(key)) return aaa027TexCache.get(key);

  const wPx = 1024;
  const hPx = 384;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Warm charcoal-gray limestone & architectural stone cladding
  ctx.fillStyle = '#3b414a';
  ctx.fillRect(0, 0, wPx, hPx);

  // Subtle stone masonry seams
  ctx.strokeStyle = 'rgba(20, 24, 30, 0.35)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= wPx; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, hPx);
    ctx.stroke();
  }

  // Top 2F terrace glass railing & white-silver cornice band
  ctx.fillStyle = '#d8dce2';
  ctx.fillRect(0, 0, wPx, 16);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(0, 16, wPx, 5);

  // 2F commercial storefront band (아메리칸 스퀘어, 다니엘 영어교습소, 누오네일, 맛있는스피치)
  const y2 = 24;
  const h2 = 152;
  const signs2F = [
    [16, 232, '아메리칸 스퀘어', '#1e293b', '#f8fafc'],
    [264, 232, '다니엘 영어교습소', '#1d4ed8', '#ffffff'],
    [516, 232, '맛있는스피치 학원', '#0f766e', '#ffffff'],
    [766, 240, '누오네일 · 네일유우니', '#7c2d12', '#fef3c7'],
  ];
  for (const [sx, sw, txt, bg, fg] of signs2F) {
    drawSign(ctx, sx, y2 + 4, sw, 32, bg, fg, txt, 15);
    ctx.fillStyle = '#253d4e';
    ctx.fillRect(sx + 4, y2 + 40, sw - 8, h2 - 48);
    ctx.fillStyle = 'rgba(186, 228, 248, 0.24)';
    ctx.fillRect(sx + 10, y2 + 46, (sw - 20) * 0.46, h2 - 60);
    ctx.strokeStyle = '#525b66';
    ctx.lineWidth = 3;
    ctx.strokeRect(sx + 4, y2 + 40, sw - 8, h2 - 48);
  }

  // Mid spandrel silver-champagne fascia separating 1F & 2F
  ctx.fillStyle = '#c5beb2';
  ctx.fillRect(0, 180, wPx, 24);
  drawSign(ctx, 290, 182, 444, 20, '#2b313a', '#f5e6c8', 'WORLD MERIDIAN SONGDO  ·  ECLAT', 13);

  // 1F tall glass-fronted street retail (5.2m ceiling feel)
  const y1 = 208;
  ctx.fillStyle = '#232830';
  ctx.fillRect(0, y1, wPx, hPx - y1);
  const signs1F = [
    [16, 232, 'No Brand 노브랜드', '#eab308', '#18181b'],
    [264, 232, '에클라 카페 · 베이커리', '#78350f', '#fef3c7'],
    [516, 232, '월드메르디앙 송도 로비', '#1e3a8a', '#f8fafc'],
    [766, 240, '에클라 근린상가 · 부동산', '#166534', '#fde047'],
  ];
  for (const [sx, sw, txt, bg, fg] of signs1F) {
    drawSign(ctx, sx, y1 + 8, sw, 34, bg, fg, txt, 15);
    ctx.fillStyle = '#1c3140';
    ctx.fillRect(sx + 4, y1 + 48, sw - 8, hPx - y1 - 56);
    ctx.fillStyle = 'rgba(254, 240, 138, 0.22)';
    ctx.fillRect(sx + 12, y1 + 54, (sw - 24) * 0.44, hPx - y1 - 68);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa027TexCache.set(key, tex);
  return tex;
}

/**
 * 3F-10F modern off-white / warm-gray residential tower front facade for 월드메르디앙 송도.
 */
function createWorldMeridianTowerFrontTexture() {
  const key = 'wm-tower-front';
  if (aaa027TexCache.has(key)) return aaa027TexCache.get(key);

  const wPx = 1024;
  const hPx = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // 2023 new-build bright ivory-white base
  ctx.fillStyle = '#eceae4';
  ctx.fillRect(0, 0, wPx, hPx);

  // Subtle vertical dark charcoal-gray architectural accent columns
  ctx.fillStyle = '#474e57';
  ctx.fillRect(0, 0, 56, hPx);
  ctx.fillRect(wPx - 56, 0, 56, hPx);
  ctx.fillRect(wPx * 0.5 - 22, 0, 44, hPx);

  const floors = 8; // 3F..10F
  const floorH = hPx / floors;
  const bays = 6;
  const bayW = (wPx - 112) / bays;

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    // Crisp horizontal slab reveal line
    ctx.fillStyle = '#d4d0c7';
    ctx.fillRect(56, y, wPx - 112, 8);

    // Subtle warm-beige accent band on 3F & 10F
    if (f === 0 || f === floors - 1) {
      ctx.fillStyle = '#d8d2c6';
      ctx.fillRect(56, y + 8, wPx - 112, floorH * 0.16);
    }

    for (let b = 0; b < bays; b += 1) {
      const bx = 56 + b * bayW;
      if (Math.abs(bx + bayW * 0.5 - wPx * 0.5) < 28) continue;

      // Dark anodized window frame + reflective blue-slate glass
      ctx.fillStyle = '#253340';
      ctx.fillRect(bx + 12, y + floorH * 0.22, bayW - 24, floorH * 0.62);
      ctx.fillStyle = (f + b) % 3 === 0 ? '#3f5f75' : '#314c5f';
      ctx.fillRect(bx + 16, y + floorH * 0.26, bayW - 32, floorH * 0.52);
      ctx.fillStyle = 'rgba(204, 232, 248, 0.24)';
      ctx.fillRect(bx + 18, y + floorH * 0.28, (bayW - 36) * 0.45, floorH * 0.46);

      // Center vertical mullion & glass safety railing bar
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(bx + bayW * 0.5 - 2, y + floorH * 0.22, 4, floorH * 0.62);
      ctx.fillStyle = 'rgba(226, 232, 240, 0.34)';
      ctx.fillRect(bx + 14, y + floorH * 0.64, bayW - 28, floorH * 0.18);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa027TexCache.set(key, tex);
  return tex;
}

/**
 * Side wall texture with WORLD MERIDIAN branding & dong number (101~104).
 */
function createWorldMeridianSideTexture(dongLabel = '101') {
  const key = `wm-side-${dongLabel}`;
  if (aaa027TexCache.has(key)) return aaa027TexCache.get(key);

  const wPx = 512;
  const hPx = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Off-white primary wall + charcoal vertical accent stripe
  ctx.fillStyle = '#eae7e0';
  ctx.fillRect(0, 0, wPx, hPx);
  ctx.fillStyle = '#484f59';
  ctx.fillRect(0, 0, wPx * 0.24, hPx);
  ctx.fillStyle = '#b9ad99';
  ctx.fillRect(wPx * 0.24, 0, 14, hPx);

  // Subtle floor joint lines
  const floors = 8;
  const floorH = hPx / floors;
  ctx.fillStyle = 'rgba(90, 95, 102, 0.22)';
  for (let f = 1; f < floors; f += 1) {
    ctx.fillRect(0, f * floorH, wPx, 2);
  }

  // Brand emblem + dong number near top
  const cx = wPx * 0.62;
  ctx.fillStyle = '#334155';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 26px "Malgun Gothic", sans-serif';
  ctx.fillText('WORLD MERIDIAN', cx, hPx * 0.14);
  ctx.fillStyle = '#64748b';
  ctx.font = 'bold 22px "Malgun Gothic", sans-serif';
  ctx.fillText('월드메르디앙 송도', cx, hPx * 0.185);
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 62px "Malgun Gothic", sans-serif';
  ctx.fillText(String(dongLabel), cx, hPx * 0.26);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  aaa027TexCache.set(key, tex);
  return tex;
}

/**
 * 1F-3F granite stone & glass retail podium for 송도 더하이츠 (신송로 161).
 */
function createHeightsPodiumTexture() {
  const key = 'heights-podium';
  if (aaa027TexCache.has(key)) return aaa027TexCache.get(key);

  const wPx = 1024;
  const hPx = 512;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Crisp light silver-gray granite cladding
  ctx.fillStyle = '#d3d8df';
  ctx.fillRect(0, 0, wPx, hPx);

  ctx.strokeStyle = 'rgba(71, 85, 105, 0.24)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= wPx; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, hPx);
    ctx.stroke();
  }

  const floors = 3;
  const floorH = hPx / floors;
  const bays = 8;
  const bayW = wPx / bays;

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      ctx.fillStyle = f === 2 ? '#213340' : '#2a4d62';
      ctx.fillRect(bx + 7, y + floorH * 0.24, bayW - 14, floorH * 0.7);
      ctx.fillStyle = f === 2 ? 'rgba(254, 240, 138, 0.22)' : 'rgba(186, 228, 248, 0.26)';
      ctx.fillRect(bx + 11, y + floorH * 0.28, (bayW - 22) * 0.45, floorH * 0.54);
    }
  }

  // 3F: 김영효이비인후과 · 이레한의원
  drawSign(ctx, 20, 6, 465, 34, '#0f766e', '#ffffff', '김영효이비인후과 · 수술센터 3F', 17);
  drawSign(ctx, 512, 6, 490, 34, '#1e3a8a', '#ffffff', '이레한의원 · 헤이미살롱', 17);

  // 2F: 서울수이비인후과 · 송도제이치과 · 연세플러스소아청소년과
  drawSign(ctx, 20, floorH + 6, 465, 32, '#0284c7', '#ffffff', '서울수이비인후과 · 연세플러스소아과 2F', 16);
  drawSign(ctx, 512, floorH + 6, 490, 32, '#334155', '#fde047', '송도제이치과의원 · 메디컬센터 2F', 16);

  // 1F: 세븐일레븐, 더진국, 파란만잔, 쾌차약국
  const y1 = floorH * 2;
  drawSign(ctx, 14, y1 + 5, 220, 30, '#15803d', '#ffffff', '7-ELEVEN 송도하이츠점', 15);
  drawSign(ctx, 246, y1 + 5, 236, 30, '#991b1b', '#fef3c7', '더진국 수육국밥 1F', 15);
  drawSign(ctx, 494, y1 + 5, 242, 30, '#1e40af', '#ffffff', '파란만잔  PARANMANJAN', 15);
  drawSign(ctx, 748, y1 + 5, 260, 30, '#047857', '#ffffff', '쾌차약국 · 호호반점', 15);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa027TexCache.set(key, tex);
  return tex;
}

/**
 * 4F-9F sleek blue-gray reflective curtain-wall tower for 송도 더하이츠 (THE HEIGHTS).
 */
function createHeightsTowerTexture() {
  const key = 'heights-tower';
  if (aaa027TexCache.has(key)) return aaa027TexCache.get(key);

  const wPx = 1024;
  const hPx = 768;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Deep cool slate-blue reflective glass curtain wall
  ctx.fillStyle = '#29566e';
  ctx.fillRect(0, 0, wPx, hPx);

  // Light silver-gray granite vertical end pilasters
  ctx.fillStyle = '#d7dce2';
  ctx.fillRect(0, 0, 30, hPx);
  ctx.fillRect(wPx - 30, 0, 30, hPx);

  const floors = 6; // 4F..9F
  const floorH = hPx / floors;
  const bays = 8;
  const bayW = (wPx - 60) / bays;

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    // Aluminum spandrel strip
    ctx.fillStyle = '#5f7e90';
    ctx.fillRect(30, y, wPx - 60, floorH * 0.22);

    for (let b = 0; b < bays; b += 1) {
      const bx = 30 + b * bayW;
      ctx.fillStyle = (f + b) % 3 === 0 ? '#2f6580' : '#214d63';
      ctx.fillRect(bx + 4, y + floorH * 0.22, bayW - 8, floorH * 0.72);
      ctx.fillStyle = 'rgba(176, 226, 248, 0.26)';
      ctx.fillRect(bx + 8, y + floorH * 0.26, (bayW - 16) * 0.46, floorH * 0.56);
    }
  }

  // Crisp dark-aluminum vertical mullions
  ctx.fillStyle = '#182834';
  for (let b = 0; b <= bays; b += 1) {
    ctx.fillRect(30 + b * bayW - 2, 0, 4, hPx);
  }

  drawSign(ctx, 180, floorH * 0.3, 664, 36, 'rgba(15, 23, 42, 0.78)', '#f8fafc', 'THE HEIGHTS  송도 더하이츠', 19);
  drawSign(ctx, 190, floorH * 1.35, 640, 32, 'rgba(30, 58, 138, 0.78)', '#fde047', '오즈치과교정과치과의원  8F  ·  더본교회', 17);
  drawSign(ctx, 210, floorH * 3.35, 600, 32, 'rgba(15, 118, 110, 0.78)', '#ffffff', '송도 에듀·메디컬 아카데미  4F~7F', 17);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa027TexCache.set(key, tex);
  return tex;
}

function getAAA027PromenadeTexture() {
  if (aaa027PromenadeTexCache) return aaa027PromenadeTexCache;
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
  tex.repeat.set(18, 2);
  aaa027PromenadeTexCache = tex;
  return tex;
}

function getAAA027PlazaTexture() {
  if (aaa027PlazaTexCache) return aaa027PlazaTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#c9c4ba';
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
  tex.repeat.set(6, 6);
  aaa027PlazaTexCache = tex;
  return tex;
}

function getAAA027ParkingTexture() {
  if (aaa027ParkingTexCache) return aaa027ParkingTexCache;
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
  ctx.fillText('P  지상주차장', 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  aaa027ParkingTexCache = tex;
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

function resolveAAA027Kind(wayId, pLocal) {
  if (wayId === 1533551087) return 'worldMeridian';
  if (wayId === 1533551088) return 'songdoHeights';
  return pLocal.x < 135 ? 'worldMeridian' : 'songdoHeights';
}

/**
 * Builds custom AAA027 buildings from their exact OSM footprints & Skyview details:
 * - 월드메르디앙 송도 (way/1533551087): 1F-2F 에클라 포디움 + 원형 중앙광장 + 101~104동 4개 주거동 + 옥상 태양광 패널
 * - 송도 더하이츠 (way/1533551088): 1F-3F 화강석 포디움 + 4F-9F 블루그레이 커튼월 타워 + 옥상 정원·기계실
 */
export function buildAAA027BuildingFromFootprint(pts, cx, cz, wayId, pLocal, parcelLocalToWorld) {
  const kind = resolveAAA027Kind(wayId, pLocal);
  const spec = AAA027_SPECS[kind];
  const group = new THREE.Group();
  group.name = `OsmAAA027-${spec.name}`;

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
  const roofGardenMat = new THREE.MeshStandardMaterial({ color: '#4c7a44', roughness: 0.9 });
  const solarMat = new THREE.MeshStandardMaterial({
    color: '#1b3554',
    roughness: 0.25,
    metalness: 0.55,
  });

  if (kind === 'worldMeridian') {
    // 1. 1F-2F Eclat commercial podium covering OSM footprint
    const podiumMat = new THREE.MeshStandardMaterial({
      map: createWorldMeridianPodiumTexture(),
      roughness: 0.58,
      side: THREE.DoubleSide,
    });
    group.add(
      buildExtrudedVolume(pts, 0, spec.podiumH, podiumMat, '#c8c3b8', `${spec.name}-EclatPodium`, 34),
    );

    // 2. Signature Circular Central Courtyard Plaza on top of the podium deck (Skyview verified)
    const courtCenter = parcelLocalToWorld(72.5, -530.2);
    const ringColors = [
      [15.5, '#d9d4ca', 0.06],
      [12.2, '#b9b4aa', 0.09],
      [9.0, '#ddd8ce', 0.12],
      [5.8, '#aba69c', 0.15],
      [3.4, '#4b7a43', 0.24],
    ];
    for (const [r, colHex, dy] of ringColors) {
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r, 0.18, 36),
        new THREE.MeshStandardMaterial({ color: colHex, roughness: 0.88 }),
      );
      disc.position.set(courtCenter.x, spec.podiumH + dy, courtCenter.z);
      disc.receiveShadow = true;
      group.add(disc);
    }
    // Central courtyard ornamental tree
    const cTrunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.3, 2.8, 7),
      new THREE.MeshStandardMaterial({ color: '#5f4634', roughness: 0.9 }),
    );
    cTrunk.position.set(courtCenter.x, spec.podiumH + 1.5, courtCenter.z);
    const cCrown = new THREE.Mesh(
      new THREE.DodecahedronGeometry(2.4, 1),
      new THREE.MeshStandardMaterial({ color: '#3f733b', roughness: 0.85 }),
    );
    cCrown.position.set(courtCenter.x, spec.podiumH + 3.8, courtCenter.z);
    cCrown.castShadow = true;
    group.add(cTrunk, cCrown);

    // 3. Four 3F-10F residential towers (101동, 102동, 103동, 104동) framing the circular courtyard
    const towerH = spec.wallH - spec.podiumH;
    const towerY = spec.podiumH + towerH * 0.5;
    const frontMat = new THREE.MeshStandardMaterial({
      map: createWorldMeridianTowerFrontTexture(),
      roughness: 0.65,
    });
    const roofMat = new THREE.MeshStandardMaterial({ color: spec.roofHex, roughness: 0.86 });

    const wings = [
      // { dong, lx, lz, w, d, solar }
      { dong: '101', lx: 43.0, lz: -530.2, w: 22.0, d: 44.0, solar: false },
      { dong: '102', lx: 75.5, lz: -548.2, w: 50.0, d: 15.8, solar: true },
      { dong: '103', lx: 103.5, lz: -528.0, w: 21.5, d: 43.0, solar: true },
      { dong: '104', lx: 73.5, lz: -511.2, w: 48.0, d: 15.5, solar: true },
    ];

    for (const wing of wings) {
      const sideMat = new THREE.MeshStandardMaterial({
        map: createWorldMeridianSideTexture(wing.dong),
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
      addLocalBox(wing.lx, wing.lz - wing.d * 0.48, wing.w, 0.7, 1.1, spec.wallH + 0.55, parapetMat);
      addLocalBox(wing.lx, wing.lz + wing.d * 0.48, wing.w, 0.7, 1.1, spec.wallH + 0.55, parapetMat);
      addLocalBox(wing.lx - wing.w * 0.48, wing.lz, 0.7, wing.d, 1.1, spec.wallH + 0.55, parapetMat);
      addLocalBox(wing.lx + wing.w * 0.48, wing.lz, 0.7, wing.d, 1.1, spec.wallH + 0.55, parapetMat);
      addLocalBox(wing.lx, wing.lz, Math.min(7.5, wing.w * 0.35), Math.min(6.0, wing.d * 0.35), 2.6, spec.wallH + 1.3, phMat);

      // Skyview-verified dark blue solar PV arrays on 102, 103, 104 roofs
      if (wing.solar) {
        const sOffX = wing.dong === '102' ? 12 : wing.dong === '104' ? -12 : 0;
        const sOffZ = wing.dong === '103' ? -10 : 0;
        addLocalBox(
          wing.lx + sOffX,
          wing.lz + sOffZ,
          wing.dong === '103' ? 12.0 : 14.5,
          wing.dong === '103' ? 13.5 : 9.5,
          0.35,
          spec.wallH + 0.25,
          solarMat,
        );
      }
    }
  } else {
    // 송도 더하이츠 (9F, 신송로 161)
    const podiumMat = new THREE.MeshStandardMaterial({
      map: createHeightsPodiumTexture(),
      roughness: 0.48,
      metalness: 0.16,
      side: THREE.DoubleSide,
    });
    const towerMat = new THREE.MeshStandardMaterial({
      map: createHeightsTowerTexture(),
      roughness: 0.26,
      metalness: 0.36,
      side: THREE.DoubleSide,
    });

    group.add(
      buildExtrudedVolume(pts, 0, spec.podiumH, podiumMat, '#c4cbd2', `${spec.name}-Podium`, 30),
    );
    const towerPts = insetPolygonXZ(pts, 0.7);
    group.add(
      buildExtrudedVolume(towerPts, spec.podiumH, spec.wallH, towerMat, spec.roofHex, `${spec.name}-Tower`, 28),
    );

    // Skyview-verified lush green rooftop garden on SE roof terrace + NW mechanical penthouse & parapet
    addLocalBox(169.0, -521.5, 19.0, 18.0, 0.38, spec.wallH + 0.2, roofGardenMat);
    addLocalBox(169.0, -546.5, 11.5, 9.5, 3.0, spec.wallH + 1.5, phMat);
    addLocalBox(169.0, -509.2, 28.0, 1.1, 1.15, spec.wallH + 0.58, parapetMat);
    addLocalBox(169.0, -558.2, 28.0, 1.1, 1.15, spec.wallH + 0.58, parapetMat);
  }

  return { group, heightM: spec.wallH, floors: spec.floors, name: spec.name };
}

/**
 * Builds Skyview & Map verified AAA027 landscaping & streetscape:
 * - Stone-paved block deck clipped inside AAA027 road-enclosed polygon
 * - Curved ribbed translucent underground parking ramp canopy NE of 월드메르디앙 102동
 * - Central pedestrian plaza & outdoor seating between 월드메르디앙 103동 and 송도 더하이츠 (파란만잔 앞)
 * - Surface parking bays with crisp stalls & EV/visitor signage
 * - Main complex stone entrance pylon (월드메르디앙 송도) + perimeter granite promenades + trees & bollards
 */
export function buildAAA027Landscaping({
  blockPolygon,
  parcelLocalToWorld,
  buildingFootprints,
}) {
  const group = new THREE.Group();
  group.name = 'AAA027WorldMeridianHeightsLandscaping';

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

  // 1. Clipped AAA027 stone-gray block base inside road-enclosed polygon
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
        color: '#899098',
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
    map: getAAA027PromenadeTexture(),
    roughness: 0.88,
  });
  const plazaMat = new THREE.MeshStandardMaterial({
    map: getAAA027PlazaTexture(),
    roughness: 0.86,
  });
  const parkingMat = new THREE.MeshStandardMaterial({
    map: getAAA027ParkingTexture(),
    roughness: 0.9,
  });

  // 2. Perimeter granite promenades (NW, SE, SW, NE streets)
  placeBox(112.0, -500.8, 174.0, 6.2, 0.07, 0.052, promenadeMat, 0);
  placeBox(112.0, -565.5, 174.0, 6.0, 0.07, 0.052, promenadeMat, 0);
  placeBox(25.2, -533.0, 5.8, 66.0, 0.07, 0.05, promenadeMat, 0);
  placeBox(193.5, -533.0, 7.2, 66.0, 0.07, 0.052, promenadeMat, 0);

  // 3. Central pedestrian plaza & surface parking lot between 월드메르디앙 (x<=116) & 송도 더하이츠 (x>=153)
  placeBox(135.2, -522.0, 34.0, 36.0, 0.07, 0.055, plazaMat, 0);
  placeBox(138.0, -552.5, 28.0, 17.5, 0.07, 0.056, parkingMat, 0);

  // 4. Skyview-verified arched translucent underground parking ramp canopy (NE of 102동)
  const canopyCenter = toWorld(126.5, -547.0);
  const canopyGeo = new THREE.CylinderGeometry(4.2, 4.2, 18.5, 16, 1, true, 0, Math.PI);
  const canopyMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    roughness: 0.35,
    metalness: 0.25,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });
  const canopy = new THREE.Mesh(canopyGeo, canopyMat);
  canopy.position.set(canopyCenter.x, 1.8, canopyCenter.z);
  canopy.rotation.order = 'YXZ';
  canopy.rotation.y = parcelYaw;
  canopy.rotation.z = Math.PI / 2;
  canopy.castShadow = true;
  group.add(canopy);
  const rampWallMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.8 });
  placeBox(126.5, -542.8, 18.5, 0.35, 1.8, 0.9, rampWallMat, 0);
  placeBox(126.5, -551.2, 18.5, 0.35, 1.8, 0.9, rampWallMat, 0);

  // 5. Main complex entrance granite gate pylon (월드메르디앙 송도) + central plaza planters & benches
  const pylonMat = new THREE.MeshStandardMaterial({ color: '#2b313a', roughness: 0.62 });
  const accentMat = new THREE.MeshStandardMaterial({ color: '#d4b483', roughness: 0.45, metalness: 0.35 });
  placeBox(118.5, -504.2, 4.4, 0.7, 2.8, 1.4, pylonMat, 0);
  placeBox(118.5, -504.2, 4.5, 0.74, 0.32, 2.45, accentMat, 0);

  const planterMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.84 });
  const shrubMat = new THREE.MeshStandardMaterial({ color: '#46763f', roughness: 0.9 });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#8a6240', roughness: 0.85 });
  const bollardMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.5, roughness: 0.4 });

  // Central plaza shrub planters & café benches (파란만잔 앞 광장)
  for (const pz of [-512.0, -522.0, -532.0]) {
    placeBox(134.5, pz, 7.5, 2.4, 0.38, 0.2, planterMat, 0);
    placeBox(134.5, pz, 6.6, 1.7, 0.65, 0.52, shrubMat, 0);
    placeBox(141.5, pz, 1.8, 1.1, 0.62, 0.34, woodMat, 0);
  }
  for (let x = 34; x <= 186; x += 14) {
    placeBox(x, -499.6, 0.15, 0.15, 0.85, 0.45, bollardMat, 0);
    placeBox(x, -566.5, 0.15, 0.15, 0.85, 0.45, bollardMat, 0);
  }

  // 6. Clipped street trees & central plaza trees
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5f4634', roughness: 0.92 });
  const pineMat = new THREE.MeshStandardMaterial({ color: '#2f5b34', roughness: 0.86 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#467841', roughness: 0.86 });

  const isInsideBuilding = (wx, wz) => {
    for (const poly of buildingFootprints || []) {
      if (pointInPolyXZ(wx, wz, poly)) return true;
    }
    return false;
  };

  const rand = seededRand(270901);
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

  // Perimeter tree avenues
  for (let x = 32; x <= 188; x += 15) {
    addTree(x, -564.8, rand() > 0.6, 0.88 + rand() * 0.16);
    addTree(x, -500.5, false, 0.9 + rand() * 0.15);
  }
  for (let z = -560; z <= -506; z += 14) {
    addTree(25.8, z, false, 0.86 + rand() * 0.16);
    addTree(192.5, z, rand() > 0.55, 0.9 + rand() * 0.16);
  }
  // Central plaza tree rows (Skyview verified diagonal/linear row between 103동 and 더하이츠)
  for (let z = -536; z <= -508; z += 9) {
    addTree(124.5, z, rand() > 0.7, 0.82 + rand() * 0.16);
    addTree(146.5, z, rand() > 0.65, 0.84 + rand() * 0.16);
  }

  return group;
}
