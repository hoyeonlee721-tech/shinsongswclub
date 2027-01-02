import * as THREE from 'three';

const texCache39 = new Map();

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

function createPlazaTexture({ key, baseColor, bandColor, glassColor, floors, cols, signBandColor }) {
  if (texCache39.has(key)) return texCache39.get(key);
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
    const isGround = f === 0;

    // Horizontal spandrel & signage band
    ctx.fillStyle = isGround ? signBandColor : bandColor;
    ctx.fillRect(0, yTop, 512, Math.max(4, fH * 0.22));

    const winY = yTop + fH * 0.22;
    const winH = fH * (isGround ? 0.72 : 0.64);
    for (let c = 0; c < cols; c += 1) {
      const pad = cW * 0.07;
      const wx = c * cW + pad;
      const ww = cW - pad * 2;
      const grad = ctx.createLinearGradient(wx, winY, wx, winY + winH);
      if (isGround) {
        grad.addColorStop(0, '#789fb5');
        grad.addColorStop(1, '#314554');
      } else {
        grad.addColorStop(0, glassColor);
        grad.addColorStop(1, '#20303e');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(wx, winY, ww, winH);

      ctx.fillStyle = '#252d36';
      ctx.fillRect(wx + ww * 0.5 - 1, winY, 2, winH);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  texCache39.set(key, tex);
  return tex;
}

function createExtrudedPlaza(pts, heightM, wallMat, roofMat, parapetColor) {
  const group = new THREE.Group();
  const ring = ensureOutwardWindingXZ(pts);
  const shape = new THREE.Shape();
  ring.forEach((pt, idx) => {
    if (idx === 0) shape.moveTo(pt.x, -pt.z);
    else shape.lineTo(pt.x, -pt.z);
  });

  const geo = new THREE.ExtrudeGeometry(shape, { depth: heightM, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i += 1) {
    if (Math.abs(norm.getY(i)) < 0.5) {
      uv.setXY(i, (pos.getX(i) + pos.getZ(i)) / 22, pos.getY(i) / Math.max(1, heightM));
    }
  }
  uv.needsUpdate = true;

  const mesh = new THREE.Mesh(geo, [roofMat, wallMat]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  const parapetMat = new THREE.MeshStandardMaterial({ color: parapetColor, roughness: 0.7 });
  for (let i = 0; i < ring.length - 1; i += 1) {
    const a = ring[i];
    const b = ring[i + 1];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len < 0.8) continue;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.9, 0.4), parapetMat);
    bar.position.set((a.x + b.x) * 0.5, heightM + 0.45, (a.z + b.z) * 0.5);
    bar.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
    group.add(bar);
  }

  return group;
}

export function buildAAA039BuildingFromFootprint(pts, cx, cz, wayId, pLocal) {
  if (wayId === 314997476 || pLocal.x < -284) {
    // 힐링플라자 (해돋이로 167, 지하 1층 ~ 지상 6층 — OSM의 잘못된 height=90 보정)
    const h = 23.5;
    const tex = createPlazaTexture({
      key: 'aaa039-healing',
      baseColor: '#484f57',
      bandColor: '#363c44',
      glassColor: '#5687a2',
      floors: 6,
      cols: 8,
      signBandColor: '#252b32',
    });
    const wallMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.52, metalness: 0.14 });
    const roofMat = new THREE.MeshStandardMaterial({ color: '#b4bac0', roughness: 0.85 });
    const grp = createExtrudedPlaza(pts, h, wallMat, roofMat, '#3c434b');
    const pent = new THREE.Mesh(new THREE.BoxGeometry(7.0, 2.5, 5.2), new THREE.MeshStandardMaterial({ color: '#565e67', roughness: 0.75 }));
    pent.position.set(cx, h + 1.25, cz);
    grp.add(pent);
    return { group: grp, name: '힐링플라자 (송도본한의원 · 해돋이로 167)', heightM: h, floors: 6 };
  }

  // way/314997474: 해돋이로 171 상가 (아티제 · 배스킨라빈스, 지상 6층 — OSM의 잘못된 height=90 보정)
  const h = 22.5;
  const tex = createPlazaTexture({
    key: 'aaa039-haedoji171',
    baseColor: '#e4e7ea',
    bandColor: '#cbd0d6',
    glassColor: '#5f8da8',
    floors: 6,
    cols: 8,
    signBandColor: '#3c434c',
  });
  const wallMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0.08 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#c8cdd2', roughness: 0.84 });
  const grp = createExtrudedPlaza(pts, h, wallMat, roofMat, '#adb4bc');
  const pent = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.4, 5.0), new THREE.MeshStandardMaterial({ color: '#9aa2ab', roughness: 0.72 }));
  pent.position.set(cx, h + 1.2, cz);
  grp.add(pent);
  return { group: grp, name: '해돋이로 171 상가 (아티제 · 배스킨라빈스)', heightM: h, floors: 6 };
}

