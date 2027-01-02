import * as THREE from 'three';

const texCache38 = new Map();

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

function createFacadeTexture({ key, baseColor, bandColor, glassColor, mullionColor, floors, cols, podiumFloors = 2, podiumColor = '#4a5058' }) {
  if (texCache38.has(key)) return texCache38.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 512, 512);

  const fH = 512 / floors;
  const cW = 512 / cols;

  for (let f = 0; f < floors; f += 1) {
    const yTop = 512 - (f + 1) * fH;
    const isPodium = f < podiumFloors;

    if (isPodium) {
      ctx.fillStyle = podiumColor;
      ctx.fillRect(0, yTop, 512, fH);
    }

    // Horizontal spandrel / slab band
    ctx.fillStyle = isPodium ? '#2f353d' : bandColor;
    ctx.fillRect(0, yTop, 512, Math.max(3, fH * 0.16));

    // Windows
    const winY = yTop + fH * (isPodium ? 0.14 : 0.2);
    const winH = fH * (isPodium ? 0.78 : 0.62);
    for (let c = 0; c < cols; c += 1) {
      const pad = isPodium ? cW * 0.06 : cW * 0.1;
      const wx = c * cW + pad;
      const ww = cW - pad * 2;
      const grad = ctx.createLinearGradient(wx, winY, wx, winY + winH);
      if (isPodium) {
        grad.addColorStop(0, '#5a88a8');
        grad.addColorStop(1, '#263d4f');
      } else {
        grad.addColorStop(0, glassColor);
        grad.addColorStop(1, '#233240');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(wx, winY, ww, winH);

      // Mullion divider
      ctx.fillStyle = mullionColor;
      ctx.fillRect(wx + ww * 0.5 - 1, winY, 2, winH);
    }
  }

  // Subtle vertical pilasters
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  for (let c = 0; c <= cols; c += 1) {
    ctx.fillRect(c * cW - 2, 0, 4, 512);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  texCache38.set(key, tex);
  return tex;
}

function createExtrudedBuilding(pts, heightM, wallMat, roofMat, parapetColor = '#666c74') {
  const group = new THREE.Group();
  const ring = ensureOutwardWindingXZ(pts);
  const shape = new THREE.Shape();
  ring.forEach((pt, idx) => {
    if (idx === 0) shape.moveTo(pt.x, -pt.z);
    else shape.lineTo(pt.x, -pt.z);
  });

  const geo = new THREE.ExtrudeGeometry(shape, { depth: heightM, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);

  // Normalize side UVs so textures tile cleanly per meter
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i += 1) {
    const ny = Math.abs(norm.getY(i));
    if (ny < 0.5) {
      const u = (pos.getX(i) + pos.getZ(i)) / 24;
      const v = pos.getY(i) / Math.max(1, heightM);
      uv.setXY(i, u, v);
    }
  }
  uv.needsUpdate = true;

  const mesh = new THREE.Mesh(geo, [roofMat, wallMat]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  // Perimeter rooftop parapet
  const parapetMat = new THREE.MeshStandardMaterial({ color: parapetColor, roughness: 0.72 });
  for (let i = 0; i < ring.length - 1; i += 1) {
    const a = ring[i];
    const b = ring[i + 1];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len < 0.8) continue;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.95, 0.42), parapetMat);
    bar.position.set((a.x + b.x) * 0.5, heightM + 0.45, (a.z + b.z) * 0.5);
    bar.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
    group.add(bar);
  }

  return group;
}

