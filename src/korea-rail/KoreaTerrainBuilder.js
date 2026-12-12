import * as THREE from 'three';
import {
  KOREA_BOUNDS,
  getDmzLatAtLon,
  isNorthKorea,
  latLonToWorld,
  worldToLatLon,
} from './KoreaProjection.js';
import { KOREA_CITIES } from './KoreaCities.js';

const TILE_Z = 7;
const TILE_X_MIN = 108;
const TILE_X_MAX = 110;
const TILE_Y_MIN = 46;
const TILE_Y_MAX = 51;
const TILE_SIZE = 256;

const TERRARIUM_URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';

function lonToTileXFloat(lon, z) {
  return ((lon + 180) / 360) * 2 ** z;
}

function latToTileYFloat(lat, z) {
  const rad = (lat * Math.PI) / 180;
  return (
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * 2 ** z
  );
}

function loadTileImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`지형 타일 로드 실패: ${url}`));
    img.src = url;
  });
}

function elevationToColor(elevM, isNorth, infiniteMode) {
  const c = new THREE.Color();

  if (elevM <= 0) {
    const depthT = Math.min(1, Math.abs(elevM) / 1200);
    c.setRGB(
      THREE.MathUtils.lerp(0.14, 0.05, depthT),
      THREE.MathUtils.lerp(0.42, 0.16, depthT),
      THREE.MathUtils.lerp(0.62, 0.34, depthT),
    );
  } else if (elevM < 90) {
    const t = elevM / 90;
    c.setRGB(
      THREE.MathUtils.lerp(0.32, 0.44, t),
      THREE.MathUtils.lerp(0.62, 0.68, t),
      THREE.MathUtils.lerp(0.30, 0.31, t),
    );
  } else if (elevM < 380) {
    const t = (elevM - 90) / 290;
    c.setRGB(
      THREE.MathUtils.lerp(0.44, 0.56, t),
      THREE.MathUtils.lerp(0.68, 0.58, t),
      THREE.MathUtils.lerp(0.31, 0.32, t),
    );
  } else if (elevM < 1100) {
    const t = (elevM - 380) / 720;
    c.setRGB(
      THREE.MathUtils.lerp(0.56, 0.48, t),
      THREE.MathUtils.lerp(0.58, 0.40, t),
      THREE.MathUtils.lerp(0.32, 0.30, t),
    );
  } else {
    const t = Math.min(1, (elevM - 1100) / 1200);
    c.setRGB(
      THREE.MathUtils.lerp(0.48, 0.86, t),
      THREE.MathUtils.lerp(0.40, 0.88, t),
      THREE.MathUtils.lerp(0.30, 0.92, t),
    );
  }

  if (isNorth && !infiniteMode && elevM > 0) {
    // Muted dark slate veil in standard South Korea mode
    c.lerp(new THREE.Color(0x3a4250), 0.72);
  }

  return c;
}

