import * as THREE from 'three';

const iaanTexCache = new Map();

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function attachDevInfo(obj, code, heightM, name, floors) {
  obj.userData.devInfo = {
    code,
    name,
    heightM: Number(heightM.toFixed(1)),
    floors,
  };
  return obj;
}

// Roadview/Skyview verified site parcel perimeter (parcel-local coords)
const SITE_PARCEL_POLY = [
  [236.3, -256.6],
  [223.9, -249.7],
  [218.6, -201.5],
  [230.1, -190.4],
  [330.1, -185.9],
  [337.9, -190.0],
  [342.3, -251.0],
  [337.5, -259.7],
];

/**
 * Generates a smooth 3-wing radial Y-tower footprint:
 * - Flat squared wing tips (marked as isEndCap segments for off-white + iaan logo cladding)
 * - Smoothly curved concave arc re-entrant bays between adjacent wings
 */
function buildRadialYProfile({
  cx,
  cz,
  baseAngleRad,
  wingLen = 20.5,
  wingHalfW = 6.7,
  curveSegments = 10,
}) {
  const angles = [baseAngleRad, baseAngleRad + (Math.PI * 2) / 3, baseAngleRad + (Math.PI * 4) / 3];
  const wingEnds = angles.map((ang) => {
    const ux = Math.cos(ang);
    const uz = Math.sin(ang);
    const nx = -uz;
    const nz = ux;
    const tipX = cx + ux * wingLen;
    const tipZ = cz + uz * wingLen;
    // Left edge (CCW side) and right edge (CW side) at tip & inner shoulder
    const shoulderR = wingLen * 0.56;
    return {
      ang,
      ux,
      uz,
      pRightTip: [tipX - nx * wingHalfW, tipZ - nz * wingHalfW],
      pLeftTip: [tipX + nx * wingHalfW, tipZ + nz * wingHalfW],
      pRightIn: [cx + ux * shoulderR - nx * wingHalfW, cz + uz * shoulderR - nz * wingHalfW],
      pLeftIn: [cx + ux * shoulderR + nx * wingHalfW, cz + uz * shoulderR + nz * wingHalfW],
    };
  });

  // Walk CCW around the 3 wings, alternating:
  // rightShoulder -> rightTip -> [ENDCAP] leftTip -> leftShoulder -> [CONCAVE ARC] next rightShoulder
  const segments = [];
  const polygon = [];

  for (let k = 0; k < 3; k += 1) {
    const cur = wingEnds[k];
    const nxt = wingEnds[(k + 1) % 3];

    // Flank 1: inner shoulder -> tip right corner
    segments.push({ a: cur.pRightIn, b: cur.pRightTip, kind: 'flank' });
    polygon.push(cur.pRightIn, cur.pRightTip);

    // Wing outer flat end face
    segments.push({ a: cur.pRightTip, b: cur.pLeftTip, kind: 'endcap' });

    // Flank 2: tip left corner -> inner shoulder
    segments.push({ a: cur.pLeftTip, b: cur.pLeftIn, kind: 'flank' });
    polygon.push(cur.pLeftTip, cur.pLeftIn);

    // Smooth concave arc fillet connecting cur.pLeftIn -> nxt.pRightIn via hub-hugging control point
    const midAng = cur.ang + Math.PI / 3;
    const ctrlR = wingLen * 0.34;
    const ctrlX = cx + Math.cos(midAng) * ctrlR;
    const ctrlZ = cz + Math.sin(midAng) * ctrlR;

    let prev = cur.pLeftIn;
    for (let s = 1; s <= curveSegments; s += 1) {
      const t = s / curveSegments;
      const omt = 1 - t;
      const px = omt * omt * cur.pLeftIn[0] + 2 * omt * t * ctrlX + t * t * nxt.pRightIn[0];
      const pz = omt * omt * cur.pLeftIn[1] + 2 * omt * t * ctrlZ + t * t * nxt.pRightIn[1];
      const pt = [px, pz];
      segments.push({ a: prev, b: pt, kind: 'concave' });
      if (s < curveSegments) polygon.push(pt);
      prev = pt;
    }
  }

  // Reverse every segment direction so perimeter walks CCW on the (X=East, Z=South) map,
  // ensuring exterior wall UVs run left-to-right when viewed from outside.
  for (const seg of segments) {
    const tmp = seg.a;
    seg.a = seg.b;
    seg.b = tmp;
  }

  return { segments, polygon, wingEnds };
}

/**
 * 2026-08 Roadview verified Iaan Songdo tower curtain-wall texture:
 * - Warm off-white / cream-white exterior grid (#edeae4)
 * - Slate steel-blue / muted blue-gray accent panels on lower-mid floors & select vertical columns (#7d94a8)
 * - Bright cyan-teal / aqua-blue reflective glazing (#2e7c99) with dark charcoal mullions
 */
