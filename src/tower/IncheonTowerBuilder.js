import * as THREE from 'three';
import { buildUndergroundParking } from './UndergroundParkingBuilder.js';
import { buildMallInteriors } from './MallInteriorBuilder.js';
import { buildAnnexHubs } from './AnnexHubsBuilder.js';
import { buildSurroundingCity } from './SurroundingCityBuilder.js';

const TRANSFER_FLOORS = new Set([50, 100, 140]);

/**
 * Computes 1.5x floor-area tapering tower center offset & chamfered half-dimensions at height y.
 */
export function getTowerProfileAtY(y, maxTowerY = 593.3) {
  const t = Math.max(0, Math.min(1, y / maxTowerY));
  const centerOffset = 62.5 - 11.5 * Math.pow(t, 1.2);
  const halfW = 48.4 - 17.8 * Math.pow(t, 0.92);
  const halfD = 39.2 - 14.1 * Math.pow(t, 0.92);
  const chamfer = Math.min(halfW, halfD) * 0.24;
  return {
    t,
    centerOffset,
    westX: -centerOffset,
    eastX: centerOffset,
    halfW,
    halfD,
    chamfer,
  };
}

/**
 * Generates the exact vertical floor schedule from B6 (-32m) through 151F (593.3m),
 * with crown spires reaching 622.3 m.
 */
export function buildFloorSchedule() {
  const maxTowerY = 593.3;
  const floors = [];

  for (let i = 0; i < 4; i += 1) {
    const f = -6 + i;
    const y = -32.0 + i * 4.5;
    floors.push({
      floor: f,
      label: `B${Math.abs(f)}`,
      y,
      height: 4.5,
      zone: 'parking',
      note: `지하 주차장 B${Math.abs(f)}층 (4.5m)`,
      ...getTowerProfileAtY(0, maxTowerY),
    });
  }

  floors.push({
    floor: -2,
    label: 'B2',
    y: -14.0,
    height: 7.0,
    zone: 'roots',
    note: '하부 뿌리 광장 (선큰)',
    ...getTowerProfileAtY(0, maxTowerY),
  });
  floors.push({
    floor: -1,
    label: 'B1',
    y: -7.0,
    height: 7.0,
    zone: 'roots',
    note: '쇼핑몰 지하 아트리움',
    ...getTowerProfileAtY(0, maxTowerY),
  });

  // 1F (5.2m, clear ~5.0m) + 2F..6F (5 x 4.8m = 24.0m) => mall roof at 29.2m
  const mallNotes = {
    1: '그랜드 로비 · 명품·뷰티관 (층고 5.2m)',
    2: '패션 · 의류(옷가게) 전문관',
    3: '스포츠 · 라이프 · 북카페',
    4: '가전 · 리빙 · 키즈관',
    5: '프리미엄 식당가 · 푸드코트',
    6: '151 멀티플렉스 영화관 (1~4관)',
  };
  let y = 0.0;
  for (let f = 1; f <= 6; f += 1) {
    const h = f === 1 ? 5.2 : 4.8;
    floors.push({
      floor: f,
      label: `${f}F`,
      y,
      height: h,
      zone: 'mall',
      note: mallNotes[f] || `백화점 쇼핑몰 ${f}층`,
      ...getTowerProfileAtY(y, maxTowerY),
    });
    y += h;
  }

  // 7F..150F (144 floors: 3 transfer/skybridge floors at 6.1m + 141 standard at 3.8m => 583.3m)
  for (let f = 7; f <= 150; f += 1) {
    const isBridge = TRANSFER_FLOORS.has(f);
    const h = isBridge ? 6.1 : 3.8;
    floors.push({
      floor: f,
      label: `${f}F`,
      y,
      height: h,
      zone: isBridge ? 'skybridge' : 'tower',
      note:
        f === 140
          ? '140층 스카이브릿지 전망대 · 스카이 카페 (선개장)'
          : isBridge
            ? `${f}층 스카이브릿지 연결층`
            : `타워 기준층 (${f}F · 층고 3.8m)`,
      ...getTowerProfileAtY(y, maxTowerY),
    });
    y += h;
  }

  // 151F Observatory: 583.3 .. 593.3 m (+ 29m crown spires => 622.3 m pinnacle)
  floors.push({
    floor: 151,
    label: '151F',
    y,
    height: 10.0,
    zone: 'observatory',
    note: '151층 최상층 스카이데크 · 유리 스카이워크 (선개장)',
    ...getTowerProfileAtY(y, maxTowerY),
  });

  return floors;
}

function getChamferedPoints(halfW, halfD, chamfer) {
  return [
    [-halfW + chamfer, -halfD],
    [halfW - chamfer, -halfD],
    [halfW, -halfD + chamfer],
    [halfW, halfD - chamfer],
    [halfW - chamfer, halfD],
    [-halfW + chamfer, halfD],
    [-halfW, halfD - chamfer],
    [-halfW, -halfD + chamfer],
  ];
}

