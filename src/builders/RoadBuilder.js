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

    // White "30" / "천천히" markings + circular 30 speed-limit badge along outer & inner lanes
    ctx.save();
    ctx.fillStyle = 'rgba(240, 244, 248, 0.88)';
    ctx.font = 'bold 17px "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const midX = zx + zw * 0.5;
    ctx.fillText('어린이보호구역', midX, toPxZ(-road.laneWidthM * 1.45));
    ctx.fillText('천천히  30', midX, toPxZ(road.laneWidthM * 1.45));

    // White circular speed-limit 30 road markings
    for (const circleOffsetM of [-zw * 0.16, zw * 0.16]) {
      const cx = midX + circleOffsetM;
      for (const cy of [toPxZ(-road.laneWidthM * 0.55), toPxZ(road.laneWidthM * 0.55)]) {
        ctx.strokeStyle = 'rgba(245, 248, 250, 0.92)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 13, 9, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.font = 'bold 12px "Malgun Gothic", sans-serif';
        ctx.fillText('30', cx, cy + 0.5);
      }
    }
    ctx.restore();
  }

  // Intersection approach left-turn arrows & "비보호" markings (하모니로 교차로 접근부)
  const drawTurnArrow = (xM, zM, dirSign) => {
    const px = toPxX(xM);
    const py = toPxZ(zM);
    ctx.save();
    ctx.fillStyle = 'rgba(236, 241, 246, 0.9)';
    ctx.strokeStyle = 'rgba(236, 241, 246, 0.9)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(px - dirSign * 14, py);
    ctx.lineTo(px + dirSign * 6, py);
    ctx.lineTo(px + dirSign * 6, py - dirSign * 7);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px + dirSign * 6, py - dirSign * 12);
    ctx.lineTo(px + dirSign * 2, py - dirSign * 6);
    ctx.lineTo(px + dirSign * 10, py - dirSign * 6);
    ctx.closePath();
    ctx.fill();
    ctx.font = 'bold 11px "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('비보호', px - dirSign * 28, py);
    ctx.restore();
  };
  drawTurnArrow(-156, -(road.medianWidthM * 0.5 + road.laneWidthM * 0.52), -1);
  drawTurnArrow(155, +(road.medianWidthM * 0.5 + road.laneWidthM * 0.52), +1);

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

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.65, roughness: 0.35 });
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

  // 1. SW 4-Way Junction (해돋이로 × 하모니로) with White X-Scramble Crosswalk (백색 대각선 횡단보도)
  const apronMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(juncLen, juncW),
    new THREE.MeshStandardMaterial({
      map: createScrambleJunctionTexture('#eef2f6'),
      roughness: 0.85,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  apronMesh.rotation.x = -Math.PI / 2;
  apronMesh.position.set(juncCx, 0.08, cz);
  apronMesh.receiveShadow = true;
  roadGroup.add(apronMesh);

  // Yellow cantilever traffic signals + green corner shade parasols at 해돋이로 × 하모니로
  const haedojiSignals = [
    { x: swRoad.junctionXMin - 1.2, z: cz - juncW * 0.5 - 1.2, rotY: 0, active: 'green' },
    { x: swRoad.junctionXMin - 1.2, z: cz + juncW * 0.5 + 1.2, rotY: Math.PI * 0.5, active: 'red' },
    { x: swRoad.junctionXMax + 1.2, z: cz + juncW * 0.5 + 1.2, rotY: Math.PI, active: 'green' },
    { x: swRoad.junctionXMax + 1.2, z: cz - juncW * 0.5 - 1.2, rotY: -Math.PI * 0.5, active: 'red' },
  ];
  for (const sc of haedojiSignals) {
    roadGroup.add(buildSongdoTrafficSignal(sc.x, sc.z, sc.rotY, sc.active));
  }
  roadGroup.add(buildShadeParasol(swRoad.junctionXMax + 2.4, cz - juncW * 0.5 - 2.4));
  roadGroup.add(buildShadeParasol(swRoad.junctionXMin - 2.4, cz + juncW * 0.5 + 2.4));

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
  buildWestCorridorAndHaedojiJunctions(road, roadGroup, greeneryGroup);

  // 4. Real-world Songdo roadside details along 하모니로 (seRoad):
  // - Sidewalk terracotta bicycle lanes (인도 측 적갈색 자전거도로 띠)
  const bikeW = 1.25;
  const nwBikeZ = nwEdgeZ - curbW - bikeW * 0.5 - 0.15;
  const seBikeZ = seEdgeZ + curbW + bikeW * 0.5 + 0.15;
  const bikeMat = new THREE.MeshStandardMaterial({ color: 0x8e4a44, roughness: 0.88 });
  for (const bz of [nwBikeZ, seBikeZ]) {
    const bikeStrip = new THREE.Mesh(new THREE.PlaneGeometry(road.lengthM, bikeW), bikeMat);
    bikeStrip.rotation.x = -Math.PI / 2;
    bikeStrip.position.set(centerX, curbH + 0.024, bz);
    bikeStrip.receiveShadow = true;
    roadGroup.add(bikeStrip);
  }

  // - Pedestrian safety fences: yellow-black school-zone fence near 먼우금초, dark-gray vertical fence elsewhere
  roadGroup.add(
    buildSafetyFence({ x1: -162, z1: nwEdgeZ - 0.28, x2: -54, z2: nwEdgeZ - 0.28, color: 0x2f353d }),
    buildSafetyFence({ x1: -42, z1: nwEdgeZ - 0.28, x2: 164, z2: nwEdgeZ - 0.28, color: 0x2f353d }),
    buildSafetyFence({ x1: 68, z1: seEdgeZ + 0.28, x2: 164, z2: seEdgeZ + 0.28, color: 0xeab308, isSchoolZone: true }),
    buildSafetyFence({ x1: -162, z1: seEdgeZ + 0.28, x2: 66, z2: seEdgeZ + 0.28, color: 0x2f353d }),
  );

  // - Centerline reflective delineators (차선 규제봉/탄력봉) near intersections
  roadGroup.add(
    buildCenterDelineators({ x1: -176, z1: road.centerZ, x2: -158, z2: road.centerZ, spacing: 2.2 }),
    buildCenterDelineators({ x1: 148, z1: road.centerZ, x2: 164, z2: road.centerZ, spacing: 2.2 }),
  );

  // - Raised yellow/black speed bumps in front of 먼우금초
  roadGroup.add(
    buildSpeedBump(132, road.centerZ, road.carriagewayWidthM - 1.2, 0),
    buildSpeedBump(156, road.centerZ, road.carriagewayWidthM - 1.2, 0),
  );

  // - Recessed bus bays + Songdo shelters between 풍림2단지(209동) & 풍림3단지(302동)
  roadGroup.add(
    buildBusBayAndShelter(-32, nwEdgeZ, -1, 0),
    buildBusBayAndShelter(-28, seEdgeZ, 1, Math.PI),
  );

  // - Continuous low shrub hedges between roadside trees
  greeneryGroup.add(
    buildShrubHedge(road.xMin + 8, road.xMax - 8, nwEdgeZ - curbW - 1.55, true),
    buildShrubHedge(road.xMin + 8, road.xMax - 8, seEdgeZ + curbW + 1.55, true),
  );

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
  const cwList = [];
  if (leg.crosswalkZ != null) cwList.push({ z: leg.crosswalkZ, w: leg.crosswalkWidthM });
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

  const neHalfW = tJunction.neRoad.carriagewayWidthM * 0.5;
  const seHalfW = seRoad.carriagewayWidthM * 0.5;

  const corners = [
    { x: tJunction.centerX - neHalfW - 1.2, z: tJunction.centerZ - seHalfW - 1.2, rotY: 0, active: 'green' },
    { x: tJunction.centerX - neHalfW - 1.2, z: tJunction.centerZ + seHalfW + 1.2, rotY: Math.PI * 0.5, active: 'red' },
    { x: tJunction.centerX + neHalfW + 1.2, z: tJunction.centerZ - seHalfW + 2.0, rotY: Math.PI, active: 'green' },
  ];

  for (const c of corners) {
    group.add(buildSongdoTrafficSignal(c.x, c.z, c.rotY, c.active));
  }

  return group;
}

function evalNwLegCenterX(tJunction, z) {
  const nwLeg = tJunction.neRoad.nwLeg;
  if (nwLeg.startX != null && nwLeg.endX != null && z <= nwLeg.zMax) {
    const t = Math.max(0, Math.min(1, (nwLeg.zMax - z) / Math.max(1e-6, nwLeg.zMax - nwLeg.zMin)));
    return nwLeg.endX + (nwLeg.startX - nwLeg.endX) * t;
  }
  return tJunction.centerX;
}

function buildNeRoadInstancedTrees(tJunction, seRoad) {
  const group = new THREE.Group();
  group.name = 'NeRoadStreetTrees';

  const neRoad = tJunction.neRoad;
  const rand = seededRandom(808);
  const specs = [];

  const swOffset = -(neRoad.carriagewayWidthM * 0.5 + neRoad.swSidewalkWidthM + 1.6);
  const neOffset = +(neRoad.carriagewayWidthM * 0.5 + neRoad.neSidewalkWidthM * 0.6);
  const zMin = neRoad.nwLeg.zMin + 6;
  const zMax = neRoad.seLeg.zMax - 6;

  const isJunctionOrCrosswalk = (z) =>
    (z >= seRoad.centerZ - seRoad.carriagewayWidthM * 0.5 - 12 &&
      z <= seRoad.centerZ + seRoad.carriagewayWidthM * 0.5 + 12);

  for (let z = zMin; z <= zMax; z += 11) {
    const cx = evalNwLegCenterX(tJunction, z);
    if (!isJunctionOrCrosswalk(z)) {
      specs.push({ x: cx + swOffset + (rand() - 0.5) * 0.8, z, scale: 0.85 + rand() * 0.4, tone: rand() });
    }
    if (z < neRoad.nwLeg.crosswalkZ - 6 || z > neRoad.seLeg.crosswalkZ + 6) {
      const cx2 = evalNwLegCenterX(tJunction, z + 4);
      specs.push({ x: cx2 + neOffset + (rand() - 0.5) * 0.6, z: z + 4, scale: 0.8 + rand() * 0.35, tone: rand() });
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
  const swOff = -(neRoad.carriagewayWidthM * 0.5 + 0.7);
  const neOff = +(neRoad.carriagewayWidthM * 0.5 + 0.7);

  const placements = [];
  for (let z = neRoad.nwLeg.zMin + 14; z <= neRoad.seLeg.zMax - 14; z += spacing) {
    if (z < seRoad.centerZ - 11 || z > seRoad.centerZ + 11) {
      placements.push({ x: evalNwLegCenterX(tJunction, z) + swOff, z, dirX: 1 });
    }
    placements.push({ x: evalNwLegCenterX(tJunction, z + spacing * 0.5) + neOff, z: z + spacing * 0.5, dirX: -1 });
  }

  if (placements.length === 0) return group;

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.65, roughness: 0.35 });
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
    buildNwScrambleJunction(neRoad.nwJunction, neRoad, junctionRoadGroup, junctionGreeneryGroup);
  }

  // 2. NW Leg (angled smoothly from tJunction (181, 93.25) to nwJunction (196.06, -83.2)) & SE Leg
  const swEdgeOff = -neRoad.carriagewayWidthM * 0.5;
  const neEdgeOff = +neRoad.carriagewayWidthM * 0.5;
  const swWalkW = Math.max(0.5, neRoad.swSidewalkWidthM - curbW);
  const neWalkW = Math.max(0.5, neRoad.neSidewalkWidthM - curbW);
  const neBikeMat = new THREE.MeshStandardMaterial({ color: 0x8e4a44, roughness: 0.88 });
  const neBikeW = 1.25;

  // 2a. NW Leg in an exact rotated frame anchored at (endX, 0, zMax)
  {
    const leg = neRoad.nwLeg;
    const xStart = leg.startX != null ? leg.startX : cx;
    const xEnd = leg.endX != null ? leg.endX : cx;
    const dxNw = xStart - xEnd;
    const dzNw = leg.zMin - leg.zMax; // negative
    const nwLen = Math.hypot(dxNw, dzNw);
    const nwYaw = -Math.atan2(dxNw, -dzNw);

    const nwGroup = new THREE.Group();
    nwGroup.name = 'NeRoadNwLegGroup';
    nwGroup.position.set(xEnd, 0, leg.zMax);
    nwGroup.rotation.y = nwYaw;
    junctionRoadGroup.add(nwGroup);

    const nwMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(nwLen, neRoad.carriagewayWidthM),
      new THREE.MeshStandardMaterial({
        map: createNeLegTexture(leg, neRoad),
        roughness: 0.85,
        metalness: 0.05,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    nwMesh.rotation.order = 'YXZ';
    nwMesh.rotation.x = -Math.PI / 2;
    nwMesh.rotation.y = -Math.PI / 2;
    nwMesh.position.set(0, 0.08, -nwLen * 0.5);
    nwMesh.receiveShadow = true;
    nwGroup.add(nwMesh);

    const swCurb = new THREE.Mesh(new THREE.BoxGeometry(curbW, curbH, nwLen), curbMat);
    swCurb.position.set(swEdgeOff - curbW * 0.5, curbH * 0.5 + 0.02, -nwLen * 0.5);
    const neCurbNw = new THREE.Mesh(new THREE.BoxGeometry(curbW, curbH, nwLen), curbMat);
    neCurbNw.position.set(neEdgeOff + curbW * 0.5, curbH * 0.5 + 0.02, -nwLen * 0.5);
    nwGroup.add(swCurb, neCurbNw);

    const swTrimStart = seRoad.carriagewayWidthM * 0.5 + seRoad.nwSidewalkWidthM - (seRoad.centerZ - leg.zMax);
    const swStartS = Math.max(0, swTrimStart);
    const swWalkLenNw = Math.max(1, nwLen - swStartS - 3.5);
    const swWalkCs = -(swStartS + swWalkLenNw * 0.5);
    const swNwWalk = new THREE.Mesh(
      new THREE.BoxGeometry(swWalkW, curbH, swWalkLenNw),
      new THREE.MeshStandardMaterial({ map: createSidewalkTexture(2, Math.round(swWalkLenNw / 3)), roughness: 0.9 }),
    );
    swNwWalk.position.set(swEdgeOff - curbW - swWalkW * 0.5, curbH * 0.5 + 0.02, swWalkCs);
    swNwWalk.receiveShadow = true;

    const neWalkLenNw = Math.max(1, nwLen - 3.5);
    const neNwWalk = new THREE.Mesh(
      new THREE.BoxGeometry(neWalkW, curbH, neWalkLenNw),
      new THREE.MeshStandardMaterial({ map: createSidewalkTexture(2, Math.round(neWalkLenNw / 3)), roughness: 0.9 }),
    );
    neNwWalk.position.set(neEdgeOff + curbW + neWalkW * 0.5, curbH * 0.5 + 0.02, -neWalkLenNw * 0.5);
    neNwWalk.receiveShadow = true;
    nwGroup.add(swNwWalk, neNwWalk);

    const swBikeStrip = new THREE.Mesh(new THREE.PlaneGeometry(neBikeW, swWalkLenNw), neBikeMat);
    swBikeStrip.rotation.x = -Math.PI / 2;
    swBikeStrip.position.set(swEdgeOff - curbW - neBikeW * 0.5 - 0.15, curbH + 0.024, swWalkCs);
    const neBikeStrip = new THREE.Mesh(new THREE.PlaneGeometry(neBikeW, nwLen), neBikeMat);
    neBikeStrip.rotation.x = -Math.PI / 2;
    neBikeStrip.position.set(neEdgeOff + curbW + neBikeW * 0.5 + 0.15, curbH + 0.024, -nwLen * 0.5);
    nwGroup.add(swBikeStrip, neBikeStrip);

    nwGroup.add(buildBusBayAndShelter(swEdgeOff, -31, -1, Math.PI * 0.5, true));

    const nwGreenGroup = new THREE.Group();
    nwGreenGroup.position.set(xEnd, 0, leg.zMax);
    nwGreenGroup.rotation.y = nwYaw;
    nwGreenGroup.add(buildShrubHedge(-nwLen + 6, -6, neEdgeOff + curbW + 1.55, false));
    junctionGreeneryGroup.add(nwGreenGroup);
  }

  // 2b. SE Leg (straight along x = cx from z = 107.75 to seEndZ)
  const seLeg = neRoad.seLeg;
  const seLegLen = seLeg.zMax - seLeg.zMin;
  const seLegCenterZ = (seLeg.zMin + seLeg.zMax) * 0.5;
  const seLegMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(seLegLen, neRoad.carriagewayWidthM),
    new THREE.MeshStandardMaterial({
      map: createNeLegTexture(seLeg, neRoad),
      roughness: 0.85,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  seLegMesh.rotation.order = 'YXZ';
  seLegMesh.rotation.x = -Math.PI / 2;
  seLegMesh.rotation.y = -Math.PI / 2;
  seLegMesh.position.set(cx, 0.08, seLegCenterZ);
  seLegMesh.receiveShadow = true;
  junctionRoadGroup.add(seLegMesh);

  const swEdgeX = cx + swEdgeOff;
  const neEdgeX = cx + neEdgeOff;
  const swSeCurb = new THREE.Mesh(new THREE.BoxGeometry(curbW, curbH, seLegLen), curbMat);
  swSeCurb.position.set(swEdgeX - curbW * 0.5, curbH * 0.5 + 0.02, seLegCenterZ);
  swSeCurb.receiveShadow = true;
  junctionRoadGroup.add(swSeCurb);

  const seEndZ = seJunction
    ? seJunction.centerZ - seJunction.crossRoadWidthM * 0.5 - seJunction.sidewalkWidthM
    : seLeg.zMax;

  const swSeStart = seRoad.centerZ + seRoad.carriagewayWidthM * 0.5 + seRoad.seSidewalkWidthM;
  const swSeLen = Math.max(1, seEndZ - swSeStart);
  const swSeCenterZ = swSeStart + swSeLen * 0.5;
  const swSeWalk = new THREE.Mesh(
    new THREE.BoxGeometry(swWalkW, curbH, swSeLen),
    new THREE.MeshStandardMaterial({ map: createSidewalkTexture(2, Math.round(swSeLen / 3)), roughness: 0.9 }),
  );
  swSeWalk.position.set(swEdgeX - curbW - swWalkW * 0.5, curbH * 0.5 + 0.02, swSeCenterZ);
  swSeWalk.receiveShadow = true;

  const neSeStart = seRoad.centerZ - seRoad.carriagewayWidthM * 0.5;
  const neSeLen = Math.max(1, seEndZ - neSeStart);
  const neSeCenterZ = neSeStart + neSeLen * 0.5;
  const neCurbSe = new THREE.Mesh(new THREE.BoxGeometry(curbW, curbH, neSeLen), curbMat);
  neCurbSe.position.set(neEdgeX + curbW * 0.5, curbH * 0.5 + 0.02, neSeCenterZ);
  neCurbSe.receiveShadow = true;

  const neWalkSe = new THREE.Mesh(
    new THREE.BoxGeometry(neWalkW, curbH, neSeLen),
    new THREE.MeshStandardMaterial({ map: createSidewalkTexture(2, Math.round(neSeLen / 3)), roughness: 0.9 }),
  );
  neWalkSe.position.set(neEdgeX + curbW + neWalkW * 0.5, curbH * 0.5 + 0.02, neSeCenterZ);
  neWalkSe.receiveShadow = true;

  junctionRoadGroup.add(swSeWalk, neCurbSe, neWalkSe);
  junctionRoadGroup.add(buildTrafficSignals(tJunction, seRoad));
  junctionRoadGroup.add(buildNeRoadStreetlights(tJunction, seRoad));

  const swBikeX = swEdgeX - curbW - neBikeW * 0.5 - 0.15;
  const neBikeX = neEdgeX + curbW + neBikeW * 0.5 + 0.15;
  for (const [bx, bzStart, bzEnd] of [
    [swBikeX, swSeStart, seEndZ],
    [neBikeX, neSeStart, seEndZ],
  ]) {
    const bLen = Math.max(1, bzEnd - bzStart);
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(neBikeW, bLen), neBikeMat);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(bx, curbH + 0.024, (bzStart + bzEnd) * 0.5);
    strip.receiveShadow = true;
    junctionRoadGroup.add(strip);
  }

  // School-zone yellow fence along 신송로 adjacent to 먼우금초 (z = 114..238)
  junctionRoadGroup.add(
    buildSafetyFence({ x1: swEdgeX - 0.28, z1: 114, x2: swEdgeX - 0.28, z2: 238, color: 0xeab308, isSchoolZone: true }),
    buildSafetyFence({ x1: neEdgeX + 0.28, z1: 114, x2: neEdgeX + 0.28, z2: 238, color: 0x2f353d }),
  );

  junctionGreeneryGroup.add(buildNeRoadInstancedTrees(tJunction, seRoad));
  junctionGreeneryGroup.add(
    buildShrubHedge(neSeStart + 6, seEndZ - 6, neEdgeX + curbW + 1.55, false),
  );

  return { junctionRoadGroup, junctionGreeneryGroup };
}

function createScrambleJunctionTexture(crossColor = '#f2be22') {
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

  // Diagonal X-crosswalks (대각선 횡단보도)
  const drawDiagonalZebra = (angleRad) => {
    ctx.save();
    ctx.translate(size * 0.5, size * 0.5);
    ctx.rotate(angleRad);
    ctx.fillStyle = crossColor;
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

function createCrossLegTexture(leg, roadW, isTwoLane = false) {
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

  // Solid white edge lines & optional dashed lane dividers (skip for 2-lane 해돋이로84번길)
  ctx.fillStyle = '#e5eaef';
  ctx.fillRect(0, 5, widthPx, 3.5);
  ctx.fillRect(0, heightPx - 8.5, widthPx, 3.5);

  if (!isTwoLane) {
    const dashLen = toPxW(4.0);
    const gapLen = toPxW(6.0);
    ctx.fillStyle = '#dde4eb';
    for (const zOff of [-roadW * 0.26, +roadW * 0.26]) {
      const py = toPxY(zOff) - 1.5;
      for (let px = 0; px < widthPx; px += dashLen + gapLen) {
        ctx.fillRect(px, py, dashLen, 3);
      }
    }
  }

  // Yellow double center line & diagonal hatches (skip crosswalks & plaza)
  const cwList = [];
  if (leg.crosswalkX != null) {
    cwList.push({ x: leg.crosswalkX, w: leg.crosswalkWidthM, color: leg.crosswalkColor || '#f2be22' });
  }
  if (leg.endCrosswalkX != null) {
    cwList.push({ x: leg.endCrosswalkX, w: leg.crosswalkWidthM, color: leg.endCrosswalkColor || '#f2be22' });
  }

  const isSkip = (xM, pad = 0) =>
    cwList.some((c) => xM >= c.x - c.w * 0.65 - pad && xM <= c.x + c.w * 0.65 + pad) ||
    (leg.plazaX != null && Math.abs(xM - leg.plazaX) <= 8.5);

  const medTop = toPxY(isTwoLane ? -0.35 : -0.55);
  const medBot = toPxY(isTwoLane ? +0.35 : +0.55);
  ctx.fillStyle = '#f0b41d';
  for (let xM = leg.xMin; xM < leg.xMax; xM += 0.5) {
    if (isSkip(xM + 0.25)) continue;
    const px = toPxX(xM);
    const pw = toPxW(0.5) + 0.5;
    ctx.fillRect(px, medTop, pw, 2.5);
    ctx.fillRect(px, medBot - 2.5, pw, 2.5);
  }

  if (!isTwoLane) {
    ctx.strokeStyle = '#f0b41d';
    ctx.lineWidth = 3;
    for (let xM = leg.xMin; xM < leg.xMax; xM += 2.4) {
      if (isSkip(xM) || isSkip(xM + 1.4)) continue;
      ctx.beginPath();
      ctx.moveTo(toPxX(xM), medBot - 2);
      ctx.lineTo(toPxX(xM + 1.4), medTop + 2);
      ctx.stroke();
    }
  }

  // Optional patterned stone/brick square plaza near 1단지/4단지 gate
  if (leg.plazaX != null) {
    const px0 = toPxX(leg.plazaX - 8.0);
    const pw = toPxW(16.0);
    ctx.fillStyle = '#8b5e4b';
    ctx.fillRect(px0, 6, pw, heightPx - 12);
    ctx.strokeStyle = 'rgba(232, 224, 214, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(px0 + 4, 12, pw - 8, heightPx - 24);
  }

  const midX = (leg.xMin + leg.xMax) * 0.5;
  for (const cw of cwList) {
    const cwLeft = toPxX(cw.x - cw.w * 0.5);
    const cwPx = toPxW(cw.w);
    ctx.fillStyle = cw.color;
    const numBars = 10;
    const slotH = (heightPx - 14) / numBars;
    for (let i = 0; i < numBars; i += 1) {
      const by = 7 + i * slotH + slotH * 0.18;
      ctx.fillRect(cwLeft, by, cwPx, slotH * 0.64);
    }

    ctx.fillStyle = '#eef2f6';
    const stopPx = cw.x > midX ? cwLeft - toPxW(2.4) : cwLeft + cwPx + toPxW(2.4) - 4;
    ctx.fillRect(stopPx, 6, 4, heightPx - 12);

    // Approach directional arrow before white T-junction crosswalk
    if (cw.color === '#eef2f6' && cw.x > midX) {
      const ax = stopPx - toPxW(5.0);
      const ay = toPxY(roadW * 0.24);
      ctx.strokeStyle = 'rgba(240, 244, 248, 0.9)';
      ctx.fillStyle = 'rgba(240, 244, 248, 0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ax - 12, ay);
      ctx.lineTo(ax + 6, ay);
      ctx.lineTo(ax + 6, ay - 8);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ax + 6, ay - 13);
      ctx.lineTo(ax + 2, ay - 6);
      ctx.lineTo(ax + 10, ay - 6);
      ctx.closePath();
      ctx.fill();
    }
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

  // 3. Perpendicular Cross-Road Legs (swLeg & neLeg, both 2-lane undivided streets)
  const crossLegs = [
    {
      leg: seJunction.swLeg,
      walkMinX: seJunction.swLeg.xMin,
      walkMaxX: cx - neW * 0.5 - neRoad.swSidewalkWidthM,
      isBrickWalk: false,
    },
    {
      leg: seJunction.neLeg,
      walkMinX: cx + neW * 0.5 + neRoad.neSidewalkWidthM,
      walkMaxX: seJunction.neLeg.xMax,
      isBrickWalk: true,
    },
  ];
  const nwCrossZ = cz - crossW * 0.5;
  const seCrossZ = cz + crossW * 0.5;
  const crossWalkW = Math.max(0.5, swWalkTarget - curbW);

  const brickWalkMat = new THREE.MeshStandardMaterial({
    map: createBrickSidewalkTexture(18, 2),
    roughness: 0.9,
  });

  const evalLegZ = (leg, xM) => {
    if (leg.zStart != null && leg.zEnd != null) {
      const t = (xM - leg.xMin) / Math.max(1e-6, leg.xMax - leg.xMin);
      return leg.zStart + (leg.zEnd - leg.zStart) * t;
    }
    return cz;
  };

  for (const { leg, walkMinX, walkMaxX, isBrickWalk } of crossLegs) {
    const z0 = leg.zStart != null ? leg.zStart : cz;
    const z1 = leg.zEnd != null ? leg.zEnd : cz;
    const dxLeg = leg.xMax - leg.xMin;
    const dzLeg = z1 - z0;
    const legLen = Math.hypot(dxLeg, dzLeg);
    const legCx = (leg.xMin + leg.xMax) * 0.5;
    const legCz = (z0 + z1) * 0.5;
    const legRotY = -Math.atan2(dzLeg, dxLeg);

    const roadMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(legLen, crossW),
      new THREE.MeshStandardMaterial({
        map: createCrossLegTexture(leg, crossW, true),
        roughness: 0.85,
        metalness: 0.05,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    roadMesh.rotation.order = 'YXZ';
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.rotation.y = legRotY;
    roadMesh.position.set(legCx, 0.08, legCz);
    roadMesh.receiveShadow = true;
    extRoadGroup.add(roadMesh);

    const legFrame = new THREE.Group();
    legFrame.position.set(leg.xMin, 0, z0);
    legFrame.rotation.y = legRotY;
    extRoadGroup.add(legFrame);

    const nwCrossCurb = new THREE.Mesh(new THREE.BoxGeometry(legLen, curbH, curbW), curbMat);
    nwCrossCurb.position.set(legLen * 0.5, curbH * 0.5 + 0.02, -crossW * 0.5 - curbW * 0.5);
    const seCrossCurb = new THREE.Mesh(new THREE.BoxGeometry(legLen, curbH, curbW), curbMat);
    seCrossCurb.position.set(legLen * 0.5, curbH * 0.5 + 0.02, crossW * 0.5 + curbW * 0.5);
    legFrame.add(nwCrossCurb, seCrossCurb);

    const wStartS = Math.max(0, walkMinX - leg.xMin);
    const wEndS = Math.min(legLen, walkMaxX - leg.xMin);
    const wLen = Math.max(1, wEndS - wStartS);
    const wCs = (wStartS + wEndS) * 0.5;
    const walkMatInst = isBrickWalk
      ? brickWalkMat
      : new THREE.MeshStandardMaterial({ map: createSidewalkTexture(Math.round(wLen / 3), 2), roughness: 0.9 });

    const nwCrossWalk = new THREE.Mesh(new THREE.BoxGeometry(wLen, curbH, crossWalkW), walkMatInst);
    nwCrossWalk.position.set(wCs, curbH * 0.5 + 0.02, -crossW * 0.5 - curbW - crossWalkW * 0.5);
    nwCrossWalk.receiveShadow = true;

    const seCrossWalk = new THREE.Mesh(new THREE.BoxGeometry(wLen, curbH, crossWalkW), walkMatInst);
    seCrossWalk.position.set(wCs, curbH * 0.5 + 0.02, crossW * 0.5 + curbW + crossWalkW * 0.5);
    seCrossWalk.receiveShadow = true;
    legFrame.add(nwCrossWalk, seCrossWalk);
  }

  // 4. Four Yellow Cantilever Traffic Signals at Scramble Intersection
  const signalCorners = [
    { x: cx - neW * 0.5 - 1.2, z: cz - crossW * 0.5 - 1.2, rotY: 0, active: 'green' },
    { x: cx - neW * 0.5 - 1.2, z: cz + crossW * 0.5 + 1.2, rotY: Math.PI * 0.5, active: 'red' },
    { x: cx + neW * 0.5 + 1.2, z: cz + crossW * 0.5 + 1.2, rotY: Math.PI, active: 'green' },
    { x: cx + neW * 0.5 + 1.2, z: cz - crossW * 0.5 - 1.2, rotY: -Math.PI * 0.5, active: 'red' },
  ];
  for (const sc of signalCorners) {
    extRoadGroup.add(buildSongdoTrafficSignal(sc.x, sc.z, sc.rotY, sc.active));
  }

  // School-zone yellow fence, speed bumps on 해돋이로84번길 (swLeg) & 신송로82번길 (neLeg), and bus shelter on 신송로 (seExtLeg)
  const swYaw = -Math.atan2(
    (seJunction.swLeg.zEnd ?? cz) - (seJunction.swLeg.zStart ?? cz),
    seJunction.swLeg.xMax - seJunction.swLeg.xMin,
  );
  const swFenceStartZ = evalLegZ(seJunction.swLeg, 74) - crossW * 0.5 - 0.28;
  const swFenceEndZ = evalLegZ(seJunction.swLeg, 164) - crossW * 0.5 - 0.28;
  extRoadGroup.add(
    buildSafetyFence({ x1: 74, z1: swFenceStartZ, x2: 164, z2: swFenceEndZ, color: 0xeab308, isSchoolZone: true }),
    buildSpeedBump(102, evalLegZ(seJunction.swLeg, 102), crossW - 1.2, swYaw),
    buildSpeedBump(148, evalLegZ(seJunction.swLeg, 148), crossW - 1.2, swYaw),
    buildSpeedBump(232, evalLegZ(seJunction.neLeg, 232), crossW - 1.2, 0),
    buildSpeedBump(365, evalLegZ(seJunction.neLeg, 365), crossW - 1.2, 0),
  );
  seExtGroup.add(
    buildBusBayAndShelter(swEdgeX, 28, -1, Math.PI * 0.5, true),
  );

  // Standalone Spot 1 (해돋이로84번길 full corridor aligned on real axis) & south/east/NE/NW/West ring corridors
  buildHaedoji84Corridor(seJunction, tJunction, extRoadGroup, extGreeneryGroup);
  buildNorthEastRingRoad(extRoadGroup, extGreeneryGroup);
  buildSouthHaedoji56AndComplex4Ring(extRoadGroup, extGreeneryGroup);
  buildNorthWestLoopAndApproaches(extRoadGroup, extGreeneryGroup);
  buildHarmonyWestToCentral(extRoadGroup, extGreeneryGroup);
  buildConvensiaDaeroAndCentralRo(extRoadGroup, extGreeneryGroup);
  buildShinsongSouthJunction(seJunction, tJunction, extRoadGroup, extGreeneryGroup);
  buildEastPerimeterTJunction(seJunction, extRoadGroup, extGreeneryGroup);

  // 5. Instanced Streetlights along SE Extension & Cross-Road
  const extLightSpecs = [];
  for (let s = 14; s <= seLen - 14; s += 28) {
    extLightSpecs.push({ x: swEdgeX - 0.7, z: s, dx: 1, dz: 0 });
    extLightSpecs.push({ x: neEdgeX + 0.7, z: s + 14, dx: -1, dz: 0 });
  }
  const lightSpecs = [];
  for (const leg of [seJunction.swLeg, seJunction.neLeg]) {
    for (let x = leg.xMin + 14; x <= leg.xMax - 14; x += 28) {
      const lcZ = evalLegZ(leg, x);
      lightSpecs.push({ x, z: lcZ - crossW * 0.5 - 0.7, dx: 0, dz: 1 });
      const lcZ2 = evalLegZ(leg, x + 14);
      lightSpecs.push({ x: x + 14, z: lcZ2 + crossW * 0.5 + 0.7, dx: 0, dz: -1 });
    }
  }
  const addLightInstanced = (targetGroup, specs) => {
    if (specs.length === 0) return;
    const lPoleMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.65, roughness: 0.35 });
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
        const lcZ = evalLegZ(leg, x);
        const lcZ2 = evalLegZ(leg, x + 5);
        treeSpecs.push({ x, z: lcZ - crossW * 0.5 - swWalkTarget + 0.8, s: 0.8 + rand() * 0.3, tone: rand() });
        treeSpecs.push({ x: x + 5, z: lcZ2 + crossW * 0.5 + swWalkTarget - 0.8, s: 0.8 + rand() * 0.3, tone: rand() });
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

/**
 * Songdo-style yellow cantilever traffic signal assembly (노란색 ㄱ자형 내민식 신호등 + 4구 검정 하우징 + 은회색 보행자 폴대).
 */
function buildSongdoTrafficSignal(x, z, rotY = 0, active = 'green', isSchoolZone = true) {
  const assembly = new THREE.Group();
  assembly.position.set(x, 0, z);
  assembly.rotation.y = rotY;

  const yellowPoleMat = new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.42, roughness: 0.42 });
  const silverPoleMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.6, roughness: 0.38 });
  const mainPoleMat = isSchoolZone ? yellowPoleMat : silverPoleMat;
  const boxMat = new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.5 });
  const redMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: active === 'red' ? 0.65 : 0.15,
  });
  const amberMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.15 });
  const greenMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: active === 'green' ? 0.65 : 0.15,
  });

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 6.4, 10), mainPoleMat);
  pole.position.y = 3.2;
  pole.castShadow = true;

  const arm = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.16, 0.16), mainPoleMat);
  arm.position.set(3.0, 6.1, 0);
  arm.castShadow = true;

  // 4-lens horizontal black housing
  const housing = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.48, 0.34), boxMat);
  housing.position.set(4.3, 6.0, 0.2);

  const lensGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.08, 12);
  [redMat, amberMat, greenMat, greenMat].forEach((lMat, idx) => {
    const lens = new THREE.Mesh(lensGeo, lMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(3.67 + idx * 0.42, 6.0, 0.38);
    assembly.add(lens);
  });

  // Silver pedestrian pole + yellow acoustic button
  const pedPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 3.2, 8), silverPoleMat);
  pedPole.position.set(0.55, 1.6, 0.55);
  const pedBox = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.56, 0.22), boxMat);
  pedBox.position.set(0.55, 2.75, 0.66);
  const acousticBtn = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.18, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }),
  );
  acousticBtn.position.set(0.55, 1.15, 0.64);

  assembly.add(pole, arm, housing, pedPole, pedBox, acousticBtn);
  return assembly;
}

