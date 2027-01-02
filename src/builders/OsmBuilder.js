import * as THREE from 'three';
import { extractRoadBlocks } from './RoadBlockAnalyzer.js';
import {
  buildPoonglim3AptFromFootprint,
  buildPoonglim3Landscaping,
  buildPoonglim3SanggaFromFootprint,
  matchPoonglim3Anchor,
} from './Poonglim3Builder.js';
import {
  buildPoonglim4AptFromFootprint,
  buildPoonglim4Landscaping,
  buildPoonglim4MgmtFromFootprint,
  buildPoonglim4SanggaFromFootprint,
  matchPoonglim4Anchor,
} from './Poonglim4Builder.js';
import {
  buildPoonglim6AptFromFootprint,
  buildPoonglim6Landscaping,
  matchPoonglim6Anchor,
} from './Poonglim6Builder.js';
import {
  buildAAA006BuildingFromFootprint,
  buildAAA008BuildingFromFootprint,
  buildCommercialDistrictLandscaping,
} from './CommercialBlocksBuilder.js';
import {
  buildShinsongSchoolBuildingFromFootprint,
  buildShinsongSchoolsLandscaping,
} from './ShinsongSchoolsBuilder.js';
import {
  buildHillstateAptFromFootprint,
  buildHillstateLandscaping,
  matchHillstateAnchor,
} from './HillstateBuilder.js';
import {
  buildAAA005BuildingFromFootprint,
  buildAAA005Landscaping,
} from './CoastGuardCommercialBuilder.js';
import {
  buildAAA003BuildingFromFootprint,
  buildAAA003Landscaping,
} from './AcriaCenterPlazaBuilder.js';
import {
  buildAAA009BuildingFromFootprint,
  buildAAA009Landscaping,
} from './SongdoPlazaFrisanteBuilder.js';
import {
  buildAAA019BuildingFromFootprint,
  buildAAA019InfillBuildings,
  buildAAA019Landscaping,
} from './MarantzJCubeBuilder.js';
import {
  buildAAA022BuildingFromFootprint,
  buildAAA022InfillBuildings,
  buildAAA022Landscaping,
} from './GoldenGateJBlockBuilder.js';
import {
  buildAAA024BuildingFromFootprint,
  buildAAA024Landscaping,
} from './PrugioWorldmark78Builder.js';
import {
  buildAAA026BuildingFromFootprint,
  buildAAA026Landscaping,
} from './DaekyungCharisHaeonBuilder.js';
import {
  buildAAA027BuildingFromFootprint,
  buildAAA027Landscaping,
} from './WorldMeridianHeightsBuilder.js';
import {
  buildAAA028BuildingFromFootprint,
  buildAAA028InfillBuildings,
  buildAAA028Landscaping,
} from './ZenithNexusBuilder.js';
import {
  buildAAA029BuildingFromFootprint,
  buildAAA029Landscaping,
} from './S1TowerSweetriaFirstCityBuilder.js';
import {
  buildAAA031BuildingFromFootprint,
  buildAAA031InfillBuildings,
  buildAAA031Landscaping,
} from './SejongAristaInfinityBuilder.js';
import {
  buildAAA032BuildingFromFootprint,
  buildAAA032InfillBuildings,
  buildAAA032Landscaping,
} from './HyeinArgonPlazaBuilder.js';
import {
  buildAAA034BuildingFromFootprint,
  buildAAA034Landscaping,
} from './HaneulchaeIvyOneBuilder.js';
import {
  buildAAA037BuildingFromFootprint,
  buildAAA037InfillBuildings,
  buildAAA037Landscaping,
} from './EdenPlazaBlockBuilder.js';
import {
  isCentralParkBuilding,
  buildCentralParkBuildingFromFootprint,
  buildCentralParkLandscape,
} from './SongdoCentralParkBuilder.js';
import {
  buildAAA038BuildingFromFootprint,
  buildAAA038Landscaping,
} from './RiverRichSweetriaBuilder.js';
import {
  buildAAA039BuildingFromFootprint,
  buildAAA039Landscaping,
} from './HealingPlazaBlockBuilder.js';

const METERS_PER_DEG_LAT = 110985;
const STATIC_SONGDO_OSM_URL = './public/data/songdo-osm.json';

const DRIVABLE_HIGHWAYS = new Set([
  'motorway',
  'trunk',
  'primary',
  'secondary',
  'tertiary',
  'unclassified',
  'residential',
  'service',
  'living_street',
  'track',
]);

