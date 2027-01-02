import * as THREE from 'three';

const cpTexCache = new Map();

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

function pointInLocalPoly(px, pz, localPoly) {
  let inside = false;
  for (let i = 0, j = localPoly.length - 1; i < localPoly.length; j = i++) {
    const xi = localPoly[i][0];
    const zi = localPoly[i][1];
    const xj = localPoly[j][0];
    const zj = localPoly[j][1];
    const hit = zi > pz !== zj > pz && px < ((xj - xi) * (pz - zi)) / (zj - zi + 1e-12) + xi;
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

// Exact OSM-extracted pLocal polygons for Songdo Central Park seawater canal, islands, and ponds
const CANAL_OUTER_LOCAL = [
  [-701.7, -359.9], [-715.1, -381.0], [-713.8, -386.2], [-726.2, -390.0], [-737.0, -399.5],
  [-745.6, -429.6], [-772.7, -465.8], [-777.9, -515.3], [-800.4, -555.5], [-790.1, -609.7],
  [-791.0, -621.1], [-811.6, -665.8], [-808.3, -677.7], [-797.1, -687.4], [-779.1, -684.5],
  [-782.7, -688.8], [-777.9, -690.8], [-777.7, -687.1], [-771.6, -688.0], [-769.5, -681.6],
  [-760.2, -685.2], [-735.8, -706.3], [-736.4, -710.8], [-738.8, -715.1], [-752.2, -716.6],
  [-772.8, -707.3], [-788.4, -708.5], [-800.4, -722.8], [-798.1, -745.8], [-802.6, -753.3],
  [-807.8, -755.0], [-821.0, -751.4], [-829.1, -756.3], [-826.6, -758.4], [-828.6, -770.7],
  [-812.3, -798.1], [-806.0, -820.6], [-802.7, -999.5], [-748.2, -1032.4], [-747.2, -1041.1],
  [-754.0, -1049.8], [-754.9, -1061.8], [-748.7, -1067.2], [-744.5, -1205.0], [-752.9, -1212.0],
  [-754.8, -1209.8], [-790.7, -1243.6], [-965.0, -1385.1], [-962.5, -1390.0], [-1267.9, -1638.5],
  [-1295.7, -1621.0], [-1101.9, -1453.8], [-1093.4, -1469.1], [-887.8, -1301.9], [-891.9, -1293.6],
  [-799.5, -1215.0], [-787.3, -1199.2], [-784.0, -1182.8], [-786.4, -1153.9], [-777.7, -1121.0],
  [-788.3, -1090.0], [-787.7, -1067.2], [-793.8, -1055.8], [-828.1, -1026.8], [-830.1, -996.7],
  [-842.7, -970.8], [-832.4, -933.5], [-834.8, -916.5], [-844.1, -897.0], [-836.2, -870.7],
  [-836.9, -845.7], [-846.7, -830.0], [-875.2, -811.8], [-867.1, -801.6], [-850.5, -811.9],
  [-844.3, -804.0], [-896.8, -716.3], [-866.8, -640.3], [-840.9, -605.8], [-832.5, -547.4],
  [-813.2, -509.2], [-800.9, -463.4], [-783.3, -435.2], [-774.7, -414.5], [-767.7, -388.0],
  [-767.6, -362.1], [-764.4, -359.4], [-701.7, -359.9],
];

const RABBIT_ISLAND_LOCAL = [
  [-816.7, -746.1], [-826.6, -744.9], [-829.2, -742.6], [-828.8, -738.0], [-813.7, -727.5],
  [-807.6, -726.1], [-804.5, -730.4], [-805.6, -736.9], [-809.7, -738.7], [-812.3, -737.5],
  [-813.8, -744.5], [-816.7, -746.1],
];

const EAST_ISLET_LOCAL = [
  [-752.3, -707.2], [-753.0, -701.4], [-763.2, -691.5], [-777.4, -694.0], [-785.0, -692.8],
  [-787.8, -695.4], [-787.0, -699.0], [-782.2, -702.4], [-775.9, -700.2], [-772.7, -704.8],
  [-770.2, -706.0], [-769.4, -703.5], [-767.3, -706.7], [-758.7, -702.4], [-760.6, -705.4],
  [-758.5, -708.0], [-755.7, -709.7], [-752.3, -707.2],
];

const TRIBOWL_POND_LOCAL = [
  [-854.4, -1247.7], [-888.4, -1159.8], [-940.6, -1164.1], [-905.3, -1255.3], [-854.4, -1247.7],
];

const POND_EAST_LOCAL = [
  [-703.9, -734.8], [-708.8, -738.0], [-715.1, -735.8], [-721.9, -720.1], [-727.2, -716.2],
  [-732.4, -715.8], [-731.2, -706.7], [-712.1, -709.4], [-701.4, -715.9], [-699.8, -726.1],
  [-703.9, -734.8],
];

const POND_NORTH_LOCAL = [
  [-627.2, -867.9], [-631.7, -867.8], [-632.9, -857.0], [-643.7, -832.5], [-645.5, -819.7],
  [-643.1, -807.3], [-631.8, -788.6], [-630.2, -776.9], [-624.1, -776.8], [-627.2, -867.9],
];

const HANOK_WAY_IDS = new Set([
  1035501462, 1035501463, 1035501464, 1035501467, 1035501468, 1035501469,
  1035501470, 1035501471, 1035501473, 1035501474, 1035501475, 1035501476,
  376801783, 1035502594, 1035502595,
]);

const GAZEBO_WAY_IDS = new Set([1035923417, 1035923418, 1036686695]);

export function isCentralParkBuilding(wayId, pLocal) {
  if (
    wayId === 313555557 || // 트라이보울
    wayId === 314426413 || // 이스트 보트 하우스
    wayId === 1035566753 || // 웨스트 보트 하우스
    wayId === 1035289826 || // 국립세계문자박물관
    wayId === 1035508064 || // 인천도시역사관
    wayId === 1035567590 || // 인천종합관광안내소
    wayId === 1035567591 || // 센트럴파크 안내소
    wayId === 377647916 || // 인천시설관리공단
    HANOK_WAY_IDS.has(wayId) ||
    GAZEBO_WAY_IDS.has(wayId)
  ) {
    return true;
  }
  // Small park utility/restroom buildings inside Central Park core
  if (pLocal.x >= -990 && pLocal.x <= -605 && pLocal.z >= -1260 && pLocal.z <= -335) {
    return true;
  }
  return false;
}

function getWaterTexture() {
  if (cpTexCache.has('water')) return cpTexCache.get('water');
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1f6473';
  ctx.fillRect(0, 0, 512, 512);
  // Subtle shimmering water ripples
  for (let i = 0; i < 160; i += 1) {
    const x = (i * 97) % 512;
    const y = (i * 53) % 512;
    const w = 22 + (i % 38);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(148, 215, 232, 0.16)' : 'rgba(14, 58, 72, 0.18)';
    ctx.fillRect(x, y, w, 3);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  cpTexCache.set('water', tex);
  return tex;
}

function getHanokWallTexture() {
  if (cpTexCache.has('hanok-wall')) return cpTexCache.get('hanok-wall');
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  // Warm plaster & dark pine timber frame
  ctx.fillStyle = '#e7dfd1';
  ctx.fillRect(0, 0, 512, 256);
  // Granite stone plinth at bottom
  ctx.fillStyle = '#8b9096';
  ctx.fillRect(0, 212, 512, 44);
  // Upper dark wood lintel beam
  ctx.fillStyle = '#573c28';
  ctx.fillRect(0, 0, 512, 26);
  const bays = 4;
  const bayW = 512 / bays;
  for (let b = 0; b < bays; b += 1) {
    const bx = b * bayW;
    // Vertical timber columns
    ctx.fillStyle = '#573c28';
    ctx.fillRect(bx, 0, 12, 212);
    // Traditional wooden lattice door/window (한옥 창호)
    ctx.fillStyle = '#d9cbb3';
    ctx.fillRect(bx + 24, 42, bayW - 48, 152);
    ctx.strokeStyle = '#684932';
    ctx.lineWidth = 3;
    ctx.strokeRect(bx + 24, 42, bayW - 48, 152);
    for (let lx = bx + 44; lx < bx + bayW - 24; lx += 20) {
      ctx.beginPath();
      ctx.moveTo(lx, 42);
      ctx.lineTo(lx, 194);
      ctx.stroke();
    }
    for (let ly = 64; ly < 194; ly += 22) {
      ctx.beginPath();
      ctx.moveTo(bx + 24, ly);
      ctx.lineTo(bx + bayW - 24, ly);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  cpTexCache.set('hanok-wall', tex);
  return tex;
}

function getMuseumPagesTexture() {
  if (cpTexCache.has('museum-pages')) return cpTexCache.get('museum-pages');
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  // Pure sculptural white concrete "Pages" facade (국립세계문자박물관)
  ctx.fillStyle = '#f1f3f5';
  ctx.fillRect(0, 0, 1024, 512);
  // Flowing recessed blue-gray glass ribbon bands
  ctx.fillStyle = '#33576b';
  ctx.fillRect(0, 125, 1024, 110);
  ctx.fillRect(0, 345, 1024, 125);
  ctx.fillStyle = 'rgba(205, 234, 250, 0.24)';
  for (let x = 0; x < 1024; x += 64) {
    ctx.fillRect(x + 4, 128, 28, 104);
    ctx.fillRect(x + 4, 348, 28, 118);
    ctx.fillStyle = '#e2e6ea';
    ctx.fillRect(x, 125, 4, 110);
    ctx.fillRect(x, 345, 4, 125);
    ctx.fillStyle = 'rgba(205, 234, 250, 0.24)';
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  cpTexCache.set('museum-pages', tex);
  return tex;
}

function getBoathouseTexture() {
  if (cpTexCache.has('boathouse')) return cpTexCache.get('boathouse');
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#dce2e8';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#2d4d61';
  ctx.fillRect(0, 44, 512, 186);
  ctx.fillStyle = 'rgba(205, 235, 252, 0.25)';
  for (let x = 0; x < 512; x += 64) {
    ctx.fillRect(x + 6, 48, 26, 178);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(x, 44, 5, 186);
    ctx.fillStyle = 'rgba(205, 235, 252, 0.25)';
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  cpTexCache.set('boathouse', tex);
  return tex;
}

function buildExtrudedWithOptionalHippedRoof(pts, cx, cz, wallH, wallMat, roofHex, hippedRoofH = 0, name = 'CPBldg') {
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
    const u0 = s / 16;
    s += segLen;
    const u1 = s / 16;
    pos.push(p0.x, 0, p0.z, p1.x, 0, p1.z, p1.x, wallH, p1.z, p0.x, wallH, p0.z);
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

  if (hippedRoofH > 0) {
    // Traditional overhanging Korean giwa hipped roof (기와 지붕)
    const eavePts = cleanPts.map((p) => ({
      x: cx + (p.x - cx) * 1.12,
      z: cz + (p.z - cz) * 1.12,
    }));
    const ridgePts = cleanPts.map((p) => ({
      x: cx + (p.x - cx) * 0.24,
      z: cz + (p.z - cz) * 0.24,
    }));
    const rPos = [];
    const rIdx = [];
    let rv = 0;
    const eaveY = wallH - 0.15;
    const ridgeY = wallH + hippedRoofH;
    for (let i = 0; i < eavePts.length - 1; i += 1) {
      const e0 = eavePts[i];
      const e1 = eavePts[i + 1];
      const r0 = ridgePts[i];
      const r1 = ridgePts[i + 1];
      rPos.push(e0.x, eaveY, e0.z, e1.x, eaveY, e1.z, r1.x, ridgeY, r1.z, r0.x, ridgeY, r0.z);
      rIdx.push(rv, rv + 1, rv + 2, rv, rv + 2, rv + 3);
      rv += 4;
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
    rGeo.setIndex(rIdx);
    rGeo.computeVertexNormals();
    const roofMat = new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.78, side: THREE.DoubleSide });
    const slope = new THREE.Mesh(rGeo, roofMat);
    slope.castShadow = true;
    slope.receiveShadow = true;
    g.add(slope);

    const capShape = new THREE.Shape();
    ridgePts.forEach((p, i) => {
      if (i === 0) capShape.moveTo(p.x, -p.z);
      else capShape.lineTo(p.x, -p.z);
    });
    capShape.closePath();
    const cap = new THREE.Mesh(new THREE.ShapeGeometry(capShape), roofMat);
    cap.rotation.x = -Math.PI / 2;
    cap.position.y = ridgeY + 0.02;
    g.add(cap);
  } else {
    const shape = new THREE.Shape();
    cleanPts.forEach((p, i) => {
      if (i === 0) shape.moveTo(p.x, -p.z);
      else shape.lineTo(p.x, -p.z);
    });
    shape.closePath();
    const roof = new THREE.Mesh(
      new THREE.ShapeGeometry(shape),
      new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.85 }),
    );
    roof.rotation.x = -Math.PI / 2;
    roof.position.y = wallH + 0.04;
    roof.receiveShadow = true;
    g.add(roof);
  }

  return g;
}

/**
 * Builds iconic Songdo Central Park buildings from their OSM footprints:
 * - 트라이보울 (3 inverted brushed-aluminum sculptural bowls)
 * - 국립세계문자박물관 (white "Pages" sculptural architecture)
 * - 송도 한옥마을 · 경원재 앰배서더 (traditional Korean giwa hipped roofs + timber lattice walls)
 * - 이스트/웨스트 보트하우스, 전통 정자(송하정·청명정·명경정), 인천도시역사관
 */
export function buildCentralParkBuildingFromFootprint(pts, cx, cz, wayId, pLocal, tags, parcelLocalToWorld) {
  const group = new THREE.Group();
  const wOrigin = parcelLocalToWorld(0, 0);
  const wPlusX = parcelLocalToWorld(10, 0);
  const parcelYaw = Math.atan2(-(wPlusX.z - wOrigin.z), wPlusX.x - wOrigin.x);

  // 1. 트라이보울 (Tri-bowl, way/313555557) — 3 inverted metallic silver bowls floating above water
  if (wayId === 313555557) {
    group.name = 'CentralPark-TriBowl';
    const metalMat = new THREE.MeshStandardMaterial({
      color: '#cfd6df',
      roughness: 0.28,
      metalness: 0.65,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#325a70',
      roughness: 0.2,
      metalness: 0.4,
    });
    const roofMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.6 });

    const bowls = [
      { dx: -15, dz: -12, rTop: 18.5, rBot: 6.5, h: 16.5 },
      { dx: 16, dz: -10, rTop: 16.5, rBot: 5.8, h: 15.0 },
      { dx: 2, dz: 16, rTop: 17.5, rBot: 6.2, h: 15.8 },
    ];
    for (const b of bowls) {
      const wp = parcelLocalToWorld(pLocal.x + b.dx, pLocal.z + b.dz);
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(b.rTop, b.rBot, b.h, 28), metalMat);
      cone.position.set(wp.x, b.h * 0.5 + 1.2, wp.z);
      cone.castShadow = true;
      cone.receiveShadow = true;
      group.add(cone);

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(b.rTop * 0.94, b.rTop * 0.94, 0.4, 28), roofMat);
      cap.position.set(wp.x, b.h + 1.3, wp.z);
      group.add(cap);

      const baseGlass = new THREE.Mesh(new THREE.CylinderGeometry(b.rBot * 0.92, b.rBot * 0.85, 2.2, 20), glassMat);
      baseGlass.position.set(wp.x, 1.1, wp.z);
      group.add(baseGlass);
    }
    return { group, heightM: 18.0, floors: 3, name: '트라이보울 (Tri-bowl)' };
  }

  // 2. 국립세계문자박물관 (National Museum of World Writing Systems, way/1035289826)
  if (wayId === 1035289826) {
    group.name = 'CentralPark-WritingMuseum';
    const mat = new THREE.MeshStandardMaterial({
      map: getMuseumPagesTexture(),
      roughness: 0.45,
      metalness: 0.14,
      side: THREE.DoubleSide,
    });
    const wallH = 14.5;
    group.add(buildExtrudedWithOptionalHippedRoof(pts, cx, cz, wallH, mat, '#eef1f4', 0, 'WritingMuseum-Pages'));
    // Sculptural white stepped upper exhibition gallery & rooftop green terrace
    const wp = parcelLocalToWorld(pLocal.x, pLocal.z);
    const upper = new THREE.Mesh(
      new THREE.BoxGeometry(58, 4.2, 76),
      new THREE.MeshStandardMaterial({ color: '#f4f6f8', roughness: 0.5 }),
    );
    upper.position.set(wp.x, wallH + 2.1, wp.z);
    upper.rotation.y = parcelYaw;
    upper.castShadow = true;
    group.add(upper);
    return { group, heightM: 18.7, floors: 3, name: '국립세계문자박물관' };
  }

  // 3. 송도 한옥마을 · 경원재 앰배서더 (12 hotel wings + Hollys + hanok dining)
  if (HANOK_WAY_IDS.has(wayId)) {
    const isTwoStory = wayId === 1035502594 || wayId === 1035502595 || wayId === 376801783;
    const wallH = isTwoStory ? 6.8 : 4.6;
    const roofH = isTwoStory ? 3.4 : 2.8;
    const mat = new THREE.MeshStandardMaterial({
      map: getHanokWallTexture(),
      roughness: 0.75,
      side: THREE.DoubleSide,
    });
    group.add(buildExtrudedWithOptionalHippedRoof(pts, cx, cz, wallH, mat, '#2d3238', roofH, `Hanok-${wayId}`));
    const label = wayId === 376801783 ? '할리스 한옥마을점' : isTwoStory ? '송도 한옥마을 상가' : '경원재 앰배서더 한옥호텔';
    return { group, heightM: wallH + roofH, floors: isTwoStory ? 2 : 1, name: label };
  }

  // 4. 전통 정자 (송하정, 청명정, 명경정)
  if (GAZEBO_WAY_IDS.has(wayId)) {
    const label = tags?.name || '전통 정자';
    const woodMat = new THREE.MeshStandardMaterial({ color: '#6b4226', roughness: 0.8 });
    const tileMat = new THREE.MeshStandardMaterial({ color: '#2b3036', roughness: 0.76 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.0, 0.9, 6), new THREE.MeshStandardMaterial({ color: '#9ca3af', roughness: 0.88 }));
    base.position.set(cx, 0.45, cz);
    group.add(base);
    for (let i = 0; i < 6; i += 1) {
      const ang = (i * Math.PI) / 3;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 3.2, 8), woodMat);
      col.position.set(cx + Math.cos(ang) * 2.8, 2.5, cz + Math.sin(ang) * 2.8);
      col.castShadow = true;
      group.add(col);
    }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.8, 2.6, 6), tileMat);
    roof.position.set(cx, 5.2, cz);
    roof.castShadow = true;
    group.add(roof);
    return { group, heightM: 6.5, floors: 1, name: label };
  }

  // 5. 이스트 / 웨스트 보트하우스
  if (wayId === 314426413 || wayId === 1035566753) {
    const label = wayId === 314426413 ? '이스트 보트 하우스' : '웨스트 보트 하우스';
    const mat = new THREE.MeshStandardMaterial({
      map: getBoathouseTexture(),
      roughness: 0.35,
      metalness: 0.25,
      side: THREE.DoubleSide,
    });
    group.add(buildExtrudedWithOptionalHippedRoof(pts, cx, cz, 6.2, mat, '#e2e8f0', 1.4, label));
    return { group, heightM: 7.6, floors: 2, name: label };
  }

  // 6. 인천도시역사관 / 안내소 / 공원 부속시설
  const isHistory = wayId === 1035508064;
  const wallH = isHistory ? 14.0 : 5.8;
  const mat = new THREE.MeshStandardMaterial({
    map: isHistory ? getMuseumPagesTexture() : getBoathouseTexture(),
    roughness: 0.5,
    side: THREE.DoubleSide,
  });
  group.add(buildExtrudedWithOptionalHippedRoof(pts, cx, cz, wallH, mat, '#cfd5dc', 0, tags?.name || '센트럴파크 시설'));
  return { group, heightM: wallH, floors: isHistory ? 3 : 1, name: tags?.name || '센트럴파크 부속시설' };
}