/**
 * Builds a pedestrian safety guardrail (어린이보호구역 황색/일반 다크그레이 세로살 펜스).
 */
function buildSafetyFence({ x1, z1, x2, z2, color = 0x2f353d, isSchoolZone = false }) {
  const group = new THREE.Group();
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  if (len < 2) return group;

  const angle = Math.atan2(dx, dz);
  const fenceH = 0.92;
  const postMat = new THREE.MeshStandardMaterial({ color, metalness: 0.35, roughness: 0.5 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: isSchoolZone ? 0x1f242b : color,
    metalness: 0.35,
    roughness: 0.55,
  });

  const postCount = Math.max(2, Math.floor(len / 2.2) + 1);
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, fenceH, 0.06), postMat, postCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < postCount; i += 1) {
    const t = i / (postCount - 1);
    dummy.position.set(x1 + dx * t, 0.18 + fenceH * 0.5, z1 + dz * t);
    dummy.rotation.set(0, angle, 0);
    dummy.updateMatrix();
    posts.setMatrixAt(i, dummy.matrix);
  }
  posts.instanceMatrix.needsUpdate = true;
  group.add(posts);

  const railGeo = new THREE.BoxGeometry(0.045, 0.055, len);
  for (const ry of [0.38, 1.04]) {
    const rail = new THREE.Mesh(railGeo, ry > 0.7 ? postMat : accentMat);
    rail.position.set((x1 + x2) * 0.5, ry, (z1 + z2) * 0.5);
    rail.rotation.y = angle;
    group.add(rail);
  }
  return group;
}

/**
 * Builds orange/black reflective centerline delineator bollards (차선 규제봉 / 탄력봉).
 */
function buildCenterDelineators({ x1, z1, x2, z2, spacing = 2.4 }) {
  const group = new THREE.Group();
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  const count = Math.max(1, Math.floor(len / spacing) + 1);

  const postMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.45 });
  const bandMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.25 });
  const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.07, 0.72, 8), postMat, count);
  const bands = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.054, 0.054, 0.14, 8), bandMat, count);

  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i += 1) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const px = x1 + dx * t;
    const pz = z1 + dz * t;
    dummy.position.set(px, 0.44, pz);
    dummy.updateMatrix();
    posts.setMatrixAt(i, dummy.matrix);
    dummy.position.set(px, 0.62, pz);
    dummy.updateMatrix();
    bands.setMatrixAt(i, dummy.matrix);
  }
  posts.instanceMatrix.needsUpdate = true;
  bands.instanceMatrix.needsUpdate = true;
  group.add(posts, bands);
  return group;
}

/**
 * Builds a yellow/black striped raised speed bump (과속방지턱).
 */
function buildSpeedBump(x, z, widthM, rotY = 0) {
  const group = new THREE.Group();
  group.position.set(x, 0.085, z);
  group.rotation.y = rotY;

  const segs = 12;
  const segLen = widthM / segs;
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.75 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.85 });
  const geo = new THREE.BoxGeometry(1.1, 0.07, segLen);
  for (let i = 0; i < segs; i += 1) {
    const mesh = new THREE.Mesh(geo, i % 2 === 0 ? yellowMat : darkMat);
    mesh.position.set(0, 0.025, -widthM * 0.5 + (i + 0.5) * segLen);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

/**
 * Builds a Songdo-style recessed bus bay + glass/metal bus shelter.
 */
function buildBusBayAndShelter(coordMain, coordEdge, outSign, rotY, alongZ = false) {
  const group = new THREE.Group();
  const px = alongZ ? coordEdge + outSign * 1.6 : coordMain;
  const pz = alongZ ? coordMain : coordEdge + outSign * 1.6;
  group.position.set(px, 0.18, pz);
  group.rotation.y = rotY;

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x2d343e, metalness: 0.55, roughness: 0.4 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x93c5fd,
    transparent: true,
    opacity: 0.45,
    roughness: 0.15,
  });
  const roof = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.12, 1.8), frameMat);
  roof.position.set(0, 2.55, 0);
  roof.castShadow = true;

  const backGlass = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.3, 0.06), glassMat);
  backGlass.position.set(0, 1.25, -0.78);

  const bench = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.1, 0.48),
    new THREE.MeshStandardMaterial({ color: 0x8b6b4d, roughness: 0.8 }),
  );
  bench.position.set(-0.4, 0.48, -0.45);

  const signPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.9, 8), frameMat);
  signPole.position.set(2.6, 1.45, 0.4);
  const signBoard = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.65, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45 }),
  );
  signBoard.position.set(2.6, 2.55, 0.4);

  group.add(roof, backGlass, bench, signPole, signBoard);
  return group;
}

/**
 * Builds low pruned sidewalk shrub hedges between street trees (가로수 사이 회양목/사철나무 생울타리).
 */
function buildShrubHedge(startCoord, endCoord, fixedCoord, alongX = true) {
  const len = Math.max(2, endCoord - startCoord);
  const count = Math.floor(len / 3.4);
  if (count <= 0) return new THREE.Group();

  const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x3a6b39, roughness: 0.9 });
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(2.2, 0.62, 0.82), hedgeMat, count);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i += 1) {
    const c = startCoord + (i + 0.5) * (len / count);
    dummy.position.set(alongX ? c : fixedCoord, 0.48, alongX ? fixedCoord : c);
    dummy.rotation.set(0, alongX ? 0 : Math.PI * 0.5, 0);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

/**
 * Builds a green 4-post pedestrian shade parasol (사거리 초록색 그늘막).
 */
function buildShadeParasol(x, z) {
  const group = new THREE.Group();
  group.position.set(x, 0.18, z);

  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.1, 2.75, 8),
    new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.5, roughness: 0.45 }),
  );
  pole.position.y = 1.38;
  pole.castShadow = true;

  const canopy = new THREE.Mesh(
    new THREE.ConeGeometry(2.15, 0.72, 4),
    new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.78 }),
  );
  canopy.position.y = 2.85;
  canopy.rotation.y = Math.PI / 4;
  canopy.castShadow = true;

  group.add(pole, canopy);
  return group;
}

/**
 * Spot A: Standalone reconstruction of 신송로 × 해돋이로120번길 / 신송로118번길 yellow scramble intersection
 * at pLocal (196.7, -90.7), between 센타프라자 (AAA003) and 송도프라자 (AAA009).
 * Verified against Kakao Map Skyview & Aug 2026 / Aug 2025 multi-angle Roadview.
 */
