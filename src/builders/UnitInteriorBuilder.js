import * as THREE from 'three';

const UNIT_W = 11.6; // x in [-5.8, +5.8]
const UNIT_D = 9.6; // z in [-13.3, -3.7]
const UNIT_Z_BACK = -3.7;
const UNIT_Z_FRONT = -13.3;
const UNIT_Z_MID = (UNIT_Z_BACK + UNIT_Z_FRONT) * 0.5;
const WALL_H = 2.75;

/**
 * Deterministically picks one of the 3 apartment floor plans ('A', 'B', 'C') per unit.
 */
export function pickUnitPlanType(buildingId, unitLabel) {
  const key = `${buildingId}-${unitLabel}`;
  let hash = 2166136261;
  for (let i = 0; i < key.length; i += 1) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const types = ['A', 'B', 'C'];
  return types[Math.abs(hash) % 3];
}

function createWoodFloorTexture(baseHex = '#c58f58', stripeHex = '#b37d47') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  const plankW = 32;
  const plankH = 128;
  for (let x = 0; x < 256; x += plankW) {
    for (let y = 0; y < 256; y += plankH) {
      const offset = (x / plankW) % 2 === 0 ? 0 : plankH * 0.5;
      ctx.fillStyle = ((x / plankW + y / plankH) % 2 === 0) ? baseHex : stripeHex;
      ctx.fillRect(x + 1, (y + offset) % 256, plankW - 2, plankH - 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 4);
  return tex;
}

function createClosedEntryDoorTexture(unitLabel) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#363d46';
  ctx.fillRect(0, 0, 256, 512);
  ctx.fillStyle = '#4e5660';
  ctx.fillRect(16, 16, 224, 492);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(72, 108, 112, 42);
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 20px "Malgun Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(unitLabel, 128, 130);
  ctx.fillStyle = '#181c22';
  ctx.fillRect(178, 226, 32, 82);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(184, 238, 20, 12);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Dynamically mounts a full 3D apartment unit interior (Entryway, Living Room,
 * Kitchen/Dining, 3 Bedrooms, 2 Bathrooms, Balcony) using one of the 3 reference floor plans.
 */
export class UnitInteriorController {
  constructor(parcelGroup) {
    this.parcelGroup = parcelGroup;
    this.unitGroup = null;
  }

  mount(entrance, floorNum, unitLabel, planType = 'A') {
    this.unmount();

    this.unitGroup = new THREE.Group();
    this.unitGroup.name = `unit-${entrance.id}-${unitLabel}-${planType}`;
    this.unitGroup.position.set(0, 0, 0);
    this.unitGroup.rotation.y = 0;

    const wallBoxes = [];
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf1efe9, roughness: 0.86 });
    const bathTileMat = new THREE.MeshStandardMaterial({ color: 0xd9e1e8, roughness: 0.42 });
    const ceilMat = new THREE.MeshStandardMaterial({ color: 0xf8f8f5, roughness: 0.9 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xaad4f0,
      transparent: true,
      opacity: 0.16,
      roughness: 0.12,
      side: THREE.DoubleSide,
    });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x3b424c, roughness: 0.5 });

    const addWall = (x, z, w, d, mat = wallMat, h = WALL_H) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, h * 0.5 + 0.02, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.unitGroup.add(mesh);
      wallBoxes.push({
        minX: x - w * 0.5,
        maxX: x + w * 0.5,
        minZ: z - d * 0.5,
        maxZ: z + d * 0.5,
      });
    };

    const addBox = (x, y, z, w, h, d, colorOrMat, blockWalk = false) => {
      const mat = typeof colorOrMat === 'string' || typeof colorOrMat === 'number'
        ? new THREE.MeshStandardMaterial({ color: colorOrMat, roughness: 0.65 })
        : colorOrMat;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, y + h * 0.5, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.unitGroup.add(mesh);
      if (blockWalk) {
        wallBoxes.push({
          minX: x - w * 0.5,
          maxX: x + w * 0.5,
          minZ: z - d * 0.5,
          maxZ: z + d * 0.5,
        });
      }
      return mesh;
    };

    // Main floor & ceiling
    const floorTex = createWoodFloorTexture(
      planType === 'C' ? '#d4a26a' : '#c8925b',
      planType === 'C' ? '#c2905a' : '#b7814b',
    );
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(UNIT_W, UNIT_D),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.45 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0.03, UNIT_Z_MID);
    floor.receiveShadow = true;

    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(UNIT_W, UNIT_D), ceilMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, WALL_H + 0.02, UNIT_Z_MID);

    // Warm LED ceiling panels + fill point lights
    const ledMat = new THREE.MeshBasicMaterial({ color: 0xfff8e7 });
    for (const [lx, lz] of [[-2.4, -9.8], [0, -6.2], [3.5, -10.8]]) {
      const led = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.8), ledMat);
      led.rotation.x = Math.PI / 2;
      led.position.set(lx, WALL_H, lz);
      this.unitGroup.add(led);
    }
    const pLightA = new THREE.PointLight(0xfff4de, 1.35, 16);
    pLightA.position.set(-1.5, WALL_H - 0.25, -9.5);
    const pLightB = new THREE.PointLight(0xfff4de, 1.35, 16);
    pLightB.position.set(2.5, WALL_H - 0.25, -7.0);
    this.unitGroup.add(floor, ceiling, pLightA, pLightB);

    // Back wall (z = -3.7) & Right wall (x = +5.8)
    addWall(0, UNIT_Z_BACK, UNIT_W, 0.16);
    addWall(5.8, UNIT_Z_MID, 0.16, UNIT_D);

    let layoutInfo;
    if (planType === 'C') {
      layoutInfo = this._buildTypeC(addWall, addBox, wallMat, bathTileMat, glassMat, frameMat, unitLabel);
    } else {
      const mirror = planType === 'B' ? -1 : 1;
      layoutInfo = this._buildTypeAB(
        mirror,
        addWall,
        addBox,
        wallMat,
        bathTileMat,
        glassMat,
        frameMat,
        unitLabel,
      );
    }

    this.parcelGroup.add(this.unitGroup);

    return {
      ...layoutInfo,
      walkBounds: { minX: -5.38, maxX: 5.38, minZ: -12.9, maxZ: -4.1 },
      wallBoxes,
    };
  }

  _buildSofaAndLiving(cx, cz, addBox, sofaHex = '#4b5563') {
    // 3-seat sofa
    addBox(cx - 1.3, 0.03, cz, 0.85, 0.42, 2.3, sofaHex, true);
    addBox(cx - 1.65, 0.45, cz, 0.18, 0.42, 2.3, sofaHex);
    // Coffee table + rug
    addBox(cx - 0.1, 0.035, cz, 1.4, 0.02, 1.9, '#b8a894');
    addBox(cx - 0.1, 0.05, cz, 0.75, 0.36, 1.15, '#594233', true);
  }

  _buildBed(cx, cz, w, d, blanketHex, addBox) {
    addBox(cx, 0.03, cz, w, 0.45, d, '#e5e0d5', true); // mattress base
    addBox(cx, 0.48, cz - 0.15, w - 0.08, 0.12, d - 0.4, blanketHex); // blanket
    addBox(cx, 0.48, cz + d * 0.5 - 0.1, w, 0.65, 0.14, '#6b4c35'); // headboard
    addBox(cx - w * 0.25, 0.48, cz + d * 0.5 - 0.36, 0.55, 0.14, 0.36, '#f8fafc');
    addBox(cx + w * 0.25, 0.48, cz + d * 0.5 - 0.36, 0.55, 0.14, 0.36, '#f8fafc');
  }

  _buildBathroom(cx, cz, w, d, addBox, bathTileMat) {
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(w, d), bathTileMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(cx, 0.04, cz);
    this.unitGroup.add(pad);
    // Vanity + white sink + toilet
    addBox(cx - w * 0.28, 0.04, cz - d * 0.3, 0.7, 0.78, 0.48, '#f1f5f9', true);
    addBox(cx - w * 0.28, 0.9, cz - d * 0.48, 0.65, 0.7, 0.04, '#cbd5e1');
    addBox(cx + w * 0.25, 0.04, cz - d * 0.28, 0.42, 0.42, 0.65, '#ffffff', true);
    addBox(cx, 0.04, cz + d * 0.3, w - 0.3, 0.46, 0.72, '#f8fafc', true);
  }

  _buildDiningSet(cx, cz, addBox) {
    addBox(cx, 0.03, cz, 1.35, 0.74, 0.85, '#4b3629', true);
    for (const sx of [-0.4, 0.4]) {
      addBox(cx + sx, 0.03, cz - 0.58, 0.42, 0.45, 0.42, '#6b4f3d');
      addBox(cx + sx, 0.03, cz + 0.58, 0.42, 0.45, 0.42, '#6b4f3d');
    }
  }

  _buildTypeAB(m, addWall, addBox, wallMat, bathTileMat, glassMat, frameMat, unitLabel) {
    // Exterior left wall (x = -5.8 * m) & panoramic front balcony window wall (z = -13.3)
    addWall(-5.8 * m, UNIT_Z_MID, 0.16, UNIT_D);

    // Front panoramic glass along z = -13.3 (low 0.38m knee wall + glass above for 360° city panorama)
    addWall(0, UNIT_Z_FRONT, UNIT_W, 0.16, wallMat, 0.38);
    const frontGlass = new THREE.Mesh(new THREE.PlaneGeometry(UNIT_W - 0.2, WALL_H - 0.48), glassMat);
    frontGlass.position.set(0, 0.38 + (WALL_H - 0.48) * 0.5, UNIT_Z_FRONT);
    const topTransom = new THREE.Mesh(new THREE.BoxGeometry(UNIT_W, 0.2, 0.18), frameMat);
    topTransom.position.set(0, WALL_H - 0.08, UNIT_Z_FRONT);
    this.unitGroup.add(frontGlass, topTransom);

    // Entryway (현관) corner & shoe cabinet + closed entry door (1.3m open doorway z in [-6.1, -4.8])
    addWall(-3.5 * m, -4.25, 0.16, 1.1);
    const entryDoor = addBox(-4.65 * m, 0.03, -3.82, 1.1, 2.15, 0.08,
      new THREE.MeshStandardMaterial({ map: createClosedEntryDoorTexture(unitLabel), roughness: 0.55 }),
    );
    entryDoor.rotation.y = 0;
    addBox(-5.45 * m, 0.03, -4.7, 0.48, 2.1, 1.5, '#d6cfc4', true); // Shoe cabinet

    // Main Bathroom (x in [-5.8, -3.5]*m, z in [-8.5, -6.1])
    addWall(-4.65 * m, -6.1, 2.3, 0.14);
    addWall(-4.65 * m, -8.5, 2.3, 0.14);
    addWall(-3.5 * m, -7.95, 0.14, 1.1); // open doorway z in [-7.4, -6.1]
    this._buildBathroom(-4.65 * m, -7.3, 2.1, 2.2, addBox, bathTileMat);

    // Bedroom 2 (front-left/right, x in [-5.8, -2.5]*m, z in [-13.3, -8.5])
    addWall(-2.5 * m, -10.9, 0.14, 4.8);
    addWall(-4.8 * m, -8.5, 2.0, 0.14); // doorway x in [-3.8, -2.5]*m
    this._buildBed(-4.5 * m, -11.4, 1.35, 2.0, '#93c5fd', addBox);
    addBox(-3.1 * m, 0.03, -12.6, 1.0, 0.74, 0.55, '#c29b70', true); // Study desk
    addBox(-5.35 * m, 0.03, -9.4, 0.65, 2.1, 1.6, '#9a5330', true); // Cherry wardrobe

    // Cherry-wood U-shaped Kitchen & Dining (center-back)
    const cabMat = new THREE.MeshStandardMaterial({ color: '#9a5330', roughness: 0.5 });
    const topMat = new THREE.MeshStandardMaterial({ color: '#f3f1ec', roughness: 0.35 });
    addBox(-0.4 * m, 0.03, -4.1, 3.8, 0.85, 0.65, cabMat, true);
    addBox(-0.4 * m, 0.88, -4.1, 3.8, 0.05, 0.68, topMat);
    addBox(-2.0 * m, 0.03, -5.5, 0.65, 0.85, 2.2, cabMat, true);
    addBox(-2.0 * m, 0.88, -5.5, 0.68, 0.05, 2.2, topMat);
    addBox(1.4 * m, 0.03, -4.2, 0.78, 1.85, 0.78, '#cbd5e1', true); // Fridge
    this._buildDiningSet(0.2 * m, -6.0, addBox);

    // Living room + TV console + balcony divider
    this._buildSofaAndLiving(-0.3 * m, -9.8, addBox, '#4b5563');
    addBox(1.68 * m, 0.03, -9.8, 0.45, 0.52, 2.2, '#784125', true); // TV stand
    addBox(1.82 * m, 0.65, -9.8, 0.08, 0.9, 1.5, '#111827'); // Flat TV

    // Balcony glass partition at z = -12.0 with wide 2.3m walk-through opening
    addWall(-1.4 * m, -12.0, 2.2, 0.1, glassMat, WALL_H);
    addBox(-1.1 * m, 0.03, -12.65, 0.65, 0.68, 0.65, '#d6d3d1'); // Balcony table

    // Bedroom 3 (back-right/left)
    addWall(3.9 * m, -7.6, 3.8, 0.14);
    addWall(2.0 * m, -4.85, 0.14, 2.3); // doorway z in [-7.6, -6.0]
    this._buildBed(4.4 * m, -5.6, 1.4, 2.0, '#fde68a', addBox);
    addBox(3.0 * m, 0.03, -4.1, 1.6, 2.1, 0.62, '#9a5330', true);

    // Master Suite Bath & Master Bedroom (front-right/left)
    addWall(3.8 * m, -8.6, 0.14, 2.0);
    addWall(4.15 * m, -9.6, 0.7, 0.14); // doorway x in [4.5, 5.8]*m
    this._buildBathroom(4.8 * m, -8.6, 1.8, 1.8, addBox, bathTileMat);

    addWall(2.0 * m, -8.6, 0.14, 2.0);
    addWall(2.0 * m, -12.15, 0.14, 2.3); // doorway z in [-11.0, -9.6]
    this._buildBed(4.35 * m, -11.6, 1.85, 2.05, '#fef3c7', addBox);
    addBox(2.55 * m, 0.03, -12.7, 0.9, 0.78, 0.5, '#9a5330', true);

    return {
      planName: m === 1 ? 'A타입 (3-Bay 판상형 좌측)' : 'B타입 (3-Bay 판상형 대칭)',
      startPos: new THREE.Vector3(-4.65 * m, 1.65, -4.55),
      startYaw: m === 1 ? -Math.PI * 0.75 : Math.PI * 0.75,
      exitPos: new THREE.Vector3(-4.65 * m, 1.65, -3.95),
    };
  }

  _buildTypeC(addWall, addBox, wallMat, bathTileMat, glassMat, frameMat, unitLabel) {
    // Wrap-around panoramic glass along BOTH front (z = -13.3) and left corner (x = -5.8)
    addWall(0, UNIT_Z_FRONT, UNIT_W, 0.16, wallMat, 0.38);
    const frontGlass = new THREE.Mesh(new THREE.PlaneGeometry(UNIT_W - 0.2, WALL_H - 0.48), glassMat);
    frontGlass.position.set(0, 0.38 + (WALL_H - 0.48) * 0.5, UNIT_Z_FRONT);
    const topTransomZ = new THREE.Mesh(new THREE.BoxGeometry(UNIT_W, 0.2, 0.18), frameMat);
    topTransomZ.position.set(0, WALL_H - 0.08, UNIT_Z_FRONT);

    addWall(-5.8, -9.55, 0.16, 7.5, wallMat, 0.38);
    addWall(-5.8, -4.75, 0.16, 2.1);
    const sideGlass = new THREE.Mesh(new THREE.PlaneGeometry(7.3, WALL_H - 0.48), glassMat);
    sideGlass.rotation.y = Math.PI / 2;
    sideGlass.position.set(-5.8, 0.38 + (WALL_H - 0.48) * 0.5, -9.55);
    const topTransomX = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 7.5), frameMat);
    topTransomX.position.set(-5.8, WALL_H - 0.08, -9.55);
    this.unitGroup.add(frontGlass, topTransomZ, sideGlass, topTransomX);

    // Entryway (back-left)
    addWall(-3.5, -4.75, 0.16, 2.1);
    addBox(-4.65, 0.03, -3.82, 1.1, 2.15, 0.08,
      new THREE.MeshStandardMaterial({ map: createClosedEntryDoorTexture(unitLabel), roughness: 0.55 }),
    );
    addBox(-5.45, 0.03, -4.7, 0.48, 2.1, 1.5, '#e2e8f0', true);

    // Modern White & Gray Kitchen + Island (center-back)
    const cabWhite = new THREE.MeshStandardMaterial({ color: '#eef0f2', roughness: 0.4 });
    const counterGray = new THREE.MeshStandardMaterial({ color: '#d1d5db', roughness: 0.3 });
    addBox(-1.2, 0.03, -4.1, 3.6, 0.85, 0.65, cabWhite, true);
    addBox(-1.2, 0.88, -4.1, 3.6, 0.05, 0.68, counterGray);
    addBox(-1.0, 0.03, -6.3, 2.1, 0.85, 0.72, cabWhite, true); // Island
    addBox(-1.0, 0.88, -6.3, 2.1, 0.05, 0.75, counterGray);
    addBox(1.0, 0.03, -4.2, 0.8, 1.85, 0.8, '#94a3b8', true); // Fridge

    // Dining + Corner L-Sectional Living Room
    this._buildDiningSet(-3.7, -8.5, addBox);
    addBox(-3.9, 0.03, -11.4, 2.4, 0.42, 0.85, '#d6cfc4', true); // L-sofa main
    addBox(-4.7, 0.03, -10.5, 0.85, 0.42, 1.8, '#d6cfc4', true); // L-sofa chaise
    addBox(-2.8, 0.03, -10.3, 0.9, 0.35, 0.9, '#856548', true); // Table
    addBox(1.25, 0.03, -11.3, 0.45, 0.5, 2.2, '#4b5563', true); // TV stand
    addBox(1.4, 0.65, -11.3, 0.08, 0.95, 1.6, '#111827'); // Flat TV
    addBox(-1.2, 0.03, -12.6, 0.65, WALL_H, 0.65, '#333940', true); // Corner structural column

    // Main Bath + Bedroom 3 (back-right)
    addWall(1.6, -5.25, 0.14, 3.1);
    addWall(3.7, -5.25, 0.14, 3.1);
    addWall(3.25, -6.8, 0.9, 0.14); // bath door x in [1.6, 2.8]
    this._buildBathroom(2.65, -5.2, 1.9, 2.8, addBox, bathTileMat);
    addWall(5.35, -6.8, 0.9, 0.14); // bed3 door x in [3.7, 4.9]
    this._buildBed(4.8, -5.2, 1.35, 1.95, '#e2e8f0', addBox);

    // Bedroom 2 (middle-right)
    addWall(3.7, -9.6, 4.2, 0.14);
    addWall(1.6, -7.5, 0.14, 1.4); // door z in [-9.6, -8.2]
    this._buildBed(4.3, -8.2, 1.4, 1.95, '#fed7aa', addBox);
    addBox(2.5, 0.03, -7.2, 1.4, 2.1, 0.6, '#6b4c35', true);

    // Master Bedroom (front-right with warm gold/yellow bed)
    addWall(1.6, -12.15, 0.14, 2.3); // door z in [-11.0, -9.6]
    this._buildBed(4.3, -11.5, 1.9, 2.05, '#eab308', addBox);
    addBox(2.4, 0.03, -12.7, 1.0, 0.75, 0.55, '#6b4c35', true);

    return {
      planName: 'C타입 (타워형 코너 개방형)',
      startPos: new THREE.Vector3(-4.65, 1.65, -4.65),
      startYaw: Math.PI * 0.9,
      exitPos: new THREE.Vector3(-4.65, 1.65, -3.95),
    };
  }

  unmount() {
    if (this.unitGroup) {
      this.parcelGroup.remove(this.unitGroup);
      this.unitGroup.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
      });
    }
    this.unitGroup = null;
  }
}