function buildRiverRichComplex(pts, cx, cz, toWorld) {
  const group = new THREE.Group();
  const originW = toWorld(0, 0);
  const axisX = toWorld(1, 0);
  const parcelYaw = -Math.atan2(axisX.z - originW.z, axisX.x - originW.x);

  // 1~2F commercial podium (warm beige limestone + blue-tinted RIAHN glass)
  const podiumTex = createFacadeTexture({
    key: 'rr-podium',
    baseColor: '#d9ccb8',
    bandColor: '#b7a68f',
    glassColor: '#6ca0be',
    mullionColor: '#2d3944',
    floors: 2,
    cols: 12,
    podiumFloors: 2,
    podiumColor: '#d6c8b2',
  });
  const podiumWallMat = new THREE.MeshStandardMaterial({ map: podiumTex, roughness: 0.58 });
  const podiumRoofMat = new THREE.MeshStandardMaterial({ color: '#7e9378', roughness: 0.9 });
  group.add(createExtrudedBuilding(pts, 7.6, podiumWallMat, podiumRoofMat, '#c4b69f'));

  // 3~10F 3-wing new-build apartment towers (101동, 102동, 103동 — 2023 River Rich)
  const towerTex = createFacadeTexture({
    key: 'rr-tower',
    baseColor: '#eef0f2',
    bandColor: '#d4c8b6',
    glassColor: '#567892',
    mullionColor: '#3b4550',
    floors: 8,
    cols: 8,
    podiumFloors: 0,
  });
  const towerMat = new THREE.MeshStandardMaterial({ map: towerTex, roughness: 0.52 });
  const accentMat = new THREE.MeshStandardMaterial({ color: '#424a54', roughness: 0.65 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#c8ccd0', roughness: 0.85 });

  // 3 wings inside way/1533548108 (x in [-448, -368], z in [-578, -515])
  const wings = [
    { px: -427, pz: -532, sx: 36, sz: 15, h: 25.5 }, // 101동 (남서)
    { px: -385, pz: -534, sx: 30, sz: 15, h: 25.5 }, // 102동 (남동)
    { px: -406, pz: -564, sx: 62, sz: 15, h: 26.2 }, // 103동 (북측 메인)
  ];

  for (const w of wings) {
    const wp = toWorld(w.px, w.pz);
    const wingMesh = new THREE.Mesh(
      new THREE.BoxGeometry(w.sx, w.h, w.sz),
      [towerMat, towerMat, roofMat, roofMat, towerMat, towerMat],
    );
    wingMesh.position.set(wp.x, 7.6 + w.h * 0.5, wp.z);
    wingMesh.rotation.y = parcelYaw;
    wingMesh.castShadow = true;
    wingMesh.receiveShadow = true;
    group.add(wingMesh);

    // Charcoal vertical architectural frame & rooftop penthouse
    const pent = new THREE.Mesh(new THREE.BoxGeometry(w.sx * 0.28, 2.8, w.sz * 0.52), accentMat);
    pent.position.set(wp.x, 7.6 + w.h + 1.4, wp.z);
    pent.rotation.y = parcelYaw;
    pent.castShadow = true;
    group.add(pent);

    const crown = new THREE.Mesh(new THREE.BoxGeometry(w.sx + 0.6, 0.9, w.sz + 0.6), accentMat);
    crown.position.set(wp.x, 7.6 + w.h + 0.45, wp.z);
    crown.rotation.y = parcelYaw;
    group.add(crown);
  }

  return {
    group,
    name: '송도 센트럴파크 리버리치 (101~103동)',
    heightM: 33.8,
    floors: 10,
  };
}

export function buildAAA038BuildingFromFootprint(pts, cx, cz, wayId, pLocal, parcelLocalToWorld) {
  if (wayId === 1533548108) {
    return buildRiverRichComplex(pts, cx, cz, parcelLocalToWorld);
  }

  if (wayId === 1533548109) {
    // 송도스위트리아 아파트 (10F, dark perforated metal 2F podium + warm ivory upper)
    const h = 32.5;
    const tex = createFacadeTexture({
      key: 'aaa038-sweetria',
      baseColor: '#e8dfd1',
      bandColor: '#c9bea9',
      glassColor: '#4c677d',
      mullionColor: '#2d353e',
      floors: 10,
      cols: 8,
      podiumFloors: 2,
      podiumColor: '#3f454d',
    });
    const wallMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62 });
    const roofMat = new THREE.MeshStandardMaterial({ color: '#c4c7cb', roughness: 0.85 });
    const grp = createExtrudedBuilding(pts, h, wallMat, roofMat, '#4a5159');
    const pent = new THREE.Mesh(new THREE.BoxGeometry(7.5, 2.8, 5.5), new THREE.MeshStandardMaterial({ color: '#5b6169', roughness: 0.75 }));
    pent.position.set(cx, h + 1.4, cz);
    grp.add(pent);
    return { group: grp, name: '송도스위트리아 아파트', heightM: h, floors: 10 };
  }

  if (wayId === 376802559) {
    // 송도 메디컬타워 (컨벤시아대로130번길 14, 8F)
    const h = 30.5;
    const tex = createFacadeTexture({
      key: 'aaa038-medical',
      baseColor: '#d9dde2',
      bandColor: '#a8b2bc',
      glassColor: '#5d90ad',
      mullionColor: '#2e3c48',
      floors: 8,
      cols: 8,
      podiumFloors: 2,
      podiumColor: '#47535e',
    });
    const wallMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.48, metalness: 0.12 });
    const roofMat = new THREE.MeshStandardMaterial({ color: '#bcc2c8', roughness: 0.82 });
    const grp = createExtrudedBuilding(pts, h, wallMat, roofMat, '#53606c');
    const pent = new THREE.Mesh(new THREE.BoxGeometry(8.5, 3.0, 6.0), new THREE.MeshStandardMaterial({ color: '#697580', roughness: 0.7 }));
    pent.position.set(cx, h + 1.5, cz);
    grp.add(pent);
    return { group: grp, name: '송도 메디컬타워 (컨벤시아대로130번길 14)', heightM: h, floors: 8 };
  }

  // way/1533548110 or fallback: 센트럴파크프라자 · 봄담아 상가복합 (9F)
  const h = 32.0;
  const tex = createFacadeTexture({
    key: 'aaa038-bomdama',
    baseColor: '#dfd6c7',
    bandColor: '#b3a592',
    glassColor: '#4d6f85',
    mullionColor: '#30373f',
    floors: 9,
    cols: 8,
    podiumFloors: 2,
    podiumColor: '#3c4047',
  });
  const wallMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.56 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#c0c4c8', roughness: 0.85 });
  const grp = createExtrudedBuilding(pts, h, wallMat, roofMat, '#4f555d');
  const pent = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.6, 5.2), new THREE.MeshStandardMaterial({ color: '#585f68', roughness: 0.74 }));
  pent.position.set(cx, h + 1.3, cz);
  grp.add(pent);
  return { group: grp, name: '센트럴파크프라자 · 봄담아 복합상가', heightM: h, floors: 9 };
}

