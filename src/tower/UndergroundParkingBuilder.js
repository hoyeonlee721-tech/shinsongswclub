import * as THREE from 'three';

function createParkingEpoxyTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Dark slate epoxy driving lane background
  ctx.fillStyle = '#3f4752';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle floor aggregate/shine bands
  ctx.fillStyle = '#346652';
  ctx.fillRect(24, 96, 464, 148);
  ctx.fillRect(24, 286, 464, 148);

  // Crisp white parking stall dividers
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4;
  for (let i = 0; i <= 8; i += 1) {
    const x = 24 + (i * 464) / 8;
    ctx.beginPath();
    ctx.moveTo(x, 96);
    ctx.lineTo(x, 244);
    ctx.moveTo(x, 286);
    ctx.lineTo(x, 434);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(24, 170);
  ctx.lineTo(488, 170);
  ctx.moveTo(24, 360);
  ctx.lineTo(488, 360);
  ctx.stroke();

  // Yellow driving aisle center dashed line & arrows
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 5;
  ctx.setLineDash([22, 18]);
  ctx.beginPath();
  ctx.moveTo(0, 48);
  ctx.lineTo(512, 48);
  ctx.moveTo(0, 474);
  ctx.lineTo(512, 474);
  ctx.stroke();
  ctx.setLineDash([]);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.anisotropy = 8;
  return tex;
}

function createParkingSignTexture(title, bgColor = '#1e293b', accent = '#22c55e') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 18, 128);
  ctx.fillRect(494, 0, 18, 128);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 42px "Pretendard", "Malgun Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Builds 4 underground parking levels (B3-B6), dual switchback concrete ramps,
 * color-coded structural zones, EV charging zone, instanced parked cars,
 * lit elevator vestibules, and surface/basement vehicle + pedestrian exits.
 */
