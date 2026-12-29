import * as THREE from 'three';

const aaa003TexCache = new Map();
let aaa003PlazaTexCache = null;
let aaa003AlleyTexCache = null;
let aaa003ParkingTexCache = null;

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

const AAA003_SPECS = {
  center: {
    name: '센타프라자',
    wallH: 25.2,
    floors: 7,
    roofHex: '#c8c3b8',
    roughness: 0.56,
    metalness: 0.18,
    baseColor: '#dce0e6',
    spandrelColor: '#eef1f5',
    podiumColor: '#383e46',
    glassColor: '#3f637a',
    mullionColor: '#2c3744',
    titleBg: '#1e3a8a',
    titleFg: '#ffffff',
    midSigns: [
      [1, 0, 'CMS 입시센터', '#1d4ed8', '#ffffff'],
      [2, 4, 'SK telecom T', '#dc2626', '#ffffff'],
      [3, 2, '내과 · 소아과', '#0f766e', '#ffffff'],
      [4, 5, '어학원 · 수학', '#334155', '#fde047'],
    ],
    groundSigns: [
      [40, '센타약국', '#15803d', '#ffffff'],
      [300, '별미순대', '#b91c1c', '#ffffff'],
      [560, 'SKT 대리점', '#ea580c', '#ffffff'],
      [810, '편의점 · 카페', '#0369a1', '#ffffff'],
    ],
    skylight: { x: 169.0, z: -141.5, w: 13, d: 22 },
    penthouses: [
      { x: 169.0, z: -163.0, w: 14, d: 8, h: 3.0 },
      { x: 169.0, z: -120.0, w: 10, d: 7, h: 2.4 },
    ],
  },
  iriom: {
    name: '이리옴프라자',
    wallH: 24.8,
    floors: 7,
    roofHex: '#3f7856',
    roughness: 0.32,
    metalness: 0.34,
    baseColor: '#cfd5dc',
    spandrelColor: '#bdc5cf',
    podiumColor: '#272c33',
    glassColor: '#2f495c',
    mullionColor: '#1f2937',
    titleBg: '#1e293b',
    titleFg: '#f8fafc',
    midSigns: [
      [2, 1, '보습 · 입시학원', '#1d4ed8', '#ffffff'],
      [3, 4, '소아과 · 한의원', '#0f766e', '#ffffff'],
      [5, 2, 'DDPC', '#b91c1c', '#ffffff'],
    ],
    groundSigns: [
      [40, '알파문구', '#2563eb', '#ffffff'],
      [300, 'CU 편의점', '#7c3aed', '#bef264'],
      [560, '카페 · 베이커리', '#92400e', '#fef3c7'],
      [810, '해돋이부동산', '#dc2626', '#ffffff'],
    ],
    skylight: { x: 109.6, z: -133.7, w: 16, d: 13 },
    penthouses: [
      { x: 109.6, z: -148.5, w: 14, d: 7, h: 2.9 },
      { x: 96.0, z: -148.5, w: 6, d: 5, h: 1.9 },
    ],
  },
  acria1: {
    name: '아크리아1',
    wallH: 24.5,
    floors: 7,
    roofHex: '#cfd4da',
    roughness: 0.48,
    metalness: 0.22,
    baseColor: '#d2d6dc',
    spandrelColor: '#697583',
    podiumColor: '#343a42',
    glassColor: '#395d72',
    mullionColor: '#242e38',
    titleBg: '#334155',
    titleFg: '#f8fafc',
    midSigns: [
      [1, 2, '수학 · 영어학원', '#1e40af', '#ffffff'],
      [3, 5, '이비인후과 · 피부과', '#047857', '#ffffff'],
      [4, 1, '스터디카페', '#4338ca', '#fef08a'],
    ],
    groundSigns: [
      [40, 'KT 대리점', '#dc2626', '#ffffff'],
      [300, 'CU 편의점', '#6d28d9', '#bef264'],
      [560, '메가커피', '#eab308', '#1e293b'],
      [810, '아크리아부동산', '#0284c7', '#ffffff'],
    ],
    skylight: { x: 56.2, z: -134.1, w: 17, d: 14 },
    penthouses: [
      { x: 56.2, z: -148.0, w: 15, d: 7, h: 2.8 },
      { x: 69.5, z: -148.0, w: 6, d: 5, h: 1.8 },
    ],
  },
  acria2: {
    name: '아크리아 2',
    wallH: 24.5,
    floors: 7,
    roofHex: '#c9cdd3',
    roughness: 0.52,
    metalness: 0.18,
    baseColor: '#d8d2c7',
    spandrelColor: '#c7c0b3',
    podiumColor: '#3c4148',
    glassColor: '#3e6173',
    mullionColor: '#29323d',
    titleBg: '#475569',
    titleFg: '#ffffff',
    midSigns: [
      [1, 3, '입시 · 보습학원', '#1d4ed8', '#ffffff'],
      [3, 1, '소아과 · 치과', '#0f766e', '#ffffff'],
      [4, 4, '음악 · 미술학원', '#9333ea', '#ffffff'],
    ],
    groundSigns: [
      [40, 'GS25 편의점', '#0284c7', '#ffffff'],
      [300, '아크리아약국', '#15803d', '#ffffff'],
      [560, '베이커리 · 카페', '#b45309', '#fef3c7'],
      [810, '공인중개사', '#b91c1c', '#ffffff'],
    ],
    skylight: { x: 7.5, z: -133.7, w: 14, d: 12 },
    penthouses: [
      { x: 7.5, z: -147.0, w: 13, d: 6.5, h: 2.8 },
    ],
  },
};

