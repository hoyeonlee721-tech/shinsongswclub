import * as THREE from 'three';

function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Generates a high-resolution procedural asphalt + lane marking CanvasTexture
 * matching the SE road photo (4 lanes, yellow hatched median, red slow zones, yellow crosswalks).
 */
function createCarriagewayTexture(road) {
  const widthPx = 4096;
  const heightPx = 256;
  const canvas = document.createElement('canvas');
  canvas.width = widthPx;
  canvas.height = heightPx;
  const ctx = canvas.getContext('2d');

  const xMin = road.xMin;
  const lengthM = road.lengthM;
  const roadW = road.carriagewayWidthM;

  const toPxX = (xM) => ((xM - xMin) / lengthM) * widthPx;
  const toPxW = (wM) => (wM / lengthM) * widthPx;
  const toPxZ = (zOffsetFromCenter) => (0.5 + zOffsetFromCenter / roadW) * heightPx;

  // Base dark asphalt
  ctx.fillStyle = '#363b42';
  ctx.fillRect(0, 0, widthPx, heightPx);

  // Subtle asphalt surface variation
  const rand = seededRandom(101);
  for (let i = 0; i < 6500; i += 1) {
    const px = rand() * widthPx;
    const py = rand() * heightPx;
    const tone = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
    ctx.fillStyle = tone;
    ctx.fillRect(px, py, 3, 2);
  }

  // Red anti-skid school/slow zones (어린이보호구역)
  for (const zone of road.redZones || []) {
    const zx = toPxX(zone.xStart);
    const zw = toPxW(zone.xEnd - zone.xStart);
    ctx.fillStyle = '#8b3e3b';
    ctx.fillRect(zx, 6, zw, heightPx - 12);

    // Subtle longitudinal tire-wear tint
    ctx.fillStyle = 'rgba(42, 22, 22, 0.2)';
    ctx.fillRect(zx, heightPx * 0.2, zw, heightPx * 0.14);
    ctx.fillRect(zx, heightPx * 0.66, zw, heightPx * 0.14);

    // White "30" / "천천히" markings along outer & inner lanes
    ctx.save();
    ctx.fillStyle = 'rgba(240, 244, 248, 0.85)';
    ctx.font = 'bold 17px "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const midX = zx + zw * 0.5;
    ctx.fillText('어린이보호구역', midX, toPxZ(-road.laneWidthM * 1.45));
    ctx.fillText('천천히  30', midX, toPxZ(road.laneWidthM * 1.45));
    ctx.restore();
  }

  // White edge lines (NW & SE edges of carriageway)
  ctx.fillStyle = '#e5eaef';
  ctx.fillRect(0, 5, widthPx, 3.5);
  ctx.fillRect(0, heightPx - 8.5, widthPx, 3.5);

  // Dashed lane dividers between inner and outer lanes (NW side and SE side)
  const laneOffsets = [
    -(road.medianWidthM * 0.5 + road.laneWidthM),
    +(road.medianWidthM * 0.5 + road.laneWidthM),
  ];
  const dashLen = toPxW(4.0);
  const gapLen = toPxW(6.0);
  ctx.fillStyle = '#dde4eb';
  for (const zOff of laneOffsets) {
    const py = toPxZ(zOff) - 1.5;
    for (let px = 0; px < widthPx; px += dashLen + gapLen) {
      ctx.fillRect(px, py, dashLen, 3);
    }
  }

  // Center yellow hatched median (중앙선 + 황색 빗금 안전지대)
  const medTop = toPxZ(-road.medianWidthM * 0.5);
  const medBot = toPxZ(+road.medianWidthM * 0.5);
  const medH = medBot - medTop;

  // Build crosswalk exclusion intervals so median doesn't draw inside crosswalks
  const cwIntervals = (road.crosswalks || []).map((cw) => [
    cw.x - cw.widthM * 0.65,
    cw.x + cw.widthM * 0.65,
  ]);
  const isInsideCrosswalk = (xM) => cwIntervals.some(([a, b]) => xM >= a && xM <= b);

  // Yellow border lines of median
  ctx.fillStyle = road.medianHatches?.color || '#f0b41d';
  const stepM = 0.5;
  for (let xM = xMin; xM < road.xMax; xM += stepM) {
    if (isInsideCrosswalk(xM + stepM * 0.5)) continue;
    const px = toPxX(xM);
    const pw = toPxW(stepM) + 0.5;
    ctx.fillRect(px, medTop, pw, 2.5);
    ctx.fillRect(px, medBot - 2.5, pw, 2.5);
  }

  // Diagonal hatch bars inside the median
  if (road.medianHatches?.enabled) {
    const spacingM = road.medianHatches.stripeSpacingM || 2.4;
    ctx.strokeStyle = road.medianHatches.color || '#f0b41d';
    ctx.lineWidth = 3.2;
    for (let xM = xMin; xM < road.xMax; xM += spacingM) {
      if (isInsideCrosswalk(xM) || isInsideCrosswalk(xM + 1.4)) continue;
      const px0 = toPxX(xM);
      const px1 = toPxX(xM + 1.4);
      ctx.beginPath();
      ctx.moveTo(px0, medBot - 2);
      ctx.lineTo(px1, medTop + 2);
      ctx.stroke();
    }
  }

  // Yellow high-visibility crosswalks + white stop lines
  for (const cw of road.crosswalks || []) {
    const cx = toPxX(cw.x);
    const cwPx = toPxW(cw.widthM);
    const leftPx = cx - cwPx * 0.5;

    // Crosswalk zebra bars across full road width
    ctx.fillStyle = cw.color || '#f2be22';
    const numBars = 11;
    const slotH = (heightPx - 14) / numBars;
    for (let i = 0; i < numBars; i += 1) {
      const by = 7 + i * slotH + slotH * 0.18;
      ctx.fillRect(leftPx, by, cwPx, slotH * 0.64);
    }

    // White stop lines before crosswalk on each direction
    ctx.fillStyle = '#eef2f6';
    const stopOffsetPx = toPxW(2.4);
    ctx.fillRect(leftPx - stopOffsetPx, heightPx * 0.5 + 4, 4, heightPx * 0.5 - 10);
    ctx.fillRect(leftPx + cwPx + stopOffsetPx - 4, 6, 4, heightPx * 0.5 - 10);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/**
 * Generates a tileable Korean sidewalk paver texture (보도블록).
 */
function createSidewalkTexture(repeatX, repeatZ) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#9aa0a6';
  ctx.fillRect(0, 0, 128, 128);

  const colors = ['#989ea4', '#a3a9af', '#8f969c', '#a9afb5'];
  const tile = 32;
  for (let y = 0; y < 128; y += tile) {
    for (let x = 0; x < 128; x += tile) {
      const idx = ((x / tile) + (y / tile) * 2) % colors.length;
      ctx.fillStyle = colors[idx];
      ctx.fillRect(x + 1, y + 1, tile - 2, tile - 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatZ);
  return tex;
}

/**
 * Generates a natural grass/soil ground texture for the NW buffer strip (완충녹지).
 */
function createBufferGrassTexture(repeatX, repeatZ) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#385836';
  ctx.fillRect(0, 0, 128, 128);

  const rand = seededRandom(202);
  for (let i = 0; i < 900; i += 1) {
    ctx.fillStyle = rand() > 0.45 ? 'rgba(72, 118, 66, 0.45)' : 'rgba(34, 52, 32, 0.45)';
    ctx.fillRect(rand() * 128, rand() * 128, 4, 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatZ);
  return tex;
}

/**
 * Builds instanced trees along the NW buffer strip and SE sidewalk, avoiding crosswalk openings.
 */
function buildInstancedTrees(road) {
  const group = new THREE.Group();
  group.name = 'InstancedStreetTrees';

  const treeSpecs = [];
  const rand = seededRandom(303);
  const cwIntervals = (road.crosswalks || []).map((cw) => [
    cw.x - cw.widthM * 0.9,
    cw.x + cw.widthM * 0.9,
  ]);
  const nearCrosswalk = (xM) => cwIntervals.some(([a, b]) => xM >= a && xM <= b);

  // NW buffer strip: 2 staggered rows
  if (road.nwBufferStrip) {
    const zMin = road.nwBufferStrip.zStart;
    const zMax = road.nwBufferStrip.zEnd;
    const rowZs = [zMin + 3.2, zMax - 3.2];
    rowZs.forEach((baseZ, rowIdx) => {
      for (let x = road.xMin + 8; x <= road.xMax - 8; x += 8.5) {
        const jx = x + (rowIdx % 2 === 1 ? 4.0 : 0) + (rand() - 0.5) * 2.2;
        if (jx < road.xMin + 4 || jx > road.xMax - 4 || nearCrosswalk(jx)) continue;
        const jz = baseZ + (rand() - 0.5) * 1.8;
        const scale = 0.85 + rand() * 0.5;
        treeSpecs.push({ x: jx, z: jz, scale, tone: rand() });
      }
    });
  }

  // SE sidewalk tree row (outside carriageway + SE sidewalk edge)
  const seTreeZ = road.centerZ + road.carriagewayWidthM * 0.5 + road.seSidewalkWidthM * 0.55;
  for (let x = road.xMin + 12; x <= road.xMax - 12; x += 14) {
    if (nearCrosswalk(x)) continue;
    treeSpecs.push({
      x: x + (rand() - 0.5) * 1.2,
      z: seTreeZ,
      scale: 0.78 + rand() * 0.28,
      tone: rand(),
    });
  }

  const count = treeSpecs.length;
  if (count === 0) return group;

  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 2.8, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5b4636, roughness: 0.92 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  trunks.castShadow = true;
  trunks.receiveShadow = true;

  const crownGeo = new THREE.DodecahedronGeometry(2.35, 1);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84 });
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, count);
  crowns.castShadow = true;
  crowns.receiveShadow = true;

  const subCrownGeo = new THREE.DodecahedronGeometry(1.65, 1);
  const subCrowns = new THREE.InstancedMesh(subCrownGeo, crownMat, count);
  subCrowns.castShadow = true;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  treeSpecs.forEach((spec, i) => {
    // Trunk
    dummy.position.set(spec.x, 1.4 * spec.scale, spec.z);
    dummy.rotation.set(0, spec.tone * Math.PI * 2, 0);
    dummy.scale.set(spec.scale, spec.scale, spec.scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    // Main foliage crown
    dummy.position.set(spec.x, 4.1 * spec.scale, spec.z);
    dummy.scale.set(spec.scale * 1.05, spec.scale * 0.92, spec.scale * 1.05);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);

    // Secondary offset foliage cluster for organic silhouette
    dummy.position.set(spec.x + 0.85 * spec.scale, 3.6 * spec.scale, spec.z - 0.6 * spec.scale);
    dummy.scale.set(spec.scale * 0.95, spec.scale * 0.88, spec.scale * 0.95);
    dummy.updateMatrix();
    subCrowns.setMatrixAt(i, dummy.matrix);

    // Rich green palette matching the satellite photo
    const hue = 0.28 + (spec.tone - 0.5) * 0.05;
    const sat = 0.36 + spec.tone * 0.12;
    const light = 0.25 + spec.tone * 0.1;
    color.setHSL(hue, sat, light);
    crowns.setColorAt(i, color);
    color.offsetHSL(0.01, -0.02, 0.04);
    subCrowns.setColorAt(i, color);
  });

  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  subCrowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  if (subCrowns.instanceColor) subCrowns.instanceColor.needsUpdate = true;

  group.add(trunks, crowns, subCrowns);
  return group;
}