function buildNwScrambleJunction(nwJ, neRoad, junctionRoadGroup, junctionGreeneryGroup) {
  const jx = nwJ.centerX != null ? nwJ.centerX : 196.7;
  const jz = nwJ.centerZ != null ? nwJ.centerZ : -90.7;
  const yaw = Math.atan2(-6.2, 96.6); // -3.67 deg matching 신송로 (196.7, -90.7) -> (202.9, -187.3)

  const jGroup = new THREE.Group();
  jGroup.name = 'NwScrambleJunctionGroup';
  jGroup.position.set(jx, 0, jz);
  jGroup.rotation.y = yaw;
  junctionRoadGroup.add(jGroup);

  const mainW = neRoad.carriagewayWidthM || 15.0;
  const halfMain = mainW * 0.5;
  const boxH = 15.0;
  const halfBoxH = boxH * 0.5;
  const curbH = 0.16;
  const curbW = 0.24;
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xb6bcc2, roughness: 0.88 });
  const walkMat = new THREE.MeshStandardMaterial({ map: createSidewalkTexture(6, 2), roughness: 0.9 });
  const tactileMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.78 });

  // 1. Central Yellow Scramble Box with 4 perimeter yellow crosswalks + 2 X-diagonals + outer red bike crossing bands
  const size = 512;
  const sc = document.createElement('canvas');
  sc.width = size;
  sc.height = size;
  const ctx = sc.getContext('2d');
  ctx.fillStyle = '#363b42';
  ctx.fillRect(0, 0, size, size);
  const rand = seededRandom(907);
  for (let i = 0; i < 1800; i += 1) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(rand() * size, rand() * size, 3, 3);
  }
  // Red bicycle crossing strips along outer edges of all 4 crosswalks
  ctx.fillStyle = '#9b3f3c';
  ctx.fillRect(0, 0, size, 22);
  ctx.fillRect(0, size - 22, size, 22);
  ctx.fillRect(0, 0, 22, size);
  ctx.fillRect(size - 22, 0, 22, size);

  // Diagonal X yellow crosswalks
  const drawDiag = (ang) => {
    ctx.save();
    ctx.translate(size * 0.5, size * 0.5);
    ctx.rotate(ang);
    ctx.fillStyle = '#f2be22';
    const bars = 11;
    const span = size * 0.96;
    const step = span / bars;
    for (let i = 0; i < bars; i += 1) {
      ctx.fillRect(-34, -span * 0.5 + i * step + step * 0.18, 68, step * 0.62);
    }
    ctx.restore();
  };
  drawDiag(Math.PI / 4);
  drawDiag(-Math.PI / 4);

  // 4 perimeter yellow zebra crosswalks inside red bike bands
  ctx.fillStyle = '#f2be22';
  const pBars = 10;
  const pSpan = size - 156;
  const pStep = pSpan / pBars;
  for (let i = 0; i < pBars; i += 1) {
    const pos = 78 + i * pStep + pStep * 0.18;
    const bw = pStep * 0.62;
    ctx.fillRect(pos, 26, bw, 56);
    ctx.fillRect(pos, size - 82, bw, 56);
    ctx.fillRect(26, pos, 56, bw);
    ctx.fillRect(size - 82, pos, 56, bw);
  }

  const boxTex = new THREE.CanvasTexture(sc);
  boxTex.colorSpace = THREE.SRGBColorSpace;
  boxTex.anisotropy = 8;

  const apron = new THREE.Mesh(
    new THREE.PlaneGeometry(mainW, boxH),
    new THREE.MeshStandardMaterial({
      map: boxTex,
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
  );
  apron.rotation.x = -Math.PI / 2;
  apron.position.set(0, 0.084, 0);
  apron.receiveShadow = true;
  jGroup.add(apron);

  // 2. NW 신송로 Leg: full standalone arterial from nwJunction (196.7, -90.7) to 신송로×신송로125번길 (202.9, -187.3)
  const nwTargetX = 202.9;
  const nwTargetZ = -187.3;
  const nwFullLen = Math.hypot(nwTargetX - jx, nwTargetZ - jz) - halfBoxH; // ~89.3m
  const nwc = document.createElement('canvas');
  nwc.width = 2048;
  nwc.height = 256;
  const nCtx = nwc.getContext('2d');
  nCtx.fillStyle = '#363b42';
  nCtx.fillRect(0, 0, 2048, 256);
  const nwRand = seededRandom(1967);
  for (let i = 0; i < 2400; i += 1) {
    nCtx.fillStyle = nwRand() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.06)';
    nCtx.fillRect(nwRand() * 2048, nwRand() * 256, 3, 2);
  }
  nCtx.fillStyle = '#e5eaef';
  nCtx.fillRect(0, 5, 2048, 3.5);
  nCtx.fillRect(0, 247.5, 2048, 3.5);
  nCtx.fillStyle = '#dde4eb';
  for (const ly of [56, 102, 194]) {
    for (let px = 40; px < 2048; px += 82) {
      nCtx.fillRect(px, ly - 1.5, 36, 3);
    }
  }
  nCtx.fillStyle = '#f0b41d';
  nCtx.fillRect(0, 144, 2048, 2.8);
  nCtx.fillRect(0, 151, 2048, 2.8);
  nCtx.fillStyle = '#eef2f6';
  nCtx.fillRect(1940, 6, 6, 134);
  nCtx.fillRect(100, 156, 6, 90);

  const nwTex = new THREE.CanvasTexture(nwc);
  nwTex.colorSpace = THREE.SRGBColorSpace;
  nwTex.anisotropy = 8;

  const nwRoadMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(nwFullLen, mainW),
    new THREE.MeshStandardMaterial({
      map: nwTex,
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  nwRoadMesh.rotation.order = 'YXZ';
  nwRoadMesh.rotation.x = -Math.PI / 2;
  nwRoadMesh.rotation.y = -Math.PI / 2;
  nwRoadMesh.position.set(0, 0.08, -halfBoxH - nwFullLen * 0.5);
  nwRoadMesh.receiveShadow = true;
  jGroup.add(nwRoadMesh);

  // North junction apron at (202.9, -187.3) where 신송로 meets 신송로125번길
  const northJuncBox = new THREE.Mesh(
    new THREE.PlaneGeometry(mainW, 12.0),
    new THREE.MeshStandardMaterial({
      color: 0x363b42,
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
  );
  northJuncBox.rotation.x = -Math.PI / 2;
  northJuncBox.position.set(0, 0.083, -halfBoxH - nwFullLen - 4.0);
  northJuncBox.receiveShadow = true;
  jGroup.add(northJuncBox);

  const walkW = 3.5 - curbW;
  const nwWalkLen = nwFullLen - 3.5;
  for (const sSign of [-1, 1]) {
    const cMesh = new THREE.Mesh(new THREE.BoxGeometry(curbW, curbH, nwFullLen), curbMat);
    cMesh.position.set(sSign * (halfMain + curbW * 0.5), curbH * 0.5 + 0.02, -halfBoxH - nwFullLen * 0.5);
    const wMesh = new THREE.Mesh(new THREE.BoxGeometry(walkW, curbH, nwWalkLen), walkMat);
    wMesh.position.set(sSign * (halfMain + curbW + walkW * 0.5), curbH * 0.5 + 0.02, -halfBoxH - 3.5 - nwWalkLen * 0.5);
    wMesh.receiveShadow = true;
    jGroup.add(cMesh, wMesh);
  }
  // Black metal median barrier fence along NW 신송로 centerline (step_61)
  jGroup.add(
    buildSafetyFence({
      x1: -0.9,
      z1: -halfBoxH - 4.0,
      x2: -0.9,
      z2: -halfBoxH - nwFullLen + 4.0,
      color: 0x1f2937,
      isSchoolZone: false,
    }),
    buildSilverCurvedStreetlight(-halfMain - 0.8, -halfBoxH - 28, 0, false, false),
    buildSilverCurvedStreetlight(+halfMain + 0.8, -halfBoxH - 48, Math.PI, false, false),
    buildSilverCurvedStreetlight(-halfMain - 0.8, -halfBoxH - 70, 0, false, false),
  );

  // 3. Full standalone SW (해돋이로120번길 -> (-30.0, -96.4)) & NE (신송로118번길 -> (329.6, -90.9)) 2-lane legs
  for (const isWest of [true, false]) {
    const startX = isWest ? -halfMain : +halfMain;
    const targetWorldX = isWest ? -30.0 : 329.6;
    const targetWorldZ = isWest ? -96.4 : -90.9;
    // Transform world target into jGroup local coordinates
    const dWx = targetWorldX - jx;
    const dWz = targetWorldZ - jz;
    const cosY = Math.cos(-yaw);
    const sinY = Math.sin(-yaw);
    const endX = dWx * cosY + dWz * sinY;
    const endZ = -dWx * sinY + dWz * cosY;

    const dx = endX - startX;
    const dz = endZ;
    const len = Math.hypot(dx, dz);
    const rotY = -Math.atan2(dz, dx);

    const wStart = 11.2;
    const wEnd = 8.4;
    const swStart = 2.4;
    const swEnd = 2.0;

    const lc = document.createElement('canvas');
    lc.width = 2048;
    lc.height = 128;
    const lCtx = lc.getContext('2d');
    lCtx.fillStyle = '#363b42';
    lCtx.fillRect(0, 0, 2048, 128);
    lCtx.fillStyle = '#e5eaef';
    lCtx.fillRect(0, 4, 2048, 3);
    lCtx.fillRect(0, 121, 2048, 3);
    lCtx.fillStyle = '#f0b41d';
    lCtx.fillRect(0, 60, 2048, 2.5);
    lCtx.fillRect(0, 65.5, 2048, 2.5);
    lCtx.fillStyle = '#eef2f6';
    if (isWest) lCtx.fillRect(28, 64, 5, 58);
    else lCtx.fillRect(28, 6, 5, 58);
    // Mid-block white crosswalks along 해돋이로120번길 (near 센타/이리옴) & 신송로118번길 (near 프리상뜨)
    const cwPosPx = isWest ? [520, 1340] : [920];
    for (const cpx of cwPosPx) {
      lCtx.fillStyle = '#363b42';
      lCtx.fillRect(cpx - 22, 6, 44, 116);
      lCtx.fillStyle = '#eef2f6';
      for (let b = 0; b < 8; b += 1) {
        lCtx.fillRect(cpx - 16, 10 + b * 14, 32, 9);
      }
    }

    const lTex = new THREE.CanvasTexture(lc);
    lTex.colorSpace = THREE.SRGBColorSpace;
    lTex.anisotropy = 8;

    const fGroup = new THREE.Group();
    fGroup.position.set(startX, 0, 0);
    fGroup.rotation.y = rotY;
    jGroup.add(fGroup);

    fGroup.add(
      createTaperedQuadMesh(
        len,
        wStart,
        wEnd,
        new THREE.MeshStandardMaterial({
          map: lTex,
          roughness: 0.85,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        }),
        0.08,
      ),
    );

    for (const sSign of [-1, 1]) {
      const fSub = new THREE.Group();
      fSub.position.set(3.5, 0, 0);
      const w35 = wStart + (wEnd - wStart) * (3.5 / len);
      const sw35 = swStart + (swEnd - swStart) * (3.5 / len);
      fSub.add(
        createTaperedSidewalkBox(len - 3.5, sw35, swEnd, curbH, walkMat, sSign, w35 * 0.5, wEnd * 0.5),
      );
      fGroup.add(fSub);
      const cz0 = sSign * (wStart * 0.5 + curbW * 0.5);
      const cz1 = sSign * (wEnd * 0.5 + curbW * 0.5);
      const cLen = Math.hypot(len, cz1 - cz0);
      const cMesh = new THREE.Mesh(new THREE.BoxGeometry(cLen, curbH, curbW), curbMat);
      cMesh.position.set(len * 0.5, curbH * 0.5 + 0.02, (cz0 + cz1) * 0.5);
      cMesh.rotation.y = -Math.atan2(cz1 - cz0, len);
      fGroup.add(cMesh);
    }

    for (let sx = 28; sx <= len - 20; sx += 36) {
      fGroup.add(buildSilverCurvedStreetlight(sx, -wEnd * 0.5 - 0.7, -Math.PI / 2, false, false));
    }

    // Junction apron at outer endpoint (-30.0, -96.4) & (329.6, -90.9) so cross streets connect seamlessly
    const endApron = new THREE.Mesh(
      new THREE.PlaneGeometry(10.0, 10.0),
      new THREE.MeshStandardMaterial({
        color: 0x363b42,
        roughness: 0.85,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    endApron.rotation.x = -Math.PI / 2;
    endApron.position.set(len, 0.081, 0);
    endApron.receiveShadow = true;
    fGroup.add(endApron);
  }

  // Green ground fill between 1구역 parcel edge (x=170) and angled nwLeg (x=173..188) so zero dark void shows
  const vergeShape = new THREE.Shape();
  vergeShape.moveTo(168, 90);
  vergeShape.lineTo(189, 82);
  vergeShape.lineTo(175, -90);
  vergeShape.lineTo(168, -90);
  vergeShape.closePath();
  const vergeMesh = new THREE.Mesh(
    new THREE.ShapeGeometry(vergeShape),
    new THREE.MeshStandardMaterial({ color: 0x455c42, roughness: 0.95 }),
  );
  vergeMesh.rotation.x = -Math.PI / 2;
  vergeMesh.position.y = 0.025;
  vergeMesh.receiveShadow = true;
  junctionGreeneryGroup.add(vergeMesh);

  // 4. Corner sidewalk pads, tactile paving, bollards, coral shade parasol, and 4 yellow School Zone traffic signals
  const bollardMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.45, roughness: 0.4 });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(3.5, curbH, 3.5), walkMat);
      pad.position.set(sx * (halfMain + 1.75), curbH * 0.5 + 0.02, sz * (halfBoxH + 1.75));
      pad.receiveShadow = true;
      jGroup.add(pad);

      const tac = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.55), tactileMat);
      tac.rotation.x = -Math.PI / 2;
      tac.position.set(sx * (halfMain + 0.7), curbH + 0.024, sz * (halfBoxH + 1.2));
      jGroup.add(tac);

      const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.85, 8), bollardMat);
      bol.position.set(sx * (halfMain + 0.55), curbH + 0.44, sz * (halfBoxH + 0.55));
      jGroup.add(bol);
    }
  }

  const sigCorners = [
    { x: -halfMain - 1.1, z: -halfBoxH - 1.1, rotY: 0, active: 'green' },
    { x: -halfMain - 1.1, z: +halfBoxH + 1.1, rotY: Math.PI * 0.5, active: 'red' },
    { x: +halfMain + 1.1, z: +halfBoxH + 1.1, rotY: Math.PI, active: 'green' },
    { x: +halfMain + 1.1, z: -halfBoxH - 1.1, rotY: -Math.PI * 0.5, active: 'red' },
  ];
  for (const scCorner of sigCorners) {
    jGroup.add(buildSongdoTrafficSignal(scCorner.x, scCorner.z, scCorner.rotY, scCorner.active));
  }

  // Salmon-coral pedestrian shade umbrella at NE (송도프라자) corner (step_53)
  const parasol = buildShadeParasol(halfMain + 2.5, -halfBoxH - 2.5);
  parasol.children.forEach((ch) => {
    if (ch.geometry && ch.geometry.type === 'ConeGeometry') {
      ch.material = new THREE.MeshStandardMaterial({ color: 0xe07a6f, roughness: 0.78 });
    }
  });
  jGroup.add(parasol);
  void junctionGreeneryGroup;
}

/**
 * Creates a procedural asphalt texture for arbitrary straight road segments (2/4/6 lanes,
 * single or double yellow center line, red school-zone surfacing, zebra crosswalks, road text).
 */
function createRoadSegmentTexture({
  widthPx = 1024,
  heightPx = 256,
  seed = 101,
  lengthM,
  widthM,
  laneDividers = [],
  yellowMode = 'double',
  yellowEdge = false,
  roadText = '',
  roadTextPos = 0.45,
  redZones = [],
  crosswalks = [],
  stopLines = [],
}) {
  const c = document.createElement('canvas');
  c.width = widthPx;
  c.height = heightPx;
  const ctx = c.getContext('2d');

  const toPxX = (s) => (s / lengthM) * widthPx;
  const toPxW = (m) => (m / lengthM) * widthPx;
  const toPxY = (zOff) => (0.5 + zOff / widthM) * heightPx;

  ctx.fillStyle = '#363b42';
  ctx.fillRect(0, 0, widthPx, heightPx);

  const rand = seededRandom(seed);
  for (let i = 0; i < Math.floor(widthPx * 1.6); i += 1) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.032)' : 'rgba(0,0,0,0.055)';
    ctx.fillRect(rand() * widthPx, rand() * heightPx, 3, 2);
  }

  for (const rz of redZones) {
    const x0 = toPxX(rz.s0);
    const w = toPxW(rz.s1 - rz.s0);
    ctx.fillStyle = '#8b3e3b';
    ctx.fillRect(x0, 6, w, heightPx - 12);

    ctx.fillStyle = 'rgba(38, 18, 18, 0.16)';
    ctx.fillRect(x0, heightPx * 0.2, w, heightPx * 0.14);
    ctx.fillRect(x0, heightPx * 0.66, w, heightPx * 0.14);

    // Diamond warning symbols and speed-limit 30 markings
    const midS = (rz.s0 + rz.s1) * 0.5;
    for (const dS of [midS - Math.min(18, (rz.s1 - rz.s0) * 0.25), midS + Math.min(18, (rz.s1 - rz.s0) * 0.25)]) {
      const dxPx = toPxX(dS);
      for (const yFrac of [0.27, 0.73]) {
        const dyPx = heightPx * yFrac;
        ctx.strokeStyle = 'rgba(242, 246, 250, 0.86)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(dxPx - 14, dyPx);
        ctx.lineTo(dxPx, dyPx - 8);
        ctx.lineTo(dxPx + 14, dyPx);
        ctx.lineTo(dxPx, dyPx + 8);
        ctx.closePath();
        ctx.stroke();
      }
    }

    ctx.save();
    ctx.fillStyle = 'rgba(244, 247, 250, 0.88)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const labelPx = toPxX(midS);
    ctx.font = 'bold 15px "Malgun Gothic", sans-serif';
    ctx.fillText('어린이보호구역', labelPx, heightPx * 0.26);
    ctx.fillText('학교앞  30', labelPx, heightPx * 0.74);
    ctx.restore();
  }

  // Outer edge lines (white or solid yellow no-parking)
  ctx.fillStyle = yellowEdge ? '#e8af1b' : '#e5eaef';
  ctx.fillRect(0, 5, widthPx, 3.5);
  ctx.fillRect(0, heightPx - 8.5, widthPx, 3.5);
  if (yellowEdge) {
    ctx.fillRect(0, 10, widthPx, 2);
    ctx.fillRect(0, heightPx - 12, widthPx, 2);
  }

  // Dashed white lane dividers
  if (laneDividers.length > 0) {
    const dashLen = toPxW(4.0);
    const gapLen = toPxW(6.0);
    ctx.fillStyle = '#dde4eb';
    for (const frac of laneDividers) {
      const py = heightPx * (0.5 + frac) - 1.5;
      for (let px = 0; px < widthPx; px += dashLen + gapLen) {
        ctx.fillRect(px, py, dashLen, 3);
      }
    }
  }

  // Crosswalk exclusion test so centerlines break cleanly across crosswalks
  const inCw = (s) => crosswalks.some((cw) => Math.abs(s - cw.s) <= cw.widthM * 0.65);

  if (yellowMode !== 'none') {
    const stepM = 0.5;
    for (let s = 0; s < lengthM; s += stepM) {
      if (inCw(s + stepM * 0.5)) continue;
      const px = toPxX(s);
      const pw = toPxW(stepM) + 0.6;
      if (yellowMode === 'double') {
        ctx.fillStyle = '#f0b41d';
        ctx.fillRect(px, toPxY(-0.22) - 1.2, pw, 2.4);
        ctx.fillRect(px, toPxY(+0.22) - 1.2, pw, 2.4);
      } else if (yellowMode === 'hatched') {
        ctx.fillStyle = '#f0b41d';
        ctx.fillRect(px, toPxY(-0.75) - 1.2, pw, 2.4);
        ctx.fillRect(px, toPxY(+0.75) - 1.2, pw, 2.4);
      } else if (yellowMode === 'white') {
        ctx.fillStyle = '#e8edf2';
        ctx.fillRect(px, heightPx * 0.5 - 1.6, pw, 3.2);
      } else {
        ctx.fillStyle = '#f0b41d';
        ctx.fillRect(px, heightPx * 0.5 - 1.6, pw, 3.2);
      }
    }
    if (yellowMode === 'hatched') {
      ctx.strokeStyle = '#f0b41d';
      ctx.lineWidth = 3.0;
      const topY = toPxY(-0.75) + 1;
      const botY = toPxY(+0.75) - 1;
      for (let s = 0; s < lengthM; s += 2.6) {
        if (inCw(s) || inCw(s + 1.5)) continue;
        ctx.beginPath();
        ctx.moveTo(toPxX(s), botY);
        ctx.lineTo(toPxX(s + 1.5), topY);
        ctx.stroke();
      }
    }
  }

  if (roadText) {
    ctx.save();
    ctx.fillStyle = 'rgba(240, 244, 248, 0.86)';
    ctx.strokeStyle = 'rgba(30, 36, 44, 0.72)';
    ctx.lineWidth = 3;
    ctx.font = 'bold 18px "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const txPx = toPxX(lengthM * roadTextPos);
    const tyPx = heightPx * 0.73;
    ctx.strokeText(roadText, txPx, tyPx);
    ctx.fillText(roadText, txPx, tyPx);
    ctx.restore();
  }

  for (const cw of crosswalks) {
    const cwLeft = toPxX(cw.s - cw.widthM * 0.5);
    const cwPx = toPxW(cw.widthM);
    if (cw.redBikeBand) {
      const bandW = toPxW(1.8);
      const bx = cw.redBikeSide > 0 ? cwLeft + cwPx : cwLeft - bandW;
      ctx.fillStyle = '#993d3a';
      ctx.fillRect(bx, 6, bandW, heightPx - 12);
    }
    ctx.fillStyle = cw.color || '#eef2f6';
    const bars = 10;
    const slot = (heightPx - 16) / bars;
    for (let i = 0; i < bars; i += 1) {
      ctx.fillRect(cwLeft, 8 + i * slot + slot * 0.18, cwPx, slot * 0.64);
    }
  }

  for (const sl of stopLines) {
    const sx = toPxX(sl.s);
    ctx.fillStyle = '#eef2f6';
    if (sl.laneHalf === 'pos') {
      ctx.fillRect(sx, heightPx * 0.5 + 3, 4.5, heightPx * 0.5 - 10);
    } else if (sl.laneHalf === 'neg') {
      ctx.fillRect(sx, 7, 4.5, heightPx * 0.5 - 10);
    } else {
      ctx.fillRect(sx, 7, 4.5, heightPx - 14);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Builds a T- or 4-way intersection box texture with optional red bike crossing bands,
 * white/yellow zebra crosswalks, and dashed white turn guide arcs.
 */
function createJunctionApronTexture({
  size = 512,
  seed = 202,
  crosswalkSides = [],
  crosswalkColors = {},
  redAsphalt = false,
  redBikeBorder = true,
  turnGuides = true,
}) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');

  ctx.fillStyle = redAsphalt ? '#8b3e3b' : '#363b42';
  ctx.fillRect(0, 0, size, size);

  const rand = seededRandom(seed);
  for (let i = 0; i < 1600; i += 1) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.032)' : 'rgba(0,0,0,0.055)';
    ctx.fillRect(rand() * size, rand() * size, 3, 3);
  }

  if (redBikeBorder && crosswalkSides.length > 0) {
    ctx.fillStyle = '#9b3f3c';
    for (const side of crosswalkSides) {
      if (side === 'N') ctx.fillRect(0, 82, size, 22);
      if (side === 'S') ctx.fillRect(0, size - 104, size, 22);
      if (side === 'W') ctx.fillRect(82, 0, 22, size);
      if (side === 'E') ctx.fillRect(size - 104, 0, 22, size);
    }
  }

  const bars = 12;
  const span = size - 152;
  const step = span / bars;
  for (const side of crosswalkSides) {
    ctx.fillStyle = crosswalkColors[side] || '#eef2f6';
    for (let i = 0; i < bars; i += 1) {
      const pos = 76 + i * step + step * 0.18;
      const bw = step * 0.62;
      if (side === 'N') ctx.fillRect(pos, 18, bw, 58);
      if (side === 'S') ctx.fillRect(pos, size - 76, bw, 58);
      if (side === 'W') ctx.fillRect(18, pos, 58, bw);
      if (side === 'E') ctx.fillRect(size - 76, pos, 58, bw);
    }
  }

  if (turnGuides) {
    ctx.strokeStyle = 'rgba(232, 238, 245, 0.78)';
    ctx.lineWidth = 3.5;
    ctx.setLineDash([14, 14]);
    for (const [sx, sy, cx1, cy1, ex, ey] of [
      [size * 0.35, 108, size * 0.35, size * 0.35, 108, size * 0.35],
      [size * 0.65, 108, size * 0.65, size * 0.35, size - 108, size * 0.35],
      [size * 0.35, size - 108, size * 0.35, size * 0.65, 108, size * 0.65],
      [size * 0.65, size - 108, size * 0.65, size * 0.65, size - 108, size * 0.65],
    ]) {
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(cx1, cy1, ex, ey);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Builds an oriented corridor segment from (x0, z0) to (x1, z1) with asphalt, curbs,
 * trimmed sidewalks, optional terracotta bike paths, guardrails, streetlights, and trees.
 */
function buildCorridorSegment({
  roadGroup,
  greeneryGroup = null,
  x0,
  z0,
  x1,
  z1,
  widthM,
  swL = 2.6,
  swR = 2.6,
  curbH = 0.14,
  curbW = 0.22,
  texOptions = {},
  walkMatL = null,
  walkMatR = null,
  bikeL = false,
  bikeR = false,
  fenceL = null,
  fenceR = null,
  lightStep = 36,
  treeStep = 14,
  trimStartL = 0,
  trimEndL = 0,
  trimStartR = 0,
  trimEndR = 0,
  extendStart = 0,
  extendEnd = 0,
}) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  if (len < 1) return null;

  const rotY = -Math.atan2(dz, dx);
  const segGroup = new THREE.Group();
  segGroup.position.set(x0, 0, z0);
  segGroup.rotation.y = rotY;
  roadGroup.add(segGroup);

  const greenGroup = new THREE.Group();
  greenGroup.position.set(x0, 0, z0);
  greenGroup.rotation.y = rotY;
  if (greeneryGroup) greeneryGroup.add(greenGroup);

  const tex = createRoadSegmentTexture({ lengthM: len, widthM, ...texOptions });
  const roadLen = len + extendStart + extendEnd;
  const roadMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(roadLen, widthM),
    new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.85,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  roadMesh.rotation.x = -Math.PI / 2;
  roadMesh.position.set((len + extendEnd - extendStart) * 0.5, 0.08, 0);
  roadMesh.receiveShadow = true;
  segGroup.add(roadMesh);

  const curbMat = new THREE.MeshStandardMaterial({ color: 0xb6bcc2, roughness: 0.88 });
  const bikeMat = new THREE.MeshStandardMaterial({ color: 0x8e4a44, roughness: 0.88 });
  const halfW = widthM * 0.5;

  const sides = [
    { sign: -1, swW: swL, t0: trimStartL, t1: trimEndL, walkMat: walkMatL, hasBike: bikeL, fence: fenceL },
    { sign: 1, swW: swR, t0: trimStartR, t1: trimEndR, walkMat: walkMatR, hasBike: bikeR, fence: fenceR },
  ];

  for (const s of sides) {
    if (s.swW <= 0) continue;
    const swLen = len - s.t0 - s.t1;
    if (swLen < 1.2) continue;
    const sMid = s.t0 + swLen * 0.5;
    const walkW = Math.max(0.5, s.swW - curbW);
    const wMat = s.walkMat || new THREE.MeshStandardMaterial({ map: createSidewalkTexture(Math.max(1, Math.round(swLen / 3)), 2), roughness: 0.9 });

    const curb = new THREE.Mesh(new THREE.BoxGeometry(swLen, curbH, curbW), curbMat);
    curb.position.set(sMid, curbH * 0.5 + 0.02, s.sign * (halfW + curbW * 0.5));
    curb.receiveShadow = true;

    const walk = new THREE.Mesh(new THREE.BoxGeometry(swLen, curbH, walkW), wMat);
    walk.position.set(sMid, curbH * 0.5 + 0.02, s.sign * (halfW + curbW + walkW * 0.5));
    walk.receiveShadow = true;
    segGroup.add(curb, walk);

    if (s.hasBike) {
      const bikeW = Math.min(1.2, walkW * 0.55);
      const bStrip = new THREE.Mesh(new THREE.PlaneGeometry(swLen, bikeW), bikeMat);
      bStrip.rotation.x = -Math.PI / 2;
      bStrip.position.set(sMid, curbH + 0.024, s.sign * (halfW + curbW + bikeW * 0.5 + 0.12));
      bStrip.receiveShadow = true;
      segGroup.add(bStrip);
    }

    if (s.fence) {
      segGroup.add(
        buildSafetyFence({
          x1: Math.max(s.t0 + 1.5, s.fence.s0 ?? s.t0 + 1.5),
          z1: s.sign * (halfW + 0.3),
          x2: Math.min(len - s.t1 - 1.5, s.fence.s1 ?? len - s.t1 - 1.5),
          z2: s.sign * (halfW + 0.3),
          color: s.fence.color ?? 0x3b2f2a,
          isSchoolZone: false,
        }),
      );
    }
  }

  if (lightStep > 0 && len >= 18) {
    for (let sx = 14; sx <= len - 12; sx += lightStep) {
      const side = Math.round(sx / lightStep) % 2 === 0 ? -1 : 1;
      const inTrim = side < 0 ? sx < trimStartL + 4 || sx > len - trimEndL - 4 : sx < trimStartR + 4 || sx > len - trimEndR - 4;
      if (inTrim) continue;
      segGroup.add(
        buildSilverCurvedStreetlight(sx, side * (halfW + 0.65), side < 0 ? -Math.PI / 2 : Math.PI / 2, false, false),
      );
    }
  }

  if (greeneryGroup && treeStep > 0 && len >= 18) {
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5b4636, roughness: 0.92 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x3c6b39, roughness: 0.86 });
    for (let sx = 10; sx <= len - 8; sx += treeStep) {
      for (const s of sides) {
        if (s.swW < 2.2) continue;
        if (sx < s.t0 + 5 || sx > len - s.t1 - 5) continue;
        const tz = s.sign * (halfW + s.swW - 0.75);
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.23, 2.5, 6), trunkMat);
        trunk.position.set(sx, 1.25, tz);
        const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.95, 1), leafMat);
        crown.position.set(sx, 3.55, tz);
        crown.castShadow = true;
        greenGroup.add(trunk, crown);
      }
    }
  }

  return segGroup;
}