function createOsmRoadTexture(kind) {
  const isHi = kind === 'boulevard' || kind === 'major' || kind === 'medium';
  const wPx = isHi ? 512 : 256;
  const hPx = kind === 'boulevard' ? 384 : isHi ? 256 : 128;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  if (kind === 'boulevard') {
    ctx.fillStyle = '#353a42';
    ctx.fillRect(0, 0, wPx, hPx);
    for (let i = 0; i < 800; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect((i * 73) % wPx, (i * 41) % hPx, 3, 2);
    }
    // Outer white solid edges + subtle terracotta bike-lane border
    ctx.fillStyle = '#8e4a44';
    ctx.fillRect(0, 0, wPx, 10);
    ctx.fillRect(0, hPx - 10, wPx, 10);
    ctx.fillStyle = '#e5eaef';
    ctx.fillRect(0, 10, wPx, 4);
    ctx.fillRect(0, hPx - 14, wPx, 4);
    // 6-lane white dashed lane dividers (3 + 3)
    ctx.fillStyle = '#dce3ea';
    for (const y of [hPx * 0.16, hPx * 0.29, hPx * 0.71, hPx * 0.84]) {
      for (let x = 14; x < wPx; x += 64) {
        ctx.fillRect(x, y - 1.5, 28, 3);
      }
    }
    // Wide planted green median strip (컨벤시아대로·센트럴로 중앙분리대 녹지)
    const medH = 44;
    const medY = hPx * 0.5 - medH * 0.5;
    ctx.fillStyle = '#f0b41d';
    ctx.fillRect(0, medY - 4, wPx, 2.5);
    ctx.fillRect(0, medY + medH + 1.5, wPx, 2.5);
    ctx.fillStyle = '#b4bac0';
    ctx.fillRect(0, medY, wPx, 4);
    ctx.fillRect(0, medY + medH - 4, wPx, 4);
    ctx.fillStyle = '#3d6c3d';
    ctx.fillRect(0, medY + 4, wPx, medH - 8);
    // Shrub pattern inside green median
    ctx.fillStyle = '#2f5730';
    for (let x = 10; x < wPx; x += 26) {
      ctx.beginPath();
      ctx.arc(x, hPx * 0.5, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'major') {
    ctx.fillStyle = '#353a42';
    ctx.fillRect(0, 0, wPx, hPx);
    for (let i = 0; i < 600; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect((i * 73) % wPx, (i * 41) % hPx, 3, 2);
    }
    // Outer terracotta bike-lane strip + crisp white edges
    ctx.fillStyle = '#8e4a44';
    ctx.fillRect(0, 0, wPx, 7);
    ctx.fillRect(0, hPx - 7, wPx, 7);
    ctx.fillStyle = '#e5eaef';
    ctx.fillRect(0, 7, wPx, 3.5);
    ctx.fillRect(0, hPx - 10.5, wPx, 3.5);
    // White dashed lane dividers (4-lane layout)
    ctx.fillStyle = '#dce3ea';
    for (const y of [hPx * 0.27, hPx * 0.73]) {
      for (let x = 14; x < wPx; x += 64) {
        ctx.fillRect(x, y - 1.5, 28, 3);
      }
    }
    // Yellow double center line (실제 송도 4차로 황색 복선)
    ctx.fillStyle = '#f0b41d';
    ctx.fillRect(0, hPx * 0.5 - 5, wPx, 3);
    ctx.fillRect(0, hPx * 0.5 + 2, wPx, 3);
  } else if (kind === 'medium') {
    ctx.fillStyle = '#3a3f47';
    ctx.fillRect(0, 0, wPx, hPx);
    ctx.fillStyle = '#e2e7ed';
    ctx.fillRect(0, 5, wPx, 3.5);
    ctx.fillRect(0, hPx - 8.5, wPx, 3.5);
    // Yellow double center line
    ctx.fillStyle = '#f0b41d';
    ctx.fillRect(0, hPx * 0.5 - 4.5, wPx, 2.5);
    ctx.fillRect(0, hPx * 0.5 + 2, wPx, 2.5);
  } else if (kind === 'minor') {
    ctx.fillStyle = '#464b54';
    ctx.fillRect(0, 0, wPx, hPx);
    ctx.fillStyle = '#cfd6de';
    ctx.fillRect(0, 3, wPx, 2);
    ctx.fillRect(0, hPx - 5, wPx, 2);
    ctx.fillStyle = 'rgba(235, 240, 245, 0.78)';
    for (let x = 10; x < wPx; x += 44) {
      ctx.fillRect(x, hPx * 0.5 - 1, 20, 2);
    }
  } else if (kind === 'oneway') {
    ctx.fillStyle = '#353a42';
    ctx.fillRect(0, 0, wPx, hPx);
    ctx.fillStyle = '#e5eaef';
    ctx.fillRect(0, 5, wPx, 3.5);
    ctx.fillRect(0, hPx - 8.5, wPx, 3.5);
    ctx.fillStyle = '#dce3ea';
    for (let x = 14; x < wPx; x += 64) {
      ctx.fillRect(x, hPx * 0.5 - 1.5, 28, 3);
    }
  } else if (kind === 'cycle') {
    ctx.fillStyle = '#8e4a44';
    ctx.fillRect(0, 0, wPx, hPx);
    ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
    ctx.fillRect(0, 3, wPx, 2.5);
    ctx.fillRect(0, hPx - 5.5, wPx, 2.5);
    for (let x = 8; x < wPx; x += 36) {
      ctx.fillRect(x, hPx * 0.5 - 1.2, 16, 2.4);
    }
  } else {
    // 'foot': light gray-tan paved walkway blocks
    ctx.fillStyle = '#8c939c';
    ctx.fillRect(0, 0, wPx, hPx);
    ctx.strokeStyle = 'rgba(40, 48, 56, 0.25)';
    ctx.lineWidth = 2;
    for (let x = 0; x <= wPx; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, hPx);
      ctx.stroke();
    }
    for (let y = 32; y < hPx; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(wPx, y);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  return tex;
}

function createRoadBucket() {
  return { positions: [], normals: [], uvs: [], indices: [], vertCount: 0 };
}

function pushRoadQuad(bucket, p0, p1, halfW, y, tileSpanM) {
  const dx = p1.x - p0.x;
  const dz = p1.z - p0.z;
  const len = Math.hypot(dx, dz);
  if (len < 0.25) return;

  const fx = dx / len;
  const fz = dz / len;
  const nx = -fz * halfW;
  const nz = fx * halfW;
  const uEnd = len / tileSpanM;

  const i = bucket.vertCount;
  bucket.positions.push(
    p0.x + nx, y, p0.z + nz,
    p1.x + nx, y, p1.z + nz,
    p1.x - nx, y, p1.z - nz,
    p0.x - nx, y, p0.z - nz,
  );
  bucket.normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
  bucket.uvs.push(0, 0, uEnd, 0, uEnd, 1, 0, 1);
  // CCW winding when viewed from +Y gives +Y normal
  bucket.indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  bucket.vertCount += 4;
}

function finalizeBucketMesh(bucket, material) {
  if (bucket.vertCount === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(bucket.positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(bucket.normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(bucket.uvs, 2));
  geo.setIndex(bucket.indices);
  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  return mesh;
}

function createCornerShop2FTexture() {
  const wPx = 1024;
  const hPx = 384;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Warm beige stone/brick wall background
  ctx.fillStyle = '#cfc2b6';
  ctx.fillRect(0, 0, wPx, hPx);

  // Top fascia trim under overhanging eaves
  ctx.fillStyle = '#dcd4cb';
  ctx.fillRect(0, 0, wPx, 16);

  // 2F large glass windows + red-accent frames + signs
  const winCount = 8;
  const winSlot = wPx / winCount;
  for (let i = 0; i < winCount; i += 1) {
    const wx = i * winSlot + 10;
    const ww = winSlot - 20;
    ctx.fillStyle = '#334654';
    ctx.fillRect(wx, 24, ww, 114);
    ctx.fillStyle = 'rgba(186, 224, 248, 0.22)';
    ctx.fillRect(wx + 4, 28, ww * 0.48, 106);
    ctx.strokeStyle = i < 4 ? '#992b2b' : '#475569';
    ctx.lineWidth = 4;
    ctx.strokeRect(wx, 24, ww, 114);
  }

  // 2F spandrel band with "모던리빙인테리어" & "화실/수학" signboards
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(24, 144, 340, 34);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px "Malgun Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('모던리빙인테리어', 194, 161);

  ctx.fillStyle = '#1f2937';
  ctx.fillRect(420, 144, 250, 34);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 17px "Malgun Gothic", sans-serif';
  ctx.fillText('Yegye 화실 · 세무', 545, 161);

  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(710, 144, 280, 34);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('수학 · 영어 교습소', 850, 161);

  // 1F colorful Korean street-level shopfronts matching corner-shop-2f-ref.jpg
  const shops = [
    { x: 0, w: 140, signBg: '#1e3a8a', text: '인테리어', awning: '#334155', glass: '#475569' },
    { x: 140, w: 130, signBg: '#b91c1c', text: '창정 858', awning: '#991b1b', glass: '#384c5c' },
    { x: 270, w: 230, signBg: '#facc15', text: '피자스쿨 PIZZA', textCol: '#1e293b', awning: '#9f2a30', glass: '#fde68a' },
    { x: 500, w: 135, signBg: '#dc2626', text: '해돋이부동산', awning: '#b91c1c', glass: '#334857' },
    { x: 635, w: 135, signBg: '#0284c7', text: '미용실', awning: '#0369a1', glass: '#475569' },
    { x: 770, w: 130, signBg: '#ca8a04', text: '공인중개사', awning: '#15803d', glass: '#384c5c' },
    { x: 900, w: 124, signBg: '#16a34a', text: '편의점', awning: '#166534', glass: '#475569' },
  ];

  for (const s of shops) {
    ctx.fillStyle = s.signBg;
    ctx.fillRect(s.x + 3, 190, s.w - 6, 44);
    ctx.fillStyle = s.textCol || '#ffffff';
    ctx.font = 'bold 18px "Malgun Gothic", sans-serif';
    ctx.fillText(s.text, s.x + s.w * 0.5, 212);

    // Awning bar
    ctx.fillStyle = s.awning;
    ctx.fillRect(s.x + 3, 234, s.w - 6, 18);

    // Storefront glass & door mullions
    ctx.fillStyle = s.glass;
    ctx.fillRect(s.x + 6, 254, s.w - 12, 112);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fillRect(s.x + 12, 260, (s.w - 24) * 0.45, 98);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.strokeRect(s.x + 6, 254, s.w - 12, 112);
  }

  // Granite ground plinth
  ctx.fillStyle = '#8c929a';
  ctx.fillRect(0, 368, wPx, 16);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  return tex;
}

function buildCornerShopFromFootprint(pts, cx, cz) {
  const g = new THREE.Group();
  g.name = 'OsmCornerShop2F';
  const wallH = 8.4;
  const tileSpanM = 28;

  // 1. 2F perimeter facade walls with continuous horizontal UVs
  const positions = [];
  const uvs = [];
  const indices = [];
  let s = 0;
  let vIdx = 0;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const segLen = Math.hypot(p1.x - p0.x, p1.z - p0.z);
    if (segLen < 0.2) continue;
    const u0 = s / tileSpanM;
    s += segLen;
    const u1 = s / tileSpanM;

    positions.push(p0.x, 0, p0.z, p1.x, 0, p1.z, p1.x, wallH, p1.z, p0.x, wallH, p0.z);
    uvs.push(u0, 0, u1, 0, u1, 1, u0, 1);
    indices.push(vIdx, vIdx + 1, vIdx + 2, vIdx, vIdx + 2, vIdx + 3);
    vIdx += 4;
  }

  const wallGeo = new THREE.BufferGeometry();
  wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  wallGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  wallGeo.setIndex(indices);
  wallGeo.computeVertexNormals();

  const wallMesh = new THREE.Mesh(
    wallGeo,
    new THREE.MeshStandardMaterial({
      map: createCornerShop2FTexture(),
      roughness: 0.72,
      side: THREE.DoubleSide,
    }),
  );
  wallMesh.castShadow = true;
  wallMesh.receiveShadow = true;
  g.add(wallMesh);

  // 2. Overhanging light-gray soffit eave & warm dark-brown hipped roof (모임지붕)
  const eavePts = pts.map((p) => ({
    x: cx + (p.x - cx) * 1.08,
    z: cz + (p.z - cz) * 1.08,
  }));
  const ridgePts = pts.map((p) => ({
    x: cx + (p.x - cx) * 0.32,
    z: cz + (p.z - cz) * 0.32,
  }));

  const soffitShape = new THREE.Shape();
  eavePts.forEach((p, idx) => {
    if (idx === 0) soffitShape.moveTo(p.x, -p.z);
    else soffitShape.lineTo(p.x, -p.z);
  });
  soffitShape.closePath();

  const soffitGeo = new THREE.ExtrudeGeometry(soffitShape, { depth: 0.24, bevelEnabled: false });
  const soffitMesh = new THREE.Mesh(
    soffitGeo,
    new THREE.MeshStandardMaterial({ color: '#d4cfc8', roughness: 0.85 }),
  );
  soffitMesh.rotation.x = -Math.PI / 2;
  soffitMesh.position.y = wallH - 0.05;
  soffitMesh.castShadow = true;
  g.add(soffitMesh);

  const roofPos = [];
  const roofIdx = [];
  let rIdx = 0;
  const eaveY = wallH + 0.18;
  const ridgeY = wallH + 2.25;
  for (let i = 0; i < eavePts.length - 1; i += 1) {
    const e0 = eavePts[i];
    const e1 = eavePts[i + 1];
    const r0 = ridgePts[i];
    const r1 = ridgePts[i + 1];
    roofPos.push(
      e0.x, eaveY, e0.z,
      e1.x, eaveY, e1.z,
      r1.x, ridgeY, r1.z,
      r0.x, ridgeY, r0.z,
    );
    roofIdx.push(rIdx, rIdx + 1, rIdx + 2, rIdx, rIdx + 2, rIdx + 3);
    rIdx += 4;
  }
  const slopeGeo = new THREE.BufferGeometry();
  slopeGeo.setAttribute('position', new THREE.Float32BufferAttribute(roofPos, 3));
  slopeGeo.setIndex(roofIdx);
  slopeGeo.computeVertexNormals();

  const roofMat = new THREE.MeshStandardMaterial({
    color: '#4d3c36',
    roughness: 0.82,
    side: THREE.DoubleSide,
  });
  const slopeMesh = new THREE.Mesh(slopeGeo, roofMat);
  slopeMesh.castShadow = true;
  slopeMesh.receiveShadow = true;
  g.add(slopeMesh);

  const ridgeShape = new THREE.Shape();
  ridgePts.forEach((p, idx) => {
    if (idx === 0) ridgeShape.moveTo(p.x, -p.z);
    else ridgeShape.lineTo(p.x, -p.z);
  });
  ridgeShape.closePath();
  const ridgeCap = new THREE.Mesh(new THREE.ShapeGeometry(ridgeShape), roofMat);
  ridgeCap.rotation.x = -Math.PI / 2;
  ridgeCap.position.y = ridgeY;
  g.add(ridgeCap);

  return g;
}

function createCommercialPlazaTexture(variant = 0) {
  const wPx = 1024;
  const hPx = 512;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Daytime reflective blue-silver glass curtain-wall base
  ctx.fillStyle = '#4e748b';
  ctx.fillRect(0, 0, wPx, hPx);

  // Subtle vertical sky/cloud reflection gradient across the glass curtain wall
  const grad = ctx.createLinearGradient(0, 0, wPx, hPx);
  grad.addColorStop(0.0, 'rgba(205, 232, 248, 0.28)');
  grad.addColorStop(0.45, 'rgba(90, 136, 165, 0.08)');
  grad.addColorStop(1.0, 'rgba(220, 240, 252, 0.24)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, wPx, hPx);

  const floors = 7;
  const floorH = hPx / floors;
  const signSets = [
    ['아이원프라자', 'DDPC', '편의점', '약국'],
    ['아크로폴리스', '피트니스', '카페', '부동산'],
    ['센트럴타워', '한의원', '베이커리', '문구'],
  ];
  const signs = signSets[variant % signSets.length];
  const signColors = ['#1e3a8a', '#b91c1c', '#15803d', '#0284c7'];

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    const is1F = f === floors - 1;

    // Slim aluminum/slate spandrel band
    ctx.fillStyle = is1F ? '#2e353d' : '#3a4e5c';
    ctx.fillRect(0, y, wPx, floorH * 0.16);

    // Curtain-wall glass panes with crisp mullions
    const bays = 10;
    const bayW = wPx / bays;
    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      ctx.fillStyle = is1F ? '#354957' : (b + f) % 3 === 0 ? '#658fa6' : '#537b92';
      ctx.fillRect(bx + 2, y + floorH * 0.16, bayW - 4, floorH * 0.82);

      // Crisp dark-aluminum vertical mullion
      ctx.fillStyle = '#2d3740';
      ctx.fillRect(bx, y, 3, floorH);
    }

    // Subtle top building name + 1F street-level shop signs
    if (f === 0) {
      ctx.fillStyle = 'rgba(248, 250, 252, 0.9)';
      ctx.font = 'bold 20px "Malgun Gothic", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(signs[0], wPx * 0.5, y + floorH * 0.45);
    } else if (is1F) {
      for (let k = 0; k < 4; k += 1) {
        const sx = k * (wPx * 0.24) + 18;
        ctx.fillStyle = signColors[(k + variant) % signColors.length];
        ctx.fillRect(sx, y + 3, 200, floorH * 0.28);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 15px "Malgun Gothic", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(signs[k % signs.length], sx + 100, y + 3 + floorH * 0.14);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  return tex;
}

function buildCommercialPlazaFromFootprint(pts, cx, cz, heightM = 25, variant = 0) {
  const g = new THREE.Group();
  g.name = `OsmCommercialPlaza-${variant}`;
  const wallH = Math.max(10, Math.min(29, heightM));
  const tileSpanM = 32;

  const positions = [];
  const uvs = [];
  const indices = [];
  let s = 0;
  let vIdx = 0;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const segLen = Math.hypot(p1.x - p0.x, p1.z - p0.z);
    if (segLen < 0.2) continue;
    const u0 = s / tileSpanM;
    s += segLen;
    const u1 = s / tileSpanM;

    positions.push(p0.x, 0, p0.z, p1.x, 0, p1.z, p1.x, wallH, p1.z, p0.x, wallH, p0.z);
    uvs.push(u0, 0, u1, 0, u1, 1, u0, 1);
    indices.push(vIdx, vIdx + 1, vIdx + 2, vIdx, vIdx + 2, vIdx + 3);
    vIdx += 4;
  }

  const wallGeo = new THREE.BufferGeometry();
  wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  wallGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  wallGeo.setIndex(indices);
  wallGeo.computeVertexNormals();

  const wallMesh = new THREE.Mesh(
    wallGeo,
    new THREE.MeshStandardMaterial({
      map: createCommercialPlazaTexture(variant),
      roughness: 0.18,
      metalness: 0.48,
      side: THREE.DoubleSide,
    }),
  );
  wallMesh.castShadow = true;
  wallMesh.receiveShadow = true;
  g.add(wallMesh);

  // Dark-slate rooftop slab & compact rooftop stair/HVAC penthouse
  const roofShape = new THREE.Shape();
  pts.forEach((p, idx) => {
    if (idx === 0) roofShape.moveTo(p.x, -p.z);
    else roofShape.lineTo(p.x, -p.z);
  });
  roofShape.closePath();

  const roofMesh = new THREE.Mesh(
    new THREE.ShapeGeometry(roofShape),
    new THREE.MeshStandardMaterial({ color: '#454c54', roughness: 0.88 }),
  );
  roofMesh.rotation.x = -Math.PI / 2;
  roofMesh.position.y = wallH;
  roofMesh.receiveShadow = true;
  g.add(roofMesh);

  const ph = new THREE.Mesh(
    new THREE.BoxGeometry(6.5, 2.6, 5.5),
    new THREE.MeshStandardMaterial({ color: '#3b424a', roughness: 0.8 }),
  );
  ph.position.set(cx, wallH + 1.3, cz);
  ph.castShadow = true;
  g.add(ph);

  return g;
}

const eoullimSideTexCache = new Map();
let eoullimFrontTexCache = null;

function createEoullimSideTexture(dongLabel = '111') {
  if (eoullimSideTexCache.has(dongLabel)) return eoullimSideTexCache.get(dongLabel);

  const wPx = 512;
  const hPx = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Warm off-white concrete base
  ctx.fillStyle = '#e1ded5';
  ctx.fillRect(0, 0, wPx, hPx);

  // Left ~28% vertical accent column (3 stacked muted blocks: taupe, dusty rose, mauve)
  const colW = wPx * 0.28;
  ctx.fillStyle = '#a8a298';
  ctx.fillRect(0, hPx * 0.24, colW, hPx * 0.20);
  ctx.fillStyle = '#cbb4b4';
  ctx.fillRect(0, hPx * 0.44, colW, hPx * 0.22);
  ctx.fillStyle = '#ac9898';
  ctx.fillRect(0, hPx * 0.66, colW, hPx * 0.22);
  ctx.fillStyle = '#8b857e';
  ctx.fillRect(0, hPx * 0.88, colW, hPx * 0.12);

  // Subtle horizontal floor joint lines across full width
  const floors = 18;
  const floorH = hPx / floors;
  ctx.fillStyle = 'rgba(95, 92, 85, 0.22)';
  for (let f = 1; f < floors; f += 1) {
    ctx.fillRect(0, f * floorH, wPx, 2);
  }

  // Right-side horizontal dark-grey accent louvers on top 4 floors
  ctx.fillStyle = '#686b6e';
  for (let f = 1; f <= 4; f += 1) {
    ctx.fillRect(wPx * 0.68, f * floorH + 6, wPx * 0.32, 8);
  }

  // Subtle vertical panel seam
  ctx.fillStyle = 'rgba(95, 92, 85, 0.18)';
  ctx.fillRect(colW, 0, 2, hPx);

  // Kumho Eoullim wave-branch emblem near top center
  const cx = wPx * 0.54;
  const cy = hPx * 0.16;
  ctx.strokeStyle = '#6e7276';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 46, cy - 18);
  ctx.bezierCurveTo(cx - 10, cy + 20, cx + 14, cy - 22, cx + 48, cy + 12);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 32, cy + 20);
  ctx.bezierCurveTo(cx - 4, cy - 14, cx + 22, cy + 18, cx + 44, cy - 14);
  ctx.stroke();

  ctx.fillStyle = '#6e7276';
  for (const [dx, dy, r] of [
    [-46, -18, 9],
    [48, 12, 8],
    [-32, 20, 7],
    [44, -14, 9],
  ]) {
    ctx.beginPath();
    ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // "어울림" & building number near top, plus repeated number near bottom
  ctx.fillStyle = '#696c70';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 34px "Malgun Gothic", sans-serif';
  ctx.fillText('어울림', cx, hPx * 0.235);

  ctx.fillStyle = '#4e5256';
  ctx.font = 'bold 54px "Malgun Gothic", sans-serif';
  ctx.fillText(String(dongLabel), cx, hPx * 0.295);

  ctx.font = 'bold 46px "Malgun Gothic", sans-serif';
  ctx.fillText(String(dongLabel), cx, hPx * 0.905);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  eoullimSideTexCache.set(dongLabel, tex);
  return tex;
}

function createEoullimFrontTexture() {
  if (eoullimFrontTexCache) return eoullimFrontTexCache;

  const wPx = 1024;
  const hPx = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Off-white concrete facade base
  ctx.fillStyle = '#dfdcd3';
  ctx.fillRect(0, 0, wPx, hPx);

  const floors = 18;
  const floorH = hPx / floors;
  const bays = 8;
  const bayW = wPx / bays;

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    // Slab band
    ctx.fillStyle = '#d3cfc6';
    ctx.fillRect(0, y, wPx, floorH * 0.26);

    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      if (b === 2 || b === 5) {
        // Dark vertical stairwell / core strip
        ctx.fillStyle = '#73767a';
        ctx.fillRect(bx + bayW * 0.22, y + 4, bayW * 0.56, floorH - 8);
        ctx.fillStyle = '#363d45';
        ctx.fillRect(bx + bayW * 0.30, y + 10, bayW * 0.40, floorH - 18);
      } else {
        // Balcony / living room window bay
        ctx.fillStyle = '#38424b';
        ctx.fillRect(bx + 10, y + floorH * 0.26, bayW - 20, floorH * 0.58);
        ctx.fillStyle = (f + b) % 4 === 0 ? '#5c6e7e' : '#4a5a68';
        ctx.fillRect(bx + 14, y + floorH * 0.30, bayW - 28, floorH * 0.50);
        // Glass railing / mullion
        ctx.fillStyle = 'rgba(220, 224, 228, 0.35)';
        ctx.fillRect(bx + 12, y + floorH * 0.62, bayW - 24, floorH * 0.22);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  eoullimFrontTexCache = tex;
  return tex;
}

function buildEoullimFromFootprint(pts, cx, cz, heightM = 48, dongLabel = '111') {
  const g = new THREE.Group();
  g.name = `OsmEoullim-${dongLabel}`;
  const wallH = Math.max(24, heightM);
  const frontTileSpanM = 34;

  const frontPos = [];
  const frontUvs = [];
  const frontIdx = [];
  let frontV = 0;

  const sidePos = [];
  const sideUvs = [];
  const sideIdx = [];
  let sideV = 0;

  let s = 0;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const segLen = Math.hypot(p1.x - p0.x, p1.z - p0.z);
    if (segLen < 0.2) continue;

    if (segLen <= 17.5) {
      sidePos.push(p0.x, 0, p0.z, p1.x, 0, p1.z, p1.x, wallH, p1.z, p0.x, wallH, p0.z);
      sideUvs.push(0, 0, 1, 0, 1, 1, 0, 1);
      sideIdx.push(sideV, sideV + 1, sideV + 2, sideV, sideV + 2, sideV + 3);
      sideV += 4;
    } else {
      const u0 = s / frontTileSpanM;
      s += segLen;
      const u1 = s / frontTileSpanM;
      frontPos.push(p0.x, 0, p0.z, p1.x, 0, p1.z, p1.x, wallH, p1.z, p0.x, wallH, p0.z);
      frontUvs.push(u0, 0, u1, 0, u1, 1, u0, 1);
      frontIdx.push(frontV, frontV + 1, frontV + 2, frontV, frontV + 2, frontV + 3);
      frontV += 4;
    }
  }

  if (frontPos.length > 0) {
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.Float32BufferAttribute(frontPos, 3));
    fg.setAttribute('uv', new THREE.Float32BufferAttribute(frontUvs, 2));
    fg.setIndex(frontIdx);
    fg.computeVertexNormals();
    const fm = new THREE.Mesh(
      fg,
      new THREE.MeshStandardMaterial({
        map: createEoullimFrontTexture(),
        roughness: 0.78,
        metalness: 0.08,
        side: THREE.DoubleSide,
      }),
    );
    fm.castShadow = true;
    fm.receiveShadow = true;
    g.add(fm);
  }

  if (sidePos.length > 0) {
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sidePos, 3));
    sg.setAttribute('uv', new THREE.Float32BufferAttribute(sideUvs, 2));
    sg.setIndex(sideIdx);
    sg.computeVertexNormals();
    const sm = new THREE.Mesh(
      sg,
      new THREE.MeshStandardMaterial({
        map: createEoullimSideTexture(dongLabel),
        roughness: 0.82,
        metalness: 0.04,
        side: THREE.DoubleSide,
      }),
    );
    sm.castShadow = true;
    sm.receiveShadow = true;
    g.add(sm);
  }

  // Light-concrete rooftop slab & elevator/stair penthouse with antennas
  const roofShape = new THREE.Shape();
  pts.forEach((p, idx) => {
    if (idx === 0) roofShape.moveTo(p.x, -p.z);
    else roofShape.lineTo(p.x, -p.z);
  });
  roofShape.closePath();

  const roofMesh = new THREE.Mesh(
    new THREE.ShapeGeometry(roofShape),
    new THREE.MeshStandardMaterial({ color: '#c8c5bc', roughness: 0.88 }),
  );
  roofMesh.rotation.x = -Math.PI / 2;
  roofMesh.position.y = wallH;
  roofMesh.receiveShadow = true;
  g.add(roofMesh);

  const ph = new THREE.Mesh(
    new THREE.BoxGeometry(8.5, 3.2, 5.5),
    new THREE.MeshStandardMaterial({ color: '#d5d2c9', roughness: 0.84 }),
  );
  ph.position.set(cx, wallH + 1.6, cz);
  ph.castShadow = true;
  g.add(ph);

  return g;
}

function classifyOsmHighway(tags) {
  const hw = tags.highway;
  if (!hw || hw === 'steps') return null;

  const lanes = parseInt(tags.lanes, 10);
  if (hw === 'cycleway') {
    return { kind: 'cycle', widthM: 2.6, y: 0.038, tileSpanM: 8, sidewalkW: 0, curbH: 0, drivable: false };
  }
  if (hw === 'footway' || hw === 'path' || hw === 'pedestrian') {
    return { kind: 'foot', widthM: 2.2, y: 0.032, tileSpanM: 6, sidewalkW: 0, curbH: 0, drivable: false };
  }
  const roadName = tags.name || '';
  const isSongdoBoulevard =
    hw === 'motorway' ||
    hw === 'trunk' ||
    hw === 'primary' ||
    (!Number.isNaN(lanes) && lanes >= 6) ||
    roadName.includes('컨벤시아') ||
    roadName.includes('센트럴');
  if (isSongdoBoulevard && tags.oneway !== 'yes' && tags.oneway !== '1') {
    const widthM = !Number.isNaN(lanes) ? Math.max(20, lanes * 3.4 + 2.5) : 23;
    return { kind: 'boulevard', widthM, y: 0.072, tileSpanM: 18, sidewalkW: 3.0, curbH: 0.15, drivable: true };
  }
  const isMainArterial =
    roadName === '신송로' ||
    roadName === '하모니로' ||
    roadName === '해돋이로';
  if (
    hw === 'secondary' ||
    isMainArterial ||
    (!Number.isNaN(lanes) && lanes >= 4)
  ) {
    const isOneWay = tags.oneway === 'yes' || tags.oneway === '1' || tags.oneway === '-1';
    const widthM = !Number.isNaN(lanes)
      ? Math.max(isOneWay ? 7.0 : 12, lanes * 3.3)
      : isOneWay
        ? 7.2
        : isMainArterial
          ? 15.0
          : 16;
    return { kind: isOneWay ? 'oneway' : 'major', widthM, y: isOneWay ? 0.060 : 0.068, tileSpanM: 16, sidewalkW: 2.6, curbH: 0.14, drivable: true };
  }
  if (hw === 'tertiary' || hw === 'unclassified' || hw === 'residential') {
    const isOneWay = tags.oneway === 'yes' || tags.oneway === '1' || tags.oneway === '-1';
    const isSchoolSt = roadName.includes('해돋이로84번길');
    const widthM = !Number.isNaN(lanes)
      ? Math.max(isOneWay ? 6.0 : 7, lanes * 3.2)
      : isSchoolSt
        ? 9.5
        : hw === 'tertiary'
          ? 11.5
          : 8.0;
    return { kind: isOneWay ? 'oneway' : 'medium', widthM, y: isOneWay ? 0.060 : 0.052, tileSpanM: 14, sidewalkW: 1.9, curbH: 0.12, drivable: true };
  }
  if (hw === 'service' || hw === 'living_street' || hw === 'track') {
    return { kind: 'minor', widthM: 5.2, y: 0.044, tileSpanM: 10, sidewalkW: 0, curbH: 0.09, drivable: true };
  }
  return null;
}

/**
 * Loads surrounding city buildings, roads, and parks from OpenStreetMap (Overpass API)
 * anchored to the exact District 01 GPS coordinate, while masking out custom-modeled zones.
 */
export class OsmCityLoader {
  constructor(meta, scene) {
    this.meta = meta;
    this.scene = scene;
    this.osmGroup = new THREE.Group();
    this.osmGroup.name = 'OsmSurroundingCityGroup';
    this.scene.add(this.osmGroup);
    this.loaded = false;
    this.chunks = new Map();
    this.roadBlocks = [];
    this._lastCullCam = null;
    this._lastCullDist = null;

    const anchor = meta.geoAnchors?.centralPlaza || {
      lat: 37.393555,
      lon: 126.651978,
      localX: 12,
      localZ: -4,
    };
    this.anchorLat = anchor.lat;
    this.anchorLon = anchor.lon;
    this.metersPerDegLon = 111320 * Math.cos((this.anchorLat * Math.PI) / 180);

    const rotRad = THREE.MathUtils.degToRad(meta.parcelRotationYDeg || 50.4);
    this.parcelRotRad = rotRad;
    const anchorWorld = new THREE.Vector3(anchor.localX, 0, anchor.localZ).applyAxisAngle(
      new THREE.Vector3(0, 1, 0),
      rotRad,
    );
    this.anchorWorldX = anchorWorld.x;
    this.anchorWorldZ = anchorWorld.z;
  }

  latLonToWorld(lat, lon) {
    const x = this.anchorWorldX + (lon - this.anchorLon) * this.metersPerDegLon;
    const z = this.anchorWorldZ - (lat - this.anchorLat) * METERS_PER_DEG_LAT;
    return { x, z };
  }

  worldToParcelLocal(wx, wz) {
    const c = Math.cos(-this.parcelRotRad);
    const s = Math.sin(-this.parcelRotRad);
    return {
      x: wx * c + wz * s,
      z: -wx * s + wz * c,
    };
  }

  parcelLocalToWorld(px, pz) {
    const c = Math.cos(this.parcelRotRad);
    const s = Math.sin(this.parcelRotRad);
    return {
      x: px * c + pz * s,
      z: -px * s + pz * c,
    };
  }

  _isInPoonglim4Zone(wx, wz) {
    const p = this.worldToParcelLocal(wx, wz);
    return p.x >= 196 && p.x <= 390 && p.z >= 264 && p.z <= 508;
  }

  _isInPoonglim3Zone(wx, wz) {
    const p = this.worldToParcelLocal(wx, wz);
    return p.x >= -166 && p.x <= 67 && p.z >= 112 && p.z <= 254;
  }

  _isInPoonglim6Zone(wx, wz) {
    const p = this.worldToParcelLocal(wx, wz);
    return p.x >= -216 && p.x <= -45 && p.z >= 262 && p.z <= 530;
  }

  _isInAAA006Or008Zone(wx, wz) {
    const p = this.worldToParcelLocal(wx, wz);
    const in006 = p.x >= -238 && p.x <= -180 && p.z >= -98 && p.z <= 96;
    const in008 = p.x >= -234 && p.x <= -178 && p.z >= 124 && p.z <= 256;
    return in006 || in008;
  }

  _isInShinsongSchoolsZone(wx, wz) {
    const p = this.worldToParcelLocal(wx, wz);
    return p.x >= -144 && p.x <= 129 && p.z >= 542 && p.z <= 650;
  }

  _isInFirstWorldZone(wx, wz) {
    const p = this.worldToParcelLocal(wx, wz);
    return p.x >= -565 && p.x <= -260 && p.z >= -276 && p.z <= 106;
  }

  _isInAAA005Zone(wx, wz) {
    const p = this.worldToParcelLocal(wx, wz);
    return (
      (p.x >= -256 && p.x <= 204 && p.z >= -282 && p.z <= -189) ||
      (p.x >= -256 && p.x < -32 && p.z > -189 && p.z <= -98)
    );
  }

  _isInAAA003Zone(wx, wz) {
    const p = this.worldToParcelLocal(wx, wz);
    return p.x >= -31 && p.x <= 204 && p.z >= -188 && p.z <= -91;
  }

  _isInAAA009Zone(wx, wz) {
    const p = this.worldToParcelLocal(wx, wz);
    return p.x >= 210 && p.x <= 325 && p.z >= -184 && p.z <= -96;
  }

  _isInAAA019Zone(wx, wz) {
    const p = this.worldToParcelLocal(wx, wz);
    return p.x >= 22 && p.x <= 204 && p.z >= -494 && p.z <= -414;
  }

  _isInAAA022Zone(wx, wz) {
    const p = this.worldToParcelLocal(wx, wz);
    return p.x >= -249 && p.x <= -61 && p.z >= -503 && p.z <= -416;
  }

  _isInAAA024Zone(wx, wz) {
    const p = this.worldToParcelLocal(wx, wz);
    return p.x >= -469 && p.x <= -249 && p.z >= -423 && p.z <= -310;
  }

  _isInAAA026Zone(wx, wz) {
    const p = this.worldToParcelLocal(wx, wz);
    return p.x >= -61 && p.x <= 22 && p.z >= -573 && p.z <= -495;
  }

  _isInAAA027Zone(wx, wz) {
    const p = this.worldToParcelLocal(wx, wz);
    return p.x >= 22 && p.x <= 203 && p.z >= -572 && p.z <= -497;
  }

  _isInAAA028Zone(wx, wz) {
    const p = this.worldToParcelLocal(wx, wz);
    return p.x >= 208 && p.x <= 316 && p.z >= -566 && p.z <= -415;
  }

  _isInAAA029Zone(wx, wz) {
    const p = this.worldToParcelLocal(wx, wz);
    return p.x >= -244 && p.x <= -59 && p.z >= -577 && p.z <= -500;
  }

  _isInAAA031Zone(wx, wz) {
    const p = this.worldToParcelLocal(wx, wz);
    return p.x >= -355 && p.x <= -248 && p.z >= -578 && p.z <= -420;
  }

  _isInAAA032Zone(wx, wz) {
    const p = this.worldToParcelLocal(wx, wz);
    return p.x >= -240 && p.x <= 202 && p.z >= -622 && p.z <= -575;
  }

  _isInAAA034Zone(wx, wz) {
    const p = this.worldToParcelLocal(wx, wz);
    return p.x >= 317 && p.x <= 424 && p.z >= -566 && p.z <= -407;
  }

  _isInAAA037Zone(wx, wz) {
    const p = this.worldToParcelLocal(wx, wz);
    return p.x >= 205 && p.x <= 317 && p.z >= -615 && p.z <= -567;
  }

  _isInAAA038Zone(wx, wz) {
    const p = this.worldToParcelLocal(wx, wz);
    return p.x >= -464 && p.x <= -357 && p.z >= -584 && p.z <= -433;
  }

  _isInAAA039Zone(wx, wz) {
    const p = this.worldToParcelLocal(wx, wz);
    return p.x >= -355 && p.x <= -248 && p.z >= -625 && p.z <= -579;
  }

  _isInCentralParkZone(wx, wz) {
    const p = this.worldToParcelLocal(wx, wz);
    return p.x >= -1315 && p.x <= -600 && p.z >= -1650 && p.z <= -330;
  }

  _isInCustomZone(wx, wz) {
    const p = this.worldToParcelLocal(wx, wz);
    // Exclude District 01 apartment parcel
    if (p.x >= -176 && p.x <= 173 && p.z >= -93 && p.z <= 93) return true;
    // Exclude Meonugeum Elementary School parcel
    if (p.x >= 70 && p.x <= 173 && p.z >= 110 && p.z <= 244) return true;
    // Exclude modeled Poonglim I-Want Complex 1 silhouettes & internal stubs
    if (p.x >= 188 && p.x <= 445 && p.z >= -75 && p.z <= 246) return true;
    // Exclude standalone Iaan Songdo complex internal stubs
    if (p.x >= 218 && p.x <= 345 && p.z >= -262 && p.z <= -185) return true;
    return false;
  }

  _isOnCustomRoad(wx, wz) {
    const p = this.worldToParcelLocal(wx, wz);
    // Exclude custom seRoad, 하모니로 west extension + SW stub,
    // extended neRoad + nwJunction + standalone 신송로(to -190)/해돋이로120번길(all way to 해돋이로)/신송로118번길(to 332),
    // 하모니로36번길/하모니로35번길 + 해돋이로 full west corridor (-138..305),
    // Spot 1 South (신송로×해돋이로56번길), swLeg/해돋이로84번길 full corridor + SE T-stubs, and neLeg + Spot 2 East
    if (p.x >= -178 && p.x <= 194 && p.z >= 86 && p.z <= 116) return true;
    if (p.x >= -283.5 && p.x <= -177 && p.z >= 88 && p.z <= 125) return true;
    if (p.x >= -266 && p.x <= -224 && p.z >= -281 && p.z <= 569.5) return true;
    if (p.x >= -271.5 && p.x <= -228 && p.z >= 261 && p.z <= 277) return true;
    if (p.x >= -190 && p.x <= -167 && p.z >= -106 && p.z <= 272) return true;
    if (p.x >= -188 && p.x <= -178 && p.z >= -123.5 && p.z <= -100) return true;
    if (p.x >= 169 && p.x <= 216 && p.z >= -272 && p.z <= 520) return true;
    if (p.x >= -256 && p.x <= 385 && p.z >= -108.5 && p.z <= -85.5) return true;
    // Spot 1 (2027-01-02 PM): 신송로125번길 curved loop around 센타프라자
    if (p.x >= -36 && p.x <= 205 && p.z >= -193 && p.z <= -94) return true;
    // Spot 2 (2027-01-02 PM): 하모니로 west (-284 -> -578) & 하모니로×센트럴로 4-way + stubs
    if (p.x >= -577 && p.x <= -280 && p.z >= 101 && p.z <= 132) return true;
    if (p.x >= -562 && p.x <= -538 && p.z >= 87 && p.z <= 151) return true;
    // Spot 1 & 2 (2027-01-02 Eve): 컨벤시아대로 (-608 -> 265) + 센트럴로 (-551.8,86 -> -568.5,-342) + north stubs
    if (p.x >= -607 && p.x <= 264 && p.z >= -322 && p.z <= -270) return true;
    if (p.x >= -584 && p.x <= -536 && p.z >= -341 && p.z <= 89) return true;
    if (p.x >= 198 && p.x <= 219 && p.z >= -333 && p.z <= -280) return true;
    if (p.x >= -269 && p.x <= -245 && p.z >= -335 && p.z <= -280) return true;
    if (p.x >= 182 && p.x <= 215 && p.z >= 518 && p.z <= 576) return true;
    if (p.x >= -232 && p.x <= 345 && p.z >= 520 && p.z <= 548) return true;
    if (p.x >= -248 && p.x <= 415 && p.z >= 241 && p.z <= 276) return true;
    if (p.x >= 62 && p.x <= 77 && p.z >= 260 && p.z <= 296) return true;
    if (p.x >= -24 && p.x <= -8 && p.z >= 260 && p.z <= 542) return true;
    if (p.x >= 411 && p.x <= 428 && p.z >= 226.5 && p.z <= 270) return true;
    // Spot 1 (2027-01-02): 송도프라자 north 신송로 loop & 신송로118번길 NE/E curve around 풍림1단지
    if (p.x >= 203 && p.x <= 336 && p.z >= -192 && p.z <= -86) return true;
    if (p.x >= 326 && p.x <= 456 && p.z >= -98 && p.z <= 228) return true;
    // Spot 2 (2027-01-02): 신송로56번길 SE curve around 풍림4단지
    if (p.x >= 332 && p.x <= 426 && p.z >= 268 && p.z <= 532) return true;
    return false;
  }

  _isNearCustomJunction(wx, wz) {
    const p = this.worldToParcelLocal(wx, wz);
    // Spot A & extended standalone 신송로 (to 컨벤시아대로) / 신송로125번길 / 해돋이로120번길 / 신송로118번길
    if (
      (p.x >= 168 && p.x <= 338 && p.z >= -274 && p.z <= -80) ||
      (p.x >= -38 && p.x <= 208 && p.z >= -195 && p.z <= -84) ||
      (p.x >= -258 && p.x <= 458 && p.z >= -111 && p.z <= -84)
    ) {
      return true;
    }
    // NE & SE outer ring curves (풍림1단지 east & 풍림4단지 SE)
    if (
      (p.x >= 324 && p.x <= 458 && p.z >= -100 && p.z <= 232) ||
      (p.x >= 330 && p.x <= 428 && p.z >= 266 && p.z <= 536)
    ) {
      return true;
    }
    // West corridor, 컨벤시아대로, 센트럴로, 하모니로->센트럴로 & 해돋이로 full corridor
    if (
      (p.x >= -612 && p.x <= 268 && p.z >= -326 && p.z <= -266) ||
      (p.x >= -588 && p.x <= -530 && p.z >= -344 && p.z <= 154) ||
      (p.x >= -580 && p.x <= -175 && p.z >= 86 && p.z <= 135) ||
      (p.x >= -271 && p.x <= -220 && p.z >= -338 && p.z <= 572) ||
      (p.x >= 194 && p.x <= 223 && p.z >= -336 && p.z <= -270) ||
      (p.x >= -274 && p.x <= -224 && p.z >= 258 && p.z <= 280) ||
      (p.x >= -192 && p.x <= -165 && p.z >= -126 && p.z <= 276)
    ) {
      return true;
    }
    // 해돋이로84번길 full corridor, south spur & SE T-stubs
    if (
      (p.x >= -250 && p.x <= 78 && p.z >= 246 && p.z <= 279) ||
      (p.x >= 60 && p.x <= 79 && p.z >= 258 && p.z <= 298.5) ||
      (p.x >= -26 && p.x <= -6 && p.z >= 258 && p.z <= 544)
    ) {
      return true;
    }
    // Spot 1 & 해돋이로56번길 full corridor (신송로 × 해돋이로56번길 + 생태보도육교)
    if (
      (p.x >= -236 && p.x <= 350 && p.z >= 517 && p.z <= 551) ||
      (p.x >= 184 && p.x <= 213 && p.z >= 514 && p.z <= 576.5)
    ) {
      return true;
    }
    // Spot 2 (해돋이로84번길/신송로82번길 × 신송로118/56번길 T-junction)
    if (p.x >= 410 && p.x <= 429 && p.z >= 226 && p.z <= 270.5) return true;
    return false;
  }

  async loadAroundOrigin(radiusM = 550, { forceRefresh = false } = {}) {
    let data = !forceRefresh ? this._staticOsmData || null : null;
    const fromCache = Boolean(data);

    if (!data) {
      const response = await fetch(STATIC_SONGDO_OSM_URL, {
        cache: forceRefresh ? 'reload' : 'default',
      });
      if (!response.ok) {
        throw new Error(`송도동 고정 OSM 데이터 로드 오류 (${response.status})`);
      }
      data = await response.json();
      this._staticOsmData = data;
    }
    const nodes = new Map();
    const ways = [];

    for (const el of data.elements || []) {
      if (el.type === 'node') {
        nodes.set(el.id, { lat: el.lat, lon: el.lon });
      } else if (el.type === 'way' && Array.isArray(el.nodes) && el.tags) {
        ways.push(el);
      }
    }

    this._clearGroup();

    this.roadBlocks = extractRoadBlocks({
      ways,
      nodes,
      latLonToWorld: (lat, lon) => this.latLonToWorld(lat, lon),
      worldToParcelLocal: (wx, wz) => this.worldToParcelLocal(wx, wz),
    });

    const bldgMatApt = new THREE.MeshStandardMaterial({ color: 0xcbd0d6, roughness: 0.88 });
    const bldgMatOther = new THREE.MeshStandardMaterial({ color: 0xadb5bd, roughness: 0.86 });
    const parkMat = new THREE.MeshStandardMaterial({
      color: 0x3b5c3e,
      roughness: 0.94,
      polygonOffset: true,
      polygonOffsetFactor: 2,
      polygonOffsetUnits: 2,
    });

    // Pre-count drivable highway node degrees for clean intersection detection & curb trimming
    const nodeDegree = new Map();
    for (const w of ways) {
      const hw = w.tags.highway;
      if (!hw || !DRIVABLE_HIGHWAYS.has(hw) || w.nodes.length < 2) continue;
      for (let i = 0; i < w.nodes.length; i += 1) {
        const nid = w.nodes[i];
        const inc = i === 0 || i === w.nodes.length - 1 ? 1 : 2;
        nodeDegree.set(nid, (nodeDegree.get(nid) || 0) + inc);
      }
    }

    const chunkSize = 250;
    const getChunk = (wx, wz) => {
      const ix = Math.floor(wx / chunkSize);
      const iz = Math.floor(wz / chunkSize);
      const key = `${ix},${iz}`;
      if (!this.chunks.has(key)) {
        const group = new THREE.Group();
        group.name = `OsmChunk_${ix}_${iz}`;
        const detailGroup = new THREE.Group();
        detailGroup.name = `OsmChunkDetail_${ix}_${iz}`;
        group.add(detailGroup);
        this.osmGroup.add(group);
        this.chunks.set(key, {
          group,
          detailGroup,
          cx: (ix + 0.5) * chunkSize,
          cz: (iz + 0.5) * chunkSize,
          buckets: {
            boulevard: createRoadBucket(),
            major: createRoadBucket(),
            oneway: createRoadBucket(),
            medium: createRoadBucket(),
            minor: createRoadBucket(),
            cycle: createRoadBucket(),
            foot: createRoadBucket(),
          },
          caps: [],
          curbs: [],
          sidewalks: [],
          lights: [],
          trees: [],
        });
      }
      return this.chunks.get(key);
    };

    const roadMats = {
      boulevard: new THREE.MeshStandardMaterial({
        map: createOsmRoadTexture('boulevard'),
        roughness: 0.85,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
      major: new THREE.MeshStandardMaterial({
        map: createOsmRoadTexture('major'),
        roughness: 0.86,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
      oneway: new THREE.MeshStandardMaterial({
        map: createOsmRoadTexture('oneway'),
        roughness: 0.86,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
      medium: new THREE.MeshStandardMaterial({
        map: createOsmRoadTexture('medium'),
        roughness: 0.88,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
      minor: new THREE.MeshStandardMaterial({
        map: createOsmRoadTexture('minor'),
        roughness: 0.9,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
      cycle: new THREE.MeshStandardMaterial({
        map: createOsmRoadTexture('cycle'),
        roughness: 0.85,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
      foot: new THREE.MeshStandardMaterial({
        map: createOsmRoadTexture('foot'),
        roughness: 0.92,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    };

    const nodeCapSpecs = new Map(); // nid -> { x, z, radius, y }
    const curbW = 0.22;

    let bldgCount = 0;
    let roadCount = 0;
    const poonglim3Footprints = [];
    const poonglim4Footprints = [];
    const poonglim6Footprints = [];
    const hillstateFootprints = [];
    const aaa005Footprints = [];
    const aaa003Footprints = [];
    const aaa009Footprints = [];
    const aaa019Footprints = [];
    const aaa022Footprints = [];
    const aaa024Footprints = [];
    const aaa026Footprints = [];
    const aaa027Footprints = [];
    const aaa028Footprints = [];
    const aaa029Footprints = [];
    const aaa031Footprints = [];
    const aaa032Footprints = [];
    const aaa034Footprints = [];
    const aaa037Footprints = [];
    const aaa038Footprints = [];
    const aaa039Footprints = [];
    const centralParkFootprints = [];

    for (const w of ways) {
      const pts = [];
      const nids = [];
      for (const nid of w.nodes) {
        const nd = nodes.get(nid);
        if (nd) {
          pts.push(this.latLonToWorld(nd.lat, nd.lon));
          nids.push(nid);
        }
      }
      if (pts.length < 2) continue;

      if (w.tags.building && pts.length >= 3) {
        // Deduplicate overlapping OSM footprints (AAA006 NW corner & AAA038 oversized parcel boundary)
        if (w.id === 448335838 || w.id === 448335839 || w.id === 314950381) continue;

        // Shift Eoullim 102동 (370234199) and 110동 (370234200) off the N-S walkway into open lawn
        if (w.id === 370234199 || w.id === 370234200) {
          const dxL = 21;
          const c = Math.cos(this.parcelRotRad);
          const s = Math.sin(this.parcelRotRad);
          const dwx = dxL * c;
          const dwz = -dxL * s;
          for (const pt of pts) {
            pt.x += dwx;
            pt.z += dwz;
          }
        }

        // Compute centroid to skip custom-modeled parcels
        let cx = 0;
        let cz = 0;
        for (const pt of pts) {
          cx += pt.x;
          cz += pt.z;
        }
        cx /= pts.length;
        cz /= pts.length;
        if (this._isInCustomZone(cx, cz)) continue;

        const shape = new THREE.Shape();
        pts.forEach((pt, idx) => {
          if (idx === 0) shape.moveTo(pt.x, -pt.z);
          else shape.lineTo(pt.x, -pt.z);
        });
        shape.closePath();

        const rawH = parseFloat(w.tags.height);
        const levels = parseFloat(w.tags['building:levels']);
        const isApt = w.tags.building === 'apartments' || w.tags.building === 'residential';
        const pLocal = this.worldToParcelLocal(cx, cz);
        const attachDevInfo = (obj, code, usedH, extraName = '', exactFloors = null) => {
          obj.userData.devInfo = {
            code,
            name: extraName || w.tags.name || w.tags['addr:housenumber'] || w.tags.building || 'building',
            osmId: `way/${w.id}`,
            pLocalX: Math.round(pLocal.x * 10) / 10,
            pLocalZ: Math.round(pLocal.z * 10) / 10,
            heightM: Math.round(usedH * 10) / 10,
            floors: exactFloors || Math.max(1, Math.round(usedH / 2.95)),
          };
          return obj;
        };

        if (isCentralParkBuilding(w.id, pLocal)) {
          centralParkFootprints.push(pts);
          const builtCp = buildCentralParkBuildingFromFootprint(
            pts,
            cx,
            cz,
            w.id,
            pLocal,
            w.tags,
            (px, pz) => this.parcelLocalToWorld(px, pz),
          );
          getChunk(cx, cz).group.add(
            attachDevInfo(
              builtCp.group,
              `CP-OSM-${w.id}`,
              builtCp.heightM,
              builtCp.name,
              builtCp.floors,
            ),
          );
          bldgCount += 1;
          continue;
        }

        const isAAA038Way =
          w.id === 1533548108 ||
          w.id === 1533548109 ||
          w.id === 1533548110 ||
          w.id === 376802559;
        if (
          isAAA038Way ||
          (pLocal.x >= -464 && pLocal.x <= -357 && pLocal.z >= -584 && pLocal.z <= -433)
        ) {
          aaa038Footprints.push(pts);
          const built38 = buildAAA038BuildingFromFootprint(
            pts,
            cx,
            cz,
            w.id,
            pLocal,
            (px, pz) => this.parcelLocalToWorld(px, pz),
          );
          getChunk(cx, cz).group.add(
            attachDevInfo(
              built38.group,
              `AAA038-OSM-${w.id}`,
              built38.heightM,
              built38.name,
              built38.floors,
            ),
          );
          bldgCount += 1;
          continue;
        }
        const isAAA039Way = w.id === 314997474 || w.id === 314997476;
        if (
          isAAA039Way ||
          (pLocal.x >= -355 && pLocal.x <= -248 && pLocal.z >= -625 && pLocal.z <= -579)
        ) {
          aaa039Footprints.push(pts);
          const built39 = buildAAA039BuildingFromFootprint(pts, cx, cz, w.id, pLocal);
          getChunk(cx, cz).group.add(
            attachDevInfo(
              built39.group,
              `AAA039-OSM-${w.id}`,
              built39.heightM,
              built39.name,
              built39.floors,
            ),
          );
          bldgCount += 1;
          continue;
        }

        if (!isApt && pLocal.x >= 195 && pLocal.x <= 248 && pLocal.z >= 195 && pLocal.z <= 295) {
          getChunk(cx, cz).group.add(
            attachDevInfo(buildCornerShopFromFootprint(pts, cx, cz), `코너상가-OSM-${w.id}`, 7.5),
          );
          bldgCount += 1;
          continue;
        }
        const isAAA003Way =
          w.id === 313555542 ||
          w.id === 313555543 ||
          w.id === 313555544 ||
          w.id === 313555545;
        if (
          isAAA003Way ||
          (pLocal.x >= -31 && pLocal.x <= 204 && pLocal.z >= -188 && pLocal.z <= -91)
        ) {
          aaa003Footprints.push(pts);
          const built3 = buildAAA003BuildingFromFootprint(
            pts,
            cx,
            cz,
            w.id,
            pLocal,
            (px, pz) => this.parcelLocalToWorld(px, pz),
          );
          getChunk(cx, cz).group.add(
            attachDevInfo(
              built3.group,
              `AAA003-OSM-${w.id}`,
              built3.heightM,
              built3.name,
              built3.floors,
            ),
          );
          bldgCount += 1;
          continue;
        }
        const isAAA009Way = w.id === 316577041 || w.id === 372689791;
        if (
          isAAA009Way ||
          (pLocal.x >= 210 && pLocal.x <= 325 && pLocal.z >= -184 && pLocal.z <= -96)
        ) {
          aaa009Footprints.push(pts);
          const built9 = buildAAA009BuildingFromFootprint(
            pts,
            cx,
            cz,
            w.id,
            pLocal,
            (px, pz) => this.parcelLocalToWorld(px, pz),
          );
          getChunk(cx, cz).group.add(
            attachDevInfo(
              built9.group,
              `AAA009-OSM-${w.id}`,
              built9.heightM,
              built9.name,
              built9.floors,
            ),
          );
          bldgCount += 1;
          continue;
        }
        const isAAA019Way = w.id === 313603019 || w.id === 1533551089;
        if (
          isAAA019Way ||
          (pLocal.x >= 22 && pLocal.x <= 204 && pLocal.z >= -494 && pLocal.z <= -413)
        ) {
          aaa019Footprints.push(pts);
          const built19 = buildAAA019BuildingFromFootprint(
            pts,
            cx,
            cz,
            w.id,
            pLocal,
            (px, pz) => this.parcelLocalToWorld(px, pz),
          );
          getChunk(cx, cz).group.add(
            attachDevInfo(
              built19.group,
              `AAA019-OSM-${w.id}`,
              built19.heightM,
              built19.name,
              built19.floors,
            ),
          );
          bldgCount += 1;
          continue;
        }
        const isAAA022Way =
          w.id === 312895885 ||
          w.id === 1533551083 ||
          w.id === 1533551084;
        if (
          isAAA022Way ||
          (pLocal.x >= -249 && pLocal.x <= -61 && pLocal.z >= -503 && pLocal.z <= -416)
        ) {
          aaa022Footprints.push(pts);
          const built22 = buildAAA022BuildingFromFootprint(
            pts,
            cx,
            cz,
            w.id,
            pLocal,
            (px, pz) => this.parcelLocalToWorld(px, pz),
          );
          getChunk(cx, cz).group.add(
            attachDevInfo(
              built22.group,
              `AAA022-OSM-${w.id}`,
              built22.heightM,
              built22.name,
              built22.floors,
            ),
          );
          bldgCount += 1;
          continue;
        }
        const isAAA024Way =
          w.id === 311884725 ||
          w.id === 311884726 ||
          w.id === 311884728 ||
          w.id === 312895049 ||
          w.id === 312895050 ||
          w.id === 372677309;
        if (
          isAAA024Way ||
          (pLocal.x >= -469 && pLocal.x <= -249 && pLocal.z >= -423 && pLocal.z <= -310)
        ) {
          aaa024Footprints.push(pts);
          const built24 = buildAAA024BuildingFromFootprint(
            pts,
            cx,
            cz,
            w.id,
            pLocal,
            (px, pz) => this.parcelLocalToWorld(px, pz),
          );
          getChunk(cx, cz).group.add(
            attachDevInfo(
              built24.group,
              `AAA024-OSM-${w.id}`,
              built24.heightM,
              built24.name,
              built24.floors,
            ),
          );
          bldgCount += 1;
          continue;
        }
        const isAAA026Way =
          w.id === 318747463 ||
          w.id === 1533551085 ||
          w.id === 1533551086;
        if (
          isAAA026Way ||
          (pLocal.x >= -61 && pLocal.x <= 22 && pLocal.z >= -573 && pLocal.z <= -495)
        ) {
          aaa026Footprints.push(pts);
          const built26 = buildAAA026BuildingFromFootprint(
            pts,
            cx,
            cz,
            w.id,
            pLocal,
            (px, pz) => this.parcelLocalToWorld(px, pz),
            (wx, wz) => this.worldToParcelLocal(wx, wz),
          );
          getChunk(cx, cz).group.add(
            attachDevInfo(
              built26.group,
              `AAA026-OSM-${w.id}`,
              built26.heightM,
              built26.name,
              built26.floors,
            ),
          );
          bldgCount += 1;
          continue;
        }
        const isAAA027Way = w.id === 1533551087 || w.id === 1533551088;
        if (
          isAAA027Way ||
          (pLocal.x >= 22 && pLocal.x <= 203 && pLocal.z >= -572 && pLocal.z <= -497)
        ) {
          aaa027Footprints.push(pts);
          const built27 = buildAAA027BuildingFromFootprint(
            pts,
            cx,
            cz,
            w.id,
            pLocal,
            (px, pz) => this.parcelLocalToWorld(px, pz),
          );
          getChunk(cx, cz).group.add(
            attachDevInfo(
              built27.group,
              `AAA027-OSM-${w.id}`,
              built27.heightM,
              built27.name,
              built27.floors,
            ),
          );
          bldgCount += 1;
          continue;
        }
        const isAAA028Way =
          w.id === 1533534901 ||
          w.id === 776675783 ||
          w.id === 700635104;
        if (
          isAAA028Way ||
          (pLocal.x >= 208 && pLocal.x <= 316 && pLocal.z >= -566 && pLocal.z <= -415)
        ) {
          aaa028Footprints.push(pts);
          const built28 = buildAAA028BuildingFromFootprint(
            pts,
            cx,
            cz,
            w.id,
            pLocal,
            (px, pz) => this.parcelLocalToWorld(px, pz),
          );
          getChunk(cx, cz).group.add(
            attachDevInfo(
              built28.group,
              `AAA028-OSM-${w.id}`,
              built28.heightM,
              built28.name,
              built28.floors,
            ),
          );
          bldgCount += 1;
          continue;
        }
        const isAAA029Way =
          w.id === 1041122345 ||
          w.id === 1041122346 ||
          w.id === 1533551082;
        if (
          isAAA029Way ||
          (pLocal.x >= -244 && pLocal.x <= -59 && pLocal.z >= -577 && pLocal.z <= -500)
        ) {
          const built29 = buildAAA029BuildingFromFootprint(
            pts,
            cx,
            cz,
            w.id,
            pLocal,
            (px, pz) => this.parcelLocalToWorld(px, pz),
          );
          if (built29.footprints) {
            aaa029Footprints.push(...built29.footprints);
          } else {
            aaa029Footprints.push(pts);
          }
          getChunk(cx, cz).group.add(
            attachDevInfo(
              built29.group,
              `AAA029-OSM-${w.id}`,
              built29.heightM,
              built29.name,
              built29.floors,
            ),
          );
          bldgCount += 1;
          continue;
        }
        const isAAA031Way =
          w.id === 312895883 ||
          w.id === 314950380 ||
          w.id === 1533548855 ||
          w.id === 1533548856;
        if (
          isAAA031Way ||
          (pLocal.x >= -355 && pLocal.x <= -248 && pLocal.z >= -578 && pLocal.z <= -420)
        ) {
          aaa031Footprints.push(pts);
          const built31 = buildAAA031BuildingFromFootprint(
            pts,
            cx,
            cz,
            w.id,
            pLocal,
            (px, pz) => this.parcelLocalToWorld(px, pz),
          );
          getChunk(cx, cz).group.add(
            attachDevInfo(
              built31.group,
              `AAA031-OSM-${w.id}`,
              built31.heightM,
              built31.name,
              built31.floors,
            ),
          );
          bldgCount += 1;
          continue;
        }
        const isAAA032Way =
          w.id === 313773973 ||
          w.id === 313773974 ||
          w.id === 700635105;
        if (
          isAAA032Way ||
          (pLocal.x >= -240 && pLocal.x <= 202 && pLocal.z >= -622 && pLocal.z <= -575)
        ) {
          aaa032Footprints.push(pts);
          const built32 = buildAAA032BuildingFromFootprint(
            pts,
            cx,
            cz,
            w.id,
            pLocal,
            (px, pz) => this.parcelLocalToWorld(px, pz),
          );
          getChunk(cx, cz).group.add(
            attachDevInfo(
              built32.group,
              `AAA032-OSM-${w.id}`,
              built32.heightM,
              built32.name,
              built32.floors,
            ),
          );
          bldgCount += 1;
          continue;
        }
        const isAAA034Way = w.id >= 1533534893 && w.id <= 1533534900;
        if (
          isAAA034Way ||
          (pLocal.x >= 317 && pLocal.x <= 424 && pLocal.z >= -566 && pLocal.z <= -407)
        ) {
          aaa034Footprints.push(pts);
          const built34 = buildAAA034BuildingFromFootprint(
            pts,
            cx,
            cz,
            w.id,
            pLocal,
            (px, pz) => this.parcelLocalToWorld(px, pz),
          );
          getChunk(cx, cz).group.add(
            attachDevInfo(
              built34.group,
              `AAA034-OSM-${w.id}`,
              built34.heightM,
              built34.name,
              built34.floors,
            ),
          );
          bldgCount += 1;
          continue;
        }
        const isAAA037Way = w.id === 318811174;
        if (
          isAAA037Way ||
          (pLocal.x >= 205 && pLocal.x <= 317 && pLocal.z >= -615 && pLocal.z <= -567)
        ) {
          aaa037Footprints.push(pts);
          const built37 = buildAAA037BuildingFromFootprint(
            pts,
            cx,
            cz,
            w.id,
            pLocal,
            (px, pz) => this.parcelLocalToWorld(px, pz),
          );
          getChunk(cx, cz).group.add(
            attachDevInfo(
              built37.group,
              `AAA037-OSM-${w.id}`,
              built37.heightM,
              built37.name,
              built37.floors,
            ),
          );
          bldgCount += 1;
          continue;
        }
        if (!isApt && pLocal.x >= -48 && pLocal.x <= 255 && pLocal.z >= -185 && pLocal.z <= -108) {
          const variant = bldgCount % 3;
          getChunk(cx, cz).group.add(
            attachDevInfo(buildCommercialPlazaFromFootprint(pts, cx, cz, 25, variant), `북서상가-${variant}-OSM-${w.id}`, 25),
          );
          bldgCount += 1;
          continue;
        }
        const heightM = !Number.isNaN(rawH)
          ? rawH
          : !Number.isNaN(levels)
            ? levels * 2.95
            : isApt
              ? 42
              : 14;

        // AAA015 (송도 더샵 퍼스트월드) is built standalone in DistrictLoader via FirstWorldBuilder.js
        if (pLocal.x >= -575 && pLocal.x <= -252 && pLocal.z >= -285 && pLocal.z <= 118) {
          continue;
        }

        // AAA021 (송도푸르지오월드마크 1·2단지) is built standalone in DistrictLoader via PrugioWorldmarkBuilder.js
        if (pLocal.x >= 220 && pLocal.x <= 415 && pLocal.z >= -412 && pLocal.z <= -312) {
          continue;
        }

        // 송도 대우 이안 주상복합 (이안송도 101·102동 + 상가동) is built standalone via IaanSongdoBuilder.js
        const isIaanWay =
          w.id === 312657896 ||
          w.id === 312657897 ||
          w.id === 312657898 ||
          w.id === 312657899 ||
          w.id === 384454498;
        if (
          isIaanWay ||
          (pLocal.x >= 218 && pLocal.x <= 345 && pLocal.z >= -262 && pLocal.z <= -185)
        ) {
          continue;
        }

        if (
          (pLocal.x >= -256 && pLocal.x <= 204 && pLocal.z >= -282 && pLocal.z <= -189) ||
          (pLocal.x >= -256 && pLocal.x < -32 && pLocal.z > -189 && pLocal.z <= -98)
        ) {
          aaa005Footprints.push(pts);
          const built5 = buildAAA005BuildingFromFootprint(
            pts,
            cx,
            cz,
            w.id,
            pLocal,
            (px, pz) => this.parcelLocalToWorld(px, pz),
          );
          getChunk(cx, cz).group.add(
            attachDevInfo(
              built5.group,
              `AAA005-OSM-${w.id}`,
              built5.heightM,
              built5.name,
              built5.floors,
            ),
          );
          bldgCount += 1;
          continue;
        }

        if (pLocal.x >= -190 && pLocal.x <= 210 && pLocal.z >= -418 && pLocal.z <= -305) {
          hillstateFootprints.push(pts);
          const best = matchHillstateAnchor(pLocal.x, pLocal.z);
          const exactH = best.floors * 2.95;
          getChunk(cx, cz).group.add(
            attachDevInfo(
              buildHillstateAptFromFootprint(pts, exactH, best.dong, best.complex, best.floors),
              `힐스테이트-${best.dong}동-OSM-${w.id}`,
              exactH,
              `송도힐스테이트 ${best.complex}단지 ${best.dong}동`,
            ),
          );
          bldgCount += 1;
          continue;
        }

        if (pLocal.x >= -140 && pLocal.x <= 129 && pLocal.z >= 542 && pLocal.z <= 650) {
          const builtSchool = buildShinsongSchoolBuildingFromFootprint(pts, cx, cz, w.id, pLocal);
          getChunk(cx, cz).group.add(
            attachDevInfo(
              builtSchool.group,
              `학교036-OSM-${w.id}`,
              builtSchool.heightM,
              builtSchool.name,
            ),
          );
          bldgCount += 1;
          continue;
        }

        if (pLocal.x >= -240 && pLocal.x <= -178 && pLocal.z >= -100 && pLocal.z <= 100) {
          const h6 = !Number.isNaN(rawH)
            ? rawH
            : !Number.isNaN(levels)
              ? levels * 3.1
              : 15.5;
          getChunk(cx, cz).group.add(
            attachDevInfo(
              buildAAA006BuildingFromFootprint(pts, h6, pLocal, w.tags.name || ''),
              `상가006-OSM-${w.id}`,
              h6,
              w.tags.name || '상가 빌딩 (AAA006)',
            ),
          );
          bldgCount += 1;
          continue;
        }

        if (pLocal.x >= -236 && pLocal.x <= -176 && pLocal.z >= 122 && pLocal.z <= 258) {
          const built8 = buildAAA008BuildingFromFootprint(pts, cx, cz, w.id, pLocal);
          getChunk(cx, cz).group.add(
            attachDevInfo(
              built8.group,
              `공공008-OSM-${w.id}`,
              built8.heightM,
              w.tags.name || '공공·종교시설 (AAA008)',
            ),
          );
          bldgCount += 1;
          continue;
        }

        if (pLocal.x >= -168 && pLocal.x <= 66 && pLocal.z >= 108 && pLocal.z <= 258) {
          poonglim3Footprints.push(pts);
          if (isApt || heightM >= 22) {
            const best = matchPoonglim3Anchor(pLocal.x, pLocal.z);
            const exactH = best.floors * 2.95;
            getChunk(cx, cz).group.add(
              attachDevInfo(
                buildPoonglim3AptFromFootprint(pts, exactH, best.dong),
                `풍림3-${best.dong}동-OSM-${w.id}`,
                exactH,
                `송도풍림아이원3단지 ${best.dong}동`,
              ),
            );
          } else {
            getChunk(cx, cz).group.add(
              attachDevInfo(
                buildPoonglim3SanggaFromFootprint(pts, cx, cz),
                `풍림3상가-OSM-${w.id}`,
                7.8,
                '풍림아이원 3단지 상가',
              ),
            );
          }
          bldgCount += 1;
          continue;
        }

        if (pLocal.x >= -220 && pLocal.x <= -45 && pLocal.z >= 258 && pLocal.z <= 535) {
          poonglim6Footprints.push(pts);
          const best = matchPoonglim6Anchor(pLocal.x, pLocal.z);
          const exactH = best.floors * 2.95;
          getChunk(cx, cz).group.add(
            attachDevInfo(
              buildPoonglim6AptFromFootprint(pts, exactH, best.dong),
              `풍림6-${best.dong}동-OSM-${w.id}`,
              exactH,
              `송도풍림아이원6단지 ${best.dong}동`,
            ),
          );
          bldgCount += 1;
          continue;
        }

        if (pLocal.x >= 195 && pLocal.x <= 395 && pLocal.z >= 258 && pLocal.z <= 515) {
          poonglim4Footprints.push(pts);
          if (isApt || heightM >= 22) {
            const best = matchPoonglim4Anchor(pLocal.x, pLocal.z);
            const exactH = best.floors * 2.95;
            getChunk(cx, cz).group.add(
              attachDevInfo(
                buildPoonglim4AptFromFootprint(pts, exactH, best.dong),
                `풍림4-${best.dong}동-OSM-${w.id}`,
                exactH,
                `송도풍림아이원4단지 ${best.dong}동`,
              ),
            );
          } else if (pLocal.x <= 238 && pLocal.z <= 312) {
            getChunk(cx, cz).group.add(
              attachDevInfo(
                buildPoonglim4SanggaFromFootprint(pts, cx, cz),
                `풍림4상가-OSM-${w.id}`,
                7.6,
                '풍림아이원 4단지 상가',
              ),
            );
          } else {
            getChunk(cx, cz).group.add(
              attachDevInfo(
                buildPoonglim4MgmtFromFootprint(pts),
                `풍림4관리동-OSM-${w.id}`,
                6.8,
                '풍림아이원 4단지 관리사무소',
              ),
            );
          }
          bldgCount += 1;
          continue;
        }

        if (pLocal.x >= -54 && pLocal.x <= 176 && pLocal.z >= 258 && pLocal.z <= 492) {
          if (isApt || heightM >= 22) {
            const eoullimAnchors = [
              { dong: '111', floors: 15, x: 145, z: 290 },
              { dong: '110', floors: 15, x: 90, z: 290 },
              { dong: '109', floors: 13, x: 25, z: 290 },
              { dong: '108', floors: 10, x: -35, z: 290 },
              { dong: '107', floors: 10, x: -35, z: 345 },
              { dong: '104', floors: 10, x: -35, z: 395 },
              { dong: '101', floors: 10, x: -35, z: 445 },
              { dong: '106', floors: 15, x: 130, z: 365 },
              { dong: '103', floors: 15, x: 130, z: 445 },
              { dong: '105', floors: 15, x: 55, z: 365 },
              { dong: '102', floors: 15, x: 55, z: 445 },
            ];
            let best = eoullimAnchors[0];
            let bestDist = Infinity;
            for (const a of eoullimAnchors) {
              const d = Math.hypot(pLocal.x - a.x, pLocal.z - a.z);
              if (d < bestDist) {
                bestDist = d;
                best = a;
              }
            }
            const exactH = best.floors * 2.95;
            getChunk(cx, cz).group.add(
              attachDevInfo(
                buildEoullimFromFootprint(pts, cx, cz, exactH, best.dong),
                `어울림-${best.dong}동-OSM-${w.id}`,
                exactH,
                `금호어울림 ${best.dong}동`,
              ),
            );
          } else {
            getChunk(cx, cz).group.add(
              attachDevInfo(buildCornerShopFromFootprint(pts, cx, cz), `어울림상가-OSM-${w.id}`, 7.5, '어울림 근린생활시설'),
            );
          }
          bldgCount += 1;
          continue;
        }

        const geo = new THREE.ExtrudeGeometry(shape, { depth: heightM, bevelEnabled: false });
        const mesh = new THREE.Mesh(geo, isApt ? bldgMatApt : bldgMatOther);
        mesh.rotation.x = -Math.PI / 2;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        getChunk(cx, cz).group.add(attachDevInfo(mesh, `OSM-${w.id}`, heightM));
        bldgCount += 1;
      } else if (w.tags.highway) {
        // Skip Spot 1 OSM crosswalk-cycleway loop & eco-bridge path, and Spot B orphan cycleway/corner footway replaced by custom 3D structures
        if (
          w.id === 1304980448 ||
          w.id === 1304980449 ||
          w.id === 1304962620 ||
          w.id === 315117775 ||
          w.id === 1462262730
        ) {
          continue;
        }
        const spec = classifyOsmHighway(w.tags);
        if (!spec) continue;

        let wayAdded = false;

        // Subdivide segments overlapping or approaching custom junctions so OSM stops flush at junction edges
        const segPts = [pts[0]];
        const segNids = [nids[0]];
        for (let k = 0; k < pts.length - 1; k += 1) {
          const a = pts[k];
          const b = pts[k + 1];
          const segL = Math.hypot(b.x - a.x, b.z - a.z);
          const la = this.worldToParcelLocal(a.x, a.z);
          const lb = this.worldToParcelLocal(b.x, b.z);
          const nearCustomArea =
            Math.max(la.x, lb.x) >= -620 &&
            Math.min(la.x, lb.x) <= 465 &&
            Math.max(la.z, lb.z) >= -350 &&
            Math.min(la.z, lb.z) <= 590;
          const steps = nearCustomArea && segL > 8 ? Math.ceil(segL / 5) : 1;
          for (let s = 1; s < steps; s += 1) {
            const t = s / steps;
            segPts.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
            segNids.push(null);
          }
          segPts.push(b);
          segNids.push(nids[k + 1]);
        }

        for (let i = 0; i < segPts.length - 1; i += 1) {
          const p0 = segPts[i];
          const p1 = segPts[i + 1];
          const midX = (p0.x + p1.x) * 0.5;
          const midZ = (p0.z + p1.z) * 0.5;
          if (
            this._isOnCustomRoad(midX, midZ) ||
            (this._isOnCustomRoad(p0.x, p0.z) && this._isOnCustomRoad(p1.x, p1.z))
          ) {
            continue;
          }
          if (!spec.drivable || spec.kind === 'minor') {
            if (
              this._isInCustomZone(midX, midZ) ||
              this._isInCustomZone(p0.x, p0.z) ||
              this._isInCustomZone(p1.x, p1.z) ||
              this._isInPoonglim4Zone(midX, midZ) ||
              this._isInPoonglim3Zone(midX, midZ) ||
              this._isInPoonglim6Zone(midX, midZ) ||
              this._isInAAA006Or008Zone(midX, midZ) ||
              this._isInShinsongSchoolsZone(midX, midZ) ||
              this._isInFirstWorldZone(midX, midZ) ||
              this._isInAAA005Zone(midX, midZ) ||
              this._isInAAA003Zone(midX, midZ) ||
              this._isInAAA009Zone(midX, midZ) ||
              this._isInAAA019Zone(midX, midZ) ||
              this._isInAAA022Zone(midX, midZ) ||
              this._isInAAA024Zone(midX, midZ) ||
              this._isInAAA026Zone(midX, midZ) ||
              this._isInAAA027Zone(midX, midZ) ||
              this._isInAAA028Zone(midX, midZ) ||
              this._isInAAA029Zone(midX, midZ) ||
              this._isInAAA031Zone(midX, midZ) ||
              this._isInAAA032Zone(midX, midZ) ||
              this._isInAAA034Zone(midX, midZ) ||
              this._isInAAA037Zone(midX, midZ) ||
              this._isInAAA038Zone(midX, midZ) ||
              this._isInAAA039Zone(midX, midZ)
            ) {
              continue;
            }
          }

          // Convert Kumho Eoullim internal virtual service road into a gray stone-paved path (no yellow lines/curbs)
          const midLocal = this.worldToParcelLocal(midX, midZ);
          const isEoullimInternal =
            midLocal.x >= -2 &&
            midLocal.x <= 162 &&
            midLocal.z >= 270 &&
            midLocal.z <= 465;
          const segSpec = isEoullimInternal
            ? {
                kind: 'foot',
                widthM: 5.4,
                y: 0.048,
                tileSpanM: 6,
                drivable: false,
                curbH: 0,
                sidewalkW: 0,
              }
            : spec;
          const halfW = segSpec.widthM * 0.5;

          const dx = p1.x - p0.x;
          const dz = p1.z - p0.z;
          const segLen = Math.hypot(dx, dz);
          if (segLen < 0.8) continue;

          const segChunk = getChunk(midX, midZ);
          pushRoadQuad(segChunk.buckets[segSpec.kind], p0, p1, halfW, segSpec.y, segSpec.tileSpanM);
          wayAdded = true;

          if (!segSpec.drivable) continue;

          // Remove sidewalks & curbs along the pLocal.x ≈ -9.7 road bordering Eoullim
          const isEoullimEdgeRoad =
            midLocal.x >= -17 &&
            midLocal.x <= -2 &&
            midLocal.z >= 258 &&
            midLocal.z <= 478;
          if (isEoullimEdgeRoad) continue;

          // Circular cap at each real vertex to seal sharp bends & multi-way junctions (skip inside custom junctions)
          for (const [nid, pt] of [[segNids[i], p0], [segNids[i + 1], p1]]) {
            if (nid == null || this._isOnCustomRoad(pt.x, pt.z)) continue;
            const prevCap = nodeCapSpecs.get(nid);
            if (!prevCap || halfW > prevCap.radius) {
              nodeCapSpecs.set(nid, { x: pt.x, z: pt.z, radius: halfW, y: spec.y });
            }
          }

          // Trim curbs/sidewalks clear of >= 3-way intersections
          const trimStart = segNids[i] != null && (nodeDegree.get(segNids[i]) || 0) >= 3 ? spec.widthM * 0.65 : 0;
          const trimEnd = segNids[i + 1] != null && (nodeDegree.get(segNids[i + 1]) || 0) >= 3 ? spec.widthM * 0.65 : 0;
          const trimLen = segLen - trimStart - trimEnd;
          if (trimLen < 1.2) continue;

          const fx = dx / segLen;
          const fz = dz / segLen;
          const nx = -fz;
          const nz = fx;
          const rotY = -Math.atan2(dz, dx);
          const tA = trimStart;
          const tB = segLen - trimEnd;

          const pushSegmentedStrip = (targetList, off, h, w) => {
            const pA = this.worldToParcelLocal(p0.x + fx * tA + nx * off, p0.z + fz * tA + nz * off);
            const pB = this.worldToParcelLocal(p0.x + fx * tB + nx * off, p0.z + fz * tB + nz * off);
            const nearNwJunction =
              Math.min(pA.z, pB.z) <= -76 &&
              Math.max(pA.z, pB.z) >= -196 &&
              Math.min(pA.x, pB.x) <= 338 &&
              Math.max(pA.x, pB.x) >= -36;
            const nearSpotB =
              Math.min(pA.z, pB.z) <= 312 &&
              Math.max(pA.z, pB.z) >= -142 &&
              Math.min(pA.x, pB.x) <= -162 &&
              Math.max(pA.x, pB.x) >= -290;
            const nearHaedoji84 =
              Math.min(pA.z, pB.z) <= 302 &&
              Math.max(pA.z, pB.z) >= 242 &&
              Math.min(pA.x, pB.x) <= 82 &&
              Math.max(pA.x, pB.x) >= -260;
            const nearSpot1 =
              Math.min(pA.z, pB.z) <= 582 &&
              Math.max(pA.z, pB.z) >= 510 &&
              Math.min(pA.x, pB.x) <= 234 &&
              Math.max(pA.x, pB.x) >= 166;
            const nearSpot2 =
              Math.min(pA.z, pB.z) <= 275 &&
              Math.max(pA.z, pB.z) >= 222 &&
              Math.min(pA.x, pB.x) <= 434 &&
              Math.max(pA.x, pB.x) >= 406;

            if (!nearNwJunction && !nearSpotB && !nearHaedoji84 && !nearSpot1 && !nearSpot2) {
              const centerOffset = (tA + tB) * 0.5;
              const ix = p0.x + fx * centerOffset + nx * off;
              const iz = p0.z + fz * centerOffset + nz * off;
              getChunk(ix, iz)[targetList].push({
                x: ix,
                y: spec.curbH * 0.5 + 0.02,
                z: iz,
                rotY,
                len: trimLen,
                h,
                w,
              });
              return;
            }

            const step = 1.5;
            let runStart = null;
            for (let t = tA; t <= tB + 0.01; t += step) {
              const tc = Math.min(t, tB);
              const wx = p0.x + fx * tc + nx * off;
              const wz = p0.z + fz * tc + nz * off;
              const blocked = this._isNearCustomJunction(wx, wz);
              if (!blocked && runStart === null) {
                runStart = tc;
              } else if ((blocked || tc >= tB - 0.01) && runStart !== null) {
                const runEnd = blocked ? tc : tB;
                const rLen = runEnd - runStart;
                if (rLen >= 1.5) {
                  const midT = (runStart + runEnd) * 0.5;
                  const ix = p0.x + fx * midT + nx * off;
                  const iz = p0.z + fz * midT + nz * off;
                  getChunk(ix, iz)[targetList].push({
                    x: ix,
                    y: spec.curbH * 0.5 + 0.02,
                    z: iz,
                    rotY,
                    len: rLen,
                    h,
                    w,
                  });
                }
                runStart = null;
              }
            }
          };

          for (const side of [-1, 1]) {
            const curbOff = side * (halfW + curbW * 0.5);
            pushSegmentedStrip('curbs', curbOff, spec.curbH, curbW);

            if (spec.sidewalkW > 0) {
              const walkW = Math.max(0.6, spec.sidewalkW - curbW);
              const walkOff = side * (halfW + curbW + walkW * 0.5);
              pushSegmentedStrip('sidewalks', walkOff, spec.curbH, walkW);
            }
          }

          // Alternating streetlights & trees along trimmed major/medium sidewalks
          if (spec.sidewalkW > 0 && trimLen >= 18) {
            const lightStep = spec.kind === 'major' ? 36 : 44;
            let lIdx = 0;
            for (let s = 8; s <= trimLen - 8; s += lightStep) {
              const side = lIdx % 2 === 0 ? 1 : -1;
              const dAlong = trimStart + s;
              const off = side * (halfW + 0.55);
              const lx = p0.x + fx * dAlong + nx * off;
              const lz = p0.z + fz * dAlong + nz * off;
              if (!this._isNearCustomJunction(lx, lz)) {
                getChunk(lx, lz).lights.push({
                  x: lx,
                  z: lz,
                  rotY: side > 0 ? rotY + Math.PI : rotY,
                });
              }
              lIdx += 1;
            }

            const treeStep = spec.kind === 'major' ? 22 : 28;
            let tIdx = 0;
            for (let s = 9; s <= trimLen - 9; s += treeStep) {
              const side = tIdx % 2 === 0 ? 1 : -1;
              const dAlong = trimStart + s;
              const walkW = Math.max(0.6, spec.sidewalkW - curbW);
              const off = side * (halfW + curbW + walkW * 0.55);
              const tx = p0.x + fx * dAlong + nx * off;
              const tz = p0.z + fz * dAlong + nz * off;
              if (!this._isNearCustomJunction(tx, tz)) {
                getChunk(tx, tz).trees.push({
                  x: tx,
                  z: tz,
                  scale: 0.78 + ((tIdx * 17) % 10) * 0.032,
                  tone: ((tIdx * 29) % 10) * 0.1,
                });
              }
              tIdx += 1;
            }
          }
        }
        if (wayAdded) roadCount += 1;
      } else if (w.tags.leisure === 'park' && pts.length >= 3) {
        let pCx = 0;
        let pCz = 0;
        for (const pt of pts) {
          pCx += pt.x;
          pCz += pt.z;
        }
        pCx /= pts.length;
        pCz /= pts.length;
        if (
          this._isInPoonglim4Zone(pCx, pCz) ||
          this._isInPoonglim3Zone(pCx, pCz) ||
          this._isInPoonglim6Zone(pCx, pCz) ||
          this._isInCentralParkZone(pCx, pCz)
        ) continue;

        const shape = new THREE.Shape();
        pts.forEach((pt, idx) => {
          if (idx === 0) shape.moveTo(pt.x, -pt.z);
          else shape.lineTo(pt.x, -pt.z);
        });
        shape.closePath();
        const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), parkMat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.y = 0.015;
        mesh.receiveShadow = true;
        getChunk(pts[0].x, pts[0].z).group.add(mesh);
      }
    }

    for (const c of nodeCapSpecs.values()) {
      getChunk(c.x, c.z).caps.push(c);
    }

    // Shared geometries & materials across spatial chunks for fast GPU culling
    const dummy = new THREE.Object3D();
    const capGeo = new THREE.CylinderGeometry(1, 1, 0.02, 14);
    const capMat = new THREE.MeshStandardMaterial({ color: 0x383d45, roughness: 0.88 });
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const curbMat = new THREE.MeshStandardMaterial({ color: 0xb2b8bf, roughness: 0.88 });
    const walkMat = new THREE.MeshStandardMaterial({ color: 0x8e959d, roughness: 0.92 });
    const poleGeo = new THREE.CylinderGeometry(0.08, 0.11, 7.2, 6);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x5c646d, metalness: 0.55, roughness: 0.45 });
    const lampGeo = new THREE.BoxGeometry(0.32, 0.12, 1.5);
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xfff5d6,
      emissive: 0xffdf9a,
      emissiveIntensity: 0.35,
      roughness: 0.3,
    });
    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.24, 2.5, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5b4636, roughness: 0.92 });
    const crownGeo = new THREE.DodecahedronGeometry(2.05, 1);
    const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
    const col = new THREE.Color();

    for (const chunk of this.chunks.values()) {
      for (const kind of ['foot', 'cycle', 'minor', 'medium', 'oneway', 'major']) {
        const roadMesh = finalizeBucketMesh(chunk.buckets[kind], roadMats[kind]);
        if (roadMesh) chunk.group.add(roadMesh);
      }
      chunk.buckets = null;

      if (chunk.caps.length > 0) {
        const capInst = new THREE.InstancedMesh(capGeo, capMat, chunk.caps.length);
        capInst.receiveShadow = true;
        chunk.caps.forEach((c, i) => {
          dummy.position.set(c.x, c.y - 0.012, c.z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(c.radius, 1, c.radius);
          dummy.updateMatrix();
          capInst.setMatrixAt(i, dummy.matrix);
        });
        capInst.instanceMatrix.needsUpdate = true;
        chunk.group.add(capInst);
      }

      if (chunk.curbs.length > 0) {
        const curbInst = new THREE.InstancedMesh(boxGeo, curbMat, chunk.curbs.length);
        curbInst.receiveShadow = true;
        chunk.curbs.forEach((c, i) => {
          dummy.position.set(c.x, c.y, c.z);
          dummy.rotation.set(0, c.rotY, 0);
          dummy.scale.set(c.len, c.h, c.w);
          dummy.updateMatrix();
          curbInst.setMatrixAt(i, dummy.matrix);
        });
        curbInst.instanceMatrix.needsUpdate = true;
        chunk.group.add(curbInst);
      }

      if (chunk.sidewalks.length > 0) {
        const walkInst = new THREE.InstancedMesh(boxGeo, walkMat, chunk.sidewalks.length);
        walkInst.receiveShadow = true;
        chunk.sidewalks.forEach((s, i) => {
          dummy.position.set(s.x, s.y, s.z);
          dummy.rotation.set(0, s.rotY, 0);
          dummy.scale.set(s.len, s.h, s.w);
          dummy.updateMatrix();
          walkInst.setMatrixAt(i, dummy.matrix);
        });
        walkInst.instanceMatrix.needsUpdate = true;
        chunk.group.add(walkInst);
      }

      if (chunk.lights.length > 0) {
        const poles = new THREE.InstancedMesh(poleGeo, poleMat, chunk.lights.length);
        const lamps = new THREE.InstancedMesh(lampGeo, lampMat, chunk.lights.length);
        chunk.lights.forEach((l, i) => {
          dummy.rotation.set(0, l.rotY, 0);
          dummy.scale.set(1, 1, 1);
          dummy.position.set(l.x, 3.6, l.z);
          dummy.updateMatrix();
          poles.setMatrixAt(i, dummy.matrix);

          dummy.position.set(
            l.x + Math.sin(l.rotY) * 0.7,
            7.15,
            l.z + Math.cos(l.rotY) * 0.7,
          );
          dummy.updateMatrix();
          lamps.setMatrixAt(i, dummy.matrix);
        });
        poles.instanceMatrix.needsUpdate = true;
        lamps.instanceMatrix.needsUpdate = true;
        chunk.detailGroup.add(poles, lamps);
      }

      if (chunk.trees.length > 0) {
        const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, chunk.trees.length);
        const crowns = new THREE.InstancedMesh(crownGeo, crownMat, chunk.trees.length);
        crowns.castShadow = true;
        crowns.receiveShadow = true;
        chunk.trees.forEach((t, i) => {
          dummy.rotation.set(0, t.tone * Math.PI * 2, 0);
          dummy.scale.set(t.scale, t.scale, t.scale);
          dummy.position.set(t.x, 1.25 * t.scale, t.z);
          dummy.updateMatrix();
          trunks.setMatrixAt(i, dummy.matrix);

          dummy.position.set(t.x, 3.6 * t.scale, t.z);
          dummy.scale.set(t.scale * 1.05, t.scale * 0.9, t.scale * 1.05);
          dummy.updateMatrix();
          crowns.setMatrixAt(i, dummy.matrix);

          col.setHSL(0.28 + (t.tone - 0.5) * 0.05, 0.35 + t.tone * 0.1, 0.25 + t.tone * 0.09);
          crowns.setColorAt(i, col);
        });
        trunks.instanceMatrix.needsUpdate = true;
        crowns.instanceMatrix.needsUpdate = true;
        if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
        chunk.detailGroup.add(trunks, crowns);
      }

      chunk.caps = null;
      chunk.curbs = null;
      chunk.sidewalks = null;
      chunk.lights = null;
      chunk.trees = null;
    }

    const p3CenterW = this.parcelLocalToWorld(-50, 185);
    const p3Landscaping = buildPoonglim3Landscaping({
      parcelLocalToWorld: (px, pz) => this.parcelLocalToWorld(px, pz),
      buildingFootprints: poonglim3Footprints,
    });
    getChunk(p3CenterW.x, p3CenterW.z).group.add(p3Landscaping);

    const blk6 = (this.roadBlocks || []).find(
      (b) => b.pLocal.x >= -220 && b.pLocal.x <= -45 && b.pLocal.z >= 258 && b.pLocal.z <= 535,
    );
    const schoolsCenterW = this.parcelLocalToWorld(-12, 600);
    getChunk(schoolsCenterW.x, schoolsCenterW.z).group.add(
      buildShinsongSchoolsLandscaping({
        parcelLocalToWorld: (px, pz) => this.parcelLocalToWorld(px, pz),
      }),
    );

    const blk006 = (this.roadBlocks || []).find(
      (b) => b.pLocal.x >= -240 && b.pLocal.x <= -178 && b.pLocal.z >= -100 && b.pLocal.z <= 100,
    );
    const blk008 = (this.roadBlocks || []).find(
      (b) => b.pLocal.x >= -236 && b.pLocal.x <= -176 && b.pLocal.z >= 122 && b.pLocal.z <= 258,
    );
    const commCenterW = this.parcelLocalToWorld(-212, 95);
    getChunk(commCenterW.x, commCenterW.z).group.add(
      buildCommercialDistrictLandscaping({
        aaa006Polygon: blk006?.polygon || null,
        aaa008Polygon: blk008?.polygon || null,
        parcelLocalToWorld: (px, pz) => this.parcelLocalToWorld(px, pz),
      }),
    );
    const p6CenterW = this.parcelLocalToWorld(-125.7, 402.1);
    const p6Landscaping = buildPoonglim6Landscaping({
      blockPolygon: blk6?.polygon || null,
      parcelLocalToWorld: (px, pz) => this.parcelLocalToWorld(px, pz),
      buildingFootprints: poonglim6Footprints,
    });
    getChunk(p6CenterW.x, p6CenterW.z).group.add(p6Landscaping);

    const blk4 = (this.roadBlocks || []).find(
      (b) => b.pLocal.x >= 195 && b.pLocal.x <= 395 && b.pLocal.z >= 258 && b.pLocal.z <= 515,
    );
    const p4CenterW = this.parcelLocalToWorld(297.5, 382.1);
    const p4Landscaping = buildPoonglim4Landscaping({
      blockPolygon: blk4?.polygon || null,
      parcelLocalToWorld: (px, pz) => this.parcelLocalToWorld(px, pz),
      buildingFootprints: poonglim4Footprints,
    });
    getChunk(p4CenterW.x, p4CenterW.z).group.add(p4Landscaping);

    const blk13 = (this.roadBlocks || []).find(
      (b) =>
        b.code === 'AAA013' ||
        (b.pLocal.x >= -60 && b.pLocal.x <= 40 && b.pLocal.z >= -395 && b.pLocal.z <= -325),
    );
    const hsCenterW = this.parcelLocalToWorld(32, -365);
    const hsLandscaping = buildHillstateLandscaping({
      blockPolygon: blk13?.polygon || null,
      parcelLocalToWorld: (px, pz) => this.parcelLocalToWorld(px, pz),
      buildingFootprints: hillstateFootprints,
    });
    getChunk(hsCenterW.x, hsCenterW.z).group.add(hsLandscaping);

    const blk005 = (this.roadBlocks || []).find(
      (b) =>
        b.code === 'AAA005' ||
        (b.pLocal.x >= -258 && b.pLocal.x <= 207 && b.pLocal.z >= -285 && b.pLocal.z <= -188),
    );
    const aaa005CenterW = this.parcelLocalToWorld(-65, -203);
    const aaa005Landscaping = buildAAA005Landscaping({
      blockPolygon: blk005?.polygon || null,
      parcelLocalToWorld: (px, pz) => this.parcelLocalToWorld(px, pz),
      buildingFootprints: aaa005Footprints,
    });
    getChunk(aaa005CenterW.x, aaa005CenterW.z).group.add(aaa005Landscaping);

    const blk003 = (this.roadBlocks || []).find(
      (b) =>
        b.code === 'AAA003' ||
        (b.pLocal.x >= -31 && b.pLocal.x <= 204 && b.pLocal.z >= -188 && b.pLocal.z <= -91),
    );
    const aaa003CenterW = this.parcelLocalToWorld(91.3, -138.9);
    const aaa003Landscaping = buildAAA003Landscaping({
      blockPolygon: blk003?.polygon || null,
      parcelLocalToWorld: (px, pz) => this.parcelLocalToWorld(px, pz),
      buildingFootprints: aaa003Footprints,
    });
    getChunk(aaa003CenterW.x, aaa003CenterW.z).group.add(aaa003Landscaping);

    const blk009 = (this.roadBlocks || []).find(
      (b) =>
        b.code === 'AAA009' ||
        (b.pLocal.x >= 210 && b.pLocal.x <= 325 && b.pLocal.z >= -184 && b.pLocal.z <= -96),
    );
    const aaa009CenterW = this.parcelLocalToWorld(259.2, -134.7);
    const aaa009Landscaping = buildAAA009Landscaping({
      blockPolygon: blk009?.polygon || null,
      parcelLocalToWorld: (px, pz) => this.parcelLocalToWorld(px, pz),
      buildingFootprints: aaa009Footprints,
    });
    getChunk(aaa009CenterW.x, aaa009CenterW.z).group.add(aaa009Landscaping);

    const blk019 = (this.roadBlocks || []).find(
      (b) =>
        b.code === 'AAA019' ||
        (b.pLocal.x >= 20 && b.pLocal.x <= 207 && b.pLocal.z >= -498 && b.pLocal.z <= -410),
    );
    const aaa019CenterW = this.parcelLocalToWorld(112.4, -452.7);
    const aaa019Chunk = getChunk(aaa019CenterW.x, aaa019CenterW.z);
    const aaa019Infill = buildAAA019InfillBuildings((px, pz) => this.parcelLocalToWorld(px, pz));
    aaa019Infill.group.userData.devInfo = {
      code: 'AAA019-INFILL-KIEUN',
      name: aaa019Infill.name,
      osmId: 'custom/kieun-21-40',
      pLocalX: aaa019Infill.pLocalX,
      pLocalZ: aaa019Infill.pLocalZ,
      heightM: aaa019Infill.heightM,
      floors: aaa019Infill.floors,
    };
    aaa019Footprints.push(aaa019Infill.footprint);
    aaa019Chunk.group.add(aaa019Infill.group);
    bldgCount += 1;

    const aaa019Landscaping = buildAAA019Landscaping({
      blockPolygon: blk019?.polygon || null,
      parcelLocalToWorld: (px, pz) => this.parcelLocalToWorld(px, pz),
      buildingFootprints: aaa019Footprints,
    });
    aaa019Chunk.group.add(aaa019Landscaping);

    const blk022 = (this.roadBlocks || []).find(
      (b) =>
        b.code === 'AAA022' ||
        (b.pLocal.x >= -252 && b.pLocal.x <= -60 && b.pLocal.z >= -506 && b.pLocal.z <= -412),
    );
    const aaa022CenterW = this.parcelLocalToWorld(-155.0, -458.5);
    const aaa022Chunk = getChunk(aaa022CenterW.x, aaa022CenterW.z);
    const aaa022Infill = buildAAA022InfillBuildings((px, pz) => this.parcelLocalToWorld(px, pz));
    aaa022Infill.group.userData.devInfo = {
      code: 'AAA022-INFILL-DREAMSTAIRS',
      name: aaa022Infill.name,
      osmId: 'custom/dreamstairs-21-52',
      pLocalX: aaa022Infill.pLocalX,
      pLocalZ: aaa022Infill.pLocalZ,
      heightM: aaa022Infill.heightM,
      floors: aaa022Infill.floors,
    };
    aaa022Footprints.push(aaa022Infill.footprint);
    aaa022Chunk.group.add(aaa022Infill.group);
    bldgCount += 1;

    const aaa022Landscaping = buildAAA022Landscaping({
      blockPolygon: blk022?.polygon || null,
      parcelLocalToWorld: (px, pz) => this.parcelLocalToWorld(px, pz),
      buildingFootprints: aaa022Footprints,
    });
    aaa022Chunk.group.add(aaa022Landscaping);

    const blk024 = (this.roadBlocks || []).find(
      (b) =>
        b.code === 'AAA024' ||
        (b.pLocal.x >= -472 && b.pLocal.x <= -248 && b.pLocal.z >= -428 && b.pLocal.z <= -306),
    );
    const aaa024CenterW = this.parcelLocalToWorld(-360.6, -366.7);
    const aaa024Chunk = getChunk(aaa024CenterW.x, aaa024CenterW.z);
    const aaa024Landscaping = buildAAA024Landscaping({
      blockPolygon: blk024?.polygon || null,
      parcelLocalToWorld: (px, pz) => this.parcelLocalToWorld(px, pz),
      buildingFootprints: aaa024Footprints,
    });
    aaa024Chunk.group.add(aaa024Landscaping);

    const blk026 = (this.roadBlocks || []).find(
      (b) =>
        b.code === 'AAA026' ||
        (b.pLocal.x >= -62 && b.pLocal.x <= 22 && b.pLocal.z >= -574 && b.pLocal.z <= -494),
    );
    const aaa026CenterW = this.parcelLocalToWorld(-19.3, -534.0);
    const aaa026Chunk = getChunk(aaa026CenterW.x, aaa026CenterW.z);
    const aaa026Landscaping = buildAAA026Landscaping({
      blockPolygon: blk026?.polygon || null,
      parcelLocalToWorld: (px, pz) => this.parcelLocalToWorld(px, pz),
      buildingFootprints: aaa026Footprints,
    });
    aaa026Chunk.group.add(aaa026Landscaping);

    const blk027 = (this.roadBlocks || []).find(
      (b) =>
        b.code === 'AAA027' ||
        (b.pLocal.x >= 22 && b.pLocal.x <= 204 && b.pLocal.z >= -574 && b.pLocal.z <= -494),
    );
    const aaa027CenterW = this.parcelLocalToWorld(113.1, -531.1);
    const aaa027Chunk = getChunk(aaa027CenterW.x, aaa027CenterW.z);
    const aaa027Landscaping = buildAAA027Landscaping({
      blockPolygon: blk027?.polygon || null,
      parcelLocalToWorld: (px, pz) => this.parcelLocalToWorld(px, pz),
      buildingFootprints: aaa027Footprints,
    });
    aaa027Chunk.group.add(aaa027Landscaping);

    const blk028 = (this.roadBlocks || []).find(
      (b) =>
        b.code === 'AAA028' ||
        (b.pLocal.x >= 208 && b.pLocal.x <= 316 && b.pLocal.z >= -566 && b.pLocal.z <= -415),
    );
    const aaa028CenterW = this.parcelLocalToWorld(260.8, -489.0);
    const aaa028Chunk = getChunk(aaa028CenterW.x, aaa028CenterW.z);
    const aaa028Infill = buildAAA028InfillBuildings((px, pz) => this.parcelLocalToWorld(px, pz));
    aaa028Infill.group.userData.devInfo = {
      code: 'AAA028-INFILL-DODAM',
      name: aaa028Infill.name,
      osmId: 'custom/dodam-20-15',
      pLocalX: aaa028Infill.pLocalX,
      pLocalZ: aaa028Infill.pLocalZ,
      heightM: aaa028Infill.heightM,
      floors: aaa028Infill.floors,
    };
    aaa028Footprints.push(aaa028Infill.footprint);
    aaa028Chunk.group.add(aaa028Infill.group);
    bldgCount += 1;

    const aaa028Landscaping = buildAAA028Landscaping({
      blockPolygon: blk028?.polygon || null,
      parcelLocalToWorld: (px, pz) => this.parcelLocalToWorld(px, pz),
      buildingFootprints: aaa028Footprints,
    });
    aaa028Chunk.group.add(aaa028Landscaping);

    const blk029 = (this.roadBlocks || []).find(
      (b) =>
        b.code === 'AAA029' ||
        (b.pLocal.x >= -246 && b.pLocal.x <= -62 && b.pLocal.z >= -579 && b.pLocal.z <= -506),
    );
    const aaa029CenterW = this.parcelLocalToWorld(-150.9, -537.8);
    const aaa029Chunk = getChunk(aaa029CenterW.x, aaa029CenterW.z);
    const aaa029Landscaping = buildAAA029Landscaping({
      blockPolygon: blk029?.polygon || null,
      parcelLocalToWorld: (px, pz) => this.parcelLocalToWorld(px, pz),
      buildingFootprints: aaa029Footprints,
    });
    aaa029Chunk.group.add(aaa029Landscaping);

    const blk031 = (this.roadBlocks || []).find(
      (b) =>
        b.code === 'AAA031' ||
        (b.pLocal.x >= -356 && b.pLocal.x <= -248 && b.pLocal.z >= -579 && b.pLocal.z <= -428),
    );
    const aaa031CenterW = this.parcelLocalToWorld(-299.6, -499.6);
    const aaa031Chunk = getChunk(aaa031CenterW.x, aaa031CenterW.z);
    const aaa031Infill = buildAAA031InfillBuildings((px, pz) => this.parcelLocalToWorld(px, pz));
    aaa031Infill.group.userData.devInfo = {
      code: 'AAA031-INFILL-CHAOREUM',
      name: aaa031Infill.name,
      osmId: 'custom/chaoreum-22-4',
      pLocalX: aaa031Infill.pLocalX,
      pLocalZ: aaa031Infill.pLocalZ,
      heightM: aaa031Infill.heightM,
      floors: aaa031Infill.floors,
    };
    aaa031Footprints.push(aaa031Infill.footprint);
    aaa031Chunk.group.add(aaa031Infill.group);
    bldgCount += 1;

    const aaa031Landscaping = buildAAA031Landscaping({
      blockPolygon: blk031?.polygon || null,
      parcelLocalToWorld: (px, pz) => this.parcelLocalToWorld(px, pz),
      buildingFootprints: aaa031Footprints,
    });
    aaa031Chunk.group.add(aaa031Landscaping);

    const blk032 = (this.roadBlocks || []).find(
      (b) =>
        b.code === 'AAA032' ||
        (b.pLocal.x >= -242 && b.pLocal.x <= 204 && b.pLocal.z >= -625 && b.pLocal.z <= -579),
    );
    const aaa032CenterW = this.parcelLocalToWorld(-16.4, -596.1);
    const aaa032Chunk = getChunk(aaa032CenterW.x, aaa032CenterW.z);
    const aaa032Infill = buildAAA032InfillBuildings((px, pz) => this.parcelLocalToWorld(px, pz));
    aaa032Infill.group.userData.devInfo = {
      code: 'AAA032-INFILL-REDONE-MIRAE',
      name: aaa032Infill.name,
      osmId: 'custom/redone-mirae-21-10',
      pLocalX: aaa032Infill.pLocalX,
      pLocalZ: aaa032Infill.pLocalZ,
      heightM: aaa032Infill.heightM,
      floors: aaa032Infill.floors,
    };
    aaa032Footprints.push(...aaa032Infill.footprints);
    aaa032Chunk.group.add(aaa032Infill.group);
    bldgCount += 3;

    const aaa032Landscaping = buildAAA032Landscaping({
      blockPolygon: blk032?.polygon || null,
      parcelLocalToWorld: (px, pz) => this.parcelLocalToWorld(px, pz),
      buildingFootprints: aaa032Footprints,
    });
    aaa032Chunk.group.add(aaa032Landscaping);

    const blk034 = (this.roadBlocks || []).find(
      (b) =>
        b.code === 'AAA034' ||
        (b.pLocal.x >= 317 && b.pLocal.x <= 425 && b.pLocal.z >= -567 && b.pLocal.z <= -407),
    );
    const aaa034CenterW = this.parcelLocalToWorld(369.8, -487.1);
    const aaa034Chunk = getChunk(aaa034CenterW.x, aaa034CenterW.z);
    const aaa034Landscaping = buildAAA034Landscaping({
      blockPolygon: blk034?.polygon || null,
      parcelLocalToWorld: (px, pz) => this.parcelLocalToWorld(px, pz),
      buildingFootprints: aaa034Footprints,
    });
    aaa034Chunk.group.add(aaa034Landscaping);

    const blk037 = (this.roadBlocks || []).find(
      (b) =>
        b.code === 'AAA037' ||
        (b.pLocal.x >= 205 && b.pLocal.x <= 318 && b.pLocal.z >= -617 && b.pLocal.z <= -567),
    );
    const aaa037CenterW = this.parcelLocalToWorld(260.0, -591.3);
    const aaa037Chunk = getChunk(aaa037CenterW.x, aaa037CenterW.z);
    const aaa037Infill = buildAAA037InfillBuildings((px, pz) => this.parcelLocalToWorld(px, pz));
    aaa037Infill.group.userData.devInfo = {
      code: 'AAA037-INFILL-EDENWEST',
      name: aaa037Infill.name,
      osmId: 'custom/eden-west-20-13',
      pLocalX: aaa037Infill.pLocalX,
      pLocalZ: aaa037Infill.pLocalZ,
      heightM: aaa037Infill.heightM,
      floors: aaa037Infill.floors,
    };
    aaa037Footprints.push(aaa037Infill.footprint);
    aaa037Chunk.group.add(aaa037Infill.group);
    bldgCount += 1;

    const aaa037Landscaping = buildAAA037Landscaping({
      blockPolygon: blk037?.polygon || null,
      parcelLocalToWorld: (px, pz) => this.parcelLocalToWorld(px, pz),
      buildingFootprints: aaa037Footprints,
    });
    aaa037Chunk.group.add(aaa037Landscaping);

    const blk038 = (this.roadBlocks || []).find(
      (b) =>
        b.code === 'AAA038' ||
        (b.pLocal.x >= -465 && b.pLocal.x <= -355 && b.pLocal.z >= -585 && b.pLocal.z <= -430),
    );
    const aaa038CenterW = this.parcelLocalToWorld(-409.4, -525.9);
    const aaa038Chunk = getChunk(aaa038CenterW.x, aaa038CenterW.z);
    const aaa038Landscaping = buildAAA038Landscaping({
      blockPolygon: blk038?.polygon || null,
      parcelLocalToWorld: (px, pz) => this.parcelLocalToWorld(px, pz),
      buildingFootprints: aaa038Footprints,
    });
    aaa038Chunk.group.add(aaa038Landscaping);

    const blk039 = (this.roadBlocks || []).find(
      (b) =>
        b.code === 'AAA039' ||
        (b.pLocal.x >= -355 && b.pLocal.x <= -248 && b.pLocal.z >= -625 && b.pLocal.z <= -579),
    );
    const aaa039CenterW = this.parcelLocalToWorld(-296.9, -602.2);
    const aaa039Chunk = getChunk(aaa039CenterW.x, aaa039CenterW.z);
    const aaa039Landscaping = buildAAA039Landscaping({
      blockPolygon: blk039?.polygon || null,
      parcelLocalToWorld: (px, pz) => this.parcelLocalToWorld(px, pz),
      buildingFootprints: aaa039Footprints,
    });
    aaa039Chunk.group.add(aaa039Landscaping);

    const centralParkLandscape = buildCentralParkLandscape({
      parcelLocalToWorld: (px, pz) => this.parcelLocalToWorld(px, pz),
      buildingFootprints: centralParkFootprints,
    });
    this.osmGroup.add(centralParkLandscape);

    this.loaded = true;
    return { bldgCount, roadCount, fromCache };
  }

  /**
   * Distance-based chunk culling: hides chunks beyond maxDist completely (0 draw calls).
   */
  updateCulling(cameraPos, maxDist = 950, detailDist = 520) {
    if (!this.loaded || this.chunks.size === 0 || !cameraPos) return;
    if (
      this._lastCullCam &&
      Math.hypot(cameraPos.x - this._lastCullCam.x, cameraPos.z - this._lastCullCam.z) < 12 &&
      this._lastCullDist === maxDist
    ) {
      return;
    }
    this._lastCullCam = { x: cameraPos.x, z: cameraPos.z };
    this._lastCullDist = maxDist;

    const maxDistSq = maxDist * maxDist;
    const detailDistSq = detailDist * detailDist;
    for (const chunk of this.chunks.values()) {
      const dx = chunk.cx - cameraPos.x;
      const dz = chunk.cz - cameraPos.z;
      const distSq = dx * dx + dz * dz;
      const visible = distSq <= maxDistSq;
      chunk.group.visible = visible;
      if (visible) {
        chunk.detailGroup.visible = distSq <= detailDistSq;
      }
    }
  }

  getRoadBlocks() {
    return this.roadBlocks || [];
  }

  _clearGroup() {
    this.chunks.clear();
    this._lastCullCam = null;
    this._lastCullDist = null;
    const mats = new Set();
    const texs = new Set();
    while (this.osmGroup.children.length > 0) {
      const child = this.osmGroup.children[0];
      this.osmGroup.remove(child);
      child.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        const matList = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of matList) {
          if (m) {
            if (m.map) texs.add(m.map);
            mats.add(m);
          }
        }
      });
    }
    texs.forEach((t) => t.dispose());
    mats.forEach((m) => m.dispose());
  }
}
