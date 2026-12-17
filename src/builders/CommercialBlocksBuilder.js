import * as THREE from 'three';

const shopTexCache = new Map();
const civicTexCache = new Map();
let alleyPaverCache = null;
let lightPaverCache = null;
let parkingTexCache = null;

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * AAA006 commercial plaza facades (Aug 2026 Kakao Roadview):
 * - variant 0: Light-gray square stone/composite panels + multi-floor shop signs (센트럴/세진프라자)
 * - variant 1: Teal/green glass curtain wall + warm beige stone piers (해돋이로 SW strip)
 * - variant 2: Blue-tinted glass curtain wall + warm tan stone bands (SE corner Gong cha)
 */
function createCommercialStripTexture(variant = 0, buildingTitle = '') {
  const key = `${variant}-${buildingTitle}`;
  if (shopTexCache.has(key)) return shopTexCache.get(key);

  const wPx = 512;
  const hPx = 512;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  if (variant === 0) {
    // Light-gray square stone panels
    ctx.fillStyle = '#d5d8dc';
    ctx.fillRect(0, 0, wPx, hPx);
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.28)';
    ctx.lineWidth = 1.5;
    for (let x = 0; x <= wPx; x += 42) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, hPx);
      ctx.stroke();
    }
    for (let y = 0; y <= hPx; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(wPx, y);
      ctx.stroke();
    }
  } else if (variant === 1) {
    // Green/teal glass curtain wall with warm beige stone piers
    ctx.fillStyle = '#477274';
    ctx.fillRect(0, 0, wPx, hPx);
    ctx.fillStyle = '#c8baa4';
    ctx.fillRect(0, 0, 44, hPx);
    ctx.fillRect(wPx - 44, 0, 44, hPx);
  } else {
    // Blue-tinted glass curtain wall with tan horizontal stone bands
    ctx.fillStyle = '#3f688a';
    ctx.fillRect(0, 0, wPx, hPx);
    ctx.fillStyle = '#c4b197';
    ctx.fillRect(0, 0, 36, hPx);
    ctx.fillRect(wPx - 36, 0, 36, hPx);
  }

  const floors = 5;
  const floorH = hPx / floors;
  const signs = [
    ['태송공인중개사', '#dc2626', '#ffffff'],
    ['설빙 · 디저트', '#0f766e', '#ffffff'],
    ['코스비 · YOGA', '#1d4ed8', '#ffffff'],
    ['공차 · CAFE', '#991b1b', '#fef08a'],
    ['피트니스 · 학원', '#334155', '#fde047'],
  ];

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    const is1F = f === floors - 1;

    // Spandrel / horizontal stone band
    ctx.fillStyle = variant === 0 ? '#b7bcc4' : '#c6b69e';
    ctx.fillRect(0, y, wPx, floorH * 0.2);

    // Glass bays
    const bays = 4;
    const bayW = (wPx - 80) / bays;
    for (let b = 0; b < bays; b += 1) {
      const bx = 40 + b * bayW;
      ctx.fillStyle =
        variant === 0 ? '#4d6778' : variant === 1 ? '#578788' : '#4e7ca1';
      ctx.fillRect(bx + 4, y + floorH * 0.22, bayW - 8, floorH * 0.72);
      ctx.fillStyle = 'rgba(224, 242, 254, 0.2)';
      ctx.fillRect(bx + 6, y + floorH * 0.24, (bayW - 12) * 0.4, floorH * 0.45);
    }

    // Colorful commercial signboards on 1F-3F
    if (is1F || f === floors - 2) {
      const [label, bg, fg] = signs[(f + variant) % signs.length];
      ctx.fillStyle = bg;
      ctx.fillRect(50, y + 4, 190, 26);
      ctx.fillStyle = fg;
      ctx.font = 'bold 14px "Malgun Gothic", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(buildingTitle && f === floors - 2 ? buildingTitle : label, 145, y + 22);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  shopTexCache.set(key, tex);
  return tex;
}

/**
 * AAA008 civic / religious / commercial facades (Aug 2026 Kakao Roadview):
 * - 'police': 송도지구대 (warm taupe stone + ribbon windows + blue police band)
 * - 'post': 인천송도동우체국 (off-white stone + Korea Post orange-red band)
 * - 'welfare': 송도1동행정복지센터 / 119안전센터 (white stone + green glass wing + 1F fire bay)
 * - 'church_blue': 주사랑교회 (cream stone + deep-blue glass curtain wall)
 * - 'church_green': 제자감리교회 (light-gray stone panels + green glass corner)
 */
