import * as THREE from 'three';

const facadeTexCache = new Map();
const endWallTexCache = new Map();
const towerSideTexCache = new Map();
let mgmtFacadeCache = null;
let granitePodiumCache = null;

/**
 * Creates (and caches) diffuse + roughness textures matching the real apartment facade photo:
 * - 1F-3F warm brown stone/brick podium + concrete belt molding
 * - 4F+ off-white exterior with vertical dark-gray framing bays, glossy windows, railings, and AC louver slots
 */
function getApartmentFacadeTextures(floors, bayCount) {
  const key = `${floors}x${bayCount}`;
  if (facadeTexCache.has(key)) return facadeTexCache.get(key);

  const wPx = 1024;
  const hPx = Math.min(2048, Math.max(512, floors * 64));

  const dCanvas = document.createElement('canvas');
  dCanvas.width = wPx;
  dCanvas.height = hPx;
  const dCtx = dCanvas.getContext('2d');

  const rCanvas = document.createElement('canvas');
  rCanvas.width = wPx;
  rCanvas.height = hPx;
  const rCtx = rCanvas.getContext('2d');

  // Base off-white exterior wall (4F+)
  dCtx.fillStyle = '#ebeae4';
  dCtx.fillRect(0, 0, wPx, hPx);
  rCtx.fillStyle = '#e2e2e2'; // matte wall
  rCtx.fillRect(0, 0, wPx, hPx);

  const floorH = hPx / floors;
  const podiumFloors = Math.min(3, floors);
  const podiumTopY = hPx - podiumFloors * floorH;

  // 1F-3F Warm stone/brick podium
  dCtx.fillStyle = '#8d755c';
  dCtx.fillRect(0, podiumTopY, wPx, hPx - podiumTopY);

  // Subtle stone masonry block pattern on podium
  const stoneCols = bayCount * 4;
  const stoneW = wPx / stoneCols;
  const stoneH = floorH / 3;
  for (let sy = podiumTopY; sy < hPx; sy += stoneH) {
    const rowIdx = Math.round(sy / stoneH);
    for (let sx = 0; sx < wPx; sx += stoneW) {
      const shade = ((rowIdx + Math.round(sx / stoneW)) % 3);
      dCtx.fillStyle = shade === 0 ? '#856d55' : shade === 1 ? '#967d64' : '#7b644d';
      dCtx.fillRect(sx + 1, sy + 1, stoneW - 2, stoneH - 2);
    }
  }

  // Horizontal concrete belt molding separating 3F podium and 4F+ upper body
  dCtx.fillStyle = '#d4d1c9';
  dCtx.fillRect(0, podiumTopY - 4, wPx, 7);
  dCtx.fillStyle = 'rgba(0, 0, 0, 0.16)';
  dCtx.fillRect(0, podiumTopY + 3, wPx, 3);

  // Draw vertical dark-gray framing columns on upper body (4F+)
  const bayW = wPx / bayCount;
  for (let b = 0; b < bayCount; b += 1) {
    const bx = b * bayW;
    // Accent vertical pier framing each major bay
    dCtx.fillStyle = '#6f747b';
    dCtx.fillRect(bx + 2, 0, bayW * 0.08, podiumTopY - 4);
    dCtx.fillRect(bx + bayW - bayW * 0.08 - 2, 0, bayW * 0.08, podiumTopY - 4);

    // Subtle vertical joint line
    dCtx.fillStyle = 'rgba(60, 65, 72, 0.22)';
    dCtx.fillRect(bx, 0, 2, hPx);
  }

  // Draw floors (from top floor down to 1F)
  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    const isPodium = y >= podiumTopY - 1;

    // Slab band
    dCtx.fillStyle = isPodium ? '#6e5843' : 'rgba(130, 134, 140, 0.28)';
    dCtx.fillRect(0, y + floorH - 3, wPx, 3);

    for (let b = 0; b < bayCount; b += 1) {
      const bx = b * bayW;

      // Wide living-room / main balcony window + side room window inside each bay
      const mainWinX = bx + bayW * 0.14;
      const mainWinW = bayW * 0.56;
      const winY = y + floorH * 0.16;
      const winH = floorH * 0.62;

      // Dark-slate window glass
      dCtx.fillStyle = '#324858';
      dCtx.fillRect(mainWinX, winY, mainWinW, winH);
      rCtx.fillStyle = '#2c2c2c';
      rCtx.fillRect(mainWinX, winY, mainWinW, winH);

      // Mullion + glass reflection
      dCtx.fillStyle = 'rgba(185, 215, 238, 0.24)';
      dCtx.fillRect(mainWinX + 3, winY + 2, mainWinW * 0.44, winH - 5);
      dCtx.fillStyle = '#25313b';
      dCtx.fillRect(mainWinX + mainWinW * 0.49, winY, 2, winH);

      // Balcony safety railing bar across lower half of window
      dCtx.fillStyle = '#535c66';
      dCtx.fillRect(mainWinX, winY + winH * 0.62, mainWinW, 2);

      // Secondary room window + AC outdoor unit louver recess
      const subWinX = bx + bayW * 0.74;
      const subWinW = bayW * 0.16;
      dCtx.fillStyle = '#2f4150';
      dCtx.fillRect(subWinX, winY + floorH * 0.06, subWinW, winH * 0.78);
      rCtx.fillStyle = '#333333';
      rCtx.fillRect(subWinX, winY + floorH * 0.06, subWinW, winH * 0.78);

      // AC louver vent next to secondary window (on upper floors)
      if (!isPodium) {
        dCtx.fillStyle = '#5e646c';
        dCtx.fillRect(subWinX, winY + winH * 0.88, subWinW, floorH * 0.14);
      }
    }
  }

  const map = new THREE.CanvasTexture(dCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.anisotropy = 4;

  const pair = { map, roughnessMap };
  facadeTexCache.set(key, pair);
  return pair;
}