function createAAA003FacadeTexture(kind = 'iriom') {
  if (aaa003TexCache.has(kind)) return aaa003TexCache.get(kind);

  const spec = AAA003_SPECS[kind] || AAA003_SPECS.iriom;
  const wPx = 1024;
  const hPx = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = spec.baseColor;
  ctx.fillRect(0, 0, wPx, hPx);

  const floors = spec.floors;
  const floorH = hPx / floors;
  const podiumTop = hPx - floorH * 2;

  // 1-2F dark granite podium
  ctx.fillStyle = spec.podiumColor;
  ctx.fillRect(0, podiumTop, wPx, hPx - podiumTop);

  const bays = 8;
  const bayW = wPx / bays;

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    const isPodium = y >= podiumTop - 2;

    if (!isPodium) {
      ctx.fillStyle = spec.spandrelColor;
      ctx.fillRect(0, y, wPx, floorH * 0.24);
    } else {
      ctx.fillStyle = '#1b2026';
      ctx.fillRect(0, y, wPx, 8);
    }

    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      const winY = isPodium ? y + floorH * 0.16 : y + floorH * 0.24;
      const winH = isPodium ? floorH * 0.78 : floorH * 0.7;

      if (kind === 'center' && !isPodium && (b === 0 || b === 4)) {
        // Vertical light-stone structural piers on 센타프라자
        ctx.fillStyle = '#e7eaef';
        ctx.fillRect(bx, y, 22, floorH);
      }

      ctx.fillStyle = isPodium ? '#263544' : spec.glassColor;
      ctx.fillRect(bx + 6, winY, bayW - 12, winH);

      // Subtle sky/window reflection highlight
      ctx.fillStyle = isPodium ? 'rgba(254, 240, 138, 0.22)' : 'rgba(205, 236, 252, 0.22)';
      ctx.fillRect(bx + 10, winY + 4, (bayW - 20) * 0.46, winH * 0.56);

      // Crisp aluminum mullion divider
      ctx.fillStyle = spec.mullionColor;
      ctx.fillRect(bx + bayW * 0.5 - 2, winY, 4, winH);
    }
  }

  // Rooftop fascia building name sign
  ctx.fillStyle = spec.titleBg;
  ctx.fillRect(wPx * 0.34, 8, wPx * 0.32, 34);
  ctx.fillStyle = spec.titleFg;
  ctx.font = 'bold 21px "Malgun Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(spec.name, wPx * 0.5, 25);

  // Mid-level tenant signs
  for (const [fl, bayIdx, label, bg, fg] of spec.midSigns) {
    const sy = fl * floorH + floorH * 0.04;
    const sx = bayIdx * bayW + 10;
    ctx.fillStyle = bg;
    ctx.fillRect(sx, sy, 225, 28);
    ctx.fillStyle = fg;
    ctx.font = 'bold 15px "Malgun Gothic", sans-serif';
    ctx.fillText(label, sx + 112.5, sy + 14);
  }

  // 1F street-level shop signboards
  const y1f = (floors - 1) * floorH + 4;
  for (const [sx, label, bg, fg] of spec.groundSigns) {
    ctx.fillStyle = bg;
    ctx.fillRect(sx, y1f, 185, 28);
    ctx.fillStyle = fg;
    ctx.font = 'bold 15px "Malgun Gothic", sans-serif';
    ctx.fillText(label, sx + 92.5, y1f + 14);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa003TexCache.set(kind, tex);
  return tex;
}

