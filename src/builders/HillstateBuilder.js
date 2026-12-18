import * as THREE from 'three';

const hsFrontTexCache = new Map();
const hsSideTexCache = new Map();
let hsPodiumTexCache = null;
let hsParkingTexCache = null;
let hsPlazaTexCache = null;

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Songdo Hillstate Complex 3·4·5 (송도힐스테이트 3·4·5단지, AAA013) anchors in parcel-local coords.
 */
export const HILLSTATE_ANCHORS = [
  { dong: '502', complex: 5, floors: 25, x: -101.3, z: -388.1 },
  { dong: '501', complex: 5, floors: 24, x: -50.5, z: -350.0 },
  { dong: '402', complex: 4, floors: 25, x: 17.2, z: -348.0 },
  { dong: '401', complex: 4, floors: 26, x: 65.5, z: -385.5 },
  { dong: '302', complex: 3, floors: 24, x: 143.2, z: -380.1 },
  { dong: '301', complex: 3, floors: 25, x: 167.7, z: -345.0 },
];

export function matchHillstateAnchor(pLocalX, pLocalZ) {
  let best = HILLSTATE_ANCHORS[0];
  let bestDist = Infinity;
  for (const a of HILLSTATE_ANCHORS) {
    const d = Math.hypot(pLocalX - a.x, pLocalZ - a.z);
    if (d < bestDist) {
      bestDist = d;
      best = a;
    }
  }
  return best;
}

/**
 * 2026-08 Kakao Roadview verified facade for Songdo Hillstate 3·4·5:
 * - Off-white / light cool-gray horizontally grooved panels (#eceef0)
 * - Muted slate-blue vertical accent bands (#5c728a)
 * - Flush blue-green reflective curtain-wall glazing (#2f5368) with white spandrel mullions
 * - Mid-upper 2-story open sky-garden loggia cutout
 * - Continuous dark charcoal-gray granite 1F-2F retail/lobby podium (#363b42)
 */
