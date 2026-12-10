import * as THREE from 'three';

// Deterministic PRNG so the Songdo skyline layout is reproducible across loads
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createFacadeTexture(bgHex, winHex, accentHex, cols, rows) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const cellW = canvas.width / cols;
  const cellH = canvas.height / rows;
  const padX = Math.max(2, cellW * 0.18);
  const padY = Math.max(2, cellH * 0.22);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = (r * 7 + c * 13) % 11 === 0;
      ctx.fillStyle = lit ? accentHex : winHex;
      ctx.fillRect(
        c * cellW + padX * 0.5,
        r * cellH + padY * 0.5,
        cellW - padX,
        cellH - padY,
      );
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createRoadTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Sidewalk edges + dark asphalt carriageways + center yellow double-line + dashed lane lines
  ctx.fillStyle = '#6f7782';
  ctx.fillRect(0, 0, 22, 256);
  ctx.fillRect(234, 0, 22, 256);

  ctx.fillStyle = '#2b303a';
  ctx.fillRect(22, 0, 212, 256);

  // Outer white shoulder lines
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(28, 0, 3, 256);
  ctx.fillRect(225, 0, 3, 256);

  // Dashed lane dividers
  ctx.fillStyle = '#e2e8f0';
  for (let y = 8; y < 256; y += 36) {
    ctx.fillRect(74, y, 3, 20);
    ctx.fillRect(179, y, 3, 20);
  }

  // Center double yellow line
  ctx.fillStyle = '#eab308';
  ctx.fillRect(123, 0, 4, 256);
  ctx.fillRect(129, 0, 4, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function addCableStayedBridge(parentGroup) {
  const bridgeGroup = new THREE.Group();
  bridgeGroup.name = 'SongdoWaterfrontBridge';

  // Runs N-S slightly diagonal across the west bay around x = -860m
  const bridgeX = -860;
  const bridgeLength = 2600;
  const deckY = 26;

  const roadTex = createRoadTexture();
  roadTex.repeat.set(1, 56);

  const deckMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    roughness: 0.72,
    metalness: 0.1,
  });
  const deckGeo = new THREE.BoxGeometry(28, 2.2, bridgeLength);
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.set(bridgeX, deckY, 0);
  bridgeGroup.add(deck);

  const railMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.4,
    metalness: 0.35,
  });
  const railGeo = new THREE.BoxGeometry(0.9, 1.8, bridgeLength);
  [-13.5, 13.5].forEach((offsetX) => {
    const rail = new THREE.Mesh(railGeo, railMat);
    rail.position.set(bridgeX + offsetX, deckY + 1.8, 0);
    bridgeGroup.add(rail);
  });

  // Twin diamond-shaped cable-stayed pylons (Incheon Bridge silhouette)
  const pylonMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.35,
    metalness: 0.25,
  });
  const cableMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.3,
    metalness: 0.5,
  });

  const legGeo = new THREE.BoxGeometry(4.2, 138, 5.2);
  const crossBeamGeo = new THREE.BoxGeometry(36, 4.5, 4.8);
  const pylonZPositions = [-220, 220];

  pylonZPositions.forEach((pz) => {
    const pylon = new THREE.Group();
    pylon.position.set(bridgeX, 0, pz);

    // Lower pier foundation in bay
    const pier = new THREE.Mesh(new THREE.BoxGeometry(40, deckY + 4, 14), pylonMat);
    pier.position.y = (deckY - 2) * 0.5;
    pylon.add(pier);

    // Twin inclined concrete legs converging toward the top
    [-1, 1].forEach((side) => {
      const leg = new THREE.Mesh(legGeo, pylonMat);
      leg.position.set(side * 12, 74, 0);
      leg.rotation.z = side * 0.085;
      pylon.add(leg);
    });

    [48, 102, 136].forEach((cy, idx) => {
      const beam = new THREE.Mesh(crossBeamGeo, pylonMat);
      beam.scale.x = 1 - idx * 0.22;
      beam.position.y = cy;
      pylon.add(beam);
    });

    // Fanning stay cables
    for (let i = 1; i <= 7; i++) {
      const span = 22 + i * 24;
      const topY = 92 + i * 6.2;
      [-1, 1].forEach((dirZ) => {
        const dx = 0;
        const dy = topY - (deckY + 1.2);
        const dz = dirZ * span;
        const len = Math.sqrt(dx * dx + dy * dy + dz * dz);

        [-11.5, 11.5].forEach((sideX) => {
          const cable = new THREE.Mesh(
            new THREE.CylinderGeometry(0.18, 0.18, len, 5),
            cableMat,
          );
          cable.position.set(sideX, (topY + deckY + 1.2) * 0.5, dz * 0.5);
          cable.quaternion.setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            new THREE.Vector3(0, dy, dz).normalize(),
          );
          pylon.add(cable);
        });
      });
    }

    bridgeGroup.add(pylon);
  });

  parentGroup.add(bridgeGroup);
}