/**
 * Creates a clean end-wall texture with 1F-3F stone podium and building number badge (e.g., "209").
 */
function getEndWallTexture(labelNumber, floors) {
  const key = `${labelNumber}-${floors}`;
  if (endWallTexCache.has(key)) return endWallTexCache.get(key);

  const wPx = 256;
  const hPx = 512;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#e7e5de';
  ctx.fillRect(0, 0, wPx, hPx);

  // Subtle concrete panel joints
  ctx.fillStyle = 'rgba(90, 94, 100, 0.12)';
  for (let y = 0; y < hPx; y += hPx / Math.max(6, floors)) {
    ctx.fillRect(0, y, wPx, 1.5);
  }
  ctx.fillRect(wPx * 0.5, 0, 1.5, hPx);

  // 1F-3F stone podium
  const podiumFrac = Math.min(3, floors) / floors;
  const podiumY = hPx * (1 - podiumFrac);
  ctx.fillStyle = '#8b735a';
  ctx.fillRect(0, podiumY, wPx, hPx - podiumY);
  ctx.fillStyle = '#d4d1c9';
  ctx.fillRect(0, podiumY - 3, wPx, 5);

  // Building number near top of end wall (matching "211" / "202" in street-view photo)
  if (/^\d+$/.test(labelNumber)) {
    ctx.fillStyle = '#38414b';
    ctx.font = 'bold 46px "Pretendard", "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelNumber, wPx * 0.5, hPx * 0.13);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  endWallTexCache.set(key, tex);
  return tex;
}

function getTowerSideWallTexture(labelNumber, floors) {
  const key = `${labelNumber}-${floors}`;
  if (towerSideTexCache.has(key)) return towerSideTexCache.get(key);

  const wPx = 256;
  const hPx = 512;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#ebeae4';
  ctx.fillRect(0, 0, wPx, hPx);

  // Diagonal geometric navy-blue & warm-beige graphic accent (from mgmt-office-front-ref.png)
  const podiumFrac = Math.min(3, floors) / floors;
  const podiumY = hPx * (1 - podiumFrac);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, wPx, podiumY);
  ctx.clip();

  // Warm beige diagonal band
  ctx.fillStyle = '#b7ab98';
  ctx.beginPath();
  ctx.moveTo(0, hPx * 0.18);
  ctx.lineTo(wPx * 0.36, hPx * 0.36);
  ctx.lineTo(0, hPx * 0.56);
  ctx.closePath();
  ctx.fill();

  // Navy-blue accent triangle
  ctx.fillStyle = '#3a546d';
  ctx.beginPath();
  ctx.moveTo(0, hPx * 0.42);
  ctx.lineTo(wPx * 0.24, hPx * 0.54);
  ctx.lineTo(0, hPx * 0.66);
  ctx.closePath();
  ctx.fill();

  // Mirrored upper beige accent
  ctx.fillStyle = '#a49b8e';
  ctx.beginPath();
  ctx.moveTo(wPx, hPx * 0.08);
  ctx.lineTo(wPx * 0.68, hPx * 0.22);
  ctx.lineTo(wPx, hPx * 0.36);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Small center stairwell windows per floor
  const floorH = hPx / floors;
  for (let f = 0; f < floors - podiumFrac * floors; f += 1) {
    const y = f * floorH + floorH * 0.25;
    ctx.fillStyle = '#34495a';
    ctx.fillRect(wPx * 0.43, y, wPx * 0.14, floorH * 0.48);
  }

  // 1F-3F stone podium
  ctx.fillStyle = '#8b735a';
  ctx.fillRect(0, podiumY, wPx, hPx - podiumY);
  ctx.fillStyle = '#d4d1c9';
  ctx.fillRect(0, podiumY - 3, wPx, 5);

  if (/^\d+$/.test(labelNumber)) {
    ctx.fillStyle = '#38414b';
    ctx.font = 'bold 42px "Pretendard", "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelNumber, wPx * 0.5, hPx * 0.1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  towerSideTexCache.set(key, tex);
  return tex;
}

function getGranitePodiumTexture() {
  if (granitePodiumCache) return granitePodiumCache;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#7f848a';
  ctx.fillRect(0, 0, 256, 128);
  for (let y = 0; y < 128; y += 32) {
    for (let x = 0; x < 256; x += 64) {
      const shade = ((x / 64 + y / 32) % 3);
      ctx.fillStyle = shade === 0 ? '#777c82' : shade === 1 ? '#878c92' : '#70757b';
      ctx.fillRect(x + 1, y + 1, 62, 30);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  granitePodiumCache = tex;
  return tex;
}

function getMgmtOfficeFacadeTextures() {
  if (mgmtFacadeCache) return mgmtFacadeCache;

  const makeFace = (withDaycareSign) => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    // Off-white panel wall
    ctx.fillStyle = '#f0f0ec';
    ctx.fillRect(0, 0, 512, 256);

    // Two horizontal warm-gray accent bands across 2F & 1F window lines
    ctx.fillStyle = '#b7b5ae';
    ctx.fillRect(0, 56, 512, 54);
    ctx.fillRect(0, 174, 512, 52);

    // Panel grid joints
    ctx.fillStyle = 'rgba(90, 94, 98, 0.2)';
    for (let x = 0; x < 512; x += 64) ctx.fillRect(x, 0, 1.5, 256);

    // Windows along 2F and 1F bands
    const bays = [36, 136, 286, 386];
    for (const bx of bays) {
      for (const wy of [64, 182]) {
        ctx.fillStyle = '#2d404f';
        ctx.fillRect(bx, wy, 72, 38);
        ctx.fillStyle = 'rgba(188, 222, 240, 0.26)';
        ctx.fillRect(bx + 2, wy + 2, 32, 34);
        ctx.fillStyle = '#d4d8dc';
        ctx.fillRect(bx + 35, wy, 2, 38);
      }
    }

    if (withDaycareSign) {
      // Orange-red daycare logo plaque visible on front road-facing side
      ctx.fillStyle = '#d9532f';
      ctx.fillRect(190, 134, 130, 32);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 17px "Malgun Gothic", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('어린이집', 255, 150);
    } else {
      // Warm wooden plaque (관리사무소 · 경로당) on rear courtyard side
      ctx.fillStyle = '#9c7143';
      ctx.fillRect(210, 152, 72, 74);
      ctx.fillStyle = '#2b241d';
      ctx.font = 'bold 12px "Malgun Gothic", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('관리사무소', 246, 178);
      ctx.fillText('경 로 당', 246, 200);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  };

  mgmtFacadeCache = {
    frontTex: makeFace(true),
    rearTex: makeFace(false),
  };
  return mgmtFacadeCache;
}

/**
 * Adds rooftop green waterproofing, concrete parapet, mechanical penthouses, and dark-gray pergola louvers.
 */
function addRooftopAssembly(group, lengthM, depthM, heightM, penthouses = 2, bayCount = 3) {
  const roofMat = new THREE.MeshStandardMaterial({ color: '#4d7c59', roughness: 0.9 });
  const roof = new THREE.Mesh(new THREE.BoxGeometry(lengthM - 0.5, 0.35, depthM - 0.5), roofMat);
  roof.position.y = heightM + 0.175;
  roof.receiveShadow = true;
  group.add(roof);

  // Parapet
  const pMat = new THREE.MeshStandardMaterial({ color: '#e6e4dc', roughness: 0.9 });
  const pH = 1.05;
  const pT = 0.36;
  const fbGeo = new THREE.BoxGeometry(lengthM, pH, pT);
  const sGeo = new THREE.BoxGeometry(pT, pH, depthM - pT * 2);

  const pF = new THREE.Mesh(fbGeo, pMat);
  pF.position.set(0, heightM + pH * 0.5, depthM * 0.5 - pT * 0.5);
  const pB = new THREE.Mesh(fbGeo, pMat);
  pB.position.set(0, heightM + pH * 0.5, -depthM * 0.5 + pT * 0.5);
  const pL = new THREE.Mesh(sGeo, pMat);
  pL.position.set(-lengthM * 0.5 + pT * 0.5, heightM + pH * 0.5, 0);
  const pR = new THREE.Mesh(sGeo, pMat);
  pR.position.set(lengthM * 0.5 - pT * 0.5, heightM + pH * 0.5, 0);
  group.add(pF, pB, pL, pR);

  // Rooftop elevator / machine rooms
  if (penthouses > 0) {
    const phMat = new THREE.MeshStandardMaterial({ color: '#555b5e', roughness: 0.8 });
    const phGeo = new THREE.BoxGeometry(6.8, 3.6, Math.min(5.2, depthM * 0.42));
    for (let i = 0; i < penthouses; i += 1) {
      const frac = penthouses === 1 ? 0 : (i / (penthouses - 1) - 0.5) * 0.58;
      const ph = new THREE.Mesh(phGeo, phMat);
      ph.position.set(lengthM * frac, heightM + 2.0, -depthM * 0.08);
      ph.castShadow = true;
      ph.receiveShadow = true;
      group.add(ph);
    }
  }

  // Open steel pergola / louver crowns perched along the roofline (matching street-view photo)
  const louverMat = new THREE.MeshStandardMaterial({
    color: '#636870',
    metalness: 0.35,
    roughness: 0.55,
  });
  const pergolaCount = Math.min(4, Math.max(1, Math.round(bayCount / 2)));
  const spanW = (lengthM * 0.72) / pergolaCount;
  const beamGeo = new THREE.BoxGeometry(spanW, 0.25, 0.22);
  const postGeo = new THREE.BoxGeometry(0.24, 1.5, 0.24);
  const slatGeo = new THREE.BoxGeometry(0.18, 0.22, depthM * 0.38);

  for (let p = 0; p < pergolaCount; p += 1) {
    const cx = pergolaCount === 1 ? 0 : (p / (pergolaCount - 1) - 0.5) * (lengthM * 0.62);
    const crownZ = depthM * 0.28;
    const crownY = heightM + 2.35;

    const frontBeam = new THREE.Mesh(beamGeo, louverMat);
    frontBeam.position.set(cx, crownY, crownZ + depthM * 0.16);
    const backBeam = new THREE.Mesh(beamGeo, louverMat);
    backBeam.position.set(cx, crownY, crownZ - depthM * 0.16);
    group.add(frontBeam, backBeam);

    for (const sx of [-spanW * 0.44, spanW * 0.44]) {
      const post = new THREE.Mesh(postGeo, louverMat);
      post.position.set(cx + sx, heightM + 1.6, crownZ + depthM * 0.16);
      group.add(post);
    }

    const numSlats = 5;
    for (let s = 0; s < numSlats; s += 1) {
      const sx = cx + ((s / (numSlats - 1)) - 0.5) * (spanW * 0.86);
      const slat = new THREE.Mesh(slatGeo, louverMat);
      slat.position.set(sx, crownY + 0.12, crownZ);
      group.add(slat);
    }
  }
}

function createWingMaterials(id, lengthM, floors) {
  const bayCount = Math.max(2, Math.round(lengthM / 8.5));
  const { map, roughnessMap } = getApartmentFacadeTextures(floors, bayCount);

  const facadeMat = new THREE.MeshStandardMaterial({
    map,
    roughnessMap,
    roughness: 1.0,
    metalness: 0.08,
  });
  const endWallMat = new THREE.MeshStandardMaterial({
    map: getEndWallTexture(id, floors),
    roughness: 0.88,
  });
  const roofCapMat = new THREE.MeshStandardMaterial({ color: '#4d7c59', roughness: 0.9 });

  return {
    bayCount,
    materials: [endWallMat, endWallMat, roofCapMat, endWallMat, facadeMat, facadeMat],
  };
}

function buildLinearSlabDetailed(bldg) {
  const g = new THREE.Group();
  const { bayCount, materials } = createWingMaterials(bldg.id, bldg.lengthM, bldg.floors);

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(bldg.lengthM, bldg.heightM, bldg.depthM),
    materials,
  );
  body.position.y = bldg.heightM * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  addRooftopAssembly(g, bldg.lengthM, bldg.depthM, bldg.heightM, bldg.penthouses ?? 3, bayCount);
  return g;
}

function buildSteppedSlabDetailed(bldg) {
  const g = new THREE.Group();
  const halfLen = bldg.lengthM * 0.5;

  // Under rotYDeg=90, local +X maps to NW (-Z) and local -X maps to SE (+Z).
  // Put taller 20F wing at +halfLen*0.5 (NW) and shorter 17F wing at -halfLen*0.5 (SE).
  const nwSpec = createWingMaterials(bldg.id, halfLen, bldg.floors);
  const nwBody = new THREE.Mesh(
    new THREE.BoxGeometry(halfLen, bldg.heightM, bldg.depthM),
    nwSpec.materials,
  );
  nwBody.position.set(halfLen * 0.5, bldg.heightM * 0.5, 0);
  nwBody.castShadow = true;
  nwBody.receiveShadow = true;
  const nwGroup = new THREE.Group();
  nwGroup.position.x = halfLen * 0.5;
  addRooftopAssembly(nwGroup, halfLen, bldg.depthM, bldg.heightM, 2, nwSpec.bayCount);

  const stepFloors = bldg.stepFloors || bldg.floors - 3;
  const stepHeight = bldg.stepHeightM || bldg.heightM - 8.7;
  const seDepth = bldg.depthM - 0.06;
  const seSpec = createWingMaterials(bldg.id, halfLen, stepFloors);
  const seBody = new THREE.Mesh(
    new THREE.BoxGeometry(halfLen, stepHeight, seDepth),
    seSpec.materials,
  );
  seBody.position.set(-halfLen * 0.5, stepHeight * 0.5, 0);
  seBody.castShadow = true;
  seBody.receiveShadow = true;
  const seGroup = new THREE.Group();
  seGroup.position.x = -halfLen * 0.5;
  addRooftopAssembly(seGroup, halfLen, seDepth, stepHeight, 1, seSpec.bayCount);

  g.add(nwBody, nwGroup, seBody, seGroup);
  return g;
}

function buildTowerDetailed(bldg) {
  const g = new THREE.Group();
  const wingDepth = bldg.depthM * 0.52;
  const wingLen = bldg.lengthM;
  const { bayCount, materials } = createWingMaterials(bldg.id, wingLen, bldg.floors);

  const wingA = new THREE.Mesh(
    new THREE.BoxGeometry(wingLen, bldg.heightM, wingDepth),
    materials,
  );
  wingA.position.y = bldg.heightM * 0.5;
  wingA.castShadow = true;
  wingA.receiveShadow = true;

  const wingB = new THREE.Mesh(
    new THREE.BoxGeometry(wingLen * 0.52, bldg.heightM, bldg.depthM),
    materials,
  );
  wingB.position.y = bldg.heightM * 0.5;
  wingB.castShadow = true;
  wingB.receiveShadow = true;

  g.add(wingA, wingB);
  addRooftopAssembly(g, wingLen, wingDepth, bldg.heightM, 1, bayCount);
  return g;
}

function buildLShapedTowerDetailed(bldg) {
  const g = new THREE.Group();
  const wingDepth = bldg.depthM * 0.48;
  const wingWidth = bldg.lengthM * 0.48;
  const { bayCount, materials } = createWingMaterials(bldg.id, bldg.lengthM, bldg.floors);

  // Swap end-wall material for diagonal navy-blue / warm-beige tower side graphic
  const towerSideMat = new THREE.MeshStandardMaterial({
    map: getTowerSideWallTexture(bldg.id, bldg.floors),
    roughness: 0.88,
  });
  const lMaterials = [
    towerSideMat,
    towerSideMat,
    materials[2],
    towerSideMat,
    materials[4],
    materials[5],
  ];

  // Southern horizontal bar (Units 3 & 2, spans Z in [+0.52, +13.0])
  const barA = new THREE.Mesh(
    new THREE.BoxGeometry(bldg.lengthM, bldg.heightM, wingDepth),
    lMaterials,
  );
  barA.position.set(0, bldg.heightM * 0.5, bldg.depthM * 0.26);
  barA.castShadow = true;
  barA.receiveShadow = true;

  // Upper-right vertical bar ONLY (Unit 1, spans Z in [-13.0, +0.52]) — zero overlap with barA
  const barBLen = bldg.depthM - wingDepth;
  const barBSpec = createWingMaterials(bldg.id, barBLen, bldg.floors);
  const barBMaterials = [
    towerSideMat,
    towerSideMat,
    barBSpec.materials[2],
    towerSideMat,
    barBSpec.materials[4],
    barBSpec.materials[5],
  ];
  const barB = new THREE.Mesh(
    new THREE.BoxGeometry(barBLen, bldg.heightM, wingWidth),
    barBMaterials,
  );
  barB.rotation.y = Math.PI / 2;
  barB.position.set(bldg.lengthM * 0.26, bldg.heightM * 0.5, -wingDepth * 0.5);
  barB.castShadow = true;
  barB.receiveShadow = true;

  // Central elevator / stair core tucked cleanly inside the inner L-notch
  const coreMat = new THREE.MeshStandardMaterial({ color: '#e4e2da', roughness: 0.88 });
  const coreRoofMat = new THREE.MeshStandardMaterial({ color: '#5d493d', roughness: 0.82 });
  const core = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, bldg.heightM + 3.6, 7.2),
    [coreMat, coreMat, coreRoofMat, coreMat, coreMat, coreMat],
  );
  core.position.set(-bldg.lengthM * 0.14, (bldg.heightM + 3.6) * 0.5, -bldg.depthM * 0.14);
  core.castShadow = true;
  core.receiveShadow = true;

  const roofGroupA = new THREE.Group();
  roofGroupA.position.set(0, 0, bldg.depthM * 0.26);
  addRooftopAssembly(roofGroupA, bldg.lengthM, wingDepth, bldg.heightM, 0, Math.max(2, bayCount - 1));

  const roofGroupB = new THREE.Group();
  roofGroupB.position.set(bldg.lengthM * 0.26, 0, -wingDepth * 0.5);
  roofGroupB.rotation.y = Math.PI / 2;
  addRooftopAssembly(roofGroupB, barBLen, wingWidth, bldg.heightM, 0, Math.max(1, barBSpec.bayCount));

  g.add(barA, barB, core, roofGroupA, roofGroupB);
  return g;
}