function createHillstateFrontTexture(floors = 25, dongLabel = '301') {
  const key = `${floors}-${dongLabel}`;
  if (hsFrontTexCache.has(key)) return hsFrontTexCache.get(key);

  const wPx = 1024;
  const hPx = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#eceef0';
  ctx.fillRect(0, 0, wPx, hPx);

  const fCount = Math.max(18, floors);
  const floorH = hPx / fCount;
  const podiumTop = hPx - floorH * 2.2;
  const skyLoggiaFloor = Math.floor(fCount * 0.32); // from top

  // Vertical slate-blue accent bands framing outer piers & window bays
  const bayCols = 2;
  const bayW = wPx / bayCols;
  for (let b = 0; b < bayCols; b += 1) {
    const bx = b * bayW;
    ctx.fillStyle = '#5c728a';
    ctx.fillRect(bx + 8, 0, bayW * 0.08, podiumTop);
    ctx.fillRect(bx + bayW * 0.78, 0, bayW * 0.16, podiumTop);
  }

  // Dark charcoal granite 1-2F retail & lobby podium
  ctx.fillStyle = '#363b42';
  ctx.fillRect(0, podiumTop, wPx, hPx - podiumTop);
  ctx.fillStyle = '#1f242b';
  ctx.fillRect(0, podiumTop - 5, wPx, 7);

  for (let f = 0; f < fCount; f += 1) {
    const y = f * floorH;
    const isPodium = y >= podiumTop - 2;
    const isLoggia = f === skyLoggiaFloor || f === skyLoggiaFloor + 1;

    ctx.fillStyle = isPodium ? '#22272e' : 'rgba(148, 163, 184, 0.32)';
    ctx.fillRect(0, y, wPx, 2.5);

    for (let b = 0; b < bayCols; b += 1) {
      const bx = b * bayW;
      if (isPodium) {
        // 1F-2F retail glass storefronts
        const gx = bx + bayW * 0.1;
        const gw = bayW * 0.8;
        ctx.fillStyle = '#253545';
        ctx.fillRect(gx, y + floorH * 0.18, gw, floorH * 0.72);
        ctx.fillStyle = 'rgba(253, 230, 138, 0.25)';
        ctx.fillRect(gx + 6, y + floorH * 0.24, gw * 0.42, floorH * 0.56);
        if (f === fCount - 2) {
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(gx, y + floorH * 0.04, gw, floorH * 0.18);
          ctx.fillStyle = '#e2e8f0';
          ctx.font = 'bold 12px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(b === 0 ? 'HILLSTATE ARCADE' : 'CAFE · MART', gx + gw * 0.5, y + floorH * 0.16);
        }
      } else if (isLoggia) {
        // Recessed 2-story sky-garden loggia cutout
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(bx + bayW * 0.18, y + 2, bayW * 0.56, floorH - 2);
        ctx.fillStyle = '#4d7c4f';
        ctx.fillRect(bx + bayW * 0.2, y + floorH * 0.74, bayW * 0.52, floorH * 0.22);
      } else {
        // Flush curtain-wall blue-green glass + white spandrels
        const winY = y + floorH * 0.14;
        const winH = floorH * 0.68;
        ctx.fillStyle = '#2f5368';
        ctx.fillRect(bx + bayW * 0.12, winY, bayW * 0.62, winH);
        ctx.fillStyle = 'rgba(147, 197, 223, 0.28)';
        ctx.fillRect(bx + bayW * 0.15, winY + 2, bayW * 0.26, winH * 0.55);
        // Vertical dark charcoal mullions
        ctx.fillStyle = '#26303d';
        ctx.fillRect(bx + bayW * 0.32, winY, 4, winH);
        ctx.fillRect(bx + bayW * 0.53, winY, 4, winH);
        // White/light-gray horizontal spandrel band
        ctx.fillStyle = '#e3e7ec';
        ctx.fillRect(bx + bayW * 0.12, winY + winH, bayW * 0.62, floorH * 0.16);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  hsFrontTexCache.set(key, tex);
  return tex;
}

function createHillstateSideTexture(dongLabel = '301', floors = 25) {
  const key = `${dongLabel}-${floors}`;
  if (hsSideTexCache.has(key)) return hsSideTexCache.get(key);

  const wPx = 512;
  const hPx = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Off-white / cool-gray horizontally grooved panel wall
  ctx.fillStyle = '#eceef0';
  ctx.fillRect(0, 0, wPx, hPx);

  const fCount = Math.max(18, floors);
  const floorH = hPx / fCount;
  const podiumTop = hPx - floorH * 2.2;

  // Muted slate-blue vertical accent stripe
  ctx.fillStyle = '#5c728a';
  ctx.fillRect(wPx * 0.08, 0, wPx * 0.16, podiumTop);
  ctx.fillRect(wPx * 0.78, 0, wPx * 0.12, podiumTop);

  // Horizontal panel grooves
  ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
  for (let y = 0; y < podiumTop; y += 16) {
    ctx.fillRect(0, y, wPx, 2);
  }

  // Dark charcoal granite 1F-2F base
  ctx.fillStyle = '#363b42';
  ctx.fillRect(0, podiumTop, wPx, hPx - podiumTop);
  ctx.fillStyle = '#1f242b';
  ctx.fillRect(0, podiumTop - 5, wPx, 7);

  // Top Hillstate "H" mark & lower-shaft embossed dong number (verified on 301 & 502동)
  ctx.fillStyle = '#334155';
  ctx.font = 'bold 46px "Malgun Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('H', wPx * 0.5, 68);

  ctx.fillStyle = '#475569';
  ctx.font = 'bold 64px "Malgun Gothic", sans-serif';
  ctx.fillText(dongLabel, wPx * 0.5, podiumTop - 42);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  hsSideTexCache.set(key, tex);
  return tex;
}

function createHillstatePodiumTexture() {
  if (hsPodiumTexCache) return hsPodiumTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#363b42';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#253545';
  ctx.fillRect(24, 48, 210, 172);
  ctx.fillRect(272, 48, 216, 172);
  ctx.fillStyle = 'rgba(253, 230, 138, 0.28)';
  ctx.fillRect(36, 62, 186, 140);
  ctx.fillRect(284, 62, 192, 140);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(24, 16, 210, 28);
  ctx.fillRect(272, 16, 216, 28);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('COMPOSE COFFEE', 129, 35);
  ctx.fillText('HILLSTATE PLAZA', 380, 35);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  hsPodiumTexCache = tex;
  return tex;
}

function createHillstateParkingTexture() {
  if (hsParkingTexCache) return hsParkingTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#474e59';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.8)';
  ctx.lineWidth = 3;
  for (let x = 24; x <= 232; x += 26) {
    ctx.beginPath();
    ctx.moveTo(x, 14);
    ctx.lineTo(x, 86);
    ctx.moveTo(x, 170);
    ctx.lineTo(x, 242);
    ctx.stroke();
  }
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('공영 주차장', 128, 134);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  hsParkingTexCache = tex;
  return tex;
}

function createHillstatePlazaTexture() {
  if (hsPlazaTexCache) return hsPlazaTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#c2a88f';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#9a7b61';
  ctx.lineWidth = 4;
  for (const r of [36, 68, 102]) {
    ctx.beginPath();
    ctx.arc(128, 128, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  hsPlazaTexCache = tex;
  return tex;
}

/**
 * Builds one Songdo Hillstate tower from its OSM footprint:
 * - Separate curtain-wall front vs solid side UV mapping
 * - Light concrete-gray flat roof + penthouse
 * - White open-frame louvered rooftop crown (plus circular spoked wheel crown on 401/402동)
 */
export function buildHillstateAptFromFootprint(
  pts,
  wallH = 74,
  dongLabel = '301',
  complex = 3,
  floors = 25,
) {
  const g = new THREE.Group();
  g.name = `OsmHillstate-${dongLabel}`;

  const frontPos = [];
  const frontUvs = [];
  const frontIdx = [];
  let frontV = 0;

  const sidePos = [];
  const sideUvs = [];
  const sideIdx = [];
  let sideV = 0;

  for (let i = 0; i < pts.length; i += 1) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len < 0.2) continue;

    // Shorter protruding end walls get solid side texture with dong numeral; wider bays get curtain-wall
    if (len < 13.5) {
      sidePos.push(a.x, 0, a.z, b.x, 0, b.z, b.x, wallH, b.z, a.x, wallH, a.z);
      sideUvs.push(0, 0, 1, 0, 1, 1, 0, 1);
      sideIdx.push(sideV, sideV + 1, sideV + 2, sideV, sideV + 2, sideV + 3);
      sideV += 4;
    } else {
      const repU = Math.max(1, Math.round(len / 18));
      frontPos.push(a.x, 0, a.z, b.x, 0, b.z, b.x, wallH, b.z, a.x, wallH, a.z);
      frontUvs.push(0, 0, repU, 0, repU, 1, 0, 1);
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
        map: createHillstateFrontTexture(floors, dongLabel),
        roughness: 0.48,
        metalness: 0.14,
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
        map: createHillstateSideTexture(dongLabel, floors),
        roughness: 0.78,
        metalness: 0.06,
        side: THREE.DoubleSide,
      }),
    );
    sm.castShadow = true;
    sm.receiveShadow = true;
    g.add(sm);
  }

  const roofShape = new THREE.Shape();
  pts.forEach((p, idx) => {
    if (idx === 0) roofShape.moveTo(p.x, -p.z);
    else roofShape.lineTo(p.x, -p.z);
  });
  roofShape.closePath();

  const roofMesh = new THREE.Mesh(
    new THREE.ShapeGeometry(roofShape),
    new THREE.MeshStandardMaterial({ color: '#cfd4da', roughness: 0.86 }),
  );
  roofMesh.rotation.x = -Math.PI / 2;
  roofMesh.position.y = wallH;
  roofMesh.receiveShadow = true;
  g.add(roofMesh);

  let cx = 0;
  let cz = 0;
  for (const p of pts) {
    cx += p.x;
    cz += p.z;
  }
  cx /= pts.length;
  cz /= pts.length;

  const crownMat = new THREE.MeshStandardMaterial({
    color: '#f1f5f9',
    roughness: 0.55,
    metalness: 0.12,
  });

  // Stepped mechanical penthouse
  const pent = new THREE.Mesh(new THREE.BoxGeometry(8.2, 3.6, 7.2), crownMat);
  pent.position.set(cx, wallH + 1.8, cz);
  pent.castShadow = true;
  g.add(pent);

  // White open-frame louvered rooftop crown around perimeter
  const parapetPts = pts.map((p) => new THREE.Vector3(p.x, wallH + 2.1, p.z));
  g.add(
    new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(parapetPts),
      new THREE.LineBasicMaterial({ color: '#f8fafc' }),
    ),
  );

  // Complex 4 (401동, 402동): Circular spoked white wheel crown visible in Skyview
  if (complex === 4) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.55, 8, 24), crownMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(cx, wallH + 4.1, cz);
    ring.castShadow = true;
    g.add(ring);

    for (let k = 0; k < 4; k += 1) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.45, 0.55), crownMat);
      spoke.position.set(cx, wallH + 4.1, cz);
      spoke.rotation.y = (k * Math.PI) / 4;
      g.add(spoke);
    }
  } else {
    // Complex 3 & 5: White rooftop pergola frame beams
    const frame = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.7, 9.6), crownMat);
    frame.position.set(cx, wallH + 3.9, cz);
    frame.castShadow = true;
    g.add(frame);
  }

  return g;
}

