import * as THREE from 'three';

const aaa037TexCache = new Map();
let aaa037PromenadeTexCache = null;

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

function drawSign(ctx, x, y, w, h, bg, fg, text, fontSize = 15) {
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fg;
  ctx.font = `bold ${fontSize}px "Malgun Gothic", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w * 0.5, y + h * 0.5, w - 10);
}

/**
 * 2026-08 Kakao Skyview & Roadview verified specs for AAA037:
 * - 이든프라자 · 에스엠프라자 (신송로 168, 송도동 20-13 등, 7F, way/318811174 + west infill)
 *   West: 라이트베이지 석재(클린연세치주과, 양민호수학학원, 유맥나무, hair, 수제 1000빵)
 *   East: 다크블루 커튼월 + 테라코타 레드 옥상 코니스(수능멘토, 수독×JT수학, 송도음악당, ESC국어학원, CU)
 */
const AAA037_WALL_H = 29.5;

function createEdenEastTexture() {
  const key = 'eden-east';
  if (aaa037TexCache.has(key)) return aaa037TexCache.get(key);

  const wPx = 1024;
  const hPx = 896;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Dark blue-slate curtain wall + signature terracotta-red rooftop cornice (2026-08 Roadview)
  ctx.fillStyle = '#33546b';
  ctx.fillRect(0, 0, wPx, hPx);

  ctx.fillStyle = '#b4483a';
  ctx.fillRect(0, 0, wPx, 24);

  const floors = 7;
  const floorH = (hPx - 24) / floors;
  const bays = 8;
  const bayW = wPx / bays;

  for (let f = 0; f < floors; f += 1) {
    const y = 24 + f * floorH;
    const is1F = f === floors - 1;
    ctx.fillStyle = is1F ? '#4b5563' : '#263847';
    ctx.fillRect(0, y, wPx, floorH * 0.24);
    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      ctx.fillStyle = is1F ? '#1f2933' : (f + b) % 3 === 0 ? '#507a94' : '#3a627b';
      ctx.fillRect(bx + 5, y + floorH * 0.26, bayW - 10, floorH * 0.68);
      ctx.fillStyle = '#1e2b36';
      ctx.fillRect(bx, y, 4, floorH);
    }
  }

  drawSign(ctx, 20, 28, 320, 26, '#1e3a8a', '#ffffff', '수능멘토 · 수독×JT수학 6F', 15);
  drawSign(ctx, 365, 28, 300, 26, '#0369a1', '#ffffff', '송도음악당 · MOVE태권도', 15);
  drawSign(ctx, 690, 28, 310, 26, '#1e293b', '#f8fafc', 'ESC국어학원 · 오르만국어 4F', 15);

  const y1 = 24 + floorH * 6;
  drawSign(ctx, 16, y1 + 4, 210, 28, '#6d28d9', '#bef264', 'CU 송도그린애비뉴점', 14);
  drawSign(ctx, 242, y1 + 4, 260, 28, '#dc2626', '#ffffff', '수제 1000빵 · 클린베이커리', 14);
  drawSign(ctx, 518, y1 + 4, 230, 28, '#18181b', '#f8fafc', 'hair · 카페 · 약국', 14);
  drawSign(ctx, 764, y1 + 4, 244, 28, '#0f766e', '#ffffff', '이든프라자 로비', 14);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa037TexCache.set(key, tex);
  return tex;
}

function createEdenWestTexture() {
  const key = 'eden-west';
  if (aaa037TexCache.has(key)) return aaa037TexCache.get(key);

  const wPx = 1024;
  const hPx = 896;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Light beige-gray limestone panels (2026-08 Roadview right side of 신송로 168)
  ctx.fillStyle = '#dcd9d2';
  ctx.fillRect(0, 0, wPx, hPx);

  const floors = 7;
  const floorH = hPx / floors;
  const bays = 8;
  const bayW = wPx / bays;

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    ctx.fillStyle = '#ccc8bf';
    ctx.fillRect(0, y, wPx, floorH * 0.24);
    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      ctx.fillStyle = '#38576b';
      ctx.fillRect(bx + 10, y + floorH * 0.26, bayW - 20, floorH * 0.68);
      ctx.fillStyle = 'rgba(186, 230, 253, 0.22)';
      ctx.fillRect(bx + 14, y + floorH * 0.3, (bayW - 28) * 0.45, floorH * 0.56);
    }
  }

  drawSign(ctx, 20, 4, 340, 26, '#0284c7', '#ffffff', '클린연세치주과치과의원 4F', 15);
  drawSign(ctx, 385, 4, 310, 26, '#1e3a8a', '#ffffff', '양민호 수학학원 · 유맥나무', 15);
  drawSign(ctx, 720, 4, 280, 26, '#334155', '#f8fafc', '이든프라자  신송로 168', 15);

  const y1 = floorH * 6;
  drawSign(ctx, 18, y1 + 4, 290, 28, '#18181b', '#f8fafc', '헤어살롱 · 에스테틱', 15);
  drawSign(ctx, 336, y1 + 4, 320, 28, '#dc2626', '#fef08a', '클린베이커리 · 디저트', 15);
  drawSign(ctx, 684, y1 + 4, 320, 28, '#0f766e', '#ffffff', '신송로 168 근린상가', 15);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa037TexCache.set(key, tex);
  return tex;
}

function getAAA037PromenadeTexture() {
  if (aaa037PromenadeTexCache) return aaa037PromenadeTexCache;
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
  tex.repeat.set(12, 2);
  aaa037PromenadeTexCache = tex;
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

  return g;
}

/**
 * Builds AAA037 이든프라자 · 에스엠프라자 (way/318811174, 7F, 신송로 168).
 */
export function buildAAA037BuildingFromFootprint(pts, cx, cz, wayId, pLocal, parcelLocalToWorld) {
  const name = '이든프라자 · 에스엠프라자 (신송로 168)';
  const group = new THREE.Group();
  group.name = 'OsmAAA037-이든프라자';

  const wOrigin = parcelLocalToWorld(0, 0);
  const wPlusX = parcelLocalToWorld(10, 0);
  const parcelYaw = Math.atan2(-(wPlusX.z - wOrigin.z), wPlusX.x - wOrigin.x);

  const mat = new THREE.MeshStandardMaterial({
    map: createEdenEastTexture(),
    roughness: 0.34,
    metalness: 0.28,
    side: THREE.DoubleSide,
  });
  group.add(buildExtrudedVolume(pts, 0, AAA037_WALL_H, mat, '#cfd4da', `${name}-Main`, 30));

  const ph = new THREE.Mesh(
    new THREE.BoxGeometry(9.0, 2.7, 6.8),
    new THREE.MeshStandardMaterial({ color: '#c8cfd6', roughness: 0.76 }),
  );
  ph.position.set(cx, AAA037_WALL_H + 1.35, cz);
  ph.rotation.y = parcelYaw;
  ph.castShadow = true;
  group.add(ph);

  return { group, heightM: AAA037_WALL_H, floors: 7, name };
}

/**
 * Builds the infill west commercial building (신송로 168 서측 인접동, 7F) missing from OSM in AAA037.
 */
export function buildAAA037InfillBuildings(parcelLocalToWorld) {
  const group = new THREE.Group();
  group.name = 'OsmAAA037-이든프라자서측동';

  const wOrigin = parcelLocalToWorld(0, 0);
  const wPlusX = parcelLocalToWorld(10, 0);
  const parcelYaw = Math.atan2(-(wPlusX.z - wOrigin.z), wPlusX.x - wOrigin.x);

  const wallH = 29.0;
  const faceMat = new THREE.MeshStandardMaterial({
    map: createEdenWestTexture(),
    roughness: 0.5,
    metalness: 0.14,
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#d5d2cb', roughness: 0.86 });
  const mats = [faceMat, faceMat, roofMat, roofMat, faceMat, faceMat];

  const wp = parcelLocalToWorld(228.5, -587.5);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(33.0, wallH, 24.5), mats);
  mesh.position.set(wp.x, wallH * 0.5, wp.z);
  mesh.rotation.y = parcelYaw;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  const ph = new THREE.Mesh(
    new THREE.BoxGeometry(7.8, 2.5, 6.2),
    new THREE.MeshStandardMaterial({ color: '#c8cfd6', roughness: 0.76 }),
  );
  ph.position.set(wp.x, wallH + 1.25, wp.z);
  ph.rotation.y = parcelYaw;
  ph.castShadow = true;
  group.add(ph);

  const fp = [
    parcelLocalToWorld(212.0, -599.8),
    parcelLocalToWorld(245.0, -599.8),
    parcelLocalToWorld(245.0, -575.2),
    parcelLocalToWorld(212.0, -575.2),
    parcelLocalToWorld(212.0, -599.8),
  ];

  return {
    group,
    name: '이든프라자 서측동 (클린연세치주과)',
    pLocalX: 228.5,
    pLocalZ: -587.5,
    heightM: wallH,
    floors: 7,
    footprint: fp,
  };
}

/**
 * Builds AAA037 landscaping & streetscape:
 * - Clipped stone-gray block deck inside AAA037 polygon
 * - Perimeter granite promenades, bollards & street trees
 */
export function buildAAA037Landscaping({
  blockPolygon,
  parcelLocalToWorld,
  buildingFootprints,
}) {
  const group = new THREE.Group();
  group.name = 'AAA037EdenPlazaLandscaping';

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

  const promenadeMat = new THREE.MeshStandardMaterial({ map: getAAA037PromenadeTexture(), roughness: 0.88 });
  placeBox(260.0, -608.0, 108.0, 6.2, 0.07, 0.052, promenadeMat);
  placeBox(260.0, -571.5, 108.0, 5.4, 0.07, 0.052, promenadeMat);

  const bollardMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.5, roughness: 0.4 });
  for (let x = 212; x <= 308; x += 14) {
    placeBox(x, -609.0, 0.15, 0.15, 0.82, 0.44, bollardMat);
  }

  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5f4634', roughness: 0.92 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#457640', roughness: 0.86 });

  const isInsideBuilding = (wx, wz) => {
    for (const poly of buildingFootprints || []) {
      if (pointInPolyXZ(wx, wz, poly)) return true;
    }
    return false;
  };

  const rand = seededRand(370901);
  const hasPoly = Array.isArray(blockPolygon) && blockPolygon.length >= 3;
  const addTree = (px, pz, scale = 1) => {
    const wp = toWorld(px, pz);
    if (isInsideBuilding(wp.x, wp.z)) return;
    if (hasPoly && !pointInPolyXZ(wp.x, wp.z, blockPolygon)) return;
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16 * scale, 0.22 * scale, 2.2 * scale, 6),
      trunkMat,
    );
    trunk.position.set(wp.x, 1.1 * scale, wp.z);
    trunk.castShadow = true;
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.75 * scale, 1), leafMat);
    crown.position.set(wp.x, 3.1 * scale, wp.z);
    crown.castShadow = true;
    group.add(trunk, crown);
  };

  for (let x = 214; x <= 306; x += 16) {
    addTree(x, -608.5, 0.88 + rand() * 0.16);
    addTree(x, -571.5, 0.84 + rand() * 0.14);
  }

  return group;
}