/**
 * Builds a low seamless green grass/verge fill polygon at y = 0.012 so no black void appears.
 */
function buildGreenVergePolygon(pts, y = 0.012, color = 0x455c42) {
  const shape = new THREE.Shape();
  pts.forEach(([x, z], idx) => {
    if (idx === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  });
  shape.closePath();
  const mesh = new THREE.Mesh(
    new THREE.ShapeGeometry(shape),
    new THREE.MeshStandardMaterial({
      color,
      roughness: 0.95,
      polygonOffset: true,
      polygonOffsetFactor: 2,
      polygonOffsetUnits: 2,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Builds white ornate Songdo apartment perimeter fences on stacked-stone low retaining walls.
 */
function buildOrnateWhiteFenceAndWall(x0, z0, x1, z1) {
  const group = new THREE.Group();
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  if (len < 2) return group;
  group.position.set(x0, 0, z0);
  group.rotation.y = -Math.atan2(dz, dx);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x7c828a, roughness: 0.92 });
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.25, roughness: 0.55 });
  const wall = new THREE.Mesh(new THREE.BoxGeometry(len, 0.48, 0.35), wallMat);
  wall.position.set(len * 0.5, 0.24, 0);
  group.add(wall);

  const topRail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.08), fenceMat);
  topRail.position.set(len * 0.5, 1.52, 0);
  const botRail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.08), fenceMat);
  botRail.position.set(len * 0.5, 0.62, 0);
  group.add(topRail, botRail);

  for (let x = 0; x <= len; x += 4.0) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.15, 0.14), fenceMat);
    post.position.set(x, 1.05, 0);
    group.add(post);
  }
  return group;
}

/**
 * Spot 2 (West Corridor): Standalone reconstruction of:
 * - 하모니로 × 하모니로36/35번길 4-way junction (-178, 100.5) & smooth SW 하모니로 extension (no median fence)
 * - 해돋이로 × 하모니로 4-way junction (-247.2, 111.07) + SW 하모니로 continuation
 * - Full 6-lane 해돋이로 boulevard (-256.2, -138) -> (-237.6, 305) including 해돋이로120번길 T-junction & 해돋이로84번길 4-way junction
 * - Standalone 하모니로36번길, 하모니로35번길, and 해돋이로120번길 West + green buffers eliminating all black voids
 */