/**
 * Builds instanced Korean roadside streetlights along NW and SE sidewalks.
 */
function buildInstancedStreetlights(road) {
  const group = new THREE.Group();
  group.name = 'InstancedStreetlights';

  const spacing = road.streetlightSpacingM || 28;
  const nwZ = road.centerZ - road.carriagewayWidthM * 0.5 - 0.7;
  const seZ = road.centerZ + road.carriagewayWidthM * 0.5 + 0.7;

  const placements = [];
  for (let x = road.xMin + 16; x <= road.xMax - 16; x += spacing) {
    placements.push({ x, z: nwZ, dirZ: 1 });
    placements.push({ x: x + spacing * 0.5, z: seZ, dirZ: -1 });
  }

  const count = placements.length;
  if (count === 0) return group;

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x5c646d, metalness: 0.6, roughness: 0.4 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfff5d6,
    emissive: 0xffdf9a,
    emissiveIntensity: 0.35,
    roughness: 0.3,
  });

  const poleGeo = new THREE.CylinderGeometry(0.08, 0.12, 7.6, 8);
  const armGeo = new THREE.BoxGeometry(0.1, 0.1, 2.2);
  const lampGeo = new THREE.BoxGeometry(0.32, 0.12, 0.65);

  const poles = new THREE.InstancedMesh(poleGeo, poleMat, count);
  const arms = new THREE.InstancedMesh(armGeo, poleMat, count);
  const lamps = new THREE.InstancedMesh(lampGeo, lampMat, count);
  poles.castShadow = true;

  const dummy = new THREE.Object3D();
  placements.forEach((p, i) => {
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);

    dummy.position.set(p.x, 3.8, p.z);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x, 7.5, p.z + p.dirZ * 1.0);
    dummy.rotation.set(p.dirZ * -0.14, 0, 0);
    dummy.updateMatrix();
    arms.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x, 7.62, p.z + p.dirZ * 2.0);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    lamps.setMatrixAt(i, dummy.matrix);
  });

  poles.instanceMatrix.needsUpdate = true;
  arms.instanceMatrix.needsUpdate = true;
  lamps.instanceMatrix.needsUpdate = true;

  group.add(poles, arms, lamps);
  return group;
}

