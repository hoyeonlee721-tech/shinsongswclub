import * as THREE from 'three';
import { feature } from 'https://cdn.jsdelivr.net/npm/topojson-client@3/+esm';
import { latLonToWorld } from './KoreaProjection.js';

const TOPO_URL =
  'https://cdn.jsdelivr.net/gh/southkorea/southkorea-maps@master/kostat/2018/json/skorea-municipalities-2018-topo-simple.json';

const PROVINCE_PREFIX = {
  '11': '서울특별시',
  '21': '부산광역시',
  '22': '대구광역시',
  '23': '인천광역시',
  '24': '광주광역시',
  '25': '대전광역시',
  '26': '울산광역시',
  '29': '세종특별자치시',
  '31': '경기도',
  '32': '강원특별자치도',
  '33': '충청북도',
  '34': '충청남도',
  '35': '전북특별자치도',
  '36': '전라남도',
  '37': '경상북도',
  '38': '경상남도',
  '39': '제주특별자치도',
};

// North Korean municipalities (displayed in 무한 모드)
const NORTH_REGIONS = [
  { name: '개성시', province: '황해북도', lat: 37.97, lon: 126.55, rLon: 0.36, rLat: 0.24, pop: 0.31 },
  { name: '해주시', province: '황해남도', lat: 38.04, lon: 125.71, rLon: 0.45, rLat: 0.26, pop: 0.27 },
  { name: '사리원시', province: '황해북도', lat: 38.50, lon: 125.75, rLon: 0.42, rLat: 0.28, pop: 0.31 },
  { name: '남포특별시', province: '평안남도', lat: 38.74, lon: 125.41, rLon: 0.35, rLat: 0.24, pop: 0.46 },
  { name: '평양직할시', province: '평양', lat: 39.04, lon: 125.76, rLon: 0.42, rLat: 0.28, pop: 3.1 },
  { name: '평성시', province: '평안남도', lat: 39.25, lon: 125.87, rLon: 0.48, rLat: 0.28, pop: 0.28 },
  { name: '안주시', province: '평안남도', lat: 39.62, lon: 125.66, rLon: 0.52, rLat: 0.32, pop: 0.24 },
  { name: '신의주시', province: '평안북도', lat: 40.10, lon: 124.40, rLon: 0.50, rLat: 0.35, pop: 0.36 },
  { name: '강계시', province: '자강도', lat: 40.96, lon: 126.58, rLon: 0.72, rLat: 0.45, pop: 0.25 },
  { name: '원산시', province: '강원도(북)', lat: 39.15, lon: 127.44, rLon: 0.48, rLat: 0.36, pop: 0.36 },
  { name: '함흥시', province: '함경남도', lat: 39.92, lon: 127.54, rLon: 0.58, rLat: 0.42, pop: 0.77 },
  { name: '단천시', province: '함경남도', lat: 40.46, lon: 128.90, rLon: 0.52, rLat: 0.38, pop: 0.34 },
  { name: '혜산시', province: '량강도', lat: 41.40, lon: 128.18, rLon: 0.68, rLat: 0.45, pop: 0.19 },
  { name: '김책시', province: '함경북도', lat: 40.67, lon: 129.19, rLon: 0.46, rLat: 0.36, pop: 0.21 },
  { name: '청진시', province: '함경북도', lat: 41.80, lon: 129.78, rLon: 0.55, rLat: 0.42, pop: 0.67 },
  { name: '라선특별시', province: '라선', lat: 42.34, lon: 130.38, rLon: 0.42, rLat: 0.30, pop: 0.20 },
];

function computeRingMeta(ringLonLat) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let sumX = 0;
  let sumZ = 0;
  const worldRing = [];

  for (const [lon, lat] of ringLonLat) {
    const w = latLonToWorld(lat, lon);
    worldRing.push([w.x, w.z]);
    if (w.x < minX) minX = w.x;
    if (w.x > maxX) maxX = w.x;
    if (w.z < minZ) minZ = w.z;
    if (w.z > maxZ) maxZ = w.z;
    sumX += w.x;
    sumZ += w.z;
  }

  return {
    worldRing,
    bbox: { minX, maxX, minZ, maxZ },
    centroid: {
      x: sumX / Math.max(1, worldRing.length),
      z: sumZ / Math.max(1, worldRing.length),
    },
  };
}