export function buildAAA039Landscaping({ blockPolygon, parcelLocalToWorld, buildingFootprints }) {
  const group = new THREE.Group();
  const toWorld = (px, pz) => parcelLocalToWorld(px, pz);
  const originW = toWorld(0, 0);
  const axisX = toWorld(1, 0);
  const parcelYaw = -Math.atan2(axisX.z - originW.z, axisX.x - originW.x);

  const paveMat = new THREE.MeshStandardMaterial({ color: '#c0c4c8', roughness: 0.92 });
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

  // West open lot (지상 주차장 + 가설/저층 경계벽 — 2026-08 로드뷰 반영)
  const parkMat = new THREE.MeshStandardMaterial({ color: '#494e56', roughness: 0.9 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#e6e8ec', roughness: 0.8 });
  const wallMat = new THREE.MeshStandardMaterial({ color: '#e2e5e8', roughness: 0.82 });
  placeBox(-335, -603, 28, 26, 0.06, 0.055, parkMat);
  for (let x = -345; x <= -325; x += 4.2) {
    placeBox(x, -603, 0.16, 18, 0.03, 0.09, stripeMat);
  }
  // Neat low perimeter wall on west/north edges
  placeBox(-349, -603, 0.35, 26, 1.8, 0.9, wallMat);
  placeBox(-335, -616, 28, 0.35, 1.8, 0.9, wallMat);

  // Street trees along perimeter
  const isInsideBuilding = (wx, wz) => {
    for (const poly of buildingFootprints || []) {
      if (pointInPolyXZ(wx, wz, poly)) return true;
    }
    return false;
  };

  const rand = seededRand(39039);
  const treeCoords = [];
  for (const [px, pz] of [
    [-255, -583], [-272, -583], [-290, -583], [-312, -583], [-334, -583],
    [-255, -618], [-278, -618], [-302, -618], [-325, -618],
  ]) {
    const wp = toWorld(px, pz);
    if (isInsideBuilding(wp.x, wp.z)) continue;
    treeCoords.push({ x: wp.x, z: wp.z, scale: 0.78 + rand() * 0.25, tone: rand() });
  }

  if (treeCoords.length > 0) {
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    const trunkGeo = new THREE.CylinderGeometry(0.14, 0.2, 2.2, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#5b4434', roughness: 0.92 });
    const crownGeo = new THREE.DodecahedronGeometry(1.75, 1);
    const crownMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCoords.length);
    crowns.castShadow = true;
    crowns.receiveShadow = true;

    treeCoords.forEach((t, i) => {
      dummy.rotation.set(0, t.tone * Math.PI * 2, 0);
      dummy.scale.set(t.scale, t.scale, t.scale);
      dummy.position.set(t.x, 1.1 * t.scale, t.z);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, 3.1 * t.scale, t.z);
      dummy.scale.set(t.scale, t.scale * 0.92, t.scale);
      dummy.updateMatrix();
      crowns.setMatrixAt(i, dummy.matrix);

      col.setHSL(0.29 + (t.tone - 0.5) * 0.04, 0.36, 0.28 + t.tone * 0.08);
      crowns.setColorAt(i, col);
    });
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    group.add(trunks, crowns);
  }

  return group;
}