function createCivicFacadeTexture(kind = 'welfare') {
  if (civicTexCache.has(kind)) return civicTexCache.get(kind);

  const wPx = 512;
  const hPx = 512;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  if (kind === 'police') {
    ctx.fillStyle = '#8d7f74'; // Warm taupe stone panels
    ctx.fillRect(0, 0, wPx, hPx);
    // Horizontal dark-framed ribbon windows (2F + 1F)
    ctx.fillStyle = '#293544';
    ctx.fillRect(28, 70, wPx - 56, 130);
    ctx.fillRect(28, 290, wPx - 56, 175);
    // Blue police header band
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(40, 224, wPx - 80, 44);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 26px "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('송도지구대 · 경찰', wPx * 0.5, 255);
  } else if (kind === 'post') {
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(0, 0, wPx, hPx);
    // Korea Post red-orange accent band
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(0, 300, wPx, 52);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('인천송도동우체국 POST', wPx * 0.5, 335);
    ctx.fillStyle = '#334155';
    ctx.fillRect(36, 60, wPx - 72, 180);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(48, 368, wPx - 96, 136);
  } else if (kind === 'welfare') {
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(0, 0, wPx, hPx);
    // 3F green-tinted glass curtain wall
    ctx.fillStyle = '#4f7d78';
    ctx.fillRect(20, 40, wPx - 40, 165);
    // 2F punched windows
    ctx.fillStyle = '#475569';
    for (let x = 44; x < wPx - 60; x += 88) {
      ctx.fillRect(x, 236, 56, 70);
    }
    // 1F fire bays / civic entrance + red-white sign
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(40, 330, 220, 32);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('송도1동행정복지센터 · 119', 150, 352);
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(44, 372, 190, 132);
    ctx.fillRect(272, 372, 190, 132);
  } else if (kind === 'church_blue') {
    ctx.fillStyle = '#e6e1d5';
    ctx.fillRect(0, 0, wPx, hPx);
    // Deep blue glass curtain wall center
    ctx.fillStyle = '#1e4a7a';
    ctx.fillRect(96, 48, wPx - 192, hPx - 96);
    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 3;
    for (let y = 96; y < hPx - 60; y += 64) {
      ctx.beginPath();
      ctx.moveTo(96, y);
      ctx.lineTo(wPx - 96, y);
      ctx.stroke();
    }
  } else {
    // church_green (제자감리교회)
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(0, 0, wPx, hPx);
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.25)';
    ctx.lineWidth = 2;
    for (let y = 0; y <= hPx; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(wPx, y);
      ctx.stroke();
    }
    ctx.fillStyle = '#477875';
    ctx.fillRect(48, 56, 210, hPx - 88);
    ctx.fillStyle = '#334155';
    ctx.fillRect(290, 120, 170, 90);
    ctx.fillRect(290, 290, 170, 120);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  civicTexCache.set(kind, tex);
  return tex;
}

function buildExtrudedTexturedBuilding(pts, wallH, mat, name) {
  const g = new THREE.Group();
  g.name = name;
  const tileSpanM = 18;

  const pos = [];
  const uvs = [];
  const idx = [];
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
    pos.push(p0.x, 0, p0.z, p1.x, 0, p1.z, p1.x, wallH, p1.z, p0.x, wallH, p0.z);
    uvs.push(u0, 0, u1, 0, u1, 1, u0, 1);
    idx.push(vOff, vOff + 1, vOff + 2, vOff, vOff + 2, vOff + 3);
    vOff += 4;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const wall = new THREE.Mesh(geo, mat);
  wall.castShadow = true;
  wall.receiveShadow = true;
  g.add(wall);

  const roofShape = new THREE.Shape();
  pts.forEach((p, i) => {
    if (i === 0) roofShape.moveTo(p.x, -p.z);
    else roofShape.lineTo(p.x, -p.z);
  });
  roofShape.closePath();
  const roof = new THREE.Mesh(
    new THREE.ShapeGeometry(roofShape),
    new THREE.MeshStandardMaterial({ color: '#cfd4da', roughness: 0.88 }),
  );
  roof.rotation.x = -Math.PI / 2;
  roof.position.y = wallH;
  roof.receiveShadow = true;
  g.add(roof);

  return g;
}

export function buildAAA006BuildingFromFootprint(pts, heightM, pLocal, labelName = '') {
  // SE corner (x ≈ -191, z ≈ 83) -> blue curtain wall (variant 2);
  // SW row (x < -210) -> mix of teal glass & stone panels; NE row -> light-gray stone panels
  let variant = 0;
  if (pLocal.x >= -196 && pLocal.z >= 75) variant = 2;
  else if (pLocal.x < -210 && Math.abs(Math.round(pLocal.z)) % 2 === 1) variant = 1;
  else if (pLocal.x >= -210 && pLocal.z < 0) variant = 1;

  const mat = new THREE.MeshStandardMaterial({
    map: createCommercialStripTexture(variant, labelName),
    roughness: 0.72,
    metalness: 0.14,
    side: THREE.DoubleSide,
  });
  return buildExtrudedTexturedBuilding(pts, Math.max(12, heightM), mat, `OsmAAA006-${labelName || 'Shop'}`);
}

