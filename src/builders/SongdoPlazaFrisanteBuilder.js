import * as THREE from 'three';

let plazaMainTexCache = null;
let plazaWarmTexCache = null;
let frisanteTowerTexCache = null;
let frisanteSideTexCache = null;
let frisantePodiumTexCache = null;
let aaa009PromenadeTexCache = null;
let aaa009ParkingTexCache = null;
let aaa009AlleyTexCache = null;

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function pointInPolyXZ(wx, wz, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const zi = poly[i].z;
    const xj = poly[j].x;
    const zj = poly[j].z;
    const hit = zi > wz !== zj > wz && wx < ((xj - xi) * (wz - zi)) / (zj - zi + 1e-12) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}

/**
 * Songdo Plaza (송도프라자, 신송로 122, 7F) Roadview-verified facade:
 * - Light cool-gray / warm-ivory gridded stone panels + dark charcoal mullions + mint-teal ribbon windows
 * - Real 1F-7F tenant signage: 롯데리아, 동물병원, SUBWAY, KB국민은행, 송도프라자, CU, 하늘교회(5F blue band),
 *   뇌편안한의원, 리틀팍스, CMS송도에듀센터(7F), 상무초밥
 */
function createSongdoPlazaFacadeTexture(variant = 'main') {
  if (variant === 'main' && plazaMainTexCache) return plazaMainTexCache;
  if (variant === 'warm' && plazaWarmTexCache) return plazaWarmTexCache;

  const wPx = 1024;
  const hPx = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Stone panel cladding: cool ivory-gray on main frontage, warm pinkish-beige on east/NW bays
  ctx.fillStyle = variant === 'warm' ? '#d4c6bc' : '#dadce0';
  ctx.fillRect(0, 0, wPx, hPx);

  const floors = 7;
  const floorH = hPx / floors;
  const bays = 8;
  const bayW = wPx / bays;

  // Vertical stone joint grid
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.24)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= wPx; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, hPx);
    ctx.stroke();
  }

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    const is1F = f === floors - 1;
    const is2F = f === floors - 2;

    // Horizontal stone spandrel band
    ctx.fillStyle = variant === 'warm' ? '#c5b6aa' : '#c9cdd3';
    ctx.fillRect(0, y, wPx, floorH * 0.22);
    ctx.fillStyle = 'rgba(51, 65, 85, 0.25)';
    ctx.fillRect(0, y, wPx, 3);

    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      const winY = is1F ? y + floorH * 0.14 : y + floorH * 0.22;
      const winH = is1F ? floorH * 0.8 : floorH * 0.72;

      if (is1F) {
        // 1F street storefronts with warm beige/charcoal piers
        ctx.fillStyle = '#253442';
        ctx.fillRect(bx + 6, winY, bayW - 12, winH);
        ctx.fillStyle = 'rgba(254, 240, 138, 0.22)';
        ctx.fillRect(bx + 10, winY + 6, (bayW - 20) * 0.45, winH * 0.58);
      } else {
        ctx.fillStyle = is2F ? '#3d6370' : '#4a7380';
        ctx.fillRect(bx + 6, winY, bayW - 12, winH);
        ctx.fillStyle = 'rgba(210, 240, 248, 0.24)';
        ctx.fillRect(bx + 10, winY + 4, (bayW - 20) * 0.44, winH * 0.55);
      }

      // Dark charcoal window frames & mullions
      ctx.strokeStyle = '#242e38';
      ctx.lineWidth = 3;
      ctx.strokeRect(bx + 6, winY, bayW - 12, winH);
      ctx.fillStyle = '#242e38';
      ctx.fillRect(bx + bayW * 0.5 - 2, winY, 4, winH);
    }
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // 7F Top CMS & Academy banners
  for (const [bx, bw, label, bg, fg] of [
    [16, 220, 'CMS 송도에듀센터', '#334155', '#ffffff'],
    [530, 230, 'Joy 실용음악학원', '#475569', '#fde047'],
    [780, 220, '소리모음 바이올린', '#0f766e', '#ffffff'],
  ]) {
    ctx.fillStyle = bg;
    ctx.fillRect(bx, 6, bw, 28);
    ctx.fillStyle = fg;
    ctx.font = 'bold 14px "Malgun Gothic", sans-serif';
    ctx.fillText(label, bx + bw * 0.5, 20);
  }

  // 6F Little Fox & Academy signs
  for (const [bx, bw, label, bg, fg] of [
    [270, 220, '조아영아코학원', '#e2e8f0', '#0f172a'],
    [530, 220, '리틀팍스 어학원', '#dc2626', '#ffffff'],
  ]) {
    const sy = floorH + 6;
    ctx.fillStyle = bg;
    ctx.fillRect(bx, sy, bw, 26);
    ctx.fillStyle = fg;
    ctx.font = 'bold 14px "Malgun Gothic", sans-serif';
    ctx.fillText(label, bx + bw * 0.5, sy + 13);
  }

  // 5F Signature vivid cobalt blue Haneul Church band across bays
  const y5 = 2 * floorH + 2;
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(260, y5, 490, 32);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px "Malgun Gothic", sans-serif';
  ctx.fillText('하늘교회  Haneul Presbyterian Church', 505, y5 + 16);

  // 4F Clinic & 3F Dance/Pilates signs
  for (const [fl, bx, bw, label, bg, fg] of [
    [3, 18, 220, '뇌편안한의원', '#f8fafc', '#0f766e'],
    [3, 660, 220, '행복한교회 · 치과', '#f8fafc', '#991b1b'],
    [4, 18, 210, '현대무용학원', '#e2e8f0', '#1e293b'],
    [4, 530, 220, '토리헤어 TORY HAIR', '#18181b', '#f8fafc'],
  ]) {
    const sy = fl * floorH + 6;
    ctx.fillStyle = bg;
    ctx.fillRect(bx, sy, bw, 26);
    ctx.fillStyle = fg;
    ctx.font = 'bold 14px "Malgun Gothic", sans-serif';
    ctx.fillText(label, bx + bw * 0.5, sy + 13);
  }

  // 2F KB Kookmin Bank & Pod Lab signs
  const y2 = 5 * floorH + 4;
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(140, y2, 160, 30);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px "Malgun Gothic", sans-serif';
  ctx.fillText('Pod Lab 2F', 220, y2 + 15);

  ctx.fillStyle = '#33291f';
  ctx.fillRect(390, y2, 260, 30);
  ctx.fillStyle = '#facc15';
  ctx.fillText('KB국민은행  송도지점', 520, y2 + 15);

  // 1F Street storefront signs (verified Roadview)
  const y1 = 6 * floorH + 4;
  for (const [sx, sw, label, bg, fg] of [
    [10, 120, '롯데리아', '#b91c1c', '#ffffff'],
    [140, 120, '동물병원', '#15803d', '#ffffff'],
    [270, 115, 'SUBWAY', '#047857', '#fde047'],
    [395, 130, 'KB국민은행', '#292524', '#facc15'],
    [535, 115, '송도프라자', '#2563eb', '#ffffff'],
    [660, 120, 'CU 뉴송도', '#6d28d9', '#bef264'],
    [790, 115, '컴포즈커피', '#eab308', '#18181b'],
    [912, 102, '백년한우', '#dc2626', '#ffffff'],
  ]) {
    ctx.fillStyle = bg;
    ctx.fillRect(sx, y1, sw, 30);
    ctx.fillStyle = fg;
    ctx.font = 'bold 13px "Malgun Gothic", sans-serif';
    ctx.fillText(label, sx + sw * 0.5, y1 + 15);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  if (variant === 'warm') plazaWarmTexCache = tex;
  else plazaMainTexCache = tex;
  return tex;
}