function createOneWayCarriagewayTexture() {
  const wPx = 512;
  const hPx = 128;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#353a42';
  ctx.fillRect(0, 0, wPx, hPx);

  const rand = seededRandom(404);
  for (let i = 0; i < 900; i += 1) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(rand() * wPx, rand() * hPx, 3, 2);
  }

  // Solid white outer edge lines (no yellow center line for divided one-way carriageway)
  ctx.fillStyle = '#e5eaef';
  ctx.fillRect(0, 5, wPx, 4);
  ctx.fillRect(0, hPx - 9, wPx, 4);

  // Single crisp white dashed lane divider
  ctx.fillStyle = '#dce3ea';
  for (let x = 14; x < wPx; x += 64) {
    ctx.fillRect(x, hPx * 0.5 - 2, 28, 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  return tex;
}

function buildSwMedianExtension(swRoad, roadGroup, greeneryGroup) {
  const juncLen = swRoad.junctionXMax - swRoad.junctionXMin;
  const juncCx = (swRoad.junctionXMin + swRoad.junctionXMax) * 0.5;
  const cz = swRoad.centerZ;
  const juncW = 18.0; // Matches 7 + 4 + 7m divided avenue width
  const curbH = swRoad.curbHeightM || 0.16;
  const curbW = 0.24;

  // 1. SW 4-Way Junction Asphalt Apron bridging seRoad (14.5m) into 18.0m divided avenue
  const apronMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(juncLen, juncW),
    new THREE.MeshStandardMaterial({
      color: '#353a42',
      roughness: 0.86,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  apronMesh.rotation.x = -Math.PI / 2;
  apronMesh.position.set(juncCx, 0.08, cz);
  apronMesh.receiveShadow = true;
  roadGroup.add(apronMesh);

  // 2. Two 2-lane One-Way Carriageways (NW & SE flanks of garden median)
  const len = swRoad.xMax - swRoad.xMin;
  const cx = (swRoad.xMin + swRoad.xMax) * 0.5;
  const halfW = swRoad.halfCarriagewayWidthM;
  const medW = swRoad.medianWidthM;
  const oneWayTex = createOneWayCarriagewayTexture();
  oneWayTex.repeat.set(Math.max(1, Math.round(len / 18)), 1);
  const oneWayMat = new THREE.MeshStandardMaterial({
    map: oneWayTex,
    roughness: 0.85,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const laneOffsetZ = medW * 0.5 + halfW * 0.5;
  for (const signZ of [-1, 1]) {
    const laneMesh = new THREE.Mesh(new THREE.PlaneGeometry(len, halfW), oneWayMat);
    laneMesh.rotation.x = -Math.PI / 2;
    laneMesh.position.set(cx, 0.08, cz + signZ * laneOffsetZ);
    laneMesh.receiveShadow = true;
    roadGroup.add(laneMesh);
  }

  // 3. Garden-Style Planted Center Median (정원형 중앙분리대)
  const medStart = swRoad.xMin + 2;
  const medEnd = swRoad.xMax - 2;
  const medLen = medEnd - medStart;
  const medCx = (medStart + medEnd) * 0.5;
  const medRadius = medW * 0.5;

  const medCurbMat = new THREE.MeshStandardMaterial({ color: 0xb6bcc2, roughness: 0.88 });
  const medGrassMat = new THREE.MeshStandardMaterial({ color: 0x446941, roughness: 0.94 });

  const medBase = new THREE.Mesh(new THREE.BoxGeometry(medLen - medW, 0.18, medW), medCurbMat);
  medBase.position.set(medCx, 0.09, cz);
  medBase.receiveShadow = true;

  const medGrass = new THREE.Mesh(new THREE.BoxGeometry(medLen - medW, 0.02, medW - 0.36), medGrassMat);
  medGrass.position.set(medCx, 0.19, cz);
  medGrass.receiveShadow = true;
  roadGroup.add(medBase);
  greeneryGroup.add(medGrass);

  for (const endX of [medStart + medRadius, medEnd - medRadius]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(medRadius, medRadius, 0.18, 16), medCurbMat);
    cap.position.set(endX, 0.09, cz);
    cap.receiveShadow = true;
    const capGrass = new THREE.Mesh(
      new THREE.CylinderGeometry(medRadius - 0.18, medRadius - 0.18, 0.02, 16),
      medGrassMat,
    );
    capGrass.position.set(endX, 0.19, cz);
    roadGroup.add(cap);
    greeneryGroup.add(capGrass);
  }

  // Instanced median trees & shrubs inside garden planter
  const medianTreeXs = [];
  const shrubSpecs = [];
  for (let x = medStart + 6; x <= medEnd - 6; x += 14) {
    medianTreeXs.push(x);
    if (x + 7 <= medEnd - 5) {
      shrubSpecs.push({ x: x + 7, z: cz - 0.9 }, { x: x + 7, z: cz + 0.9 });
    }
  }
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  if (medianTreeXs.length > 0) {
    const trunks = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.15, 0.23, 2.4, 7),
      new THREE.MeshStandardMaterial({ color: 0x5b4636, roughness: 0.92 }),
      medianTreeXs.length,
    );
    const crowns = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(1.95, 1),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }),
      medianTreeXs.length,
    );
    crowns.castShadow = true;
    crowns.receiveShadow = true;
    medianTreeXs.forEach((tx, i) => {
      const s = 0.85 + ((i * 19) % 7) * 0.03;
      dummy.position.set(tx, 0.18 + 1.2 * s, cz);
      dummy.rotation.set(0, i * 0.9, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      dummy.position.set(tx, 0.18 + 3.4 * s, cz);
      dummy.scale.set(s * 1.05, s * 0.92, s * 1.05);
      dummy.updateMatrix();
      crowns.setMatrixAt(i, dummy.matrix);
      col.setHSL(0.28, 0.38, 0.25 + (i % 4) * 0.02);
      crowns.setColorAt(i, col);
    });
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    greeneryGroup.add(trunks, crowns);
  }
  if (shrubSpecs.length > 0) {
    const shrubs = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(0.62, 1),
      new THREE.MeshStandardMaterial({ color: 0x3b6a3b, roughness: 0.88 }),
      shrubSpecs.length,
    );
    shrubs.castShadow = true;
    shrubSpecs.forEach((sh, i) => {
      dummy.position.set(sh.x, 0.55, sh.z);
      dummy.rotation.set(0, i * 0.7, 0);
      dummy.scale.set(1.2, 0.75, 1.0);
      dummy.updateMatrix();
      shrubs.setMatrixAt(i, dummy.matrix);
    });
    shrubs.instanceMatrix.needsUpdate = true;
    greeneryGroup.add(shrubs);
  }

  // 4. Outer NW & SE Curbs + Sidewalks + Instanced Streetlights
  const nwEdgeZ = cz - medW * 0.5 - halfW;
  const seEdgeZ = cz + medW * 0.5 + halfW;
  const curbGeo = new THREE.BoxGeometry(len, curbH, curbW);
  const nwCurb = new THREE.Mesh(curbGeo, medCurbMat);
  nwCurb.position.set(cx, curbH * 0.5 + 0.02, nwEdgeZ - curbW * 0.5);
  const seCurb = new THREE.Mesh(curbGeo, medCurbMat);
  seCurb.position.set(cx, curbH * 0.5 + 0.02, seEdgeZ + curbW * 0.5);
  roadGroup.add(nwCurb, seCurb);

  const walkW = Math.max(0.5, (swRoad.sidewalkWidthM || 3.0) - curbW);
  const walkGeo = new THREE.BoxGeometry(len, curbH, walkW);
  const walkMat = new THREE.MeshStandardMaterial({
    map: createSidewalkTexture(Math.round(len / 3), 2),
    roughness: 0.9,
  });
  const nwWalk = new THREE.Mesh(walkGeo, walkMat);
  nwWalk.position.set(cx, curbH * 0.5 + 0.02, nwEdgeZ - curbW - walkW * 0.5);
  nwWalk.receiveShadow = true;
  const seWalk = new THREE.Mesh(walkGeo, walkMat);
  seWalk.position.set(cx, curbH * 0.5 + 0.02, seEdgeZ + curbW + walkW * 0.5);
  seWalk.receiveShadow = true;
  roadGroup.add(nwWalk, seWalk);

  const polesPos = [];
  for (let x = swRoad.xMin + 14; x <= swRoad.xMax - 14; x += 28) {
    polesPos.push({ x, z: nwEdgeZ - 0.65, dirZ: 1 });
    polesPos.push({ x: x + 14, z: seEdgeZ + 0.65, dirZ: -1 });
  }
  if (polesPos.length > 0) {
    const pMat = new THREE.MeshStandardMaterial({ color: 0x5c646d, metalness: 0.6, roughness: 0.4 });
    const lMat = new THREE.MeshStandardMaterial({
      color: 0xfff5d6,
      emissive: 0xffdf9a,
      emissiveIntensity: 0.35,
      roughness: 0.3,
    });
    const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.12, 7.6, 8), pMat, polesPos.length);
    const lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.32, 0.12, 0.7), lMat, polesPos.length);
    poles.castShadow = true;
    polesPos.forEach((p, i) => {
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.position.set(p.x, 3.8, p.z);
      dummy.updateMatrix();
      poles.setMatrixAt(i, dummy.matrix);
      dummy.position.set(p.x, 7.6, p.z + p.dirZ * 1.4);
      dummy.updateMatrix();
      lamps.setMatrixAt(i, dummy.matrix);
    });
    poles.instanceMatrix.needsUpdate = true;
    lamps.instanceMatrix.needsUpdate = true;
    roadGroup.add(poles, lamps);
  }
}

/**
 * Builds the 3D SE road and its adjacent buffer greenery strip in parcel-local coordinates.
 * @returns {{ roadGroup: THREE.Group, greeneryGroup: THREE.Group }}
 */
export function buildSoutheastRoad(road) {
  const roadGroup = new THREE.Group();
  roadGroup.name = 'SoutheastRoadGroup';

  const greeneryGroup = new THREE.Group();
  greeneryGroup.name = 'BufferGreeneryGroup';

  const centerX = (road.xMin + road.xMax) * 0.5;

  // 1. Carriageway mesh
  const roadGeo = new THREE.PlaneGeometry(road.lengthM, road.carriagewayWidthM);
  const roadMat = new THREE.MeshStandardMaterial({
    map: createCarriagewayTexture(road),
    roughness: 0.85,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const carriageway = new THREE.Mesh(roadGeo, roadMat);
  carriageway.rotation.x = -Math.PI / 2;
  carriageway.position.set(centerX, 0.08, road.centerZ);
  carriageway.receiveShadow = true;
  roadGroup.add(carriageway);

  // 2. Raised curbs & sidewalks (NW and SE — offset outside curbW so sidewalks never share top face with curbs)
  const curbH = road.curbHeightM || 0.16;
  const curbW = 0.24;
  const curbGeo = new THREE.BoxGeometry(road.lengthM, curbH, curbW);
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xb6bcc2, roughness: 0.88 });

  const nwEdgeZ = road.centerZ - road.carriagewayWidthM * 0.5;
  const seEdgeZ = road.centerZ + road.carriagewayWidthM * 0.5;

  const nwCurb = new THREE.Mesh(curbGeo, curbMat);
  nwCurb.position.set(centerX, curbH * 0.5 + 0.02, nwEdgeZ - curbW * 0.5);
  nwCurb.receiveShadow = true;

  const seCurb = new THREE.Mesh(curbGeo, curbMat);
  seCurb.position.set(centerX, curbH * 0.5 + 0.02, seEdgeZ + curbW * 0.5);
  seCurb.receiveShadow = true;
  roadGroup.add(nwCurb, seCurb);

  // NW Sidewalk
  const nwWalkW = Math.max(0.5, road.nwSidewalkWidthM - curbW);
  const nwSidewalkGeo = new THREE.BoxGeometry(road.lengthM, curbH, nwWalkW);
  const nwSidewalkMat = new THREE.MeshStandardMaterial({
    map: createSidewalkTexture(Math.round(road.lengthM / 3), 2),
    roughness: 0.9,
  });
  const nwSidewalk = new THREE.Mesh(nwSidewalkGeo, nwSidewalkMat);
  nwSidewalk.position.set(centerX, curbH * 0.5 + 0.02, nwEdgeZ - curbW - nwWalkW * 0.5);
  nwSidewalk.receiveShadow = true;

  // SE Sidewalk
  const seWalkW = Math.max(0.5, road.seSidewalkWidthM - curbW);
  const seSidewalkGeo = new THREE.BoxGeometry(road.lengthM, curbH, seWalkW);
  const seSidewalkMat = new THREE.MeshStandardMaterial({
    map: createSidewalkTexture(Math.round(road.lengthM / 3), 2),
    roughness: 0.9,
  });
  const seSidewalk = new THREE.Mesh(seSidewalkGeo, seSidewalkMat);
  seSidewalk.position.set(centerX, curbH * 0.5 + 0.02, seEdgeZ + curbW + seWalkW * 0.5);
  seSidewalk.receiveShadow = true;
  roadGroup.add(nwSidewalk, seSidewalk);

  // Streetlights on roadGroup
  roadGroup.add(buildInstancedStreetlights(road));

  // 3. NW buffer strip (완충녹지) & instanced trees on greeneryGroup
  if (road.nwBufferStrip) {
    const buf = road.nwBufferStrip;
    const bufGeo = new THREE.PlaneGeometry(road.lengthM, buf.widthM);
    const bufMat = new THREE.MeshStandardMaterial({
      map: createBufferGrassTexture(Math.round(road.lengthM / 10), 2),
      roughness: 0.95,
    });
    const bufGround = new THREE.Mesh(bufGeo, bufMat);
    bufGround.rotation.x = -Math.PI / 2;
    bufGround.position.set(centerX, 0.12, (buf.zStart + buf.zEnd) * 0.5);
    bufGround.receiveShadow = true;
    greeneryGroup.add(bufGround);
  }

  greeneryGroup.add(buildInstancedTrees(road));

  if (road.swMedianRoad) {
    buildSwMedianExtension(road.swMedianRoad, roadGroup, greeneryGroup);
  }

  return { roadGroup, greeneryGroup };
}