function createIaanFlankTexture(variant = 'concave') {
  const key = `flank-${variant}`;
  if (iaanTexCache.has(key)) return iaanTexCache.get(key);

  const wPx = 512;
  const hPx = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Off-white / cream-white structural grid base
  ctx.fillStyle = '#edeae4';
  ctx.fillRect(0, 0, wPx, hPx);

  const floors = 20;
  const floorH = hPx / floors;
  const bays = 6;
  const bayW = wPx / bays;

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    const isLowerMid = f >= floors - 8 && f < floors - 2; // Floors 3-8 checkered slate-blue accent zone
    const isPodiumZone = f >= floors - 2;

    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      const isBlueAccentCol =
        variant === 'concave' ||
        b === 1 ||
        b === 4 ||
        (isLowerMid && (f + b) % 2 === 0);

      // Spandrel panel band
      if (isPodiumZone) {
        ctx.fillStyle = '#d3d6dc';
      } else if (isLowerMid || (variant === 'concave' && f % 2 === 1)) {
        ctx.fillStyle = isBlueAccentCol ? '#7d94a8' : '#e5e2db';
      } else {
        ctx.fillStyle = isBlueAccentCol && f > 2 ? '#8ca1b4' : '#ebe8e1';
      }
      ctx.fillRect(bx, y, bayW, floorH * 0.28);

      // Cyan-teal / aqua-blue curtain-wall window band
      const winY = y + floorH * 0.28;
      const winH = floorH * 0.68;
      ctx.fillStyle = variant === 'concave' ? '#2e7c99' : '#3a849e';
      ctx.fillRect(bx + 5, winY, bayW - 10, winH);

      // Bright sky glare strip
      ctx.fillStyle = 'rgba(182, 232, 248, 0.28)';
      ctx.fillRect(bx + 8, winY + 3, (bayW - 16) * 0.45, winH * 0.62);

      // Dark charcoal-gray window mullions
      ctx.strokeStyle = '#2c353f';
      ctx.lineWidth = 2.4;
      ctx.strokeRect(bx + 5, winY, bayW - 10, winH);
      ctx.fillStyle = '#2c353f';
      ctx.fillRect(bx + bayW * 0.5 - 1.5, winY, 3, winH);
    }
  }

  // Crisp top parapet fascia trim
  ctx.fillStyle = '#f5f3ee';
  ctx.fillRect(0, 0, wPx, 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  iaanTexCache.set(key, tex);
  return tex;
}

/**
 * Wing flat end-cap facade:
 * - Warm off-white exterior wall with narrow side glazing
 * - Teal `iaan` logo at top + thin vertical teal accent strip down the center
 */
function createIaanEndCapTexture() {
  const key = 'endcap';
  if (iaanTexCache.has(key)) return iaanTexCache.get(key);

  const wPx = 256;
  const hPx = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#efece6';
  ctx.fillRect(0, 0, wPx, hPx);

  const floors = 20;
  const floorH = hPx / floors;
  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    // Horizontal reveal lines
    ctx.fillStyle = 'rgba(130, 140, 152, 0.25)';
    ctx.fillRect(0, y, wPx, 2);

    // Slate-blue subtle lower-mid floor band
    if (f >= floors - 8 && f < floors - 2) {
      ctx.fillStyle = 'rgba(125, 148, 168, 0.35)';
      ctx.fillRect(0, y + 2, wPx, floorH * 0.24);
    }

    // Left & right narrow side windows
    for (const wx of [18, wPx - 54]) {
      ctx.fillStyle = '#347c96';
      ctx.fillRect(wx, y + floorH * 0.26, 36, floorH * 0.56);
      ctx.strokeStyle = '#2b343e';
      ctx.lineWidth = 2;
      ctx.strokeRect(wx, y + floorH * 0.26, 36, floorH * 0.56);
    }
  }

  // Thin vertical teal accent line down center
  ctx.fillStyle = '#1d8a8a';
  ctx.fillRect(wPx * 0.5 - 3, 56, 6, hPx - 70);

  // Teal `iaan` branding near top parapet
  ctx.fillStyle = '#0f766e';
  ctx.font = 'bold 34px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('iaan', wPx * 0.5, 32);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  iaanTexCache.set(key, tex);
  return tex;
}

/**
 * Roadview-verified 2F Podium textures with real storefronts:
 * - Light warm-gray 2F stone cladding + greenish-teal 2F windows
 * - Dark charcoal 1F frames, yellow corner storefront, red Daiso / Baskin Robbins / Shinchon awnings
 */