export function buildAAA038Landscaping({ blockPolygon, parcelLocalToWorld, buildingFootprints }) {
  const group = new THREE.Group();
  const toWorld = (px, pz) => parcelLocalToWorld(px, pz);
  const originW = toWorld(0, 0);
  const axisX = toWorld(1, 0);
  const parcelYaw = -Math.atan2(axisX.z - originW.z, axisX.x - originW.x);

  // 1. Block stone plaza ground
  const paveMat = new THREE.MeshStandardMaterial({ color: '#b8bcc0', roughness: 0.92 });
  if (Array.isArray(blockPolygon) && blockPolygon.length >= 3) {
    const shape = new THREE.Shape();
    blockPolygon.forEach((pt, idx) => {
      if (idx === 0) shape.moveTo(pt.x, -pt.z);
      else shape.lineTo(pt.x, -pt.z);
    });
    shape.closePath();
    const gMesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), paveMat);
    gMesh.rotation.x = -Math.PI / 2;
    gMesh.position.y = 0.03;
    gMesh.receiveShadow = true;
    group.add(gMesh);
  }

  const placeBox = (px, pz, sx, sz, h, y, mat) => {
    const wp = toWorld(px, pz);
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, h, sz), mat);
    m.position.set(wp.x, y, wp.z);
    m.rotation.y = parcelYaw;
    m.receiveShadow = true;
    if (h > 0.4) m.castShadow = true;
    group.add(m);
  };

  // 2. Central pocket park & children's playground between 리버리치 and 스위트리아
  const lawnMat = new THREE.MeshStandardMaterial({ color: '#6b9459', roughness: 0.94 });
  const playMat = new THREE.MeshStandardMaterial({ color: '#d48d55', roughness: 0.88 });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#8d6241', roughness: 0.82 });
  const parkMat = new THREE.MeshStandardMaterial({ color: '#474c54', roughness: 0.9 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#e6e8eb', roughness: 0.8 });

  placeBox(-392, -486, 30, 32, 0.08, 0.06, lawnMat);
  placeBox(-392, -486, 12, 10, 0.1, 0.1, playMat);
  // Pergola & benches
  placeBox(-384, -496, 5.0, 3.2, 2.8, 1.4, woodMat);
  // Public parking lot (공영주차장 visible on KakaoMap east of 리버리치/스위트리아)
  placeBox(-368, -486, 16, 34, 0.06, 0.055, parkMat);
  for (let z = -499; z <= -473; z += 4.2) {
    placeBox(-368, z, 11, 0.18, 0.03, 0.09, stripeMat);
  }

  // 3. Instanced courtyard & perimeter trees
  const isInsideBuilding = (wx, wz) => {
    for (const poly of buildingFootprints || []) {
      if (pointInPolyXZ(wx, wz, poly)) return true;
    }
    return false;
  };

  const rand = seededRand(38038);
  const treeCoords = [];
  for (let i = 0; i < 85; i += 1) {
    const px = -454 + rand() * 92;
    const pz = -582 + rand() * 145;
    const wp = toWorld(px, pz);
    if (blockPolygon && !pointInPolyXZ(wp.x, wp.z, blockPolygon)) continue;
    if (isInsideBuilding(wp.x, wp.z)) continue;
    if (px > -377 && px < -359 && pz > -503 && pz < -469) continue; // keep parking lot clear
    treeCoords.push({ x: wp.x, z: wp.z, scale: 0.78 + rand() * 0.36, tone: rand() });
    if (treeCoords.length >= 34) break;
  }

  if (treeCoords.length > 0) {
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    const trunkGeo = new THREE.CylinderGeometry(0.15, 0.22, 2.3, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#5b4434', roughness: 0.92 });
    const crownGeo = new THREE.DodecahedronGeometry(1.9, 1);
    const crownMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCoords.length);
    crowns.castShadow = true;
    crowns.receiveShadow = true;

    treeCoords.forEach((t, i) => {
      dummy.rotation.set(0, t.tone * Math.PI * 2, 0);
      dummy.scale.set(t.scale, t.scale, t.scale);
      dummy.position.set(t.x, 1.15 * t.scale, t.z);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, 3.3 * t.scale, t.z);
      dummy.scale.set(t.scale * 1.05, t.scale * 0.92, t.scale * 1.05);
      dummy.updateMatrix();
      crowns.setMatrixAt(i, dummy.matrix);

      col.setHSL(0.29 + (t.tone - 0.5) * 0.05, 0.36, 0.27 + t.tone * 0.08);
      crowns.setColorAt(i, col);
    });
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    group.add(trunks, crowns);
  }

  return group;
}