/**
 * With Frisante 2F curved commercial podium (1F-2F, 0~8.6m):
 * - 1F: HYUNDAI Bluehands (north curve), 제이콥스베이커리, 제주돈가돈, 대부도, 임시정부, entrance portal
 * - 2F: Continuous mint-teal reflective ribbon glazing + silver louver vents + cool-gray aluminum panels
 */
function createFrisantePodiumTexture() {
  if (frisantePodiumTexCache) return frisantePodiumTexCache;

  const wPx = 1024;
  const hPx = 256;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Cool light-gray aluminum composite cladding
  ctx.fillStyle = '#cfd5dc';
  ctx.fillRect(0, 0, wPx, hPx);

  // Dark upper cornice trim under 3F sky-garden pergola
  ctx.fillStyle = '#2b3138';
  ctx.fillRect(0, 0, wPx, 16);

  // 2F continuous mint-teal curtain-wall ribbon + vertical louver vents
  const bays = 8;
  const bayW = wPx / bays;
  for (let b = 0; b < bays; b += 1) {
    const bx = b * bayW;
    ctx.fillStyle = '#629896';
    ctx.fillRect(bx + 3, 22, bayW - 6, 98);
    ctx.fillStyle = 'rgba(220, 248, 248, 0.25)';
    ctx.fillRect(bx + 8, 28, (bayW - 16) * 0.45, 58);

    // Silver metallic louver vent panel in each 2F bay
    ctx.fillStyle = '#8b959e';
    ctx.fillRect(bx + bayW * 0.72, 26, bayW * 0.2, 90);
    ctx.fillStyle = '#475569';
    for (let ly = 32; ly < 110; ly += 6) {
      ctx.fillRect(bx + bayW * 0.73, ly, bayW * 0.18, 2);
    }
  }

  // Horizontal aluminum band separating 1F & 2F
  ctx.fillStyle = '#b4bcc5';
  ctx.fillRect(0, 122, wPx, 14);

  // 1F street storefronts
  for (let b = 0; b < bays; b += 1) {
    const bx = b * bayW;
    ctx.fillStyle = b === 0 || b === 1 ? '#d8d3c9' : '#26333f';
    ctx.fillRect(bx + 4, 142, bayW - 8, 110);
    if (b >= 2) {
      ctx.fillStyle = 'rgba(254, 240, 138, 0.2)';
      ctx.fillRect(bx + 10, 174, (bayW - 20) * 0.48, 70);
    } else {
      // HYUNDAI Bluehands glazed showroom bays
      ctx.fillStyle = '#334857';
      ctx.fillRect(bx + 10, 178, bayW - 20, 72);
    }
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const [sx, sw, label, bg, fg] of [
    [12, 232, 'HYUNDAI  Bluehands', '#cbd5e1', '#1e3a8a'],
    [260, 116, '참숯구이', '#334155', '#f8fafc'],
    [388, 118, '제주돈가돈', '#facc15', '#991b1b'],
    [516, 118, '제이콥스베이커리', '#18181b', '#f8fafc'],
    [644, 118, '대부도칼국수', '#0284c7', '#ffffff'],
    [772, 118, '임시정부', '#b91c1c', '#ffffff'],
    [900, 114, '부동산 · 카페', '#15803d', '#ffffff'],
  ]) {
    ctx.fillStyle = bg;
    ctx.fillRect(sx, 140, sw, 28);
    ctx.fillStyle = fg;
    ctx.font = 'bold 13px "Malgun Gothic", sans-serif';
    ctx.fillText(label, sx + sw * 0.5, 154);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  frisantePodiumTexCache = tex;
  return tex;
}

/**
 * With Frisante 17F upper tower (3F-17F, 8.6m~55.0m):
 * - Sleek cool light-gray / silver-white panel grid (#dde2e7)
 * - Slate-gray/blue stairwell core vertical bands (#627282)
 * - Mint-teal reflective curtain-wall glazing (#4a7d8a)
 * - Top PRISANTE circular crest + vertical blue lettering
 */
function createFrisanteTowerTexture() {
  if (frisanteTowerTexCache) return frisanteTowerTexCache;

  const wPx = 512;
  const hPx = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#dde2e7';
  ctx.fillRect(0, 0, wPx, hPx);

  const floors = 15; // 3F..17F above 2F podium
  const floorH = hPx / floors;

  // Slate-gray stairwell / corner accent vertical bands
  ctx.fillStyle = '#637384';
  ctx.fillRect(0, 0, 26, hPx);
  ctx.fillRect(wPx - 46, 0, 46, hPx);

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    // Horizontal panel joint & spandrel
    ctx.fillStyle = '#cfd6de';
    ctx.fillRect(0, y, wPx, floorH * 0.22);
    ctx.fillStyle = 'rgba(71, 85, 105, 0.22)';
    ctx.fillRect(0, y, wPx, 2);

    // 4 main apartment/officetel glass bays
    const bayAreaW = wPx - 86;
    const bayW = bayAreaW / 4;
    for (let b = 0; b < 4; b += 1) {
      const bx = 34 + b * bayW;
      ctx.fillStyle = '#4a7d8a';
      ctx.fillRect(bx + 4, y + floorH * 0.24, bayW - 8, floorH * 0.68);
      ctx.fillStyle = 'rgba(205, 240, 248, 0.24)';
      ctx.fillRect(bx + 7, y + floorH * 0.27, (bayW - 14) * 0.45, floorH * 0.42);
      ctx.fillStyle = '#2d3b48';
      ctx.fillRect(bx + bayW * 0.5 - 1.5, y + floorH * 0.24, 3, floorH * 0.68);
    }

    // Small twin stairwell windows inside right slate vertical band
    ctx.fillStyle = '#3c5260';
    ctx.fillRect(wPx - 36, y + floorH * 0.28, 12, floorH * 0.5);
    ctx.fillRect(wPx - 20, y + floorH * 0.28, 12, floorH * 0.5);
  }

  // Top blue PRISANTE emblem on upper facade
  ctx.fillStyle = '#1e4e8c';
  ctx.beginPath();
  ctx.arc(wPx * 0.5, 26, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('P', wPx * 0.5, 26);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  frisanteTowerTexCache = tex;
  return tex;
}

function getAAA009PromenadeTexture() {
  if (aaa009PromenadeTexCache) return aaa009PromenadeTexCache;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c5c7ca';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    for (let x = 0; x < 256; x += 16) {
      if (((x + y) / 16) % 2 === 0) {
        ctx.fillStyle = '#aeb3ba';
        ctx.fillRect(x, y, 16, 16);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 3);
  aaa009PromenadeTexCache = tex;
  return tex;
}

function getAAA009ParkingTexture() {
  if (aaa009ParkingTexCache) return aaa009ParkingTexCache;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#40464f';
  ctx.fillRect(0, 0, 512, 512);

  // Parking bay columns left & right with central driveway aisle
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.85)';
  ctx.lineWidth = 3;
  for (const [x0, x1] of [
    [16, 140],
    [372, 496],
  ]) {
    ctx.strokeRect(x0, 24, x1 - x0, 464);
    for (let y = 24; y <= 488; y += 42) {
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x1, y);
      ctx.stroke();
    }
  }
  // Accessible blue stall & green EV charging bay
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(20, 68, 116, 40);
  ctx.fillStyle = '#15803d';
  ctx.fillRect(376, 404, 116, 40);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 16px "Malgun Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EV', 434, 430);

  // Yellow center dashed aisle marking
  ctx.fillStyle = '#f59e0b';
  for (let y = 30; y < 480; y += 44) {
    ctx.fillRect(254, y, 4, 22);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  aaa009ParkingTexCache = tex;
  return tex;
}

