import * as THREE from 'three';

const aaa032TexCache = new Map();
let aaa032PromenadeTexCache = null;
let aaa032ParkingTexCache = null;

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
 * 2026-08 Kakao Skyview & Roadview verified specs for AAA032:
 * - hyein: 혜인프라자 (해돋이로 168, 송도동 21-13, 7F, way/313773973)
 * - songjeong: 송정프라자 (해돋이로 168-5, 송도동 21-12, 7F, way/313773974)
 * - argon: 더 아르곤 · 노브랜드 상가군 (신송로 165-10·14, 송도동 21-2~4, 7F, way/700635105)
 * - redone: 레드원프라자 · ST수학 빌딩 (해돋이로 168-7, 송도동 21-10·11, 7F, infill)
 * - mirae: 송도미래내과 · 송도만두 빌딩 (송도동 21-1, 7F, infill)
 */
const AAA032_SPECS = {
  hyein: {
    name: '혜인프라자',
    floors: 7,
    wallH: 28.5,
    roofHex: '#d1d5db',
  },
  songjeong: {
    name: '송정프라자',
    floors: 7,
    wallH: 28.5,
    roofHex: '#d5d2cb',
  },
  argon: {
    name: '더 아르곤 · 노브랜드 상가',
    floors: 7,
    wallH: 29.5,
    roofHex: '#cfd4da',
  },
  redone: {
    name: '레드원프라자 · 진로식자재마트',
    floors: 7,
    wallH: 28.5,
    roofHex: '#d4d0c8',
  },
  mirae: {
    name: '송도미래내과 · 송도만두 빌딩',
    floors: 7,
    wallH: 28.8,
    roofHex: '#d8d4cc',
  },
};

function createHyeinFacadeTexture() {
  const key = 'hyein-facade';
  if (aaa032TexCache.has(key)) return aaa032TexCache.get(key);

  const wPx = 1024;
  const hPx = 896;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Light beige stone + warm terracotta vertical louver accents (verified on 2026-08 Roadview)
  ctx.fillStyle = '#e2dcd3';
  ctx.fillRect(0, 0, wPx, hPx);

  const floors = 7;
  const floorH = hPx / floors;
  const bays = 8;
  const bayW = wPx / bays;

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    const is1F = f === floors - 1;
    if (is1F) {
      // Signature warm peach-beige 1F fascia (배스킨라빈스 / 더벤티 / 메가MGC커피)
      ctx.fillStyle = '#e9b88e';
      ctx.fillRect(0, y, wPx, floorH);
    } else {
      ctx.fillStyle = '#d8d1c7';
      ctx.fillRect(0, y, wPx, floorH * 0.24);
    }

    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      ctx.fillStyle = is1F ? '#27313b' : (f + b) % 3 === 0 ? '#5587a3' : '#40708a';
      ctx.fillRect(bx + 10, y + floorH * 0.26, bayW - 20, floorH * 0.68);
      if (!is1F && b % 2 === 1) {
        // Terracotta vertical accent fin
        ctx.fillStyle = '#c2794c';
        ctx.fillRect(bx + 2, y, 8, floorH);
      }
    }
  }

  drawSign(ctx, 20, 4, 340, 26, '#0369a1', '#ffffff', '송도센트럴이비인후과의원 4F', 15);
  drawSign(ctx, 390, 4, 300, 26, '#1e3a8a', '#ffffff', '혜인프라자  HYEIN PLAZA', 15);
  drawSign(ctx, 720, 4, 280, 26, '#1e293b', '#fde047', '수학 · 요가 · 필라테스', 15);

  const y1 = floorH * 6;
  drawSign(ctx, 14, y1 + 4, 240, 28, '#ec4899', '#ffffff', '배스킨라빈스 BR', 15);
  drawSign(ctx, 270, y1 + 4, 240, 28, '#facc15', '#18181b', '메가 MGC 커피', 15);
  drawSign(ctx, 526, y1 + 4, 230, 28, '#ea580c', '#ffffff', '더벤티 THE VENTI', 15);
  drawSign(ctx, 772, y1 + 4, 238, 28, '#78350f', '#fef3c7', '붕어빵생각 · 카페', 15);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa032TexCache.set(key, tex);
  return tex;
}