function buildWestCorridorAndHaedojiJunctions(seRoad, roadGroup, greeneryGroup = null) {
  const jx = -247.2;
  const jz = 111.07;
  const curbH = seRoad.curbHeightM || 0.16;
  const curbW = 0.24;
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xb6bcc2, roughness: 0.88 });
  const brickWalkMat = new THREE.MeshStandardMaterial({ map: createBrickSidewalkTexture(10, 2), roughness: 0.9 });
  const grayWalkMat = new THREE.MeshStandardMaterial({ map: createSidewalkTexture(10, 2), roughness: 0.9 });

  // 0. Continuous green verge & plaza underlay around 2단지 SW/NW edges (no black gaps with OSM OFF)
  if (greeneryGroup) {
    greeneryGroup.add(
      buildGreenVergePolygon([[-186, -104], [-167, -104], [-167, 104], [-186, 104]], 0.012, 0x455c42),
      buildGreenVergePolygon([[-262, -110], [-168, -110], [-168, -88], [-262, -88]], 0.012, 0x455c42),
      buildGreenVergePolygon([[-256, 86], [-174, 86], [-174, 134], [-256, 134]], 0.012, 0x4b5550),
      buildGreenVergePolygon([[-184, 108], [-164, 108], [-164, 272], [-184, 272]], 0.012, 0x455c42),
      buildGreenVergePolygon([[-268, -140], [-232, -140], [-222, 306], [-268, 306]], 0.012, 0x455c42),
    );
  }

  // 1. Central 해돋이로 × 하모니로 4-Way Orthogonal Junction (-247.2, 111.07)
  // Matches Aug 2025 Kakao Roadview: 4 standard white zebra crosswalks + inner red bike bands + dashed turn guides + silver signals
  const jw = 21.0;
  const jd = 21.0;
  const haedojiMainApron = new THREE.Mesh(
    new THREE.PlaneGeometry(jw, jd),
    new THREE.MeshStandardMaterial({
      map: createJunctionApronTexture({
        seed: 2472,
        crosswalkSides: ['N', 'S', 'E', 'W'],
        redBikeBorder: true,
        turnGuides: true,
      }),
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
  );
  haedojiMainApron.rotation.x = -Math.PI / 2;
  haedojiMainApron.position.set(jx, 0.084, jz);
  haedojiMainApron.receiveShadow = true;
  roadGroup.add(haedojiMainApron);

  for (const scCorner of [
    { x: jx - jw * 0.5 - 1.2, z: jz - jd * 0.5 - 1.2, rotY: 0, active: 'green' },
    { x: jx - jw * 0.5 - 1.2, z: jz + jd * 0.5 + 1.2, rotY: Math.PI * 0.5, active: 'red' },
    { x: jx + jw * 0.5 + 1.2, z: jz + jd * 0.5 + 1.2, rotY: Math.PI, active: 'green' },
    { x: jx + jw * 0.5 + 1.2, z: jz - jd * 0.5 - 1.2, rotY: -Math.PI * 0.5, active: 'red' },
  ]) {
    roadGroup.add(buildSongdoTrafficSignal(scCorner.x, scCorner.z, scCorner.rotY, scCorner.active, false));
  }
  roadGroup.add(
    buildShadeParasol(jx + jw * 0.5 + 2.4, jz - jd * 0.5 - 2.4),
    buildShadeParasol(jx - jw * 0.5 - 2.4, jz + jd * 0.5 + 2.4),
  );

  // 2. 하모니로 × 하모니로36/35번길 4-way Junction (-178.0, 100.5) & Seamless SW Extension to (-236.7, 109.5)
  const hMouthX = seRoad.xMin; // -178.0
  const hMouthZ = seRoad.centerZ; // 100.5
  const hMouthApron = new THREE.Mesh(
    new THREE.PlaneGeometry(16.0, seRoad.carriagewayWidthM + 0.6),
    new THREE.MeshStandardMaterial({
      color: 0x363b42,
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  hMouthApron.rotation.x = -Math.PI / 2;
  hMouthApron.position.set(hMouthX, 0.081, hMouthZ);
  hMouthApron.receiveShadow = true;
  roadGroup.add(hMouthApron);
  roadGroup.add(
    buildSongdoTrafficSignal(hMouthX - 8.5, hMouthZ - 9.0, 0, 'green', false),
    buildSongdoTrafficSignal(hMouthX + 8.5, hMouthZ + 9.0, Math.PI, 'red', false),
    buildShadeParasol(hMouthX - 8.8, hMouthZ + 9.2),
  );

  // Tapered 하모니로 SW Extension (-178.0, 100.5) -> (-236.7, 109.5), NO median fence (Roadview verified)
  const hEndX = jx - jw * 0.5 + 0.2; // -236.5
  const hEndZ = jz - 1.5;
  const hDx = hEndX - hMouthX;
  const hDz = hEndZ - hMouthZ;
  const hLen = Math.hypot(hDx, hDz);
  const hRotY = -Math.atan2(hDz, hDx);
  const hw0 = seRoad.carriagewayWidthM;
  const hw1 = 17.5;

  const hTex = createRoadSegmentTexture({
    widthPx: 1024,
    heightPx: 256,
    seed: 1780,
    lengthM: hLen,
    widthM: 16.0,
    laneDividers: [-0.26, +0.26],
    yellowMode: 'double',
    roadText: '하모니로',
    roadTextPos: 0.52,
    stopLines: [
      { s: 5.5, laneHalf: 'neg' },
      { s: hLen - 5.0, laneHalf: 'pos' },
    ],
  });
  const hGroup = new THREE.Group();
  hGroup.name = 'HarmonyWestConnectorGroup';
  hGroup.position.set(hMouthX, 0, hMouthZ);
  hGroup.rotation.y = hRotY;
  roadGroup.add(hGroup);
  hGroup.add(
    createTaperedQuadMesh(
      hLen,
      hw0,
      hw1,
      new THREE.MeshStandardMaterial({
        map: hTex,
        roughness: 0.85,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
      0.08,
    ),
  );

  const swStartS = 7.5;
  const swLen = hLen - swStartS;
  const wAtStart = hw0 + (hw1 - hw0) * (swStartS / hLen);
  const swSubGroup = new THREE.Group();
  swSubGroup.position.set(swStartS, 0, 0);
  hGroup.add(swSubGroup);
  const bikeMat = new THREE.MeshStandardMaterial({ color: 0x8e4a44, roughness: 0.88 });
  for (const sSign of [-1, 1]) {
    swSubGroup.add(createTaperedSidewalkBox(swLen, 3.2, 3.2, curbH, brickWalkMat, sSign, wAtStart * 0.5, hw1 * 0.5));
    const cz0 = sSign * (wAtStart * 0.5 + curbW * 0.5);
    const cz1 = sSign * (hw1 * 0.5 + curbW * 0.5);
    const cLen = Math.hypot(swLen, cz1 - cz0);
    const cMesh = new THREE.Mesh(new THREE.BoxGeometry(cLen, curbH, curbW), curbMat);
    cMesh.position.set(swLen * 0.5, curbH * 0.5 + 0.02, (cz0 + cz1) * 0.5);
    cMesh.rotation.y = -Math.atan2(cz1 - cz0, swLen);
    swSubGroup.add(cMesh);

    const bikePlane = new THREE.Mesh(new THREE.PlaneGeometry(cLen - 2, 1.2), bikeMat);
    bikePlane.rotation.order = 'YXZ';
    bikePlane.rotation.x = -Math.PI / 2;
    bikePlane.rotation.y = -Math.atan2(cz1 - cz0, swLen);
    bikePlane.position.set(swLen * 0.5, curbH + 0.024, (cz0 + cz1) * 0.5 + sSign * 0.85);
    swSubGroup.add(bikePlane);

    swSubGroup.add(
      buildSafetyFence({
        x1: 2.0,
        z1: sSign * (wAtStart * 0.5 + 0.32),
        x2: swLen - 2.0,
        z2: sSign * (hw1 * 0.5 + 0.32),
        color: 0x3b2f2a,
      }),
    );
  }
  hGroup.add(
    buildSilverCurvedStreetlight(24, -hw0 * 0.5 - 0.7, -Math.PI / 2, false, false),
    buildSilverCurvedStreetlight(48, +hw1 * 0.5 + 0.7, Math.PI / 2, false, false),
  );

  // SW 하모니로 continuation (-257.7, 111.3) -> (-284.0, 112.0) meeting OSM flush
  buildCorridorSegment({
    roadGroup,
    greeneryGroup,
    x0: jx - jw * 0.5 + 0.2,
    z0: jz + 0.2,
    x1: -284.0,
    z1: 112.0,
    widthM: 19.5,
    swL: 3.2,
    swR: 3.2,
    walkMatL: grayWalkMat,
    walkMatR: grayWalkMat,
    bikeL: true,
    bikeR: true,
    texOptions: { seed: 2580, laneDividers: [-0.26, +0.26], yellowMode: 'double', stopLines: [{ s: 4.0, laneHalf: 'neg' }] },
    lightStep: 24,
    treeStep: 14,
  });

  // 3. Full Standalone 6-Lane 해돋이로 Boulevard (-256.2, -138.0) -> (-254.91, -101.27) -> (-247.2, 111.07) -> (-239.36, 268.55) -> (-237.6, 305.0)
  // Built cleanly with 3 intersections: 해돋이로120번길 T (-254.91, -101.27), 하모니로 4-way (-247.2, 111.07), 해돋이로84번길 4-way (-239.36, 268.55)
  const h120X = -254.91;
  const h120Z = -101.27;
  const h84X = -239.36;
  const h84Z = 268.55;
  const haedojiW = 18.0;

  // Junction box 1: 해돋이로 × 해돋이로120번길 3-way signalized T-junction (matched to 2025 Roadview)
  const j120Apron = new THREE.Mesh(
    new THREE.PlaneGeometry(haedojiW, 18.0),
    new THREE.MeshStandardMaterial({
      map: createJunctionApronTexture({
        seed: 2549,
        crosswalkSides: ['N', 'S', 'E'],
        redBikeBorder: true,
        turnGuides: false,
      }),
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
  );
  j120Apron.rotation.x = -Math.PI / 2;
  j120Apron.position.set(h120X, 0.084, h120Z);
  j120Apron.receiveShadow = true;
  roadGroup.add(j120Apron);
  roadGroup.add(
    buildSongdoTrafficSignal(h120X - haedojiW * 0.5 - 1.2, h120Z - 10.2, 0, 'green', false),
    buildSongdoTrafficSignal(h120X + haedojiW * 0.5 + 1.2, h120Z + 10.2, Math.PI, 'red', false),
    buildSongdoTrafficSignal(h120X + haedojiW * 0.5 + 1.2, h120Z - 10.2, -Math.PI * 0.5, 'green', false),
  );

  // Junction box 3: 해돋이로 × 해돋이로84번길 4-way junction (-239.36, 268.55)
  const j84Apron = new THREE.Mesh(
    new THREE.PlaneGeometry(haedojiW, 16.5),
    new THREE.MeshStandardMaterial({
      map: createJunctionApronTexture({
        seed: 2393,
        crosswalkSides: ['N', 'S', 'E', 'W'],
        crosswalkColors: { E: '#f2be22' },
        redBikeBorder: true,
        turnGuides: true,
      }),
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
  );
  j84Apron.rotation.x = -Math.PI / 2;
  j84Apron.position.set(h84X, 0.084, h84Z);
  j84Apron.receiveShadow = true;
  roadGroup.add(j84Apron);
  roadGroup.add(
    buildSongdoTrafficSignal(h84X - haedojiW * 0.5 - 1.2, h84Z - 9.4, 0, 'green', false),
    buildSongdoTrafficSignal(h84X + haedojiW * 0.5 + 1.2, h84Z + 9.4, Math.PI, 'red', false),
  );
  // Short SW park entrance stub from 해돋이로 × 해돋이로84번길
  buildCorridorSegment({
    roadGroup,
    greeneryGroup,
    x0: h84X - haedojiW * 0.5,
    z0: h84Z,
    x1: -272.0,
    z1: 269.6,
    widthM: 9.5,
    swL: 2.6,
    swR: 2.6,
    walkMatL: grayWalkMat,
    walkMatR: grayWalkMat,
    texOptions: { seed: 2394, yellowMode: 'double' },
    lightStep: 0,
    treeStep: 12,
  });

  // 4 해돋이로 segments between junctions (-138 -> -101.27 -> 111.07 -> 268.55 -> 305.0)
  const haedojiSegments = [
    { x0: -256.2, z0: -138.0, x1: h120X, z1: h120Z - 9.0, swR: 2.5, tS: 0, tE: 0, exS: 0, exE: 0.8, label: '' },
    { x0: h120X, z0: h120Z + 9.0, x1: jx, z1: jz - jd * 0.5, swR: 2.5, tS: 4, tE: 4, exS: 0.8, exE: 0.8, label: '해돋이로' },
    { x0: jx, z0: jz + jd * 0.5, x1: h84X, z1: h84Z - 8.2, swR: 2.5, tS: 4, tE: 4, exS: 0.8, exE: 0.8, label: '해돋이로' },
    { x0: h84X, z0: h84Z + 8.2, x1: -237.6, z1: 305.0, swR: 2.5, tS: 2, tE: 0, exS: 0.8, exE: 0, label: '' },
  ];
  for (let i = 0; i < haedojiSegments.length; i += 1) {
    const hs = haedojiSegments[i];
    buildCorridorSegment({
      roadGroup,
      greeneryGroup,
      x0: hs.x0,
      z0: hs.z0,
      x1: hs.x1,
      z1: hs.z1,
      widthM: haedojiW,
      swL: 2.8,
      swR: hs.swR,
      walkMatL: grayWalkMat,
      walkMatR: grayWalkMat,
      bikeL: true,
      bikeR: true,
      trimStartL: hs.tS,
      trimEndL: hs.tE,
      trimStartR: hs.tS,
      trimEndR: hs.tE,
      extendStart: hs.exS,
      extendEnd: hs.exE,
      texOptions: {
        seed: 4100 + i,
        laneDividers: [-0.33, -0.17, 0.17, 0.33],
        yellowMode: 'double',
        roadText: hs.label,
        stopLines: [
          { s: 3.0, laneHalf: 'neg' },
          { s: Math.hypot(hs.x1 - hs.x0, hs.z1 - hs.z0) - 3.0, laneHalf: 'pos' },
        ],
      },
      lightStep: 36,
      treeStep: 16,
    });
  }

  // 4. Standalone 하모니로36번길 (-178.0, 93.0) -> (-183.67, -101.13) & 하모니로35번길 (-178.0, 108.0) -> (-172.71, 266.37)
  // Plus 하모니로120/36번길 T-junction (-183.67, -101.13) & 해돋이로120번길 West (-30.0, -96.4) -> (-254.91, -101.27)
  const t120X = -183.67;
  const t120Z = -101.13;

  // Junction box at (-183.67, -101.13) where 하모니로36번길 meets 해돋이로120번길 (no OSM curb cutting across mouth!)
  const t120Apron = new THREE.Mesh(
    new THREE.PlaneGeometry(11.0, 10.5),
    new THREE.MeshStandardMaterial({
      map: createJunctionApronTexture({
        seed: 1836,
        crosswalkSides: ['S'],
        redBikeBorder: false,
        turnGuides: false,
      }),
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
  );
  t120Apron.rotation.x = -Math.PI / 2;
  t120Apron.position.set(t120X, 0.084, t120Z);
  t120Apron.receiveShadow = true;
  roadGroup.add(t120Apron);

  // North service alley mouth at (-183.67, -106.2) -> (-182.8, -124.0) connecting flush to OSM way 313798769
  buildCorridorSegment({
    roadGroup,
    greeneryGroup: null,
    x0: t120X,
    z0: t120Z - 5.0,
    x1: -182.8,
    z1: -124.0,
    widthM: 6.4,
    swL: 0,
    swR: 0,
    texOptions: { seed: 3137, yellowMode: 'none' },
    lightStep: 0,
    treeStep: 0,
  });

  // 하모니로36번길: single solid yellow centerline, double yellow no-parking edges, commercial sidewalk (L/W) & 2단지 green buffer (R/E)
  buildCorridorSegment({
    roadGroup,
    greeneryGroup,
    x0: hMouthX,
    z0: hMouthZ - 7.5,
    x1: t120X,
    z1: t120Z + 5.2,
    widthM: 8.0,
    swL: 2.2,
    swR: 1.8,
    walkMatL: brickWalkMat,
    walkMatR: grayWalkMat,
    trimStartL: 3.5,
    trimEndL: 3.5,
    trimStartR: 3.5,
    trimEndR: 3.5,
    texOptions: {
      seed: 3601,
      yellowMode: 'single',
      yellowEdge: true,
      roadText: '하모니로36번길',
      roadTextPos: 0.48,
      crosswalks: [{ s: 6.5, widthM: 4.5, color: '#f2be22' }],
      stopLines: [{ s: 12.0, laneHalf: 'neg' }, { s: 174.0, laneHalf: 'pos' }],
    },
    lightStep: 38,
    treeStep: 15,
  });

  // 2단지 SW stacked-stone retaining wall & ornate white perimeter fence along 하모니로36번길 & 해돋이로120번길
  if (greeneryGroup) {
    greeneryGroup.add(
      buildOrnateWhiteFenceAndWall(-170.5, 86.0, -170.5, -88.5),
      buildOrnateWhiteFenceAndWall(-170.5, -90.5, -30.0, -90.5),
    );
  }

  // 하모니로35번길: (-178.0, 108.0) -> (-172.71, 266.37) connecting 하모니로 to 해돋이로84번길
  buildCorridorSegment({
    roadGroup,
    greeneryGroup,
    x0: hMouthX,
    z0: hMouthZ + 7.5,
    x1: -172.71,
    z1: 266.37 - 4.8,
    widthM: 8.0,
    swL: 2.2,
    swR: 2.0,
    walkMatL: brickWalkMat,
    walkMatR: grayWalkMat,
    trimStartL: 3.5,
    trimEndL: 3.5,
    trimStartR: 3.5,
    trimEndR: 3.5,
    texOptions: {
      seed: 3501,
      yellowMode: 'double',
      crosswalks: [
        { s: 5.5, widthM: 4.5, color: '#f2be22' },
        { s: 141.0, widthM: 4.5, color: '#eef2f6' },
      ],
      stopLines: [{ s: 11.0, laneHalf: 'neg' }, { s: 136.0, laneHalf: 'pos' }],
    },
    lightStep: 38,
    treeStep: 15,
  });

  // 해돋이로120번길 West: (-30.0, -96.4) -> (-183.67, -101.13) -> (-254.91, -101.27)
  buildCorridorSegment({
    roadGroup,
    greeneryGroup,
    x0: -30.0,
    z0: -96.4,
    x1: t120X + 5.2,
    z1: t120Z,
    widthM: 8.6,
    swL: 2.2,
    swR: 2.2,
    walkMatL: brickWalkMat,
    walkMatR: brickWalkMat,
    trimStartL: 2.0,
    trimEndL: 2.5,
    trimStartR: 2.0,
    trimEndR: 2.5,
    texOptions: {
      seed: 1201,
      yellowMode: 'double',
      roadText: '해돋이로120번길',
      roadTextPos: 0.5,
      crosswalks: [{ s: 76.0, widthM: 4.5, color: '#eef2f6' }],
    },
    lightStep: 36,
    treeStep: 15,
  });
  buildCorridorSegment({
    roadGroup,
    greeneryGroup,
    x0: t120X - 5.2,
    z0: t120Z,
    x1: h120X + haedojiW * 0.5,
    z1: h120Z,
    widthM: 9.6,
    swL: 2.4,
    swR: 2.2,
    walkMatL: brickWalkMat,
    walkMatR: brickWalkMat,
    trimStartL: 2.5,
    trimEndL: 3.0,
    trimStartR: 2.5,
    trimEndR: 3.0,
    texOptions: {
      seed: 1202,
      yellowMode: 'double',
      roadText: '해돋이로120번길',
      roadTextPos: 0.5,
      stopLines: [{ s: 52.0, laneHalf: 'pos' }],
    },
    lightStep: 28,
    treeStep: 14,
  });
}

/**
 * Spot 1: Standalone reconstruction of the full 해돋이로84번길 corridor from (68.5, 261.65)
 * smoothly past 풍림3단지/금호어울림/풍림6단지 all the way to 해돋이로 (-239.36, 268.55),
 * completely eliminating the old x=45 S-dogleg kink and OSM gaps.
 */
function buildHaedoji84Corridor(seJunction, tJunction, extRoadGroup, extGreeneryGroup) {
  const crossW = seJunction.crossRoadWidthM || 9.5;
  const brickWalkMat = new THREE.MeshStandardMaterial({ map: createBrickSidewalkTexture(10, 2), roughness: 0.9 });
  const grayWalkMat = new THREE.MeshStandardMaterial({ map: createSidewalkTexture(10, 2), roughness: 0.9 });

  const n1X = 68.5;
  const n1Z = 261.65;
  const n2X = -19.38;
  const n2Z = 262.56;
  const n3X = -172.71;
  const n3Z = 266.37;
  const n4X = -239.36;
  const n4Z = 268.55;

  // Continuous green grass verge underlay along 해돋이로84번길 (prevents black voids even with OSM OFF)
  if (extGreeneryGroup) {
    extGreeneryGroup.add(
      buildGreenVergePolygon([[-234, 244], [174, 240], [174, 266], [-234, 276]], 0.012, 0x455c42),
    );
  }

  // Node 1: 먼우금초 SW 모서리 / 307동 앞 T-junction (68.5, 261.65) — Red school-zone apron + yellow signals + 373621826 SE stub
  const j1Apron = new THREE.Mesh(
    new THREE.PlaneGeometry(12.0, crossW + 0.4),
    new THREE.MeshStandardMaterial({
      map: createJunctionApronTexture({
        seed: 685,
        crosswalkSides: ['S'],
        redAsphalt: true,
        redBikeBorder: false,
        turnGuides: false,
      }),
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
  );
  j1Apron.rotation.x = -Math.PI / 2;
  j1Apron.position.set(n1X, 0.084, n1Z);
  j1Apron.receiveShadow = true;
  extRoadGroup.add(j1Apron);
  extRoadGroup.add(
    buildSongdoTrafficSignal(n1X - 6.8, n1Z - crossW * 0.5 - 1.2, 0, 'green', true),
    buildSongdoTrafficSignal(n1X + 6.8, n1Z + crossW * 0.5 + 1.2, Math.PI, 'red', true),
  );
  buildCorridorSegment({
    roadGroup: extRoadGroup,
    greeneryGroup: extGreeneryGroup,
    x0: n1X,
    z0: n1Z + crossW * 0.5,
    x1: 70.0,
    z1: 296.5,
    widthM: 9.0,
    swL: 2.5,
    swR: 2.5,
    walkMatL: grayWalkMat,
    walkMatR: grayWalkMat,
    texOptions: { seed: 3736, yellowMode: 'double', stopLines: [{ s: 4.5, laneHalf: 'neg' }] },
    lightStep: 24,
    treeStep: 13,
  });

  // Segment B: (68.5, 261.65) -> (-19.38, 262.56) along 307동 & 306동
  // Red school-zone anti-skid paving from s=0 to s=80 (terminating cleanly between 307동 and 306동)
  buildCorridorSegment({
    roadGroup: extRoadGroup,
    greeneryGroup: extGreeneryGroup,
    x0: n1X - 5.5,
    z0: n1Z,
    x1: n2X + 5.5,
    z1: n2Z,
    widthM: crossW,
    swL: 2.8,
    swR: 2.8,
    walkMatL: brickWalkMat,
    walkMatR: brickWalkMat,
    fenceL: { s0: 2.0, s1: 70.0, color: 0x3b2f2a },
    fenceR: { s0: 2.0, s1: 70.0, color: 0x3b2f2a },
    trimStartL: 1.5,
    trimEndL: 2.0,
    trimStartR: 1.5,
    trimEndR: 2.0,
    texOptions: {
      seed: 8402,
      yellowMode: 'double',
      yellowEdge: true,
      redZones: [{ s0: 0, s1: 70.0 }],
      roadText: '해돋이로84번길',
      roadTextPos: 0.42,
    },
    lightStep: 36,
    treeStep: 14,
  });
  extRoadGroup.add(buildSpeedBump(32.0, 262.0, crossW - 1.2, 0));

  // Node 2: 어울림/6단지 사이 T-junction (-19.38, 262.56) + SE stub along 228340942
  const j2Apron = new THREE.Mesh(
    new THREE.PlaneGeometry(12.0, crossW + 0.4),
    new THREE.MeshStandardMaterial({
      map: createJunctionApronTexture({
        seed: 1938,
        crosswalkSides: ['S'],
        redAsphalt: false,
        redBikeBorder: false,
        turnGuides: false,
      }),
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
  );
  j2Apron.rotation.x = -Math.PI / 2;
  j2Apron.position.set(n2X, 0.084, n2Z);
  j2Apron.receiveShadow = true;
  extRoadGroup.add(j2Apron);
  buildCorridorSegment({
    roadGroup: extRoadGroup,
    greeneryGroup: extGreeneryGroup,
    x0: n2X,
    z0: n2Z + crossW * 0.5,
    x1: -18.5,
    z1: 294.5,
    widthM: 9.0,
    swL: 2.4,
    swR: 2.4,
    walkMatL: grayWalkMat,
    walkMatR: grayWalkMat,
    texOptions: { seed: 2283, yellowMode: 'double', stopLines: [{ s: 4.5, laneHalf: 'neg' }] },
    lightStep: 24,
    treeStep: 13,
  });

  // Segment C: (-19.38, 262.56) -> (-172.71, 266.37) along 3단지 306/305동 & 6단지 610/609동
  buildCorridorSegment({
    roadGroup: extRoadGroup,
    greeneryGroup: extGreeneryGroup,
    x0: n2X - 5.5,
    z0: n2Z,
    x1: n3X + 5.5,
    z1: n3Z,
    widthM: crossW,
    swL: 2.8,
    swR: 2.8,
    walkMatL: brickWalkMat,
    walkMatR: grayWalkMat,
    trimStartL: 2.0,
    trimEndL: 2.5,
    trimStartR: 2.0,
    trimEndR: 2.5,
    texOptions: {
      seed: 8403,
      yellowMode: 'double',
      roadText: '해돋이로84번길',
      roadTextPos: 0.55,
      crosswalks: [{ s: 109.0, widthM: 4.6, color: '#eef2f6' }],
    },
    lightStep: 36,
    treeStep: 14,
  });
  extRoadGroup.add(buildSpeedBump(-120.0, 265.1, crossW - 1.2, 0));

  // Node 3: 하모니로35번길 T-junction (-172.71, 266.37)
  const j3Apron = new THREE.Mesh(
    new THREE.PlaneGeometry(12.0, crossW + 0.6),
    new THREE.MeshStandardMaterial({
      color: 0x363b42,
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
  );
  j3Apron.rotation.x = -Math.PI / 2;
  j3Apron.position.set(n3X, 0.084, n3Z);
  j3Apron.receiveShadow = true;
  extRoadGroup.add(j3Apron);

  // Segment D: (-172.71, 266.37) -> (-239.36, 268.55) approaching 해돋이로
  buildCorridorSegment({
    roadGroup: extRoadGroup,
    greeneryGroup: extGreeneryGroup,
    x0: n3X - 5.5,
    z0: n3Z,
    x1: n4X + 9.0,
    z1: n4Z,
    widthM: crossW,
    swL: 2.8,
    swR: 2.8,
    walkMatL: grayWalkMat,
    walkMatR: grayWalkMat,
    trimStartL: 2.5,
    trimEndL: 2.5,
    trimStartR: 2.5,
    trimEndR: 2.5,
    texOptions: {
      seed: 8404,
      yellowMode: 'double',
      stopLines: [{ s: 48.0, laneHalf: 'pos' }],
    },
    lightStep: 28,
    treeStep: 14,
  });
  void tJunction;
}

/**
 * Generates a warm reddish-brown Korean brick sidewalk paver texture (적갈색 보도블록).
 */
function createBrickSidewalkTexture(repeatX, repeatZ) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#8b5749';
  ctx.fillRect(0, 0, 128, 128);
  const colors = ['#9a6151', '#8e5748', '#a56b59', '#834f41'];
  const tile = 16;
  for (let y = 0; y < 128; y += tile) {
    const offset = ((y / tile) % 2) * (tile * 0.5);
    for (let x = -tile; x < 128; x += tile) {
      const idx = Math.abs(Math.floor(x / tile) + Math.floor(y / tile)) % colors.length;
      ctx.fillStyle = colors[idx];
      ctx.fillRect(x + offset + 1, y + 1, tile - 2, tile - 2);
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
 * Builds a trapezoidal horizontal mesh along +X from x=0 (width wStart) to x=len (width wEnd).
 */
function createTaperedQuadMesh(len, wStart, wEnd, material, y = 0.08, centerOffsetZ0 = 0, centerOffsetZ1 = 0) {
  const z0A = centerOffsetZ0 + wStart * 0.5;
  const z0B = centerOffsetZ0 - wStart * 0.5;
  const z1A = centerOffsetZ1 + wEnd * 0.5;
  const z1B = centerOffsetZ1 - wEnd * 0.5;

  const geo = new THREE.BufferGeometry();
  geo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [0, y, z0A, len, y, z1A, len, y, z1B, 0, y, z0B],
      3,
    ),
  );
  geo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Builds a raised tapered sidewalk slab along +X with curb top height.
 */
function createTaperedSidewalkBox(len, wStart, wEnd, curbH, material, sideSign, roadHalfStart, roadHalfEnd) {
  const z0In = sideSign * roadHalfStart;
  const z1In = sideSign * roadHalfEnd;
  const z0Out = sideSign * (roadHalfStart + wStart);
  const z1Out = sideSign * (roadHalfEnd + wEnd);

  const shape = new THREE.Shape();
  if (sideSign > 0) {
    shape.moveTo(0, -z0In);
    shape.lineTo(len, -z1In);
    shape.lineTo(len, -z1Out);
    shape.lineTo(0, -z0Out);
  } else {
    shape.moveTo(0, -z0Out);
    shape.lineTo(len, -z1Out);
    shape.lineTo(len, -z1In);
    shape.lineTo(0, -z0In);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, { depth: curbH, bevelEnabled: false });
  const mesh = new THREE.Mesh(geo, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.02;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Builds a silver single-arm or twin-arm Songdo curved streetlight pole.
 */
function buildSilverCurvedStreetlight(x, z, rotY = 0, twinArm = false, hasSpeed30 = false) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;

  const poleMat = new THREE.MeshStandardMaterial({ color: 0xa6aeb8, metalness: 0.68, roughness: 0.32 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfff7dc,
    emissive: 0xffe4a0,
    emissiveIntensity: 0.35,
    roughness: 0.25,
  });

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 8.2, 8), poleMat);
  pole.position.y = 4.1;
  pole.castShadow = true;
  g.add(pole);

  const dirs = twinArm ? [1, -1] : [1];
  for (const d of dirs) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 0.11), poleMat);
    arm.position.set(d * 1.15, 8.05, 0);
    arm.rotation.z = d * 0.14;
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.11, 0.32), lampMat);
    lamp.position.set(d * 2.25, 8.2, 0);
    g.add(arm, lamp);
  }

  if (hasSpeed30) {
    const sc = document.createElement('canvas');
    sc.width = 128;
    sc.height = 128;
    const ctx = sc.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(64, 64, 60, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(64, 64, 50, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 54px "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('30', 64, 66);
    const signTex = new THREE.CanvasTexture(sc);
    signTex.colorSpace = THREE.SRGBColorSpace;
    const signMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.05, 16),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 }),
    );
    signMesh.rotation.x = Math.PI / 2;
    signMesh.position.set(0, 3.2, 0.16);
    g.add(signMesh);
  }
  return g;
}

/**
 * Spot 1: Standalone reconstruction of 신송로 × 해돋이로56번길 / 신송로56번길 4-way intersection
 * (near 인천신송초, 신송중, 풍림4단지, 금호어울림) + Arched Concrete Pedestrian Eco-Bridge.
 * Verified against Kakao Map Skyview & Aug 2026 / Aug 2025 multi-angle Roadview.
 */
function buildShinsongSouthJunction(seJunction, tJunction, extRoadGroup, extGreeneryGroup) {
  const jx = 197.65;
  const jz = 527.7;
  const targetSouthX = 199.23;
  const targetSouthZ = 576.0;
  const yaw = Math.atan2(targetSouthX - jx, targetSouthZ - jz);

  const jGroup = new THREE.Group();
  jGroup.name = 'ShinsongSouthJunctionGroup';
  jGroup.position.set(jx, 0, jz);
  jGroup.rotation.y = yaw;
  extRoadGroup.add(jGroup);

  const jGreen = new THREE.Group();
  jGreen.name = 'ShinsongSouthJunctionGreenery';
  jGreen.position.set(jx, 0, jz);
  jGreen.rotation.y = yaw;
  extGreeneryGroup.add(jGreen);

  const mainW = tJunction.neRoad.carriagewayWidthM || 15.0; // 15.0m 신송로
  const halfMain = mainW * 0.5;
  const boxLenZ = 10.8;
  const halfBoxZ = boxLenZ * 0.5;
  const curbH = 0.16;
  const curbW = 0.24;
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xb6bcc2, roughness: 0.88 });
  const tactileMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.78 });
  const blockWalkMat = new THREE.MeshStandardMaterial({
    map: createSidewalkTexture(10, 2),
    roughness: 0.9,
  });

  // 1. Central 4-way Intersection Box with red anti-skid inner perimeter border along all 4 crosswalk edges
  const boxCanvas = document.createElement('canvas');
  boxCanvas.width = 512;
  boxCanvas.height = 512;
  const bCtx = boxCanvas.getContext('2d');
  bCtx.fillStyle = '#363b42';
  bCtx.fillRect(0, 0, 512, 512);
  const bRand = seededRandom(5277);
  for (let i = 0; i < 1600; i += 1) {
    bCtx.fillStyle = bRand() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.06)';
    bCtx.fillRect(bRand() * 512, bRand() * 512, 3, 3);
  }
  bCtx.fillStyle = '#993d3a';
  bCtx.fillRect(0, 0, 512, 24);
  bCtx.fillRect(0, 488, 512, 24);
  bCtx.fillRect(0, 0, 24, 512);
  bCtx.fillRect(488, 0, 24, 512);
  const boxTex = new THREE.CanvasTexture(boxCanvas);
  boxTex.colorSpace = THREE.SRGBColorSpace;
  boxTex.anisotropy = 8;

  const centerMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(mainW, boxLenZ),
    new THREE.MeshStandardMaterial({
      map: boxTex,
      roughness: 0.86,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
  );
  centerMesh.rotation.x = -Math.PI / 2;
  centerMesh.position.set(0, 0.083, 0);
  centerMesh.receiveShadow = true;
  jGroup.add(centerMesh);

  // 2. NW Crosswalk Apron (z = -10.5..-5.4) connecting seamlessly onto seExtLeg (zMax = 520.0 -> local -7.7)
  const nwZ0 = -10.4;
  const nwLen = halfBoxZ - Math.abs(nwZ0) < 0 ? Math.abs(nwZ0) - halfBoxZ : 5.0;
  const nwCwCanvas = document.createElement('canvas');
  nwCwCanvas.width = 512;
  nwCwCanvas.height = 256;
  const nwCtx = nwCwCanvas.getContext('2d');
  nwCtx.fillStyle = '#363b42';
  nwCtx.fillRect(0, 0, 512, 256);
  nwCtx.fillStyle = '#e5eaef';
  nwCtx.fillRect(6, 0, 8, 256);
  nwCtx.fillRect(498, 0, 8, 256);
  nwCtx.fillStyle = '#f2be22';
  const nwBars = 11;
  const nwSlot = (512 - 28) / nwBars;
  for (let i = 0; i < nwBars; i += 1) {
    nwCtx.fillRect(14 + i * nwSlot + nwSlot * 0.18, 24, nwSlot * 0.64, 214);
  }
  nwCtx.fillStyle = '#eef2f6';
  nwCtx.fillRect(12, 6, 488, 12);
  const nwCwTex = new THREE.CanvasTexture(nwCwCanvas);
  nwCwTex.colorSpace = THREE.SRGBColorSpace;

  const nwCwMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(mainW, nwLen),
    new THREE.MeshStandardMaterial({
      map: nwCwTex,
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
  );
  nwCwMesh.rotation.x = -Math.PI / 2;
  nwCwMesh.position.set(0, 0.084, -halfBoxZ - nwLen * 0.5);
  nwCwMesh.receiveShadow = true;
  jGroup.add(nwCwMesh);

  // 3. SE Leg of 신송로 (z = +5.4 .. +48.3, 42.9m long, meeting OSM 신송로 flush at z = 576.0)
  const seSouthLen = Math.hypot(targetSouthX - jx, targetSouthZ - jz) - halfBoxZ;
  const seSouthCanvas = document.createElement('canvas');
  seSouthCanvas.width = 2048;
  seSouthCanvas.height = 256;
  const sCtx = seSouthCanvas.getContext('2d');
  const toPxX = (zOff) => (zOff / seSouthLen) * 2048;
  const toPxW = (wM) => (wM / seSouthLen) * 2048;

  sCtx.fillStyle = '#363b42';
  sCtx.fillRect(0, 0, 2048, 256);
  const sRand = seededRandom(5290);
  for (let i = 0; i < 3200; i += 1) {
    sCtx.fillStyle = sRand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
    sCtx.fillRect(sRand() * 2048, sRand() * 256, 3, 2);
  }

  // Transverse red anti-skid slow-zone bars across approach (step_32_shot_1.png)
  sCtx.fillStyle = '#923d3a';
  for (let zOff = 13.5; zOff <= 31.5; zOff += 3.0) {
    sCtx.fillRect(toPxX(zOff), 8, toPxW(1.2), 240);
  }

  // Large white "어린이" & red-ringed "30" pavement markings
  sCtx.save();
  sCtx.fillStyle = 'rgba(242, 246, 250, 0.9)';
  sCtx.font = 'bold 26px "Malgun Gothic", sans-serif';
  sCtx.textAlign = 'center';
  sCtx.textBaseline = 'middle';
  const textX = toPxX(19.0);
  sCtx.fillText('어린이', textX, 66);
  sCtx.fillText('어린이', textX, 190);
  const badgeX = toPxX(28.0);
  for (const cy of [70, 186]) {
    sCtx.fillStyle = '#ffffff';
    sCtx.beginPath();
    sCtx.ellipse(badgeX, cy, 18, 13, 0, 0, Math.PI * 2);
    sCtx.fill();
    sCtx.strokeStyle = '#dc2626';
    sCtx.lineWidth = 4;
    sCtx.stroke();
    sCtx.fillStyle = '#111827';
    sCtx.font = 'bold 14px "Malgun Gothic", sans-serif';
    sCtx.fillText('30', badgeX, cy + 1);
  }
  sCtx.restore();

  // Outer white edge lines + 5-lane approach (3 NW-bound + 2 SE-bound) dashed lane lines
  sCtx.fillStyle = '#e5eaef';
  sCtx.fillRect(0, 5, 2048, 3.5);
  sCtx.fillRect(0, 247.5, 2048, 3.5);
  sCtx.fillStyle = '#dde4eb';
  for (const ly of [56, 102, 194]) {
    for (let px = toPxX(7.5); px < 2048; px += 82) {
      sCtx.fillRect(px, ly - 1.5, 36, 3);
    }
  }

  // Double yellow solid centerline (shifted slightly right of 3-lane approach, centered further SE)
  sCtx.fillStyle = '#f0b41d';
  const cwEndPx = toPxX(5.2);
  sCtx.fillRect(cwEndPx, 144, 2048 - cwEndPx, 2.8);
  sCtx.fillRect(cwEndPx, 151, 2048 - cwEndPx, 2.8);

  // Yellow zebra crosswalk at zOff = 0..4.8 + white stop line on NW-bound approach
  sCtx.fillStyle = '#f2be22';
  const sBars = 11;
  const sSlot = (256 - 16) / sBars;
  for (let i = 0; i < sBars; i += 1) {
    sCtx.fillRect(toPxX(0.3), 8 + i * sSlot + sSlot * 0.18, toPxW(4.6), sSlot * 0.64);
  }
  sCtx.fillStyle = '#eef2f6';
  sCtx.fillRect(toPxX(7.2), 6, 5, 134);

  const seSouthTex = new THREE.CanvasTexture(seSouthCanvas);
  seSouthTex.colorSpace = THREE.SRGBColorSpace;
  seSouthTex.anisotropy = 8;

  const seSouthMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(seSouthLen, mainW),
    new THREE.MeshStandardMaterial({
      map: seSouthTex,
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  seSouthMesh.rotation.order = 'YXZ';
  seSouthMesh.rotation.x = -Math.PI / 2;
  seSouthMesh.rotation.y = -Math.PI / 2;
  seSouthMesh.position.set(0, 0.08, halfBoxZ + seSouthLen * 0.5);
  seSouthMesh.receiveShadow = true;
  jGroup.add(seSouthMesh);

  // SE Leg curbs & light-gray block sidewalks (z = +5.4 .. +48.3)
  const walkW = 3.5 - curbW;
  for (const sSign of [-1, 1]) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(curbW, curbH, seSouthLen), curbMat);
    curb.position.set(sSign * (halfMain + curbW * 0.5), curbH * 0.5 + 0.02, halfBoxZ + seSouthLen * 0.5);
    const walk = new THREE.Mesh(new THREE.BoxGeometry(walkW, curbH, seSouthLen), blockWalkMat);
    walk.position.set(sSign * (halfMain + curbW + walkW * 0.5), curbH * 0.5 + 0.02, halfBoxZ + seSouthLen * 0.5);
    walk.receiveShadow = true;
    jGroup.add(curb, walk);
  }

  // Dark-gray 2-rail safety guardrail & bicycle parking racks along SW sidewalk (step_32_shot_1.png)
  jGroup.add(
    buildSafetyFence({
      x1: -(halfMain + 0.28),
      z1: halfBoxZ + 6.5,
      x2: -(halfMain + 0.28),
      z2: halfBoxZ + seSouthLen - 2.0,
      color: 0x2a3038,
      isSchoolZone: false,
    }),
  );
  const rackMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6, roughness: 0.35 });
  for (let rz = 32; rz <= 44; rz += 1.6) {
    const rack = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.035, 6, 12, Math.PI), rackMat);
    rack.position.set(-(halfMain + 2.4), 0.18, rz);
    jGroup.add(rack);
  }

  // 4. Arched Concrete Pedestrian Eco-Bridge (신송로 생태보도육교 at z = +39.0, step_32_shot_1.png)
  const bridgeZ = 39.0;
  const bridgeW = 8.8;
  const bridgeSpan = 42.0; // -21 to +21 across carriageway & sidewalks
  const archShape = new THREE.Shape();
  archShape.moveTo(-bridgeSpan * 0.5, 0.18);
  archShape.lineTo(-bridgeSpan * 0.5, 4.6);
  archShape.quadraticCurveTo(0, 8.6, bridgeSpan * 0.5, 4.6);
  archShape.lineTo(bridgeSpan * 0.5, 0.18);
  archShape.lineTo(14.5, 0.18);
  archShape.quadraticCurveTo(0, 10.1, -14.5, 0.18);
  archShape.closePath();

  const archGeo = new THREE.ExtrudeGeometry(archShape, { depth: bridgeW, bevelEnabled: false, curveSegments: 24 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xb8b5ae, roughness: 0.88 });
  const bridgeMesh = new THREE.Mesh(archGeo, concreteMat);
  bridgeMesh.position.set(0, 0, bridgeZ - bridgeW * 0.5);
  bridgeMesh.castShadow = true;
  bridgeMesh.receiveShadow = true;
  jGroup.add(bridgeMesh);

  // Eco-bridge curved green top turf & dark steel guardrails
  const turfCurve = [];
  for (let i = 0; i <= 16; i += 1) {
    const t = i / 16;
    const x = -bridgeSpan * 0.5 + bridgeSpan * t;
    const y = (1 - t) * (1 - t) * 4.6 + 2 * (1 - t) * t * 8.6 + t * t * 4.6;
    turfCurve.push({ x, y });
  }
  const railMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.45, roughness: 0.5 });
  const turfMat = new THREE.MeshStandardMaterial({ color: 0x3b6938, roughness: 0.94 });
  for (let i = 0; i < turfCurve.length - 1; i += 1) {
    const a = turfCurve[i];
    const b = turfCurve[i + 1];
    const segL = Math.hypot(b.x - a.x, b.y - a.y);
    const tilt = Math.atan2(b.y - a.y, b.x - a.x);
    const turfSeg = new THREE.Mesh(new THREE.BoxGeometry(segL + 0.1, 0.18, bridgeW - 1.4), turfMat);
    turfSeg.position.set((a.x + b.x) * 0.5, (a.y + b.y) * 0.5 - 0.12, bridgeZ);
    turfSeg.rotation.z = tilt;
    jGroup.add(turfSeg);

    for (const rzOff of [-bridgeW * 0.5 + 0.25, bridgeW * 0.5 - 0.25]) {
      const railSeg = new THREE.Mesh(new THREE.BoxGeometry(segL + 0.05, 0.95, 0.08), railMat);
      railSeg.position.set((a.x + b.x) * 0.5, (a.y + b.y) * 0.5 + 0.45, bridgeZ + rzOff);
      railSeg.rotation.z = tilt;
      jGroup.add(railSeg);
    }
  }

  // "5.0m" circular clearance signs on NW & SE faces of eco-bridge
  const clCanvas = document.createElement('canvas');
  clCanvas.width = 128;
  clCanvas.height = 128;
  const clCtx = clCanvas.getContext('2d');
  clCtx.fillStyle = '#ffffff';
  clCtx.beginPath();
  clCtx.arc(64, 64, 58, 0, Math.PI * 2);
  clCtx.fill();
  clCtx.strokeStyle = '#dc2626';
  clCtx.lineWidth = 12;
  clCtx.stroke();
  clCtx.fillStyle = '#111827';
  clCtx.font = 'bold 40px "Malgun Gothic", sans-serif';
  clCtx.textAlign = 'center';
  clCtx.textBaseline = 'middle';
  clCtx.fillText('5.0m', 64, 66);
  const clTex = new THREE.CanvasTexture(clCanvas);
  clTex.colorSpace = THREE.SRGBColorSpace;
  const clMat = new THREE.MeshStandardMaterial({ map: clTex, roughness: 0.45 });
  for (const faceZ of [bridgeZ - bridgeW * 0.5 - 0.05, bridgeZ + bridgeW * 0.5 + 0.05]) {
    const sign = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.06, 16), clMat);
    sign.rotation.x = Math.PI / 2;
    sign.position.set(0, 5.75, faceZ);
    jGroup.add(sign);
  }

  // 5. SW Leg (해돋이로56번길, from (-7.5, 0) to (-27.2, 0.8), tapering 10.0m -> 8.0m)
  const buildCrossApproachLeg = (isWest) => {
    const startX = isWest ? -halfMain : halfMain;
    const endX = isWest ? -27.2 : 30.8;
    const endZ = isWest ? 0.55 : -0.45;
    const dx = endX - startX;
    const dz = endZ;
    const len = Math.hypot(dx, dz);
    const rotY = -Math.atan2(dz, dx);

    const wStart = isWest ? 10.0 : 10.4;
    const wEnd = 8.0;
    const walkStart = 2.6;
    const walkEnd = 1.9;

    const texC = document.createElement('canvas');
    texC.width = 1024;
    texC.height = 256;
    const cCtx = texC.getContext('2d');
    cCtx.fillStyle = '#363b42';
    cCtx.fillRect(0, 0, 1024, 256);

    const cwPx = (4.6 / len) * 1024;
    const stopPx = (6.8 / len) * 1024;

    if (!isWest) {
      // NE leg (신송로56번길): 2 SW-bound approach lanes in full red anti-skid + 1 NE-bound departure lane (step_93_shot_1.png, step_18_shot_1.png)
      cCtx.fillStyle = '#923d3a';
      cCtx.fillRect(cwPx, 8, 1024 - cwPx, 152);
      cCtx.fillStyle = 'rgba(242, 246, 250, 0.9)';
      cCtx.font = 'bold 20px "Malgun Gothic", sans-serif';
      cCtx.textAlign = 'center';
      cCtx.textBaseline = 'middle';
      cCtx.fillText('어린이 보호구역  천천히', 580, 84);
      cCtx.strokeStyle = 'rgba(242, 246, 250, 0.88)';
      cCtx.lineWidth = 3;
      for (const dxP of [380, 790]) {
        cCtx.beginPath();
        cCtx.moveTo(dxP - 20, 48);
        cCtx.lineTo(dxP, 34);
        cCtx.lineTo(dxP + 20, 48);
        cCtx.lineTo(dxP, 62);
        cCtx.closePath();
        cCtx.stroke();
      }
      // Dashed lane line between the 2 SW-bound lanes
      cCtx.fillStyle = '#dde4eb';
      for (let px = cwPx + 20; px < 1024; px += 64) {
        cCtx.fillRect(px, 84, 28, 3);
      }
    } else {
      // SW leg (해돋이로56번길): 2 lanes with white "어린이 보호구역 천천히" (step_49_shot_2.png)
      cCtx.fillStyle = 'rgba(242, 246, 250, 0.88)';
      cCtx.font = 'bold 18px "Malgun Gothic", sans-serif';
      cCtx.textAlign = 'center';
      cCtx.textBaseline = 'middle';
      cCtx.fillText('어린이보호구역 천천히', 560, 68);
      cCtx.fillText('어린이보호구역 천천히', 560, 188);
    }

    // White edge lines + double yellow solid centerline + yellow crosswalk + stop line
    cCtx.fillStyle = '#e5eaef';
    cCtx.fillRect(0, 5, 1024, 3.5);
    cCtx.fillRect(0, 247.5, 1024, 3.5);

    const medY = isWest ? 128 : 162;
    cCtx.fillStyle = '#f0b41d';
    cCtx.fillRect(cwPx, medY - 4.5, 1024 - cwPx, 2.5);
    cCtx.fillRect(cwPx, medY + 2, 1024 - cwPx, 2.5);

    cCtx.fillStyle = '#f2be22';
    const bars = 10;
    const slot = (256 - 16) / bars;
    for (let i = 0; i < bars; i += 1) {
      cCtx.fillRect(8, 8 + i * slot + slot * 0.18, cwPx - 12, slot * 0.64);
    }
    cCtx.fillStyle = '#eef2f6';
    if (isWest) {
      cCtx.fillRect(stopPx, 128, 5, 120);
    } else {
      cCtx.fillRect(stopPx, 8, 5, medY - 12);
    }

    const legTex = new THREE.CanvasTexture(texC);
    legTex.colorSpace = THREE.SRGBColorSpace;
    legTex.anisotropy = 8;

    const fGroup = new THREE.Group();
    fGroup.position.set(startX, 0, 0);
    fGroup.rotation.y = rotY;
    jGroup.add(fGroup);

    const roadMesh = createTaperedQuadMesh(
      len,
      wStart,
      wEnd,
      new THREE.MeshStandardMaterial({
        map: legTex,
        roughness: 0.85,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
      0.08,
    );
    fGroup.add(roadMesh);

    for (const sSign of [-1, 1]) {
      fGroup.add(
        createTaperedSidewalkBox(
          len,
          walkStart,
          walkEnd,
          curbH,
          blockWalkMat,
          sSign,
          wStart * 0.5,
          wEnd * 0.5,
        ),
      );
      const curbZ0 = sSign * (wStart * 0.5 + curbW * 0.5);
      const curbZ1 = sSign * (wEnd * 0.5 + curbW * 0.5);
      const cLen = Math.hypot(len, curbZ1 - curbZ0);
      const curbMesh = new THREE.Mesh(new THREE.BoxGeometry(cLen, curbH, curbW), curbMat);
      curbMesh.position.set(len * 0.5, curbH * 0.5 + 0.02, (curbZ0 + curbZ1) * 0.5);
      curbMesh.rotation.y = -Math.atan2(curbZ1 - curbZ0, len);
      fGroup.add(curbMesh);
    }

    if (isWest) {
      // Terracotta bike path strip on SE sidewalk (sideSign = +1) + dark-gray guardrails on both sides
      const bikeMesh = createTaperedQuadMesh(
        len,
        1.1,
        0.95,
        new THREE.MeshStandardMaterial({ color: 0x8e4a44, roughness: 0.88 }),
        curbH + 0.024,
        wStart * 0.5 + 0.9,
        wEnd * 0.5 + 0.8,
      );
      fGroup.add(bikeMesh);
      fGroup.add(
        buildSafetyFence({ x1: 4.5, z1: -(wStart * 0.5 + 0.25), x2: len - 1, z2: -(wEnd * 0.5 + 0.25), color: 0x2a3038 }),
        buildSafetyFence({ x1: 4.5, z1: +(wStart * 0.5 + 0.25), x2: len - 1, z2: +(wEnd * 0.5 + 0.25), color: 0x2a3038 }),
      );

      // Yellow overhead School Zone gantry (step_49_shot_2.png)
      const gantryX = 11.2;
      const gPoleMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.6, roughness: 0.38 });
      for (const gz of [-5.2, 5.2]) {
        const gp = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 5.6, 8), gPoleMat);
        gp.position.set(gantryX, 2.8, gz);
        gp.castShadow = true;
        fGroup.add(gp);
      }
      const gBeam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 10.6), gPoleMat);
      gBeam.position.set(gantryX, 5.45, 0);
      const gc = document.createElement('canvas');
      gc.width = 512;
      gc.height = 128;
      const gCtx = gc.getContext('2d');
      gCtx.fillStyle = '#facc15';
      gCtx.fillRect(0, 0, 512, 128);
      gCtx.strokeStyle = '#1e293b';
      gCtx.lineWidth = 6;
      gCtx.strokeRect(4, 4, 504, 120);
      gCtx.fillStyle = '#111827';
      gCtx.font = 'bold 34px "Malgun Gothic", sans-serif';
      gCtx.textAlign = 'center';
      gCtx.fillText('어린이보호구역', 256, 52);
      gCtx.font = 'bold 26px "Malgun Gothic", sans-serif';
      gCtx.fillText('SCHOOL ZONE  30', 256, 98);
      const gTex = new THREE.CanvasTexture(gc);
      gTex.colorSpace = THREE.SRGBColorSpace;
      const gSign = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 1.35, 5.2),
        new THREE.MeshStandardMaterial({ map: gTex, roughness: 0.45 }),
      );
      gSign.position.set(gantryX, 5.45, 0);
      fGroup.add(gBeam, gSign);
    } else {
      // White ornamental apartment fence along NW (411동) side of NE leg (step_93_shot_1.png)
      fGroup.add(
        buildSafetyFence({
          x1: 5.5,
          z1: -(wStart * 0.5 + 2.3),
          x2: len - 1.0,
          z2: -(wEnd * 0.5 + 1.7),
          color: 0xe2e8f0,
          isSchoolZone: false,
        }),
      );
    }
  };

  buildCrossApproachLeg(true);
  buildCrossApproachLeg(false);

  // 6. Yellow tactile paving blocks at all 4 crosswalk corners + corner sidewalk pads
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(3.5, curbH, 3.5), blockWalkMat);
      pad.position.set(sx * (halfMain + 1.75), curbH * 0.5 + 0.02, sz * (halfBoxZ + 1.75));
      pad.receiveShadow = true;
      jGroup.add(pad);

      const tac = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.55), tactileMat);
      tac.rotation.x = -Math.PI / 2;
      tac.position.set(sx * (halfMain + 0.7), curbH + 0.024, sz * (halfBoxZ + 1.2));
      jGroup.add(tac);
    }
  }

  // 7. Four Yellow Cantilever Traffic Signals, Red Shade Parasol & Silver Twin-Arm Streetlights
  const sigCorners = [
    { x: -halfMain - 1.1, z: -halfBoxZ - 1.1, rotY: 0, active: 'green' },
    { x: -halfMain - 1.1, z: +halfBoxZ + 1.1, rotY: Math.PI * 0.5, active: 'red' },
    { x: +halfMain + 1.1, z: +halfBoxZ + 1.1, rotY: Math.PI, active: 'green' },
    { x: +halfMain + 1.1, z: -halfBoxZ - 1.1, rotY: -Math.PI * 0.5, active: 'red' },
  ];
  for (const sc of sigCorners) {
    jGroup.add(buildSongdoTrafficSignal(sc.x, sc.z, sc.rotY, sc.active));
  }

  // Red pedestrian shade parasol at NW corner (step_49_shot_1.png, step_49_shot_2.png)
  const parasol = buildShadeParasol(-halfMain - 2.6, -halfBoxZ - 2.6);
  parasol.children.forEach((ch) => {
    if (ch.geometry && ch.geometry.type === 'ConeGeometry') {
      ch.material = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.78 });
    }
  });
  jGroup.add(parasol);

  // Silver twin-arm streetlights at NE & SW corners
  jGroup.add(
    buildSilverCurvedStreetlight(+halfMain + 1.6, -halfBoxZ - 2.2, Math.PI * 0.25, true, true),
    buildSilverCurvedStreetlight(-halfMain - 1.6, +halfBoxZ + 2.2, -Math.PI * 0.75, true, false),
  );
}

