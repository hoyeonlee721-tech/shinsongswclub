import * as THREE from 'three';

const iaanTexCache = new Map();

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function attachDevInfo(obj, code, heightM, name, floors) {
  obj.userData.devInfo = {
    code,
    name,
    heightM: Number(heightM.toFixed(1)),
    floors,
  };
  return obj;
}

// Exact Overpass footprints in District-01 parcel-local coordinates
const SITE_PARCEL_POLY = [
  [236.3, -256.6],
  [223.9, -249.7],
  [218.6, -201.5],
  [230.1, -190.4],
  [330.1, -185.9],
  [337.9, -190.0],
  [342.3, -251.0],
  [337.5, -259.7],
];

const TOWER_102_POLY = [
  [243.2, -247.1],
  [250.8, -231.9],
  [244.7, -216.1],
  [261.0, -214.4],
  [267.0, -225.0],
  [279.8, -225.1],
  [279.0, -238.8],
  [262.4, -239.3],
  [258.6, -247.0],
  [255.5, -253.0],
];

const TOWER_101_POLY = [
  [292.5, -226.4],
  [311.7, -225.9],
  [321.6, -211.7],
  [330.5, -216.5],
  [325.2, -228.8],
  [335.8, -249.8],
  [324.5, -253.8],
  [316.6, -237.0],
  [301.5, -238.1],
  [292.7, -237.9],
];

const PODIUM_CENTER_POLY = [
  [262.4, -239.3],
  [279.0, -238.8],
  [301.5, -238.1],
  [316.6, -237.0],
  [302.1, -254.7],
  [283.6, -256.6],
  [272.8, -254.1],
  [258.6, -247.0],
];

const PODIUM_WEST_POLY = [
  [243.2, -247.1],
  [233.4, -252.0],
  [229.2, -247.0],
  [228.3, -241.4],
  [231.1, -234.7],
  [228.0, -225.1],
  [228.0, -219.2],
  [230.7, -212.2],
  [227.4, -207.6],
  [227.2, -200.4],
  [230.9, -194.9],
  [261.5, -194.6],
  [261.0, -214.4],
  [244.7, -216.1],
  [250.8, -231.9],
];

function createIaanTowerTexture(dongLabel) {
  const key = `tower-${dongLabel}`;
  if (iaanTexCache.has(key)) return iaanTexCache.get(key);

  const wPx = 512;
  const hPx = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Warm ivory/stone spandrel base (2006 송도 대우 이안 주상복합 외관)
  ctx.fillStyle = '#ddd6ca';
  ctx.fillRect(0, 0, wPx, hPx);

  const floors = 20;
  const floorH = hPx / floors;
  const bays = 6;
  const bayW = wPx / bays;

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    const isPodium = f >= floors - 2; // Lower 2F dark granite podium

    if (isPodium) {
      ctx.fillStyle = '#2d333b';
      ctx.fillRect(0, y, wPx, floorH);
    } else {
      // Spandrel stone band + warm beige-taupe accent band every 5 floors
      ctx.fillStyle = f % 5 === 0 ? '#c4baa8' : '#dcd5c8';
      ctx.fillRect(0, y, wPx, floorH * 0.28);
    }

    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      const winY = isPodium ? y + floorH * 0.14 : y + floorH * 0.28;
      const winH = isPodium ? floorH * 0.78 : floorH * 0.66;

      // Slate-blue / teal-gray curtain-wall glazing
      ctx.fillStyle = isPodium ? '#263847' : '#3a6178';
      ctx.fillRect(bx + 5, winY, bayW - 10, winH);

      // Subtle sky reflection gradient highlight
      ctx.fillStyle = isPodium ? 'rgba(254, 240, 138, 0.2)' : 'rgba(176, 220, 244, 0.24)';
      ctx.fillRect(bx + 8, winY + 3, (bayW - 16) * 0.44, winH * 0.58);

      // Dark bronze-gray aluminum mullions
      ctx.strokeStyle = '#2c353f';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(bx + 5, winY, bayW - 10, winH);
      ctx.fillStyle = '#2c353f';
      ctx.fillRect(bx + bayW * 0.5 - 1.5, winY, 3, winH);
    }
  }

  // Vertical stone corner piers
  ctx.fillStyle = '#cfc7b8';
  ctx.fillRect(0, 0, 14, hPx);
  ctx.fillRect(wPx - 14, 0, 14, hPx);

  // Subtle "iaan" / dong branding near top parapet
  ctx.fillStyle = '#26313d';
  ctx.fillRect(wPx * 0.34, 8, wPx * 0.32, 22);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 13px "Malgun Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`iaan · ${dongLabel}`, wPx * 0.5, 19);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  iaanTexCache.set(key, tex);
  return tex;
}

