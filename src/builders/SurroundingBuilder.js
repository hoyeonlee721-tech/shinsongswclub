import * as THREE from 'three';

const S_X = 0.42;
const S_Z = 0.40;
const toLocal = (px, py) => ({
  x: 202 + (625 - py) * S_X,
  z: -62 + (px - 130) * S_Z,
});

const COMPLEX1_BLOCKS = [
  // L-shaped towers ('L'): built as two boxes
  { id: '105', cx: 268, cy: 150, w: 64, h: 58, floors: 22, type: 'L' },
  { id: '110', cx: 480, cy: 179, w: 64, h: 58, floors: 22, type: 'L' },
  { id: '115', cx: 677, cy: 209, w: 65, h: 58, floors: 22, type: 'L' },
  // Slabs ('S')
  { id: '104', cx: 222, cy: 222, w: 35, h: 75, floors: 18, type: 'S' },
  { id: '103', cx: 216, cy: 304, w: 37, h: 68, floors: 18, type: 'S' },
  { id: '102', cx: 212, cy: 401, w: 35, h: 73, floors: 18, type: 'S' },
  { id: '109', cx: 404, cy: 237, w: 32, h: 75, floors: 18, type: 'S' },
  { id: '108', cx: 398, cy: 325, w: 33, h: 70, floors: 18, type: 'S' },
  { id: '107', cx: 394, cy: 405, w: 32, h: 66, floors: 18, type: 'S' },
  { id: '112', cx: 575, cy: 299, w: 34, h: 142, floors: 20, type: 'S' },
  { id: '114', cx: 712, cy: 346, w: 35, h: 168, floors: 20, type: 'S' },
  { id: '118', cx: 840, cy: 238, w: 36, h: 60, floors: 18, type: 'S' },
  { id: '117', cx: 835, cy: 387, w: 40, h: 170, floors: 20, type: 'S' },
  { id: '111', cx: 588, cy: 489, w: 35, h: 118, floors: 20, type: 'S' },
  { id: '106', cx: 425, cy: 541, w: 34, h: 113, floors: 20, type: 'S' },
  { id: '101', cx: 245, cy: 532, w: 40, h: 55, floors: 15, type: 'S' },
  { id: '113', cx: 713, cy: 551, w: 37, h: 113, floors: 20, type: 'S' },
  { id: '116', cx: 838, cy: 576, w: 36, h: 63, floors: 18, type: 'S' },
];

const frontTexCache = new Map();
const sideTexCache = new Map();

function getComplex1FrontTexture(floors = 20) {
  if (frontTexCache.has(floors)) return frontTexCache.get(floors);

  const wPx = 512;
  const hPx = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#e7ebef';
  ctx.fillRect(0, 0, wPx, hPx);

  ctx.fillStyle = '#445363';
  ctx.fillRect(wPx * 0.4, 0, wPx * 0.2, hPx);

  const floorH = hPx / floors;
  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    const isLowerPodium = f >= floors - 3;

    if (isLowerPodium) {
      ctx.fillStyle = '#4c535d';
      ctx.fillRect(0, y, wPx, floorH);
    }

    for (const [bx, bw] of [[wPx * 0.06, wPx * 0.32], [wPx * 0.62, wPx * 0.32]]) {
      const wy = y + floorH * 0.14;
      const wh = floorH * 0.72;
      ctx.fillStyle = isLowerPodium ? '#2c3d4a' : '#7ca3ae';
      ctx.fillRect(bx, wy, bw, wh);
      ctx.fillStyle = 'rgba(220, 240, 248, 0.22)';
      ctx.fillRect(bx + 3, wy + 3, bw * 0.45, wh - 6);

      ctx.strokeStyle = '#3c4854';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, wy, bw, wh);
      ctx.fillStyle = '#445363';
      ctx.fillRect(bx + bw * 0.33, wy, 2, wh);
      ctx.fillRect(bx + bw * 0.66, wy, 2, wh);
    }

    ctx.fillStyle = '#2d3b48';
    ctx.fillRect(wPx * 0.44, y + floorH * 0.24, wPx * 0.055, floorH * 0.52);
    ctx.fillRect(wPx * 0.515, y + floorH * 0.24, wPx * 0.055, floorH * 0.52);

    ctx.fillStyle = isLowerPodium ? '#383e46' : '#536270';
    ctx.fillRect(0, y, wPx, Math.max(2, floorH * 0.08));
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  frontTexCache.set(floors, tex);
  return tex;
}