function getAAA003PlazaTexture() {
  if (aaa003PlazaTexCache) return aaa003PlazaTexCache;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c4bcb2';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    for (let x = 0; x < 256; x += 16) {
      if (((x + y) / 16) % 2 === 0) {
        ctx.fillStyle = '#b4aba0';
        ctx.fillRect(x, y, 16, 16);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 4);
  aaa003PlazaTexCache = tex;
  return tex;
}

function getAAA003AlleyTexture() {
  if (aaa003AlleyTexCache) return aaa003AlleyTexCache;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#9ca3ab';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.25)';
  ctx.lineWidth = 2;
  for (let y = 0; y <= 256; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  for (let x = 0; x <= 256; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 10);
  aaa003AlleyTexCache = tex;
  return tex;
}

function getAAA003ParkingTexture() {
  if (aaa003ParkingTexCache) return aaa003ParkingTexCache;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#40464f';
  ctx.fillRect(0, 0, 512, 256);

  // Rear driving lane + row of white-striped parking stalls
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.85)';
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 16, 480, 92);
  for (let x = 16; x <= 496; x += 30) {
    ctx.beginPath();
    ctx.moveTo(x, 16);
    ctx.lineTo(x, 108);
    ctx.stroke();
  }
  // Accessible blue stall & green EV stall
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(48, 18, 56, 88);
  ctx.fillStyle = '#15803d';
  ctx.fillRect(408, 18, 56, 88);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 15px "Malgun Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EV', 436, 68);

  // Yellow center dashed lane marking
  ctx.fillStyle = '#f59e0b';
  for (let x = 24; x < 490; x += 48) {
    ctx.fillRect(x, 178, 24, 4);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  aaa003ParkingTexCache = tex;
  return tex;
}

function buildExtrudedBuilding(pts, wallH, wallMat, roofHex, name) {
  const g = new THREE.Group();
  g.name = name;

  const pos = [];
  const uvs = [];
  const idx = [];
  let vOff = 0;
  let dist = 0;
  const tileSpan = 34;

  for (let i = 0; i < pts.length - 1; i += 1) {
    const a = pts[i];
    const b = pts[i + 1];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len < 0.25) continue;
    const u0 = dist / tileSpan;
    dist += len;
    const u1 = dist / tileSpan;

    pos.push(a.x, 0, a.z, b.x, 0, b.z, b.x, wallH, b.z, a.x, wallH, a.z);
    uvs.push(u0, 0, u1, 0, u1, 1, u0, 1);
    idx.push(vOff, vOff + 1, vOff + 2, vOff, vOff + 2, vOff + 3);
    vOff += 4;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const walls = new THREE.Mesh(geo, wallMat);
  walls.castShadow = true;
  walls.receiveShadow = true;
  g.add(walls);

  const shape = new THREE.Shape();
  pts.forEach((p, i) => {
    if (i === 0) shape.moveTo(p.x, -p.z);
    else shape.lineTo(p.x, -p.z);
  });
  shape.closePath();

  const roof = new THREE.Mesh(
    new THREE.ShapeGeometry(shape),
    new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.86 }),
  );
  roof.rotation.x = -Math.PI / 2;
  roof.position.y = wallH + 0.04;
  roof.receiveShadow = true;
  g.add(roof);

  return g;
}

function resolveAAA003Kind(wayId, pLocal) {
  if (wayId === 313555542 || pLocal.x >= 136) return 'center';
  if (wayId === 313555543 || pLocal.x >= 82) return 'iriom';
  if (wayId === 313555544 || pLocal.x >= 30) return 'acria1';
  return 'acria2';
}

