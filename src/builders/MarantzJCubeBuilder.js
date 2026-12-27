import * as THREE from 'three';

const aaa019TexCache = new Map();
let aaa019PromenadeTexCache = null;
let aaa019ParkingTexCache = null;
let aaa019AlleyTexCache = null;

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

const AAA019_SPECS = {
  marantz: {
    name: '더 마란츠타워',
    wallH: 38.0,
    floors: 9,
    roofHex: '#c8ccd2',
    roughness: 0.48,
    metalness: 0.22,
    baseColor: '#d9dde3',
    spandrelColor: '#c3c9d1',
    podiumColor: '#30363e',
    glassColor: '#375f76',
    mullionColor: '#252f3a',
    titleText: 'THE MARANTZ TOWER  더 마란츠타워',
    titleBg: '#1e293b',
    titleFg: '#f8fafc',
    bays: 8,
    midSigns: [
      [0, 1, '본엘리트 수학·과학학원', '#1d4ed8', '#ffffff'],
      [1, 4, '송도 나은내일한의원', '#0f766e', '#ffffff'],
      [3, 1, '마음정원정신건강의학과', '#334155', '#f8fafc'],
      [5, 2, '세정학원 송도캠퍼스', '#1e40af', '#fde047'],
      [6, 4, '유쾌한비뇨의학과', '#0369a1', '#ffffff'],
      [7, 0, '새로핌피부과 · 디어스마일치과', '#1f2937', '#f8fafc'],
    ],
    groundSigns: [
      [18, 220, 'CU 송도더마란츠점', '#6d28d9', '#bef264'],
      [256, 200, '솔빛약국 · 동물약국', '#15803d', '#ffffff'],
      [476, 175, '긴자료코', '#991b1b', '#ffffff'],
      [672, 165, '덮밥장사장', '#c2410c', '#ffffff'],
      [855, 150, '쿠키위치 · 와플칸', '#78350f', '#fef3c7'],
    ],
  },
  jcube: {
    name: '제이큐브 (J.CUBE)',
    wallH: 42.0,
    floors: 9,
    roofHex: '#cfd4da',
    roughness: 0.34,
    metalness: 0.32,
    baseColor: '#e1e5eb',
    spandrelColor: '#98a3b0',
    podiumColor: '#262b33',
    glassColor: '#31576e',
    mullionColor: '#1f2833',
    titleText: 'J.CUBE  제이큐브',
    titleBg: '#0f172a',
    titleFg: '#fde047',
    bays: 8,
    midSigns: [
      [1, 1, '생각하는황소 송도점 8F', '#b91c1c', '#ffffff'],
      [4, 2, 'SUM 과학 · 수학학원', '#1e3a8a', '#ffffff'],
      [5, 0, 'CANB 캔비어학원 4F', '#0369a1', '#ffffff'],
      [6, 4, '리딩트리하우스 3F', '#047857', '#ffffff'],
    ],
    groundSigns: [
      [20, 230, '화이트리에 송도점', '#f8fafc', '#1e293b'],
      [272, 220, '바스키오 카페', '#78350f', '#fef3c7'],
      [514, 230, '베리떼동물병원', '#0f766e', '#ffffff'],
      [764, 235, '원할머니보쌈 · 상가', '#991b1b', '#ffffff'],
    ],
  },
  kieun: {
    name: '기은빌딩 (청담해리슨송도병원)',
    wallH: 33.6,
    floors: 8,
    roofHex: '#c6ccd3',
    roughness: 0.4,
    metalness: 0.28,
    baseColor: '#d6dce3',
    spandrelColor: '#7b8794',
    podiumColor: '#2d333b',
    glassColor: '#2e546a',
    mullionColor: '#222b35',
    titleText: '청담해리슨송도병원  기은빌딩',
    titleBg: '#1e3a8a',
    titleFg: '#ffffff',
    bays: 8,
    midSigns: [
      [1, 1, '청담해리슨송도병원  3F~8F', '#1e40af', '#ffffff'],
      [3, 4, '척추 · 관절 비수술 센터', '#0f766e', '#ffffff'],
      [5, 2, '신경외과 · 정형외과 · 마취통증', '#334155', '#e2e8f0'],
    ],
    groundSigns: [
      [20, 225, '청담해리슨 로비', '#1e3a8a', '#ffffff'],
      [270, 225, '해리슨온누리약국', '#15803d', '#ffffff'],
      [520, 225, '메디컬 카페', '#78350f', '#fef3c7'],
      [770, 230, '편의점 · 근린상가', '#0284c7', '#ffffff'],
    ],
  },
};