function createSongjeongFacadeTexture() {
  const key = 'songjeong-facade';
  if (aaa032TexCache.has(key)) return aaa032TexCache.get(key);

  const wPx = 1024;
  const hPx = 896;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Cream-gray limestone panels with crisp vertical seams (2026-08 Roadview)
  ctx.fillStyle = '#ddd9d0';
  ctx.fillRect(0, 0, wPx, hPx);

  const floors = 7;
  const floorH = hPx / floors;
  const bays = 8;
  const bayW = wPx / bays;

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    ctx.fillStyle = '#cfcac0';
    ctx.fillRect(0, y, wPx, floorH * 0.24);
    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      ctx.fillStyle = '#365063';
      ctx.fillRect(bx + 10, y + floorH * 0.26, bayW - 20, floorH * 0.68);
      ctx.fillStyle = 'rgba(186, 228, 248, 0.22)';
      ctx.fillRect(bx + 14, y + floorH * 0.3, (bayW - 28) * 0.45, floorH * 0.56);
    }
  }

  drawSign(ctx, 20, 4, 320, 26, '#1e3a8a', '#ffffff', '한스랭어학원 · 게이트수학', 15);
  drawSign(ctx, 370, 4, 300, 26, '#334155', '#f8fafc', '송정프라자  168-5', 15);
  drawSign(ctx, 700, 4, 300, 26, '#0f766e', '#ffffff', '세움필라테스 · 클리닉', 15);

  const y1 = floorH * 6;
  drawSign(ctx, 18, y1 + 4, 290, 28, '#be185d', '#ffffff', 'LG U+  송도점', 15);
  drawSign(ctx, 336, y1 + 4, 320, 28, '#15803d', '#ffffff', '신우네과일 · 프레시마켓', 15);
  drawSign(ctx, 684, y1 + 4, 320, 28, '#1e293b', '#f8fafc', '송정프라자 로비 · 학원', 15);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa032TexCache.set(key, tex);
  return tex;
}

function createRedoneFacadeTexture() {
  const key = 'redone-facade';
  if (aaa032TexCache.has(key)) return aaa032TexCache.get(key);

  const wPx = 1024;
  const hPx = 896;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Warm beige stone panels + recessed center blue-glass bay (2026-08 Roadview)
  ctx.fillStyle = '#d8d2c6';
  ctx.fillRect(0, 0, wPx, hPx);

  const floors = 7;
  const floorH = hPx / floors;
  const bays = 8;
  const bayW = wPx / bays;

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    ctx.fillStyle = '#cbc5b8';
    ctx.fillRect(0, y, wPx, floorH * 0.22);
    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      ctx.fillStyle = b >= 2 && b <= 5 ? '#3d6982' : '#354958';
      ctx.fillRect(bx + 8, y + floorH * 0.24, bayW - 16, floorH * 0.7);
      ctx.fillStyle = 'rgba(205, 232, 248, 0.2)';
      ctx.fillRect(bx + 12, y + floorH * 0.28, (bayW - 24) * 0.45, floorH * 0.56);
    }
  }

  drawSign(ctx, 20, 4, 340, 26, '#1e3a8a', '#ffffff', 'ST수학영어학원 · 리엠PT', 15);
  drawSign(ctx, 390, 4, 280, 26, '#7c2d12', '#fef3c7', '레드원프라자  168-7', 15);
  drawSign(ctx, 700, 4, 300, 26, '#334155', '#f8fafc', '송도안경아울렛 · 클리닉', 15);

  const y1 = floorH * 6;
  drawSign(ctx, 16, y1 + 4, 340, 28, '#dc2626', '#fef08a', '진로식자재마트 송도점', 16);
  drawSign(ctx, 380, y1 + 4, 290, 28, '#78350f', '#fef3c7', '숙성한우 · 콩밭', 15);
  drawSign(ctx, 694, y1 + 4, 310, 28, '#0f172a', '#e2e8f0', '레드원 로비 · 주차입구', 15);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa032TexCache.set(key, tex);
  return tex;
}