function buildManagementOfficeDetailed(bldg) {
  const g = new THREE.Group();
  const podiumLen = bldg.lengthM; // 42.5m along local X (NW to SE)
  const podiumDepth = bldg.depthM; // 16.5m along local Z (courtyard -Z to road +Z)
  const podiumH = 1.7;

  // 1. Raised granite stone retaining podium
  const podiumMat = new THREE.MeshStandardMaterial({
    map: getGranitePodiumTexture(),
    roughness: 0.88,
  });
  const terraceTopMat = new THREE.MeshStandardMaterial({ color: '#b4afa5', roughness: 0.9 });
  const podium = new THREE.Mesh(
    new THREE.BoxGeometry(podiumLen, podiumH, podiumDepth),
    [podiumMat, podiumMat, terraceTopMat, podiumMat, podiumMat, podiumMat],
  );
  podium.position.y = podiumH * 0.5;
  podium.castShadow = true;
  podium.receiveShadow = true;
  g.add(podium);

  // Silver-gray metal terrace railings along perimeter
  const railMat = new THREE.MeshStandardMaterial({
    color: '#aeb5bc',
    metalness: 0.45,
    roughness: 0.42,
  });
  const railH = 1.05;
  const addRailSegment = (x, z, len, rotY = 0) => {
    const seg = new THREE.Group();
    seg.position.set(x, podiumH, z);
    seg.rotation.y = rotY;
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.08), railMat);
    topBar.position.y = railH;
    const midBar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05, 0.05), railMat);
    midBar.position.y = railH * 0.5;
    seg.add(topBar, midBar);

    const posts = Math.max(2, Math.round(len / 2.2) + 1);
    const postGeo = new THREE.BoxGeometry(0.07, railH, 0.07);
    for (let i = 0; i < posts; i += 1) {
      const px = -len * 0.5 + (i / (posts - 1)) * len;
      const post = new THREE.Mesh(postGeo, railMat);
      post.position.set(px, railH * 0.5, 0);
      seg.add(post);
    }
    g.add(seg);
  };

  // Road-facing (+Z) rail with staircase gap around x = -3..-8
  addRailSegment(8.5, podiumDepth * 0.5 - 0.12, 24.5, 0);
  addRailSegment(-15.5, podiumDepth * 0.5 - 0.12, 10.5, 0);
  addRailSegment(0, -podiumDepth * 0.5 + 0.12, podiumLen - 0.4, 0);
  addRailSegment(podiumLen * 0.5 - 0.12, 0, podiumDepth - 0.4, Math.PI / 2);
  addRailSegment(-podiumLen * 0.5 + 0.12, 0, podiumDepth - 0.4, Math.PI / 2);

  // Brick-stepped access staircase on +Z road side
  const stepMat = new THREE.MeshStandardMaterial({ color: '#9c634f', roughness: 0.9 });
  for (let s = 0; s < 6; s += 1) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.28, 0.45), stepMat);
    step.position.set(-6.5, 0.14 + s * 0.28, podiumDepth * 0.5 + (5 - s) * 0.42);
    step.castShadow = true;
    step.receiveShadow = true;
    g.add(step);
  }

  // 2. Main 2F Barrel-Vault Hall (centered around x = 0.5)
  const hallLen = 20.5;
  const hallDepth = 13.0;
  const wallH = 6.2;
  const { frontTex, rearTex } = getMgmtOfficeFacadeTextures();
  const frontMat = new THREE.MeshStandardMaterial({ map: frontTex, roughness: 0.72 });
  const rearMat = new THREE.MeshStandardMaterial({ map: rearTex, roughness: 0.72 });
  const gableWallMat = new THREE.MeshStandardMaterial({ color: '#f0f0ec', roughness: 0.85 });

  const hallBody = new THREE.Mesh(
    new THREE.BoxGeometry(hallLen, wallH, hallDepth),
    [rearMat, rearMat, gableWallMat, gableWallMat, frontMat, rearMat],
  );
  hallBody.position.set(0.5, podiumH + wallH * 0.5, 0.3);
  hallBody.castShadow = true;
  hallBody.receiveShadow = true;
  g.add(hallBody);

  // Curved arched barrel-vault roof + white arched gable infill
  const halfSpan = hallDepth * 0.5 + 0.4;
  const archRise = 1.85;
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-halfSpan + 0.35, 0);
  gableShape.quadraticCurveTo(0, archRise * 1.9, halfSpan - 0.35, 0);
  gableShape.closePath();

  const gableGeo = new THREE.ExtrudeGeometry(gableShape, {
    depth: hallLen,
    bevelEnabled: false,
    curveSegments: 18,
  });
  const gableMesh = new THREE.Mesh(gableGeo, gableWallMat);
  gableMesh.rotation.y = Math.PI / 2;
  gableMesh.position.set(0.5 - hallLen * 0.5, podiumH + wallH, 0.3);
  gableMesh.castShadow = true;
  g.add(gableMesh);

  // Terracotta-brown curved metal roof shell over the arch
  const roofShellShape = new THREE.Shape();
  const archSteps = 18;
  for (let i = 0; i <= archSteps; i += 1) {
    const t = -1 + (2 * i) / archSteps;
    const x = t * halfSpan;
    const y = archRise * (1 - t * t) + 0.24;
    if (i === 0) roofShellShape.moveTo(x, y);
    else roofShellShape.lineTo(x, y);
  }
  for (let i = archSteps; i >= 0; i -= 1) {
    const t = -1 + (2 * i) / archSteps;
    const x = t * halfSpan;
    const y = archRise * (1 - t * t);
    roofShellShape.lineTo(x, y);
  }
  roofShellShape.closePath();

  const roofShellGeo = new THREE.ExtrudeGeometry(roofShellShape, {
    depth: hallLen + 0.8,
    bevelEnabled: false,
  });
  const terracottaRoofMat = new THREE.MeshStandardMaterial({
    color: '#7c544d',
    roughness: 0.65,
    metalness: 0.12,
  });
  const roofShell = new THREE.Mesh(roofShellGeo, terracottaRoofMat);
  roofShell.rotation.y = Math.PI / 2;
  roofShell.position.set(0.5 - (hallLen + 0.8) * 0.5, podiumH + wallH, 0.3);
  roofShell.castShadow = true;
  g.add(roofShell);

  // 3. SE Courtyard 1F Annex + White Concrete Pergola Colonnade (kept clear of each other)
  const annexMat = new THREE.MeshStandardMaterial({ color: '#ededeb', roughness: 0.85 });
  const annexBody = new THREE.Mesh(new THREE.BoxGeometry(9.5, 3.6, 6.2), annexMat);
  annexBody.position.set(-14.6, podiumH + 1.8, 1.4);
  annexBody.castShadow = true;
  annexBody.receiveShadow = true;
  g.add(annexBody);

  // White pergola colonnade extending beside the courtyard wing
  const colGeo = new THREE.BoxGeometry(0.45, 3.6, 0.45);
  const beamXGeo = new THREE.BoxGeometry(10.5, 0.35, 0.35);
  const beamZGeo = new THREE.BoxGeometry(0.35, 0.35, 5.0);
  for (const cx of [-19.5, -16.2, -12.9, -9.6]) {
    for (const cz of [-6.8, -2.2]) {
      const col = new THREE.Mesh(colGeo, annexMat);
      col.position.set(cx, podiumH + 1.8, cz);
      col.castShadow = true;
      g.add(col);
    }
    const crossBeam = new THREE.Mesh(beamZGeo, annexMat);
    crossBeam.position.set(cx, podiumH + 3.72, -4.5);
    crossBeam.castShadow = true;
    g.add(crossBeam);
  }
  for (const bz of [-6.8, -4.5, -2.2]) {
    const longBeam = new THREE.Mesh(beamXGeo, annexMat);
    longBeam.position.set(-14.55, podiumH + 3.9, bz);
    longBeam.castShadow = true;
    g.add(longBeam);
  }

  // 4. Secondary NW Wing with dark charcoal sloped roof (x = +14.8)
  const nwBody = new THREE.Mesh(new THREE.BoxGeometry(8.8, 4.4, 11.4), rearMat);
  nwBody.position.set(15.2, podiumH + 2.2, -0.4);
  nwBody.castShadow = true;
  nwBody.receiveShadow = true;
  const nwRoof = new THREE.Mesh(
    new THREE.BoxGeometry(9.2, 0.55, 11.8),
    new THREE.MeshStandardMaterial({ color: '#484d52', roughness: 0.72 }),
  );
  nwRoof.position.set(15.2, podiumH + 4.65, -0.4);
  nwRoof.rotation.z = -0.08;
  nwRoof.castShadow = true;
  g.add(nwBody, nwRoof);

  // 5. Three metallic flagpoles along road-facing terrace edge
  const poleMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    metalness: 0.75,
    roughness: 0.3,
  });
  const poleGeo = new THREE.CylinderGeometry(0.05, 0.07, 7.2, 8);
  for (const fx of [11.5, 14.0, 16.5]) {
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.set(fx, podiumH + 3.6, podiumDepth * 0.5 - 0.65);
    pole.castShadow = true;
    g.add(pole);
  }

  return g;
}