function createAAA019FacadeTexture(kind = 'marantz') {
  if (aaa019TexCache.has(kind)) return aaa019TexCache.get(kind);

  const spec = AAA019_SPECS[kind] || AAA019_SPECS.marantz;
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
  const bays = spec.bays;
  const bayW = wPx / bays;

  // Stone/aluminum facade panel vertical grid
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.22)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= wPx; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, hPx);
    ctx.stroke();
  }

  // Dark granite 1-2F street retail podium
  ctx.fillStyle = spec.podiumColor;
  ctx.fillRect(0, podiumTop, wPx, hPx - podiumTop);
  ctx.fillStyle = '#1b2026';
  ctx.fillRect(0, podiumTop - 5, wPx, 7);

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    const isPodium = y >= podiumTop - 2;
    const is1F = f === floors - 1;

    ctx.fillStyle = isPodium ? '#22272f' : spec.spandrelColor;
    ctx.fillRect(0, y, wPx, isPodium ? 6 : floorH * 0.22);

    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      const winY = is1F ? y + floorH * 0.14 : y + floorH * 0.22;
      const winH = is1F ? floorH * 0.78 : floorH * 0.7;

      if (isPodium) {
        ctx.fillStyle = '#243544';
        ctx.fillRect(bx + 7, winY, bayW - 14, winH);
        ctx.fillStyle = 'rgba(254, 240, 138, 0.22)';
        ctx.fillRect(bx + 11, winY + 5, (bayW - 22) * 0.45, winH * 0.56);
      } else {
        ctx.fillStyle = spec.glassColor;
        ctx.fillRect(bx + 6, winY, bayW - 12, winH);
        ctx.fillStyle = 'rgba(186, 226, 248, 0.22)';
        ctx.fillRect(bx + 10, winY + 4, (bayW - 20) * 0.44, winH * 0.56);
      }

      ctx.strokeStyle = spec.mullionColor;
      ctx.lineWidth = 3;
      ctx.strokeRect(bx + 6, winY, bayW - 12, winH);
      ctx.fillStyle = spec.mullionColor;
      ctx.fillRect(bx + bayW * 0.5 - 2, winY, 4, winH);
    }
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Top building title banner
  ctx.fillStyle = spec.titleBg;
  ctx.fillRect(wPx * 0.24, 5, wPx * 0.52, 26);
  ctx.fillStyle = spec.titleFg;
  ctx.font = 'bold 15px "Malgun Gothic", sans-serif';
  ctx.fillText(spec.titleText, wPx * 0.5, 18);

  // Mid-upper floor tenant banners
  for (const [fl, bayIdx, label, bg, fg] of spec.midSigns) {
    const sy = fl * floorH + 5;
    const sx = bayIdx * bayW + 10;
    const sw = bayW * 2.55;
    ctx.fillStyle = bg;
    ctx.fillRect(sx, sy, sw, 23);
    ctx.fillStyle = fg;
    ctx.font = 'bold 13px "Malgun Gothic", sans-serif';
    ctx.fillText(label, sx + sw * 0.5, sy + 11.5);
  }

  // 1F street-level retail signs
  const y1 = (floors - 1) * floorH + 4;
  for (const [sx, sw, label, bg, fg] of spec.groundSigns) {
    ctx.fillStyle = bg;
    ctx.fillRect(sx, y1, sw, 26);
    ctx.fillStyle = fg;
    ctx.font = 'bold 13px "Malgun Gothic", sans-serif';
    ctx.fillText(label, sx + sw * 0.5, y1 + 13);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa019TexCache.set(kind, tex);
  return tex;
}

