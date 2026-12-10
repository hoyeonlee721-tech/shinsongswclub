import * as THREE from 'three';

const unitDoorTexCache = new Map();

function createSignTexture(text, bgColor = '#27313d', fgColor = '#f8fafc', w = 256, h = 64) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, w - 4, h - 4);
  ctx.fillStyle = fgColor;
  ctx.font = `bold ${Math.round(h * 0.42)}px "Pretendard", "Malgun Gothic", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w * 0.5, h * 0.52);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function getUnitFrontDoorTexture(unitLabel) {
  if (unitDoorTexCache.has(unitLabel)) return unitDoorTexCache.get(unitLabel);

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Outer dark-gray steel doorframe
  ctx.fillStyle = '#333940';
  ctx.fillRect(0, 0, 256, 512);

  // Heavy security door leaf
  ctx.fillStyle = '#474e57';
  ctx.fillRect(16, 16, 224, 492);

  // Vertical recessed panel lines
  ctx.fillStyle = '#3b4149';
  ctx.fillRect(38, 42, 4, 430);
  ctx.fillRect(214, 42, 4, 430);

  // Brushed silver unit number plaque
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(78, 92, 100, 42);
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  ctx.strokeRect(78, 92, 100, 42);
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 22px "Pretendard", "Malgun Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(unitLabel, 128, 114);

  // Peephole
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.arc(128, 164, 6, 0, Math.PI * 2);
  ctx.fill();

  // Digital smart door lock + push/pull handle
  ctx.fillStyle = '#181c22';
  ctx.fillRect(178, 224, 34, 84);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(185, 236, 20, 12);
  ctx.fillStyle = '#d1d5db';
  ctx.fillRect(184, 272, 22, 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  unitDoorTexCache.set(unitLabel, tex);
  return tex;
}

function createHydrantTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#d4d8dd';
  ctx.fillRect(0, 0, 128, 256);
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(10, 14, 108, 228);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px "Malgun Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('소화전', 64, 112);
  ctx.strokeStyle = '#fca5a5';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 22, 92, 212);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMailboxTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#949aa3';
  ctx.fillRect(0, 0, 256, 192);
  for (let r = 0; r < 6; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      const x = 10 + c * 60;
      const y = 10 + r * 29;
      ctx.fillStyle = '#cbd2da';
      ctx.fillRect(x, y, 54, 24);
      ctx.fillStyle = '#334155';
      ctx.fillRect(x + 8, y + 5, 38, 4);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates exterior 1F glass entrance portals (공동현관) for all 14 apartment buildings (201~214동).
 */
export function buildBuildingEntrances(buildings = []) {
  const entrancesGroup = new THREE.Group();
  entrancesGroup.name = 'BuildingEntrancesGroup';
  const entrances = [];

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x3b424c, metalness: 0.45, roughness: 0.45 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x4b535e, metalness: 0.35, roughness: 0.5 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x9bd2f2,
    transparent: true,
    opacity: 0.32,
    roughness: 0.15,
    metalness: 0.15,
    side: THREE.DoubleSide,
  });

  const addPortal = (spec) => {
    const g = new THREE.Group();
    g.name = `entrance-${spec.id}`;
    g.position.copy(spec.parcelPos);
    g.rotation.y = spec.rotY;

    // Protruding 1F vestibule canopy & stone entry step (purely outside z >= 0)
    const step = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.16, 1.8), canopyMat);
    step.position.set(0, 0.08, 0.9);
    step.receiveShadow = true;

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.28, 1.65), canopyMat);
    canopy.position.set(0, 3.15, 0.82);
    canopy.castShadow = true;

    // Side aluminum jamb pillars
    const leftPost = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.0, 0.26), frameMat);
    leftPost.position.set(-1.32, 1.5, 0.14);
    const rightPost = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.0, 0.26), frameMat);
    rightPost.position.set(1.32, 1.5, 0.14);

    // Transom bar & illuminated building/line sign
    const transom = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.55, 0.28), frameMat);
    transom.position.set(0, 2.72, 0.16);

    const signMat = new THREE.MeshBasicMaterial({
      map: createSignTexture(`${spec.label}  ${spec.lineLabel}`, '#1e293b', '#f8fafc', 256, 64),
    });
    const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.48), signMat);
    signMesh.position.set(0, 2.72, 0.31);

    // Glass entrance doors (translucent so indoor lobby is visible from outside)
    const glassDoor = new THREE.Mesh(new THREE.PlaneGeometry(2.44, 2.38), glassMat);
    glassDoor.position.set(0, 1.25, 0.1);

    const centerMullion = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.4, 0.08), frameMat);
    centerMullion.position.set(0, 1.25, 0.12);

    g.add(step, canopy, leftPost, rightPost, transom, signMesh, glassDoor, centerMullion);
    entrancesGroup.add(g);
    entrances.push(spec);
  };

  for (const b of buildings) {
    if (b.type === 'commercial' || b.type === 'community' || b.type === 'mgmt-office') continue;

    if (b.type === 'tower-l') {
      // Inner L-notch elevator core entrance facing -Z (courtyard)
      const parcelPos = new THREE.Vector3(b.localX - b.lengthM * 0.14, 0, b.localZ - b.depthM * 0.14 - 3.62);
      addPortal({
        id: `${b.id}-c1`,
        buildingId: b.id,
        label: b.label,
        lineLabel: '1·2·3호',
        unitsPerFloor: 3,
        unitOffset: 1,
        maxFloors: b.floors,
        floorHeightM: 2.9,
        parcelPos,
        outwardDir: new THREE.Vector3(0, 0, -1),
        rotY: Math.PI,
      });
      continue;
    }

    const bRotRad = THREE.MathUtils.degToRad(b.rotYDeg || 0);
    // Determine which building-local Z face points to open walkway:
    // SE row (rotYDeg=0): -Z (courtyard); 201 & 212 (rotYDeg=90): +X (east drive/walkway); others: -X (courtyard)
    const faceSign = (b.id === '201' || b.id === '212') ? 1 : -1;
    const localOutward = new THREE.Vector3(0, 0, faceSign);
    const outwardDir = localOutward.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), bRotRad).normalize();
    const rotY = Math.atan2(outwardDir.x, outwardDir.z);

    if (b.type === 'stepped-slab') {
      const cores = [
        { xOff: b.lengthM * 0.25, lineLabel: '1·2호', unitOffset: 1, maxFloors: b.floors },
        { xOff: -b.lengthM * 0.25, lineLabel: '3·4호', unitOffset: 3, maxFloors: b.stepFloors || b.floors - 3 },
      ];
      cores.forEach((c, idx) => {
        const offsetVec = new THREE.Vector3(c.xOff, 0, faceSign * (b.depthM * 0.5)).applyAxisAngle(
          new THREE.Vector3(0, 1, 0),
          bRotRad,
        );
        addPortal({
          id: `${b.id}-c${idx + 1}`,
          buildingId: b.id,
          label: b.label,
          lineLabel: c.lineLabel,
          unitsPerFloor: 2,
          unitOffset: c.unitOffset,
          maxFloors: c.maxFloors,
          floorHeightM: 2.9,
          parcelPos: new THREE.Vector3(b.localX + offsetVec.x, 0, b.localZ + offsetVec.z),
          outwardDir: outwardDir.clone(),
          rotY,
        });
      });
    } else {
      const twoCores = b.lengthM >= 45;
      const cores = twoCores
        ? [
            { xOff: -b.lengthM * 0.23, lineLabel: '1·2호', unitOffset: 1 },
            { xOff: b.lengthM * 0.23, lineLabel: '3·4호', unitOffset: 3 },
          ]
        : [{ xOff: 0, lineLabel: '1·2호', unitOffset: 1 }];

      cores.forEach((c, idx) => {
        const offsetVec = new THREE.Vector3(c.xOff, 0, faceSign * (b.depthM * 0.5)).applyAxisAngle(
          new THREE.Vector3(0, 1, 0),
          bRotRad,
        );
        addPortal({
          id: `${b.id}-c${idx + 1}`,
          buildingId: b.id,
          label: b.label,
          lineLabel: c.lineLabel,
          unitsPerFloor: 2,
          unitOffset: c.unitOffset,
          maxFloors: b.floors,
          floorHeightM: 2.9,
          parcelPos: new THREE.Vector3(b.localX + offsetVec.x, 0, b.localZ + offsetVec.z),
          outwardDir: outwardDir.clone(),
          rotY,
        });
      });
    }
  }

  return { entrancesGroup, entrances };
}

/**
 * Dynamically mounts/manages the active building core interior:
 * 1F Lobby + Working Elevator Cab + Active Upper-Floor Hallway up to closed Unit Front Doors.
 * No interior living spaces beyond the front doors are rendered.
 */
export class CoreInteriorController {
  constructor(parcelGroup) {
    this.parcelGroup = parcelGroup;
    this.entrance = null;
    this.coreGroup = null;
    this.cabGroup = null;
    this.cabDoorLeft = null;
    this.cabDoorRight = null;
    this.landingDoors = new Map();
    this.indicatorDisplays = [];
    this.hallwayGroup = null;
    this.activeHallFloor = null;
    this.doorOpenFactor = 0;
  }

  mount(entrance) {
    this.unmount();
    this.entrance = entrance;
    this.coreGroup = new THREE.Group();
    this.coreGroup.name = `core-interior-${entrance.id}`;
    this.coreGroup.position.set(0, 0, 0);
    this.coreGroup.rotation.y = 0;

    this._buildLobby();
    this._buildElevatorCab();
    this.setElevatorY(0, 1);
    this.setDoorOpen(0);

    this.parcelGroup.add(this.coreGroup);
  }

  unmount() {
    if (this.coreGroup) {
      this.parcelGroup.remove(this.coreGroup);
      this.coreGroup.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
      });
    }
    this.entrance = null;
    this.coreGroup = null;
    this.cabGroup = null;
    this.cabDoorLeft = null;
    this.cabDoorRight = null;
    this.landingDoors.clear();
    this.indicatorDisplays = [];
    this.hallwayGroup = null;
    this.activeHallFloor = null;
  }

  _buildWallWithOpening(width, height, openW, openH, mat, zPos, addSign = true, yBase = 0) {
    const g = new THREE.Group();
    const sideW = (width - openW) * 0.5;

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(sideW, height, 0.16), mat);
    leftWall.position.set(-openW * 0.5 - sideW * 0.5, yBase + height * 0.5, zPos);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(sideW, height, 0.16), mat);
    rightWall.position.set(openW * 0.5 + sideW * 0.5, yBase + height * 0.5, zPos);

    const lintelH = height - openH;
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(openW, lintelH, 0.16), mat);
    lintel.position.set(0, yBase + openH + lintelH * 0.5, zPos);

    g.add(leftWall, rightWall, lintel);

    // Stainless steel elevator surround frame
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xb0b8c1, metalness: 0.72, roughness: 0.3 });
    const jambGeo = new THREE.BoxGeometry(0.12, openH, 0.22);
    const lJamb = new THREE.Mesh(jambGeo, steelMat);
    lJamb.position.set(-openW * 0.5, yBase + openH * 0.5, zPos);
    const rJamb = new THREE.Mesh(jambGeo, steelMat);
    rJamb.position.set(openW * 0.5, yBase + openH * 0.5, zPos);
    const topJamb = new THREE.Mesh(new THREE.BoxGeometry(openW + 0.24, 0.14, 0.22), steelMat);
    topJamb.position.set(0, yBase + openH + 0.05, zPos);
    g.add(lJamb, rJamb, topJamb);

    if (addSign) {
      const indTex = createSignTexture('1F', '#0f172a', '#38bdf8', 128, 64);
      const indMat = new THREE.MeshBasicMaterial({ map: indTex });
      const indMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.3), indMat);
      indMesh.position.set(0, yBase + openH + 0.34, zPos + 0.09);
      g.add(indMesh);
      this.indicatorDisplays.push(indMesh);
    }

    // Animated landing doors (mounted just behind jamb)
    const doorMat = new THREE.MeshStandardMaterial({ color: 0xc2c8d0, metalness: 0.7, roughness: 0.32 });
    const dLeft = new THREE.Mesh(new THREE.BoxGeometry(openW * 0.5, openH, 0.05), doorMat);
    const dRight = new THREE.Mesh(new THREE.BoxGeometry(openW * 0.5, openH, 0.05), doorMat);
    dLeft.position.set(-openW * 0.25, yBase + openH * 0.5, zPos - 0.05);
    dRight.position.set(openW * 0.25, yBase + openH * 0.5, zPos - 0.05);
    g.add(dLeft, dRight);

    return { group: g, dLeft, dRight };
  }

  _buildLobby() {
    const lobby = new THREE.Group();
    lobby.name = 'Lobby1F';
    const isTower = this.entrance.unitsPerFloor >= 3;
    const w = isTower ? 7.4 : 8.8;
    const h = 3.45;
    const zExit = 0.0;
    const zElev = -5.0;
    const depth = zExit - zElev;
    const zMid = (zExit + zElev) * 0.5;

    const floorMat = new THREE.MeshStandardMaterial({ color: 0xd9d4ca, roughness: 0.35, metalness: 0.05 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xe9e6df, roughness: 0.85 });
    const ceilMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.9 });
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xfff8e7 });

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, depth + 0.3), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0.03, zMid);

    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(w, depth + 0.3), ceilMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, h, zMid);

    for (const lz of [-1.6, -3.5]) {
      const ceilLamp = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.8), lightMat);
      ceilLamp.rotation.x = Math.PI / 2;
      ceilLamp.position.set(0, h - 0.02, lz);
      lobby.add(ceilLamp);
    }

    // Side walls
    const sideGeo = new THREE.BoxGeometry(0.16, h, depth + 0.3);
    const leftWall = new THREE.Mesh(sideGeo, wallMat);
    leftWall.position.set(-w * 0.5, h * 0.5, zMid);
    const rightWall = new THREE.Mesh(sideGeo, wallMat);
    rightWall.position.set(w * 0.5, h * 0.5, zMid);

    // Front lobby wall flanking the 2.6m glass entrance opening
    const frontOpenW = 2.6;
    const frontSideW = (w - frontOpenW) * 0.5;
    const frontLeft = new THREE.Mesh(new THREE.BoxGeometry(frontSideW, h, 0.16), wallMat);
    frontLeft.position.set(-frontOpenW * 0.5 - frontSideW * 0.5, h * 0.5, -0.05);
    const frontRight = new THREE.Mesh(new THREE.BoxGeometry(frontSideW, h, 0.16), wallMat);
    frontRight.position.set(frontOpenW * 0.5 + frontSideW * 0.5, h * 0.5, -0.05);
    const frontHeader = new THREE.Mesh(new THREE.BoxGeometry(frontOpenW, h - 2.6, 0.16), wallMat);
    frontHeader.position.set(0, 2.6 + (h - 2.6) * 0.5, -0.05);

    // Mailbox bank on left wall & notice board on right wall
    const mailbox = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 1.5, 1.8),
      new THREE.MeshStandardMaterial({ map: createMailboxTexture(), roughness: 0.5 }),
    );
    mailbox.position.set(-w * 0.5 + 0.16, 1.45, zMid);

    const notice = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 1.25, 1.7),
      new THREE.MeshStandardMaterial({
        map: createSignTexture(`${this.entrance.label} 공지사항`, '#334155', '#e2e8f0', 256, 192),
        roughness: 0.6,
      }),
    );
    notice.position.set(w * 0.5 - 0.12, 1.55, zMid);

    // Elevator front wall at z = zElev (-5.0)
    const elevWall = this._buildWallWithOpening(w, h, 1.7, 2.35, wallMat, zElev, true, 0);
    this.landingDoors.set(1, { dLeft: elevWall.dLeft, dRight: elevWall.dRight });

    const lobbyLightA = new THREE.PointLight(0xfff4dc, 1.3, 14);
    lobbyLightA.position.set(0, h - 0.35, -1.6);
    const lobbyLightB = new THREE.PointLight(0xfff4dc, 1.3, 14);
    lobbyLightB.position.set(0, h - 0.35, -3.6);

    lobby.add(
      floor,
      ceiling,
      leftWall,
      rightWall,
      frontLeft,
      frontRight,
      frontHeader,
      mailbox,
      notice,
      elevWall.group,
      lobbyLightA,
      lobbyLightB,
    );
    this.coreGroup.add(lobby);
  }

  _buildElevatorCab() {
    const cabW = 2.6;
    const cabD = 2.6;
    const cabH = 2.65;
    const openW = 1.7;
    const openH = 2.35;

    // Full-height dark elevator shaft sleeve behind z = -5.06 so exterior never peeks through
    const shaftH = this.entrance.maxFloors * this.entrance.floorHeightM + 4.0;
    const shaftMat = new THREE.MeshStandardMaterial({
      color: 0x1a2028,
      roughness: 0.9,
      side: THREE.DoubleSide,
    });
    const shaftDepth = 2.95;
    const shaftZMid = -5.07 - shaftDepth * 0.5;
    const shaftLeft = new THREE.Mesh(new THREE.PlaneGeometry(shaftDepth, shaftH), shaftMat);
    shaftLeft.rotation.y = Math.PI / 2;
    shaftLeft.position.set(-1.55, shaftH * 0.5, shaftZMid);
    const shaftRight = new THREE.Mesh(new THREE.PlaneGeometry(shaftDepth, shaftH), shaftMat);
    shaftRight.rotation.y = -Math.PI / 2;
    shaftRight.position.set(1.55, shaftH * 0.5, shaftZMid);
    const shaftBack = new THREE.Mesh(new THREE.PlaneGeometry(3.1, shaftH), shaftMat);
    shaftBack.position.set(0, shaftH * 0.5, -5.07 - shaftDepth);
    this.coreGroup.add(shaftLeft, shaftRight, shaftBack);

    this.cabGroup = new THREE.Group();
    this.cabGroup.name = 'ElevatorCab';
    this.cabGroup.position.set(0, 0, -6.42);

    const floorMat = new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.5 });
    const woodWallMat = new THREE.MeshStandardMaterial({ color: 0x7c5b43, roughness: 0.55 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xb0b8c1, metalness: 0.72, roughness: 0.3 });
    const mirrorMat = new THREE.MeshStandardMaterial({ color: 0xbcd0e0, metalness: 0.82, roughness: 0.18 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.8, roughness: 0.25 });
    const ceilMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.6 });
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xfff8e8 });

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(cabW, cabD), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.04;

    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(cabW, cabD), ceilMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = cabH;

    const ceilLed = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.75), lightMat);
    ceilLed.rotation.x = Math.PI / 2;
    ceilLed.position.y = cabH - 0.02;

    const sideGeo = new THREE.BoxGeometry(0.08, cabH, cabD);
    const lWall = new THREE.Mesh(sideGeo, woodWallMat);
    lWall.position.set(-cabW * 0.5, cabH * 0.5, 0);
    const rWall = new THREE.Mesh(sideGeo, woodWallMat);
    rWall.position.set(cabW * 0.5, cabH * 0.5, 0);

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(cabW, cabH, 0.08), mirrorMat);
    backWall.position.set(0, cabH * 0.5, -cabD * 0.5);

    // Solid cab front return panels & door header so the cab is completely enclosed on all 6 sides
    const returnW = (cabW - openW) * 0.5;
    const frontLeftReturn = new THREE.Mesh(new THREE.BoxGeometry(returnW, cabH, 0.08), steelMat);
    frontLeftReturn.position.set(-openW * 0.5 - returnW * 0.5, cabH * 0.5, cabD * 0.5);
    const frontRightReturn = new THREE.Mesh(new THREE.BoxGeometry(returnW, cabH, 0.08), steelMat);
    frontRightReturn.position.set(openW * 0.5 + returnW * 0.5, cabH * 0.5, cabD * 0.5);
    const frontHeader = new THREE.Mesh(new THREE.BoxGeometry(openW, cabH - openH, 0.08), steelMat);
    frontHeader.position.set(0, openH + (cabH - openH) * 0.5, cabD * 0.5);

    // Stainless handrail inside cab
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, cabW - 0.35, 8), railMat);
    rail.rotation.z = Math.PI / 2;
    rail.position.set(0, 0.92, -cabD * 0.5 + 0.14);

    // Illuminated button panel on right front return
    const btnPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(0.3, 0.72),
      new THREE.MeshBasicMaterial({
        map: createSignTexture(`1~${this.entrance.maxFloors}F`, '#1e293b', '#38bdf8', 128, 256),
      }),
    );
    btnPanel.rotation.y = Math.PI;
    btnPanel.position.set(openW * 0.5 + returnW * 0.5, 1.25, cabD * 0.5 - 0.05);

    // Cab sliding doors (0.85m each leaf)
    const cabDoorMat = new THREE.MeshStandardMaterial({ color: 0xb8c0c8, metalness: 0.72, roughness: 0.3 });
    this.cabDoorLeft = new THREE.Mesh(new THREE.BoxGeometry(openW * 0.5, openH, 0.04), cabDoorMat);
    this.cabDoorRight = new THREE.Mesh(new THREE.BoxGeometry(openW * 0.5, openH, 0.04), cabDoorMat);
    this.cabDoorLeft.position.set(-openW * 0.25, openH * 0.5, cabD * 0.5 - 0.02);
    this.cabDoorRight.position.set(openW * 0.25, openH * 0.5, cabD * 0.5 - 0.02);

    const cabLight = new THREE.PointLight(0xfff5e0, 1.5, 8);
    cabLight.position.set(0, cabH - 0.25, 0);

    this.cabGroup.add(
      floor,
      ceiling,
      ceilLed,
      lWall,
      rWall,
      backWall,
      frontLeftReturn,
      frontRightReturn,
      frontHeader,
      rail,
      btnPanel,
      this.cabDoorLeft,
      this.cabDoorRight,
      cabLight,
    );
    this.coreGroup.add(this.cabGroup);
  }

  /**
   * Builds (or replaces) the hallway on an upper floor (floorNum >= 2), terminating at closed unit front doors.
   */
  ensureFloorHallway(floorNum) {
    if (floorNum <= 1) {
      if (this.hallwayGroup) this.hallwayGroup.visible = false;
      return;
    }

    if (this.activeHallFloor === floorNum && this.hallwayGroup) {
      this.hallwayGroup.visible = true;
      return;
    }

    if (this.hallwayGroup) {
      this.coreGroup.remove(this.hallwayGroup);
      this.hallwayGroup.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
      });
      this.landingDoors.forEach((_, k) => {
        if (k > 1) this.landingDoors.delete(k);
      });
    }

    const yBase = (floorNum - 1) * this.entrance.floorHeightM;
    const isTower = this.entrance.unitsPerFloor >= 3;
    const w = isTower ? 7.4 : 9.4;
    const h = 2.95;
    const zFront = -0.4;
    const zElev = -5.0;
    const depth = zFront - zElev;
    const zMid = (zFront + zElev) * 0.5;

    const g = new THREE.Group();
    g.name = `Hallway-${floorNum}F`;

    const floorMat = new THREE.MeshStandardMaterial({ color: 0xcbc7be, roughness: 0.45 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xe6e3dc, roughness: 0.88 });
    const ceilMat = new THREE.MeshStandardMaterial({ color: 0xf1f0ec, roughness: 0.9 });
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xfff8e7 });

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, depth + 0.3), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, yBase + 0.03, zMid);

    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(w, depth + 0.3), ceilMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, yBase + h, zMid);

    for (const lz of [-1.6, -3.7]) {
      const ceilLamp = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.55), lightMat);
      ceilLamp.rotation.x = Math.PI / 2;
      ceilLamp.position.set(0, yBase + h - 0.02, lz);
      g.add(ceilLamp);
    }

    // Side & front hallway walls
    const sideGeo = new THREE.BoxGeometry(0.16, h, depth + 0.3);
    const leftWall = new THREE.Mesh(sideGeo, wallMat);
    leftWall.position.set(-w * 0.5, yBase + h * 0.5, zMid);
    const rightWall = new THREE.Mesh(sideGeo, wallMat);
    rightWall.position.set(w * 0.5, yBase + h * 0.5, zMid);

    const frontWall = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), wallMat);
    frontWall.position.set(0, yBase + h * 0.5, zFront);

    // Closed unit front doors (left & right + optional center for 3-unit towers)
    const makeUnitNo = (unitIdx) => `${floorNum}${String(this.entrance.unitOffset + unitIdx).padStart(2, '0')}호`;
    const doorGeo = new THREE.BoxGeometry(1.15, 2.2, 0.08);

    const doorLeft = new THREE.Mesh(
      doorGeo,
      new THREE.MeshStandardMaterial({ map: getUnitFrontDoorTexture(makeUnitNo(0)), roughness: 0.55 }),
    );
    doorLeft.rotation.y = Math.PI / 2;
    doorLeft.position.set(-w * 0.5 + 0.1, yBase + 1.12, zMid);

    const doorRight = new THREE.Mesh(
      doorGeo,
      new THREE.MeshStandardMaterial({ map: getUnitFrontDoorTexture(makeUnitNo(1)), roughness: 0.55 }),
    );
    doorRight.rotation.y = -Math.PI / 2;
    doorRight.position.set(w * 0.5 - 0.1, yBase + 1.12, zMid);

    g.add(floor, ceiling, leftWall, rightWall, frontWall, doorLeft, doorRight);

    if (this.entrance.unitsPerFloor >= 3) {
      const doorCenter = new THREE.Mesh(
        doorGeo,
        new THREE.MeshStandardMaterial({ map: getUnitFrontDoorTexture(makeUnitNo(2)), roughness: 0.55 }),
      );
      doorCenter.position.set(0, yBase + 1.12, zFront - 0.1);
      g.add(doorCenter);
    } else {
      // Frosted hallway window on front wall
      const win = new THREE.Mesh(
        new THREE.PlaneGeometry(2.0, 1.25),
        new THREE.MeshStandardMaterial({ color: 0xcbe4f5, emissive: 0x89b4d4, emissiveIntensity: 0.25 }),
      );
      win.rotation.y = Math.PI;
      win.position.set(0, yBase + 1.6, zFront - 0.09);
      g.add(win);
    }

    // Fire hydrant cabinet (left-front) & stairwell fire door (right-front)
    const sideOffset = isTower ? 2.15 : 2.9;
    const hydrant = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 1.4, 0.12),
      new THREE.MeshStandardMaterial({ map: createHydrantTexture(), roughness: 0.5 }),
    );
    hydrant.position.set(-sideOffset, yBase + 1.12, zFront - 0.1);

    const stairDoor = new THREE.Mesh(
      new THREE.BoxGeometry(1.05, 2.15, 0.1),
      new THREE.MeshStandardMaterial({
        map: createSignTexture('비상계단', '#64748b', '#ffffff', 128, 256),
        roughness: 0.6,
      }),
    );
    stairDoor.position.set(sideOffset, yBase + 1.08, zFront - 0.1);

    // Elevator wall & landing doors at zElev (-5.0)
    const elevWall = this._buildWallWithOpening(w, h, 1.7, 2.35, wallMat, zElev, true, yBase);
    this.landingDoors.set(floorNum, { dLeft: elevWall.dLeft, dRight: elevWall.dRight });

    const hallLightA = new THREE.PointLight(0xfff5e2, 1.35, 14);
    hallLightA.position.set(0, yBase + h - 0.25, -1.6);
    const hallLightB = new THREE.PointLight(0xfff5e2, 1.35, 14);
    hallLightB.position.set(0, yBase + h - 0.25, -3.7);

    g.add(hydrant, stairDoor, elevWall.group, hallLightA, hallLightB);
    this.coreGroup.add(g);
    this.hallwayGroup = g;
    this.activeHallFloor = floorNum;
    this.setDoorOpen(this.doorOpenFactor);
  }

  setElevatorY(y, displayFloor = 1) {
    if (this.cabGroup) {
      this.cabGroup.position.y = y;
    }
    const label = `${displayFloor}F`;
    const tex = createSignTexture(label, '#0f172a', '#38bdf8', 128, 64);
    for (const mesh of this.indicatorDisplays) {
      if (mesh.material.map && mesh.material.map !== tex) mesh.material.map.dispose();
      mesh.material.map = tex;
      mesh.material.needsUpdate = true;
    }
  }

  setDoorOpen(factor, floorNum = null) {
    this.doorOpenFactor = THREE.MathUtils.clamp(factor, 0, 1);
    const offset = this.doorOpenFactor * 0.82;

    if (this.cabDoorLeft && this.cabDoorRight) {
      this.cabDoorLeft.position.x = -0.425 - offset;
      this.cabDoorRight.position.x = 0.425 + offset;
    }

    this.landingDoors.forEach((pair, f) => {
      const fOffset = floorNum === null || floorNum === f ? offset : 0;
      pair.dLeft.position.x = -0.425 - fOffset;
      pair.dRight.position.x = 0.425 + fOffset;
    });
  }
}