function buildLowRiseFacility(bldg) {
  const g = new THREE.Group();
  const isCommercial = bldg.type === 'commercial';

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = isCommercial ? '#8a735b' : '#a8a298';
  ctx.fillRect(0, 0, 512, 128);

  // Storefront glass bays across 1F & 2F
  const bays = isCommercial ? 8 : 5;
  const bayW = 512 / bays;
  for (let i = 0; i < bays; i += 1) {
    const x = i * bayW;
    ctx.fillStyle = '#2c4152';
    ctx.fillRect(x + 6, 18, bayW - 12, 42);
    ctx.fillRect(x + 6, 72, bayW - 12, 46);
    ctx.fillStyle = 'rgba(180, 218, 242, 0.25)';
    ctx.fillRect(x + 8, 20, (bayW - 16) * 0.45, 38);
    ctx.fillRect(x + 8, 74, (bayW - 16) * 0.45, 42);
  }
  // Signboard fascia band
  ctx.fillStyle = isCommercial ? '#3d4550' : '#4a5562';
  ctx.fillRect(0, 56, 512, 12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const wallMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#6b7570', roughness: 0.9 });

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(bldg.lengthM, bldg.heightM, bldg.depthM),
    [wallMat, wallMat, roofMat, roofMat, wallMat, wallMat],
  );
  body.position.y = bldg.heightM * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  return g;
}