function createChamferedUnitGeometry(thickness = 0.28) {
  const pts = getChamferedPoints(1, 1, 0.24);
  const shape = new THREE.Shape();
  pts.forEach(([px, pz], idx) => {
    if (idx === 0) shape.moveTo(px, -pz);
    else shape.lineTo(px, -pz);
  });
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: 1,
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function createTowerCurtainTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Bright sky-blue architectural glass curtain wall (8 floors high per tile)
  ctx.fillStyle = '#52b6f5';
  ctx.fillRect(0, 0, 512, 512);

  const floors = 8;
  const rowH = 512 / floors;
  const cols = 12;
  const colW = 512 / cols;

  for (let r = 0; r < floors; r += 1) {
    const ry = r * rowH;
    // Light silver-blue floor spandrel
    ctx.fillStyle = '#5b84b1';
    ctx.fillRect(0, ry, 512, rowH * 0.22);

    // Bright sky-blue glass pane reflection variation
    for (let c = 0; c < cols; c += 1) {
      const cx = c * colW;
      ctx.fillStyle = (r + c) % 3 === 0 ? '#7dd3fc' : (r + c) % 2 === 0 ? '#60c5fa' : '#38bdf8';
      ctx.fillRect(cx + 2, ry + rowH * 0.22, colW - 4, rowH * 0.76);

      // Slim sky-silver vertical mullion
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(cx, ry, 2, rowH);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function createTowerInteriorFloorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Warm charcoal-slate & oak architectural floor finish
  ctx.fillStyle = '#5c5852';
  ctx.fillRect(0, 0, 256, 256);

  const step = 64;
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      ctx.fillStyle = ((x / step + y / step) % 2 === 0) ? '#686259' : '#56514b';
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

function createMallInteriorFloorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Warm cream-travertine & honey-oak department store terrazzo
  ctx.fillStyle = '#cbbba4';
  ctx.fillRect(0, 0, 512, 512);

  const tile = 64;
  for (let y = 0; y < 512; y += tile) {
    for (let x = 0; x < 512; x += tile) {
      const idx = (x / tile + y / tile) % 3;
      ctx.fillStyle = idx === 0 ? '#d2c3ae' : idx === 1 ? '#bfa88a' : '#c7b59c';
      ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
    }
  }

  // Subtle champagne-bronze inlay grid lines
  ctx.strokeStyle = 'rgba(136, 106, 68, 0.35)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(12, 12);
  tex.anisotropy = 8;
  return tex;
}

function createMallShellTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, 1024, 512);

  // 6 floors of airy white GFRC bands + wide translucent sky-blue panoramic glazing
  const floors = 6;
  const rowH = 512 / floors;
  for (let f = 0; f < floors; f += 1) {
    const ry = f * rowH;
    // Translucent panoramic glass band allowing daylight & outside skyline visibility
    ctx.fillStyle = 'rgba(135, 206, 250, 0.34)';
    ctx.fillRect(0, ry + rowH * 0.28, 1024, rowH * 0.64);
    // Subtle vertical glass mullions
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    for (let x = 0; x < 1024; x += 64) {
      ctx.fillRect(x, ry + rowH * 0.28, 3, rowH * 0.64);
    }
    // Crisp architectural white GFRC horizontal spandrel band
    ctx.fillStyle = '#f7f8fa';
    ctx.fillRect(0, ry, 1024, rowH * 0.30);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(8, 1);
  tex.anisotropy = 8;
  return tex;
}

function createSunkenPlazaTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // High-contrast dark basalt & warm sandstone rings so white structural roots pop cleanly
  ctx.fillStyle = '#434952';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(182, 166, 142, 0.34)';
  ctx.lineWidth = 4;
  for (const r of [60, 110, 165, 215, 248]) {
    ctx.beginPath();
    ctx.arc(256, 256, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(205, 192, 172, 0.2)';
  ctx.lineWidth = 2;
  for (let a = 0; a < 24; a += 1) {
    const ang = (a / 24) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(256 + Math.cos(ang) * 40, 256 + Math.sin(ang) * 40);
    ctx.lineTo(256 + Math.cos(ang) * 255, 256 + Math.sin(ang) * 255);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates a watertight tapered organic root mesh along a 3D CatmullRomCurve3.
 */
function createTaperedRootGeometry(curve, rStart, rEnd, tubularSegs = 26, radialSegs = 10) {
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  const P = new THREE.Vector3();
  const N = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i += 1) {
    const u = i / tubularSegs;
    curve.getPointAt(u, P);
    const radius = THREE.MathUtils.lerp(rStart, rEnd, u);

    const normal = frames.normals[i];
    const binormal = frames.binormals[i];

    for (let j = 0; j <= radialSegs; j += 1) {
      const v = (j / radialSegs) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);

      N.x = cos * normal.x + sin * binormal.x;
      N.y = cos * normal.y + sin * binormal.y;
      N.z = cos * normal.z + sin * binormal.z;
      N.normalize();

      positions.push(P.x + radius * N.x, P.y + radius * N.y, P.z + radius * N.z);
      normals.push(N.x, N.y, N.z);
      uvs.push(u, j / radialSegs);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i += 1) {
    for (let j = 0; j < radialSegs; j += 1) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Builds tapered lofted glass skin geometry for one tower from yMin (34m) to yMax (584m).
 */
function buildTaperingTowerSkinGeometry(isEast, yMin = 34.0, yMax = 584.0, steps = 34) {
  const ringCount = steps + 1;
  const ringVerts = 9; // 8 corners + closed seam
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let r = 0; r < ringCount; r += 1) {
    const frac = r / steps;
    const y = THREE.MathUtils.lerp(yMin, yMax, frac);
    const prof = getTowerProfileAtY(y);
    const cx = isEast ? prof.eastX : prof.westX;
    const pts = getChamferedPoints(prof.halfW + 0.18, prof.halfD + 0.18, prof.chamfer);

    // Compute normalized perimeter U
    let totalPerim = 0;
    const cumU = [0];
    for (let i = 0; i < pts.length; i += 1) {
      const p0 = pts[i];
      const p1 = pts[(i + 1) % pts.length];
      totalPerim += Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      cumU.push(totalPerim);
    }

    const vCoord = (y - yMin) / (3.7 * 8); // 8 floors per texture repeat
    for (let i = 0; i <= pts.length; i += 1) {
      const pt = pts[i % pts.length];
      positions.push(cx + pt[0], y, pt[1]);
      uvs.push((cumU[i] / totalPerim) * 4, vCoord);
    }
  }

  for (let r = 0; r < steps; r += 1) {
    for (let i = 0; i < ringVerts - 1; i += 1) {
      const a = r * ringVerts + i;
      const b = a + 1;
      const c = (r + 1) * ringVerts + i + 1;
      const d = (r + 1) * ringVerts + i;
      indices.push(a, b, c, a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const floorSignCache = new Map();
function getFloorSignTexture(label) {
  if (floorSignCache.has(label)) return floorSignCache.get(label);
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 88);
  ctx.fillStyle = '#e0f2fe';
  ctx.font = 'bold 42px "Pretendard", "Malgun Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 49);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  floorSignCache.set(label, tex);
  return tex;
}

function createMallEntranceSignTexture(text = '151 INCHEON MALL') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 512, 96);
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 34px "Pretendard", "Malgun Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 48);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds the complete 613m 151-floor Incheon Twin Towers + lower white cylindrical department-store
 * shopping mall with sweeping downward structural roots inside a sunken circular plaza.
 */
export function buildIncheonTower(scene) {
  const root = new THREE.Group();
  root.name = 'IncheonTower151Root';
  scene.add(root);

  const floors = buildFloorSchedule();
  const floorMap = new Map(floors.map((f) => [f.floor, f]));

  const layers = {
    siteGround: new THREE.Group(),
    cityBackdrop: new THREE.Group(),
    parking: new THREE.Group(),
    exits: new THREE.Group(),
    towerShell: new THREE.Group(),
    floorSlabs: new THREE.Group(),
    skybridges: new THREE.Group(),
    mallShell: new THREE.Group(),
    rootStructures: new THREE.Group(),
    mallFloors: new THREE.Group(),
    mallInteriors: new THREE.Group(),
    annexHubs: new THREE.Group(),
    floorDetails: new THREE.Group(),
  };

  Object.entries(layers).forEach(([key, grp]) => {
    grp.name = `TowerLayer_${key}`;
    root.add(grp);
  });

  const mallTopY = floorMap.get(7)?.y ?? 29.2;
  const f151Ref = floorMap.get(151);
  const topTowerY = f151Ref ? f151Ref.y + f151Ref.height : 593.3;

  const surroundingCity = buildSurroundingCity(layers.cityBackdrop);
  const parkingSystem = buildUndergroundParking(layers.parking, layers.exits);
  const mallInteriorSystem = buildMallInteriors(layers.mallInteriors, floorMap);
  const annexSystem = buildAnnexHubs(layers.annexHubs, floorMap);

  // 1. Sunken Circular Basin (-14m, r=160m) + Outer Ground Plane
  {
    const outerGroundShape = new THREE.Shape();
    const S = 1800;
    outerGroundShape.moveTo(-S, -S);
    outerGroundShape.lineTo(S, -S);
    outerGroundShape.lineTo(S, S);
    outerGroundShape.lineTo(-S, S);
    outerGroundShape.closePath();

    const holePath = new THREE.Path();
    holePath.absarc(0, 0, 160, 0, Math.PI * 2, true);
    outerGroundShape.holes.push(holePath);

    const outerGround = new THREE.Mesh(
      new THREE.ShapeGeometry(outerGroundShape, 72),
      new THREE.MeshStandardMaterial({ color: 0x202834, roughness: 0.94 }),
    );
    outerGround.rotation.x = -Math.PI / 2;
    outerGround.position.y = 0;
    outerGround.receiveShadow = true;
    layers.siteGround.add(outerGround);

    // Light coastal promenade apron around the sunken rim (r = 160 .. 198m)
    const rimRing = new THREE.Mesh(
      new THREE.RingGeometry(160, 198, 72),
      new THREE.MeshStandardMaterial({ color: 0x8b95a3, roughness: 0.88 }),
    );
    rimRing.rotation.x = -Math.PI / 2;
    rimRing.position.y = 0.06;
    rimRing.receiveShadow = true;
    layers.siteGround.add(rimRing);

    // Sunken plaza circular floor at y = -14.0m (dark basalt & sandstone paving)
    const sunkenFloor = new THREE.Mesh(
      new THREE.CircleGeometry(160.5, 72),
      new THREE.MeshStandardMaterial({
        map: createSunkenPlazaTexture(),
        roughness: 0.85,
      }),
    );
    sunkenFloor.rotation.x = -Math.PI / 2;
    sunkenFloor.position.y = -14.0;
    sunkenFloor.receiveShadow = true;
    layers.siteGround.add(sunkenFloor);

    // Central reflective water pool & stone coping inside the sunken root plaza
    const waterPool = new THREE.Mesh(
      new THREE.CircleGeometry(22.0, 48),
      new THREE.MeshStandardMaterial({
        color: 0x1b4d66,
        roughness: 0.12,
        metalness: 0.45,
      }),
    );
    waterPool.rotation.x = -Math.PI / 2;
    waterPool.position.y = -13.92;
    layers.siteGround.add(waterPool);

    const poolCoping = new THREE.Mesh(
      new THREE.RingGeometry(21.6, 23.8, 48),
      new THREE.MeshStandardMaterial({ color: 0xa89b89, roughness: 0.78 }),
    );
    poolCoping.rotation.x = -Math.PI / 2;
    poolCoping.position.y = -13.9;
    layers.siteGround.add(poolCoping);

    const sunkenTrunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4738, roughness: 0.9 });
    const sunkenLeafMat = new THREE.MeshStandardMaterial({ color: 0x3b6e3c, roughness: 0.82 });
    const sunkenBenchMat = new THREE.MeshStandardMaterial({ color: 0x8b6744, roughness: 0.72 });
    for (let i = 0; i < 8; i += 1) {
      const ang = (i / 8) * Math.PI * 2 + 0.2;
      const tr = 28.5;
      const tx = Math.cos(ang) * tr;
      const tz = Math.sin(ang) * tr;

      const planter = new THREE.Mesh(
        new THREE.CylinderGeometry(2.2, 2.4, 0.7, 14),
        new THREE.MeshStandardMaterial({ color: 0x7c746a, roughness: 0.8 }),
      );
      planter.position.set(tx, -13.65, tz);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 2.8, 8), sunkenTrunkMat);
      trunk.position.set(tx, -12.1, tz);
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(2.1, 1), sunkenLeafMat);
      crown.position.set(tx, -10.0, tz);
      crown.castShadow = true;

      const bench = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.45, 0.9), sunkenBenchMat);
      bench.position.set(Math.cos(ang + 0.14) * 26.2, -13.75, Math.sin(ang + 0.14) * 26.2);
      bench.rotation.y = -ang;

      layers.siteGround.add(planter, trunk, crown, bench);
    }

    // Circular terraced retaining wall from y = -14m to 0m
    const retainWall = new THREE.Mesh(
      new THREE.CylinderGeometry(160, 160, 14.2, 72, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0xb7bdc6,
        roughness: 0.86,
        side: THREE.DoubleSide,
      }),
    );
    retainWall.position.y = -7.0;
    retainWall.receiveShadow = true;
    layers.siteGround.add(retainWall);

    // Clean white rim parapet fence at r = 160m
    const rimParapet = new THREE.Mesh(
      new THREE.TorusGeometry(160, 0.55, 8, 72),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45 }),
    );
    rimParapet.rotation.x = Math.PI / 2;
    rimParapet.position.y = 0.55;
    layers.siteGround.add(rimParapet);
  }

  // Opaque aerial plaza cap sealing the r = 117.5..160.5m sunken moat in aerial views
  const aerialPlazaCap = new THREE.Mesh(
    new THREE.RingGeometry(117.5, 160.5, 72),
    new THREE.MeshStandardMaterial({
      color: 0xd6d3cb,
      roughness: 0.78,
      metalness: 0.05,
    }),
  );
  aerialPlazaCap.name = 'AerialPlazaCap';
  aerialPlazaCap.rotation.x = -Math.PI / 2;
  aerialPlazaCap.position.y = -0.04;
  aerialPlazaCap.visible = false;
  layers.siteGround.add(aerialPlazaCap);

  function updateAerialUndergroundMask(
    cameraPos,
    activeFloor = null,
    cutawayMode = false,
    rootUserVisible = true,
  ) {
    const isAerial =
      !cutawayMode &&
      (activeFloor === null || activeFloor >= 1) &&
      cameraPos.y > 42.0;
    aerialPlazaCap.visible = isAerial;
    layers.rootStructures.visible = isAerial ? false : rootUserVisible;
  }

  // 2. All 151 x 2 Floor Slabs + Central Concrete Cores + Perimeter Mega-Columns (InstancedMesh)
  {
    const unitSlabGeo = createChamferedUnitGeometry(0.28);
    const slabMat = new THREE.MeshStandardMaterial({
      map: createTowerInteriorFloorTexture(),
      roughness: 0.68,
      metalness: 0.1,
    });
    const towerOnlyFloors = floors.filter((f) => f.floor >= 7);
    const slabInst = new THREE.InstancedMesh(unitSlabGeo, slabMat, towerOnlyFloors.length * 2);
    slabInst.castShadow = true;
    slabInst.receiveShadow = true;

    const coreGeo = new THREE.BoxGeometry(1, 1, 1);
    const coreMat = new THREE.MeshStandardMaterial({ color: 0x3b4450, roughness: 0.66, metalness: 0.18 });
    const coreInst = new THREE.InstancedMesh(coreGeo, coreMat, floors.length * 2);
    coreInst.castShadow = true;
    coreInst.receiveShadow = true;

    const colGeo = new THREE.BoxGeometry(1.15, 1, 1.15);
    const colMat = new THREE.MeshStandardMaterial({ color: 0x424d5b, roughness: 0.36, metalness: 0.55 });
    const colInst = new THREE.InstancedMesh(colGeo, colMat, towerOnlyFloors.length * 2 * 8);

    const dummy = new THREE.Object3D();
    let sIdx = 0;
    let coreIdx = 0;
    let cIdx = 0;

    for (const fl of floors) {
      for (const cx of [fl.westX, fl.eastX]) {
        dummy.position.set(cx, fl.y + fl.height * 0.5, 0);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(Math.max(7.5, fl.halfW * 0.44), fl.height, Math.max(6.0, fl.halfD * 0.44));
        dummy.updateMatrix();
        coreInst.setMatrixAt(coreIdx, dummy.matrix);
        coreIdx += 1;
      }
    }

    for (const fl of towerOnlyFloors) {
      for (const cx of [fl.westX, fl.eastX]) {
        // Floor slab
        dummy.position.set(cx, fl.y, 0);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(fl.halfW, 1, fl.halfD);
        dummy.updateMatrix();
        slabInst.setMatrixAt(sIdx, dummy.matrix);

        // 8 Perimeter mega-columns along chamfered edges
        const pts = getChamferedPoints(fl.halfW - 0.75, fl.halfD - 0.75, fl.chamfer);
        for (const [px, pz] of pts) {
          dummy.position.set(cx + px, fl.y + fl.height * 0.5, pz);
          dummy.scale.set(1, fl.height, 1);
          dummy.updateMatrix();
          colInst.setMatrixAt(cIdx, dummy.matrix);
          cIdx += 1;
        }
        sIdx += 1;
      }
    }

    slabInst.instanceMatrix.needsUpdate = true;
    coreInst.instanceMatrix.needsUpdate = true;
    colInst.instanceMatrix.needsUpdate = true;
    layers.floorSlabs.add(slabInst, coreInst, colInst);
  }

  // 3. Sky-Blue Translucent Tapering Exterior Curtain-Wall Skin + Sculptural Crown Spires
  {
    const curtainMat = new THREE.MeshStandardMaterial({
      map: createTowerCurtainTexture(),
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.78,
      roughness: 0.14,
      metalness: 0.48,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    for (const isEast of [false, true]) {
      const skinMesh = new THREE.Mesh(
        buildTaperingTowerSkinGeometry(isEast, mallTopY, topTowerY, 34),
        curtainMat,
      );
      skinMesh.renderOrder = 2;
      layers.towerShell.add(skinMesh);

      // Crown & twin pinnacle spire above topTowerY (+29m)
      const topProf = getTowerProfileAtY(topTowerY, topTowerY);
      const cx = isEast ? topProf.eastX : topProf.westX;

      const crownMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(topProf.halfD * 0.45, topProf.halfW * 0.92, 12, 8),
        new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.25, metalness: 0.52 }),
      );
      crownMesh.position.set(cx, topTowerY + 6.0, 0);
      crownMesh.rotation.y = Math.PI / 8;
      crownMesh.castShadow = true;
      layers.towerShell.add(crownMesh);

      const spireMast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 1.35, 19.0, 12),
        new THREE.MeshStandardMaterial({ color: 0xbae6fd, roughness: 0.22, metalness: 0.65 }),
      );
      spireMast.position.set(cx, topTowerY + 19.5, 0);
      layers.towerShell.add(spireMast);

      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.55, 12, 12),
        new THREE.MeshStandardMaterial({ color: 0xff4d4d, emissive: 0xff2222, emissiveIntensity: 1.6 }),
      );
      beacon.position.set(cx, topTowerY + 28.8, 0);
      layers.towerShell.add(beacon);
    }
  }

  // 4. Three Walkable Skybridges at 50F, 100F, 140F
  {
    const trussMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.34, metalness: 0.68 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x60c5fa,
      transparent: true,
      opacity: 0.46,
      roughness: 0.12,
      metalness: 0.48,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x6b6054, roughness: 0.72 });

    for (const fNum of [50, 100, 140]) {
      const fl = floorMap.get(fNum);
      if (!fl) continue;

      const span = (fl.eastX - fl.westX) - fl.halfW * 1.55;
      const bridgeW = 18.0;
      const bridgeH = fl.height;
      const bg = new THREE.Group();
      bg.name = `Skybridge_${fNum}F`;
      bg.position.set(0, fl.y, 0);

      const bottomDeck = new THREE.Mesh(new THREE.BoxGeometry(span, 0.4, bridgeW), deckMat);
      bottomDeck.position.y = 0.2;
      bottomDeck.receiveShadow = true;

      const topDeck = new THREE.Mesh(new THREE.BoxGeometry(span, 0.45, bridgeW), trussMat);
      topDeck.position.y = bridgeH - 0.22;

      const glassSides = new THREE.Mesh(new THREE.BoxGeometry(span, bridgeH - 0.8, bridgeW - 0.1), glassMat);
      glassSides.position.y = bridgeH * 0.5;
      glassSides.renderOrder = 3;

      bg.add(bottomDeck, topDeck, glassSides);

      // Steel perimeter truss chords & diagonals
      for (const sideZ of [-bridgeW * 0.5, bridgeW * 0.5]) {
        const chordTop = new THREE.Mesh(new THREE.BoxGeometry(span, 0.35, 0.35), trussMat);
        chordTop.position.set(0, bridgeH - 0.3, sideZ);
        const chordBot = new THREE.Mesh(new THREE.BoxGeometry(span, 0.35, 0.35), trussMat);
        chordBot.position.set(0, 0.3, sideZ);
        bg.add(chordTop, chordBot);

        const segs = 6;
        for (let s = 0; s < segs; s += 1) {
          const x0 = -span * 0.5 + (s / segs) * span;
          const x1 = -span * 0.5 + ((s + 1) / segs) * span;
          const midX = (x0 + x1) * 0.5;
          const dx = x1 - x0;
          const diagLen = Math.hypot(dx, bridgeH);
          const diag = new THREE.Mesh(new THREE.BoxGeometry(diagLen, 0.24, 0.24), trussMat);
          diag.position.set(midX, bridgeH * 0.5, sideZ);
          diag.rotation.z = s % 2 === 0 ? Math.atan2(bridgeH, dx) : -Math.atan2(bridgeH, dx);
          bg.add(diag);
        }
      }

      layers.skybridges.add(bg);
    }
  }

  // 5. Lower White Cylindrical Department-Store Shopping Mall Shell (r = 118m, y = 0..mallTopY)
  {
    const mallR = 118.0;
    const mallH = mallTopY;
    const whiteMat = new THREE.MeshStandardMaterial({
      color: 0xf6f7f9,
      roughness: 0.46,
      metalness: 0.08,
    });

    // Cylindrical exterior cladding with translucent panoramic glass bands & white spandrels
    const drumMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(mallR, mallR, mallH, 72, 1, true),
      new THREE.MeshStandardMaterial({
        map: createMallShellTexture(),
        transparent: true,
        roughness: 0.28,
        metalness: 0.18,
        side: THREE.DoubleSide,
      }),
    );
    drumMesh.position.y = mallH * 0.5;
    drumMesh.renderOrder = 1;
    layers.mallShell.add(drumMesh);

    // 72 Fluted architectural white vertical fins wrapping the cylinder
    const finCount = 72;
    const finGeo = new THREE.BoxGeometry(0.75, mallH + 1.2, 1.35);
    const finInst = new THREE.InstancedMesh(finGeo, whiteMat, finCount);
    finInst.castShadow = true;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < finCount; i += 1) {
      const ang = (i / finCount) * Math.PI * 2;
      const fx = Math.cos(ang) * (mallR + 0.45);
      const fz = Math.sin(ang) * (mallR + 0.45);
      dummy.position.set(fx, mallH * 0.5, fz);
      dummy.rotation.set(0, -ang + Math.PI / 2, 0);
      dummy.updateMatrix();
      finInst.setMatrixAt(i, dummy.matrix);
    }
    finInst.instanceMatrix.needsUpdate = true;
    layers.mallShell.add(finInst);

    // Crisp white top parapet crown & bottom collar ring
    const topBand = new THREE.Mesh(
      new THREE.CylinderGeometry(mallR + 1.2, mallR + 1.0, 2.2, 72, 1, true),
      whiteMat,
    );
    topBand.position.y = mallH + 0.4;
    layers.mallShell.add(topBand);

    const botCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(mallR + 1.2, mallR + 1.6, 2.6, 72),
      whiteMat,
    );
    botCollar.position.y = 1.2;
    layers.mallShell.add(botCollar);

    // Solid opaque exterior white roof slab sealing the entire mall drum (no sky or upper towers visible inside)
    const mallSolidRoof = new THREE.Mesh(
      new THREE.CircleGeometry(mallR + 1.1, 72),
      new THREE.MeshStandardMaterial({ color: 0xf5f7fa, roughness: 0.55, side: THREE.DoubleSide }),
    );
    mallSolidRoof.rotation.x = -Math.PI / 2;
    mallSolidRoof.position.y = mallH + 0.06;
    mallSolidRoof.receiveShadow = true;
    layers.mallShell.add(mallSolidRoof);

    // Bright luminous daylight skylight ceiling underside at mallH - 0.35m (open-sky atrium feel without upper-tower bleed)
    const ceilingMat = new THREE.MeshStandardMaterial({
      color: 0xf0f7ff,
      emissive: 0xdbeafe,
      emissiveIntensity: 0.55,
      roughness: 0.45,
      side: THREE.DoubleSide,
    });
    const mallCeiling = new THREE.Mesh(new THREE.CircleGeometry(mallR - 0.5, 72), ceilingMat);
    mallCeiling.rotation.x = Math.PI / 2;
    mallCeiling.position.y = mallH - 0.35;
    layers.mallShell.add(mallCeiling);

    const ceilFrameMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.42, metalness: 0.25 });
    const ceilLedMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff5e4,
      emissiveIntensity: 0.9,
    });
    const ceilBrassMat = new THREE.MeshStandardMaterial({ color: 0xc8a468, metalness: 0.72, roughness: 0.28 });

    for (const haloR of [16, 30, 52, 78, 102]) {
      const halo = new THREE.Mesh(new THREE.TorusGeometry(haloR, 0.22, 8, 64), ceilLedMat);
      halo.rotation.x = Math.PI / 2;
      halo.position.y = mallH - 0.48;
      layers.mallShell.add(halo);
    }
    for (let rIdx = 0; rIdx < 16; rIdx += 1) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, mallR * 1.94), ceilFrameMat);
      rib.position.y = mallH - 0.52;
      rib.rotation.y = (rIdx / 16) * Math.PI;
      layers.mallShell.add(rib);
    }
    const chandelier = new THREE.Mesh(new THREE.TorusGeometry(8.5, 0.32, 10, 48), ceilBrassMat);
    chandelier.rotation.x = Math.PI / 2;
    chandelier.position.y = mallH - 1.3;
    layers.mallShell.add(chandelier);

    // Main South Department-Store Entrance Bridge & Canopy (West/North/East connect to the 3 exterior hubs)
    const signMat = new THREE.MeshStandardMaterial({ map: createMallEntranceSignTexture('151 DEPARTMENT & MALL') });
    const southPortal = new THREE.Group();
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(28, 1.3, 10.5), whiteMat);
    canopy.position.set(0, 6.2, mallR + 5.0);
    canopy.castShadow = true;

    const signBoard = new THREE.Mesh(new THREE.PlaneGeometry(22, 2.8), signMat);
    signBoard.position.set(0, 6.3, mallR + 10.35);

    const bridgeWalk = new THREE.Mesh(
      new THREE.BoxGeometry(26, 0.6, 46),
      new THREE.MeshStandardMaterial({ color: 0xe6e8ec, roughness: 0.72 }),
    );
    bridgeWalk.position.set(0, -0.3, mallR + 23.0);
    bridgeWalk.receiveShadow = true;

    southPortal.add(canopy, signBoard, bridgeWalk);
    layers.mallShell.add(southPortal);
  }

  // 6. Downward-Extending White Structural Roots ("하부에 뿌리 같은 구조물을 밑으로 늘인 원기둥")
  {
    const rootMat = new THREE.MeshStandardMaterial({
      color: 0xf3f5f8,
      roughness: 0.48,
      metalness: 0.08,
    });
    const padMat = new THREE.MeshStandardMaterial({ color: 0xe4e8ee, roughness: 0.65 });

    // 24 Primary sweeping outer structural roots from r=117m drum down to y = -14.3m
    const primaryCount = 24;
    for (let i = 0; i < primaryCount; i += 1) {
      const ang = (i / primaryCount) * Math.PI * 2;
      const swing = (i % 2 === 0 ? 1 : -1) * 0.06;
      const attachY = i % 2 === 0 ? 15.0 : 10.5;

      const p0 = new THREE.Vector3(Math.cos(ang) * 117.0, attachY, Math.sin(ang) * 117.0);
      const p1 = new THREE.Vector3(
        Math.cos(ang + swing * 0.4) * 120.0,
        3.5,
        Math.sin(ang + swing * 0.4) * 120.0,
      );
      const p2 = new THREE.Vector3(
        Math.cos(ang + swing) * 128.0,
        -6.5,
        Math.sin(ang + swing) * 128.0,
      );
      const endR = i % 2 === 0 ? 146.0 : 138.0;
      const p3 = new THREE.Vector3(
        Math.cos(ang + swing * 1.45) * endR,
        -14.3,
        Math.sin(ang + swing * 1.45) * endR,
      );

      const curve = new THREE.CatmullRomCurve3([p0, p1, p2, p3]);
      const rStart = i % 2 === 0 ? 3.5 : 2.9;
      const rEnd = i % 2 === 0 ? 1.25 : 1.05;
      const mesh = new THREE.Mesh(createTaperedRootGeometry(curve, rStart, rEnd, 24, 10), rootMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      layers.rootStructures.add(mesh);

      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(rEnd * 1.4, rEnd * 1.9, 0.8, 12), padMat);
      plinth.position.set(p3.x, -13.7, p3.z);
      layers.rootStructures.add(plinth);

      // Secondary branching root tendril splitting outward near y = -1.5m
      const branchAng = ang - swing * 1.8;
      const b0 = curve.getPointAt(0.42);
      const b1 = new THREE.Vector3(
        Math.cos(ang + swing * 0.3) * 134.0,
        -7.2,
        Math.sin(ang + swing * 0.3) * 134.0,
      );
      const b2 = new THREE.Vector3(
        Math.cos(branchAng) * 154.0,
        -14.3,
        Math.sin(branchAng) * 154.0,
      );
      const bCurve = new THREE.CatmullRomCurve3([b0, b1, b2]);
      const bMesh = new THREE.Mesh(createTaperedRootGeometry(bCurve, 1.7, 0.68, 16, 8), rootMat);
      bMesh.castShadow = true;
      bMesh.receiveShadow = true;
      layers.rootStructures.add(bMesh);
    }

    // 16 Inner white sculptural buttress roots supporting the floating mall belly down to sunken plaza
    const innerCount = 16;
    for (let i = 0; i < innerCount; i += 1) {
      const ang = (i / innerCount) * Math.PI * 2 + Math.PI / innerCount;
      const p0 = new THREE.Vector3(Math.cos(ang) * 98.0, 2.0, Math.sin(ang) * 98.0);
      const p1 = new THREE.Vector3(Math.cos(ang) * 80.0, -5.0, Math.sin(ang) * 80.0);
      const p2 = new THREE.Vector3(Math.cos(ang + 0.05) * 52.0, -14.3, Math.sin(ang + 0.05) * 52.0);
      const curve = new THREE.CatmullRomCurve3([p0, p1, p2]);
      const mesh = new THREE.Mesh(createTaperedRootGeometry(curve, 2.7, 0.95, 18, 8), rootMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      layers.rootStructures.add(mesh);
    }

    // Smooth white underbelly bowl cap beneath the mall drum so the underside looks finished from B2
    const underbelly = new THREE.Mesh(
      new THREE.CylinderGeometry(117.5, 96.0, 3.2, 64, 1, false),
      rootMat,
    );
    underbelly.position.y = -1.4;
    layers.rootStructures.add(underbelly);
  }

  // 7. Luxury Warm Department-Store Mall Interior (1F..6F Ring Slabs + B1 Mezzanine + Wood Fascia + Escalators)
  {
    const mallSlabMat = new THREE.MeshStandardMaterial({
      map: createMallInteriorFloorTexture(),
      roughness: 0.62,
      metalness: 0.06,
      side: THREE.DoubleSide,
    });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x735236, roughness: 0.64, metalness: 0.05 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xc8a468, roughness: 0.28, metalness: 0.72 });
    const coveLedMat = new THREE.MeshStandardMaterial({
      color: 0xfff5e4,
      emissive: 0xffd8a8,
      emissiveIntensity: 0.85,
    });
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x9fd8f5,
      transparent: true,
      opacity: 0.34,
      roughness: 0.14,
      side: THREE.DoubleSide,
    });

    for (const fl of floors) {
      if (fl.floor === -1) {
        // Sunken B1 mezzanine ring
        const b1Ring = new THREE.Mesh(new THREE.RingGeometry(40, 94, 64), mallSlabMat);
        b1Ring.rotation.x = -Math.PI / 2;
        b1Ring.position.y = fl.y;
        b1Ring.receiveShadow = true;
        layers.mallFloors.add(b1Ring);
      } else if (fl.floor >= 1 && fl.floor <= 6) {
        const ring = new THREE.Mesh(new THREE.RingGeometry(30, 117.0, 64), mallSlabMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = fl.y;
        ring.receiveShadow = true;
        layers.mallFloors.add(ring);

        // Glass atrium guardrail + champagne-brass top handrail cap around central r=30m void
        const rail = new THREE.Mesh(new THREE.CylinderGeometry(30.1, 30.1, 1.15, 64, 1, true), railMat);
        rail.position.y = fl.y + 0.58;
        layers.mallFloors.add(rail);

        const brassCap = new THREE.Mesh(new THREE.TorusGeometry(30.15, 0.08, 8, 64), brassMat);
        brassCap.rotation.x = Math.PI / 2;
        brassCap.position.y = fl.y + 1.15;
        layers.mallFloors.add(brassCap);

        if (fl.floor >= 2) {
          // Clean soffit ceiling underside 0.38m below ring slab (prevents underside Z-fighting)
          const soffit = new THREE.Mesh(
            new THREE.RingGeometry(30, 117.0, 64),
            new THREE.MeshStandardMaterial({ color: 0xd8cdbd, roughness: 0.82, side: THREE.DoubleSide }),
          );
          soffit.rotation.x = Math.PI / 2;
          soffit.position.y = fl.y - 0.38;
          layers.mallFloors.add(soffit);

          // Warm walnut wood atrium fascia ring & warm 3000K recessed LED cove below slab edge
          const fascia = new THREE.Mesh(new THREE.CylinderGeometry(29.92, 29.92, 0.95, 64, 1, true), woodMat);
          fascia.position.y = fl.y - 0.42;
          const cove = new THREE.Mesh(new THREE.TorusGeometry(30.05, 0.13, 8, 64), coveLedMat);
          cove.rotation.x = Math.PI / 2;
          cove.position.y = fl.y - 0.88;
          layers.mallFloors.add(fascia, cove);

          // Central atrium crossover timber pedestrian bridges (+ shape across r=30m void)
          const walkwayEW = new THREE.Mesh(new THREE.BoxGeometry(64, 0.32, 9.0), woodMat);
          walkwayEW.position.set(0, fl.y + 0.18, 0);
          walkwayEW.receiveShadow = true;
          const walkwayNS = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.32, 64), woodMat);
          walkwayNS.position.set(0, fl.y + 0.18, 0);
          walkwayNS.receiveShadow = true;
          layers.mallFloors.add(walkwayEW, walkwayNS);
        }
      }
    }

    // Working Animated Dual-Lane Escalators (UP & DOWN) linking 1F <-> 6F
    const stepCanvas = document.createElement('canvas');
    stepCanvas.width = 128;
    stepCanvas.height = 256;
    const sCtx = stepCanvas.getContext('2d');
    sCtx.fillStyle = '#2d3748';
    sCtx.fillRect(0, 0, 128, 256);
    for (let y = 0; y < 256; y += 32) {
      sCtx.fillStyle = '#475569';
      sCtx.fillRect(4, y + 2, 120, 24);
      sCtx.fillStyle = '#facc15';
      sCtx.fillRect(8, y + 24, 112, 3);
    }
    const escStepTexUp = new THREE.CanvasTexture(stepCanvas);
    escStepTexUp.colorSpace = THREE.SRGBColorSpace;
    escStepTexUp.wrapS = THREE.RepeatWrapping;
    escStepTexUp.wrapT = THREE.RepeatWrapping;
    escStepTexUp.repeat.set(1, 10);

    const escStepTexDown = escStepTexUp.clone();
    escStepTexDown.needsUpdate = true;

    const escStepMatUp = new THREE.MeshStandardMaterial({ map: escStepTexUp, roughness: 0.55 });
    const escStepMatDown = new THREE.MeshStandardMaterial({ map: escStepTexDown, roughness: 0.55 });
    const escFrameMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.65, roughness: 0.3 });
    const greenLampMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.9 });
    const amberLampMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.9 });

    var escalatorSpecs = [];
    for (let f = 1; f <= 5; f += 1) {
      const flBot = floorMap.get(f);
      const flTop = floorMap.get(f + 1);
      if (!flBot || !flTop) continue;
      const dy = flTop.y - flBot.y;
      const run = 14.5;
      const len = Math.hypot(run, dy);
      const pitch = Math.atan2(dy, run);

      for (const lane of [
        { dir: 1, x: -22.5, fromF: f, toF: f + 1, zBot: -run * 0.5, zTop: run * 0.5 },
        { dir: -1, x: 22.5, fromF: f + 1, toF: f, zBot: -run * 0.5, zTop: run * 0.5 },
      ]) {
        const startZ = lane.dir > 0 ? lane.zBot : lane.zTop;
        const endZ = lane.dir > 0 ? lane.zTop : lane.zBot;
        const startY = lane.dir > 0 ? flBot.y : flTop.y;
        const endY = lane.dir > 0 ? flTop.y : flBot.y;

        const eg = new THREE.Group();
        eg.position.set(lane.x, flBot.y + dy * 0.5, 0);
        // Bottom is -zBot, Top is +zTop -> slope upward from -z to +z
        eg.rotation.x = -pitch;

        const deck = new THREE.Mesh(
          new THREE.BoxGeometry(2.4, 0.42, len),
          lane.dir > 0 ? escStepMatUp : escStepMatDown,
        );
        const railL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.05, len), railMat);
        railL.position.set(-1.15, 0.72, 0);
        const railR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.05, len), railMat);
        railR.position.set(1.15, 0.72, 0);
        const trim = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, len), escFrameMat);
        trim.position.y = -0.25;
        eg.add(deck, railL, railR, trim);
        layers.mallFloors.add(eg);

        // Glowing direction entry bollard on the entry landing
        const lamp = new THREE.Mesh(
          new THREE.CylinderGeometry(0.22, 0.22, 0.85, 10),
          lane.dir > 0 ? greenLampMat : amberLampMat,
        );
        lamp.position.set(lane.x + 1.35, startY + 0.42, startZ);
        layers.mallFloors.add(lamp);

        escalatorSpecs.push({
          fromFloor: lane.fromF,
          toFloor: lane.toF,
          dir: lane.dir,
          x: lane.x,
          startY,
          startZ,
          endY,
          endZ,
        });
      }
    }

    var animateEscalatorSteps = (dt) => {
      escStepTexUp.offset.y = (escStepTexUp.offset.y - dt * 1.4) % 1;
      escStepTexDown.offset.y = (escStepTexDown.offset.y + dt * 1.4) % 1;
    };

    // Mall Inter-Floor Elevator Core at (0, 62) (strictly B6 ~ 6F)
    const mallElevCore = new THREE.Mesh(
      new THREE.BoxGeometry(10, mallTopY, 6.5),
      new THREE.MeshStandardMaterial({ color: 0x3b4450, roughness: 0.6 }),
    );
    mallElevCore.position.set(0, mallTopY * 0.5, 65.5);
    layers.mallFloors.add(mallElevCore);

    // 1F Central Atrium Waterfall Garden & Reflecting Pool (inspired by The Hyundai Seoul)
    const atriumPool = new THREE.Mesh(
      new THREE.CircleGeometry(14.5, 48),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.14, metalness: 0.42, transparent: true, opacity: 0.85 }),
    );
    atriumPool.rotation.x = -Math.PI / 2;
    atriumPool.position.y = 0.06;
    const poolRim = new THREE.Mesh(
      new THREE.RingGeometry(14.3, 15.8, 48),
      new THREE.MeshStandardMaterial({ color: 0xe2ddd3, roughness: 0.55 }),
    );
    poolRim.rotation.x = -Math.PI / 2;
    poolRim.position.y = 0.08;

    const waterfallCore = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 4.4, 11.5, 24),
      new THREE.MeshStandardMaterial({ color: 0xd6d3cb, roughness: 0.65 }),
    );
    waterfallCore.position.y = 5.75;
    const waterfallCurtain = new THREE.Mesh(
      new THREE.CylinderGeometry(3.45, 4.65, 10.8, 24, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.35,
        transparent: true,
        opacity: 0.62,
        side: THREE.DoubleSide,
      }),
    );
    waterfallCurtain.position.y = 5.5;
    layers.mallFloors.add(atriumPool, poolRim, waterfallCore, waterfallCurtain);

    // 1F Grand Mall Lobby planters with lush indoor atrium trees & curved wood seating
    const planterMat = new THREE.MeshStandardMaterial({ color: 0x8b6744, roughness: 0.68 });
    const innerLeafMat = new THREE.MeshStandardMaterial({ color: 0x3d7340, roughness: 0.82 });
    const innerTrunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4636, roughness: 0.9 });
    for (let i = 0; i < 8; i += 1) {
      const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const pr = 36.0;
      const px = Math.cos(ang) * pr;
      const pz = Math.sin(ang) * pr;
      const island = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.9, 0.65, 16), planterMat);
      island.position.set(px, 0.32, pz);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 2.5, 8), innerTrunkMat);
      trunk.position.set(px, 1.7, pz);
      const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(1.85, 1), innerLeafMat);
      canopy.position.set(px, 3.55, pz);
      layers.mallFloors.add(island, trunk, canopy);
    }
  }

  // 8. Windowed Floor Detail Pool (renders ONLY nearest +-6 floors dynamically for performance)
  const poolSize = 13;
  const detailPool = [];
  const coreDoorMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.72, roughness: 0.26 });
  const doorTrimMat = new THREE.MeshStandardMaterial({ color: 0x8c7355, metalness: 0.58, roughness: 0.35 });
  const ledMat = new THREE.MeshStandardMaterial({ color: 0xfff3df, emissive: 0xffd8a8, emissiveIntensity: 0.85 });
  const glassRailMat = new THREE.MeshStandardMaterial({
    color: 0x6cb8e6,
    transparent: true,
    opacity: 0.34,
    roughness: 0.12,
    side: THREE.DoubleSide,
  });

  function createFloorRig() {
    const g = new THREE.Group();
    g.visible = false;

    const createTowerRig = () => {
      const tg = new THREE.Group();
      // Elevator doors with champagne-bronze frames on N/S core walls
      for (const sideZ of [-1, 1]) {
        for (const dx of [-2.2, 0, 2.2]) {
          const frame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.48, 0.12), doorTrimMat);
          frame.position.set(dx, 1.24, sideZ * 3.76);
          const door = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.35, 0.15), coreDoorMat);
          door.position.set(dx, 1.18, sideZ * 3.8);
          tg.add(frame, door);
        }
      }
      // Illuminated floor number plaque
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(2.6, 0.95),
        new THREE.MeshBasicMaterial({ map: getFloorSignTexture('1F') }),
      );
      sign.position.set(0, 2.85, 3.88);
      sign.userData.isFloorSign = true;
      tg.add(sign);

      // Ceiling LED light loop
      const ledRing = new THREE.Mesh(new THREE.BoxGeometry(14, 0.08, 10), ledMat);
      ledRing.position.set(0, 3.35, 0);
      ledRing.userData.isCeilingLed = true;
      tg.add(ledRing);

      // Glass interior safety railing along perimeter
      const railNorth = new THREE.Mesh(new THREE.BoxGeometry(1, 1.1, 0.08), glassRailMat);
      railNorth.userData.railRole = 'ns';
      tg.add(railNorth);

      const railSouth = new THREE.Mesh(new THREE.BoxGeometry(1, 1.1, 0.08), glassRailMat);
      railSouth.userData.railRole = 'ns';
      tg.add(railSouth);

      return { tg, sign, ledRing, railNorth, railSouth };
    };

    const west = createTowerRig();
    const east = createTowerRig();
    g.add(west.tg, east.tg);
    layers.floorDetails.add(g);

    return { g, west, east, assignedFloor: null };
  }

  for (let i = 0; i < poolSize; i += 1) {
    detailPool.push(createFloorRig());
  }

  let lastCenterFloor = null;
  let lastWindowRadius = null;

  function updateFloorWindow(cameraPos, activeFloor = null, windowRadius = 4) {
    if (!layers.floorDetails.visible) return;

    // Determine nearest floor to either active walk floor or camera height
    let targetFloor = activeFloor;
    if (targetFloor === null || targetFloor === undefined) {
      let bestDist = Infinity;
      for (const fl of floors) {
        const d = Math.abs(cameraPos.y - (fl.y + 1.8));
        if (d < bestDist) {
          bestDist = d;
          targetFloor = fl.floor;
        }
      }
    }

    if (targetFloor === lastCenterFloor && windowRadius === lastWindowRadius) return;
    lastCenterFloor = targetFloor;
    lastWindowRadius = windowRadius;

    const r = Math.min(6, Math.max(1, windowRadius));
    let slotIdx = 0;

    for (let f = targetFloor - r; f <= targetFloor + r; f += 1) {
      if (slotIdx >= detailPool.length) break;
      const fl = floorMap.get(f);
      if (!fl || fl.floor <= 6) continue;

      const rig = detailPool[slotIdx];
      slotIdx += 1;
      rig.g.visible = true;
      rig.g.position.set(0, fl.y, 0);

      const signTex = getFloorSignTexture(fl.label);
      const applySide = (sideRig, cx) => {
        sideRig.tg.position.set(cx, 0, 0);
        if (sideRig.sign.material.map !== signTex) {
          sideRig.sign.material.map = signTex;
          sideRig.sign.material.needsUpdate = true;
        }
        const zEdge = Math.max(8, fl.halfD - 0.8);
        const spanX = Math.max(12, fl.halfW * 1.45);
        sideRig.sign.position.set(0, Math.min(2.9, fl.height - 0.6), Math.max(3.3, fl.halfD * 0.22) + 0.12);
        sideRig.ledRing.position.set(0, fl.height - 0.35, 0);
        sideRig.ledRing.scale.set(spanX / 14, 1, Math.max(6, fl.halfD) / 10);

        sideRig.railNorth.scale.set(spanX, 1, 1);
        sideRig.railNorth.position.set(0, 0.55, -zEdge);
        sideRig.railSouth.scale.set(spanX, 1, 1);
        sideRig.railSouth.position.set(0, 0.55, zEdge);
      };

      applySide(rig.west, fl.westX);
      applySide(rig.east, fl.eastX);
    }

    for (let k = slotIdx; k < detailPool.length; k += 1) {
      detailPool[k].g.visible = false;
    }
  }

  // Camera presets
  const presets = {
    overview: {
      position: new THREE.Vector3(480, 360, 620),
      target: new THREE.Vector3(0, 230, 0),
    },
    roots: {
      position: new THREE.Vector3(215, 24, 235),
      target: new THREE.Vector3(0, 6, 0),
    },
    atrium: {
      position: new THREE.Vector3(52, 18, 56),
      target: new THREE.Vector3(0, 12, 0),
    },
    skybridge: {
      position: new THREE.Vector3(0, 395, 118),
      target: new THREE.Vector3(0, 368, 0),
    },
    topDeck: {
      position: new THREE.Vector3(96, 598, 120),
      target: new THREE.Vector3(0, 582, 0),
    },
    parking: {
      position: new THREE.Vector3(165, 28, 180),
      target: new THREE.Vector3(0, -24, 0),
    },
    exits: {
      position: new THREE.Vector3(215, 48, 215),
      target: new THREE.Vector3(90, 0, 50),
    },
    ...annexSystem.hubPresets,
  };

  return {
    root,
    layers,
    floors,
    floorMap,
    presets,
    surroundingCity,
    parkingSystem,
    mallInteriorSystem,
    annexSystem,
    escalatorSpecs,
    updateEscalators: animateEscalatorSteps,
    updateAerialUndergroundMask,
    updateFloorWindow,
  };
}