function createIaanPodiumTexture(variant = 'corner') {
  const key = `podium-${variant}`;
  if (iaanTexCache.has(key)) return iaanTexCache.get(key);

  const wPx = 1024;
  const hPx = 256;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // 2F warm light-gray stone cladding
  ctx.fillStyle = '#d3d6dc';
  ctx.fillRect(0, 0, wPx, 134);
  // 1F dark charcoal frame backing
  ctx.fillStyle = '#2b2e33';
  ctx.fillRect(0, 134, wPx, 122);

  // Top parapet cap line
  ctx.fillStyle = '#eceef1';
  ctx.fillRect(0, 0, wPx, 10);

  const bays = 8;
  const bayW = wPx / bays;
  for (let b = 0; b < bays; b += 1) {
    const bx = b * bayW;
    // 2F greenish-teal horizontal ribbon window
    ctx.fillStyle = '#264d59';
    ctx.fillRect(bx + 6, 28, bayW - 12, 82);
    ctx.fillStyle = 'rgba(164, 218, 228, 0.22)';
    ctx.fillRect(bx + 10, 32, (bayW - 20) * 0.48, 48);
    ctx.strokeStyle = '#2b3036';
    ctx.lineWidth = 3;
    ctx.strokeRect(bx + 6, 28, bayW - 12, 82);

    // 1F storefront glazing + light-gray stone piers
    ctx.fillStyle = '#c8ccd3';
    ctx.fillRect(bx, 134, 8, 122);
    ctx.fillStyle = '#253847';
    ctx.fillRect(bx + 10, 162, bayW - 18, 86);
    ctx.fillStyle = 'rgba(254, 240, 138, 0.22)';
    ctx.fillRect(bx + 14, 168, (bayW - 28) * 0.5, 52);
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (variant === 'corner') {
    // Yellow 1F corner storefront at 컨벤시아대로 × 신송로 + 2F red/white [D] 다이소
    ctx.fillStyle = '#eab308';
    ctx.fillRect(10, 138, 360, 42);
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 16px "Malgun Gothic", sans-serif';
    ctx.fillText('STARBUCKS · 옐로우 코너상가', 190, 159);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(420, 108, 220, 24);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(426, 111, 24, 18);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px "Malgun Gothic", sans-serif';
    ctx.fillText('D', 438, 120);
    ctx.fillStyle = '#dc2626';
    ctx.fillText('다이소 인천송도1호점', 540, 120);
  } else if (variant === 'sinsong') {
    const signs = [
      [14, 220, '신촌설렁탕', '#dc2626', '#ffffff', 138],
      [256, 220, 'ALL THE LAYERED TART', '#334155', '#f8fafc', 138],
      [500, 230, '행복한자전거 · MOTOVELLO', '#0f766e', '#ffffff', 138],
      [756, 220, '전자담배 · 언스카페', '#1e293b', '#fde047', 138],
    ];
    for (const [sx, sw, label, bg, fg, sy] of signs) {
      ctx.fillStyle = bg;
      ctx.fillRect(sx, sy, sw, 26);
      ctx.fillStyle = fg;
      ctx.font = 'bold 13px "Malgun Gothic", sans-serif';
      ctx.fillText(label, sx + sw * 0.5, sy + 13);
    }
  } else if (variant === 'drum') {
    // SE cylindrical drum: Daiso red + Baskin Robbins blue/white
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, 106, 512, 26);
    ctx.fillRect(10, 140, 480, 32);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px "Malgun Gothic", sans-serif';
    ctx.fillText('daiso  다이소', 256, 119);
    ctx.fillText('daiso  다이소  1F·2F', 250, 156);

    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(520, 140, 480, 32);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('BR  배스킨라빈스', 760, 156);
  } else if (variant === 'rear') {
    const signs = [
      [24, 240, '완산골명가', '#881337', '#ffffff', 138],
      [300, 200, '철 판', '#eab308', '#111827', 138],
      [540, 220, 'iaan 상가 출입구', '#0f766e', '#ffffff', 138],
      [790, 200, 'SK렌터카 · 편의시설', '#1d4ed8', '#ffffff', 138],
    ];
    for (const [sx, sw, label, bg, fg, sy] of signs) {
      ctx.fillStyle = bg;
      ctx.fillRect(sx, sy, sw, 26);
      ctx.fillStyle = fg;
      ctx.font = 'bold 13px "Malgun Gothic", sans-serif';
      ctx.fillText(label, sx + sw * 0.5, sy + 13);
    }
  } else {
    // Convencia-daero NW podium (101동 하부)
    const signs = [
      [24, 240, 'Pet Mart', '#ea580c', '#ffffff', 138],
      [300, 270, '송도동물병원 · Songdo Vet', '#facc15', '#111827', 138],
      [620, 340, '24시 송도힐동물메디컬센터', '#0f766e', '#ffffff', 138],
    ];
    for (const [sx, sw, label, bg, fg, sy] of signs) {
      ctx.fillStyle = bg;
      ctx.fillRect(sx, sy, sw, 26);
      ctx.fillStyle = fg;
      ctx.font = 'bold 14px "Malgun Gothic", sans-serif';
      ctx.fillText(label, sx + sw * 0.5, sy + 13);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  iaanTexCache.set(key, tex);
  return tex;
}

function buildSegmentedExtrusion(segments, yBase, heightM, matByKind, tileSpanM = 24) {
  const group = new THREE.Group();
  const buckets = new Map();

  for (const seg of segments) {
    const [x0, z0] = seg.a;
    const [x1, z1] = seg.b;
    const len = Math.hypot(x1 - x0, z1 - z0);
    if (len < 0.15) continue;

    if (!buckets.has(seg.kind)) {
      buckets.set(seg.kind, { positions: [], uvs: [], indices: [], vIdx: 0, s: 0 });
    }
    const b = buckets.get(seg.kind);
    const u0 = seg.kind === 'endcap' ? 0 : b.s / tileSpanM;
    b.s += len;
    const u1 = seg.kind === 'endcap' ? 1 : b.s / tileSpanM;

    b.positions.push(x0, yBase, z0, x1, yBase, z1, x1, yBase + heightM, z1, x0, yBase + heightM, z0);
    b.uvs.push(u0, 0, u1, 0, u1, 1, u0, 1);
    b.indices.push(b.vIdx, b.vIdx + 1, b.vIdx + 2, b.vIdx, b.vIdx + 2, b.vIdx + 3);
    b.vIdx += 4;
  }

  for (const [kind, b] of buckets.entries()) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(b.positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.uvs, 2));
    geo.setIndex(b.indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, matByKind[kind] || matByKind.default);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  return group;
}

function buildPolygonCap(polyPts, y, color, heightFallback = 0) {
  const shape = new THREE.Shape();
  polyPts.forEach(([px, pz], idx) => {
    if (idx === 0) shape.moveTo(px, -pz);
    else shape.lineTo(px, -pz);
  });
  shape.closePath();

  const geo = heightFallback > 0
    ? new THREE.ExtrudeGeometry(shape, { depth: heightFallback, bevelEnabled: false })
    : new THREE.ShapeGeometry(shape);
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ color, roughness: 0.84, side: THREE.DoubleSide }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  mesh.receiveShadow = true;
  if (heightFallback > 0) mesh.castShadow = true;
  return mesh;
}