function createNeLegTexture(leg, neRoad) {
  const lengthM = leg.zMax - leg.zMin;
  const roadW = neRoad.carriagewayWidthM;
  const widthPx = 2048;
  const heightPx = 256;

  const canvas = document.createElement('canvas');
  canvas.width = widthPx;
  canvas.height = heightPx;
  const ctx = canvas.getContext('2d');

  const toPxX = (zM) => ((zM - leg.zMin) / lengthM) * widthPx;
  const toPxW = (wM) => (wM / lengthM) * widthPx;
  const toPxY = (xOff) => (0.5 - xOff / roadW) * heightPx;

  // Base dark asphalt
  ctx.fillStyle = '#363b42';
  ctx.fillRect(0, 0, widthPx, heightPx);

  const rand = seededRandom(505);
  for (let i = 0; i < 3200; i += 1) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(rand() * widthPx, rand() * heightPx, 3, 2);
  }

  // Red anti-skid slow zone with white diamond crosswalk-ahead markings
  if (leg.redZone) {
    const zx = toPxX(leg.redZone.zStart);
    const zw = toPxW(leg.redZone.zEnd - leg.redZone.zStart);
    ctx.fillStyle = '#8b3e3b';
    ctx.fillRect(zx, 6, zw, heightPx - 12);

    // Draw white diamond (◇) ahead markings & "30" along lanes
    const drawDiamond = (cxPx, cyPx) => {
      ctx.save();
      ctx.strokeStyle = 'rgba(242, 246, 250, 0.88)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(cxPx - 16, cyPx);
      ctx.lineTo(cxPx, cyPx - 9);
      ctx.lineTo(cxPx + 16, cyPx);
      ctx.lineTo(cxPx, cyPx + 9);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    };

    const midZoneZ = (leg.redZone.zStart + leg.redZone.zEnd) * 0.5;
    for (const zPt of [midZoneZ - 12, midZoneZ + 8]) {
      const px = toPxX(zPt);
      drawDiamond(px, toPxY(-neRoad.laneWidthM * 1.15));
      drawDiamond(px, toPxY(+neRoad.laneWidthM * 1.15));
    }

    ctx.save();
    ctx.fillStyle = 'rgba(242, 246, 250, 0.86)';
    ctx.font = 'bold 16px "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const labelPx = toPxX(midZoneZ - 2);
    ctx.fillText('천천히  30', labelPx, toPxY(-neRoad.laneWidthM * 0.55));
    ctx.fillText('어린이보호', labelPx, toPxY(+neRoad.laneWidthM * 0.55));
    ctx.restore();
  }

  // White solid edge lines
  ctx.fillStyle = '#e5eaef';
  ctx.fillRect(0, 5, widthPx, 3.5);
  ctx.fillRect(0, heightPx - 8.5, widthPx, 3.5);

  // Dashed white lane dividers
  const laneOffsets = [
    -(neRoad.medianWidthM * 0.5 + neRoad.laneWidthM),
    +(neRoad.medianWidthM * 0.5 + neRoad.laneWidthM),
  ];
  const dashLen = toPxW(4.0);
  const gapLen = toPxW(6.0);
  ctx.fillStyle = '#dde4eb';
  for (const xOff of laneOffsets) {
    const py = toPxY(xOff) - 1.5;
    for (let px = 0; px < widthPx; px += dashLen + gapLen) {
      ctx.fillRect(px, py, dashLen, 3);
    }
  }

  // Yellow double center line & zebra crosswalks (supports optional endCrosswalkZ / farCrosswalkZ)
  const cwList = [{ z: leg.crosswalkZ, w: leg.crosswalkWidthM }];
  if (leg.endCrosswalkZ != null) {
    cwList.push({ z: leg.endCrosswalkZ, w: leg.crosswalkWidthM });
  }
  if (leg.farCrosswalkZ != null) {
    cwList.push({ z: leg.farCrosswalkZ, w: leg.crosswalkWidthM });
  }
  const inAnyCw = (zM, pad = 0) =>
    cwList.some((c) => zM >= c.z - c.w * 0.65 - pad && zM <= c.z + c.w * 0.65 + pad);

  const medTop = toPxY(+neRoad.medianWidthM * 0.5);
  const medBot = toPxY(-neRoad.medianWidthM * 0.5);

  ctx.fillStyle = '#f0b41d';
  for (let zM = leg.zMin; zM < leg.zMax; zM += 0.5) {
    if (inAnyCw(zM + 0.25)) continue;
    const px = toPxX(zM);
    const pw = toPxW(0.5) + 0.5;
    ctx.fillRect(px, medTop, pw, 2.5);
    ctx.fillRect(px, medBot - 2.5, pw, 2.5);
  }

  ctx.strokeStyle = '#f0b41d';
  ctx.lineWidth = 3;
  for (let zM = leg.zMin; zM < leg.zMax; zM += 2.4) {
    if (inAnyCw(zM) || inAnyCw(zM + 1.4)) continue;
    ctx.beginPath();
    ctx.moveTo(toPxX(zM), medBot - 2);
    ctx.lineTo(toPxX(zM + 1.4), medTop + 2);
    ctx.stroke();
  }

  const midZ = (leg.zMin + leg.zMax) * 0.5;
  for (const cw of cwList) {
    const cwLeft = toPxX(cw.z - cw.w * 0.5);
    const cwPx = toPxW(cw.w);
    ctx.fillStyle = '#f2be22';
    const numBars = 11;
    const slotH = (heightPx - 14) / numBars;
    for (let i = 0; i < numBars; i += 1) {
      const by = 7 + i * slotH + slotH * 0.18;
      ctx.fillRect(cwLeft, by, cwPx, slotH * 0.64);
    }

    // Stop line on approach side
    ctx.fillStyle = '#eef2f6';
    const stopPx = cw.z > midZ
      ? cwLeft - toPxW(2.4)
      : cwLeft + cwPx + toPxW(2.4) - 4;
    ctx.fillRect(stopPx, 6, 4, heightPx - 12);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createTJunctionBoxTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#363b42';
  ctx.fillRect(0, 0, size, size);

  const rand = seededRandom(606);
  for (let i = 0; i < 1800; i += 1) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(rand() * size, rand() * size, 3, 3);
  }

  // Continuous solid white edge line on the far NE edge (right edge of box)
  ctx.fillStyle = '#e5eaef';
  ctx.fillRect(size - 9, 0, 5, size);

  // Dashed curved turn guide lines (좌회전 유도선) matching t-junction-ref.jpg
  ctx.strokeStyle = 'rgba(232, 238, 245, 0.86)';
  ctx.lineWidth = 4;
  ctx.setLineDash([16, 14]);

  // SW arm -> NW arm curve
  ctx.beginPath();
  ctx.moveTo(0, size * 0.45);
  ctx.quadraticCurveTo(size * 0.36, size * 0.42, size * 0.44, 0);
  ctx.stroke();

  // NW arm -> SW arm outer curve
  ctx.beginPath();
  ctx.moveTo(size * 0.58, 0);
  ctx.quadraticCurveTo(size * 0.5, size * 0.54, 0, size * 0.62);
  ctx.stroke();

  // SW arm -> SE arm curve
  ctx.beginPath();
  ctx.moveTo(0, size * 0.72);
  ctx.quadraticCurveTo(size * 0.32, size * 0.74, size * 0.38, size);
  ctx.stroke();

  ctx.setLineDash([]);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function buildTrafficSignals(tJunction, seRoad) {
  const group = new THREE.Group();
  group.name = 'TJunctionTrafficSignals';

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b424a, metalness: 0.55, roughness: 0.45 });
  const boxMat = new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.5 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.5 });
  const amberMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.2 });
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 0.5 });

  const neHalfW = tJunction.neRoad.carriagewayWidthM * 0.5;
  const seHalfW = seRoad.carriagewayWidthM * 0.5;

  const corners = [
    { x: tJunction.centerX - neHalfW - 1.2, z: tJunction.centerZ - seHalfW - 1.2, rotY: 0, active: 'green' },
    { x: tJunction.centerX - neHalfW - 1.2, z: tJunction.centerZ + seHalfW + 1.2, rotY: Math.PI * 0.5, active: 'red' },
    { x: tJunction.centerX + neHalfW + 1.2, z: tJunction.centerZ - seHalfW + 2.0, rotY: Math.PI, active: 'green' },
  ];

  const poleGeo = new THREE.CylinderGeometry(0.11, 0.15, 6.4, 10);
  const armGeo = new THREE.BoxGeometry(6.2, 0.14, 0.14);
  const housingGeo = new THREE.BoxGeometry(1.45, 0.48, 0.34);
  const lensGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.08, 12);
  const pedGeo = new THREE.BoxGeometry(0.32, 0.62, 0.24);

  for (const c of corners) {
    const assembly = new THREE.Group();
    assembly.position.set(c.x, 0, c.z);
    assembly.rotation.y = c.rotY;

    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.y = 3.2;
    pole.castShadow = true;

    const arm = new THREE.Mesh(armGeo, poleMat);
    arm.position.set(3.0, 6.1, 0);
    arm.castShadow = true;

    const housing = new THREE.Mesh(housingGeo, boxMat);
    housing.position.set(4.3, 6.0, 0.2);

    const lensColors = [redMat, amberMat, greenMat];
    lensColors.forEach((lMat, idx) => {
      const lens = new THREE.Mesh(lensGeo, lMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(3.88 + idx * 0.42, 6.0, 0.38);
      assembly.add(lens);
    });

    const pedBox = new THREE.Mesh(pedGeo, boxMat);
    pedBox.position.set(0, 2.7, 0.24);

    assembly.add(pole, arm, housing, pedBox);
    group.add(assembly);
  }

  return group;
}