/**
 * Spot 2: Standalone reconstruction of 해돋이로84번길(신송로82번길) × 신송로118번길/56번길 East T-Junction
 * at pLocal (419.0, 248.2), aligned to the -6.54 deg perimeter road axis.
 * Verified against Kakao Map Skyview & Aug 2026 multi-angle Roadview:
 * - 2-lane undivided streets (8.0m perimeter road + 9.5m 신송로82번길)
 * - 3 white zebra crosswalks + white stop lines + single yellow centerline (NW/SE)
 * - Unsignalized (no traffic signals), no curb guardrails
 * - Reddish-brown brick sidewalks on apartment sides, light-gray pavers + granite park steps on east park side
 */
function buildEastPerimeterTJunction(seJunction, extRoadGroup, extGreeneryGroup) {
  const tx = 419.0;
  const tz = 248.2;
  const yaw = Math.atan2(-30.4, 265.9); // Exact NW->SE direction of 신송로118번길 & 신송로56번길 (-6.54 deg)

  const tGroup = new THREE.Group();
  tGroup.name = 'EastPerimeterTJunctionGroup';
  tGroup.position.set(tx, 0, tz);
  tGroup.rotation.y = yaw;
  extRoadGroup.add(tGroup);

  const roadW = 8.0;
  const halfW = roadW * 0.5;
  const segLen = 44.0; // s = -22 .. +22
  const curbH = 0.12;
  const curbW = 0.22;
  const walkW = 1.9 - curbW;

  // 1. NW-SE Perimeter Road Texture (clean T-junction + 2 white crosswalks + stop lines + single yellow centerline + arrows)
  const wPx = 1024;
  const hPx = 256;
  const c = document.createElement('canvas');
  c.width = wPx;
  c.height = hPx;
  const ctx = c.getContext('2d');
  const toPxX = (s) => ((s + segLen * 0.5) / segLen) * wPx;
  const toPxW = (m) => (m / segLen) * wPx;

  ctx.fillStyle = '#3a3f47';
  ctx.fillRect(0, 0, wPx, hPx);
  const rand = seededRandom(4190);
  for (let i = 0; i < 1600; i += 1) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(rand() * wPx, rand() * hPx, 3, 2);
  }

  // White edge lines (skip SW mouth on left edge hPx-8.5 where neLeg enters at s=-4.8..+4.8)
  ctx.fillStyle = '#e5eaef';
  ctx.fillRect(0, 5, wPx, 3.5);
  const mouthStartPx = toPxX(-5.2);
  const mouthEndPx = toPxX(+5.2);
  ctx.fillRect(0, hPx - 8.5, mouthStartPx, 3.5);
  ctx.fillRect(mouthEndPx, hPx - 8.5, wPx - mouthEndPx, 3.5);

  // Single yellow solid centerline outside junction/crosswalks
  ctx.fillStyle = '#f0b41d';
  const nwStopPx = toPxX(-11.2);
  const seStopPx = toPxX(+11.2);
  ctx.fillRect(0, hPx * 0.5 - 2, nwStopPx, 4);
  ctx.fillRect(seStopPx, hPx * 0.5 - 2, wPx - seStopPx, 4);

  // White zebra crosswalks at s = -7.8 (NW) and s = +7.8 (SE) + white stop lines
  for (const [cwS, stopS, appDir] of [
    [-7.8, -11.4, -1],
    [+7.8, +11.4, +1],
  ]) {
    const cwLeft = toPxX(cwS - 2.0);
    const cwPx = toPxW(4.0);
    ctx.fillStyle = '#eef2f6';
    const bars = 9;
    const slot = (hPx - 16) / bars;
    for (let i = 0; i < bars; i += 1) {
      ctx.fillRect(cwLeft, 8 + i * slot + slot * 0.18, cwPx, slot * 0.64);
    }
    const sPx = toPxX(stopS);
    if (appDir < 0) {
      ctx.fillRect(sPx, hPx * 0.5 + 4, 4, hPx * 0.5 - 10);
    } else {
      ctx.fillRect(sPx, 6, 4, hPx * 0.5 - 10);
    }

    // White straight directional arrow before stop line
    const ax = toPxX(stopS + appDir * 4.5);
    const ay = appDir < 0 ? hPx * 0.75 : hPx * 0.25;
    ctx.fillStyle = 'rgba(240, 244, 248, 0.88)';
    ctx.fillRect(ax - 12, ay - 2, 24, 4);
    ctx.beginPath();
    if (appDir < 0) {
      ctx.moveTo(ax + 16, ay);
      ctx.lineTo(ax + 6, ay - 7);
      c.getContext('2d').lineTo(ax + 6, ay + 7);
    } else {
      ctx.moveTo(ax - 16, ay);
      ctx.lineTo(ax - 6, ay - 7);
      ctx.lineTo(ax - 6, ay + 7);
    }
    ctx.closePath();
    ctx.fill();
  }

  const roadTex = new THREE.CanvasTexture(c);
  roadTex.colorSpace = THREE.SRGBColorSpace;
  roadTex.anisotropy = 8;

  const roadMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(segLen, roadW),
    new THREE.MeshStandardMaterial({
      map: roadTex,
      roughness: 0.86,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  roadMesh.rotation.order = 'YXZ';
  roadMesh.rotation.x = -Math.PI / 2;
  roadMesh.rotation.y = -Math.PI / 2;
  roadMesh.position.set(0, 0.08, 0);
  roadMesh.receiveShadow = true;
  tGroup.add(roadMesh);

  // SW connector apron sealing neLeg (ending at 414.5, 248.2 -> local x = -4.5) seamlessly into x = -4.0
  const apronPatch = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, seJunction.crossRoadWidthM || 9.5),
    new THREE.MeshStandardMaterial({
      color: 0x3a3f47,
      roughness: 0.86,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  apronPatch.rotation.x = -Math.PI / 2;
  apronPatch.position.set(-4.6, 0.079, 0);
  apronPatch.receiveShadow = true;
  tGroup.add(apronPatch);

  // 2. Curbs, Brick Sidewalks (West/Apartment side), Park Sidewalk & Granite Steps (East/새아침공원 side)
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xb2b8bf, roughness: 0.88 });
  const parkWalkMat = new THREE.MeshStandardMaterial({
    map: createSidewalkTexture(14, 2),
    roughness: 0.9,
  });
  const brickWalkMat = new THREE.MeshStandardMaterial({
    map: createBrickSidewalkTexture(10, 2),
    roughness: 0.9,
  });
  const tactileMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.78 });

  // East (Park) continuous curb + sidewalk
  const eastCurb = new THREE.Mesh(new THREE.BoxGeometry(curbW, curbH, segLen), curbMat);
  eastCurb.position.set(halfW + curbW * 0.5, curbH * 0.5 + 0.02, 0);
  const eastWalk = new THREE.Mesh(new THREE.BoxGeometry(walkW + 0.6, curbH, segLen), parkWalkMat);
  eastWalk.position.set(halfW + curbW + (walkW + 0.6) * 0.5, curbH * 0.5 + 0.02, 0);
  eastWalk.receiveShadow = true;
  tGroup.add(eastCurb, eastWalk);

  // Wide granite steps ascending east into 새아침공원 (step_63.png)
  const stepMat = new THREE.MeshStandardMaterial({ color: 0xc2c6cc, roughness: 0.82 });
  for (let st = 0; st < 5; st += 1) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.18, 9.5), stepMat);
    step.position.set(halfW + curbW + walkW + 0.75 + st * 0.55, 0.18 + st * 0.16, 15.5);
    step.castShadow = true;
    step.receiveShadow = true;
    tGroup.add(step);
  }

  // West (Apartment) curbs & reddish-brown brick sidewalks split cleanly clear of neLeg's sidewalks (-7.75..+7.75)
  for (const [s0, s1] of [
    [-22.0, -7.75],
    [+7.75, +22.0],
  ]) {
    const sLen = s1 - s0;
    const sMid = (s0 + s1) * 0.5;
    const wCurb = new THREE.Mesh(new THREE.BoxGeometry(curbW, curbH, sLen), curbMat);
    wCurb.position.set(-halfW - curbW * 0.5, curbH * 0.5 + 0.02, sMid);
    const wWalk = new THREE.Mesh(new THREE.BoxGeometry(walkW, curbH, sLen), brickWalkMat);
    wWalk.position.set(-halfW - curbW - walkW * 0.5, curbH * 0.5 + 0.02, sMid);
    wWalk.receiveShadow = true;
    tGroup.add(wCurb, wWalk);
  }
  // Short corner curb returns bridging Spot 2 west curb (-4.0) to neLeg's curb ends (-4.5) at s = ±4.87
  for (const sSign of [-1, 1]) {
    const cornerCurb = new THREE.Mesh(new THREE.BoxGeometry(0.8, curbH, curbW), curbMat);
    cornerCurb.position.set(-halfW - 0.35, curbH * 0.5 + 0.02, sSign * 4.87);
    const cornerPad = new THREE.Mesh(new THREE.BoxGeometry(1.7, curbH, 2.75), brickWalkMat);
    cornerPad.position.set(-halfW - 0.9, curbH * 0.5 + 0.02, sSign * (4.99 + 1.38));
    cornerPad.receiveShadow = true;
    tGroup.add(cornerCurb, cornerPad);
  }

  // Yellow tactile paving strips at all 3 crosswalk curb ramps
  for (const [txP, tzP, rot] of [
    [halfW + 0.55, -7.8, Math.PI / 2],
    [halfW + 0.55, +7.8, Math.PI / 2],
    [-halfW - 0.55, -7.8, Math.PI / 2],
    [-halfW - 0.55, +7.8, Math.PI / 2],
    [-halfW - 1.6, -5.6, 0],
    [-halfW - 1.6, +5.6, 0],
  ]) {
    const tac = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.45), tactileMat);
    tac.rotation.order = 'YXZ';
    tac.rotation.x = -Math.PI / 2;
    tac.rotation.y = rot;
    tac.position.set(txP, curbH + 0.024, tzP);
    tGroup.add(tac);
  }

  // 3. Silver single-arm curved streetlights + circular "30" sign on park-side pole (step_65_shot_2.png, step_63.png)
  tGroup.add(
    buildSilverCurvedStreetlight(+halfW + 0.65, -11.5, Math.PI, false, true),
    buildSilverCurvedStreetlight(+halfW + 0.65, +11.5, Math.PI, false, false),
  );
  void extGreeneryGroup;
}