function createArgonFacadeTexture() {
  const key = 'argon-facade';
  if (aaa032TexCache.has(key)) return aaa032TexCache.get(key);

  const wPx = 1024;
  const hPx = 896;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Light cool-gray architectural stone + dark granite 1F + signature yellow-ochre 1F accent (2026-08 Roadview)
  ctx.fillStyle = '#d4d9df';
  ctx.fillRect(0, 0, wPx, hPx);

  const floors = 7;
  const floorH = hPx / floors;
  const bays = 10;
  const bayW = wPx / bays;

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    const is1F = f === floors - 1;
    ctx.fillStyle = is1F ? '#6b727a' : '#c4cbd2';
    ctx.fillRect(0, y, wPx, is1F ? floorH : floorH * 0.24);
    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      ctx.fillStyle = is1F ? '#1f2933' : (f + b) % 3 === 0 ? '#4e758d' : '#3a5c72';
      ctx.fillRect(bx + 6, y + floorH * 0.26, bayW - 12, floorH * 0.68);
      ctx.fillStyle = 'rgba(205, 234, 250, 0.22)';
      ctx.fillRect(bx + 10, y + floorH * 0.3, (bayW - 20) * 0.45, floorH * 0.56);
    }
  }

  // Upper floor academy signs (메인수학, 온율스피치, 이튼학원, 메리제이음악학원)
  drawSign(ctx, 20, 4, 300, 26, '#1e293b', '#f8fafc', 'THE ARGON  더 아르곤', 15);
  drawSign(ctx, 350, 4, 330, 26, '#1e3a8a', '#ffffff', '메인수학 · 온율스피치 · 이튼', 15);
  drawSign(ctx, 710, 4, 290, 26, '#0f766e', '#ffffff', '메리제이음악학원 · 클리닉', 15);

  // 1F street storefronts (노브랜드, CU, 한살림 green+yellow fascia, 와프레쉬)
  const y1 = floorH * 6;
  drawSign(ctx, 12, y1 + 4, 260, 28, '#facc15', '#18181b', 'No Brand  노브랜드 송도점', 15);
  drawSign(ctx, 286, y1 + 4, 175, 28, '#6d28d9', '#bef264', 'CU 송도아르곤점', 14);
  drawSign(ctx, 475, y1 + 4, 260, 28, '#eab308', '#15803d', '한살림  송도매장', 15);
  drawSign(ctx, 750, y1 + 4, 260, 28, '#1e293b', '#fde047', '와프레쉬 · 아르곤 P', 14);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa032TexCache.set(key, tex);
  return tex;
}

function createMiraeFacadeTexture() {
  const key = 'mirae-facade';
  if (aaa032TexCache.has(key)) return aaa032TexCache.get(key);

  const wPx = 1024;
  const hPx = 896;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Warm light-beige stone (2026-08 Roadview far right / east corner)
  ctx.fillStyle = '#e0dbd1';
  ctx.fillRect(0, 0, wPx, hPx);

  const floors = 7;
  const floorH = hPx / floors;
  const bays = 8;
  const bayW = wPx / bays;

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    ctx.fillStyle = '#d2ccc2';
    ctx.fillRect(0, y, wPx, floorH * 0.24);
    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      ctx.fillStyle = '#385263';
      ctx.fillRect(bx + 10, y + floorH * 0.26, bayW - 20, floorH * 0.68);
    }
  }

  drawSign(ctx, 24, 4, 460, 26, '#0369a1', '#ffffff', '송도미래내과의원 · 검진센터', 15);
  drawSign(ctx, 514, 4, 480, 26, '#1e3a8a', '#ffffff', '메이커스 · 영어·수학학원', 15);

  const y1 = floorH * 6;
  drawSign(ctx, 20, y1 + 4, 320, 28, '#b45309', '#fef3c7', '송도만두 · 분식', 15);
  drawSign(ctx, 366, y1 + 4, 300, 28, '#15803d', '#ffffff', '미래약국 · 편의점', 15);
  drawSign(ctx, 692, y1 + 4, 310, 28, '#334155', '#f8fafc', '근린생활상가', 15);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa032TexCache.set(key, tex);
  return tex;
}

function getAAA032PromenadeTexture() {
  if (aaa032PromenadeTexCache) return aaa032PromenadeTexCache;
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
  tex.repeat.set(24, 2);
  aaa032PromenadeTexCache = tex;
  return tex;
}