function getAAA009AlleyTexture() {
  if (aaa009AlleyTexCache) return aaa009AlleyTexCache;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#9ea4ad';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.25)';
  ctx.lineWidth = 2;
  for (let y = 0; y <= 256; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 6);
  aaa009AlleyTexCache = tex;
  return tex;
}

function buildExtrudedVolume(pts, yBottom, yTop, wallMat, roofHex, name, tileSpan = 34) {
  const g = new THREE.Group();
  g.name = name;

  const pos = [];
  const uvs = [];
  const idx = [];
  let vOff = 0;
  let dist = 0;

  for (let i = 0; i < pts.length - 1; i += 1) {
    const a = pts[i];
    const b = pts[i + 1];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len < 0.25) continue;
    const u0 = dist / tileSpan;
    dist += len;
    const u1 = dist / tileSpan;

    pos.push(a.x, yBottom, a.z, b.x, yBottom, b.z, b.x, yTop, b.z, a.x, yTop, a.z);
    uvs.push(u0, 0, u1, 0, u1, 1, u0, 1);
    idx.push(vOff, vOff + 1, vOff + 2, vOff, vOff + 2, vOff + 3);
    vOff += 4;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const walls = new THREE.Mesh(geo, wallMat);
  walls.castShadow = true;
  walls.receiveShadow = true;
  g.add(walls);

  const shape = new THREE.Shape();
  pts.forEach((p, i) => {
    if (i === 0) shape.moveTo(p.x, -p.z);
    else shape.lineTo(p.x, -p.z);
  });
  shape.closePath();

  const roof = new THREE.Mesh(
    new THREE.ShapeGeometry(shape),
    new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.86 }),
  );
  roof.rotation.x = -Math.PI / 2;
  roof.position.y = yTop + 0.04;
  roof.receiveShadow = true;
  g.add(roof);

  return g;
}