function buildNeRoadInstancedTrees(tJunction, seRoad) {
  const group = new THREE.Group();
  group.name = 'NeRoadStreetTrees';

  const neRoad = tJunction.neRoad;
  const rand = seededRandom(808);
  const specs = [];

  const swTreeX = tJunction.centerX - neRoad.carriagewayWidthM * 0.5 - neRoad.swSidewalkWidthM - 1.6;
  const neTreeX = tJunction.centerX + neRoad.carriagewayWidthM * 0.5 + neRoad.neSidewalkWidthM * 0.6;
  const zMin = neRoad.nwLeg.zMin + 6;
  const zMax = neRoad.seLeg.zMax - 6;

  const isJunctionOrCrosswalk = (z) =>
    (z >= seRoad.centerZ - seRoad.carriagewayWidthM * 0.5 - 12 &&
      z <= seRoad.centerZ + seRoad.carriagewayWidthM * 0.5 + 12);

  for (let z = zMin; z <= zMax; z += 11) {
    if (!isJunctionOrCrosswalk(z)) {
      specs.push({ x: swTreeX + (rand() - 0.5) * 0.8, z, scale: 0.85 + rand() * 0.4, tone: rand() });
    }
    if (z < neRoad.nwLeg.crosswalkZ - 6 || z > neRoad.seLeg.crosswalkZ + 6) {
      specs.push({ x: neTreeX + (rand() - 0.5) * 0.6, z: z + 4, scale: 0.8 + rand() * 0.35, tone: rand() });
    }
  }

  if (specs.length === 0) return group;

  const trunkGeo = new THREE.CylinderGeometry(0.17, 0.26, 2.7, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5b4636, roughness: 0.92 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, specs.length);
  trunks.castShadow = true;

  const crownGeo = new THREE.DodecahedronGeometry(2.25, 1);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, specs.length);
  crowns.castShadow = true;
  crowns.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  specs.forEach((s, i) => {
    dummy.position.set(s.x, 1.35 * s.scale, s.z);
    dummy.rotation.set(0, s.tone * Math.PI * 2, 0);
    dummy.scale.set(s.scale, s.scale, s.scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(s.x, 3.9 * s.scale, s.z);
    dummy.scale.set(s.scale * 1.05, s.scale * 0.92, s.scale * 1.05);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);

    color.setHSL(0.28 + (s.tone - 0.5) * 0.05, 0.36 + s.tone * 0.1, 0.25 + s.tone * 0.09);
    crowns.setColorAt(i, color);
  });

  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;

  group.add(trunks, crowns);
  return group;
}

function buildNeRoadStreetlights(tJunction, seRoad) {
  const group = new THREE.Group();
  group.name = 'NeRoadStreetlights';

  const neRoad = tJunction.neRoad;
  const spacing = neRoad.streetlightSpacingM || 28;
  const swX = tJunction.centerX - neRoad.carriagewayWidthM * 0.5 - 0.7;
  const neX = tJunction.centerX + neRoad.carriagewayWidthM * 0.5 + 0.7;

  const placements = [];
  for (let z = neRoad.nwLeg.zMin + 14; z <= neRoad.seLeg.zMax - 14; z += spacing) {
    if (z < seRoad.centerZ - 11 || z > seRoad.centerZ + 11) {
      placements.push({ x: swX, z, dirX: 1 });
    }
    placements.push({ x: neX, z: z + spacing * 0.5, dirX: -1 });
  }

  if (placements.length === 0) return group;

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x5c646d, metalness: 0.6, roughness: 0.4 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfff5d6,
    emissive: 0xffdf9a,
    emissiveIntensity: 0.35,
    roughness: 0.3,
  });

  const poleGeo = new THREE.CylinderGeometry(0.08, 0.12, 7.6, 8);
  const armGeo = new THREE.BoxGeometry(2.2, 0.1, 0.1);
  const lampGeo = new THREE.BoxGeometry(0.65, 0.12, 0.32);

  const poles = new THREE.InstancedMesh(poleGeo, poleMat, placements.length);
  const arms = new THREE.InstancedMesh(armGeo, poleMat, placements.length);
  const lamps = new THREE.InstancedMesh(lampGeo, lampMat, placements.length);
  poles.castShadow = true;

  const dummy = new THREE.Object3D();
  placements.forEach((p, i) => {
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);

    dummy.position.set(p.x, 3.8, p.z);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x + p.dirX * 1.0, 7.5, p.z);
    dummy.rotation.set(0, 0, p.dirX * 0.14);
    dummy.updateMatrix();
    arms.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x + p.dirX * 2.0, 7.62, p.z);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    lamps.setMatrixAt(i, dummy.matrix);
  });

  poles.instanceMatrix.needsUpdate = true;
  arms.instanceMatrix.needsUpdate = true;
  lamps.instanceMatrix.needsUpdate = true;

  group.add(poles, arms, lamps);
  return group;
}

/**
 * Builds the East-corner T-intersection (첫 삼거리), perpendicular NE 4-lane road,
 * traffic signal poles, sidewalks, and roadside street trees.
 */