export function buildAAA008BuildingFromFootprint(pts, cx, cz, wayId, pLocal) {
  let kind = 'welfare';
  let wallH = 12;
  if (wayId === 319099582 || (pLocal.x < -206 && pLocal.z < 155)) {
    kind = 'police';
    wallH = 7.2;
  } else if (wayId === 319099581 || (pLocal.x >= -206 && pLocal.z < 155)) {
    kind = 'post';
    wallH = 10.5;
  } else if (wayId === 319099584 || (pLocal.x >= -206 && pLocal.z >= 155 && pLocal.z < 188)) {
    kind = 'welfare';
    wallH = 13.5;
  } else if (wayId === 319099585 || (pLocal.z >= 188 && pLocal.z < 220)) {
    kind = 'church_blue';
    wallH = 19.0;
  } else if (wayId === 319099586 || pLocal.z >= 220) {
    kind = 'church_green';
    wallH = 17.0;
  } else {
    kind = 'post';
    wallH = 10.5;
  }

  const mat = new THREE.MeshStandardMaterial({
    map: createCivicFacadeTexture(kind),
    roughness: 0.74,
    metalness: 0.12,
    side: THREE.DoubleSide,
  });
  const g = buildExtrudedTexturedBuilding(pts, wallH, mat, `OsmAAA008-${kind}`);

  // Add tall cross steeple on churches (주사랑교회 & 제자감리교회)
  if (kind === 'church_blue' || kind === 'church_green') {
    const steeple = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 8.5, 2.6),
      new THREE.MeshStandardMaterial({ color: kind === 'church_blue' ? '#e5dfd2' : '#e2e8f0', roughness: 0.8 }),
    );
    steeple.position.set(cx, wallH + 4.25, cz);
    steeple.castShadow = true;
    g.add(steeple);

    const crossMat = new THREE.MeshStandardMaterial({ color: '#dc2626', emissive: '#7f1d1d', emissiveIntensity: 0.35 });
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.2, 0.45), crossMat);
    crossV.position.set(cx, wallH + 10.1, cz);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.45, 0.45), crossMat);
    crossH.position.set(cx, wallH + 10.7, cz);
    g.add(crossV, crossH);
  }

  // Add dark-metal pergola overhang on 송도지구대
  if (kind === 'police') {
    const pergola = new THREE.Mesh(
      new THREE.BoxGeometry(15.6, 0.45, 13.8),
      new THREE.MeshStandardMaterial({ color: '#374151', roughness: 0.6 }),
    );
    pergola.position.set(cx, wallH + 0.35, cz);
    g.add(pergola);
  }

  return { group: g, heightM: wallH };
}

function getAlleyPaverTexture() {
  if (alleyPaverCache) return alleyPaverCache;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3c4047';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.16)';
  ctx.lineWidth = 1;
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
  tex.repeat.set(4, 14);
  alleyPaverCache = tex;
  return tex;
}

function getLightPaverTexture() {
  if (lightPaverCache) return lightPaverCache;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#b4b8bf';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.22)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 256; i += 24) {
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
  tex.repeat.set(4, 8);
  lightPaverCache = tex;
  return tex;
}