function buildLowDetailMassing(bldg) {
  const g = new THREE.Group();

  if (bldg.type === 'commercial' || bldg.type === 'community') {
    return buildLowRiseFacility(bldg);
  }

  if (bldg.type === 'mgmt-office') {
    const { frontTex, rearTex } = getMgmtOfficeFacadeTextures();
    const frontMat = new THREE.MeshStandardMaterial({ map: frontTex, roughness: 0.78 });
    const rearMat = new THREE.MeshStandardMaterial({ map: rearTex, roughness: 0.78 });
    const roofMat = new THREE.MeshStandardMaterial({ color: '#7c544d', roughness: 0.75 });
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(bldg.lengthM, bldg.heightM, bldg.depthM),
      [rearMat, rearMat, roofMat, rearMat, frontMat, rearMat],
    );
    body.position.y = bldg.heightM * 0.5;
    body.castShadow = true;
    g.add(body);
    return g;
  }

  if (bldg.type === 'tower-l') {
    const wingDepth = bldg.depthM * 0.48;
    const wingWidth = bldg.lengthM * 0.48;
    const { materials } = createWingMaterials(bldg.id, bldg.lengthM, bldg.floors);
    const towerSideMat = new THREE.MeshStandardMaterial({
      map: getTowerSideWallTexture(bldg.id, bldg.floors),
      roughness: 0.88,
    });
    const lMaterials = [
      towerSideMat,
      towerSideMat,
      materials[2],
      towerSideMat,
      materials[4],
      materials[5],
    ];

    const barA = new THREE.Mesh(
      new THREE.BoxGeometry(bldg.lengthM, bldg.heightM, wingDepth),
      lMaterials,
    );
    barA.position.set(0, bldg.heightM * 0.5, bldg.depthM * 0.26);
    barA.castShadow = true;

    const barBLen = bldg.depthM - wingDepth;
    const barBSpec = createWingMaterials(bldg.id, barBLen, bldg.floors);
    const barB = new THREE.Mesh(
      new THREE.BoxGeometry(barBLen, bldg.heightM, wingWidth),
      [
        towerSideMat,
        towerSideMat,
        barBSpec.materials[2],
        towerSideMat,
        barBSpec.materials[4],
        barBSpec.materials[5],
      ],
    );
    barB.rotation.y = Math.PI / 2;
    barB.position.set(bldg.lengthM * 0.26, bldg.heightM * 0.5, -wingDepth * 0.5);
    barB.castShadow = true;

    g.add(barA, barB);
    return g;
  }

  if (bldg.type === 'stepped-slab') {
    const halfLen = bldg.lengthM * 0.5;
    const stepFloors = bldg.stepFloors || bldg.floors - 3;
    const stepHeight = bldg.stepHeightM || bldg.heightM - 8.7;
    const seDepth = bldg.depthM - 0.06;
    const nwSpec = createWingMaterials(bldg.id, halfLen, bldg.floors);
    const seSpec = createWingMaterials(bldg.id, halfLen, stepFloors);

    const nwBody = new THREE.Mesh(
      new THREE.BoxGeometry(halfLen, bldg.heightM, bldg.depthM),
      nwSpec.materials,
    );
    nwBody.position.set(halfLen * 0.5, bldg.heightM * 0.5, 0);
    nwBody.castShadow = true;

    const seBody = new THREE.Mesh(
      new THREE.BoxGeometry(halfLen, stepHeight, seDepth),
      seSpec.materials,
    );
    seBody.position.set(-halfLen * 0.5, stepHeight * 0.5, 0);
    seBody.castShadow = true;

    g.add(nwBody, seBody);
    return g;
  }

  const { materials } = createWingMaterials(bldg.id, bldg.lengthM, bldg.floors);
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(bldg.lengthM, bldg.heightM, bldg.depthM),
    materials,
  );
  body.position.y = bldg.heightM * 0.5;
  body.castShadow = true;
  g.add(body);
  return g;
}

