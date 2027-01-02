import * as THREE from 'three';

const aaa034TexCache = new Map();
let aaa034PromenadeTexCache = null;
let aaa034MallSpineTexCache = null;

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
 * 2026-08 Kakao Skyview & Roadview verified specs for AAA034:
 * 송도 하늘채 아이비원 (컨벤시아대로42번길 21, 송도동 20-4 외 7필지, 2024년 7월 준공, 10F, 8개동 101~108동, 336세대)
 * - 1F~2F: 뉴욕풍 다크차콜 석재·타공루버 그랜드 스트리트몰 (160실, 140m 스트리트 상가)
 * - 3F~10F: 화이트·오프화이트 콘크리트 + 다크슬레이트 수직 프레임 주거동 (최상층 다락/옥탑 특화)
 */
const IVYONE_DONG_MAP = {
  1533534895: '101',
  1533534893: '102',
  1533534896: '103',
  1533534894: '104',
  1533534899: '105',
  1533534897: '106',
  1533534898: '107',
  1533534900: '108',
};

const IVYONE_PODIUM_H = 9.0;
const IVYONE_WALL_H = 37.0;

function createIvyOnePodiumTexture() {
  const key = 'ivyone-podium';
  if (aaa034TexCache.has(key)) return aaa034TexCache.get(key);

  const wPx = 1024;
  const hPx = 384;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // New York industrial-modern dark charcoal stone frame (verified on 2026-08 Roadview)
  ctx.fillStyle = '#4a4e54';
  ctx.fillRect(0, 0, wPx, hPx);

  // Top 3F clear glass terrace trim
  ctx.fillStyle = '#a5d4e6';
  ctx.fillRect(0, 0, wPx, 12);
  ctx.fillStyle = '#383c42';
  ctx.fillRect(0, 12, wPx, 8);

  const bays = 6;
  const bayW = wPx / bays;
  for (let b = 0; b < bays; b += 1) {
    const bx = b * bayW;
    // Signature perforated louver spandrel panel at top of 2F frame
    ctx.fillStyle = '#62666d';
    ctx.fillRect(bx + 12, 26, bayW - 24, 54);
    ctx.fillStyle = '#3c4047';
    for (let px = bx + 18; px < bx + bayW - 18; px += 10) {
      for (let py = 32; py < 76; py += 10) {
        ctx.fillRect(px, py, 4, 4);
      }
    }

    // Tall 2-story dark-framed street-mall storefront glass
    ctx.fillStyle = '#1b242c';
    ctx.fillRect(bx + 12, 86, bayW - 24, hPx - 96);
    ctx.fillStyle = 'rgba(186, 226, 246, 0.16)';
    ctx.fillRect(bx + 16, 92, (bayW - 32) * 0.45, hPx - 108);

    // Mid-height black horizontal mullion separating 1F & 2F
    ctx.fillStyle = '#2d333b';
    ctx.fillRect(bx + 12, 222, bayW - 24, 14);
  }

  // Subtle street-mall branding & leasing signs
  drawSign(ctx, 22, 224, 290, 24, '#1e293b', '#f8fafc', 'IVY ONE  그랜드 스트리트몰', 13);
  drawSign(ctx, 360, 224, 280, 24, '#7f1d1d', '#fef2f2', '송도 하늘채 아이비원 상가', 13);
  drawSign(ctx, 690, 224, 300, 24, '#0f172a', '#e2e8f0', '카페 · 학원 · 클리닉 · F&B', 13);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa034TexCache.set(key, tex);
  return tex;
}

function createIvyOneTowerFrontTexture() {
  const key = 'ivyone-tower-front';
  if (aaa034TexCache.has(key)) return aaa034TexCache.get(key);

  const wPx = 1024;
  const hPx = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Crisp bright off-white concrete (verified on 2026-08 Roadview)
  ctx.fillStyle = '#eceff2';
  ctx.fillRect(0, 0, wPx, hPx);

  const floors = 8; // 10F..3F
  const floorH = hPx / floors;
  const bays = 8;
  const bayW = wPx / bays;

  // Vertical dark charcoal architectural core stripes
  ctx.fillStyle = '#333d4a';
  ctx.fillRect(bayW * 3 - 6, 0, 12, hPx);
  ctx.fillRect(bayW * 5 - 6, 0, 12, hPx);

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    ctx.fillStyle = '#dfe4e8';
    ctx.fillRect(0, y, wPx, floorH * 0.16);
    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      ctx.fillStyle = '#24303c';
      ctx.fillRect(bx + 12, y + floorH * 0.22, bayW - 24, floorH * 0.6);
      ctx.fillStyle = (f + b) % 3 === 0 ? '#506b80' : '#3a5163';
      ctx.fillRect(bx + 16, y + floorH * 0.26, bayW - 32, floorH * 0.5);
      ctx.fillStyle = 'rgba(226, 232, 240, 0.28)';
      ctx.fillRect(bx + 16, y + floorH * 0.6, bayW - 32, floorH * 0.16);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa034TexCache.set(key, tex);
  return tex;
}