function pointInRing(px, pz, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i];
    const [xj, zj] = ring[j];
    const intersect =
      zi > pz !== zj > pz &&
      px < ((xj - xi) * (pz - zi)) / (zj - zi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function estimateInitialSentiment(code, name) {
  const prefix = code.slice(0, 2);
  // Metro areas have strong initial demand (lower initial sentiment without high-speed rail)
  if (prefix === '11' || prefix === '21' || prefix === '22' || prefix === '23') {
    return 24 + (parseInt(code.slice(-2), 10) % 18);
  }
  if (prefix === '24' || prefix === '25' || prefix === '26' || prefix === '29') {
    return 28 + (parseInt(code.slice(-2), 10) % 16);
  }
  if (name.endsWith('시')) {
    return 34 + (parseInt(code.slice(-2), 10) % 20);
  }
  return 44 + (parseInt(code.slice(-2), 10) % 22);
}

export function sentimentToHex(sentiment) {
  if (sentiment >= 70) return '#22c55e'; // 만족 (초록)
  if (sentiment >= 50) return '#84cc16'; // 양호 (연두)
  if (sentiment >= 36) return '#f59e0b'; // 보통/요청 (주황)
  return '#ef4444'; // 불만/청원폭주 (빨강)
}

export async function loadKoreaMunicipalities() {
  const res = await fetch(TOPO_URL);
  if (!res.ok) {
    throw new Error(`행정구역 경계 데이터를 불러오지 못했습니다 (${res.status})`);
  }
  const topo = await res.json();
  const objKey = Object.keys(topo.objects)[0];
  const geo = feature(topo, topo.objects[objKey]);

  const municipalities = [];

  for (const feat of geo.features) {
    const props = feat.properties || {};
    const code = String(props.code || '');
    const name = String(props.name || '지역');
    const province = PROVINCE_PREFIX[code.slice(0, 2)] || '';
    const fullName = province ? `${province} ${name}` : name;

    const geom = feat.geometry;
    if (!geom) continue;
    const polyCoords =
      geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;

    const rings = [];
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    let bestAreaProxy = -1;
    let centroid = { x: 0, z: 0 };

    for (const poly of polyCoords) {
      const outer = poly[0];
      if (!outer || outer.length < 3) continue;
      const meta = computeRingMeta(outer);
      rings.push(meta.worldRing);
      if (meta.bbox.minX < minX) minX = meta.bbox.minX;
      if (meta.bbox.maxX > maxX) maxX = meta.bbox.maxX;
      if (meta.bbox.minZ < minZ) minZ = meta.bbox.minZ;
      if (meta.bbox.maxZ > maxZ) maxZ = meta.bbox.maxZ;
      const proxy = (meta.bbox.maxX - meta.bbox.minX) * (meta.bbox.maxZ - meta.bbox.minZ);
      if (proxy > bestAreaProxy) {
        bestAreaProxy = proxy;
        centroid = meta.centroid;
      }
    }

    if (rings.length === 0) continue;
    const sentiment = estimateInitialSentiment(code, name);

    municipalities.push({
      id: `muni-${code}`,
      code,
      province,
      name,
      fullName,
      region: 'south',
      rings,
      bbox: { minX, maxX, minZ, maxZ },
      centroid,
      pop: name.endsWith('시') || name.endsWith('구') ? 0.65 : 0.14,
      sentiment,
      petition: 100 - sentiment,
      hasStation: false,
    });
  }

  // Append North Korea regional hexagons for 무한 모드
  NORTH_REGIONS.forEach((nr, idx) => {
    const ringLonLat = [];
    for (let k = 0; k < 6; k += 1) {
      const a = (k / 6) * Math.PI * 2;
      ringLonLat.push([
        nr.lon + Math.cos(a) * nr.rLon,
        nr.lat + Math.sin(a) * nr.rLat,
      ]);
    }
    const meta = computeRingMeta(ringLonLat);
    const sentiment = nr.pop > 1.0 ? 22 : 40;
    municipalities.push({
      id: `muni-nk-${idx}`,
      code: `NK-${idx}`,
      province: nr.province,
      name: nr.name,
      fullName: `${nr.province} ${nr.name}`,
      region: 'north',
      rings: [meta.worldRing],
      bbox: meta.bbox,
      centroid: meta.centroid,
      pop: nr.pop,
      sentiment,
      petition: 100 - sentiment,
      hasStation: false,
    });
  });

  return municipalities;
}

export function findMunicipalityAt(municipalities, wx, wz, infiniteMode) {
  for (let i = 0; i < municipalities.length; i += 1) {
    const m = municipalities[i];
    if (!infiniteMode && m.region === 'north') continue;
    if (
      wx < m.bbox.minX ||
      wx > m.bbox.maxX ||
      wz < m.bbox.minZ ||
      wz > m.bbox.maxZ
    ) {
      continue;
    }
    for (let r = 0; r < m.rings.length; r += 1) {
      if (pointInRing(wx, wz, m.rings[r])) {
        return m;
      }
    }
  }
  return null;
}

export function computeOverallSentiment(municipalities, infiniteMode) {
  let sum = 0;
  let weight = 0;
  for (const m of municipalities) {
    if (!infiniteMode && m.region === 'north') continue;
    const w = Math.sqrt(m.pop);
    sum += m.sentiment * w;
    weight += w;
  }
  return Math.round(sum / Math.max(0.001, weight));
}

export function createMunicipalityOverlayCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1536;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return { canvas, tex };
}