function pointInPolyXZ(wx, wz, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const zi = poly[i].z;
    const xj = poly[j].x;
    const zj = poly[j].z;
    const intersect =
      zi > wz !== zj > wz && wx < ((xj - xi) * (wz - zi)) / (zj - zi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Builds Skyview-verified landscaping, 1-2F retail podium links with green terrace roofs,
 * 3단지 cyan cross plaza, 4단지 concentric plaza + red shade canopy, NW public surface parking,
 * 5-6단지 white star tensile canopies, and Korean red pines for AAA013 (송도힐스테이트 3·4·5단지).
 */
export function buildHillstateLandscaping({
  blockPolygon,
  parcelLocalToWorld,
  buildingFootprints,
}) {
  const group = new THREE.Group();
  group.name = 'Hillstate345LandscapingGroup';

  const toWorld = (px, pz) => parcelLocalToWorld(px, pz);
  const degRotY = (deg) => (deg * Math.PI) / 180;

  const wOrigin = toWorld(0, 0);
  const wPlusX = toWorld(10, 0);
  const parcelYaw = Math.atan2(-(wPlusX.z - wOrigin.z), wPlusX.x - wOrigin.x);

  const placeBox = (px, pz, w, d, h, y, mat, yawLocal = 0) => {
    const wp = toWorld(px, pz);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(wp.x, y, wp.z);
    m.rotation.y = parcelYaw + degRotY(yawLocal);
    m.castShadow = h > 0.25;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  // 1. Block base ground clipped cleanly to AAA013 road-enclosed polygon
  if (blockPolygon && blockPolygon.length >= 3) {
    const shape = new THREE.Shape();
    blockPolygon.forEach((p, i) => {
      if (i === 0) shape.moveTo(p.x, -p.z);
      else shape.lineTo(p.x, -p.z);
    });
    shape.closePath();
    const base = new THREE.Mesh(
      new THREE.ShapeGeometry(shape),
      new THREE.MeshStandardMaterial({ color: '#496342', roughness: 0.94 }),
    );
    base.rotation.x = -Math.PI / 2;
    base.position.y = 0.04;
    base.receiveShadow = true;
    group.add(base);
  }

  // 2. SE Convensia-daero brick pedestrian promenade & NW Haedoji-ro 152beon-gil edge
  const promMat = new THREE.MeshStandardMaterial({ color: '#9c7865', roughness: 0.88 });
  placeBox(28, -327, 320, 12, 0.07, 0.055, promMat, 0);

  // 3. Low-rise 1F-2F retail/podium links with green rooftop terrace planters
  const podiumMat = new THREE.MeshStandardMaterial({
    map: createHillstatePodiumTexture(),
    roughness: 0.65,
  });
  const greenRoofMat = new THREE.MeshStandardMaterial({ color: '#567d46', roughness: 0.88 });
  const podiumLinks = [
    [-75, -365, 34, 18, 6.2],
    [-16, -352, 34, 16, 6.2],
    [42, -364, 34, 18, 6.2],
    [104, -364, 36, 18, 6.2],
  ];
  for (const [px, pz, w, d, h] of podiumLinks) {
    placeBox(px, pz, w, d, h, h * 0.5, podiumMat, 0);
    placeBox(px, pz, w - 2, d - 2, 0.35, h + 0.18, greenRoofMat, 0);
  }

  // 4. 3단지 Central Circular Plaza with Cyan Cross Water/Paving Feature (between 301 & 302동)
  const wp3Plaza = toWorld(155, -362);
  const plaza3Ring = new THREE.Mesh(
    new THREE.CylinderGeometry(14.5, 14.5, 0.1, 28),
    new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.85 }),
  );
  plaza3Ring.position.set(wp3Plaza.x, 0.09, wp3Plaza.z);
  plaza3Ring.receiveShadow = true;
  group.add(plaza3Ring);

  const cyanMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    roughness: 0.35,
    metalness: 0.1,
  });
  placeBox(155, -362, 18, 3.6, 0.12, 0.11, cyanMat, 0);
  placeBox(155, -362, 3.6, 18, 0.12, 0.11, cyanMat, 0);

  // 5. 4단지 Tan Concentric-Ring Plaza & Red Tensile Shade Canopy
  const wp4Plaza = toWorld(44, -350);
  const plaza4 = new THREE.Mesh(
    new THREE.CylinderGeometry(12.5, 12.5, 0.1, 24),
    new THREE.MeshStandardMaterial({ map: createHillstatePlazaTexture(), roughness: 0.88 }),
  );
  plaza4.position.set(wp4Plaza.x, 0.09, wp4Plaza.z);
  plaza4.receiveShadow = true;
  group.add(plaza4);

  // Red tensile shade canopy beside SE sidewalk near 402동
  const wpRed = toWorld(34, -334);
  const redCanopy = new THREE.Mesh(
    new THREE.ConeGeometry(4.8, 1.8, 4),
    new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.65 }),
  );
  redCanopy.position.set(wpRed.x, 4.1, wpRed.z);
  redCanopy.rotation.y = parcelYaw + Math.PI / 4;
  redCanopy.castShadow = true;
  group.add(redCanopy);
  placeBox(34, -334, 0.32, 0.32, 3.4, 1.7, new THREE.MeshStandardMaterial({ color: '#475569' }), 0);

  // 6. NW Public Surface Parking Lot (공영주차장) between 401동 & 502동 + 502동 Ramp Pavilion
  placeBox(
    -18,
    -394,
    48,
    24,
    0.09,
    0.07,
    new THREE.MeshStandardMaterial({ map: createHillstateParkingTexture(), roughness: 0.9 }),
    0,
  );
  // Underground parking ramp pavilion beside 502동
  placeBox(-118, -394, 12, 7.5, 2.8, 1.4, new THREE.MeshStandardMaterial({ color: '#64748b' }), 0);

  // 7. 5단지–6단지 Pedestrian Promenade & Two White Star/Petal Tensile Sail Canopies
  placeBox(-136, -366, 48, 34, 0.08, 0.06, new THREE.MeshStandardMaterial({ color: '#d6d3cb', roughness: 0.88 }), 0);
  const sailMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.55 });
  const poleMat = new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.4, roughness: 0.5 });
  for (const [sx, sz] of [
    [-130, -358],
    [-146, -374],
  ]) {
    const wpS = toWorld(sx, sz);
    const sail = new THREE.Mesh(new THREE.ConeGeometry(6.2, 1.9, 6), sailMat);
    sail.position.set(wpS.x, 4.3, wpS.z);
    sail.castShadow = true;
    group.add(sail);
    placeBox(sx, sz, 0.3, 0.3, 3.5, 1.75, poleMat, 0);
  }

  // 8. Korean Red Pines (소나무) & Street Trees (filtered out of tower footprints)
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#6b4f3a', roughness: 0.9 });
  const pineMat = new THREE.MeshStandardMaterial({ color: '#335c36', roughness: 0.85 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#4d7c47', roughness: 0.85 });

  const isInsideTower = (wx, wz) => {
    for (const poly of buildingFootprints || []) {
      if (pointInPolyXZ(wx, wz, poly)) return true;
    }
    return false;
  };

  const rand = seededRand(130345);
  const addTree = (px, pz, isPine = false, scale = 1) => {
    const wp = toWorld(px, pz);
    if (isInsideTower(wp.x, wp.z)) return;
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * scale, 0.26 * scale, 2.2 * scale, 6), trunkMat);
    t.position.set(wp.x, 1.1 * scale, wp.z);
    t.castShadow = true;
    group.add(t);

    const crown = isPine
      ? new THREE.Mesh(new THREE.ConeGeometry(1.7 * scale, 3.4 * scale, 7), pineMat)
      : new THREE.Mesh(new THREE.SphereGeometry(1.8 * scale, 7, 6), leafMat);
    crown.position.set(wp.x, (isPine ? 3.5 : 3.2) * scale, wp.z);
    crown.castShadow = true;
    group.add(crown);
  };

  // Perimeter tree rows along Convensia-daero (SE) & Haedoji-ro 152 (NW) & Shinsong-ro (NE)
  for (let x = -150; x <= 185; x += 14) {
    addTree(x, -323, true, 1.05);
    addTree(x, -408, rand() > 0.4, 0.95);
  }
  for (let z = -402; z <= -328; z += 14) {
    addTree(192, z, false, 1.0);
    addTree(-160, z, true, 1.0);
  }
  // Interior plaza & courtyard groves
  for (let i = 0; i < 42; i += 1) {
    const px = -145 + rand() * 320;
    const pz = -398 + rand() * 68;
    if (px > -42 && px < 6 && pz < -382) continue; // keep parking lot clear
    addTree(px, pz, rand() > 0.45, 0.85 + rand() * 0.3);
  }

  return group;
}