function getAAA019PromenadeTexture() {
  if (aaa019PromenadeTexCache) return aaa019PromenadeTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#aeb4bc';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.28)';
  ctx.lineWidth = 2;
  for (let p = 0; p <= 256; p += 32) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 256);
    ctx.moveTo(0, p);
    ctx.lineTo(256, p);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(148, 163, 184, 0.24)';
  for (let y = 0; y < 256; y += 64) {
    for (let x = 0; x < 256; x += 64) {
      ctx.fillRect(x + 4, y + 4, 24, 24);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 2);
  aaa019PromenadeTexCache = tex;
  return tex;
}

function getAAA019ParkingTexture() {
  if (aaa019ParkingTexCache) return aaa019ParkingTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#40464f';
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = 'rgba(241, 245, 249, 0.84)';
  ctx.lineWidth = 3;
  for (let x = 24; x <= 488; x += 30) {
    ctx.beginPath();
    ctx.moveTo(x, 14);
    ctx.lineTo(x, 84);
    ctx.moveTo(x, 172);
    ctx.lineTo(x, 242);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
  ctx.setLineDash([14, 12]);
  ctx.beginPath();
  ctx.moveTo(16, 128);
  ctx.lineTo(496, 128);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 17px "Malgun Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('상가 공용 주차장', 256, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  aaa019ParkingTexCache = tex;
  return tex;
}

function getAAA019AlleyTexture() {
  if (aaa019AlleyTexCache) return aaa019AlleyTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#9aa1aa';
  ctx.fillRect(0, 0, 128, 256);
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.25)';
  ctx.lineWidth = 2;
  for (let y = 0; y <= 256; y += 24) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(128, y);
    ctx.stroke();
  }
  for (let x = 0; x <= 128; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 5);
  aaa019AlleyTexCache = tex;
  return tex;
}