/**
 * Builds custom AAA009 buildings from their exact OSM footprints & Skyview/Roadview details:
 * - 송도프라자 (way/316577041, 신송로 122, 7F commercial building)
 * - 위드 프리상뜨 주상복합 (way/372689791, 신송로118번길 9, 2F curved podium + 3F sky garden + 17F tower)
 */
export function buildAAA009BuildingFromFootprint(pts, cx, cz, wayId, pLocal, parcelLocalToWorld) {
  const isFrisante = wayId === 372689791 || pLocal.x >= 267;

  const wOrigin = parcelLocalToWorld(0, 0);
  const wPlusX = parcelLocalToWorld(10, 0);
  const parcelYaw = Math.atan2(-(wPlusX.z - wOrigin.z), wPlusX.x - wOrigin.x);

  const addLocalBox = (targetGroup, lx, lz, w, d, h, y, mat, yawDeg = 0) => {
    const wp = parcelLocalToWorld(lx, lz);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(wp.x, y, wp.z);
    m.rotation.y = parcelYaw + (yawDeg * Math.PI) / 180;
    m.castShadow = true;
    m.receiveShadow = true;
    targetGroup.add(m);
    return m;
  };

  if (!isFrisante) {
    // 1. 송도프라자 (7F, 25.2m)
    const wallH = 25.2;
    const wallMat = new THREE.MeshStandardMaterial({
      map: createSongdoPlazaFacadeTexture('main'),
      roughness: 0.56,
      metalness: 0.16,
      side: THREE.DoubleSide,
    });
    const g = buildExtrudedVolume(pts, 0, wallH, wallMat, '#c9c5bc', 'OsmAAA009-송도프라자', 38);

    // Warm beige-taupe east end wing cladding accent (예수사랑교회 / 백년한우 bay)
    const warmMat = new THREE.MeshStandardMaterial({
      map: createSongdoPlazaFacadeTexture('warm'),
      roughness: 0.62,
      metalness: 0.12,
    });
    addLocalBox(g, 255.0, -116.8, 17.2, 15.2, wallH - 0.1, wallH * 0.5, warmMat);

    // Stepped rooftop cornice parapet, penthouse & skylight (Skyview verified)
    const parapetMat = new THREE.MeshStandardMaterial({ color: '#dce0e5', roughness: 0.78 });
    const phMat = new THREE.MeshStandardMaterial({ color: '#d0d4da', roughness: 0.76 });
    const glassMat = new THREE.MeshStandardMaterial({ color: '#3b6578', roughness: 0.25, metalness: 0.35 });
    const hvacMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.6 });

    addLocalBox(g, 223.8, -140.0, 2.2, 58.0, 1.4, wallH + 0.7, parapetMat);
    addLocalBox(g, 241.5, -110.8, 41.0, 2.2, 1.4, wallH + 0.7, parapetMat);
    addLocalBox(g, 234.0, -145.0, 12.0, 14.0, 3.2, wallH + 1.6, phMat);
    addLocalBox(g, 234.0, -127.0, 10.0, 9.0, 1.3, wallH + 0.65, glassMat);
    addLocalBox(g, 235.0, -162.0, 8.0, 6.0, 2.1, wallH + 1.05, hvacMat);
    addLocalBox(g, 254.0, -117.0, 8.5, 6.5, 2.4, wallH + 1.2, phMat);

    return { group: g, heightM: wallH, floors: 7, name: '송도프라자' };
  }

  // 2. 위드 프리상뜨 주상복합 (2F curved podium 8.6m + 3F sky garden + 17F upper tower 55.0m)
  const podiumH = 8.6;
  const towerH = 55.0;

  const podiumLocalPts = [
    [268.5, -107.5],
    [317.0, -107.5],
    [318.8, -124.0],
    [315.8, -142.0],
    [308.5, -154.5],
    [296.5, -163.8],
    [281.0, -166.8],
    [274.2, -158.0],
    [273.5, -136.0],
    [268.5, -126.0],
    [268.5, -107.5],
  ];
  const podiumWorldPts = podiumLocalPts.map(([px, pz]) => parcelLocalToWorld(px, pz));

  const podiumMat = new THREE.MeshStandardMaterial({
    map: createFrisantePodiumTexture(),
    roughness: 0.48,
    metalness: 0.22,
    side: THREE.DoubleSide,
  });
  const g = buildExtrudedVolume(
    podiumWorldPts,
    0,
    podiumH,
    podiumMat,
    '#5c7254',
    'OsmAAA009-위드 프리상뜨 주상복합',
    32,
  );

  // Monumental 2-story dark charcoal granite entrance portal on SE facade (Roadview verified)
  const charcoalMat = new THREE.MeshStandardMaterial({ color: '#272c33', roughness: 0.45, metalness: 0.2 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#d4af37', roughness: 0.35, metalness: 0.65 });
  const greenGlassMat = new THREE.MeshStandardMaterial({
    color: '#4c8c82',
    transparent: true,
    opacity: 0.72,
    roughness: 0.2,
    metalness: 0.3,
  });
  addLocalBox(g, 300.5, -107.3, 8.8, 1.4, podiumH + 0.5, (podiumH + 0.5) * 0.5, charcoalMat);
  addLocalBox(g, 300.5, -106.5, 2.2, 0.2, 1.0, podiumH - 0.8, goldMat);

  // North curved HYUNDAI Bluehands green-glass lobby enclosure
  addLocalBox(g, 276.2, -162.5, 6.2, 4.4, 4.2, 2.1, greenGlassMat, -20);

  // 3F Podium Rooftop Pergola Frame & Sky Garden Trees (follows exact podium perimeter)
  const pergolaMat = new THREE.MeshStandardMaterial({ color: '#252a30', roughness: 0.6, metalness: 0.35 });
  const insetPolyPts = podiumLocalPts.slice(0, -1).map(([px, pz]) => {
    const cxP = 294.0;
    const czP = -134.0;
    const dx = px - cxP;
    const dz = pz - czP;
    const d = Math.hypot(dx, dz) || 1;
    return [px - (dx / d) * 0.85, pz - (dz / d) * 0.85];
  });
  for (let i = 0; i < insetPolyPts.length; i += 1) {
    const [ax, az] = insetPolyPts[i];
    const [bx, bz] = insetPolyPts[(i + 1) % insetPolyPts.length];
    const segLen = Math.hypot(bx - ax, bz - az);
    if (segLen < 1.5) continue;
    const mx = (ax + bx) * 0.5;
    const mz = (az + bz) * 0.5;
    const segYawDeg = (-Math.atan2(bz - az, bx - ax) * 180) / Math.PI;
    addLocalBox(g, mx, mz, segLen, 0.48, 0.42, podiumH + 2.15, pergolaMat, segYawDeg);
    const posts = Math.max(1, Math.floor(segLen / 6.5));
    for (let k = 0; k <= posts; k += 1) {
      const t = k / posts;
      addLocalBox(g, ax + (bx - ax) * t, az + (bz - az) * t, 0.42, 0.42, 2.1, podiumH + 1.05, pergolaMat, segYawDeg);
    }
  }

  // Rooftop sky-garden trees & shrubs sitting on 3F podium terrace around tower base
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5b4636', roughness: 0.92 });
  const roofLeafMat = new THREE.MeshStandardMaterial({ color: '#3f733c', roughness: 0.85 });
  const roofPineMat = new THREE.MeshStandardMaterial({ color: '#295630', roughness: 0.86 });
  for (const [tx, tz, isPine, sc] of [
    [273, -114, true, 1.05],
    [279, -114, false, 0.95],
    [286, -114, false, 1.0],
    [293, -114, true, 1.1],
    [314, -122, false, 0.95],
    [313, -135, true, 1.05],
    [304, -152, false, 0.95],
    [293, -156, true, 1.1],
    [284, -155, false, 0.95],
    [280, -145, false, 1.0],
    [277, -121, true, 0.95],
  ]) {
    const wp = parcelLocalToWorld(tx, tz);
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14 * sc, 0.2 * sc, 1.7 * sc, 6),
      trunkMat,
    );
    trunk.position.set(wp.x, podiumH + 0.85 * sc, wp.z);
    trunk.castShadow = true;
    const crown = isPine
      ? new THREE.Mesh(new THREE.ConeGeometry(1.55 * sc, 3.2 * sc, 7), roofPineMat)
      : new THREE.Mesh(new THREE.DodecahedronGeometry(1.65 * sc, 1), roofLeafMat);
    crown.position.set(wp.x, podiumH + (isPine ? 2.9 : 2.5) * sc, wp.z);
    crown.castShadow = true;
    g.add(trunk, crown);
  }

  // 17F Upper Tower seated cleanly on top of 2F podium (8.6m -> 55.0m)
  const towerMat = new THREE.MeshStandardMaterial({
    map: createFrisanteTowerTexture(),
    roughness: 0.48,
    metalness: 0.22,
    side: THREE.DoubleSide,
  });
  const towerMesh = buildExtrudedVolume(
    pts,
    podiumH,
    towerH,
    towerMat,
    '#4a525c',
    'FrisanteTower17F',
    24,
  );
  g.add(towerMesh);

  // 17F rooftop parapet & 2-tier mechanical penthouse
  const towerParapetMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.72 });
  const towerPhMat = new THREE.MeshStandardMaterial({ color: '#cfd6de', roughness: 0.72 });
  addLocalBox(g, 300.5, -130.5, 11.5, 13.5, 3.4, towerH + 1.7, towerPhMat);
  addLocalBox(g, 287.5, -129.0, 9.0, 6.5, 2.2, towerH + 1.1, towerParapetMat);
  addLocalBox(g, 305.5, -118.5, 7.0, 7.5, 2.2, towerH + 1.1, towerParapetMat);

  return { group: g, heightM: towerH, floors: 17, name: '위드 프리상뜨 주상복합' };
}