/**
 * Builds a complete Skyview + Roadview verified Y-shaped Iaan tower:
 * - Curved concave bays + off-white flat wing ends with `iaan` logo
 * - Bright emerald green waterproof wing roofs + crisp white parapet rim + recessed wells
 * - Central cylindrical rooftop core drum + open white pergola wing-tip crowns
 */
function buildIaanYTower({ cx, cz, baseAngleRad, dongLabel, yBase = 0, wallH = 65.0 }) {
  const group = new THREE.Group();
  group.name = `IaanTower-${dongLabel}`;

  const { segments, polygon, wingEnds } = buildRadialYProfile({
    cx,
    cz,
    baseAngleRad,
    wingLen: 21.0,
    wingHalfW: 6.7,
    curveSegments: 10,
  });

  const flankMat = new THREE.MeshStandardMaterial({
    map: createIaanFlankTexture('flank'),
    roughness: 0.42,
    metalness: 0.2,
    side: THREE.DoubleSide,
  });
  const concaveMat = new THREE.MeshStandardMaterial({
    map: createIaanFlankTexture('concave'),
    roughness: 0.3,
    metalness: 0.3,
    side: THREE.DoubleSide,
  });
  const endCapMat = new THREE.MeshStandardMaterial({
    map: createIaanEndCapTexture(),
    roughness: 0.56,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });

  group.add(
    buildSegmentedExtrusion(
      segments,
      yBase,
      wallH,
      { flank: flankMat, concave: concaveMat, endcap: endCapMat, default: flankMat },
      22,
    ),
  );

  // Emerald green waterproof roof membrane inside crisp white parapet rim
  const emeraldRoof = buildPolygonCap(polygon, yBase + wallH + 0.05, '#2b8a62');
  group.add(emeraldRoof);

  const parapetMat = new THREE.MeshStandardMaterial({
    color: '#f2f0eb',
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  group.add(
    buildSegmentedExtrusion(
      segments,
      yBase + wallH,
      1.15,
      { flank: parapetMat, concave: parapetMat, endcap: parapetMat, default: parapetMat },
      12,
    ),
  );

  // Central cylindrical rooftop core drum (Skyview verified round white hub)
  const coreDrum = new THREE.Mesh(
    new THREE.CylinderGeometry(5.6, 5.6, 4.6, 28),
    new THREE.MeshStandardMaterial({ color: '#eceae4', roughness: 0.75 }),
  );
  coreDrum.position.set(cx, yBase + wallH + 2.3, cz);
  coreDrum.castShadow = true;
  coreDrum.receiveShadow = true;
  const coreCap = new THREE.Mesh(
    new THREE.CylinderGeometry(5.85, 5.85, 0.38, 28),
    new THREE.MeshStandardMaterial({ color: '#cbd2d9', roughness: 0.68 }),
  );
  coreCap.position.set(cx, yBase + wallH + 4.75, cz);
  group.add(coreDrum, coreCap);

  // Per-wing recessed mechanical pit & open white rooftop pergola crown
  const pitMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.85 });
  const crownMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.58 });
  for (const w of wingEnds) {
    const pit = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.3, 4.4), pitMat);
    pit.position.set(cx + w.ux * 13.8, yBase + wallH + 0.16, cz + w.uz * 13.8);
    pit.rotation.y = -w.ang;
    group.add(pit);

    // Open white pergola arch frame at wing end
    const frameG = new THREE.Group();
    frameG.position.set(cx + w.ux * 19.6, yBase + wallH + 1.15, cz + w.uz * 19.6);
    frameG.rotation.y = -w.ang;
    for (const zOff of [-5.2, 5.2]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.2, 0.55), crownMat);
      post.position.set(0, 1.1, zOff);
      post.castShadow = true;
      frameG.add(post);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.48, 11.4), crownMat);
    lintel.position.set(0, 2.25, 0);
    lintel.castShadow = true;
    frameG.add(lintel);
    group.add(frameG);
  }

  return group;
}