function getComplex1SideTexture(floors = 20, label = '') {
  const key = `${floors}-${label}`;
  if (sideTexCache.has(key)) return sideTexCache.get(key);

  const wPx = 256;
  const hPx = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#e7ebef';
  ctx.fillRect(0, 0, wPx, hPx);

  ctx.fillStyle = '#445363';
  ctx.fillRect(wPx * 0.2, 0, wPx * 0.6, hPx);

  const floorH = hPx / floors;
  ctx.fillStyle = '#4c535d';
  ctx.fillRect(0, hPx - floorH * 3, wPx, floorH * 3);

  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(wPx * 0.5, hPx * 0.13, 34, 22, -0.25, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 18px "Malgun Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('아이원', wPx * 0.5, hPx * 0.175);

  if (label) {
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 40px "Malgun Gothic", sans-serif';
    ctx.fillText(label, wPx * 0.5, hPx * 0.235);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  sideTexCache.set(key, tex);
  return tex;
}

function buildComplex1Landscaping(complexGroup) {
  const g = new THREE.Group();
  g.name = 'Complex1Landscaping';

  const roadMat = new THREE.MeshStandardMaterial({
    color: 0x525861,
    roughness: 0.9,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const walkMat = new THREE.MeshStandardMaterial({ color: 0xc2a887, roughness: 0.9 });
  const parkLotMat = new THREE.MeshStandardMaterial({ color: 0x676e77, roughness: 0.9 });
  const plazaMat = new THREE.MeshStandardMaterial({ color: 0xd0ba9b, roughness: 0.88 });
  const gardenMat = new THREE.MeshStandardMaterial({ color: 0xc47d54, roughness: 0.9 });
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x5da7c7, roughness: 0.25, metalness: 0.1 });
  const courtMat = new THREE.MeshStandardMaterial({ color: 0x458874, roughness: 0.86 });

  const addSeg = (p0px, p1px, widthM, y, mat) => {
    const a = toLocal(p0px[0], p0px[1]);
    const b = toLocal(p1px[0], p1px[1]);
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.5) return;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, widthM), mat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = -Math.atan2(dz, dx);
    m.position.set((a.x + b.x) * 0.5, y, (a.z + b.z) * 0.5);
    m.receiveShadow = true;
    g.add(m);
  };

  const addRect = (cxPx, cyPx, wPx, hPx, y, mat) => {
    const pos = toLocal(cxPx, cyPx);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(hPx * S_X, wPx * S_Z), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(pos.x, y, pos.z);
    m.receiveShadow = true;
    g.add(m);
  };

  const addCircle = (cxPx, cyPx, rM, y, mat) => {
    const pos = toLocal(cxPx, cyPx);
    const m = new THREE.Mesh(new THREE.CircleGeometry(rM, 24), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(pos.x, y, pos.z);
    m.receiveShadow = true;
    g.add(m);
  };

  // 1. Internal Ring & Boulevard Road Network (in staggered Y to prevent Z-fighting)
  const roadSegs = [
    [[168, 470], [168, 125]],
    [[168, 125], [885, 165]],
    [[885, 165], [885, 590]],
    [[168, 470], [360, 480]],
    [[360, 480], [520, 410]],
    [[520, 410], [820, 495]],
    [[520, 105], [520, 410]],
    [[640, 160], [640, 445]],
    [[780, 170], [780, 560]],
    [[355, 595], [470, 455]],
  ];
  roadSegs.forEach(([a, b], idx) => addSeg(a, b, 6.2, 0.05 + (idx % 3) * 0.002, roadMat));

  // Pedestrian promenade & warm brick/tan paths
  const walkSegs = [
    [[310, 145], [310, 470]],
    [[310, 330], [520, 410]],
    [[480, 585], [610, 595]],
  ];
  walkSegs.forEach(([a, b]) => addSeg(a, b, 3.8, 0.062, walkMat));

  // 2. Surface Parking Lots & Bays
  const parkingLots = [
    [640, 325, 42, 130],
    [650, 530, 40, 95],
    [345, 535, 32, 85],
    [335, 115, 22, 220],
    [720, 145, 22, 210],
  ];
  parkingLots.forEach(([cx, cy, w, h]) => addRect(cx, cy, w, h, 0.065, parkLotMat));

  // 3. Central Circular Plaza, Terracotta Flower Garden & Children's Park
  addCircle(520, 410, 8.5, 0.075, plazaMat);
  addCircle(325, 330, 8.0, 0.072, plazaMat);
  addRect(505, 495, 52, 88, 0.07, gardenMat);
  addCircle(550, 595, 9.5, 0.072, plazaMat);

  // Ornamental red/gold/green flower beds inside terracotta central garden
  const flowerBeds = [
    [485, 480, 5.2, 0xb91c1c],
    [515, 495, 4.6, 0xd97706],
    [495, 525, 5.5, 0x2f6b3c],
    [525, 540, 4.4, 0xbe123c],
  ];
  flowerBeds.forEach(([fx, fy, r, colHex]) => {
    addCircle(fx, fy, r, 0.085, new THREE.MeshStandardMaterial({ color: colHex, roughness: 0.9 }));
  });

  // 4. Water Features / Ponds & 2 Sports Courts & Playgrounds
  addCircle(330, 395, 6.2, 0.074, waterMat);
  addCircle(428, 210, 4.8, 0.074, waterMat);
  addSeg([465, 245], [485, 295], 3.2, 0.072, waterMat);

  addRect(395, 165, 40, 34, 0.074, courtMat);
  addRect(865, 175, 34, 26, 0.074, courtMat);
  addCircle(640, 290, 6.5, 0.072, plazaMat);

  // 5. Instanced Green Trees & Cherry Blossom Tree Avenues
  const isInsideBuilding = (px, py) => {
    for (const b of COMPLEX1_BLOCKS) {
      if (Math.abs(px - b.cx) <= b.w * 0.58 + 5 && Math.abs(py - b.cy) <= b.h * 0.58 + 5) {
        return true;
      }
    }
    return false;
  };

  const greenTrees = [];
  const cherryTrees = [];

  // Cherry blossom avenues along main cross-boulevard & southwest edge
  for (let px = 175; px <= 355; px += 18) {
    cherryTrees.push([px, 460], [px, 484]);
  }
  for (let i = 0; i <= 10; i += 1) {
    const t = i / 10;
    cherryTrees.push([365 + (520 - 365) * t, 472 + (402 - 472) * t]);
    cherryTrees.push([525 + (825 - 525) * t, 415 + (495 - 415) * t]);
  }

  // Perimeter & courtyard green groves
  for (let py = 130; py <= 580; py += 26) {
    greenTrees.push([150, py], [902, py]);
  }
  for (let px = 180; px <= 880; px += 28) {
    greenTrees.push([px, 102], [px, 608]);
  }
  for (let px = 285; px <= 795; px += 38) {
    for (let py = 185; py <= 575; py += 42) {
      if (!isInsideBuilding(px, py)) {
        greenTrees.push([px, py]);
      }
    }
  }

  const filteredGreen = greenTrees.filter(([px, py]) => !isInsideBuilding(px, py));
  const filteredCherry = cherryTrees.filter(([px, py]) => !isInsideBuilding(px, py));

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  const spawnTrees = (coords, isCherry) => {
    if (coords.length === 0) return;
    const trunks = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.15, 0.23, 2.3, 6),
      new THREE.MeshStandardMaterial({ color: 0x5b4636, roughness: 0.92 }),
      coords.length,
    );
    const crowns = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(isCherry ? 1.85 : 2.0, 1),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }),
      coords.length,
    );
    crowns.castShadow = true;
    crowns.receiveShadow = true;

    coords.forEach(([px, py], i) => {
      const pos = toLocal(px, py);
      const s = 0.78 + ((i * 19) % 8) * 0.035;
      dummy.position.set(pos.x, 1.15 * s, pos.z);
      dummy.rotation.set(0, i * 0.8, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(pos.x, 3.2 * s, pos.z);
      dummy.scale.set(s * 1.08, s * 0.88, s * 1.08);
      dummy.updateMatrix();
      crowns.setMatrixAt(i, dummy.matrix);

      if (isCherry) {
        color.setHSL(0.95, 0.65, 0.84 + (i % 3) * 0.025);
      } else {
        color.setHSL(0.28 + ((i % 5) - 2) * 0.015, 0.38, 0.24 + (i % 4) * 0.025);
      }
      crowns.setColorAt(i, color);
    });
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    g.add(trunks, crowns);
  };

  spawnTrees(filteredGreen, false);
  spawnTrees(filteredCherry, true);

  complexGroup.add(g);
}