function createIvyOneSideTexture(dongLabel = '101') {
  const key = `ivyone-side-${dongLabel}`;
  if (aaa034TexCache.has(key)) return aaa034TexCache.get(key);

  const wPx = 512;
  const hPx = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#eceff2';
  ctx.fillRect(0, 0, wPx, hPx);

  // Dark charcoal vertical edge frame
  ctx.fillStyle = '#333d4a';
  ctx.fillRect(0, 0, wPx * 0.18, hPx);

  const floors = 8;
  const floorH = hPx / floors;
  ctx.fillStyle = 'rgba(100, 116, 139, 0.2)';
  for (let f = 1; f < floors; f += 1) {
    ctx.fillRect(0, f * floorH, wPx, 3);
  }

  ctx.fillStyle = '#1e3a8a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 28px "Malgun Gothic", sans-serif';
  ctx.fillText('하늘채 아이비원', wPx * 0.58, hPx * 0.14);
  ctx.fillStyle = '#475569';
  ctx.font = 'bold 20px "Malgun Gothic", sans-serif';
  ctx.fillText('KANULCHE IVY ONE', wPx * 0.58, hPx * 0.2);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 58px "Malgun Gothic", sans-serif';
  ctx.fillText(dongLabel, wPx * 0.58, hPx * 0.29);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  aaa034TexCache.set(key, tex);
  return tex;
}

function getAAA034PromenadeTexture() {
  if (aaa034PromenadeTexCache) return aaa034PromenadeTexCache;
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
  aaa034PromenadeTexCache = tex;
  return tex;
}

function getAAA034MallSpineTexture() {
  if (aaa034MallSpineTexCache) return aaa034MallSpineTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#c8c2b8';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#9aa0a8';
  ctx.fillRect(108, 0, 40, 256);
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.24)';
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
  tex.repeat.set(2, 16);
  aaa034MallSpineTexCache = tex;
  return tex;
}

function buildAptFromFootprint(pts, yMin, yMax, frontMat, sideMat, roofHex, name) {
  const g = new THREE.Group();
  g.name = name;
  const cleanPts = ensureOutwardWindingXZ(pts);

  const frontPos = [];
  const frontUvs = [];
  const frontIdx = [];
  let fv = 0;

  const sidePos = [];
  const sideUvs = [];
  const sideIdx = [];
  let sv = 0;

  let s = 0;
  for (let i = 0; i < cleanPts.length - 1; i += 1) {
    const p0 = cleanPts[i];
    const p1 = cleanPts[i + 1];
    const segLen = Math.hypot(p1.x - p0.x, p1.z - p0.z);
    if (segLen < 0.2) continue;

    if (segLen <= 16.0) {
      sidePos.push(p0.x, yMin, p0.z, p1.x, yMin, p1.z, p1.x, yMax, p1.z, p0.x, yMax, p0.z);
      sideUvs.push(0, 0, 1, 0, 1, 1, 0, 1);
      sideIdx.push(sv, sv + 1, sv + 2, sv, sv + 2, sv + 3);
      sv += 4;
    } else {
      const u0 = s / 32;
      s += segLen;
      const u1 = s / 32;
      frontPos.push(p0.x, yMin, p0.z, p1.x, yMin, p1.z, p1.x, yMax, p1.z, p0.x, yMax, p0.z);
      frontUvs.push(u0, 0, u1, 0, u1, 1, u0, 1);
      frontIdx.push(fv, fv + 1, fv + 2, fv, fv + 2, fv + 3);
      fv += 4;
    }
  }

  if (frontPos.length > 0) {
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.Float32BufferAttribute(frontPos, 3));
    fg.setAttribute('uv', new THREE.Float32BufferAttribute(frontUvs, 2));
    fg.setIndex(frontIdx);
    fg.computeVertexNormals();
    const fm = new THREE.Mesh(fg, frontMat);
    fm.castShadow = true;
    fm.receiveShadow = true;
    g.add(fm);
  }

  if (sidePos.length > 0) {
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sidePos, 3));
    sg.setAttribute('uv', new THREE.Float32BufferAttribute(sideUvs, 2));
    sg.setIndex(sideIdx);
    sg.computeVertexNormals();
    const sm = new THREE.Mesh(sg, sideMat);
    sm.castShadow = true;
    sm.receiveShadow = true;
    g.add(sm);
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
 * Builds custom AAA034 송도 하늘채 아이비원 residential towers (101~108동, 10F)
 * atop the 2F dark-charcoal New York grand street-mall podium.
 */