/**
 * Builds the quarter-circle curved 2F commercial corner podium at 컨벤시아대로 × 신송로.
 */
function buildCurvedIntersectionPodium() {
  const g = new THREE.Group();
  const pivotX = 250.5;
  const pivotZ = -233.5;
  const outerR = 26.2;
  const innerR = 13.5;
  const startAng = Math.PI * 0.72; // W-SW
  const endAng = Math.PI * 1.48; // N-NW along 컨벤시아대로
  const steps = 16;

  const segments = [];
  const roofPoly = [];
  // Walk CCW on (X=East, Z=South) map: outer arc from NW (1.48π) -> SW (0.72π) so exterior text reads left-to-right
  for (let i = steps; i >= 0; i -= 1) {
    const a = startAng + (endAng - startAng) * (i / steps);
    const ox = pivotX + Math.cos(a) * outerR;
    const oz = pivotZ + Math.sin(a) * outerR;
    roofPoly.push([ox, oz]);
    if (roofPoly.length > 1) {
      const prev = roofPoly[roofPoly.length - 2];
      segments.push({ a: prev, b: [ox, oz], kind: 'corner' });
    }
  }
  for (let i = 0; i <= steps; i += 1) {
    const a = startAng + (endAng - startAng) * (i / steps);
    const ix = pivotX + Math.cos(a) * innerR;
    const iz = pivotZ + Math.sin(a) * innerR;
    const prev = roofPoly[roofPoly.length - 1];
    segments.push({ a: prev, b: [ix, iz], kind: 'corner' });
    roofPoly.push([ix, iz]);
  }
  segments.push({ a: roofPoly[roofPoly.length - 1], b: roofPoly[0], kind: 'corner' });

  const mat = new THREE.MeshStandardMaterial({
    map: createIaanPodiumTexture('corner'),
    roughness: 0.58,
    metalness: 0.14,
    side: THREE.DoubleSide,
  });
  const podH = 8.6;
  g.add(buildSegmentedExtrusion(segments, 0, podH, { corner: mat, default: mat }, 34));
  g.add(buildPolygonCap(roofPoly, podH + 0.05, '#8d9685'));

  // Rooftop curved parapet + planter hedge + silver cursive rooftop sculpture sign (seen in Roadview!)
  const parapetMat = new THREE.MeshStandardMaterial({ color: '#dde1e7', roughness: 0.72, side: THREE.DoubleSide });
  g.add(buildSegmentedExtrusion(segments, podH, 0.9, { corner: parapetMat, default: parapetMat }, 12));

  const shrubMat = new THREE.MeshStandardMaterial({ color: '#3b6d3c', roughness: 0.9 });
  for (let i = 2; i < steps - 1; i += 2) {
    const a = startAng + (endAng - startAng) * (i / steps);
    const shrub = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.7, 1.5), shrubMat);
    shrub.position.set(pivotX + Math.cos(a) * (outerR - 1.5), podH + 0.45, pivotZ + Math.sin(a) * (outerR - 1.5));
    shrub.rotation.y = -a;
    g.add(shrub);
  }

  // Silver cursive metal sculpture sign perched on the corner parapet
  const silverMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.75, roughness: 0.25 });
  const signArc = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.12, 8, 18, Math.PI * 1.4), silverMat);
  signArc.position.set(230.2, podH + 1.4, -245.5);
  signArc.rotation.y = Math.PI * 0.75;
  g.add(signArc);

  return attachDevInfo(g, '이안송도-교차로상가', podH, '송도이안 곡선 코너 상가동', 2);
}

/**
 * Builds the cylindrical corner drum at 신송로 × 이면도로 (다이소·배스킨라빈스),
 * stepped central podium, and teal-roofed 2F rear wing with granite stairs.
 */