export function buildUndergroundParking(parkingRoot, exitsGroup) {
  const basementFloorGroups = new Map();
  const rampsGroup = new THREE.Group();
  rampsGroup.name = 'ParkingRampsGroup';
  parkingRoot.add(rampsGroup);

  const epoxyTex = createParkingEpoxyTexture();
  const floorMat = new THREE.MeshStandardMaterial({
    map: epoxyTex,
    roughness: 0.72,
    metalness: 0.08,
  });
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.88,
    side: THREE.DoubleSide,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  const ductMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.55,
    roughness: 0.4,
  });
  const ledMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xe0f2fe,
    emissiveIntensity: 0.95,
  });
  const bumperMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.65 });
  const vestGlassMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.36,
    roughness: 0.14,
    side: THREE.DoubleSide,
  });

  const zoneColors = {
    A: new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6 }),
    B: new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.6 }),
    C: new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.6 }),
    D: new THREE.MeshStandardMaterial({ color: 0xa855f7, roughness: 0.6 }),
  };
  const colBodyMat = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.75 });
  const evBayMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.72 });
  const evChargerMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.4 });
  const signVestMat = new THREE.MeshBasicMaterial({
    map: createParkingSignTexture('엘리베이터 · EXIT', '#0f172a', '#38bdf8'),
  });
  const signExitDirMat = new THREE.MeshBasicMaterial({
    map: createParkingSignTexture('출구 EXIT ↑', '#064e3b', '#22c55e'),
  });

  const carColors = [0xf8fafc, 0xcbd5e1, 0x475569, 0x1e293b, 0x1e3a8a, 0x7f1d1d];
  const carCabinMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.22, metalness: 0.55 });
  const carBodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.32, metalness: 0.45 });

  const floorHeight = 4.5;
  const footprint = 280;
  const halfFoot = footprint * 0.5;
  const colCoords = [-116, -84, -52, -18, 18, 52, 84, 116];

  const isInCoreOrRamp = (x, z) => {
    if (Math.hypot(x + 58, z) < 20 || Math.hypot(x - 58, z) < 20 || Math.hypot(x, z - 62) < 16) return true;
    if (Math.abs(x) > 100 && Math.abs(z) < 54) return true;
    return false;
  };

  const basementSpecs = [
    { floor: -3, label: 'B3', y: -18.5 },
    { floor: -4, label: 'B4', y: -23.0 },
    { floor: -5, label: 'B5', y: -27.5 },
    { floor: -6, label: 'B6', y: -32.0 },
  ];

  const colGeo = new THREE.BoxGeometry(1.15, floorHeight - 0.15, 1.15);
  const bandGeo = new THREE.BoxGeometry(1.22, 0.7, 1.22);
  const bumpGeo = new THREE.BoxGeometry(1.26, 0.5, 1.26);
  const ledGeo = new THREE.BoxGeometry(5.5, 0.08, 0.35);
  const ductGeo = new THREE.BoxGeometry(180, 0.45, 1.4);
  const carBodyGeo = new THREE.BoxGeometry(1.85, 0.72, 4.35);
  const carCabinGeo = new THREE.BoxGeometry(1.55, 0.54, 2.2);

  for (const spec of basementSpecs) {
    const fg = new THREE.Group();
    fg.name = `ParkingLevel_${spec.label}`;
    fg.position.y = spec.y;
    parkingRoot.add(fg);
    basementFloorGroups.set(spec.floor, fg);

    // 1. Floor slab & perimeter retaining walls & ceiling slab
    const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(footprint, footprint), floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = true;
    fg.add(floorMesh);

    const ceilMesh = new THREE.Mesh(new THREE.PlaneGeometry(footprint, footprint), ceilingMat);
    ceilMesh.rotation.x = Math.PI / 2;
    ceilMesh.position.y = floorHeight - 0.05;
    fg.add(ceilMesh);

    for (const [wx, wz, ry] of [
      [0, -halfFoot, 0],
      [0, halfFoot, Math.PI],
      [-halfFoot, 0, Math.PI / 2],
      [halfFoot, 0, -Math.PI / 2],
    ]) {
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(footprint, floorHeight), wallMat);
      wall.position.set(wx, floorHeight * 0.5, wz);
      wall.rotation.y = ry;
      fg.add(wall);
    }

    // 2. Overhead HVAC ventilation ducts & LED strips
    for (const dz of [-72, -24, 24, 72]) {
      const duct = new THREE.Mesh(ductGeo, ductMat);
      duct.position.set(0, floorHeight - 0.38, dz);
      fg.add(duct);
    }

    const ledPositions = [];
    for (let x = -90; x <= 90; x += 22) {
      for (let z = -84; z <= 84; z += 28) {
        ledPositions.push([x, z]);
      }
    }
    const ledInst = new THREE.InstancedMesh(ledGeo, ledMat, ledPositions.length);
    const dummy = new THREE.Object3D();
    ledPositions.forEach(([lx, lz], i) => {
      dummy.position.set(lx, floorHeight - 0.14, lz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      ledInst.setMatrixAt(i, dummy.matrix);
    });
    ledInst.instanceMatrix.needsUpdate = true;
    fg.add(ledInst);

    // 3. Color-coded structural columns (A/B/C/D zones)
    const zoneCols = { A: [], B: [], C: [], D: [] };
    for (const cx of colCoords) {
      for (const cz of colCoords) {
        if (isInCoreOrRamp(cx, cz)) continue;
        const zKey = cx < 0 ? (cz < 0 ? 'A' : 'C') : (cz < 0 ? 'B' : 'D');
        zoneCols[zKey].push([cx, cz]);
      }
    }

    const allCols = [...zoneCols.A, ...zoneCols.B, ...zoneCols.C, ...zoneCols.D];
    const colInst = new THREE.InstancedMesh(colGeo, colBodyMat, allCols.length);
    const bumpInst = new THREE.InstancedMesh(bumpGeo, bumperMat, allCols.length);
    allCols.forEach(([cx, cz], i) => {
      dummy.position.set(cx, (floorHeight - 0.15) * 0.5, cz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      colInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(cx, 0.26, cz);
      dummy.updateMatrix();
      bumpInst.setMatrixAt(i, dummy.matrix);
    });
    colInst.instanceMatrix.needsUpdate = true;
    bumpInst.instanceMatrix.needsUpdate = true;
    fg.add(colInst, bumpInst);

    for (const [zKey, list] of Object.entries(zoneCols)) {
      if (list.length === 0) continue;
      const bandInst = new THREE.InstancedMesh(bandGeo, zoneColors[zKey], list.length);
      list.forEach(([cx, cz], i) => {
        dummy.position.set(cx, 2.35, cz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        bandInst.setMatrixAt(i, dummy.matrix);
      });
      bandInst.instanceMatrix.needsUpdate = true;
      fg.add(bandInst);
    }

    // 4. B3 EV Charging Zone (Zone A)
    if (spec.floor === -3) {
      const evFloor = new THREE.Mesh(new THREE.PlaneGeometry(36, 12), evBayMat);
      evFloor.rotation.x = -Math.PI / 2;
      evFloor.position.set(-56, 0.02, -56);
      fg.add(evFloor);

      for (let ex = -70; ex <= -42; ex += 7) {
        const charger = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.5, 0.35), evChargerMat);
        charger.position.set(ex, 0.75, -61);
        fg.add(charger);
      }
    }

    // 5. Overhead directional signs (EXIT & Elevator directions)
    for (const [sx, sz, ry] of [
      [-65, -24, 0],
      [65, 24, 0],
      [0, -45, Math.PI / 2],
      [0, 32, Math.PI / 2],
    ]) {
      const hang = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.15, 0.16), signExitDirMat);
      hang.position.set(sx, floorHeight - 0.85, sz);
      hang.rotation.y = ry;
      fg.add(hang);
    }

    // 6. Lit glass-walled elevator vestibules (Mall Shuttle & Express Bank Links)
    for (const [vx, vz] of [
      [-58, 16],
      [58, 16],
      [0, 62],
    ]) {
      const vg = new THREE.Group();
      vg.position.set(vx, 0, vz);

      const glassBox = new THREE.Mesh(new THREE.BoxGeometry(9.2, 3.3, 6.2), vestGlassMat);
      glassBox.position.y = 1.65;
      const header = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.9, 6.4), signVestMat);
      header.position.y = 3.7;
      vg.add(glassBox, header);
      fg.add(vg);
    }

    // 7. Instanced stylized parked cars (~45% occupancy across parking bays)
    const rand = seededRand(900 + Math.abs(spec.floor) * 137);
    const carSpecs = [];
    for (const bayZ of [-84, -68, -38, -22, 22, 38, 68, 84]) {
      for (let bx = -76; bx <= 76; bx += 3.6) {
        if (isInCoreOrRamp(bx, bayZ)) continue;
        if (rand() > 0.44) continue;
        carSpecs.push({
          x: bx + (rand() - 0.5) * 0.25,
          z: bayZ,
          rotY: rand() > 0.5 ? 0 : Math.PI,
          colHex: carColors[Math.floor(rand() * carColors.length)],
        });
      }
    }

    if (carSpecs.length > 0) {
      const bodies = new THREE.InstancedMesh(carBodyGeo, carBodyMat, carSpecs.length);
      const cabins = new THREE.InstancedMesh(carCabinGeo, carCabinMat, carSpecs.length);
      const col = new THREE.Color();

      carSpecs.forEach((c, i) => {
        dummy.rotation.set(0, c.rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.position.set(c.x, 0.44, c.z);
        dummy.updateMatrix();
        bodies.setMatrixAt(i, dummy.matrix);

        col.setHex(c.colHex);
        bodies.setColorAt(i, col);

        dummy.position.set(c.x, 1.04, c.z - Math.cos(c.rotY) * 0.2);
        dummy.updateMatrix();
        cabins.setMatrixAt(i, dummy.matrix);
      });
      bodies.instanceMatrix.needsUpdate = true;
      cabins.instanceMatrix.needsUpdate = true;
      if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
      fg.add(bodies, cabins);
    }
  }

  // 8. Dual Switchback Concrete Vehicle Ramps (Ground <-> B3 <-> B4 <-> B5 <-> B6)
  const rampMat = new THREE.MeshStandardMaterial({
    color: 0x4b5563,
    roughness: 0.82,
    side: THREE.DoubleSide,
  });
  const rampWallMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.72 });

  const buildRampSegment = (x0, y0, z0, x1, y1, z1, width = 8.4) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dz = z1 - z0;
    const horizLen = Math.hypot(dx, dz);
    const fullLen = Math.hypot(horizLen, dy);

    const g = new THREE.Group();
    g.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
    g.rotation.order = 'YXZ';
    g.rotation.y = Math.atan2(dx, dz);
    g.rotation.x = -Math.atan2(dy, horizLen);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(width, 0.35, fullLen), rampMat);
    const wallL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.2, fullLen), rampWallMat);
    wallL.position.set(-width * 0.5 + 0.2, 0.75, 0);
    const wallR = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.2, fullLen), rampWallMat);
    wallR.position.set(width * 0.5 - 0.2, 0.75, 0);
    g.add(deck, wallL, wallR);
    rampsGroup.add(g);
  };

  // West Ramp (Ground -178,-50 -> B3 -> B4 -> B5 -> B6)
  buildRampSegment(-178, 0.0, -50, -120, -18.5, -24);
  buildRampSegment(-120, -18.5, -14, -120, -23.0, 26);
  buildRampSegment(-120, -23.0, 26, -108, -27.5, -18);
  buildRampSegment(-108, -27.5, -18, -108, -32.0, 22);

  // East Exit Ramp (B6 -> B5 -> B4 -> B3 -> Ground +178,+50)
  buildRampSegment(108, -32.0, -22, 108, -27.5, 18);
  buildRampSegment(108, -27.5, 18, 120, -23.0, -26);
  buildRampSegment(120, -23.0, -26, 120, -18.5, 14);
  buildRampSegment(120, -18.5, 24, 178, 0.0, 50);

  // 9. Ground Vehicle Entry/Exit Portals + 4 Pedestrian Exit Pavilions (1번 ~ 4번 출구)
  const portalWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f9, roughness: 0.45 });
  const portalGlassMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.44,
    roughness: 0.14,
    side: THREE.DoubleSide,
  });
  const barrierMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5 });

  const exitPortals = [];

  const buildVehiclePortal = (x, z, rotY, labelText, destFloor, destX, destZ) => {
    const pg = new THREE.Group();
    pg.position.set(x, 0, z);
    pg.rotation.y = rotY;

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(12, 0.85, 14), portalWhiteMat);
    canopy.position.y = 4.2;
    canopy.castShadow = true;

    const colL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 4.2, 1.2), portalWhiteMat);
    colL.position.set(-5.4, 2.1, 0);
    const colR = new THREE.Mesh(new THREE.BoxGeometry(0.9, 4.2, 1.2), portalWhiteMat);
    colR.position.set(5.4, 2.1, 0);

    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(11.2, 1.7),
      new THREE.MeshBasicMaterial({ map: createParkingSignTexture(labelText, '#0f172a', '#22c55e') }),
    );
    sign.position.set(0, 4.25, 7.06);

    const gateArm = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, 0.12), barrierMat);
    gateArm.position.set(-2.5, 1.1, 5.2);

    pg.add(canopy, colL, colR, sign, gateArm);
    exitsGroup.add(pg);

    exitPortals.push({
      id: `vehicle-${destFloor}`,
      label: labelText,
      x,
      y: 0,
      z,
      destFloor,
      destX,
      destZ,
    });
  };

  buildVehiclePortal(-178, -50, Math.PI * 0.5, '주차장 입구·출구 IN', -3, -106, -15);
  buildVehiclePortal(178, 50, -Math.PI * 0.5, '주차장 출구 EXIT', -3, 106, 15);

  // Visible ground-level asphalt approach driveways (from +/-235m Songdo avenues) + sloped open ramp trenches
  const roadAsphaltMat = new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.88 });
  const yellowLineMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.65 });
  const whiteLineMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65 });
  const trenchWallMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72 });
  const portalDarkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 });
  const bollardMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 });

  const buildSurfaceDrivewayAndTrench = (isWest) => {
    const dir = isWest ? -1 : 1;
    const portalX = dir * 178;
    const roadX = dir * 235;
    const z = isWest ? -50 : 50;
    const roadLen = Math.abs(roadX - portalX) + 8;
    const midRoadX = (portalX + roadX) * 0.5;

    // 2-lane asphalt driveway connecting Songdo avenue (x=+/-235) to parking portal (x=+/-178)
    const driveway = new THREE.Mesh(new THREE.BoxGeometry(roadLen, 0.12, 11.4), roadAsphaltMat);
    driveway.position.set(midRoadX, 0.08, z);
    driveway.receiveShadow = true;
    exitsGroup.add(driveway);

    // Center yellow double line & white edge lines
    for (const dy of [-0.22, 0.22]) {
      const yLine = new THREE.Mesh(new THREE.BoxGeometry(roadLen, 0.02, 0.16), yellowLineMat);
      yLine.position.set(midRoadX, 0.15, z + dy);
      exitsGroup.add(yLine);
    }
    for (const ez of [-5.2, 5.2]) {
      const wLine = new THREE.Mesh(new THREE.BoxGeometry(roadLen, 0.02, 0.2), whiteLineMat);
      wLine.position.set(midRoadX, 0.15, z + ez);
      exitsGroup.add(wLine);
    }

    // Open sloped concrete vehicle ramp descending from portalX (y=0) toward basement (y=-5.4m)
    const trenchInnerX = dir * 150;
    const dx = trenchInnerX - portalX;
    const dy = -5.4;
    const horiz = Math.abs(dx);
    const fullLen = Math.hypot(horiz, dy);
    const slopeAngle = Math.atan2(-dy, horiz);

    const trench = new THREE.Group();
    trench.position.set((portalX + trenchInnerX) * 0.5, dy * 0.5, z);

    const rampDeck = new THREE.Mesh(new THREE.BoxGeometry(fullLen, 0.35, 10.6), roadAsphaltMat);
    rampDeck.rotation.z = isWest ? -slopeAngle : slopeAngle;
    trench.add(rampDeck);

    // Side concrete retaining walls & safety curbs
    for (const wz of [-5.5, 5.5]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(horiz, 6.2, 0.55), trenchWallMat);
      wall.position.set(0, 0.2, wz);
      trench.add(wall);
    }

    // Dark tunnel mouth + clearance bar at underground entry
    const tunnelMouth = new THREE.Mesh(new THREE.BoxGeometry(1.2, 4.4, 10.4), portalDarkMat);
    tunnelMouth.position.set(isWest ? horiz * 0.5 - 0.8 : -horiz * 0.5 + 0.8, -0.8, 0);
    trench.add(tunnelMouth);

    const clearanceBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.35, 0.65, 10.6),
      new THREE.MeshBasicMaterial({
        map: createParkingSignTexture(isWest ? '지하주차장 진입 · 높이제한 2.3m' : '지상 출차 방향 · 서행', '#1e293b', '#facc15'),
      }),
    );
    clearanceBar.position.set(isWest ? -horiz * 0.32 : horiz * 0.32, 3.1, 0);
    clearanceBar.rotation.y = isWest ? -Math.PI * 0.5 : Math.PI * 0.5;
    trench.add(clearanceBar);

    // Safety bollards along approach curb
    for (let i = 0; i < 4; i += 1) {
      const bx = portalX + dir * (6 + i * 10);
      for (const bz of [z - 5.9, z + 5.9]) {
        const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.9, 8), bollardMat);
        bollard.position.set(bx, 0.52, bz);
        exitsGroup.add(bollard);
      }
    }

    exitsGroup.add(trench);
  };

  buildSurfaceDrivewayAndTrench(true);
  buildSurfaceDrivewayAndTrench(false);

  // 4 Diagonal Pedestrian Exit Pavilions at Ground Level (1번 ~ 4번 출구)
  const exitAnglesDeg = [45, 135, 225, 315];
  exitAnglesDeg.forEach((deg, idx) => {
    const ang = THREE.MathUtils.degToRad(deg);
    const radius = 172;
    const ex = Math.cos(ang) * radius;
    const ez = Math.sin(ang) * radius;
    const num = idx + 1;

    const ep = new THREE.Group();
    ep.position.set(ex, 0, ez);
    ep.rotation.y = -ang + Math.PI / 2;

    const roof = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.45, 11.5), portalWhiteMat);
    roof.position.y = 3.8;
    roof.castShadow = true;

    const glassWalls = new THREE.Mesh(new THREE.BoxGeometry(8.1, 3.6, 10.6), portalGlassMat);
    glassWalls.position.y = 1.8;

    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(7.6, 1.25),
      new THREE.MeshBasicMaterial({ map: createParkingSignTexture(`${num}번 출구 EXIT`, '#064e3b', '#34d399') }),
    );
    sign.position.set(0, 3.82, 5.82);

    // Visible interior descending staircase block
    const stair = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3.0, 7.0), wallMat);
    stair.position.set(0, 0.2, -1.2);
    stair.rotation.x = 0.35;

    ep.add(roof, glassWalls, sign, stair);
    exitsGroup.add(ep);

    // Pair ground pavilion <-> B3 parking stairwell entrance
    const b3x = Math.cos(ang) * 95;
    const b3z = Math.sin(ang) * 95;
    exitPortals.push({
      id: `exit-${num}-down`,
      label: `${num}번 출구 (B3 주차장 내려가기)`,
      x: ex,
      y: 0,
      z: ez,
      destFloor: -3,
      destX: b3x,
      destZ: b3z,
    });
    exitPortals.push({
      id: `exit-${num}-up`,
      label: `${num}번 출구 (지상 광장 나가기)`,
      x: b3x,
      y: -18.5,
      z: b3z,
      destFloor: 1,
      destX: ex * 0.9,
      destZ: ez * 0.9,
    });
  });

  function updateParkingVisibility(cameraPos, activeFloor = null, cutawayMode = false) {
    if (cutawayMode) {
      rampsGroup.visible = true;
      for (const fg of basementFloorGroups.values()) {
        fg.visible = true;
      }
      return;
    }

    const isUnderground =
      cameraPos.y <= 4.0 && (activeFloor === null || activeFloor <= -1);
    if (!isUnderground) {
      rampsGroup.visible = false;
      for (const fg of basementFloorGroups.values()) {
        fg.visible = false;
      }
      return;
    }

    rampsGroup.visible = true;
    const refFloor = activeFloor !== null && activeFloor <= -3 ? activeFloor : -3;
    for (const [fNum, fg] of basementFloorGroups.entries()) {
      fg.visible = Math.abs(fNum - refFloor) <= 1 || cameraPos.y <= -5;
    }
  }

  return {
    basementFloorGroups,
    rampsGroup,
    exitPortals,
    updateParkingVisibility,
  };
}