function buildExtrudedBuilding(pts, wallH, wallMat, roofHex, name, tileSpanM = 34) {
  const g = new THREE.Group();
  g.name = name;

  const positions = [];
  const uvs = [];
  const indices = [];
  let s = 0;
  let vIdx = 0;

  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const segLen = Math.hypot(p1.x - p0.x, p1.z - p0.z);
    if (segLen < 0.2) continue;
    const u0 = s / tileSpanM;
    s += segLen;
    const u1 = s / tileSpanM;

    positions.push(p0.x, 0, p0.z, p1.x, 0, p1.z, p1.x, wallH, p1.z, p0.x, wallH, p0.z);
    uvs.push(u0, 0, u1, 0, u1, 1, u0, 1);
    indices.push(vIdx, vIdx + 1, vIdx + 2, vIdx, vIdx + 2, vIdx + 3);
    vIdx += 4;
  }

  const wallGeo = new THREE.BufferGeometry();
  wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  wallGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  wallGeo.setIndex(indices);
  wallGeo.computeVertexNormals();

  const wallMesh = new THREE.Mesh(wallGeo, wallMat);
  wallMesh.castShadow = true;
  wallMesh.receiveShadow = true;
  g.add(wallMesh);

  const shape = new THREE.Shape();
  pts.forEach((p, idx) => {
    if (idx === 0) shape.moveTo(p.x, -p.z);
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

function addRooftopEquipment(g, spec, kind, parcelLocalToWorld) {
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

  const parapetMat = new THREE.MeshStandardMaterial({ color: '#dce0e6', roughness: 0.76 });
  const phMat = new THREE.MeshStandardMaterial({ color: '#cbd2da', roughness: 0.76 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#396176', roughness: 0.25, metalness: 0.35 });
  const hvacMat = new THREE.MeshStandardMaterial({ color: '#8f9aa6', roughness: 0.62 });

  if (kind === 'marantz') {
    // East spine parapet & dual rooftop mechanical penthouses + atrium skylight
    addLocalBox(181.2, -451.8, 2.2, 60.0, 1.35, spec.wallH + 0.67, parapetMat);
    addLocalBox(163.0, -482.2, 50.0, 2.2, 1.35, spec.wallH + 0.67, parapetMat);
    addLocalBox(169.0, -420.8, 40.0, 2.2, 1.35, spec.wallH + 0.67, parapetMat);
    addLocalBox(180.5, -452.0, 12.0, 15.0, 3.2, spec.wallH + 1.6, phMat);
    addLocalBox(162.0, -473.0, 13.0, 9.0, 2.8, spec.wallH + 1.4, phMat);
    addLocalBox(167.0, -427.5, 11.0, 8.0, 2.4, spec.wallH + 1.2, phMat);
    addLocalBox(179.5, -436.0, 9.0, 8.0, 1.2, spec.wallH + 0.6, glassMat);
    addLocalBox(180.0, -469.0, 7.5, 6.0, 1.8, spec.wallH + 0.9, hvacMat);
    // East main lobby entrance canopy on 신송로
    addLocalBox(191.2, -451.5, 2.6, 10.5, 0.38, 4.3, phMat);
  } else if (kind === 'jcube') {
    addLocalBox(51.4, -482.4, 41.0, 1.8, 1.4, spec.wallH + 0.7, parapetMat);
    addLocalBox(51.4, -466.4, 41.0, 1.8, 1.4, spec.wallH + 0.7, parapetMat);
    addLocalBox(51.4, -474.4, 13.5, 7.6, 3.2, spec.wallH + 1.6, phMat);
    addLocalBox(38.0, -474.4, 7.0, 5.2, 1.8, spec.wallH + 0.9, hvacMat);
    addLocalBox(64.0, -474.4, 6.5, 4.8, 1.8, spec.wallH + 0.9, hvacMat);
    // North frontage entry canopy
    addLocalBox(51.4, -484.2, 9.0, 2.4, 0.35, 4.2, phMat);
  } else {
    // 기은빌딩 (청담해리슨송도병원, 8F)
    addLocalBox(104.5, -482.4, 42.0, 1.8, 1.3, spec.wallH + 0.65, parapetMat);
    addLocalBox(104.5, -465.6, 42.0, 1.8, 1.3, spec.wallH + 0.65, parapetMat);
    addLocalBox(104.5, -474.0, 12.0, 7.2, 2.9, spec.wallH + 1.45, phMat);
    addLocalBox(91.5, -474.0, 6.5, 5.0, 1.7, spec.wallH + 0.85, hvacMat);
    addLocalBox(104.5, -484.2, 8.8, 2.4, 0.35, 4.2, phMat);
  }
}

function resolveAAA019Kind(wayId, pLocal) {
  if (wayId === 313603019 || pLocal.x >= 132) return 'marantz';
  if (wayId === 1533551089 || pLocal.x < 78) return 'jcube';
  return 'kieun';
}

/**
 * Builds custom AAA019 buildings from their OSM footprints:
 * - 더 마란츠타워 (way/313603019, 신송로 153, 9F)
 * - 제이큐브 J.CUBE (way/1533551089, 신송로 157-15, 9F)
 */
export function buildAAA019BuildingFromFootprint(pts, cx, cz, wayId, pLocal, parcelLocalToWorld) {
  const kind = resolveAAA019Kind(wayId, pLocal);
  const spec = AAA019_SPECS[kind];

  const wallMat = new THREE.MeshStandardMaterial({
    map: createAAA019FacadeTexture(kind),
    roughness: spec.roughness,
    metalness: spec.metalness,
    side: THREE.DoubleSide,
  });

  const g = buildExtrudedBuilding(pts, spec.wallH, wallMat, spec.roofHex, `OsmAAA019-${spec.name}`, 36);
  addRooftopEquipment(g, spec, kind, parcelLocalToWorld);

  return { group: g, heightM: spec.wallH, floors: spec.floors, name: spec.name };
}

/**
 * Builds the verified infill building inside AAA019 that is not yet mapped in OSM:
 * - 기은빌딩 / 청담해리슨송도병원 (신송로 157-9, 송도동 21-40, 2022년 준공, 8F)
 */
export function buildAAA019InfillBuildings(parcelLocalToWorld) {
  const spec = AAA019_SPECS.kieun;
  const localCoords = [
    [82.0, -483.5],
    [127.0, -483.5],
    [127.0, -464.5],
    [82.0, -464.5],
    [82.0, -483.5],
  ];
  const worldPts = localCoords.map(([px, pz]) => parcelLocalToWorld(px, pz));
  const wallMat = new THREE.MeshStandardMaterial({
    map: createAAA019FacadeTexture('kieun'),
    roughness: spec.roughness,
    metalness: spec.metalness,
    side: THREE.DoubleSide,
  });

  const g = buildExtrudedBuilding(worldPts, spec.wallH, wallMat, spec.roofHex, 'OsmAAA019-기은빌딩', 34);
  addRooftopEquipment(g, spec, 'kieun', parcelLocalToWorld);

  return {
    group: g,
    footprint: worldPts,
    heightM: spec.wallH,
    floors: spec.floors,
    name: spec.name,
    pLocalX: 104.5,
    pLocalZ: -474.0,
  };
}

/**
 * Builds AAA019 streetscape, promenades along 신송로, inter-building pedestrian alleys,
 * Marantz inner courtyard, rear asphalt surface parking lot, B2F garage portals,
 * cafe decks/parasols, benches, bollards, boxwood hedges, and street trees.
 */
export function buildAAA019Landscaping({
  blockPolygon,
  parcelLocalToWorld,
  buildingFootprints,
}) {
  const group = new THREE.Group();
  group.name = 'AAA019MarantzJCubeLandscaping';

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

  // 1. Clipped AAA019 stone-gray ground base inside road-enclosed polygon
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
        color: '#798088',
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
    map: getAAA019PromenadeTexture(),
    roughness: 0.88,
  });
  const parkingMat = new THREE.MeshStandardMaterial({
    map: getAAA019ParkingTexture(),
    roughness: 0.9,
  });
  const alleyMat = new THREE.MeshStandardMaterial({
    map: getAAA019AlleyTexture(),
    roughness: 0.88,
  });

  // 2. Wide granite-paved pedestrian promenades along 신송로 (N/E), west park street & south street
  placeBox(112.0, -488.2, 168.0, 8.2, 0.07, 0.048, promenadeMat, 0);
  placeBox(196.2, -451.5, 9.2, 74.0, 0.07, 0.048, promenadeMat, 0);
  placeBox(25.2, -452.0, 6.2, 68.0, 0.07, 0.048, promenadeMat, 0);
  placeBox(110.0, -417.8, 164.0, 6.8, 0.07, 0.048, promenadeMat, 0);

  // 3. Inter-building pedestrian alleys & 더 마란츠타워 inner courtyard plaza
  placeBox(77.6, -474.0, 8.4, 22.0, 0.07, 0.052, alleyMat, 0);
  placeBox(131.7, -474.0, 8.8, 22.0, 0.07, 0.052, alleyMat, 0);
  placeBox(153.5, -449.0, 34.0, 26.0, 0.07, 0.052, promenadeMat, 0);

  // 4. South-central surface parking lot (X=34..132, Z=-456..-424) & driveway connections
  placeBox(83.0, -440.5, 96.0, 32.0, 0.07, 0.054, parkingMat, 0);
  placeBox(48.0, -419.5, 7.0, 10.0, 0.07, 0.055, parkingMat, 0);
  placeBox(117.2, -419.5, 7.0, 10.0, 0.07, 0.055, parkingMat, 0);

  // 5. Underground parking garage entrance portals (B2F/B3F) behind J.CUBE, Kieun, and Marantz
  const rampMat = new THREE.MeshStandardMaterial({ color: '#272c33', roughness: 0.92 });
  const portalMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.6 });
  const pSignMat = new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.5 });
  for (const [rx, rz] of [
    [51.0, -460.5],
    [104.5, -459.8],
    [140.5, -448.5],
  ]) {
    placeBox(rx, rz, 6.2, 5.2, 0.08, 0.06, rampMat, 0);
    placeBox(rx, rz - 1.8, 6.6, 0.5, 2.7, 1.35, portalMat, 0);
    placeBox(rx, rz - 1.8, 1.4, 0.6, 0.8, 2.4, pSignMat, 0);
  }

  // 6. Green landscaped pocket strips along west park edge & Marantz courtyard planter
  const lawnMat = new THREE.MeshStandardMaterial({ color: '#466c3e', roughness: 0.92 });
  placeBox(30.5, -440.5, 5.2, 34.0, 0.09, 0.05, lawnMat, 0);
  placeBox(152.0, -449.0, 12.0, 8.0, 0.09, 0.056, lawnMat, 0);

  // 7. Street furniture: wooden cafe decks, parasols, benches & stainless bollards
  const bollardMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.55, roughness: 0.35 });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#8a6240', roughness: 0.86 });
  const paraColors = ['#1e3a8a', '#0f766e', '#6d28d9'];

  placeBox(44.0, -485.8, 14.0, 3.0, 0.22, 0.14, woodMat, 0);
  placeBox(192.6, -466.0, 3.0, 14.0, 0.22, 0.14, woodMat, 0);

  paraColors.forEach((col, i) => {
    const px = i < 2 ? 39.5 + i * 9.0 : 193.0;
    const pz = i < 2 ? -485.8 : -466.0;
    const wp = toWorld(px, pz);
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.07, 2.6, 6),
      bollardMat,
    );
    pole.position.set(wp.x, 1.3, wp.z);
    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(1.75, 0.78, 6),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.72 }),
    );
    canopy.position.set(wp.x, 2.75, wp.z);
    canopy.castShadow = true;
    group.add(pole, canopy);
  });

  for (const [bx, bz] of [
    [66, -487.5],
    [118, -487.5],
    [164, -487.5],
    [195.8, -434],
    [195.8, -478],
    [152, -445],
  ]) {
    placeBox(bx, bz, 2.1, 0.68, 0.5, 0.27, woodMat, 0);
  }
  for (let x = 30; x <= 190; x += 14) {
    placeBox(x, -491.4, 0.15, 0.15, 0.85, 0.45, bollardMat, 0);
  }
  for (let z = -484; z <= -420; z += 14) {
    placeBox(199.5, z, 0.15, 0.15, 0.85, 0.45, bollardMat, 0);
  }

  // 8. Curbside boxwood hedges & street/courtyard trees (clipped inside polygon & clear of buildings)
  const hedgeMat = new THREE.MeshStandardMaterial({ color: '#2f5e2c', roughness: 0.9 });
  for (let x = 34; x <= 188; x += 16) {
    placeBox(x, -491.8, 10.0, 1.2, 0.7, 0.35, hedgeMat, 0);
  }
  for (let z = -480; z <= -422; z += 16) {
    placeBox(200.2, z, 1.2, 9.5, 0.7, 0.35, hedgeMat, 0);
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

  const rand = seededRand(19019);
  const hasPoly = Array.isArray(blockPolygon) && blockPolygon.length >= 3;
  const addTree = (px, pz, isPine = false, scale = 1) => {
    const wp = toWorld(px, pz);
    if (isInsideBuilding(wp.x, wp.z)) return;
    if (hasPoly && !pointInPolyXZ(wp.x, wp.z, blockPolygon)) return;
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16 * scale, 0.23 * scale, 2.3 * scale, 6),
      trunkMat,
    );
    trunk.position.set(wp.x, 1.15 * scale, wp.z);
    trunk.castShadow = true;
    const crown = isPine
      ? new THREE.Mesh(new THREE.ConeGeometry(1.65 * scale, 3.2 * scale, 7), pineMat)
      : new THREE.Mesh(new THREE.DodecahedronGeometry(1.75 * scale, 1), leafMat);
    crown.position.set(wp.x, (isPine ? 3.5 : 3.2) * scale, wp.z);
    crown.castShadow = true;
    group.add(trunk, crown);
  };

  for (let x = 28; x <= 194; x += 18) {
    addTree(x, -490.5, rand() > 0.7, 0.94 + rand() * 0.18);
    addTree(x, -416.8, rand() > 0.65, 0.92 + rand() * 0.18);
  }
  for (let z = -480; z <= -422; z += 16) {
    addTree(198.8, z, rand() > 0.72, 0.95 + rand() * 0.16);
    addTree(24.5, z, rand() > 0.55, 0.94 + rand() * 0.18);
  }
  for (const [tx, tz] of [
    [148.5, -449.0],
    [155.5, -449.0],
    [30.5, -430.0],
    [30.5, -450.0],
    [77.6, -464.0],
    [131.7, -464.0],
  ]) {
    addTree(tx, tz, true, 0.98);
  }

  return group;
}