function getParkingTexture() {
  if (parkingTexCache) return parkingTexCache;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#474e57';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#e2e8f0';
  for (let i = 0; i <= 10; i += 1) {
    ctx.fillRect(0, i * 25.6 - 1, 256, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  parkingTexCache = tex;
  return tex;
}

function buildBlockPolygonBase(blockPolygon, colorHex) {
  if (!Array.isArray(blockPolygon) || blockPolygon.length < 3) return null;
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
    const shrink = Math.max(0.8, (len - 5.2) / len);
    return { x: cx + dx * shrink, z: cz + dz * shrink };
  });
  const shape = new THREE.Shape();
  insetPoly.forEach((p, idx) => {
    if (idx === 0) shape.moveTo(p.x, -p.z);
    else shape.lineTo(p.x, -p.z);
  });
  shape.closePath();
  const mesh = new THREE.Mesh(
    new THREE.ShapeGeometry(shape),
    new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.94,
      polygonOffset: true,
      polygonOffsetFactor: 2,
      polygonOffsetUnits: 2,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.035;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Builds streetscape, central pedestrian alley, canopies, bollards, surface parking,
 * and trimmed greenery for AAA006 & AAA008.
 */
export function buildCommercialDistrictLandscaping({
  aaa006Polygon,
  aaa008Polygon,
  parcelLocalToWorld,
}) {
  const group = new THREE.Group();
  group.name = 'CommercialBlocksLandscaping';

  const toWorld = (px, pz) => parcelLocalToWorld(px, pz);
  const wOrigin = toWorld(0, 0);
  const wPlusX = toWorld(10, 0);
  const parcelYaw = Math.atan2(-(wPlusX.z - wOrigin.z), wPlusX.x - wOrigin.x);

  const placePad = (px, pz, w, d, y, mat) => {
    const wp = toWorld(px, pz);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    m.rotation.order = 'YXZ';
    m.rotation.y = parcelYaw;
    m.rotation.x = -Math.PI / 2;
    m.position.set(wp.x, y, wp.z);
    m.receiveShadow = true;
    group.add(m);
  };

  const placeBox = (px, pz, w, d, h, y, mat) => {
    const wp = toWorld(px, pz);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(wp.x, y, wp.z);
    m.rotation.y = parcelYaw;
    m.castShadow = h > 0.25;
    m.receiveShadow = true;
    group.add(m);
  };

  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c4033', roughness: 0.94 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#3b7537', roughness: 0.9 });
  const hedgeMat = new THREE.MeshStandardMaterial({ color: '#2e5d2c', roughness: 0.92 });
  const bollardMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.55, roughness: 0.35 });

  const addTree = (px, pz, scale = 0.95) => {
    const wp = toWorld(px, pz);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * scale, 0.22 * scale, 2.2 * scale, 6), trunkMat);
    trunk.position.set(wp.x, 1.1 * scale, wp.z);
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.65 * scale, 1), leafMat);
    crown.position.set(wp.x, 3.0 * scale, wp.z);
    crown.castShadow = true;
    group.add(trunk, crown);
  };

  // --- AAA006: Commercial Strip Alley, Front Parking, Canopies & Boxwood Hedges ---
  const base6 = buildBlockPolygonBase(aaa006Polygon, '#535861');
  if (base6) group.add(base6);

  placePad(-212, -1, 14, 186, 0.055, new THREE.MeshStandardMaterial({ map: getAlleyPaverTexture(), roughness: 0.9 }));
  // Frontage parking strip along 하모니로36번길 (x=-188)
  placePad(-187, 0, 7.5, 178, 0.058, new THREE.MeshStandardMaterial({ map: getParkingTexture(), roughness: 0.9 }));

  // Blue/tan shade canopies & stainless bollards inside AAA006 central alley
  const blueCanopyMat = new THREE.MeshStandardMaterial({ color: '#3b82f6', roughness: 0.72 });
  for (const cz of [-56, 2, 56]) {
    const wp = toWorld(-212, cz);
    const tent = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.2, 6), blueCanopyMat);
    tent.position.set(wp.x, 3.3, wp.z);
    group.add(tent);
    placeBox(-212, cz, 0.25, 0.25, 3.0, 1.5, bollardMat);
  }
  const rand = seededRand(608);
  for (let z = -88; z <= 88; z += 18) {
    addTree(-212, z, 0.8 + rand() * 0.15);
    placeBox(-235, z, 1.2, 10, 0.65, 0.35, hedgeMat); // 해돋이로 boxwood hedge
  }

  // --- AAA008: Civic / Church Light-Gray Plaza, Pink Police Umbrella, Parking & Trees ---
  const base8 = buildBlockPolygonBase(aaa008Polygon, '#46613e');
  if (base8) group.add(base8);

  placePad(
    -207,
    190,
    46,
    126,
    0.055,
    new THREE.MeshStandardMaterial({ map: getLightPaverTexture(), roughness: 0.88 }),
  );
  // Surface parking apron between 송도1동행정복지센터 and 주사랑교회 / 지구대
  placePad(-207, 155, 22, 14, 0.062, new THREE.MeshStandardMaterial({ map: getParkingTexture(), roughness: 0.9 }));
  placePad(-210, 190, 16, 16, 0.062, new THREE.MeshStandardMaterial({ map: getParkingTexture(), roughness: 0.9 }));

  // Pink/red octagonal shade umbrella at 송도지구대 corner plaza
  const umbWp = toWorld(-224, 130);
  const umb = new THREE.Mesh(
    new THREE.ConeGeometry(2.4, 0.9, 8),
    new THREE.MeshStandardMaterial({ color: '#ec4899', roughness: 0.7 }),
  );
  umb.position.set(umbWp.x, 3.1, umbWp.z);
  group.add(umb);

  for (let z = 135; z <= 245; z += 18) {
    addTree(-230, z, 0.95);
    addTree(-184, z, 0.95);
  }

  return group;
}