/**
 * Builds custom AAA003 buildings from their exact OSM footprints:
 * - 센타프라자 (way/313555542, 7F)
 * - 이리옴프라자 (way/313555543, 7F, emerald-green waterproof roof)
 * - 아크리아1 (way/313555544, 7F)
 * - 아크리아 2 (way/313555545, 7F)
 */
export function buildAAA003BuildingFromFootprint(pts, cx, cz, wayId, pLocal, parcelLocalToWorld) {
  const kind = resolveAAA003Kind(wayId, pLocal);
  const spec = AAA003_SPECS[kind];

  const wallMat = new THREE.MeshStandardMaterial({
    map: createAAA003FacadeTexture(kind),
    roughness: spec.roughness,
    metalness: spec.metalness,
    side: THREE.DoubleSide,
  });

  const g = buildExtrudedBuilding(pts, spec.wallH, wallMat, spec.roofHex, `OsmAAA003-${spec.name}`);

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
    g.add(m);
  };

  const parapetMat = new THREE.MeshStandardMaterial({ color: '#dde2e7', roughness: 0.78 });
  const skylightMat = new THREE.MeshStandardMaterial({ color: '#3b647a', roughness: 0.25, metalness: 0.35 });
  const phMat = new THREE.MeshStandardMaterial({ color: '#cbd2da', roughness: 0.76 });

  const sk = spec.skylight;
  addLocalBox(sk.x, sk.z, sk.w + 1.8, sk.d + 1.8, 1.1, spec.wallH + 0.55, parapetMat);
  addLocalBox(sk.x, sk.z, sk.w, sk.d, 1.35, spec.wallH + 0.68, skylightMat);

  for (const ph of spec.penthouses) {
    addLocalBox(ph.x, ph.z, ph.w, ph.d, ph.h, spec.wallH + ph.h * 0.5, phMat);
  }

  return { group: g, heightM: spec.wallH, floors: spec.floors, name: spec.name };
}

/**
 * Builds AAA003 streetscape, promenades, inter-building pedestrian alleys,
 * central plaza, rear surface parking, underground parking portals, canopies & trees.
 */