function createIaanPodiumTexture(variant = 'west') {
  const key = `podium-${variant}`;
  if (iaanTexCache.has(key)) return iaanTexCache.get(key);

  const wPx = 1024;
  const hPx = 256;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Dark charcoal granite commercial podium
  ctx.fillStyle = '#2b3038';
  ctx.fillRect(0, 0, wPx, hPx);

  // Warm sandstone band above 2F cornice
  ctx.fillStyle = '#c8bfb0';
  ctx.fillRect(0, 0, wPx, 18);

  const bays = 8;
  const bayW = wPx / bays;
  for (let f = 0; f < 2; f += 1) {
    const y = f === 0 ? 22 : 136;
    const h = f === 0 ? 96 : 110;
    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      ctx.fillStyle = f === 1 ? '#223342' : '#2a4154';
      ctx.fillRect(bx + 8, y, bayW - 16, h);
      ctx.fillStyle = f === 1 ? 'rgba(253, 230, 138, 0.24)' : 'rgba(186, 224, 245, 0.2)';
      ctx.fillRect(bx + 12, y + 6, (bayW - 24) * 0.48, h * 0.62);
      ctx.strokeStyle = '#1d2229';
      ctx.lineWidth = 3;
      ctx.strokeRect(bx + 8, y, bayW - 16, h);
    }
  }

  // Real tenant storefronts at 컨벤시아대로 55 (이안송도 상가)
  const signs =
    variant === 'west'
      ? [
          [16, 220, 'STARBUCKS 인천송도점', '#00704a', '#ffffff', 124],
          [260, 220, 'daiso 다이소 인천송도1호점', '#dc2626', '#ffffff', 124],
          [508, 220, 'daiso 다이소 1·2F', '#dc2626', '#ffffff', 16],
          [756, 236, '언스카페 · 송도이안', '#78350f', '#fef3c7', 124],
        ]
      : [
          [18, 240, '24시 송도힐동물메디컬센터', '#0f766e', '#ffffff', 124],
          [282, 220, 'SK렌터카 송도점', '#ea580c', '#ffffff', 124],
          [530, 220, 'daiso 다이소 인천송도1호점', '#dc2626', '#ffffff', 16],
          [780, 210, '송도이안 주상복합 상가', '#1e293b', '#f8fafc', 124],
        ];

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const [sx, sw, label, bg, fg, sy] of signs) {
    ctx.fillStyle = bg;
    ctx.fillRect(sx, sy, sw, 26);
    ctx.fillStyle = fg;
    ctx.font = 'bold 14px "Malgun Gothic", sans-serif';
    ctx.fillText(label, sx + sw * 0.5, sy + 13);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  iaanTexCache.set(key, tex);
  return tex;
}

function buildPolygonExtrusion(polyPts, heightM, wallMat, roofColor, tileSpanM = 28, yBase = 0) {
  const group = new THREE.Group();
  const closedPts = [...polyPts, polyPts[0]];

  const positions = [];
  const uvs = [];
  const indices = [];
  let s = 0;
  let vIdx = 0;

  for (let i = 0; i < closedPts.length - 1; i += 1) {
    const [x0, z0] = closedPts[i];
    const [x1, z1] = closedPts[i + 1];
    const segLen = Math.hypot(x1 - x0, z1 - z0);
    if (segLen < 0.2) continue;

    const u0 = s / tileSpanM;
    s += segLen;
    const u1 = s / tileSpanM;

    positions.push(x0, yBase, z0, x1, yBase, z1, x1, yBase + heightM, z1, x0, yBase + heightM, z0);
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
  group.add(wallMesh);

  const shape = new THREE.Shape();
  polyPts.forEach(([px, pz], idx) => {
    if (idx === 0) shape.moveTo(px, -pz);
    else shape.lineTo(px, -pz);
  });
  shape.closePath();

  const roof = new THREE.Mesh(
    new THREE.ShapeGeometry(shape),
    new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.86, side: THREE.DoubleSide }),
  );
  roof.rotation.x = -Math.PI / 2;
  roof.position.y = yBase + heightM + 0.04;
  roof.receiveShadow = true;
  group.add(roof);

  return group;
}