export function buildAAA034BuildingFromFootprint(pts, cx, cz, wayId, pLocal, parcelLocalToWorld) {
  const dong = IVYONE_DONG_MAP[wayId] || (pLocal.x < 366 ? '103' : '104');
  const name = `송도 하늘채 아이비원 ${dong}동`;
  const group = new THREE.Group();
  group.name = `OsmAAA034-${dong}`;

  const wOrigin = parcelLocalToWorld(0, 0);
  const wPlusX = parcelLocalToWorld(10, 0);
  const parcelYaw = Math.atan2(-(wPlusX.z - wOrigin.z), wPlusX.x - wOrigin.x);

  const podiumMat = new THREE.MeshStandardMaterial({
    map: createIvyOnePodiumTexture(),
    roughness: 0.56,
    side: THREE.DoubleSide,
  });
  const frontMat = new THREE.MeshStandardMaterial({
    map: createIvyOneTowerFrontTexture(),
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  const sideMat = new THREE.MeshStandardMaterial({
    map: createIvyOneSideTexture(dong),
    roughness: 0.72,
    side: THREE.DoubleSide,
  });

  // 1F-2F commercial street-mall base + 3F-10F residential slab
  group.add(buildAptFromFootprint(pts, 0, IVYONE_PODIUM_H, podiumMat, podiumMat, '#c5cbd2', `${name}-Podium`));
  group.add(buildAptFromFootprint(pts, IVYONE_PODIUM_H, IVYONE_WALL_H, frontMat, sideMat, '#d8dce0', `${name}-Tower`));

  // Rooftop mechanical/duplex attic penthouse
  const ph = new THREE.Mesh(
    new THREE.BoxGeometry(9.5, 2.8, 6.2),
    new THREE.MeshStandardMaterial({ color: '#cfd5dc', roughness: 0.78 }),
  );
  ph.position.set(cx, IVYONE_WALL_H + 1.4, cz);
  ph.rotation.y = parcelYaw;
  ph.castShadow = true;
  group.add(ph);

  return { group, heightM: IVYONE_WALL_H, floors: 10, name };
}

/**
 * Builds AAA034 송도 하늘채 아이비원 landscaping & streetscape:
 * - Clipped stone-gray block deck inside AAA034 road-enclosed polygon
 * - Continuous 1F-2F East/West Grand Street Mall commercial wings & 3F glass balustrades
 * - Central 140m pedestrian street-mall spine & '헬시가든' courtyard plazas (lawns, pergolas, trees)
 * - Perimeter granite promenades, '상가 Store >' monolith signs, bollards & street trees
 */
export function buildAAA034Landscaping({
  blockPolygon,
  parcelLocalToWorld,
  buildingFootprints,
}) {
  const group = new THREE.Group();
  group.name = 'AAA034HaneulchaeIvyOneLandscaping';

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

  // 1. Clipped AAA034 stone-gray block base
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

  const promenadeMat = new THREE.MeshStandardMaterial({ map: getAAA034PromenadeTexture(), roughness: 0.88 });
  const spineMat = new THREE.MeshStandardMaterial({ map: getAAA034MallSpineTexture(), roughness: 0.86 });
  const lawnMat = new THREE.MeshStandardMaterial({ color: '#4d7a44', roughness: 0.92 });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#8a6240', roughness: 0.85 });
  const signPostMat = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.55 });
  const podiumMat = new THREE.MeshStandardMaterial({ map: createIvyOnePodiumTexture(), roughness: 0.56 });
  const podiumRoofMat = new THREE.MeshStandardMaterial({ color: '#c4cbd2', roughness: 0.86 });
  const podiumMats = [podiumMat, podiumMat, podiumRoofMat, podiumRoofMat, podiumMat, podiumMat];

  // 2. Perimeter granite promenades & 140m central Grand Street Mall spine
  placeBox(323.5, -487.0, 6.2, 148.0, 0.07, 0.052, promenadeMat);
  placeBox(414.5, -487.0, 6.5, 148.0, 0.07, 0.052, promenadeMat);
  placeBox(369.0, -560.5, 96.0, 6.0, 0.07, 0.052, promenadeMat);
  placeBox(369.0, -413.5, 96.0, 6.0, 0.07, 0.052, promenadeMat);
  placeBox(368.0, -487.0, 12.0, 138.0, 0.07, 0.055, spineMat);

  // 3. Connecting 1F-2F commercial street-mall wings along 컨벤시아대로42번길 (east) & west edges
  placeBox(407.8, -523.0, 8.5, 34.0, IVYONE_PODIUM_H, IVYONE_PODIUM_H * 0.5, podiumMats);
  placeBox(407.8, -445.0, 8.5, 30.0, IVYONE_PODIUM_H, IVYONE_PODIUM_H * 0.5, podiumMats);
  placeBox(328.0, -523.0, 8.5, 34.0, IVYONE_PODIUM_H, IVYONE_PODIUM_H * 0.5, podiumMats);
  placeBox(328.0, -445.0, 8.5, 30.0, IVYONE_PODIUM_H, IVYONE_PODIUM_H * 0.5, podiumMats);

  // 4. '헬시가든' central landscaped courtyards between tower rows (z ≈ -524, -482, -445)
  for (const cz of [-524.0, -482.0, -445.0]) {
    placeBox(348.5, cz, 24.0, 14.0, 0.14, 0.09, lawnMat);
    placeBox(388.5, cz, 24.0, 14.0, 0.14, 0.09, lawnMat);
    // Wooden pergola & benches in central plaza
    placeBox(368.0, cz, 5.4, 3.2, 0.22, 2.8, woodMat);
    for (const dx of [-2.3, 2.3]) {
      for (const dz of [-1.2, 1.2]) {
        placeBox(368.0 + dx, cz + dz, 0.18, 0.18, 2.7, 1.35, woodMat);
      }
    }
  }

  // 5. Sleek dark '상가 Store >' monolith signs & bollards along 컨벤시아대로42번길 & west street
  const bollardMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.5, roughness: 0.4 });
  for (const sz of [-545, -485, -425]) {
    placeBox(322.5, sz, 0.45, 0.9, 1.85, 0.95, signPostMat);
    placeBox(414.5, sz, 0.45, 0.9, 1.85, 0.95, signPostMat);
  }
  for (let z = -554; z <= -420; z += 16) {
    placeBox(416.2, z, 0.15, 0.15, 0.82, 0.44, bollardMat);
  }

  // 6. Clipped street trees & Healthy Garden courtyard trees
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5f4634', roughness: 0.92 });
  const pineMat = new THREE.MeshStandardMaterial({ color: '#2f5b34', roughness: 0.86 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#457640', roughness: 0.86 });

  const isInsideBuilding = (wx, wz) => {
    for (const poly of buildingFootprints || []) {
      if (pointInPolyXZ(wx, wz, poly)) return true;
    }
    return false;
  };

  const rand = seededRand(340901);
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

  for (let z = -554; z <= -420; z += 14) {
    addTree(322.0, z, false, 0.92 + rand() * 0.14);
    addTree(415.5, z, false, 0.92 + rand() * 0.14);
  }
  for (const cz of [-524.0, -482.0, -445.0]) {
    addTree(342.0, cz, rand() > 0.5, 0.88 + rand() * 0.16);
    addTree(355.0, cz, false, 0.84 + rand() * 0.14);
    addTree(382.0, cz, rand() > 0.5, 0.88 + rand() * 0.16);
    addTree(395.0, cz, false, 0.84 + rand() * 0.14);
  }

  return group;
}