/**
 * 풍림아이원 1단지 apartment complex with facade template, building numbers, and internal landscaping.
 */
export function buildImmediateSurroundings() {
  const group = new THREE.Group();
  group.name = 'ImmediateSurroundingsGroup';

  const complexGroup = new THREE.Group();
  complexGroup.name = 'Complex1Silhouettes';

  // Grass pad shaped to fill the exact Complex 1 interior bounded by neRoad, neLeg, and the curved outer OSM road
  const padShape = new THREE.Shape();
  const xMin = 189;
  const xMax = 424;
  const zMin = -64;
  const zMax = 244;
  const rNW = 36;
  const rNE = 16;

  padShape.moveTo(xMin, -zMax);
  padShape.lineTo(xMin, -zMin);
  padShape.lineTo(xMax - rNW, -zMin);
  padShape.quadraticCurveTo(xMax, -zMin, xMax, -(zMin + rNW));
  padShape.lineTo(xMax, -(zMax - rNE));
  padShape.quadraticCurveTo(xMax, -zMax, xMax - rNE, -zMax);
  padShape.closePath();

  const padMesh = new THREE.Mesh(
    new THREE.ShapeGeometry(padShape, 16),
    new THREE.MeshStandardMaterial({
      color: 0x455c42,
      roughness: 0.95,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    }),
  );
  padMesh.rotation.x = -Math.PI / 2;
  padMesh.position.y = 0.03;
  padMesh.receiveShadow = true;
  complexGroup.add(padMesh);

  buildComplex1Landscaping(complexGroup);

  const roofMat = new THREE.MeshStandardMaterial({ color: 0x64766c, roughness: 0.88 });
  const pergolaMat = new THREE.MeshStandardMaterial({ color: 0xdce2e8, roughness: 0.55 });
  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  const pergolaSpecs = [];

  const matCache = new Map();
  const getBoxMaterials = (floors, label) => {
    const key = `${floors}-${label}`;
    if (matCache.has(key)) return matCache.get(key);
    const frontMat = new THREE.MeshStandardMaterial({
      map: getComplex1FrontTexture(floors),
      roughness: 0.78,
    });
    const sideMat = new THREE.MeshStandardMaterial({
      map: getComplex1SideTexture(floors, label),
      roughness: 0.82,
    });
    const mats = [sideMat, sideMat, roofMat, sideMat, frontMat, frontMat];
    matCache.set(key, mats);
    return mats;
  };

  const addBox = (px, py, wPx, hPx, heightM, floors, label) => {
    const pos = toLocal(px, py);
    const lenX = hPx * S_X;
    const depZ = wPx * S_Z;
    const mesh = new THREE.Mesh(unitBoxGeo, getBoxMaterials(floors, label));
    mesh.scale.set(lenX, heightM, depZ);
    mesh.position.set(pos.x, heightM * 0.5, pos.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    complexGroup.add(mesh);

    if (lenX > 22) {
      pergolaSpecs.push({ x: pos.x - lenX * 0.36, y: heightM + 1.1, z: pos.z, sx: 6.5, sz: depZ + 1.8 });
      pergolaSpecs.push({ x: pos.x + lenX * 0.36, y: heightM + 1.1, z: pos.z, sx: 6.5, sz: depZ + 1.8 });
    } else {
      pergolaSpecs.push({ x: pos.x, y: heightM + 1.1, z: pos.z, sx: lenX * 0.65, sz: depZ + 1.6 });
    }
  };

  for (const b of COMPLEX1_BLOCKS) {
    const heightM = b.floors * 2.9 + 1.5;
    if (b.type === 'L') {
      const barD = b.h * 0.45;
      const legW = b.w * 0.45;
      const legH = b.h - barD;
      addBox(b.cx, b.cy + b.h * 0.5 - barD * 0.5, b.w, barD, heightM, b.floors, b.id);
      addBox(b.cx + b.w * 0.5 - legW * 0.5, b.cy - barD * 0.5, legW, legH, heightM, b.floors, b.id);
    } else {
      addBox(b.cx, b.cy, b.w, b.h, heightM, b.floors, b.id);
    }
  }

  if (pergolaSpecs.length > 0) {
    const pergolas = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.25, 1), pergolaMat, pergolaSpecs.length);
    pergolas.castShadow = true;
    const dummy = new THREE.Object3D();
    pergolaSpecs.forEach((p, i) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.scale.set(p.sx, 1, p.sz);
      dummy.updateMatrix();
      pergolas.setMatrixAt(i, dummy.matrix);
    });
    pergolas.instanceMatrix.needsUpdate = true;
    complexGroup.add(pergolas);
  }

  group.add(complexGroup);
  group.add(buildEoullimLandscaping());
  return group;
}