/**
 * Builds Skyview & Roadview verified AAA009 streetscape, promenades, rear parking lot,
 * inter-building alley, CU purple parasols, curbside boxwood hedges, and street trees.
 */
export function buildAAA009Landscaping({
  blockPolygon,
  parcelLocalToWorld,
  buildingFootprints,
}) {
  const group = new THREE.Group();
  group.name = 'AAA009SongdoPlazaFrisanteLandscaping';

  const toWorld = (px, pz) => parcelLocalToWorld(px, pz);
  const wOrigin = toWorld(0, 0);
  const wPlusX = toWorld(10, 0);
  const parcelYaw = Math.atan2(-(wPlusX.z - wOrigin.z), wPlusX.x - wOrigin.x);

  const placeBox = (px, pz, w, d, h, y, mat, yawDeg = 0) => {
    const wp = toWorld(px, pz);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(wp.x, y, wp.z);
    m.rotation.y = parcelYaw + (yawDeg * Math.PI) / 180;
    m.castShadow = h > 0.25;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  // 1. Clipped AAA009 stone-gray block ground base inside road-enclosed polygon
  if (Array.isArray(blockPolygon) && blockPolygon.length >= 3) {
    const shape = new THREE.Shape();
    blockPolygon.forEach((p, i) => {
      if (i === 0) shape.moveTo(p.x, -p.z);
      else shape.lineTo(p.x, -p.z);
    });
    shape.closePath();

    const base = new THREE.Mesh(
      new THREE.ShapeGeometry(shape),
      new THREE.MeshStandardMaterial({
        color: '#888f98',
        roughness: 0.92,
        polygonOffset: true,
        polygonOffsetFactor: 2,
        polygonOffsetUnits: 2,
      }),
    );
    base.rotation.x = -Math.PI / 2;
    base.position.y = 0.026;
    base.receiveShadow = true;
    group.add(base);
  }

  const promenadeMat = new THREE.MeshStandardMaterial({
    map: getAAA009PromenadeTexture(),
    roughness: 0.88,
  });
  const parkingMat = new THREE.MeshStandardMaterial({
    map: getAAA009ParkingTexture(),
    roughness: 0.9,
  });
  const alleyMat = new THREE.MeshStandardMaterial({
    map: getAAA009AlleyTexture(),
    roughness: 0.88,
  });

  // 2. Wide granite-paved pedestrian promenades along 신송로 (W/N) & 신송로118번길 (SE)
  placeBox(216.2, -140.0, 9.5, 76.0, 0.07, 0.048, promenadeMat, 0);
  placeBox(268.0, -102.5, 108.0, 9.5, 0.07, 0.048, promenadeMat, 0);
  placeBox(246.0, -175.8, 64.0, 7.5, 0.07, 0.048, promenadeMat, 0);

  // 3. Narrow paved pedestrian/service alley between 송도프라자 & 위드프리상뜨 podium
  placeBox(266.1, -116.5, 4.4, 18.0, 0.07, 0.052, alleyMat, 0);

  // 4. 송도프라자 rear asphalt parking lot & underground parking garage portal (x=248..272, z=-170..-126)
  placeBox(259.5, -148.5, 22.0, 40.0, 0.07, 0.054, parkingMat, 0);

  const rampMat = new THREE.MeshStandardMaterial({ color: '#272c33', roughness: 0.92 });
  const portalMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.6 });
  const pSignMat = new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.5 });
  placeBox(262.0, -165.0, 6.2, 5.4, 0.08, 0.06, rampMat, 0);
  placeBox(262.0, -162.8, 6.6, 0.5, 2.7, 1.35, portalMat, 0);
  placeBox(262.0, -162.8, 1.4, 0.6, 0.8, 2.4, pSignMat, 0);

  // 5. NW 3-step granite plinth along 상무초밥 & SE CU purple parasols + wooden cafe deck (Roadview verified)
  const stepMat = new THREE.MeshStandardMaterial({ color: '#b8bec6', roughness: 0.82 });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#8a6240', roughness: 0.86 });
  const purpleAwnMat = new THREE.MeshStandardMaterial({ color: '#6d28d9', roughness: 0.7 });
  const bollardMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.55, roughness: 0.35 });

  placeBox(235.0, -172.3, 22.0, 2.4, 0.38, 0.2, stepMat, 0);
  placeBox(235.0, -106.5, 9.5, 3.2, 0.22, 0.14, woodMat, 0);
  placeBox(249.5, -108.5, 11.0, 1.8, 0.35, 3.2, purpleAwnMat, 0);

  for (const px of [246.5, 252.2]) {
    const wp = toWorld(px, -105.6);
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.07, 2.6, 6),
      bollardMat,
    );
    pole.position.set(wp.x, 1.3, wp.z);
    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(1.75, 0.75, 6),
      purpleAwnMat,
    );
    canopy.position.set(wp.x, 2.7, wp.z);
    canopy.castShadow = true;
    group.add(pole, canopy);
    placeBox(px, -105.6, 1.8, 1.2, 0.52, 0.28, woodMat, 0);
  }

  // 6. Street furniture: benches & bollards
  for (const [bx, bz] of [
    [224, -105],
    [276, -104],
    [294, -104],
    [310, -104],
    [217, -135],
    [217, -155],
  ]) {
    placeBox(bx, bz, 2.1, 0.68, 0.5, 0.27, woodMat, 0);
  }
  for (let x = 224; x <= 316; x += 14) {
    placeBox(x, -99.8, 0.15, 0.15, 0.85, 0.45, bollardMat, 0);
  }

  // 7. Curbside trimmed boxwood hedges (verified along 신송로 & 신송로118번길)
  const hedgeMat = new THREE.MeshStandardMaterial({ color: '#2f5e2c', roughness: 0.9 });
  for (let z = -168; z <= -112; z += 14) {
    placeBox(213.4, z, 1.2, 9.5, 0.72, 0.36, hedgeMat, 0);
  }
  for (let x = 226; x <= 312; x += 14) {
    placeBox(x, -99.2, 9.5, 1.2, 0.72, 0.36, hedgeMat, 0);
  }

  // 8. Street trees along SW, SE & curved N/NE 신송로 perimeter (filtered clear of buildings & podium)
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5f4634', roughness: 0.92 });
  const pineMat = new THREE.MeshStandardMaterial({ color: '#2f5b34', roughness: 0.86 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#457640', roughness: 0.86 });

  const isInsideBuilding = (wx, wz) => {
    for (const poly of buildingFootprints || []) {
      if (pointInPolyXZ(wx, wz, poly)) return true;
    }
    return false;
  };

  const rand = seededRand(9009);
  const hasPoly = Array.isArray(blockPolygon) && blockPolygon.length >= 3;
  const addTree = (px, pz, isPine = false, scale = 1) => {
    const wp = toWorld(px, pz);
    if (isInsideBuilding(wp.x, wp.z)) return;
    if (hasPoly && !pointInPolyXZ(wp.x, wp.z, blockPolygon)) return;
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16 * scale, 0.23 * scale, 2.3 * scale, 6),
      trunkMat,
    );
    trunk.position.set(wp.x, 1.15 * scale, wp.z);
    trunk.castShadow = true;
    const crown = isPine
      ? new THREE.Mesh(new THREE.ConeGeometry(1.65 * scale, 3.2 * scale, 7), pineMat)
      : new THREE.Mesh(new THREE.DodecahedronGeometry(1.75 * scale, 1), leafMat);
    crown.position.set(wp.x, (isPine ? 3.5 : 3.2) * scale, wp.z);
    crown.castShadow = true;
    group.add(trunk, crown);
  };

  for (let z = -170; z <= -110; z += 15) {
    addTree(214.2, z, rand() > 0.72, 0.94 + rand() * 0.18);
  }
  for (let x = 222; x <= 316; x += 15) {
    addTree(x, -100.4, rand() > 0.7, 0.94 + rand() * 0.18);
  }
  for (const [tx, tz] of [
    [226, -177],
    [242, -177],
    [268, -175],
    [286, -171],
    [303, -162],
    [317, -148],
    [321, -128],
    [321, -110],
  ]) {
    addTree(tx, tz, rand() > 0.65, 0.96 + rand() * 0.16);
  }

  return group;
}