function buildSinsongAndRearPodiums() {
  const g = new THREE.Group();

  // 1. Stepped-back central 2F podium along 신송로 (신촌설렁탕, ALL THE LAYERED TART, 행복한자전거)
  const midMat = new THREE.MeshStandardMaterial({
    map: createIaanPodiumTexture('sinsong'),
    roughness: 0.62,
    side: THREE.DoubleSide,
  });
  const midPoly = [
    [229.5, -231.0],
    [230.0, -206.5],
    [244.5, -206.0],
    [244.0, -230.5],
  ];
  const midSegs = midPoly.map((p, idx) => ({ a: p, b: midPoly[(idx + 1) % midPoly.length], kind: 'mid' }));
  g.add(buildSegmentedExtrusion(midSegs, 0, 8.6, { mid: midMat, default: midMat }, 24));
  g.add(buildPolygonCap(midPoly, 8.65, '#8d9685'));

  // Red-striped awning for 신촌설렁탕
  const redAwning = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 0.25, 8.2),
    new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.7 }),
  );
  redAwning.position.set(229.0, 3.6, -220);
  redAwning.rotation.z = 0.28;
  g.add(redAwning);

  // 2. LARGE CYLINDRICAL CORNER DRUM at 신송로 × 이면도로 (다이소 daiso · 배스킨라빈스)
  const drumX = 240.0;
  const drumZ = -201.5;
  const drumH = 8.8;
  const drumMat = new THREE.MeshStandardMaterial({
    map: createIaanPodiumTexture('drum'),
    roughness: 0.56,
    metalness: 0.14,
  });
  const drumCapMat = new THREE.MeshStandardMaterial({ color: '#cbd2d9', roughness: 0.75 });
  const drumMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(11.4, 11.4, drumH, 32),
    [drumMat, drumCapMat, drumCapMat],
  );
  drumMesh.position.set(drumX, drumH * 0.5, drumZ);
  drumMesh.castShadow = true;
  drumMesh.receiveShadow = true;

  // Roof parapet ring + planter greenery atop cylindrical drum
  const drumRing = new THREE.Mesh(
    new THREE.TorusGeometry(11.1, 0.35, 8, 32),
    new THREE.MeshStandardMaterial({ color: '#eceef1', roughness: 0.7 }),
  );
  drumRing.rotation.x = Math.PI / 2;
  drumRing.position.set(drumX, drumH + 0.35, drumZ);
  const drumShrub = new THREE.Mesh(
    new THREE.CylinderGeometry(9.6, 9.6, 0.35, 24),
    new THREE.MeshStandardMaterial({ color: '#436e42', roughness: 0.92 }),
  );
  drumShrub.position.set(drumX, drumH + 0.18, drumZ);

  // Arched corner entrance portal on drum SW rim
  const archFrame = new THREE.Mesh(
    new THREE.TorusGeometry(2.6, 0.32, 8, 16, Math.PI),
    new THREE.MeshStandardMaterial({ color: '#d4d8de', roughness: 0.65 }),
  );
  archFrame.position.set(drumX - 7.8, 3.2, drumZ + 7.8);
  archFrame.rotation.y = Math.PI * 0.25;
  g.add(drumMesh, drumRing, drumShrub, archFrame);

  // 3. Teal/Cyan-Blue Roofed 2F Rear Commercial Wing (102동 남동측 별동 + 3단 화강석 계단 + 완산골명가)
  const rearPoly = [
    [248.0, -214.0],
    [248.5, -194.2],
    [276.0, -193.5],
    [275.5, -213.0],
  ];
  const rearSegs = rearPoly.map((p, idx) => ({ a: p, b: rearPoly[(idx + 1) % rearPoly.length], kind: 'rear' }));
  const rearMat = new THREE.MeshStandardMaterial({
    map: createIaanPodiumTexture('rear'),
    roughness: 0.6,
    side: THREE.DoubleSide,
  });
  g.add(buildSegmentedExtrusion(rearSegs, 0, 8.2, { rear: rearMat, default: rearMat }, 24));
  // Teal/cyan-blue roof (distinct Skyview feature!)
  g.add(buildPolygonCap(rearPoly, 8.25, '#2b7a8c'));

  // 3-step granite staircase & tiled terrace along rear alley (z = -192..-194)
  const graniteMat = new THREE.MeshStandardMaterial({ color: '#b4bac2', roughness: 0.85 });
  for (let s = 0; s < 3; s += 1) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(26, 0.22, 1.4 - s * 0.35), graniteMat);
    step.position.set(262, 0.11 + s * 0.22, -192.6 - s * 0.35);
    step.receiveShadow = true;
    g.add(step);
  }
  const burgundyAwning = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 0.24, 1.5),
    new THREE.MeshStandardMaterial({ color: '#881337', roughness: 0.72 }),
  );
  burgundyAwning.position.set(256, 3.6, -193.1);
  burgundyAwning.rotation.x = -0.25;
  g.add(burgundyAwning);

  return attachDevInfo(g, '이안송도-남서상가', 8.8, '송도이안 다이소·상가동 (원통코너)', 2);
}

/**
 * Builds 101동 NW podium (컨벤시아대로변), 102동 NW piloti colonnade + red parasols,
 * 101동 rear barrel-vault glass garage canopy + red bay, and monument sign wall.
 */