/**
 * Builds the internal landscaping, promenades, parking bays, playground,
 * sports court, stream, and cherry blossom trees for Kumho Eoullim (south of school).
 */
function buildEoullimLandscaping() {
  const eGroup = new THREE.Group();
  eGroup.name = 'KumhoEoullimLandscaping';

  // Parcel bounds inside the 4 surrounding roads (swLeg, seExtLeg, west 15M, south 15M)
  const xMin = -50;
  const xMax = 169;
  const zMin = 263;
  const zMax = 472;
  const width = xMax - xMin;
  const depth = zMax - zMin;
  const cx = (xMin + xMax) * 0.5;
  const cz = (zMin + zMax) * 0.5;

  // 1. Base green grass pad strictly inside Eoullim's bounding roads
  const grassGeo = new THREE.PlaneGeometry(width, depth);
  const grassMat = new THREE.MeshStandardMaterial({
    map: createComplex1GrassTexture(Math.round(width / 8), Math.round(depth / 8)),
    roughness: 0.94,
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 2,
  });
  const grassMesh = new THREE.Mesh(grassGeo, grassMat);
  grassMesh.rotation.x = -Math.PI / 2;
  grassMesh.position.set(cx, 0.025, cz);
  grassMesh.receiveShadow = true;
  eGroup.add(grassMesh);

  // 2. Terracotta central E-W & N-S pedestrian promenades
  const brickMat = new THREE.MeshStandardMaterial({
    color: 0x9c6b53,
    roughness: 0.88,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const ewProm = new THREE.Mesh(new THREE.PlaneGeometry(208, 7.5), brickMat);
  ewProm.rotation.x = -Math.PI / 2;
  ewProm.position.set(60, 0.042, 372);
  ewProm.receiveShadow = true;
  eGroup.add(ewProm);

  const nsProm = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 202), brickMat);
  nsProm.rotation.x = -Math.PI / 2;
  nsProm.position.set(88, 0.042, 367);
  nsProm.receiveShadow = true;
  eGroup.add(nsProm);

  // 3. Internal asphalt parking lots & loop roads
  const asphaltMat = new THREE.MeshStandardMaterial({
    color: 0x484d55,
    roughness: 0.86,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const addParkingPad = (px, pz, w, d) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), asphaltMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(px, 0.038, pz);
    m.receiveShadow = true;
    eGroup.add(m);
  };
  addParkingPad(60, 324, 198, 12);
  addParkingPad(134, 408, 42, 30);
  addParkingPad(-2, 408, 38, 30);

  // 4. Playground plaza (어린이놀이터)
  const playPlaza = new THREE.Mesh(
    new THREE.CircleGeometry(13, 24),
    new THREE.MeshStandardMaterial({ color: 0xd5c3a4, roughness: 0.88 }),
  );
  playPlaza.rotation.x = -Math.PI / 2;
  playPlaza.position.set(42, 0.048, 392);
  playPlaza.receiveShadow = true;
  eGroup.add(playPlaza);

  const playColors = [0xc94a4a, 0xe08b36, 0x3b7fb8, 0x4c9a57];
  [
    [38, 389, 3.2],
    [46, 391, 2.8],
    [41, 396, 2.6],
    [46, 396, 2.2],
  ].forEach(([px, pz, r], idx) => {
    const matDisc = new THREE.Mesh(
      new THREE.CircleGeometry(r, 16),
      new THREE.MeshStandardMaterial({ color: playColors[idx % playColors.length], roughness: 0.82 }),
    );
    matDisc.rotation.x = -Math.PI / 2;
    matDisc.position.set(px, 0.056, pz);
    eGroup.add(matDisc);
  });

  // 5. Sports court (운동시설)
  const court = new THREE.Mesh(
    new THREE.PlaneGeometry(22, 13),
    new THREE.MeshStandardMaterial({ color: 0x2f6b56, roughness: 0.85 }),
  );
  court.rotation.x = -Math.PI / 2;
  court.position.set(44, 0.048, 432);
  court.receiveShadow = true;
  eGroup.add(court);

  const courtLine = new THREE.Mesh(
    new THREE.RingGeometry(2.1, 2.35, 20),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7 }),
  );
  courtLine.rotation.x = -Math.PI / 2;
  courtLine.position.set(44, 0.055, 432);
  eGroup.add(courtLine);

  // 6. Rest plazas (휴게소) & garden pond/stream (수경시설)
  for (const [rx, rz, rad] of [
    [68, 354, 7.5],
    [92, 444, 8.5],
  ]) {
    const rest = new THREE.Mesh(
      new THREE.CircleGeometry(rad, 20),
      new THREE.MeshStandardMaterial({ color: 0xcabca5, roughness: 0.88 }),
    );
    rest.rotation.x = -Math.PI / 2;
    rest.position.set(rx, 0.046, rz);
    rest.receiveShadow = true;
    eGroup.add(rest);
  }

  const stream = new THREE.Mesh(
    new THREE.PlaneGeometry(54, 4.2),
    new THREE.MeshStandardMaterial({ color: 0x4c8da3, roughness: 0.25, metalness: 0.15 }),
  );
  stream.rotation.x = -Math.PI / 2;
  stream.rotation.z = 0.08;
  stream.position.set(126, 0.046, 460);
  eGroup.add(stream);

  // 7. Perimeter green trees & interior pink cherry blossom avenues
  const treeSpecs = [];
  for (let x = xMin + 6; x <= xMax - 6; x += 11) {
    treeSpecs.push({ x, z: zMin + 3.5, pink: false, scale: 0.85 });
    treeSpecs.push({ x, z: zMax - 3.5, pink: false, scale: 0.85 });
  }
  for (let z = zMin + 12; z <= zMax - 12; z += 12) {
    treeSpecs.push({ x: xMin + 3.5, z, pink: false, scale: 0.85 });
    treeSpecs.push({ x: xMax - 3.5, z, pink: false, scale: 0.85 });
  }
  for (let x = -38; x <= 156; x += 11) {
    treeSpecs.push({ x, z: 365.5, pink: true, scale: 0.82 });
    treeSpecs.push({ x, z: 378.5, pink: true, scale: 0.82 });
  }
  for (let z = 276; z <= 456; z += 14) {
    treeSpecs.push({ x: 82.5, z, pink: true, scale: 0.8 });
    treeSpecs.push({ x: 93.5, z, pink: true, scale: 0.8 });
  }

  const count = treeSpecs.length;
  const trunkGeo = new THREE.CylinderGeometry(0.14, 0.22, 2.2, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4738, roughness: 0.92 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  trunks.castShadow = true;

  const crownGeo = new THREE.DodecahedronGeometry(1.9, 1);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, count);
  crowns.castShadow = true;
  crowns.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  treeSpecs.forEach((t, i) => {
    dummy.position.set(t.x, 1.1 * t.scale, t.z);
    dummy.scale.set(t.scale, t.scale, t.scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(t.x, 3.2 * t.scale, t.z);
    dummy.scale.set(t.scale * 1.05, t.scale * 0.9, t.scale * 1.05);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);

    if (t.pink) {
      color.setHex(i % 2 === 0 ? 0xe8a8ba : 0xf0bdd0);
    } else {
      color.setHex(i % 2 === 0 ? 0x3b6936 : 0x4b7d42);
    }
    crowns.setColorAt(i, color);
  });
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  eGroup.add(trunks, crowns);

  return eGroup;
}