/**
 * Builds the full Songdo Central Park landscape:
 * - Rolling park lawn zones (테라스정원, 산책정원, 잔디광장, 초지원, 선셋정원)
 * - Exact 1.8km seawater canal polygon + stone embankments + 2 islands (토끼섬, 소섬) + reflecting pools
 * - 3 pedestrian bridges (스트롤링가든 브릿지, 게일브릿지, GCF브릿지)
 * - East & West boat docks + colorful floating moonboats / water taxi
 * - UN Plaza, Deer Park (꽃사슴정원), and ~280 instanced park trees
 */
export function buildCentralParkLandscape({ parcelLocalToWorld, buildingFootprints }) {
  const group = new THREE.Group();
  group.name = 'SongdoCentralParkLandscape';

  const toWorld = (px, pz) => parcelLocalToWorld(px, pz);
  const wOrigin = toWorld(0, 0);
  const wPlusX = toWorld(10, 0);
  const parcelYaw = Math.atan2(-(wPlusX.z - wOrigin.z), wPlusX.x - wOrigin.x);

  const makePolygonMesh = (localPts, y, mat, extrudeH = 0) => {
    const shape = new THREE.Shape();
    localPts.forEach(([lx, lz], i) => {
      const wp = toWorld(lx, lz);
      if (i === 0) shape.moveTo(wp.x, -wp.z);
      else shape.lineTo(wp.x, -wp.z);
    });
    shape.closePath();
    const geo = extrudeH > 0
      ? new THREE.ExtrudeGeometry(shape, { depth: extrudeH, bevelEnabled: false })
      : new THREE.ShapeGeometry(shape);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = y;
    mesh.receiveShadow = true;
    return mesh;
  };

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

  // 1. Lush park lawn base zones covering Songdo Central Park
  const parkLawnMat = new THREE.MeshStandardMaterial({
    color: '#46743f',
    roughness: 0.94,
    polygonOffset: true,
    polygonOffsetFactor: 3,
    polygonOffsetUnits: 3,
  });
  const brightLawnMat = new THREE.MeshStandardMaterial({
    color: '#568848',
    roughness: 0.92,
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 2,
  });
  const plazaMat = new THREE.MeshStandardMaterial({ color: '#c4bfb6', roughness: 0.88 });

  // Main Central Park green turf corridor (from 컨벤시아대로 SE to 아트센터대로 NW)
  const parkOuterLocal = [
    [-608, -335], [-925, -338], [-975, -605], [-998, -960], [-995, -1260],
    [-1298, -1635], [-1250, -1660], [-875, -1330], [-610, -1250], [-602, -620], [-608, -335],
  ];
  group.add(makePolygonMesh(parkOuterLocal, 0.02, parkLawnMat));

  // Highlighted lawn plazas (잔디광장, 초지원, 테라스정원)
  placeBox(-695, -885, 130, 170, 0.08, 0.05, brightLawnMat); // 잔디광장
  placeBox(-885, -985, 85, 130, 0.08, 0.05, brightLawnMat);  // 초지원
  placeBox(-835, -450, 95, 130, 0.08, 0.05, brightLawnMat);  // 테라스정원

  // 2. Exact 1.8km Seawater Canal + Stone Embankment + Reflecting Pools
  const waterMat = new THREE.MeshStandardMaterial({
    map: getWaterTexture(),
    color: '#257c8e',
    roughness: 0.16,
    metalness: 0.28,
  });
  const pondMat = new THREE.MeshStandardMaterial({
    color: '#2a8599',
    roughness: 0.18,
    metalness: 0.24,
  });
  group.add(makePolygonMesh(CANAL_OUTER_LOCAL, 0.09, waterMat));
  group.add(makePolygonMesh(TRIBOWL_POND_LOCAL, 0.09, pondMat));
  group.add(makePolygonMesh(POND_EAST_LOCAL, 0.08, pondMat));
  group.add(makePolygonMesh(POND_NORTH_LOCAL, 0.08, pondMat));

  // 3. Canal Islands rising above water (토끼섬 & 동측 소섬)
  const islandMat = new THREE.MeshStandardMaterial({ color: '#4d7c43', roughness: 0.9 });
  group.add(makePolygonMesh(RABBIT_ISLAND_LOCAL, 0.09, islandMat, 0.45));
  group.add(makePolygonMesh(EAST_ISLET_LOCAL, 0.09, islandMat, 0.38));
  // Cute wooden rabbit hutch on 토끼섬
  placeBox(-816, -736, 3.6, 2.8, 1.8, 1.4, new THREE.MeshStandardMaterial({ color: '#a07248', roughness: 0.85 }));

  // 4. Three Iconic Pedestrian Bridges spanning the Seawater Canal
  const bridgeDeckMat = new THREE.MeshStandardMaterial({ color: '#9c7853', roughness: 0.82 });
  const bridgeArchMat = new THREE.MeshStandardMaterial({ color: '#e5e9ee', roughness: 0.45, metalness: 0.35 });
  const bridges = [
    { x: -812, z: -546, len: 54, yawDeg: -18 }, // 스트롤링가든 브릿지
    { x: -818, z: -864, len: 60, yawDeg: -2 },  // 게일브릿지
    { x: -803, z: -1240, len: 42, yawDeg: 45 }, // GCF브릿지
  ];
  for (const br of bridges) {
    placeBox(br.x, br.z, br.len, 5.2, 0.55, 3.2, bridgeDeckMat, br.yawDeg);
    placeBox(br.x, br.z, br.len, 0.35, 1.35, 4.1, bridgeArchMat, br.yawDeg);
  }

  // 5. East & West Wooden Boat Docks + Colorful Floating Moonboats & Water Taxi
  const dockMat = new THREE.MeshStandardMaterial({ color: '#8a6644', roughness: 0.85 });
  placeBox(-736, -366, 28.0, 5.5, 0.4, 0.25, dockMat, 12); // 이스트 보트 선착장
  placeBox(-785, -1064, 22.0, 4.8, 0.4, 0.25, dockMat, -20); // 웨스트 보트 선착장

  const boatColors = ['#f8fafc', '#facc15', '#38bdf8', '#fb7185', '#a78bfa'];
  const boatSpots = [
    [-752, -415], [-770, -475], [-810, -585], [-842, -685],
    [-818, -815], [-816, -920], [-770, -1085], [-768, -1155],
  ];
  boatSpots.forEach(([bx, bz], i) => {
    const wp = toWorld(bx, bz);
    const boat = new THREE.Mesh(
      new THREE.CapsuleGeometry(1.1, 2.2, 4, 10),
      new THREE.MeshStandardMaterial({ color: boatColors[i % boatColors.length], roughness: 0.35 }),
    );
    boat.rotation.z = Math.PI / 2;
    boat.rotation.y = parcelYaw + (i * 0.6);
    boat.position.set(wp.x, 0.55, wp.z);
    boat.castShadow = true;
    group.add(boat);
  });

  // 6. UN Plaza & Deer Park (꽃사슴정원) & Hanok Village Valet Plaza
  const unPos = toWorld(-856, -758);
  const unDisc = new THREE.Mesh(new THREE.CylinderGeometry(18, 18, 0.16, 32), plazaMat);
  unDisc.position.set(unPos.x, 0.1, unPos.z);
  unDisc.receiveShadow = true;
  group.add(unDisc);

  // Deer park wooden fence enclosure (꽃사슴정원)
  const fenceMat = new THREE.MeshStandardMaterial({ color: '#8a6240', roughness: 0.88 });
  placeBox(-762, -660, 26.0, 0.25, 1.3, 0.68, fenceMat);
  placeBox(-762, -680, 26.0, 0.25, 1.3, 0.68, fenceMat);
  placeBox(-749, -670, 0.25, 20.0, 1.3, 0.68, fenceMat);
  placeBox(-775, -670, 0.25, 20.0, 1.3, 0.68, fenceMat);

  // Hanok village paved plaza
  placeBox(-930, -760, 44.0, 150.0, 0.08, 0.055, plazaMat);

  // 7. Instanced Park Woodland Trees (~280 trees avoiding canal, ponds & buildings)
  const isInsideBuilding = (wx, wz) => {
    for (const poly of buildingFootprints || []) {
      if (pointInPolyXZ(wx, wz, poly)) return true;
    }
    return false;
  };

  const rand = seededRand(402701);
  const treeCoords = [];
  for (let i = 0; i < 420; i += 1) {
    const px = -975 + rand() * 365;
    const pz = -1245 + rand() * 895;
    if (pointInLocalPoly(px, pz, CANAL_OUTER_LOCAL)) {
      // Allow trees on Rabbit Island & East Islet
      if (!pointInLocalPoly(px, pz, RABBIT_ISLAND_LOCAL) && !pointInLocalPoly(px, pz, EAST_ISLET_LOCAL)) {
        continue;
      }
    }
    if (pointInLocalPoly(px, pz, TRIBOWL_POND_LOCAL) || pointInLocalPoly(px, pz, POND_EAST_LOCAL) || pointInLocalPoly(px, pz, POND_NORTH_LOCAL)) {
      continue;
    }
    // Keep open lawn center of 잔디광장 airy
    if (px > -735 && px < -655 && pz > -935 && pz < -835 && rand() > 0.18) continue;
    const wp = toWorld(px, pz);
    if (isInsideBuilding(wp.x, wp.z)) continue;
    treeCoords.push({
      x: wp.x,
      z: wp.z,
      scale: 0.85 + rand() * 0.45,
      isPine: rand() > 0.48,
      tone: rand(),
    });
    if (treeCoords.length >= 280) break;
  }

  // Add guaranteed pine trees on 토끼섬
  for (const [tx, tz] of [[-820, -740], [-812, -733], [-823, -739], [-768, -698], [-776, -697]]) {
    const wp = toWorld(tx, tz);
    treeCoords.push({ x: wp.x, z: wp.z, scale: 0.95, isPine: true, tone: 0.4 });
  }

  if (treeCoords.length > 0) {
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.26, 2.6, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#5b4332', roughness: 0.92 });
    const leafGeo = new THREE.DodecahedronGeometry(2.15, 1);
    const leafMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
    const crowns = new THREE.InstancedMesh(leafGeo, leafMat, treeCoords.length);
    crowns.castShadow = true;
    crowns.receiveShadow = true;

    treeCoords.forEach((t, i) => {
      dummy.rotation.set(0, t.tone * Math.PI * 2, 0);
      dummy.scale.set(t.scale, t.scale, t.scale);
      dummy.position.set(t.x, 1.3 * t.scale, t.z);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, 3.8 * t.scale, t.z);
      dummy.scale.set(t.scale * (t.isPine ? 0.88 : 1.15), t.scale * (t.isPine ? 1.35 : 0.95), t.scale * (t.isPine ? 0.88 : 1.15));
      dummy.updateMatrix();
      crowns.setMatrixAt(i, dummy.matrix);

      col.setHSL(t.isPine ? 0.33 : 0.28 + (t.tone - 0.5) * 0.05, 0.38, t.isPine ? 0.22 + t.tone * 0.06 : 0.28 + t.tone * 0.09);
      crowns.setColorAt(i, col);
    });
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    group.add(trunks, crowns);
  }

  return group;
}