export function paintMunicipalityOverlay(
  canvas,
  tex,
  municipalities,
  infiniteMode,
  bounds,
) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;

  // White neutral base (multiplies cleanly with 3D terrain vertex colors)
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);

  const toPxX = (wx) => ((wx - bounds.sw.x) / bounds.widthKm) * w;
  const toPxY = (wz) => ((wz - bounds.ne.z) / bounds.depthKm) * h;

  ctx.save();
  ctx.globalAlpha = 0.44;
  for (const m of municipalities) {
    if (!infiniteMode && m.region === 'north') continue;
    ctx.fillStyle = sentimentToHex(m.sentiment);
    ctx.beginPath();
    for (const ring of m.rings) {
      for (let i = 0; i < ring.length; i += 1) {
        const px = toPxX(ring[i][0]);
        const py = toPxY(ring[i][1]);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    }
    ctx.fill();
  }
  ctx.restore();
  tex.needsUpdate = true;
}

export function buildBoundaryLineSegments(
  municipalities,
  terrainApi,
  infiniteMode,
  selectedId = null,
) {
  const yScale = terrainApi.getExaggeration() / 1000;
  const basePositions = [];
  const selPositions = [];

  for (const m of municipalities) {
    if (!infiniteMode && m.region === 'north') continue;
    const targetArr = m.id === selectedId ? selPositions : basePositions;
    const lift = m.id === selectedId ? 0.35 : 0.14;

    for (const ring of m.rings) {
      for (let i = 0; i < ring.length; i += 1) {
        const [ax, az] = ring[i];
        const [bx, bz] = ring[(i + 1) % ring.length];
        const ay = Math.max(0, terrainApi.getElevationMetersXZ(ax, az)) * yScale + lift;
        const by = Math.max(0, terrainApi.getElevationMetersXZ(bx, bz)) * yScale + lift;
        targetArr.push(ax, ay, az, bx, by, bz);
      }
    }
  }

  const group = new THREE.Group();

  if (basePositions.length > 0) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(basePositions, 3));
    const lines = new THREE.LineSegments(
      geo,
      new THREE.LineBasicMaterial({
        color: 0xe2e8f0,
        transparent: true,
        opacity: 0.48,
      }),
    );
    group.add(lines);
  }

  if (selPositions.length > 0) {
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.Float32BufferAttribute(selPositions, 3));
    const sLines = new THREE.LineSegments(
      sGeo,
      new THREE.LineBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.98,
      }),
    );
    group.add(sLines);
  }

  return group;
}