function buildTowerRooftop(cx, cz, wallH, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(cx, wallH, cz);
  g.rotation.y = rotY;

  const phMat = new THREE.MeshStandardMaterial({ color: '#d4cec2', roughness: 0.78 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#39434f', roughness: 0.55 });
  const hvacMat = new THREE.MeshStandardMaterial({ color: '#8f9aa6', roughness: 0.62 });

  // Mechanical penthouse core
  const ph = new THREE.Mesh(new THREE.BoxGeometry(10.5, 4.2, 8.2), phMat);
  ph.position.set(0, 2.1, 0);
  ph.castShadow = true;
  ph.receiveShadow = true;

  const cap = new THREE.Mesh(new THREE.BoxGeometry(11.1, 0.45, 8.8), trimMat);
  cap.position.set(0, 4.35, 0);
  cap.castShadow = true;

  // HVAC louver units
  const hvac1 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.5, 2.4), hvacMat);
  hvac1.position.set(-8.2, 0.75, 1.2);
  hvac1.castShadow = true;
  const hvac2 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.3, 2.2), hvacMat);
  hvac2.position.set(8.0, 0.65, -1.0);
  hvac2.castShadow = true;

  g.add(ph, cap, hvac1, hvac2);
  return g;
}

/**
 * Builds the standalone Songdo Daewoo Iaan Residential & Commercial Complex (이안송도 101·102동 + 상가동)
 * in District-01 parcel-local coordinates so it renders even without OSM Overpass loaded.
 */