export function buildTJunctionAndNeRoad(tJunction, seRoad, seJunction = null) {
  const junctionRoadGroup = new THREE.Group();
  junctionRoadGroup.name = 'TJunctionAndNeRoadGroup';

  const junctionGreeneryGroup = new THREE.Group();
  junctionGreeneryGroup.name = 'TJunctionGreeneryGroup';

  const neRoad = tJunction.neRoad;
  const cx = tJunction.centerX;
  const cz = tJunction.centerZ;
  const curbH = neRoad.curbHeightM || 0.16;
  const curbW = 0.24;
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xb6bcc2, roughness: 0.88 });

  // 1. T-Intersection Box connecting seRoad & neRoad
  const boxGeo = new THREE.PlaneGeometry(neRoad.carriagewayWidthM, seRoad.carriagewayWidthM);
  const boxMat = new THREE.MeshStandardMaterial({
    map: createTJunctionBoxTexture(),
    roughness: 0.85,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const junctionBox = new THREE.Mesh(boxGeo, boxMat);
  junctionBox.rotation.x = -Math.PI / 2;
  junctionBox.position.set(cx, 0.08, cz);
  junctionBox.receiveShadow = true;
  junctionRoadGroup.add(junctionBox);

  if (neRoad.nwJunction) {
    const nwJ = neRoad.nwJunction;
    const apron = new THREE.Mesh(
      new THREE.PlaneGeometry(neRoad.carriagewayWidthM, nwJ.zMax - nwJ.zMin),
      new THREE.MeshStandardMaterial({
        color: '#343941',
        roughness: 0.86,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1,
      }),
    );
    apron.rotation.x = -Math.PI / 2;
    apron.position.set(cx, 0.046, (nwJ.zMin + nwJ.zMax) * 0.5);
    apron.receiveShadow = true;
    junctionRoadGroup.add(apron);
  }

  // 2. NW and SE Legs of neRoad
  for (const leg of [neRoad.nwLeg, neRoad.seLeg]) {
    const legLen = leg.zMax - leg.zMin;
    const legCenterZ = (leg.zMin + leg.zMax) * 0.5;

    const legGeo = new THREE.PlaneGeometry(legLen, neRoad.carriagewayWidthM);
    const legMat = new THREE.MeshStandardMaterial({
      map: createNeLegTexture(leg, neRoad),
      roughness: 0.85,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const legMesh = new THREE.Mesh(legGeo, legMat);
    legMesh.rotation.order = 'YXZ';
    legMesh.rotation.x = -Math.PI / 2;
    legMesh.rotation.y = -Math.PI / 2;
    legMesh.position.set(cx, 0.08, legCenterZ);
    legMesh.receiveShadow = true;
    junctionRoadGroup.add(legMesh);

    // SW Curb along leg
    const swEdgeX = cx - neRoad.carriagewayWidthM * 0.5;
    const swCurb = new THREE.Mesh(new THREE.BoxGeometry(curbW, curbH, legLen), curbMat);
    swCurb.position.set(swEdgeX - curbW * 0.5, curbH * 0.5 + 0.02, legCenterZ);
    swCurb.receiveShadow = true;
    junctionRoadGroup.add(swCurb);
  }

  // SW Sidewalks avoiding overlap with curbs and seRoad's NW/SE sidewalks
  const swEdgeX = cx - neRoad.carriagewayWidthM * 0.5;
  const swWalkW = Math.max(0.5, neRoad.swSidewalkWidthM - curbW);
  const swNwLen = (seRoad.centerZ - seRoad.carriagewayWidthM * 0.5 - seRoad.nwSidewalkWidthM) - neRoad.nwLeg.zMin;
  const swNwCenterZ = neRoad.nwLeg.zMin + swNwLen * 0.5;
  const swNwWalk = new THREE.Mesh(
    new THREE.BoxGeometry(swWalkW, curbH, swNwLen),
    new THREE.MeshStandardMaterial({ map: createSidewalkTexture(2, Math.round(swNwLen / 3)), roughness: 0.9 }),
  );
  swNwWalk.position.set(swEdgeX - curbW - swWalkW * 0.5, curbH * 0.5 + 0.02, swNwCenterZ);
  swNwWalk.receiveShadow = true;

  const seEndZ = seJunction
    ? seJunction.centerZ - seJunction.crossRoadWidthM * 0.5 - seJunction.sidewalkWidthM
    : neRoad.seLeg.zMax;

  const swSeStart = seRoad.centerZ + seRoad.carriagewayWidthM * 0.5 + seRoad.seSidewalkWidthM;
  const swSeLen = Math.max(1, seEndZ - swSeStart);
  const swSeCenterZ = swSeStart + swSeLen * 0.5;
  const swSeWalk = new THREE.Mesh(
    new THREE.BoxGeometry(swWalkW, curbH, swSeLen),
    new THREE.MeshStandardMaterial({ map: createSidewalkTexture(2, Math.round(swSeLen / 3)), roughness: 0.9 }),
  );
  swSeWalk.position.set(swEdgeX - curbW - swWalkW * 0.5, curbH * 0.5 + 0.02, swSeCenterZ);
  swSeWalk.receiveShadow = true;

  // Continuous NE Curb & NE Sidewalk passing straight along top of T-junction up to seJunction
  const totalNeLen = Math.max(1, seEndZ - neRoad.nwLeg.zMin);
  const totalNeCenterZ = (neRoad.nwLeg.zMin + seEndZ) * 0.5;
  const neEdgeX = cx + neRoad.carriagewayWidthM * 0.5;

  const neCurb = new THREE.Mesh(new THREE.BoxGeometry(curbW, curbH, totalNeLen), curbMat);
  neCurb.position.set(neEdgeX + curbW * 0.5, curbH * 0.5 + 0.02, totalNeCenterZ);
  neCurb.receiveShadow = true;

  const neWalkW = Math.max(0.5, neRoad.neSidewalkWidthM - curbW);
  const neWalk = new THREE.Mesh(
    new THREE.BoxGeometry(neWalkW, curbH, totalNeLen),
    new THREE.MeshStandardMaterial({ map: createSidewalkTexture(2, Math.round(totalNeLen / 3)), roughness: 0.9 }),
  );
  neWalk.position.set(neEdgeX + curbW + neWalkW * 0.5, curbH * 0.5 + 0.02, totalNeCenterZ);
  neWalk.receiveShadow = true;

  junctionRoadGroup.add(swNwWalk, swSeWalk, neCurb, neWalk);
  junctionRoadGroup.add(buildTrafficSignals(tJunction, seRoad));
  junctionRoadGroup.add(buildNeRoadStreetlights(tJunction, seRoad));

  junctionGreeneryGroup.add(buildNeRoadInstancedTrees(tJunction, seRoad));

  return { junctionRoadGroup, junctionGreeneryGroup };
}

function createScrambleJunctionTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#363b42';
  ctx.fillRect(0, 0, size, size);

  const rand = seededRandom(707);
  for (let i = 0; i < 1800; i += 1) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(rand() * size, rand() * size, 3, 3);
  }

  // Yellow diagonal X-crosswalks (대각선 횡단보도)
  const drawDiagonalZebra = (angleRad) => {
    ctx.save();
    ctx.translate(size * 0.5, size * 0.5);
    ctx.rotate(angleRad);
    ctx.fillStyle = '#f2be22';
    const bars = 12;
    const bandW = 76;
    const span = size * 1.18;
    const step = span / bars;
    for (let i = 0; i < bars; i += 1) {
      const y = -span * 0.5 + i * step + step * 0.18;
      ctx.fillRect(-bandW * 0.5, y, bandW, step * 0.62);
    }
    ctx.restore();
  };

  drawDiagonalZebra(Math.PI / 4);
  drawDiagonalZebra(-Math.PI / 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createCrossLegTexture(leg, roadW) {
  const lengthM = leg.xMax - leg.xMin;
  const widthPx = 2048;
  const heightPx = 256;

  const canvas = document.createElement('canvas');
  canvas.width = widthPx;
  canvas.height = heightPx;
  const ctx = canvas.getContext('2d');

  const toPxX = (xM) => ((xM - leg.xMin) / lengthM) * widthPx;
  const toPxW = (wM) => (wM / lengthM) * widthPx;
  const toPxY = (zOff) => (0.5 + zOff / roadW) * heightPx;

  ctx.fillStyle = '#363b42';
  ctx.fillRect(0, 0, widthPx, heightPx);

  const rand = seededRandom(909);
  for (let i = 0; i < 3200; i += 1) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(rand() * widthPx, rand() * heightPx, 3, 2);
  }

  // Red anti-skid school slow zone
  if (leg.redZone) {
    const zx = toPxX(leg.redZone.xStart);
    const zw = toPxW(leg.redZone.xEnd - leg.redZone.xStart);
    ctx.fillStyle = '#8b3e3b';
    ctx.fillRect(zx, 6, zw, heightPx - 12);

    const drawDiamond = (cxPx, cyPx) => {
      ctx.save();
      ctx.strokeStyle = 'rgba(242, 246, 250, 0.88)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(cxPx - 16, cyPx);
      ctx.lineTo(cxPx, cyPx - 9);
      ctx.lineTo(cxPx + 16, cyPx);
      ctx.lineTo(cxPx, cyPx + 9);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    };

    const midZoneX = (leg.redZone.xStart + leg.redZone.xEnd) * 0.5;
    for (const xPt of [midZoneX - 12, midZoneX + 10]) {
      const px = toPxX(xPt);
      drawDiamond(px, toPxY(-roadW * 0.25));
      drawDiamond(px, toPxY(+roadW * 0.25));
    }

    ctx.save();
    ctx.fillStyle = 'rgba(242, 246, 250, 0.86)';
    ctx.font = 'bold 16px "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const labelPx = toPxX(midZoneX - 2);
    ctx.fillText('어린이보호', labelPx, toPxY(-roadW * 0.2));
    ctx.fillText('천천히  30', labelPx, toPxY(+roadW * 0.2));
    ctx.restore();
  }

  // Solid white edge lines & dashed lane dividers
  ctx.fillStyle = '#e5eaef';
  ctx.fillRect(0, 5, widthPx, 3.5);
  ctx.fillRect(0, heightPx - 8.5, widthPx, 3.5);

  const dashLen = toPxW(4.0);
  const gapLen = toPxW(6.0);
  ctx.fillStyle = '#dde4eb';
  for (const zOff of [-roadW * 0.26, +roadW * 0.26]) {
    const py = toPxY(zOff) - 1.5;
    for (let px = 0; px < widthPx; px += dashLen + gapLen) {
      ctx.fillRect(px, py, dashLen, 3);
    }
  }

  // Yellow double center line & diagonal hatches (skip crosswalks & plaza)
  const cwList = [];
  if (leg.crosswalkX != null) cwList.push({ x: leg.crosswalkX, w: leg.crosswalkWidthM });
  if (leg.endCrosswalkX != null) cwList.push({ x: leg.endCrosswalkX, w: leg.crosswalkWidthM });

  const isSkip = (xM, pad = 0) =>
    cwList.some((c) => xM >= c.x - c.w * 0.65 - pad && xM <= c.x + c.w * 0.65 + pad) ||
    (leg.plazaX != null && Math.abs(xM - leg.plazaX) <= 10.0);

  const medTop = toPxY(-0.55);
  const medBot = toPxY(+0.55);
  ctx.fillStyle = '#f0b41d';
  for (let xM = leg.xMin; xM < leg.xMax; xM += 0.5) {
    if (isSkip(xM + 0.25)) continue;
    const px = toPxX(xM);
    const pw = toPxW(0.5) + 0.5;
    ctx.fillRect(px, medTop, pw, 2.5);
    ctx.fillRect(px, medBot - 2.5, pw, 2.5);
  }

  ctx.strokeStyle = '#f0b41d';
  ctx.lineWidth = 3;
  for (let xM = leg.xMin; xM < leg.xMax; xM += 2.4) {
    if (isSkip(xM) || isSkip(xM + 1.4)) continue;
    ctx.beginPath();
    ctx.moveTo(toPxX(xM), medBot - 2);
    ctx.lineTo(toPxX(xM + 1.4), medTop + 2);
    ctx.stroke();
  }

  // Optional patterned stone/brick square plaza near 1단지 south gate
  if (leg.plazaX != null) {
    const px0 = toPxX(leg.plazaX - 9.0);
    const pw = toPxW(18.0);
    ctx.fillStyle = '#787d84';
    ctx.fillRect(px0, 6, pw, heightPx - 12);
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(px0 + 4, 12, pw - 8, heightPx - 24);
  }

  const midX = (leg.xMin + leg.xMax) * 0.5;
  for (const cw of cwList) {
    const cwLeft = toPxX(cw.x - cw.w * 0.5);
    const cwPx = toPxW(cw.w);
    ctx.fillStyle = '#f2be22';
    const numBars = 10;
    const slotH = (heightPx - 14) / numBars;
    for (let i = 0; i < numBars; i += 1) {
      const by = 7 + i * slotH + slotH * 0.18;
      ctx.fillRect(cwLeft, by, cwPx, slotH * 0.64);
    }

    ctx.fillStyle = '#eef2f6';
    const stopPx = cw.x > midX ? cwLeft - toPxW(2.4) : cwLeft + cwPx + toPxW(2.4) - 4;
    ctx.fillRect(stopPx, 6, 4, heightPx - 12);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Builds the SE road extension:
 * - 4-way scramble intersection (seJunction with yellow X-crosswalk)
 * - SE continuation of neRoad (seExtLeg)
 * - Perpendicular SW leg (past school sand field) and NE leg (along Complex 1 SE edge)
 */
export function buildSeRoadExtension(seJunction, tJunction) {
  const extRoadGroup = new THREE.Group();
  extRoadGroup.name = 'SeRoadExtensionGroup';

  const extGreeneryGroup = new THREE.Group();
  extGreeneryGroup.name = 'SeExtensionGreeneryGroup';

  const neRoad = tJunction.neRoad;
  const cx = seJunction.centerX;
  const cz = seJunction.centerZ;
  const neW = neRoad.carriagewayWidthM;
  const crossW = seJunction.crossRoadWidthM;
  const swWalkTarget = seJunction.sidewalkWidthM || 3.0;
  const curbH = seJunction.curbHeightM || 0.16;
  const curbW = 0.24;
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xb6bcc2, roughness: 0.88 });

  // 1. 4-Way Scramble Intersection Box
  const juncMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(neW, crossW),
    new THREE.MeshStandardMaterial({
      map: createScrambleJunctionTexture(),
      roughness: 0.85,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  juncMesh.rotation.x = -Math.PI / 2;
  juncMesh.position.set(cx, 0.08, cz);
  juncMesh.receiveShadow = true;
  extRoadGroup.add(juncMesh);

  // 2. SE Extension Leg of neRoad (angled slightly toward endX and extended to SE intersection)
  const seExt = seJunction.seExtLeg;
  const seEndX = seExt.endX != null ? seExt.endX : cx;
  const seDx = seEndX - cx;
  const seDz = seExt.zMax - seExt.zMin;
  const seLen = Math.hypot(seDx, seDz);
  const seYaw = Math.atan2(seDx, seDz);

  const seExtGroup = new THREE.Group();
  seExtGroup.name = 'SeExtAngledGroup';
  seExtGroup.position.set(cx, 0, seExt.zMin);
  seExtGroup.rotation.y = seYaw;
  extRoadGroup.add(seExtGroup);

  const seExtGreenGroup = new THREE.Group();
  seExtGreenGroup.position.set(cx, 0, seExt.zMin);
  seExtGreenGroup.rotation.y = seYaw;
  extGreeneryGroup.add(seExtGreenGroup);

  const seExtMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(seLen + 0.6, neW),
    new THREE.MeshStandardMaterial({
      map: createNeLegTexture(seExt, neRoad),
      roughness: 0.85,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  seExtMesh.rotation.order = 'YXZ';
  seExtMesh.rotation.x = -Math.PI / 2;
  seExtMesh.rotation.y = -Math.PI / 2;
  seExtMesh.position.set(0, 0.08, seLen * 0.5 - 0.3);
  seExtMesh.receiveShadow = true;
  seExtGroup.add(seExtMesh);

  const swEdgeX = -neW * 0.5;
  const neEdgeX = neW * 0.5;
  const swExtCurb = new THREE.Mesh(new THREE.BoxGeometry(curbW, curbH, seLen), curbMat);
  swExtCurb.position.set(swEdgeX - curbW * 0.5, curbH * 0.5 + 0.02, seLen * 0.5);
  const neExtCurb = new THREE.Mesh(new THREE.BoxGeometry(curbW, curbH, seLen), curbMat);
  neExtCurb.position.set(neEdgeX + curbW * 0.5, curbH * 0.5 + 0.02, seLen * 0.5);
  seExtGroup.add(swExtCurb, neExtCurb);

  const extWalkStartS = swWalkTarget;
  const extWalkLen = Math.max(1, seLen - extWalkStartS);
  const extWalkCs = extWalkStartS + extWalkLen * 0.5;
  const swExtWalkW = Math.max(0.5, neRoad.swSidewalkWidthM - curbW);
  const neExtWalkW = Math.max(0.5, neRoad.neSidewalkWidthM - curbW);
  const swExtWalk = new THREE.Mesh(
    new THREE.BoxGeometry(swExtWalkW, curbH, extWalkLen),
    new THREE.MeshStandardMaterial({ map: createSidewalkTexture(2, Math.round(extWalkLen / 3)), roughness: 0.9 }),
  );
  swExtWalk.position.set(swEdgeX - curbW - swExtWalkW * 0.5, curbH * 0.5 + 0.02, extWalkCs);
  swExtWalk.receiveShadow = true;

  const neExtWalk = new THREE.Mesh(
    new THREE.BoxGeometry(neExtWalkW, curbH, extWalkLen),
    new THREE.MeshStandardMaterial({ map: createSidewalkTexture(2, Math.round(extWalkLen / 3)), roughness: 0.9 }),
  );
  neExtWalk.position.set(neEdgeX + curbW + neExtWalkW * 0.5, curbH * 0.5 + 0.02, extWalkCs);
  neExtWalk.receiveShadow = true;
  seExtGroup.add(swExtWalk, neExtWalk);

  // Restore world-space X edges for cross-legs and lights/trees below
  const worldSwEdgeX = cx - neW * 0.5;
  const worldNeEdgeX = cx + neW * 0.5;

  // 3. Perpendicular Cross-Road Legs (swLeg & neLeg)
  const crossLegs = [
    {
      leg: seJunction.swLeg,
      walkMinX: seJunction.swLeg.xMin,
      walkMaxX: cx - neW * 0.5 - neRoad.swSidewalkWidthM,
    },
    {
      leg: seJunction.neLeg,
      walkMinX: cx + neW * 0.5 + neRoad.neSidewalkWidthM,
      walkMaxX: seJunction.neLeg.xMax,
    },
  ];
  const nwCrossZ = cz - crossW * 0.5;
  const seCrossZ = cz + crossW * 0.5;
  const crossWalkW = Math.max(0.5, swWalkTarget - curbW);

  for (const { leg, walkMinX, walkMaxX } of crossLegs) {
    const legLen = leg.xMax - leg.xMin;
    const legCx = (leg.xMin + leg.xMax) * 0.5;

    const roadMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(legLen, crossW),
      new THREE.MeshStandardMaterial({
        map: createCrossLegTexture(leg, crossW),
        roughness: 0.85,
        metalness: 0.05,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.position.set(legCx, 0.08, cz);
    roadMesh.receiveShadow = true;
    extRoadGroup.add(roadMesh);

    const nwCrossCurb = new THREE.Mesh(new THREE.BoxGeometry(legLen, curbH, curbW), curbMat);
    nwCrossCurb.position.set(legCx, curbH * 0.5 + 0.02, nwCrossZ - curbW * 0.5);
    const seCrossCurb = new THREE.Mesh(new THREE.BoxGeometry(legLen, curbH, curbW), curbMat);
    seCrossCurb.position.set(legCx, curbH * 0.5 + 0.02, seCrossZ + curbW * 0.5);
    extRoadGroup.add(nwCrossCurb, seCrossCurb);

    const wLen = Math.max(1, walkMaxX - walkMinX);
    const wCx = (walkMinX + walkMaxX) * 0.5;
    const walkTex = createSidewalkTexture(Math.round(wLen / 3), 2);
    const nwCrossWalk = new THREE.Mesh(
      new THREE.BoxGeometry(wLen, curbH, crossWalkW),
      new THREE.MeshStandardMaterial({ map: walkTex, roughness: 0.9 }),
    );
    nwCrossWalk.position.set(wCx, curbH * 0.5 + 0.02, nwCrossZ - curbW - crossWalkW * 0.5);
    nwCrossWalk.receiveShadow = true;

    const seCrossWalk = new THREE.Mesh(
      new THREE.BoxGeometry(wLen, curbH, crossWalkW),
      new THREE.MeshStandardMaterial({ map: walkTex, roughness: 0.9 }),
    );
    seCrossWalk.position.set(wCx, curbH * 0.5 + 0.02, seCrossZ + curbW + crossWalkW * 0.5);
    seCrossWalk.receiveShadow = true;
    extRoadGroup.add(nwCrossWalk, seCrossWalk);
  }

  // 4. Four Cantilever Traffic Signals at Scramble Intersection
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b424a, metalness: 0.55, roughness: 0.45 });
  const boxMat = new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.5 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.5 });
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 0.5 });

  const signalCorners = [
    { x: cx - neW * 0.5 - 1.2, z: cz - crossW * 0.5 - 1.2, rotY: 0 },
    { x: cx - neW * 0.5 - 1.2, z: cz + crossW * 0.5 + 1.2, rotY: Math.PI * 0.5 },
    { x: cx + neW * 0.5 + 1.2, z: cz + crossW * 0.5 + 1.2, rotY: Math.PI },
    { x: cx + neW * 0.5 + 1.2, z: cz - crossW * 0.5 - 1.2, rotY: -Math.PI * 0.5 },
  ];
  for (const sc of signalCorners) {
    const sig = new THREE.Group();
    sig.position.set(sc.x, 0, sc.z);
    sig.rotation.y = sc.rotY;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 6.2, 10), poleMat);
    pole.position.y = 3.1;
    pole.castShadow = true;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.14, 0.14), poleMat);
    arm.position.set(2.7, 5.9, 0);
    const housing = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.46, 0.34), boxMat);
    housing.position.set(3.9, 5.8, 0.2);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 10), sc.rotY === 0 || sc.rotY === Math.PI ? greenMat : redMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(4.1, 5.8, 0.38);
    sig.add(pole, arm, housing, lens);
    extRoadGroup.add(sig);
  }

  // 5. Instanced Streetlights along SE Extension & Cross-Road
  const extLightSpecs = [];
  for (let s = 14; s <= seLen - 14; s += 28) {
    extLightSpecs.push({ x: swEdgeX - 0.7, z: s, dx: 1, dz: 0 });
    extLightSpecs.push({ x: neEdgeX + 0.7, z: s + 14, dx: -1, dz: 0 });
  }
  const lightSpecs = [];
  for (const leg of [seJunction.swLeg, seJunction.neLeg]) {
    for (let x = leg.xMin + 14; x <= leg.xMax - 14; x += 28) {
      lightSpecs.push({ x, z: nwCrossZ - 0.7, dx: 0, dz: 1 });
      lightSpecs.push({ x: x + 14, z: seCrossZ + 0.7, dx: 0, dz: -1 });
    }
  }
  const addLightInstanced = (targetGroup, specs) => {
    if (specs.length === 0) return;
    const lPoleMat = new THREE.MeshStandardMaterial({ color: 0x5c646d, metalness: 0.6, roughness: 0.4 });
    const lLampMat = new THREE.MeshStandardMaterial({
      color: 0xfff5d6,
      emissive: 0xffdf9a,
      emissiveIntensity: 0.35,
      roughness: 0.3,
    });
    const lPoles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.12, 7.6, 8), lPoleMat, specs.length);
    const lLamps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 0.12, 0.32), lLampMat, specs.length);
    lPoles.castShadow = true;
    const dummy = new THREE.Object3D();
    specs.forEach((s, i) => {
      dummy.rotation.set(0, s.dz !== 0 ? Math.PI / 2 : 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.position.set(s.x, 3.8, s.z);
      dummy.updateMatrix();
      lPoles.setMatrixAt(i, dummy.matrix);
      dummy.position.set(s.x + s.dx * 1.4, 7.6, s.z + s.dz * 1.4);
      dummy.updateMatrix();
      lLamps.setMatrixAt(i, dummy.matrix);
    });
    lPoles.instanceMatrix.needsUpdate = true;
    lLamps.instanceMatrix.needsUpdate = true;
    targetGroup.add(lPoles, lLamps);
  };
  addLightInstanced(seExtGroup, extLightSpecs);
  addLightInstanced(extRoadGroup, lightSpecs);

  // 6. Instanced Roadside Trees along SE Extension & Cross-Road
  const rand = seededRandom(919);
  const extTreeSpecs = [];
  for (let s = 10; s <= seLen - 8; s += 11) {
    const zApprox = seExt.zMin + s;
    const nearCw =
      Math.abs(zApprox - seExt.crosswalkZ) <= 6 ||
      Math.abs(zApprox - seExt.endCrosswalkZ) <= 6 ||
      (seExt.farCrosswalkZ != null && Math.abs(zApprox - seExt.farCrosswalkZ) <= 6);
    if (!nearCw) {
      extTreeSpecs.push({ x: swEdgeX - neRoad.swSidewalkWidthM + 0.9, z: s, s: 0.82 + rand() * 0.35, tone: rand() });
      extTreeSpecs.push({ x: neEdgeX + neRoad.neSidewalkWidthM - 0.9, z: s + 4, s: 0.8 + rand() * 0.35, tone: rand() });
    }
  }
  const treeSpecs = [];
  for (const { leg, walkMinX, walkMaxX } of crossLegs) {
    for (let x = walkMinX + 6; x <= walkMaxX - 6; x += 12) {
      const nearCw =
        Math.abs(x - leg.crosswalkX) < 6 ||
        (leg.endCrosswalkX != null && Math.abs(x - leg.endCrosswalkX) < 6);
      if (!nearCw) {
        treeSpecs.push({ x, z: nwCrossZ - swWalkTarget + 0.8, s: 0.8 + rand() * 0.3, tone: rand() });
        treeSpecs.push({ x: x + 5, z: seCrossZ + swWalkTarget - 0.8, s: 0.8 + rand() * 0.3, tone: rand() });
      }
    }
  }
  const addTreeInstanced = (targetGroup, specs) => {
    if (specs.length === 0) return;
    const tTrunks = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.16, 0.25, 2.6, 7),
      new THREE.MeshStandardMaterial({ color: 0x5b4636, roughness: 0.92 }),
      specs.length,
    );
    const tCrowns = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(2.15, 1),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }),
      specs.length,
    );
    tCrowns.castShadow = true;
    tCrowns.receiveShadow = true;
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    specs.forEach((t, i) => {
      dummy.position.set(t.x, 1.3 * t.s, t.z);
      dummy.rotation.set(0, t.tone * Math.PI * 2, 0);
      dummy.scale.set(t.s, t.s, t.s);
      dummy.updateMatrix();
      tTrunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, 3.8 * t.s, t.z);
      dummy.scale.set(t.s * 1.05, t.s * 0.92, t.s * 1.05);
      dummy.updateMatrix();
      tCrowns.setMatrixAt(i, dummy.matrix);

      col.setHSL(0.28 + (t.tone - 0.5) * 0.05, 0.36 + t.tone * 0.1, 0.25 + t.tone * 0.09);
      tCrowns.setColorAt(i, col);
    });
    tTrunks.instanceMatrix.needsUpdate = true;
    tCrowns.instanceMatrix.needsUpdate = true;
    if (tCrowns.instanceColor) tCrowns.instanceColor.needsUpdate = true;
    targetGroup.add(tTrunks, tCrowns);
  };
  addTreeInstanced(seExtGreenGroup, extTreeSpecs);
  addTreeInstanced(extGreeneryGroup, treeSpecs);

  void worldSwEdgeX;
  void worldNeEdgeX;

  return { extRoadGroup, extGreeneryGroup };
}