export function buildAAA003Landscaping({
  blockPolygon,
  parcelLocalToWorld,
  buildingFootprints,
}) {
  const group = new THREE.Group();
  group.name = 'AAA003AcriaCenterPlazaLandscaping';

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

  // 1. Clipped AAA003 stone-gray ground base inside road-enclosed polygon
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
        color: '#6b727a',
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

  const plazaMat = new THREE.MeshStandardMaterial({ map: getAAA003PlazaTexture(), roughness: 0.88 });
  const alleyMat = new THREE.MeshStandardMaterial({ map: getAAA003AlleyTexture(), roughness: 0.88 });
  const parkingMat = new THREE.MeshStandardMaterial({ map: getAAA003ParkingTexture(), roughness: 0.9 });

  // 2. South frontage promenade along 해돋이로120번길 & east promenade along 신송로 (trimmed clear of nwJunction x>=171)
  placeBox(79.5, -106.5, 181, 10, 0.07, 0.048, plazaMat, 0);
  placeBox(189.8, -140.0, 4.6, 70, 0.07, 0.048, plazaMat, 0);

  // 3. Inter-building alleys & wide central plaza between 이리옴프라자 and 센타프라자
  placeBox(30.3, -134.0, 4.4, 44, 0.07, 0.052, alleyMat, 0);
  placeBox(83.1, -134.0, 6.2, 44, 0.07, 0.052, alleyMat, 0);
  placeBox(141.8, -142.0, 16.5, 68, 0.07, 0.054, plazaMat, 0);

  // 4. North rear service driveway & surface parking lot + B2F parking garage entrance portals
  placeBox(79, -167.0, 134, 16, 0.07, 0.054, parkingMat, 0);

  const rampMat = new THREE.MeshStandardMaterial({ color: '#272c33', roughness: 0.92 });
  const portalMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.6 });
  const pSignMat = new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.5 });
  for (const [rx, rz] of [
    [56, -158],
    [110, -158],
    [146, -166],
  ]) {
    placeBox(rx, rz, 6.2, 5.4, 0.08, 0.06, rampMat, 0);
    placeBox(rx, rz + 1.8, 6.6, 0.5, 2.7, 1.35, portalMat, 0);
    placeBox(rx, rz + 1.8, 1.4, 0.6, 0.8, 2.4, pSignMat, 0);
  }

  // 5. West curved corner landscaped bed wrapping 아크리아 2
  const lawnMat = new THREE.MeshStandardMaterial({ color: '#496e40', roughness: 0.92 });
  placeBox(-19.5, -124, 9, 32, 0.09, 0.05, lawnMat, 0);
  placeBox(-12.5, -156, 12, 16, 0.09, 0.05, lawnMat, 35);

  // 6. Street furniture: bollards, benches, and sidewalk cafe shade parasols
  const bollardMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.55, roughness: 0.35 });
  const benchMat = new THREE.MeshStandardMaterial({ color: '#8c6239', roughness: 0.85 });
  const canopyColors = ['#2563eb', '#e2e8f0', '#0d9488'];

  for (let x = -8; x <= 168; x += 12) {
    placeBox(x, -101.8, 0.16, 0.16, 0.85, 0.45, bollardMat, 0);
  }
  for (const [bx, bz] of [
    [18, -107],
    [68, -107],
    [118, -107],
    [141.8, -122],
    [141.8, -148],
    [168, -106],
  ]) {
    placeBox(bx, bz, 2.2, 0.7, 0.52, 0.28, benchMat, 0);
  }
  canopyColors.forEach((col, i) => {
    const cx = 44 + i * 50;
    const wp = toWorld(cx, -108.5);
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.08, 2.7, 6),
      bollardMat,
    );
    pole.position.set(wp.x, 1.35, wp.z);
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(2.1, 0.85, 6),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.72 }),
    );
    roof.position.set(wp.x, 2.85, wp.z);
    roof.castShadow = true;
    group.add(pole, roof);
  });

  // 7. Trimmed boxwood hedges & street trees (filtered clear of building footprints)
  const hedgeMat = new THREE.MeshStandardMaterial({ color: '#2f5e2c', roughness: 0.9 });
  for (let x = 20; x <= 142; x += 14) {
    placeBox(x, -177.5, 10.5, 1.3, 0.7, 0.35, hedgeMat, 0);
  }

  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5f4634', roughness: 0.92 });
  const pineMat = new THREE.MeshStandardMaterial({ color: '#2f5b34', roughness: 0.86 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#457640', roughness: 0.86 });

  const isInsideBuilding = (wx, wz) => {
    for (const poly of buildingFootprints || []) {
      if (pointInPolyXZ(wx, wz, poly)) return true;
    }
    return false;
  };

  const rand = seededRand(3003);
  const addTree = (px, pz, isPine = false, scale = 1) => {
    const wp = toWorld(px, pz);
    if (isInsideBuilding(wp.x, wp.z)) return;
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16 * scale, 0.23 * scale, 2.2 * scale, 6),
      trunkMat,
    );
    trunk.position.set(wp.x, 1.1 * scale, wp.z);
    trunk.castShadow = true;
    group.add(trunk);

    const crown = isPine
      ? new THREE.Mesh(new THREE.ConeGeometry(1.65 * scale, 3.2 * scale, 7), pineMat)
      : new THREE.Mesh(new THREE.DodecahedronGeometry(1.75 * scale, 1), leafMat);
    crown.position.set(wp.x, (isPine ? 3.4 : 3.1) * scale, wp.z);
    crown.castShadow = true;
    group.add(crown);
  };

  for (let x = -8; x <= 168; x += 18) {
    addTree(x, -104.2, rand() > 0.65, 0.92 + rand() * 0.2);
  }
  for (let x = 22; x <= 144; x += 18) {
    addTree(x, -176.5, rand() > 0.5, 0.95 + rand() * 0.2);
  }
  for (let z = -168; z <= -112; z += 18) {
    addTree(141.8, z, rand() > 0.55, 0.9);
    addTree(190.2, z, rand() > 0.7, 0.92);
  }
  for (const [tx, tz] of [
    [-20, -112],
    [-21, -128],
    [-19, -144],
    [-8, -162],
  ]) {
    addTree(tx, tz, true, 1.0);
  }

  return group;
}