function buildNorthPodiumGarageAndPlazas() {
  const g = new THREE.Group();

  // 1. 101동 lower 2F podium facing 컨벤시아대로 (Pet Mart, 송도동물병원)
  const nwMat = new THREE.MeshStandardMaterial({
    map: createIaanPodiumTexture('north'),
    roughness: 0.6,
    side: THREE.DoubleSide,
  });
  const pod101Poly = [
    [292.0, -254.0],
    [292.5, -233.0],
    [332.0, -234.0],
    [331.0, -255.0],
  ];
  const pod101Segs = pod101Poly.map((p, idx) => ({ a: p, b: pod101Poly[(idx + 1) % pod101Poly.length], kind: 'nw' }));
  g.add(buildSegmentedExtrusion(pod101Segs, 0, 8.6, { nw: nwMat, default: nwMat }, 30));
  g.add(buildPolygonCap(pod101Poly, 8.65, '#4d7747'));

  // 2. 102동 NW recessed 2F piloti colonnade + red plaza parasols
  const pilotiMat = new THREE.MeshStandardMaterial({ color: '#d4d7dc', roughness: 0.78 });
  for (let x = 256; x <= 284; x += 6.8) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.95, 7.6, 0.95), pilotiMat);
    col.position.set(x, 3.8, -249.5);
    col.castShadow = true;
    g.add(col);
  }
  const canopySoffit = new THREE.Mesh(new THREE.BoxGeometry(32, 0.85, 5.2), pilotiMat);
  canopySoffit.position.set(270, 7.9, -247.5);
  canopySoffit.castShadow = true;
  g.add(canopySoffit);

  // Red plaza parasols in front of 102동 NW colonnade
  const redParaMat = new THREE.MeshStandardMaterial({ color: '#c82333', roughness: 0.75 });
  const poleMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.5 });
  for (const px of [263, 276]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.5, 8), poleMat);
    pole.position.set(px, 1.3, -252.5);
    const top = new THREE.Mesh(new THREE.ConeGeometry(1.75, 0.55, 6), redParaMat);
    top.position.set(px, 2.6, -252.5);
    top.castShadow = true;
    g.add(pole, top);
  }

  // 3. 101동 rear semi-cylindrical barrel-vault white-frame glass ramp canopy + red drop-off bay
  const rampX = 330.0;
  const rampZ = -212.0;
  const beigeMat = new THREE.MeshStandardMaterial({ color: '#cfc5b4', roughness: 0.82 });
  const rampWallL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.2, 22), beigeMat);
  rampWallL.position.set(rampX - 3.6, 0.6, rampZ);
  const rampWallR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.2, 22), beigeMat);
  rampWallR.position.set(rampX + 3.6, 0.6, rampZ);

  const glassVaultMat = new THREE.MeshStandardMaterial({
    color: '#bae6fd',
    transparent: true,
    opacity: 0.52,
    roughness: 0.18,
    side: THREE.DoubleSide,
  });
  const vault = new THREE.Mesh(
    new THREE.CylinderGeometry(3.75, 3.75, 21.5, 16, 1, true, -Math.PI / 2, Math.PI),
    glassVaultMat,
  );
  vault.rotation.set(-Math.PI / 2, 0, 0);
  vault.position.set(rampX, 1.2, rampZ);

  // White structural arch ribs over the barrel vault
  const ribMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.5 });
  for (let dz = -9.5; dz <= 9.5; dz += 3.8) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(3.82, 0.11, 6, 16, Math.PI), ribMat);
    rib.position.set(rampX, 1.2, rampZ + dz);
    g.add(rib);
  }

  // Red-paved ground drop-off bay west of parking ramp
  const redBay = new THREE.Mesh(
    new THREE.BoxGeometry(14, 0.05, 8.5),
    new THREE.MeshStandardMaterial({ color: '#9e3b38', roughness: 0.88 }),
  );
  redBay.position.set(314, 0.08, -193.5);
  redBay.receiveShadow = true;

  g.add(rampWallL, rampWallR, vault, redBay);

  // 4. Glossy black monument sign wall (`iaan` + `대우이안`) + beige/dark-banded stone piers
  const signWall = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 2.3, 0.55),
    new THREE.MeshStandardMaterial({ color: '#181c22', roughness: 0.28, metalness: 0.35 }),
  );
  signWall.position.set(296, 1.2, -190.5);
  signWall.castShadow = true;
  const tealBadge = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.5, 0.62),
    new THREE.MeshStandardMaterial({ color: '#0f766e', roughness: 0.4 }),
  );
  tealBadge.position.set(296, 1.65, -190.5);
  const pierL = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.6, 0.95), beigeMat);
  pierL.position.set(291.5, 1.3, -190.5);
  g.add(signWall, tealBadge, pierL);

  return attachDevInfo(g, '이안송도-북동상가', 8.6, '송도이안 북동상가 · 지하주차장 캐노피', 2);
}

/**
 * Builds the standalone Roadview & Skyview verified Songdo Daewoo Iaan complex
 * (이안송도 101·102동 + 곡선/원통 상가동 + 녹색 옥상 + 배럴볼트 캐노피) in parcel-local coords.
 */