export async function buildKoreaTerrain(
  scene,
  onProgress = null,
  overlayTexture = null,
) {
  const cols = TILE_X_MAX - TILE_X_MIN + 1;
  const rows = TILE_Y_MAX - TILE_Y_MIN + 1;
  const gridW = cols * TILE_SIZE;
  const gridH = rows * TILE_SIZE;
  const elevGrid = new Float32Array(gridW * gridH);

  const canvas = document.createElement('canvas');
  canvas.width = TILE_SIZE;
  canvas.height = TILE_SIZE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  const totalTiles = cols * rows;
  let loadedTiles = 0;

  const jobs = [];
  for (let ty = TILE_Y_MIN; ty <= TILE_Y_MAX; ty += 1) {
    for (let tx = TILE_X_MIN; tx <= TILE_X_MAX; tx += 1) {
      const url = `${TERRARIUM_URL}/${TILE_Z}/${tx}/${ty}.png`;
      jobs.push(
        loadTileImage(url).then((img) => {
          ctx.clearRect(0, 0, TILE_SIZE, TILE_SIZE);
          ctx.drawImage(img, 0, 0);
          const pixels = ctx.getImageData(0, 0, TILE_SIZE, TILE_SIZE).data;

          const baseX = (tx - TILE_X_MIN) * TILE_SIZE;
          const baseY = (ty - TILE_Y_MIN) * TILE_SIZE;

          for (let py = 0; py < TILE_SIZE; py += 1) {
            const dstRow = (baseY + py) * gridW;
            for (let px = 0; px < TILE_SIZE; px += 1) {
              const pIdx = (py * TILE_SIZE + px) * 4;
              const r = pixels[pIdx];
              const g = pixels[pIdx + 1];
              const b = pixels[pIdx + 2];
              const meters = r * 256 + g + b / 256 - 32768;
              elevGrid[dstRow + baseX + px] = meters;
            }
          }

          loadedTiles += 1;
          onProgress?.(loadedTiles, totalTiles);
        }),
      );
    }
  }

  await Promise.all(jobs);

  function getElevationMeters(lat, lon) {
    const gx = (lonToTileXFloat(lon, TILE_Z) - TILE_X_MIN) * TILE_SIZE;
    const gy = (latToTileYFloat(lat, TILE_Z) - TILE_Y_MIN) * TILE_SIZE;

    const x0 = Math.max(0, Math.min(gridW - 2, Math.floor(gx)));
    const y0 = Math.max(0, Math.min(gridH - 2, Math.floor(gy)));
    const fx = Math.max(0, Math.min(1, gx - x0));
    const fy = Math.max(0, Math.min(1, gy - y0));

    const e00 = elevGrid[y0 * gridW + x0];
    const e10 = elevGrid[y0 * gridW + x0 + 1];
    const e01 = elevGrid[(y0 + 1) * gridW + x0];
    const e11 = elevGrid[(y0 + 1) * gridW + x0 + 1];

    const top = e00 + (e10 - e00) * fx;
    const bot = e01 + (e11 - e01) * fx;
    return top + (bot - top) * fy;
  }

  function getElevationMetersXZ(wx, wz) {
    const { lat, lon } = worldToLatLon(wx, wz);
    return getElevationMeters(lat, lon);
  }

  // Build 3D Korean Peninsula Mesh (340 x 500 segments -> crisp ridges & bays at 60fps)
  const segX = 340;
  const segZ = 500;
  const sw = latLonToWorld(KOREA_BOUNDS.minLat, KOREA_BOUNDS.minLon);
  const ne = latLonToWorld(KOREA_BOUNDS.maxLat, KOREA_BOUNDS.maxLon);
  const widthKm = ne.x - sw.x;
  const depthKm = sw.z - ne.z;
  const centerX = (sw.x + ne.x) * 0.5;
  const centerZ = (sw.z + ne.z) * 0.5;

  const geo = new THREE.PlaneGeometry(widthKm, depthKm, segX, segZ);
  geo.rotateX(-Math.PI / 2);

  const posAttr = geo.attributes.position;
  const vertCount = posAttr.count;
  const rawElevs = new Float32Array(vertCount);
  const northFlags = new Uint8Array(vertCount);
  const popDensity = new Float32Array(vertCount);
  const colors = new Float32Array(vertCount * 3);

  for (let i = 0; i < vertCount; i += 1) {
    const wx = posAttr.getX(i) + centerX;
    const wz = posAttr.getZ(i) + centerZ;
    posAttr.setX(i, wx);
    posAttr.setZ(i, wz);

    const { lat, lon } = worldToLatLon(wx, wz);
    const elev = getElevationMeters(lat, lon);
    rawElevs[i] = elev;
    northFlags[i] = isNorthKorea(lat, lon) ? 1 : 0;

    if (elev > 0) {
      let score = 0;
      for (let cIdx = 0; cIdx < KOREA_CITIES.length; cIdx += 1) {
        const city = KOREA_CITIES[cIdx];
        const dx = wx - city.x;
        const dz = wz - city.z;
        const dist2 = dx * dx + dz * dz;
        if (dist2 > 3600) continue; // > 60km
        const sigma2 = 340 + city.pop * 65;
        score += Math.sqrt(city.pop) * Math.exp(-dist2 / sigma2);
      }
      // Steep high mountains carry far lower population density
      const altPenalty = elev > 420 ? Math.max(0.1, 1 - (elev - 420) / 800) : 1.0;
      popDensity[i] = Math.min(1, (score * altPenalty) / 2.2);
    }
  }

  const terrainGroup = new THREE.Group();
  terrainGroup.name = 'KoreaPeninsulaTerrain';
  scene.add(terrainGroup);

  const seaMat = new THREE.MeshStandardMaterial({
    color: 0x164e78,
    roughness: 0.28,
    metalness: 0.25,
    transparent: true,
    opacity: 0.88,
  });
  const seaMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(widthKm * 2.2, depthKm * 2.2),
    seaMat,
  );
  seaMesh.rotation.x = -Math.PI / 2;
  seaMesh.position.set(centerX, 0.01, centerZ);
  terrainGroup.add(seaMesh);

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: overlayTexture || null,
    roughness: 0.86,
    metalness: 0.05,
  });
  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainGroup.add(terrainMesh);

  // Crisp DMZ border line visible in standard mode
  const dmzPts = [];
  for (let lon = 124.8; lon <= 128.9; lon += 0.1) {
    const lat = getDmzLatAtLon(lon);
    const p = latLonToWorld(lat, lon);
    const elev = Math.max(0, getElevationMeters(lat, lon));
    dmzPts.push({ x: p.x, z: p.z, elev });
  }
  const dmzPositions = new Float32Array(dmzPts.length * 3);
  const dmzGeo = new THREE.BufferGeometry();
  dmzGeo.setAttribute('position', new THREE.BufferAttribute(dmzPositions, 3));
  const dmzLine = new THREE.Line(
    dmzGeo,
    new THREE.LineBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.9 }),
  );
  terrainGroup.add(dmzLine);

  let currentExag = 5.0;
  let currentInfinite = false;
  let currentPopOverlay = false;
  const popLowCol = new THREE.Color(0xf97316);
  const popHighCol = new THREE.Color(0xfef08a);

  function applyTerrainVisuals(
    exaggeration = currentExag,
    infiniteMode = currentInfinite,
    showPopOverlay = currentPopOverlay,
  ) {
    currentExag = exaggeration;
    currentInfinite = infiniteMode;
    currentPopOverlay = showPopOverlay;

    // 1 world unit = 1 km => true 1x scale is elev / 1000
    const yScale = exaggeration / 1000;
    for (let i = 0; i < vertCount; i += 1) {
      const elev = rawElevs[i];
      const displayElev = elev >= 0 ? elev : elev * 0.25;
      posAttr.setY(i, displayElev * yScale);

      const c = elevationToColor(elev, northFlags[i] === 1, infiniteMode);
      if (showPopOverlay && elev > 0 && (infiniteMode || northFlags[i] === 0)) {
        const d = popDensity[i];
        if (d > 0.03) {
          const heat = d > 0.55 ? popHighCol : popLowCol;
          c.lerp(heat, Math.min(0.85, d * 0.85));
        }
      }
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    posAttr.needsUpdate = true;
    geo.computeVertexNormals();

    for (let i = 0; i < dmzPts.length; i += 1) {
      dmzPositions[i * 3] = dmzPts[i].x;
      dmzPositions[i * 3 + 1] = dmzPts[i].elev * yScale + 0.12;
      dmzPositions[i * 3 + 2] = dmzPts[i].z;
    }
    dmzGeo.attributes.position.needsUpdate = true;
    dmzLine.visible = !infiniteMode;
  }

  applyTerrainVisuals(currentExag, currentInfinite);

  return {
    terrainGroup,
    terrainMesh,
    bounds: { sw, ne, widthKm, depthKm },
    getElevationMeters,
    getElevationMetersXZ,
    applyTerrainVisuals,
    getExaggeration: () => currentExag,
  };
}