/**
 * Updates the LOD detail switch distance on all building LOD nodes.
 */
export function updateBuildingLodDistances(root, distanceM) {
  if (!root) return;
  root.traverse((obj) => {
    if (obj.isLOD && obj.userData.isBuildingLod && obj.levels.length > 1) {
      obj.levels[1].distance = distanceM;
    }
  });
}

/**
 * Builds all District buildings (slabs, stepped slabs, L-shaped towers, management office, low-rise facilities)
 * using 2-level THREE.LOD and cached real-facade textures.
 */
export function buildDistrictBuildings(buildings = []) {
  const group = new THREE.Group();
  group.name = 'DistrictBuildingsGroup';

  for (const bldg of buildings) {
    let detailed;
    if (bldg.type === 'stepped-slab') {
      detailed = buildSteppedSlabDetailed(bldg);
    } else if (bldg.type === 'tower-l') {
      detailed = buildLShapedTowerDetailed(bldg);
    } else if (bldg.type === 'tower') {
      detailed = buildTowerDetailed(bldg);
    } else if (bldg.type === 'mgmt-office') {
      detailed = buildManagementOfficeDetailed(bldg);
    } else if (bldg.type === 'commercial' || bldg.type === 'community') {
      detailed = buildLowRiseFacility(bldg);
    } else {
      detailed = buildLinearSlabDetailed(bldg);
    }

    const lod = new THREE.LOD();
    lod.name = bldg.id;
    lod.userData.isBuildingLod = true;
    lod.position.set(bldg.localX, 0, bldg.localZ);
    lod.rotation.y = THREE.MathUtils.degToRad(bldg.rotYDeg || 0);
    lod.addLevel(detailed, 0);
    lod.addLevel(buildLowDetailMassing(bldg), 550);

    group.add(lod);
  }

  return group;
}

export const buildProvisionalBuildings = buildDistrictBuildings;