export function buildIaanSongdoComplex() {
  const group = new THREE.Group();
  group.name = 'IaanSongdoStandaloneComplex';

  // 1. Site Paver Base (terracotta red brick + light gray stone plaza mix)
  group.add(buildPolygonCap(SITE_PARCEL_POLY, 0.052, '#b5bcc4'));

  // Terracotta brick plaza belts along 컨벤시아대로, 중앙 관통광장, and 북동 공원변 곡선 보도
  const terracottaMat = new THREE.MeshStandardMaterial({ color: '#b46e54', roughness: 0.9 });
  const plazaWalk = new THREE.Mesh(new THREE.BoxGeometry(18, 0.04, 62), terracottaMat);
  plazaWalk.position.set(287, 0.072, -222);
  plazaWalk.receiveShadow = true;
  const nwWalk = new THREE.Mesh(new THREE.BoxGeometry(92, 0.04, 4.5), terracottaMat);
  nwWalk.position.set(284, 0.072, -256);
  nwWalk.receiveShadow = true;
  const neWalk = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.04, 58), terracottaMat);
  neWalk.position.set(339, 0.072, -221);
  neWalk.receiveShadow = true;
  group.add(plazaWalk, nwWalk, neWalk);

  // Red fire-lane curb along 컨벤시아대로 & black pedestrian safety fence along 신송로
  const fireCurb = new THREE.Mesh(
    new THREE.BoxGeometry(88, 0.16, 0.35),
    new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.8 }),
  );
  fireCurb.position.set(285, 0.09, -258.5);
  group.add(fireCurb);

  const blackFenceMat = new THREE.MeshStandardMaterial({ color: '#1e242b', metalness: 0.4, roughness: 0.5 });
  const fenceRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.85, 48), blackFenceMat);
  fenceRail.position.set(220.2, 0.52, -225);
  group.add(fenceRail);

  // Rough gray split-face stone retaining wall along NE park edge (새아침공원 경계 야면석 옹벽)
  const stoneWall = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 1.35, 52),
    new THREE.MeshStandardMaterial({ color: '#787f87', roughness: 0.94 }),
  );
  stoneWall.position.set(341.2, 0.68, -221);
  stoneWall.castShadow = true;
  stoneWall.receiveShadow = true;
  group.add(stoneWall);

  // 2. Two 20F Radial Y-Towers (102동 SW, 101동 NE)
  const tower102 = buildIaanYTower({
    cx: 261.0,
    cz: -231.5,
    baseAngleRad: -0.04, // Wings: +X (toward center), ~116° NW, ~236° SW
    dongLabel: '102동',
    wallH: 65.0,
  });
  group.add(attachDevInfo(tower102, '이안송도-102동', 69.8, '송도 대우 이안 102동', 20));

  const tower101 = buildIaanYTower({
    cx: 314.0,
    cz: -232.0,
    baseAngleRad: Math.PI - 0.04, // Mirrored 3-wing Y facing 102동
    dongLabel: '101동',
    wallH: 65.0,
  });
  group.add(attachDevInfo(tower101, '이안송도-101동', 69.8, '송도 대우 이안 101동', 20));

  // 3. Lower Curved, Cylindrical, and Rear Commercial Podiums
  group.add(buildCurvedIntersectionPodium());
  group.add(buildSinsongAndRearPodiums());
  group.add(buildNorthPodiumGarageAndPlazas());

  // 4. Central Courtyard Turf + Pine & Broadleaf Trees (소나무 + 가로수)
  const grass = new THREE.Mesh(
    new THREE.BoxGeometry(24, 0.08, 28),
    new THREE.MeshStandardMaterial({ color: '#426b3f', roughness: 0.94 }),
  );
  grass.position.set(287, 0.09, -214);
  grass.receiveShadow = true;
  group.add(grass);

  const treeSpots = [
    [282, -225],
    [293, -225],
    [282, -212],
    [293, -212],
    [287, -200],
    [248, -255],
    [270, -255],
    [304, -255],
    [325, -255],
    [339, -238],
    [339, -218],
    [339, -198],
    [224, -216],
    [224, -236],
  ];
  const rand = seededRand(2026);
  const trunks = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.15, 0.24, 2.6, 7),
    new THREE.MeshStandardMaterial({ color: 0x5c4434, roughness: 0.92 }),
    treeSpots.length,
  );
  const crowns = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(2.05, 1),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }),
    treeSpots.length,
  );
  crowns.castShadow = true;
  crowns.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  treeSpots.forEach(([tx, tz], i) => {
    const s = 0.82 + rand() * 0.35;
    dummy.position.set(tx, 1.3 * s, tz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 3.7 * s, tz);
    dummy.scale.set(s * 1.05, s * 0.9, s * 1.05);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);

    // Deeper pine-green tones in central plaza & NE park edge
    col.setHSL(0.31 + (rand() - 0.5) * 0.04, 0.4, 0.22 + rand() * 0.08);
    crowns.setColorAt(i, col);
  });
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  group.add(trunks, crowns);

  return group;
}