export function buildIaanSongdoComplex() {
  const group = new THREE.Group();
  group.name = 'IaanSongdoStandaloneComplex';

  // 1. Site Plaza Base (WAY 384454498)
  const siteShape = new THREE.Shape();
  SITE_PARCEL_POLY.forEach(([px, pz], idx) => {
    if (idx === 0) siteShape.moveTo(px, -pz);
    else siteShape.lineTo(px, -pz);
  });
  siteShape.closePath();

  const sitePad = new THREE.Mesh(
    new THREE.ShapeGeometry(siteShape),
    new THREE.MeshStandardMaterial({ color: '#b4bac2', roughness: 0.92, side: THREE.DoubleSide }),
  );
  sitePad.rotation.x = -Math.PI / 2;
  sitePad.position.y = 0.052;
  sitePad.receiveShadow = true;
  group.add(sitePad);

  // Inner courtyard grass garden (중앙 조경 마당)
  const garden = new THREE.Mesh(
    new THREE.BoxGeometry(46, 0.08, 22),
    new THREE.MeshStandardMaterial({ color: '#456b43', roughness: 0.94 }),
  );
  garden.position.set(288, 0.09, -206);
  garden.receiveShadow = true;
  group.add(garden);

  // Courtyard stone walkway & pergola + benches
  const walkway = new THREE.Mesh(
    new THREE.BoxGeometry(58, 0.04, 5.2),
    new THREE.MeshStandardMaterial({ color: '#c7b8a3', roughness: 0.88 }),
  );
  walkway.position.set(288, 0.075, -206);
  walkway.receiveShadow = true;
  group.add(walkway);

  const pergolaMat = new THREE.MeshStandardMaterial({ color: '#6b4c35', roughness: 0.8 });
  const pergola = new THREE.Group();
  pergola.position.set(288, 0.1, -214);
  for (const [px, pz] of [[-2.4, -1.6], [2.4, -1.6], [-2.4, 1.6], [2.4, 1.6]]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.7, 0.18), pergolaMat);
    post.position.set(px, 1.35, pz);
    post.castShadow = true;
    pergola.add(post);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.16, 3.8), pergolaMat);
  beam.position.set(0, 2.75, 0);
  beam.castShadow = true;
  pergola.add(beam);
  group.add(pergola);

  // Underground parking ramp entry on east driveway beside 101동
  const rampWallMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.78 });
  const rampCanopy = new THREE.Mesh(new THREE.BoxGeometry(8.2, 2.8, 12.5), rampWallMat);
  rampCanopy.position.set(335.5, 1.4, -204);
  rampCanopy.castShadow = true;
  group.add(rampCanopy);

  // 2. Two 20F Curtain-Wall Towers (102동 & 101동)
  const towerH = 65.0;
  const mat102 = new THREE.MeshStandardMaterial({
    map: createIaanTowerTexture('102동'),
    roughness: 0.38,
    metalness: 0.24,
    side: THREE.DoubleSide,
  });
  const mat101 = new THREE.MeshStandardMaterial({
    map: createIaanTowerTexture('101동'),
    roughness: 0.38,
    metalness: 0.24,
    side: THREE.DoubleSide,
  });

  const tower102 = buildPolygonExtrusion(TOWER_102_POLY, towerH, mat102, '#c8c3b8', 24);
  tower102.add(buildTowerRooftop(261, -231, towerH, -0.35));
  group.add(attachDevInfo(tower102, '이안송도-102동', towerH + 4.4, '송도 대우 이안 102동', 20));

  const tower101 = buildPolygonExtrusion(TOWER_101_POLY, towerH, mat101, '#c8c3b8', 24);
  tower101.add(buildTowerRooftop(314, -232, towerH, 0.35));
  group.add(attachDevInfo(tower101, '이안송도-101동', towerH + 4.4, '송도 대우 이안 101동', 20));

  // 3. Connected 2F Commercial Podiums (중앙 연결상가 & 서측 스타벅스·다이소 상가동)
  const podiumH = 8.8;
  const podiumCenterMat = new THREE.MeshStandardMaterial({
    map: createIaanPodiumTexture('center'),
    roughness: 0.62,
    metalness: 0.14,
    side: THREE.DoubleSide,
  });
  const podiumWestMat = new THREE.MeshStandardMaterial({
    map: createIaanPodiumTexture('west'),
    roughness: 0.62,
    metalness: 0.14,
    side: THREE.DoubleSide,
  });

  const podiumCenter = buildPolygonExtrusion(PODIUM_CENTER_POLY, podiumH, podiumCenterMat, '#8d9685', 34);
  group.add(attachDevInfo(podiumCenter, '이안송도-중앙상가', podiumH, '송도이안 상가동 (중앙)', 2));

  const podiumWest = buildPolygonExtrusion(PODIUM_WEST_POLY, podiumH, podiumWestMat, '#8d9685', 42);
  group.add(attachDevInfo(podiumWest, '이안송도-서측상가', podiumH, '송도이안 상가동 (스타벅스·다이소)', 2));

  // Landscaped rooftop planter strips atop the 2F podium decks
  const deckGarden1 = new THREE.Mesh(
    new THREE.BoxGeometry(26, 0.32, 9),
    new THREE.MeshStandardMaterial({ color: '#4d7747', roughness: 0.92 }),
  );
  deckGarden1.position.set(288, podiumH + 0.2, -246);
  const deckGarden2 = new THREE.Mesh(
    new THREE.BoxGeometry(16, 0.32, 22),
    new THREE.MeshStandardMaterial({ color: '#4d7747', roughness: 0.92 }),
  );
  deckGarden2.position.set(239, podiumH + 0.2, -206);
  group.add(deckGarden1, deckGarden2);

  // 4. Instanced Landscaping Trees around perimeter & courtyard
  const treeSpots = [
    [264, -202],
    [275, -197],
    [299, -197],
    [312, -201],
    [266, -214],
    [308, -214],
    [224, -222],
    [224, -238],
    [248, -253],
    [316, -253],
    [336, -234],
    [336, -218],
    [325, -194],
    [244, -192],
  ];
  const rand = seededRand(2006);
  const trunks = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.15, 0.24, 2.5, 7),
    new THREE.MeshStandardMaterial({ color: 0x5c4635, roughness: 0.92 }),
    treeSpots.length,
  );
  const crowns = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(2.05, 1),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86 }),
    treeSpots.length,
  );
  crowns.castShadow = true;
  crowns.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  treeSpots.forEach(([tx, tz], i) => {
    const s = 0.8 + rand() * 0.35;
    dummy.position.set(tx, 1.25 * s, tz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 3.6 * s, tz);
    dummy.scale.set(s * 1.05, s * 0.9, s * 1.05);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);

    col.setHSL(0.28 + (rand() - 0.5) * 0.05, 0.38, 0.24 + rand() * 0.09);
    crowns.setColorAt(i, col);
  });
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  group.add(trunks, crowns);

  return group;
}