/**
 * Helper: renders a smooth curved 2-lane road polyline with circular node caps at vertices
 * so bends have zero corner gaps or wedge cracks.
 */
function buildCurvedPolylineRoad({
  roadGroup,
  greeneryGroup,
  points,
  widthM = 8.0,
  swL = 2.4,
  swR = 2.0,
  walkMatL,
  walkMatR,
  yellowMode = 'single',
  yellowEdge = true,
  seedBase = 5000,
  lightStep = 36,
  treeStep = 18,
  extendStart = 0,
  extendEnd = 0,
}) {
  const capMat = new THREE.MeshStandardMaterial({
    color: 0x363b42,
    roughness: 0.85,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  for (let i = 0; i < points.length - 1; i += 1) {
    const [x0, z0] = points[i];
    const [x1, z1] = points[i + 1];
    buildCorridorSegment({
      roadGroup,
      greeneryGroup,
      x0,
      z0,
      x1,
      z1,
      widthM,
      swL,
      swR,
      walkMatL,
      walkMatR,
      texOptions: {
        seed: seedBase + i * 7,
        yellowMode,
        yellowEdge,
      },
      lightStep: Math.hypot(x1 - x0, z1 - z0) >= 24 ? lightStep : 0,
      treeStep: Math.hypot(x1 - x0, z1 - z0) >= 22 ? treeStep : 0,
      extendStart: i === 0 ? extendStart : 0.9,
      extendEnd: i === points.length - 2 ? extendEnd : 0.9,
    });
    if (i > 0) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(widthM * 0.5, widthM * 0.5, 0.02, 16), capMat);
      cap.position.set(x0, 0.072, z0);
      cap.receiveShadow = true;
      roadGroup.add(cap);
    }
  }
}

/**
 * Spot 1 (2027-01-02): Standalone reconstruction of:
 * - 송도프라자 north loop 신송로 (202.9, -187.3) -> (329.6, -90.9)
 * - 신송로 × 신송로118번길 3-way T-junction (329.6, -90.9) with 2 white crosswalks (NW & SW)
 * - 신송로118번길 NE/E curve around 풍림아이원 1단지 (329.6, -90.9) -> (421.5, 226.4)
 */
function buildNorthEastRingRoad(extRoadGroup, extGreeneryGroup) {
  const brickWalkMat = new THREE.MeshStandardMaterial({ map: createBrickSidewalkTexture(8, 2), roughness: 0.9 });
  const grayWalkMat = new THREE.MeshStandardMaterial({ map: createSidewalkTexture(8, 2), roughness: 0.9 });

  // Green ground fill eliminating the black triangle behind 송도프라자 & 1단지 NE curve gap
  if (extGreeneryGroup) {
    extGreeneryGroup.add(
      buildGreenVergePolygon([[200, -192], [338, -192], [338, -86], [200, -86]], 0.012, 0x455c42),
      buildGreenVergePolygon([[326, -100], [458, -100], [458, 236], [326, 236]], 0.012, 0x455c42),
    );
  }

  // 1. 송도프라자 north loop (신송로, 2-lane double yellow solid, no guardrails)
  buildCurvedPolylineRoad({
    roadGroup: extRoadGroup,
    greeneryGroup: extGreeneryGroup,
    points: [
      [202.9, -187.3],
      [276.1, -183.4],
      [292.2, -176.0],
      [302.8, -169.2],
      [312.8, -159.4],
      [323.6, -144.0],
      [327.7, -124.9],
      [327.8, -108.1],
      [329.6, -90.9],
    ],
    widthM: 8.4,
    swL: 2.4, // park side (brick)
    swR: 2.0, // AAA009 plaza side (gray)
    walkMatL: brickWalkMat,
    walkMatR: grayWalkMat,
    yellowMode: 'double',
    yellowEdge: true,
    seedBase: 6100,
    lightStep: 36,
    treeStep: 18,
    extendStart: 2.0,
    extendEnd: 0,
  });

  // 2. 신송로 × 신송로118번길 3-way T-junction at (329.6, -90.9)
  // Kakao Aug 2026 Roadview: white zebra crosswalks on NW & SW legs only (no crosswalk on NE park curve)
  const jApron = new THREE.Mesh(
    new THREE.PlaneGeometry(13.0, 12.0),
    new THREE.MeshStandardMaterial({
      map: createJunctionApronTexture({
        seed: 3296,
        crosswalkSides: ['N', 'W'],
        redBikeBorder: false,
        turnGuides: false,
      }),
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
  );
  jApron.rotation.x = -Math.PI / 2;
  jApron.position.set(329.6, 0.084, -90.9);
  jApron.receiveShadow = true;
  extRoadGroup.add(jApron);

  // Yellow enforcement CCTV pole on park corner
  const cctvPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.1, 4.6, 8),
    new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.45 }),
  );
  cctvPole.position.set(335.8, 2.3, -97.0);
  cctvPole.castShadow = true;
  extRoadGroup.add(cctvPole);

  // 3. 신송로118번길 NE/E curve around 풍림아이원 1단지 to EastPerimeterTJunction (421.5, 226.4)
  buildCurvedPolylineRoad({
    roadGroup: extRoadGroup,
    greeneryGroup: extGreeneryGroup,
    points: [
      [329.6, -90.9],
      [383.9, -88.5],
      [402.0, -87.0],
      [414.8, -83.5],
      [423.9, -78.3],
      [435.2, -68.4],
      [442.5, -57.9],
      [448.0, -43.8],
      [450.6, -31.9],
      [449.4, -17.7],
      [421.5, 226.4],
    ],
    widthM: 8.0,
    swL: 2.6, // park side (brick)
    swR: 2.0, // Complex 1 side (gray)
    walkMatL: brickWalkMat,
    walkMatR: grayWalkMat,
    yellowMode: 'single',
    yellowEdge: true,
    seedBase: 6200,
    lightStep: 36,
    treeStep: 18,
    extendStart: 0,
    extendEnd: 3.0,
  });
}

/**
 * Spot 2 (2027-01-02): Standalone reconstruction of:
 * - 해돋이로 South 6-lane boulevard (z = 305 -> 570) + 해돋이로 × 해돋이로56번길 T-junction (-231.0, 542.4)
 * - 해돋이로56번길 full red school-zone 2-lane one-way corridor (white lane divider, yellow edges, dark fences, brick sidewalks)
 * - 해돋이로84번길 × 해돋이로56번길 south T-junction (-15.6, 537.0) with yellow crosswalks & signals + spur to (-18.5, 294.5)
 * - 신송로56번길 SE curve around 풍림아이원 4단지 (211.0, 527.4) -> (416.5, 270.0)
 */
