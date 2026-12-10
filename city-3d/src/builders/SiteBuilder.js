import * as THREE from 'three';

function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function createParkingTexture(widthM, depthM, orientation) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#474d55';
  ctx.fillRect(0, 0, 256, 256);

  // Center drive aisle + parking stalls on both sides
  ctx.fillStyle = '#3c4148';
  if (orientation === 'NS') {
    ctx.fillRect(82, 0, 92, 256);
    ctx.fillStyle = '#e2e8f0';
    const slots = Math.max(4, Math.round(depthM / 2.7));
    const step = 256 / slots;
    for (let i = 0; i <= slots; i += 1) {
      const y = i * step;
      ctx.fillRect(6, y - 1, 74, 2);
      ctx.fillRect(176, y - 1, 74, 2);
    }
  } else {
    ctx.fillRect(0, 82, 256, 92);
    ctx.fillStyle = '#e2e8f0';
    const slots = Math.max(4, Math.round(widthM / 2.7));
    const step = 256 / slots;
    for (let i = 0; i <= slots; i += 1) {
      const x = i * step;
      ctx.fillRect(x - 1, 6, 2, 74);
      ctx.fillRect(x - 1, 176, 2, 74);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSportsCourtTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#2d6a54';
  ctx.fillRect(0, 0, 256, 192);
  ctx.strokeStyle = '#f1f5f9';
  ctx.lineWidth = 3;
  ctx.strokeRect(14, 14, 228, 164);
  ctx.beginPath();
  ctx.moveTo(128, 14);
  ctx.lineTo(128, 178);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(128, 96, 24, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function isInsideAnyBuilding(x, z, buildings, margin = 3.5) {
  for (const b of buildings) {
    const rot = ((b.rotYDeg || 0) % 180) !== 0;
    const halfW = (rot ? b.depthM : b.lengthM) * 0.5 + margin;
    const halfD = (rot ? b.lengthM : b.depthM) * 0.5 + margin;
    if (Math.abs(x - b.localX) <= halfW && Math.abs(z - b.localZ) <= halfD) {
      return true;
    }
  }
  return false;
}

function buildInteriorTrees(siteFeatures, buildings) {
  const group = new THREE.Group();
  group.name = 'InteriorLandscapingTrees';

  const rand = seededRandom(707);
  const specs = [];

  // 1. Trees ringing the two main plazas
  for (const plaza of siteFeatures.plazas || []) {
    const ringCount = 12;
    for (let i = 0; i < ringCount; i += 1) {
      const a = (i / ringCount) * Math.PI * 2 + rand() * 0.2;
      const r = plaza.radiusM + 2.2;
      const tx = plaza.x + Math.cos(a) * r;
      const tz = plaza.z + Math.sin(a) * r;
      if (!isInsideAnyBuilding(tx, tz, buildings)) {
        specs.push({ x: tx, z: tz, scale: 0.78 + rand() * 0.35, blossom: rand() > 0.7, tone: rand() });
      }
    }
  }

  // 2. White-blossoming trees & green shrubs along SE building front yards (동앞마당)
  for (let x = -136; x <= 140; x += 11) {
    const tz = 81.5 + (rand() - 0.5) * 2.2;
    if (!isInsideAnyBuilding(x, tz, buildings, 2.0)) {
      specs.push({
        x,
        z: tz,
        scale: 0.72 + rand() * 0.3,
        blossom: rand() > 0.42, // captures the flowering white trees in facade-front-ref.jpg
        tone: rand(),
      });
    }
  }

  // 3. Trees surrounding playgrounds & central green corridor
  for (const pg of siteFeatures.playgrounds || []) {
    const perimeterPts = [
      [pg.x - pg.widthM * 0.55, pg.z - pg.depthM * 0.55],
      [pg.x + pg.widthM * 0.55, pg.z - pg.depthM * 0.55],
      [pg.x - pg.widthM * 0.55, pg.z + pg.depthM * 0.55],
      [pg.x + pg.widthM * 0.55, pg.z + pg.depthM * 0.55],
    ];
    for (const [tx, tz] of perimeterPts) {
      if (!isInsideAnyBuilding(tx, tz, buildings)) {
        specs.push({ x: tx, z: tz, scale: 0.8 + rand() * 0.3, blossom: rand() > 0.75, tone: rand() });
      }
    }
  }

  // 4. Scattered courtyard trees along walkways
  const courtyardSpots = [
    [-85, -18], [-85, 10], [-20, -4], [44, -4], [94, -18], [94, 10],
    [-148, -24], [-148, 42], [116, 48], [134, -42],
  ];
  for (const [tx, tz] of courtyardSpots) {
    if (!isInsideAnyBuilding(tx, tz, buildings)) {
      specs.push({ x: tx, z: tz, scale: 0.85 + rand() * 0.35, blossom: rand() > 0.65, tone: rand() });
    }
  }

  if (specs.length === 0) return group;

  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.24, 2.5, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4738, roughness: 0.92 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, specs.length);
  trunks.castShadow = true;

  const crownGeo = new THREE.DodecahedronGeometry(2.1, 1);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, specs.length);
  crowns.castShadow = true;
  crowns.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  specs.forEach((s, i) => {
    dummy.position.set(s.x, 1.25 * s.scale, s.z);
    dummy.rotation.set(0, s.tone * Math.PI * 2, 0);
    dummy.scale.set(s.scale, s.scale, s.scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(s.x, 3.6 * s.scale, s.z);
    dummy.scale.set(s.scale * 1.08, s.scale * 0.9, s.scale * 1.08);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);

    if (s.blossom) {
      // Soft cream-white blossoms mixed with light spring green (Chionanthus / 이팝나무 vibe)
      color.setHSL(0.24, 0.16, 0.72 + s.tone * 0.14);
    } else {
      color.setHSL(0.29 + (s.tone - 0.5) * 0.04, 0.38, 0.27 + s.tone * 0.09);
    }
    crowns.setColorAt(i, color);
  });

  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;

  group.add(trunks, crowns);
  return group;
}

/**
 * Builds internal complex roads/walkways, circular plazas, playgrounds, sports court, parking, and interior trees.
 */
export function buildSiteFeatures(siteFeatures = {}, buildings = []) {
  const siteGroup = new THREE.Group();
  siteGroup.name = 'SiteFeaturesGroup';

  // 1. Base paved walkways & internal drives (staggered Y to prevent crossing overlap)
  const roadMat = new THREE.MeshStandardMaterial({ color: '#787e85', roughness: 0.9 });
  (siteFeatures.internalRoads || []).forEach((r, idx) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(r.widthM, r.lengthM), roadMat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(r.x, 0.1 + idx * 0.012, r.z);
    mesh.receiveShadow = true;
    siteGroup.add(mesh);
  });

  // 2. Surface parking bays
  for (const pk of siteFeatures.parkingZones || []) {
    const pkMat = new THREE.MeshStandardMaterial({
      map: createParkingTexture(pk.widthM, pk.depthM, pk.orientation),
      roughness: 0.88,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(pk.widthM, pk.depthM), pkMat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(pk.x, 0.19, pk.z);
    mesh.receiveShadow = true;
    siteGroup.add(mesh);
  }

  // 3. Circular feature plazas
  const outerPlazaMat = new THREE.MeshStandardMaterial({ color: '#b4afa4', roughness: 0.86 });
  const innerRingMat = new THREE.MeshStandardMaterial({ color: '#8f969e', roughness: 0.85 });
  const planterMat = new THREE.MeshStandardMaterial({ color: '#456b43', roughness: 0.92 });
  for (const plaza of siteFeatures.plazas || []) {
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(plaza.radiusM, plaza.radiusM, 0.14, 32), outerPlazaMat);
    outer.position.set(plaza.x, 0.22, plaza.z);
    outer.receiveShadow = true;

    const inner = new THREE.Mesh(
      new THREE.CylinderGeometry(plaza.radiusM * 0.62, plaza.radiusM * 0.62, 0.18, 28),
      innerRingMat,
    );
    inner.position.set(plaza.x, 0.26, plaza.z);

    const centerPlanter = new THREE.Mesh(
      new THREE.CylinderGeometry(plaza.radiusM * 0.28, plaza.radiusM * 0.3, 0.45, 20),
      planterMat,
    );
    centerPlanter.position.set(plaza.x, 0.42, plaza.z);
    centerPlanter.castShadow = true;

    siteGroup.add(outer, inner, centerPlanter);
  }

  // 4. Playgrounds
  const pgPadMat = new THREE.MeshStandardMaterial({ color: '#c87e52', roughness: 0.85 });
  const pgCenterMat = new THREE.MeshStandardMaterial({ color: '#589772', roughness: 0.85 });
  const playStructMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.55 });
  for (const pg of siteFeatures.playgrounds || []) {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(pg.widthM, 0.12, pg.depthM), pgPadMat);
    pad.position.set(pg.x, 0.21, pg.z);
    pad.receiveShadow = true;

    const inner = new THREE.Mesh(
      new THREE.CylinderGeometry(Math.min(pg.widthM, pg.depthM) * 0.28, Math.min(pg.widthM, pg.depthM) * 0.28, 0.14, 18),
      pgCenterMat,
    );
    inner.position.set(pg.x, 0.24, pg.z);

    const playHouse = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.8, 2.6), playStructMat);
    playHouse.position.set(pg.x, 1.4, pg.z);
    playHouse.castShadow = true;

    siteGroup.add(pad, inner, playHouse);
  }

  // 5. Resident sports court (주민운동시설)
  if (siteFeatures.sportsCourt) {
    const sc = siteFeatures.sportsCourt;
    const courtMat = new THREE.MeshStandardMaterial({
      map: createSportsCourtTexture(),
      roughness: 0.82,
    });
    const court = new THREE.Mesh(new THREE.PlaneGeometry(sc.widthM, sc.depthM), courtMat);
    court.rotation.x = -Math.PI / 2;
    court.position.set(sc.x, 0.2, sc.z);
    court.receiveShadow = true;
    siteGroup.add(court);
  }

  const siteTreesGroup = buildInteriorTrees(siteFeatures, buildings);
  return { siteGroup, siteTreesGroup };
}