export function buildSurroundingCity(parentGroup) {
  const rand = mulberry32(1510613);
  const cityRoot = new THREE.Group();
  cityRoot.name = 'SongdoSurroundingCity';

  // 1. Songdo Coastal Waterfront (West of x = -460m) + Embankment + Waterfront Park Strip
  const seaMat = new THREE.MeshStandardMaterial({
    color: 0x1c4b6e,
    roughness: 0.22,
    metalness: 0.42,
  });
  const seaMesh = new THREE.Mesh(new THREE.PlaneGeometry(1480, 3400), seaMat);
  seaMesh.rotation.x = -Math.PI / 2;
  seaMesh.position.set(-1200, -0.35, 0);
  cityRoot.add(seaMesh);

  // Subtle sun-glint channel strip
  const waveBand = new THREE.Mesh(
    new THREE.PlaneGeometry(420, 3200),
    new THREE.MeshStandardMaterial({
      color: 0x25638d,
      roughness: 0.18,
      metalness: 0.5,
      transparent: true,
      opacity: 0.55,
    }),
  );
  waveBand.rotation.x = -Math.PI / 2;
  waveBand.position.set(-860, -0.3, 0);
  cityRoot.add(waveBand);

  // Concrete coastal seawall / boardwalk along x = -460m
  const seawall = new THREE.Mesh(
    new THREE.BoxGeometry(10, 2.0, 3400),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.78 }),
  );
  seawall.position.set(-460, 0.2, 0);
  cityRoot.add(seawall);

  // Coastal green park strip (x = -455..-395m)
  const waterfrontPark = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 3200),
    new THREE.MeshStandardMaterial({ color: 0x355e3b, roughness: 0.92 }),
  );
  waterfrontPark.rotation.x = -Math.PI / 2;
  waterfrontPark.position.set(-425, 0.04, 0);
  cityRoot.add(waterfrontPark);

  addCableStayedBridge(cityRoot);

  // 2. Arterial Songdo Avenues (leaving central tower plaza r < 205m completely clear)
  const avenueLines = [-370, -235, 235, 450, 680, 930, 1200];
  const roadTexEW = createRoadTexture();
  roadTexEW.repeat.set(1, 36);
  const roadTexNS = createRoadTexture();
  roadTexNS.repeat.set(1, 36);

  const roadMatEW = new THREE.MeshStandardMaterial({ map: roadTexEW, roughness: 0.85 });
  const roadMatNS = new THREE.MeshStandardMaterial({ map: roadTexNS, roughness: 0.85 });

  // N-S Avenues (between x = -380 and x = 1480)
  avenueLines.forEach((ax) => {
    if (ax < -390) return;
    const isRingBlocked = Math.abs(ax) < 208;
    if (isRingBlocked) {
      // Split N and S around the r = 205m tower precinct
      [-1, 1].forEach((dirZ) => {
        const len = 1280;
        const cz = dirZ * (208 + len * 0.5);
        const seg = new THREE.Mesh(new THREE.PlaneGeometry(24, len), roadMatNS);
        seg.rotation.x = -Math.PI / 2;
        seg.position.set(ax, 0.08, cz);
        cityRoot.add(seg);
      });
    } else {
      const road = new THREE.Mesh(new THREE.PlaneGeometry(24, 2900), roadMatNS);
      road.rotation.x = -Math.PI / 2;
      road.position.set(ax, 0.08, 0);
      cityRoot.add(road);
    }
  });

  // E-W Avenues (from seawall x = -455 eastwards to x = 1480)
  [-930, -680, -450, -235, 235, 450, 680, 930, 1200].forEach((az) => {
    const startX = -455;
    const endX = 1480;
    const width = endX - startX;
    const cx = (startX + endX) * 0.5;
    const road = new THREE.Mesh(new THREE.PlaneGeometry(width, 24), roadMatEW);
    road.rotation.x = -Math.PI / 2;
    road.rotation.z = Math.PI / 2;
    road.position.set(cx, 0.075, az);
    cityRoot.add(road);
  });

  // Ring Boulevard apron connector at r = 212m..228m connecting South bridge & West/North/East
  const ringBoulevard = new THREE.Mesh(
    new THREE.RingGeometry(205, 227, 72),
    new THREE.MeshStandardMaterial({ color: 0x333945, roughness: 0.88 }),
  );
  ringBoulevard.rotation.x = -Math.PI / 2;
  ringBoulevard.position.y = 0.065;
  cityRoot.add(ringBoulevard);

  // 3. Green complex pads in residential & waterfront urban blocks
  const blockGreenMat = new THREE.MeshStandardMaterial({
    color: 0x2f4d35,
    roughness: 0.94,
  });
  const parkPadGeo = new THREE.PlaneGeometry(165, 165);
  const blockXCenters = [-305, 342, 565, 805, 1065];
  const blockZCenters = [-805, -565, -342, 0, 342, 565, 805];
  const greenTransforms = [];
  blockXCenters.forEach((bx) => {
    blockZCenters.forEach((bz) => {
      if (Math.hypot(bx, bz) < 300) return;
      if ((Math.abs(Math.round(bx + bz)) % 3) === 0 || bx > 400) {
        greenTransforms.push({ x: bx, z: bz });
      }
    });
  });

  if (greenTransforms.length > 0) {
    const greenPads = new THREE.InstancedMesh(parkPadGeo, blockGreenMat, greenTransforms.length);
    const dummy = new THREE.Object3D();
    greenTransforms.forEach((pos, idx) => {
      dummy.position.set(pos.x, 0.035, pos.z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      greenPads.setMatrixAt(idx, dummy.matrix);
    });
    greenPads.instanceMatrix.needsUpdate = true;
    cityRoot.add(greenPads);
  }

  // 4. Generate 650+ urban Songdo buildings outside r = 235m and road corridors
  const officeSpecs = [];
  const aptSpecs = [];
  const midSpecs = [];
  const treeSpecs = [];

  const roadCorridorsX = [-370, -235, 235, 450, 680, 930, 1200];
  const roadCorridorsZ = [-930, -680, -450, -235, 235, 450, 680, 930, 1200];

  const isClearOfAvenues = (x, z, halfFootprint) => {
    for (let i = 0; i < roadCorridorsX.length; i++) {
      if (Math.abs(x - roadCorridorsX[i]) < 15 + halfFootprint) return false;
    }
    for (let i = 0; i < roadCorridorsZ.length; i++) {
      if (Math.abs(z - roadCorridorsZ[i]) < 15 + halfFootprint) return false;
    }
    return true;
  };

  // Candidate grid sampling across Songdo CBD & residential districts
  for (let gx = -385; gx <= 1380; gx += 48) {
    for (let gz = -1320; gz <= 1320; gz += 48) {
      const jitterX = (rand() - 0.5) * 14;
      const jitterZ = (rand() - 0.5) * 14;
      const x = gx + jitterX;
      const z = gz + jitterZ;

      if (x < -388) continue; // keep coastal park & sea clear
      const dist = Math.hypot(x, z);
      if (dist < 245 || dist > 1580) continue;

      const rotY = rand() < 0.85 ? 0 : (rand() < 0.5 ? Math.PI * 0.5 : (rand() - 0.5) * 0.25);

      // Inner Songdo IBD CBD zone (high-rise glass curtain-wall skyline around the tower)
      if (dist < 620 && x > -340 && rand() < 0.58) {
        const w = 22 + rand() * 18;
        const d = 22 + rand() * 18;
        const halfF = Math.max(w, d) * 0.55;
        if (!isClearOfAvenues(x, z, halfF)) continue;
        // Graduated skyline height up to ~245m (tower remains undisputed 613m focal spire)
        const h = dist < 420 ? 95 + rand() * 150 : 68 + rand() * 110;
        officeSpecs.push({ x, z, w, d, h, rotY });
      } else if (x > 260 && rand() < 0.62) {
        // Korean high-rise apartment slab complexes (East / NE / SE Songdo)
        const wide = rand() < 0.5;
        const w = wide ? 34 + rand() * 16 : 13 + rand() * 4;
        const d = wide ? 13 + rand() * 4 : 34 + rand() * 16;
        const halfF = Math.max(w, d) * 0.55;
        if (!isClearOfAvenues(x, z, halfF)) continue;
        const h = 48 + rand() * 78;
        aptSpecs.push({ x, z, w, d, h, rotY: 0 });
      } else if (rand() < 0.72) {
        // Mid-rise commercial / research / campus buildings
        const w = 18 + rand() * 18;
        const d = 16 + rand() * 18;
        const halfF = Math.max(w, d) * 0.55;
        if (!isClearOfAvenues(x, z, halfF)) continue;
        const h = 18 + rand() * 34;
        midSpecs.push({ x, z, w, d, h, rotY });
      }
    }
  }

  // Unit box geometry anchored at bottom y = 0..1 for clean scaling
  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  unitBoxGeo.translate(0, 0.5, 0);

  const dummy = new THREE.Object3D();

  // Glass Curtain-Wall Office Towers
  if (officeSpecs.length > 0) {
    const officeTex = createFacadeTexture('#1a3958', '#38bdf8', '#fde68a', 8, 20);
    const officeMat = new THREE.MeshStandardMaterial({
      map: officeTex,
      roughness: 0.28,
      metalness: 0.45,
    });
    const officeInst = new THREE.InstancedMesh(unitBoxGeo, officeMat, officeSpecs.length);

    // Rooftop crown caps
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.4,
      metalness: 0.3,
    });
    const crownInst = new THREE.InstancedMesh(unitBoxGeo, crownMat, officeSpecs.length);

    const color = new THREE.Color();
    const tints = [0xdbeafe, 0xc7d2fe, 0xe0f2fe, 0xcbd5e1];
    officeSpecs.forEach((b, i) => {
      dummy.position.set(b.x, 0, b.z);
      dummy.rotation.set(0, b.rotY, 0);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.updateMatrix();
      officeInst.setMatrixAt(i, dummy.matrix);
      color.setHex(tints[i % tints.length]);
      officeInst.setColorAt(i, color);

      dummy.position.set(b.x, b.h, b.z);
      dummy.scale.set(b.w * 0.72, 3.2, b.d * 0.72);
      dummy.updateMatrix();
      crownInst.setMatrixAt(i, dummy.matrix);
    });
    officeInst.instanceMatrix.needsUpdate = true;
    if (officeInst.instanceColor) officeInst.instanceColor.needsUpdate = true;
    crownInst.instanceMatrix.needsUpdate = true;
    cityRoot.add(officeInst, crownInst);
  }

  // Korean Apartment Slabs
  if (aptSpecs.length > 0) {
    const aptTex = createFacadeTexture('#dbd6cc', '#334155', '#fef3c7', 10, 18);
    const aptMat = new THREE.MeshStandardMaterial({
      map: aptTex,
      roughness: 0.72,
      metalness: 0.08,
    });
    const aptInst = new THREE.InstancedMesh(unitBoxGeo, aptMat, aptSpecs.length);
    const color = new THREE.Color();
    const aptTints = [0xffffff, 0xf3f0e8, 0xe7e5df, 0xede9e1];
    aptSpecs.forEach((b, i) => {
      dummy.position.set(b.x, 0, b.z);
      dummy.rotation.set(0, b.rotY, 0);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.updateMatrix();
      aptInst.setMatrixAt(i, dummy.matrix);
      color.setHex(aptTints[i % aptTints.length]);
      aptInst.setColorAt(i, color);
    });
    aptInst.instanceMatrix.needsUpdate = true;
    if (aptInst.instanceColor) aptInst.instanceColor.needsUpdate = true;
    cityRoot.add(aptInst);
  }

  // Mid-Rise Commercial & Campus Blocks
  if (midSpecs.length > 0) {
    const midTex = createFacadeTexture('#949088', '#1e293b', '#fef08a', 8, 8);
    const midMat = new THREE.MeshStandardMaterial({
      map: midTex,
      roughness: 0.65,
      metalness: 0.14,
    });
    const midInst = new THREE.InstancedMesh(unitBoxGeo, midMat, midSpecs.length);
    const color = new THREE.Color();
    const midTints = [0xe2e8f0, 0xd6d3d1, 0xcbd5e1, 0xe7e5e4];
    midSpecs.forEach((b, i) => {
      dummy.position.set(b.x, 0, b.z);
      dummy.rotation.set(0, b.rotY, 0);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.updateMatrix();
      midInst.setMatrixAt(i, dummy.matrix);
      color.setHex(midTints[i % midTints.length]);
      midInst.setColorAt(i, color);
    });
    midInst.instanceMatrix.needsUpdate = true;
    if (midInst.instanceColor) midInst.instanceColor.needsUpdate = true;
    cityRoot.add(midInst);
  }

  // 5. Instanced Street & Waterfront Park Trees (~450)
  for (let z = -1250; z <= 1250; z += 44) {
    // Waterfront park trees
    treeSpecs.push({ x: -435 + (rand() - 0.5) * 14, z: z + (rand() - 0.5) * 10, s: 1.0 + rand() * 0.5 });
    treeSpecs.push({ x: -408 + (rand() - 0.5) * 10, z: z + 18 + (rand() - 0.5) * 10, s: 0.9 + rand() * 0.4 });
  }
  [-235, 235, 450, 680].forEach((ax) => {
    for (let z = -1050; z <= 1050; z += 56) {
      if (Math.hypot(ax, z) < 232) continue;
      treeSpecs.push({ x: ax - 14.5, z, s: 0.85 + rand() * 0.35 });
      treeSpecs.push({ x: ax + 14.5, z, s: 0.85 + rand() * 0.35 });
    }
  });

  if (treeSpecs.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.45, 0.6, 3.6, 6);
    trunkGeo.translate(0, 1.8, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 });

    const crownGeo = new THREE.IcosahedronGeometry(3.2, 1);
    crownGeo.translate(0, 5.4, 0);
    const crownMat = new THREE.MeshStandardMaterial({ color: 0x4d7c3f, roughness: 0.86 });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeSpecs.length);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeSpecs.length);
    const color = new THREE.Color();
    const leafTints = [0x65a30d, 0x4d7c0f, 0x15803d, 0x84cc16];

    treeSpecs.forEach((t, i) => {
      dummy.position.set(t.x, 0, t.z);
      dummy.rotation.set(0, rand() * Math.PI, 0);
      dummy.scale.set(t.s, t.s, t.s);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      crowns.setMatrixAt(i, dummy.matrix);
      color.setHex(leafTints[i % leafTints.length]);
      crowns.setColorAt(i, color);
    });
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    cityRoot.add(trunks, crowns);
  }

  parentGroup.add(cityRoot);

  return {
    cityRoot,
    stats: {
      officeCount: officeSpecs.length,
      aptCount: aptSpecs.length,
      midCount: midSpecs.length,
      treeCount: treeSpecs.length,
    },
  };
}