function buildSouthHaedoji56AndComplex4Ring(extRoadGroup, extGreeneryGroup) {
  const brickWalkMat = new THREE.MeshStandardMaterial({ map: createBrickSidewalkTexture(10, 2), roughness: 0.9 });
  const grayWalkMat = new THREE.MeshStandardMaterial({ map: createSidewalkTexture(10, 2), roughness: 0.9 });

  // Continuous green verge underlay eliminating black gaps south of 금호어울림, along 해돋이로 & 4단지 SE curve
  if (extGreeneryGroup) {
    extGreeneryGroup.add(
      buildGreenVergePolygon([[-248, 300], [-212, 300], [-212, 574], [-248, 574]], 0.012, 0x455c42),
      buildGreenVergePolygon([[-234, 486], [198, 486], [198, 550], [-234, 550]], 0.012, 0x455c42),
      buildGreenVergePolygon([[196, 266], [428, 266], [428, 538], [196, 538]], 0.012, 0x455c42),
    );
  }

  // 1. 해돋이로 × 해돋이로56번길 3-way T-junction at (-231.0, 542.4)
  // Kakao Aug 2026 Roadview: 3 white zebra crosswalks + inner red bike bands + silver cantilever signals
  const j56X = -231.0;
  const j56Z = 542.4;
  const haedojiW = 18.0;
  const j56Apron = new THREE.Mesh(
    new THREE.PlaneGeometry(haedojiW, 18.0),
    new THREE.MeshStandardMaterial({
      map: createJunctionApronTexture({
        seed: 2310,
        crosswalkSides: ['N', 'S', 'E'],
        redBikeBorder: true,
        turnGuides: false,
      }),
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
  );
  j56Apron.rotation.x = -Math.PI / 2;
  j56Apron.position.set(j56X, 0.084, j56Z);
  j56Apron.receiveShadow = true;
  extRoadGroup.add(j56Apron);
  extRoadGroup.add(
    buildSongdoTrafficSignal(j56X - haedojiW * 0.5 - 1.2, j56Z - 10.2, 0, 'green', false),
    buildSongdoTrafficSignal(j56X + haedojiW * 0.5 + 1.2, j56Z + 10.2, Math.PI, 'red', false),
    buildSongdoTrafficSignal(j56X + haedojiW * 0.5 + 1.2, j56Z - 10.2, -Math.PI * 0.5, 'green', false),
  );

  // 해돋이로 6-lane segments: (-237.6, 305.0) -> (-231.0, 533.4) and (-231.0, 551.4) -> (-229.0, 570.0)
  for (const [idx, seg] of [
    [-237.6, 305.0, j56X, j56Z - 9.0, 0.8, 0.8],
    [j56X, j56Z + 9.0, -229.0, 570.0, 0.8, 0.0],
  ].entries()) {
    const [x0, z0, x1, z1, exS, exE] = seg;
    buildCorridorSegment({
      roadGroup: extRoadGroup,
      greeneryGroup: extGreeneryGroup,
      x0,
      z0,
      x1,
      z1,
      widthM: haedojiW,
      swL: 2.6,
      swR: 2.8,
      walkMatL: grayWalkMat,
      walkMatR: grayWalkMat,
      bikeL: true,
      bikeR: true,
      extendStart: exS,
      extendEnd: exE,
      trimStartL: idx === 0 ? 0 : 2,
      trimEndL: idx === 0 ? 3 : 0,
      trimStartR: idx === 0 ? 0 : 2,
      trimEndR: idx === 0 ? 3 : 0,
      texOptions: {
        seed: 7100 + idx,
        laneDividers: [-0.33, -0.17, 0.17, 0.33],
        yellowMode: 'double',
        roadText: idx === 0 ? '해돋이로' : '',
        stopLines: idx === 0 ? [{ s: Math.hypot(x1 - x0, z1 - z0) - 3.5, laneHalf: 'pos' }] : [],
      },
      lightStep: 36,
      treeStep: 16,
    });
  }

  // 2. 해돋이로84번길 × 해돋이로56번길 South T-junction (-15.6, 537.0)
  // Kakao Aug 2026 Roadview: red school-zone apron, yellow crosswalks, yellow signals, green shade parasol
  const j84SX = -15.6;
  const j84SZ = 537.0;
  const j84SApron = new THREE.Mesh(
    new THREE.PlaneGeometry(13.0, 11.2),
    new THREE.MeshStandardMaterial({
      map: createJunctionApronTexture({
        seed: 1560,
        crosswalkSides: ['N', 'W', 'E'],
        crosswalkColors: { N: '#f2be22', W: '#f2be22', E: '#f2be22' },
        redAsphalt: true,
        redBikeBorder: false,
        turnGuides: false,
      }),
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
  );
  j84SApron.rotation.x = -Math.PI / 2;
  j84SApron.position.set(j84SX, 0.084, j84SZ);
  j84SApron.receiveShadow = true;
  extRoadGroup.add(j84SApron);
  extRoadGroup.add(
    buildSongdoTrafficSignal(j84SX - 7.4, j84SZ - 6.8, 0, 'green', true),
    buildSongdoTrafficSignal(j84SX + 7.4, j84SZ + 6.8, Math.PI, 'red', true),
    buildShadeParasol(j84SX - 7.8, j84SZ + 7.2),
  );

  // 해돋이로56번길 one-way 2-lane red school-zone segments:
  // East of -15.6 -> ShinsongSouthJunction (190.2, 528.0); West of -15.6 -> 해돋이로 (-222.0, 542.0)
  const h56Segs = [
    { x0: -222.0, z0: 542.0, x1: j84SX - 6.5, z1: j84SZ + 0.15, seed: 5601 },
    { x0: j84SX + 6.5, z0: j84SZ - 0.15, x1: 190.2, z1: 528.0, seed: 5602 },
  ];
  for (const s of h56Segs) {
    const sLen = Math.hypot(s.x1 - s.x0, s.z1 - s.z0);
    buildCorridorSegment({
      roadGroup: extRoadGroup,
      greeneryGroup: extGreeneryGroup,
      x0: s.x0,
      z0: s.z0,
      x1: s.x1,
      z1: s.z1,
      widthM: 9.0,
      swL: 2.6,
      swR: 2.6,
      walkMatL: brickWalkMat,
      walkMatR: brickWalkMat,
      fenceL: { s0: 2.5, s1: sLen - 2.5, color: 0x2a2623 },
      fenceR: { s0: 2.5, s1: sLen - 2.5, color: 0x2a2623 },
      trimStartL: 1.5,
      trimEndL: 1.5,
      trimStartR: 1.5,
      trimEndR: 1.5,
      texOptions: {
        seed: s.seed,
        yellowMode: 'white',
        yellowEdge: true,
        redZones: [{ s0: 0, s1: sLen }],
        roadText: '해돋이로56번길',
        roadTextPos: 0.5,
        crosswalks: [{ s: sLen * 0.5, widthM: 4.5, color: '#f2be22' }],
      },
      lightStep: 36,
      treeStep: 16,
      extendStart: 0.8,
      extendEnd: 0.8,
    });
  }

  // 해돋이로84번길 South spur connecting yesterday's Node 2 stub (-18.5, 294.5) straight to (-15.6, 531.5)
  buildCurvedPolylineRoad({
    roadGroup: extRoadGroup,
    greeneryGroup: extGreeneryGroup,
    points: [
      [-18.5, 294.5],
      [-14.1, 452.1],
      [-15.6, 531.5],
    ],
    widthM: 9.0,
    swL: 2.4,
    swR: 2.4,
    walkMatL: brickWalkMat,
    walkMatR: grayWalkMat,
    yellowMode: 'double',
    yellowEdge: true,
    seedBase: 8450,
    lightStep: 36,
    treeStep: 18,
    extendStart: 1.5,
    extendEnd: 0.8,
  });

  // 3. 신송로56번길 SE curve around 풍림아이원 4단지 connecting ShinsongSouthJunction to EastPerimeterTJunction
  buildCurvedPolylineRoad({
    roadGroup: extRoadGroup,
    greeneryGroup: extGreeneryGroup,
    points: [
      [205.5, 527.5],
      [338.4, 524.0],
      [354.2, 520.6],
      [368.4, 512.1],
      [376.2, 507.3],
      [384.5, 496.7],
      [388.0, 488.3],
      [393.0, 474.6],
      [401.9, 396.8],
      [416.5, 270.0],
    ],
    widthM: 8.0,
    swL: 2.0, // Complex 4 side (gray)
    swR: 2.6, // Park side (brick)
    walkMatL: grayWalkMat,
    walkMatR: brickWalkMat,
    yellowMode: 'single',
    yellowEdge: true,
    seedBase: 5650,
    lightStep: 36,
    treeStep: 18,
    extendStart: 2.5,
    extendEnd: 3.0,
  });
}

/**
 * Spot 1 (2027-01-02 PM): Standalone reconstruction of:
 * - 신송로 north (202.9, -187.3) -> (206.4, -273.5) (4 lanes, brick median w/ black guardrail, outer red bike lane)
 * - 신송로125번길 curved street (202.9, -187.3) -> (-30.0, -96.4) (2 lanes, double yellow + delineator posts, no curb guardrails)
 * - 해돋이로120번길 × 신송로125번길 3-way T-junction (-30.0, -96.4) with 3 white zebra crosswalks
 * - 해돋이로 north (-256.2, -138.0) -> (-257.8, -282.2) (5-6 lanes, double yellow, bike strips, crosswalk at 컨벤시아대로)
 */
function buildNorthWestLoopAndApproaches(extRoadGroup, extGreeneryGroup) {
  const brickWalkMat = new THREE.MeshStandardMaterial({ map: createBrickSidewalkTexture(10, 2), roughness: 0.9 });
  const grayWalkMat = new THREE.MeshStandardMaterial({ map: createSidewalkTexture(10, 2), roughness: 0.9 });
  const bikeMat = new THREE.MeshStandardMaterial({ color: 0x8e4a44, roughness: 0.88 });

  if (extGreeneryGroup) {
    extGreeneryGroup.add(
      buildGreenVergePolygon([[188, -278], [224, -278], [224, -184], [188, -184]], 0.012, 0x455c42),
      buildGreenVergePolygon([[-38, -196], [208, -196], [208, -90], [-38, -90]], 0.012, 0x455c42),
      buildGreenVergePolygon([[-272, -286], [-242, -286], [-242, -134], [-272, -134]], 0.012, 0x455c42),
    );
  }

  // 1. 신송로 north (202.9, -187.3) -> (206.4, -273.5) (4 lanes + red outer bike lanes + brick center median w/ guardrail)
  const snLen = Math.hypot(206.4 - 202.9, -273.5 - (-187.3));
  const snGroup = buildCorridorSegment({
    roadGroup: extRoadGroup,
    greeneryGroup: extGreeneryGroup,
    x0: 202.9,
    z0: -187.3,
    x1: 206.4,
    z1: -273.5,
    widthM: 15.4,
    swL: 2.8,
    swR: 2.8,
    walkMatL: grayWalkMat,
    walkMatR: grayWalkMat,
    fenceL: { s0: 4.0, s1: snLen - 9.0, color: 0x1f2937 },
    fenceR: { s0: 4.0, s1: snLen - 9.0, color: 0x1f2937 },
    texOptions: {
      seed: 2029,
      laneDividers: [-0.26, +0.26],
      yellowMode: 'double',
      roadText: '신송로',
      roadTextPos: 0.48,
      crosswalks: [{ s: snLen - 5.5, widthM: 4.8, color: '#eef2f6', redBikeBand: true, redBikeSide: -1 }],
      stopLines: [{ s: snLen - 10.5, laneHalf: 'pos' }],
    },
    lightStep: 32,
    treeStep: 18,
    extendStart: 2.5,
    extendEnd: 1.5,
  });
  if (snGroup) {
    // Narrow brick center median + black metal center guardrail + outer red bike strips (2026-08 Roadview)
    const medMat = new THREE.MeshStandardMaterial({ color: 0x8b5749, roughness: 0.9 });
    const med = new THREE.Mesh(new THREE.BoxGeometry(snLen - 18, 0.14, 1.05), medMat);
    med.position.set((snLen - 12) * 0.5, 0.12, 0);
    snGroup.add(med);
    snGroup.add(
      buildSafetyFence({ x1: 6.0, z1: 0, x2: snLen - 14.0, z2: 0, color: 0x1f2937, isSchoolZone: false }),
    );
    for (const side of [-1, 1]) {
      const bLane = new THREE.Mesh(new THREE.PlaneGeometry(snLen - 4, 1.15), bikeMat);
      bLane.rotation.x = -Math.PI / 2;
      bLane.position.set(snLen * 0.5, 0.088, side * 7.05);
      snGroup.add(bLane);
    }
  }

  // 2. 신송로125번길 curved loop around 센타프라자 (202.9, -187.3) -> (-30.0, -96.4)
  const pts125 = [
    [202.9, -187.3],
    [42.1, -187.1],
    [13.7, -181.6],
    [-3.9, -172.1],
    [-17.1, -159.3],
    [-26.9, -145.6],
    [-28.8, -129.1],
    [-29.3, -115.5],
    [-30.0, -96.4],
  ];
  buildCurvedPolylineRoad({
    roadGroup: extRoadGroup,
    greeneryGroup: extGreeneryGroup,
    points: pts125,
    widthM: 8.6,
    swL: 2.4,
    swR: 2.2,
    walkMatL: brickWalkMat,
    walkMatR: grayWalkMat,
    yellowMode: 'double',
    yellowEdge: true,
    seedBase: 1250,
    lightStep: 36,
    treeStep: 18,
    extendStart: 1.5,
    extendEnd: 0.8,
  });
  // Black/yellow flexible 무단횡단금지 center barrier posts along the straight & curve
  for (let i = 0; i < pts125.length - 1; i += 1) {
    const [x0, z0] = pts125[i];
    const [x1, z1] = pts125[i + 1];
    if (Math.hypot(x1 - x0, z1 - z0) >= 18) {
      extRoadGroup.add(buildCenterDelineators({ x1: x0, z1: z0, x2: x1, z2: z1, spacing: 3.4 }));
    }
  }

  // 3. 해돋이로120번길 × 신송로125번길 3-way T-junction (-30.0, -96.4) with 3 white zebra crosswalks
  const j125Apron = new THREE.Mesh(
    new THREE.PlaneGeometry(13.0, 12.0),
    new THREE.MeshStandardMaterial({
      map: createJunctionApronTexture({
        seed: 3096,
        crosswalkSides: ['N', 'W', 'E'],
        redBikeBorder: false,
        turnGuides: false,
      }),
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
  );
  j125Apron.rotation.x = -Math.PI / 2;
  j125Apron.position.set(-30.0, 0.084, -96.4);
  j125Apron.receiveShadow = true;
  extRoadGroup.add(j125Apron);

  // 4. 해돋이로 north segment (-256.2, -138.0) -> (-257.8, -282.2) approaching 컨벤시아대로
  const hnLen = Math.hypot(-257.8 - (-256.2), -282.2 - (-138.0));
  buildCorridorSegment({
    roadGroup: extRoadGroup,
    greeneryGroup: extGreeneryGroup,
    x0: -256.2,
    z0: -138.0,
    x1: -257.8,
    z1: -282.2,
    widthM: 18.0,
    swL: 2.8,
    swR: 2.5,
    walkMatL: grayWalkMat,
    walkMatR: grayWalkMat,
    bikeL: true,
    bikeR: true,
    texOptions: {
      seed: 2578,
      laneDividers: [-0.33, -0.17, 0.17, 0.33],
      yellowMode: 'double',
      roadText: '해돋이로',
      roadTextPos: 0.52,
      crosswalks: [{ s: hnLen - 6.0, widthM: 5.0, color: '#eef2f6', redBikeBand: true, redBikeSide: -1 }],
      stopLines: [{ s: hnLen - 11.5, laneHalf: 'pos' }],
    },
    lightStep: 36,
    treeStep: 18,
    extendStart: 1.5,
    extendEnd: 2.0,
  });
}

/**
 * Spot 2 (2027-01-02 PM): Standalone reconstruction of:
 * - 하모니로 west 6-lane boulevard (-284.0, 112.0) -> (-538.5, 117.8) with painted yellow hatched center median
 * - 하모니로 × 센트럴로 4-way signalized junction (-550.5, 118.1) with 4 white crosswalks, red bike bands,
 *   dashed turn guides, silver cantilever signals, and short outer approach stubs
 */
function buildHarmonyWestToCentral(extRoadGroup, extGreeneryGroup) {
  const grayWalkMat = new THREE.MeshStandardMaterial({ map: createSidewalkTexture(10, 2), roughness: 0.9 });
  const jx = -550.5;
  const jz = 118.1;
  const hw = 20.0;

  if (extGreeneryGroup) {
    extGreeneryGroup.add(
      buildGreenVergePolygon([[-578, 92], [-280, 92], [-280, 142], [-578, 142]], 0.012, 0x455c42),
    );
  }

  // 1. 하모니로 6-lane corridor (-284.0, 112.0) -> (-538.5, 117.8)
  // Kakao Aug 2026 Roadview: 6 lanes, wide painted yellow hatched center median, no curb guardrails
  const hLen = Math.hypot(-538.5 - (-284.0), 117.8 - 112.0);
  buildCorridorSegment({
    roadGroup: extRoadGroup,
    greeneryGroup: extGreeneryGroup,
    x0: -284.0,
    z0: 112.0,
    x1: -538.5,
    z1: 117.8,
    widthM: hw,
    swL: 3.0,
    swR: 3.0,
    walkMatL: grayWalkMat,
    walkMatR: grayWalkMat,
    bikeL: true,
    bikeR: false,
    texOptions: {
      seed: 5500,
      laneDividers: [-0.34, -0.20, 0.20, 0.34],
      yellowMode: 'hatched',
      roadText: '하모니로',
      roadTextPos: 0.5,
      stopLines: [
        { s: 4.5, laneHalf: 'neg' },
        { s: hLen - 4.5, laneHalf: 'pos' },
      ],
    },
    lightStep: 38,
    treeStep: 18,
    extendStart: 2.0,
    extendEnd: 1.5,
  });

  // 2. 하모니로 × 센트럴로 4-way junction (-550.5, 118.1)
  const jw = 24.0;
  const jd = 22.0;
  const cApron = new THREE.Mesh(
    new THREE.PlaneGeometry(jw, jd),
    new THREE.MeshStandardMaterial({
      map: createJunctionApronTexture({
        seed: 5505,
        crosswalkSides: ['N', 'S', 'E', 'W'],
        redBikeBorder: true,
        turnGuides: true,
      }),
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
  );
  cApron.rotation.x = -Math.PI / 2;
  cApron.position.set(jx, 0.084, jz);
  cApron.receiveShadow = true;
  extRoadGroup.add(cApron);

  for (const sc of [
    { x: jx - jw * 0.5 - 1.4, z: jz - jd * 0.5 - 1.4, rotY: 0, active: 'green' },
    { x: jx - jw * 0.5 - 1.4, z: jz + jd * 0.5 + 1.4, rotY: Math.PI * 0.5, active: 'red' },
    { x: jx + jw * 0.5 + 1.4, z: jz + jd * 0.5 + 1.4, rotY: Math.PI, active: 'green' },
    { x: jx + jw * 0.5 + 1.4, z: jz - jd * 0.5 - 1.4, rotY: -Math.PI * 0.5, active: 'red' },
  ]) {
    extRoadGroup.add(buildSongdoTrafficSignal(sc.x, sc.z, sc.rotY, sc.active, false));
  }

  // Short outer stubs to join OSM cleanly outside the 4-way box
  buildCorridorSegment({
    roadGroup: extRoadGroup,
    greeneryGroup: extGreeneryGroup,
    x0: jx - jw * 0.5,
    z0: jz,
    x1: -578.0,
    z1: 118.7,
    widthM: hw,
    swL: 2.8,
    swR: 2.8,
    walkMatL: grayWalkMat,
    walkMatR: grayWalkMat,
    texOptions: { seed: 5506, laneDividers: [-0.34, -0.20, 0.20, 0.34], yellowMode: 'hatched' },
    lightStep: 0,
    treeStep: 0,
    extendStart: 1.0,
  });
  for (const [x1, z1, sgn, seed] of [
    [-551.8, 86.0, -1, 5507],
    [-548.5, 152.0, +1, 5508],
  ]) {
    buildCorridorSegment({
      roadGroup: extRoadGroup,
      greeneryGroup: extGreeneryGroup,
      x0: jx,
      z0: jz + sgn * (jd * 0.5),
      x1,
      z1,
      widthM: 18.0,
      swL: 2.8,
      swR: 2.8,
      walkMatL: grayWalkMat,
      walkMatR: grayWalkMat,
      texOptions: { seed, laneDividers: [-0.26, +0.26], yellowMode: 'double' },
      lightStep: 0,
      treeStep: 0,
      extendStart: 1.0,
    });
  }
}

/**
 * Spot 1 & Spot 2 (2027-01-02 Eve): Standalone reconstruction of:
 * - 컨벤시아대로 8-lane boulevard (-608 -> 265) with yellow hatched median & delineators
 * - 3 major 4-way intersections: 센트럴로×컨벤시아대로, 해돋이로×컨벤시아대로, 신송로×컨벤시아대로
 * - 센트럴로 6-lane boulevard (-551.8, 86.0 -> -567.3, -291.6) with planted green median & mid-block crosswalk
 */
function buildConvensiaDaeroAndCentralRo(extRoadGroup, extGreeneryGroup) {
  const grayWalkMat = new THREE.MeshStandardMaterial({ map: createSidewalkTexture(10, 2), roughness: 0.9 });
  const medianCurbMat = new THREE.MeshStandardMaterial({ color: 0xb6bcc2, roughness: 0.88 });
  const medianGrassMat = new THREE.MeshStandardMaterial({ color: 0x3f693e, roughness: 0.92 });
  const shrubMat = new THREE.MeshStandardMaterial({ color: 0x2f5a30, roughness: 0.88 });

  const cW = 30.0; // 컨벤시아대로 8-lane carriageway width
  const jCent = { x: -567.3, z: -303.6, w: 24.0, d: 30.0 };
  const jHae = { x: -257.2, z: -295.8, w: 24.0, d: 30.0 };
  const jShin = { x: 207.8, z: -287.0, w: 22.0, d: 30.0 };

  if (extGreeneryGroup) {
    extGreeneryGroup.add(
      buildGreenVergePolygon([[-612, -326], [268, -326], [268, -264], [-612, -264]], 0.012, 0x455c42),
      buildGreenVergePolygon([[-588, -326], [-530, -326], [-530, 90], [-588, 90]], 0.012, 0x455c42),
    );
  }

  // 1. Three 4-way signalized junctions along 컨벤시아대로 (white zebra + red bike crossing bands + silver signals)
  for (const [seed, j] of [
    [5673, jCent],
    [2572, jHae],
    [2078, jShin],
  ]) {
    const apron = new THREE.Mesh(
      new THREE.PlaneGeometry(j.w, j.d),
      new THREE.MeshStandardMaterial({
        map: createJunctionApronTexture({
          seed,
          crosswalkSides: ['N', 'S', 'E', 'W'],
          redBikeBorder: true,
          turnGuides: true,
        }),
        roughness: 0.85,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      }),
    );
    apron.rotation.x = -Math.PI / 2;
    apron.position.set(j.x, 0.084, j.z);
    apron.receiveShadow = true;
    extRoadGroup.add(apron);

    for (const sc of [
      { x: j.x - j.w * 0.5 - 1.5, z: j.z - j.d * 0.5 - 1.5, rotY: 0, active: 'green' },
      { x: j.x - j.w * 0.5 - 1.5, z: j.z + j.d * 0.5 + 1.5, rotY: Math.PI * 0.5, active: 'red' },
      { x: j.x + j.w * 0.5 + 1.5, z: j.z + j.d * 0.5 + 1.5, rotY: Math.PI, active: 'green' },
      { x: j.x + j.w * 0.5 + 1.5, z: j.z - j.d * 0.5 - 1.5, rotY: -Math.PI * 0.5, active: 'red' },
    ]) {
      extRoadGroup.add(buildSongdoTrafficSignal(sc.x, sc.z, sc.rotY, sc.active, false));
    }
  }

  // 2. 컨벤시아대로 8-lane segments (yellow hatched center median + delineators)
  const convSegs = [
    [-608.0, -304.6, jCent.x - jCent.w * 0.5, jCent.z, 8101, 0, 1.0, false],
    [jCent.x + jCent.w * 0.5, jCent.z, jHae.x - jHae.w * 0.5, jHae.z, 8102, 1.0, 1.0, true],
    [jHae.x + jHae.w * 0.5, jHae.z, jShin.x - jShin.w * 0.5, jShin.z, 8103, 1.0, 1.0, true],
    [jShin.x + jShin.w * 0.5, jShin.z, 265.0, -286.0, 8104, 1.0, 0, false],
  ];
  for (const [x0, z0, x1, z1, seed, exS, exE, addPosts] of convSegs) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    buildCorridorSegment({
      roadGroup: extRoadGroup,
      greeneryGroup: extGreeneryGroup,
      x0,
      z0,
      x1,
      z1,
      widthM: cW,
      swL: 3.2,
      swR: 3.2,
      walkMatL: grayWalkMat,
      walkMatR: grayWalkMat,
      bikeL: true,
      bikeR: true,
      extendStart: exS,
      extendEnd: exE,
      trimStartL: 1.5,
      trimEndL: 1.5,
      trimStartR: 1.5,
      trimEndR: 1.5,
      texOptions: {
        seed,
        laneDividers: [-0.37, -0.25, -0.13, 0.13, 0.25, 0.37],
        yellowMode: 'hatched',
        roadText: len > 120 ? '컨벤시아대로' : '',
        roadTextPos: 0.5,
        crosswalks: len > 260 ? [{ s: len * 0.5, widthM: 5.0, color: '#eef2f6' }] : [],
        stopLines: len > 80 ? [{ s: 4.5, laneHalf: 'neg' }, { s: len - 4.5, laneHalf: 'pos' }] : [],
      },
      lightStep: len > 50 ? 40 : 0,
      treeStep: len > 50 ? 20 : 0,
    });
    if (addPosts && len > 60) {
      extRoadGroup.add(buildCenterDelineators({ x1: x0, z1: z0, x2: x1, z2: z1, spacing: 5.5 }));
    }
  }

  // Short north outer stubs at 신송로, 해돋이로, and 센트럴로 × 컨벤시아대로
  for (const [x0, z0, x1, z1, wM, seed] of [
    [jShin.x, jShin.z - jShin.d * 0.5, 208.5, -334.0, 16.0, 8201],
    [jHae.x, jHae.z - jHae.d * 0.5, -256.5, -336.0, 18.0, 8202],
    [jCent.x, jCent.z - jCent.d * 0.5, -568.5, -342.0, 22.0, 8203],
  ]) {
    buildCorridorSegment({
      roadGroup: extRoadGroup,
      greeneryGroup: extGreeneryGroup,
      x0,
      z0,
      x1,
      z1,
      widthM: wM,
      swL: 2.8,
      swR: 2.8,
      walkMatL: grayWalkMat,
      walkMatR: grayWalkMat,
      texOptions: { seed, laneDividers: [-0.26, +0.26], yellowMode: 'double' },
      lightStep: 0,
      treeStep: 0,
      extendStart: 1.5,
    });
  }

  // 3. 센트럴로 6-lane boulevard (-551.8, 86.0 -> -567.3, -288.6) with planted green median & mid-block crosswalk
  const centLen = Math.hypot(jCent.x - (-551.8), (jCent.z + jCent.d * 0.5) - 86.0);
  const centGroup = buildCorridorSegment({
    roadGroup: extRoadGroup,
    greeneryGroup: extGreeneryGroup,
    x0: -551.8,
    z0: 86.0,
    x1: jCent.x,
    z1: jCent.z + jCent.d * 0.5,
    widthM: 22.0,
    swL: 3.2,
    swR: 3.2,
    walkMatL: grayWalkMat,
    walkMatR: grayWalkMat,
    bikeL: true,
    bikeR: true,
    extendStart: 2.0,
    extendEnd: 1.5,
    trimStartL: 2.0,
    trimEndL: 2.5,
    trimStartR: 2.0,
    trimEndR: 2.5,
    texOptions: {
      seed: 8301,
      laneDividers: [-0.33, -0.18, 0.18, 0.33],
      yellowMode: 'double',
      roadText: '센트럴로',
      roadTextPos: 0.42,
      crosswalks: [{ s: centLen * 0.5, widthM: 5.0, color: '#eef2f6' }],
      stopLines: [{ s: 5.0, laneHalf: 'neg' }, { s: centLen - 5.0, laneHalf: 'pos' }],
    },
    lightStep: 38,
    treeStep: 18,
  });
  if (centGroup) {
    // Planted curbed green median through middle section (broken cleanly at mid-block crosswalk)
    for (const [s0, s1] of [
      [42, centLen * 0.5 - 6],
      [centLen * 0.5 + 6, centLen - 42],
    ]) {
      const mLen = s1 - s0;
      const mMid = (s0 + s1) * 0.5;
      const medBase = new THREE.Mesh(new THREE.BoxGeometry(mLen, 0.18, 2.0), medianCurbMat);
      medBase.position.set(mMid, 0.09, 0);
      const medGrass = new THREE.Mesh(new THREE.BoxGeometry(mLen - 0.6, 0.04, 1.5), medianGrassMat);
      medGrass.position.set(mMid, 0.19, 0);
      centGroup.add(medBase, medGrass);
      for (let sx = s0 + 5; sx <= s1 - 5; sx += 10) {
        const sh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.65, 1), shrubMat);
        sh.position.set(sx, 0.55, 0);
        sh.scale.set(1.3, 0.72, 1.0);
        centGroup.add(sh);
      }
    }
  }
}