function getAAA032ParkingTexture() {
  if (aaa032ParkingTexCache) return aaa032ParkingTexCache;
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
  ctx.fillText('P  공영주차장', 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  aaa032ParkingTexCache = tex;
  return tex;
}

function buildExtrudedVolume(pts, yMin, yMax, wallMat, roofHex, name, tileSpanM = 30) {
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

function resolveAAA032Kind(wayId, pLocal) {
  if (wayId === 313773973) return 'hyein';
  if (wayId === 313773974) return 'songjeong';
  if (wayId === 700635105) return 'argon';
  if (pLocal.x < -190) return 'hyein';
  if (pLocal.x < -155) return 'songjeong';
  return 'argon';
}

/**
 * Builds custom AAA032 buildings from OSM footprints & 2026-08 Kakao Skyview/Roadview details:
 * - 혜인프라자 (way/313773973, 7F)
 * - 송정프라자 (way/313773974, 7F)
 * - 더 아르곤 · 노브랜드 상가군 (way/700635105, 7F)
 */
export function buildAAA032BuildingFromFootprint(pts, cx, cz, wayId, pLocal, parcelLocalToWorld) {
  const kind = resolveAAA032Kind(wayId, pLocal);
  const spec = AAA032_SPECS[kind];
  const group = new THREE.Group();
  group.name = `OsmAAA032-${spec.name}`;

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

  if (kind === 'hyein') {
    const mat = new THREE.MeshStandardMaterial({
      map: createHyeinFacadeTexture(),
      roughness: 0.45,
      metalness: 0.18,
      side: THREE.DoubleSide,
    });
    group.add(buildExtrudedVolume(pts, 0, spec.wallH, mat, spec.roofHex, `${spec.name}-Main`, 28));
    addLocalBox(-206.0, -598.0, 7.5, 6.0, 2.5, spec.wallH + 1.25, phMat);
  } else if (kind === 'songjeong') {
    const mat = new THREE.MeshStandardMaterial({
      map: createSongjeongFacadeTexture(),
      roughness: 0.5,
      metalness: 0.14,
      side: THREE.DoubleSide,
    });
    group.add(buildExtrudedVolume(pts, 0, spec.wallH, mat, spec.roofHex, `${spec.name}-Main`, 28));
    addLocalBox(-174.0, -598.0, 7.5, 6.0, 2.5, spec.wallH + 1.25, phMat);
  } else {
    // 더 아르곤 · 노브랜드 상가군 (91m × 31m)
    const mat = new THREE.MeshStandardMaterial({
      map: createArgonFacadeTexture(),
      roughness: 0.42,
      metalness: 0.22,
      side: THREE.DoubleSide,
    });
    group.add(buildExtrudedVolume(pts, 0, spec.wallH, mat, spec.roofHex, `${spec.name}-Main`, 32));
    // Two rooftop penthouses & subtle parapet dividers representing the contiguous buildings
    addLocalBox(90.0, -591.0, 9.0, 7.5, 2.7, spec.wallH + 1.35, phMat);
    addLocalBox(136.0, -591.0, 9.5, 7.5, 2.7, spec.wallH + 1.35, phMat);
  }

  return { group, heightM: spec.wallH, floors: spec.floors, name: spec.name };
}

/**
 * Builds the infill commercial buildings missing from OSM in AAA032:
 * 1) 레드원프라자 · ST수학 빌딩 (해돋이로 168-7, 송도동 21-10·11, 7F, 진로식자재마트·리엠PT)
 * 2) 송도미래내과 · 송도만두 빌딩 (송도동 21-1, 7F, east end)
 */
export function buildAAA032InfillBuildings(parcelLocalToWorld) {
  const group = new THREE.Group();
  group.name = 'OsmAAA032-InfillPlazas';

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

  // 1. 레드원프라자 & ST수학 빌딩 (two 7F buildings: x in [-153, -126] & [-122, -96])
  const redH = AAA032_SPECS.redone.wallH;
  const redFaceMat = new THREE.MeshStandardMaterial({
    map: createRedoneFacadeTexture(),
    roughness: 0.48,
    metalness: 0.16,
  });
  const redRoofMat = new THREE.MeshStandardMaterial({ color: AAA032_SPECS.redone.roofHex, roughness: 0.86 });
  const redMats = [redFaceMat, redFaceMat, redRoofMat, redRoofMat, redFaceMat, redFaceMat];

  addLocalBox(-139.5, -597.5, 27.0, 22.0, redH, redH * 0.5, redMats);
  addLocalBox(-139.5, -597.5, 7.0, 6.0, 2.5, redH + 1.25, phMat);

  addLocalBox(-109.0, -597.0, 26.0, 23.0, redH, redH * 0.5, redMats);
  addLocalBox(-109.0, -597.0, 14.0, 12.0, 0.35, redH + 0.2, roofGardenMat);
  addLocalBox(-102.0, -597.0, 6.5, 5.8, 2.5, redH + 1.25, phMat);

  // 2. 송도미래내과 · 송도만두 빌딩 (east end: x in [163, 192], z in [-606, -578])
  const miraeH = AAA032_SPECS.mirae.wallH;
  const miraeFaceMat = new THREE.MeshStandardMaterial({
    map: createMiraeFacadeTexture(),
    roughness: 0.5,
    metalness: 0.14,
  });
  const miraeRoofMat = new THREE.MeshStandardMaterial({ color: AAA032_SPECS.mirae.roofHex, roughness: 0.86 });
  const miraeMats = [miraeFaceMat, miraeFaceMat, miraeRoofMat, miraeRoofMat, miraeFaceMat, miraeFaceMat];

  addLocalBox(177.5, -592.0, 28.5, 27.0, miraeH, miraeH * 0.5, miraeMats);
  addLocalBox(177.5, -592.0, 7.8, 6.5, 2.6, miraeH + 1.3, phMat);

  const mkFp = (x0, x1, z0, z1) => [
    parcelLocalToWorld(x0, z0),
    parcelLocalToWorld(x1, z0),
    parcelLocalToWorld(x1, z1),
    parcelLocalToWorld(x0, z1),
    parcelLocalToWorld(x0, z0),
  ];

  return {
    group,
    name: '레드원프라자 · 송도미래내과 상가',
    pLocalX: -124.0,
    pLocalZ: -597.0,
    heightM: redH,
    floors: 7,
    footprints: [
      mkFp(-153.0, -126.0, -608.5, -586.5),
      mkFp(-122.0, -96.0, -608.5, -585.5),
      mkFp(163.2, 191.8, -605.5, -578.5),
    ],
  };
}

/**
 * Builds 2026-08 Kakao Skyview & Roadview verified AAA032 landscaping & streetscape:
 * - Clipped stone-gray block deck inside AAA032 road-enclosed polygon
 * - Central public surface parking lot (P 공영주차장, x in [-88, -38]) & east overflow parking + green meadow lot
 * - Perimeter granite promenades, yellow parking signage, bollards & street trees
 */
export function buildAAA032Landscaping({
  blockPolygon,
  parcelLocalToWorld,
  buildingFootprints,
}) {
  const group = new THREE.Group();
  group.name = 'AAA032HyeinArgonPlazaLandscaping';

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

  // 1. Clipped AAA032 stone-gray ground base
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

  const promenadeMat = new THREE.MeshStandardMaterial({ map: getAAA032PromenadeTexture(), roughness: 0.88 });
  const parkingMat = new THREE.MeshStandardMaterial({ map: getAAA032ParkingTexture(), roughness: 0.9 });
  const lawnMat = new THREE.MeshStandardMaterial({ color: '#4d7743', roughness: 0.94 });

  // 2. Perimeter granite promenades along north & south corridors
  placeBox(-18.0, -613.5, 424.0, 5.8, 0.07, 0.052, promenadeMat);
  placeBox(-18.0, -574.8, 424.0, 5.6, 0.07, 0.052, promenadeMat);

  // 3. Central public surface parking lot (P 공영주차장, x in [-88, -38]) & east parking/green lot
  placeBox(-63.0, -595.0, 48.0, 29.0, 0.07, 0.056, parkingMat);
  placeBox(-12.0, -594.0, 40.0, 28.0, 0.07, 0.054, parkingMat);
  placeBox(36.0, -594.0, 52.0, 30.0, 0.08, 0.054, lawnMat);

  const fenceMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.4, roughness: 0.55 });
  const boothMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.55 });
  const boothRoofMat = new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.5 });
  placeBox(-63.0, -609.5, 48.0, 0.14, 1.15, 0.6, fenceMat);
  placeBox(-87.0, -595.0, 0.14, 29.0, 1.15, 0.6, fenceMat);
  placeBox(-42.0, -581.5, 2.2, 2.2, 2.3, 1.15, boothMat);
  placeBox(-42.0, -581.5, 2.6, 2.6, 0.25, 2.4, boothRoofMat);

  // 4. Clipped perimeter street trees along north/south promenades & around green meadow
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5f4634', roughness: 0.92 });
  const pineMat = new THREE.MeshStandardMaterial({ color: '#2f5b34', roughness: 0.86 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#457640', roughness: 0.86 });

  const isInsideBuilding = (wx, wz) => {
    for (const poly of buildingFootprints || []) {
      if (pointInPolyXZ(wx, wz, poly)) return true;
    }
    return false;
  };

  const rand = seededRand(320901);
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

  for (let x = -226; x <= 194; x += 18) {
    addTree(x, -613.5, rand() > 0.6, 0.88 + rand() * 0.16);
    addTree(x, -574.8, false, 0.86 + rand() * 0.14);
  }
  for (let x = 16; x <= 56; x += 12) {
    addTree(x, -596.0 + (rand() - 0.5) * 10, rand() > 0.5, 0.92 + rand() * 0.18);
  }

  return group;
}
