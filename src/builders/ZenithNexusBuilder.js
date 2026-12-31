import * as THREE from 'three';

const aaa028TexCache = new Map();
let aaa028PromenadeTexCache = null;
let aaa028PlazaTexCache = null;
let aaa028ParkingTexCache = null;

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

function ensureOutwardWindingXZ(pts) {
  if (!Array.isArray(pts) || pts.length < 3) return pts;
  const open =
    pts.length > 3 && Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].z - pts[pts.length - 1].z) < 0.05
      ? pts.slice(0, -1)
      : pts.slice();

  let twiceArea = 0;
  for (let i = 0; i < open.length; i += 1) {
    const a = open[i];
    const b = open[(i + 1) % open.length];
    twiceArea += a.x * b.z - b.x * a.z;
  }
  if (twiceArea > 0) open.reverse();
  open.push(open[0]);
  return open;
}

function insetPolygonXZ(pts, insetM = 0.9) {
  const open =
    pts.length > 3 && Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].z - pts[pts.length - 1].z) < 0.05
      ? pts.slice(0, -1)
      : pts.slice();
  let cx = 0;
  let cz = 0;
  for (const p of open) {
    cx += p.x;
    cz += p.z;
  }
  cx /= open.length;
  cz /= open.length;

  const res = open.map((p) => {
    const dx = p.x - cx;
    const dz = p.z - cz;
    const len = Math.hypot(dx, dz) || 1;
    const scale = Math.max(0.45, (len - insetM) / len);
    return { x: cx + dx * scale, z: cz + dz * scale };
  });
  res.push(res[0]);
  return res;
}

function drawSign(ctx, x, y, w, h, bg, fg, text, fontSize = 16) {
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fg;
  ctx.font = `bold ${fontSize}px "Malgun Gothic", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w * 0.5, y + h * 0.5, w - 10);
}

/**
 * 2025/2026 Kakao Skyview & Roadview verified specs for AAA028:
 * - zenith: 더 제니스 (THE ZENITH, 신송로 154, 송도동 20-20·21, 10F, way/1533534901)
 * - nexus: 송도넥서스 / 더 넥서스 (THE NEXUS, 신송로 160, 송도동 20-17, 9F, way/776675783)
 * - adenium: 아데니움플라자 (신송로 164, 송도동 20-18, 8F, way/700635104)
 * - dodam: 도담프라자 (신송로170번길 10, 송도동 20-15·16, 8F, infill behind 아데니움/넥서스)
 */
const AAA028_SPECS = {
  zenith: {
    name: '더 제니스 (THE ZENITH)',
    floors: 10,
    podiumH: 17.5,
    wallH: 45.5,
    roofHex: '#d5d9df',
  },
  nexus: {
    name: '송도넥서스 (THE NEXUS)',
    floors: 9,
    podiumH: 16.5,
    wallH: 39.5,
    roofHex: '#c8cdd4',
  },
  adenium: {
    name: '아데니움플라자',
    floors: 8,
    wallH: 33.8,
    roofHex: '#2ca9ad', // Skyview-verified bright turquoise/teal waterproof roof membrane
  },
  dodam: {
    name: '도담프라자',
    floors: 8,
    wallH: 33.2,
    roofHex: '#d2d7de',
  },
};

function createZenithPodiumTexture() {
  const key = 'zenith-podium';
  if (aaa028TexCache.has(key)) return aaa028TexCache.get(key);

  const wPx = 1024;
  const hPx = 512;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Beige/light-gray stone grid frame
  ctx.fillStyle = '#d6d2c9';
  ctx.fillRect(0, 0, wPx, hPx);

  const floors = 4; // 1F..4F
  const floorH = hPx / floors;
  const bays = 8;
  const bayW = wPx / bays;

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      ctx.fillStyle = f === 3 ? '#203240' : '#2a4b60';
      ctx.fillRect(bx + 7, y + floorH * 0.25, bayW - 14, floorH * 0.68);
      ctx.fillStyle = f === 3 ? 'rgba(254, 240, 138, 0.22)' : 'rgba(186, 228, 248, 0.24)';
      ctx.fillRect(bx + 11, y + floorH * 0.29, (bayW - 22) * 0.46, floorH * 0.52);
    }
  }

  // 4F signature purple horizontal band (JY 자양한방병원)
  ctx.fillStyle = '#6d28d9';
  ctx.fillRect(0, 2, wPx, 30);
  drawSign(ctx, 20, 4, 520, 26, '#5b21b6', '#ffffff', 'JY 자양한방병원  4F', 17);
  drawSign(ctx, 560, 4, 440, 26, '#1e293b', '#fde047', 'TRACKMAN  트랙맨 송도', 16);

  // 3F: 강철수학 · 송도탑영어학원 · 에이닷
  drawSign(ctx, 20, floorH + 4, 470, 28, '#1e3a8a', '#ffffff', '강철수학 · 송도탑영어학원 3F', 16);
  drawSign(ctx, 514, floorH + 4, 490, 28, '#0f766e', '#ffffff', '에이닷 영어학원 · 투유치과의원', 16);

  // 2F: 더하노이풋앤바디 · 제이엠의원 · 필라테스 · 토템수학
  drawSign(ctx, 20, floorH * 2 + 4, 470, 28, '#334155', '#f8fafc', '제이엠의원 · 더하노이풋앤바디 2F', 16);
  drawSign(ctx, 514, floorH * 2 + 4, 490, 28, '#7c2d12', '#fef3c7', '회전초밥 · 필라테스 · 토템수학', 16);

  // 1F: 포메인 · COMPOSE COFFEE · 크리스피크림도넛 · 오렌즈 · GOPIZZA · GS25 · 신선설농탕
  const y1 = floorH * 3;
  drawSign(ctx, 8, y1 + 4, 155, 28, '#18181b', '#f8fafc', '포메인 PHOMEIN', 13);
  drawSign(ctx, 170, y1 + 4, 165, 28, '#eab308', '#18181b', 'COMPOSE COFFEE', 13);
  drawSign(ctx, 342, y1 + 4, 175, 28, '#15803d', '#ffffff', '크리스피크림도넛', 13);
  drawSign(ctx, 524, y1 + 4, 150, 28, '#1e293b', '#e2e8f0', '오렌즈 · 장왕돈까스', 13);
  drawSign(ctx, 682, y1 + 4, 160, 28, '#dc2626', '#fef08a', 'GOPIZZA · TakeOut', 13);
  drawSign(ctx, 850, y1 + 4, 164, 28, '#0284c7', '#ffffff', 'GS25 · 신선설농탕', 13);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa028TexCache.set(key, tex);
  return tex;
}

function createZenithTowerTexture() {
  const key = 'zenith-tower';
  if (aaa028TexCache.has(key)) return aaa028TexCache.get(key);

  const wPx = 1024;
  const hPx = 768;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Off-white / light-beige horizontal spandrel bands + dark blue-gray ribbon windows
  ctx.fillStyle = '#e6e2d9';
  ctx.fillRect(0, 0, wPx, hPx);

  const floors = 6; // 5F..10F
  const floorH = hPx / floors;
  const bays = 8;
  const bayW = wPx / bays;

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    // Off-white spandrel band
    ctx.fillStyle = f === 0 ? '#dbd6cc' : '#eae6de';
    ctx.fillRect(0, y, wPx, floorH * 0.3);

    // Dark blue-gray ribbon glass
    ctx.fillStyle = '#24455b';
    ctx.fillRect(0, y + floorH * 0.3, wPx, floorH * 0.64);
    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      ctx.fillStyle = (f + b) % 3 === 0 ? '#31627a' : '#264d63';
      ctx.fillRect(bx + 4, y + floorH * 0.32, bayW - 8, floorH * 0.58);
      ctx.fillStyle = 'rgba(182, 228, 248, 0.24)';
      ctx.fillRect(bx + 8, y + floorH * 0.35, (bayW - 16) * 0.46, floorH * 0.46);
      ctx.fillStyle = '#18242e';
      ctx.fillRect(bx, y + floorH * 0.3, 4, floorH * 0.64);
    }
  }

  // Subtle ZENITH rooftop lettering & verified academy signs
  drawSign(ctx, 362, 6, 300, 28, '#1e293b', '#f8fafc', 'THE ZENITH  더 제니스', 17);
  drawSign(ctx, 140, floorH * 0.35, 340, 28, 'rgba(15, 23, 42, 0.78)', '#fde047', '잇올스파르타 10F · 외대어학원 9F', 15);
  drawSign(ctx, 540, floorH * 2.35, 360, 28, 'rgba(30, 58, 138, 0.78)', '#ffffff', '줄리킴영어 · 트윈클어학원', 15);
  drawSign(ctx, 180, floorH * 3.35, 360, 28, 'rgba(15, 118, 110, 0.78)', '#ffffff', '플랜에이스터디카페 7F · 하늘수학', 15);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa028TexCache.set(key, tex);
  return tex;
}

function createNexusFacadeTexture() {
  const key = 'nexus-facade';
  if (aaa028TexCache.has(key)) return aaa028TexCache.get(key);

  const wPx = 1024;
  const hPx = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Dark charcoal/black aluminum grid curtain wall
  ctx.fillStyle = '#1f262e';
  ctx.fillRect(0, 0, wPx, hPx);

  const floors = 9;
  const floorH = hPx / floors;
  const bays = 8;
  const bayW = wPx / bays;

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      ctx.fillStyle = (f + b) % 3 === 0 ? '#2b475c' : '#213647';
      ctx.fillRect(bx + 6, y + 10, bayW - 12, floorH - 20);
      ctx.fillStyle = 'rgba(164, 214, 240, 0.2)';
      ctx.fillRect(bx + 10, y + 14, (bayW - 20) * 0.45, floorH - 30);
    }
  }

  // Top 9F white NEXUS logo parapet
  drawSign(ctx, 30, 12, 260, 42, '#111827', '#f8fafc', 'THE NEXUS', 24);
  drawSign(ctx, 320, floorH * 2.1, 380, 32, 'rgba(30, 41, 59, 0.85)', '#fde047', '베러스아카데미 · 올패스영어', 16);

  // Signature 4F orange/amber horizontal signage band
  const y4 = floorH * 5;
  ctx.fillStyle = '#ea580c';
  ctx.fillRect(0, y4, wPx, 36);
  drawSign(ctx, 40, y4 + 3, 460, 30, '#c2410c', '#ffffff', '송도넥서스 · 씨큐브코딩 · 에이프릴어학원', 16);
  drawSign(ctx, 520, y4 + 3, 460, 30, '#9a3412', '#fef3c7', '노아한의원 · 서울바른치과교정과', 16);

  // 1F street storefronts (red corner DOLL HOUSE, 최고당돈가스, 샤브온당, KIMS 레시피)
  const y1 = floorH * 8;
  drawSign(ctx, 10, y1 + 4, 240, 30, '#dc2626', '#ffffff', 'DOLL HOUSE 돌하우스', 15);
  drawSign(ctx, 262, y1 + 4, 240, 30, '#b45309', '#fef3c7', '최고당돈가스 1F', 15);
  drawSign(ctx, 514, y1 + 4, 240, 30, '#15803d', '#ffffff', '샤브온당 송도점', 15);
  drawSign(ctx, 766, y1 + 4, 248, 30, '#1e293b', '#fde047', 'KIMS 레시피 킴스레시피', 15);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa028TexCache.set(key, tex);
  return tex;
}

function createAdeniumFacadeTexture() {
  const key = 'adenium-facade';
  if (aaa028TexCache.has(key)) return aaa028TexCache.get(key);

  const wPx = 1024;
  const hPx = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Light gray/off-white composite cladding
  ctx.fillStyle = '#dfe3e8';
  ctx.fillRect(0, 0, wPx, hPx);

  const floors = 8;
  const floorH = hPx / floors;
  const bays = 8;
  const bayW = wPx / bays;

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    // 8F dark gray top spandrel
    if (f === 0) {
      ctx.fillStyle = '#3f4752';
      ctx.fillRect(0, y, wPx, floorH);
    }
    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      ctx.fillStyle = f === 7 ? '#222a33' : '#2d4d61';
      ctx.fillRect(bx + 8, y + floorH * 0.28, bayW - 16, floorH * 0.6);
      ctx.fillStyle = 'rgba(186, 228, 248, 0.24)';
      ctx.fillRect(bx + 12, y + floorH * 0.32, (bayW - 24) * 0.45, floorH * 0.46);
    }
  }

  // Prominent verified wrap-around academy/clinic bands
  drawSign(ctx, 20, 6, 460, 30, '#1e293b', '#f8fafc', 'PK독학재수 · 아데니움플라자 8F', 16);
  // 7F blue band: 청담어학원
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, floorH + 2, wPx, 34);
  drawSign(ctx, 40, floorH + 4, 944, 30, '#1e40af', '#ffffff', '청담어학원  ·  청담입시관  7F', 17);
  // 6F 쿨키즈 스포츠
  drawSign(ctx, 40, floorH * 2 + 4, 440, 30, '#0284c7', '#ffffff', '쿨키즈 스포츠 6F', 16);
  // 5F 소통부부한의원
  drawSign(ctx, 510, floorH * 3 + 4, 470, 30, '#0f766e', '#ffffff', '소통부부한의원 송도 501호', 16);
  // 4F bright red wrap-around band: DYB 최선어학원
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, floorH * 4 + 2, wPx, 36);
  drawSign(ctx, 40, floorH * 4 + 4, 944, 32, '#b91c1c', '#ffffff', 'DYB 최선어학원  4F', 18);
  // 2F-3F 대치스터디브릭스 · 윤용준수능국어
  drawSign(ctx, 20, floorH * 5 + 4, 480, 30, '#334155', '#fde047', '대치스터디브릭스 · 윤용준수능국어 3F', 16);
  drawSign(ctx, 520, floorH * 6 + 4, 480, 30, '#1e3a8a', '#ffffff', 'PK독학재수 송도관 2F', 16);

  // 1F colorful awnings (항품쌀국수, 휴대폰성지, 세나가죽, 세븐일레븐)
  const y1 = floorH * 7;
  drawSign(ctx, 10, y1 + 4, 235, 32, '#1f2937', '#f8fafc', '항품쌀국수 · 회마실', 15);
  drawSign(ctx, 258, y1 + 4, 235, 32, '#eab308', '#dc2626', '휴대폰성지 특가', 15);
  drawSign(ctx, 506, y1 + 4, 240, 32, '#166534', '#fef3c7', '세나가죽 · 서울예오다', 15);
  drawSign(ctx, 758, y1 + 4, 256, 32, '#15803d', '#ffffff', '7-ELEVEN 세븐일레븐', 15);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa028TexCache.set(key, tex);
  return tex;
}

function createDodamFacadeTexture() {
  const key = 'dodam-facade';
  if (aaa028TexCache.has(key)) return aaa028TexCache.get(key);

  const wPx = 1024;
  const hPx = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Cream/off-white stone grid framing sky-blue reflective glass curtain wall
  ctx.fillStyle = '#e8e3d8';
  ctx.fillRect(0, 0, wPx, hPx);

  const floors = 8;
  const floorH = hPx / floors;
  const bays = 8;
  const bayW = wPx / bays;

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    const is1F = f === floors - 1;
    if (is1F) {
      // Dark charcoal granite 1F piloti colonnade
      ctx.fillStyle = '#2e333b';
      ctx.fillRect(0, y, wPx, floorH);
    }
    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      ctx.fillStyle = is1F ? '#1d2b36' : (f + b) % 2 === 0 ? '#3e7796' : '#316582';
      ctx.fillRect(bx + 8, y + floorH * 0.16, bayW - 16, floorH * 0.72);
      ctx.fillStyle = 'rgba(200, 236, 252, 0.28)';
      ctx.fillRect(bx + 12, y + floorH * 0.2, (bayW - 24) * 0.48, floorH * 0.56);
    }
  }

  // Verified tenants
  drawSign(ctx, 40, floorH * 2 + 4, 480, 32, '#1e3a8a', '#ffffff', '이재식국어학원 송도  6F', 17);
  drawSign(ctx, 520, floorH * 4 + 4, 460, 34, '#b45309', '#fef08a', 'FRIENDS SCREEN 프렌즈스크린 4F', 16);
  drawSign(ctx, 520, floorH * 5 + 4, 460, 32, '#6d28d9', '#ffffff', 'FRIENDS ACADEMY 3F', 16);
  drawSign(ctx, 180, floorH * 7 + 6, 664, 30, '#b91c1c', '#ffffff', '도담프라자  DODAM PLAZA  ·  1F~8F', 16);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa028TexCache.set(key, tex);
  return tex;
}

function getAAA028PromenadeTexture() {
  if (aaa028PromenadeTexCache) return aaa028PromenadeTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#bcc2c9';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#8b929b';
  ctx.fillRect(0, 118, 256, 20);
  ctx.strokeStyle = 'rgba(55, 65, 81, 0.24)';
  ctx.lineWidth = 2;
  for (let p = 0; p <= 256; p += 32) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 256);
    ctx.moveTo(0, p);
    ctx.lineTo(256, p);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 2);
  aaa028PromenadeTexCache = tex;
  return tex;
}

function getAAA028PlazaTexture() {
  if (aaa028PlazaTexCache) return aaa028PlazaTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#c9c2b6';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.24)';
  ctx.lineWidth = 2;
  for (let p = 0; p <= 256; p += 24) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 256);
    ctx.moveTo(0, p);
    ctx.lineTo(256, p);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 2);
  aaa028PlazaTexCache = tex;
  return tex;
}

function getAAA028ParkingTexture() {
  if (aaa028ParkingTexCache) return aaa028ParkingTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#3a4048';
  ctx.fillRect(0, 0, 512, 512);
  // 4 parking aisles with crisp white stalls
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.84)';
  ctx.lineWidth = 3;
  for (let row = 0; row < 2; row += 1) {
    const yBase = row * 256;
    for (let x = 24; x <= 488; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, yBase + 16);
      ctx.lineTo(x, yBase + 86);
      ctx.moveTo(x, yBase + 170);
      ctx.lineTo(x, yBase + 240);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.78)';
    ctx.setLineDash([14, 12]);
    ctx.beginPath();
    ctx.moveTo(16, yBase + 128);
    ctx.lineTo(496, yBase + 128);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.84)';
  }
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 26px "Malgun Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('P  송도 공영주차장', 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  aaa028ParkingTexCache = tex;
  return tex;
}

function buildExtrudedVolume(pts, yMin, yMax, wallMat, roofHex, name, tileSpanM = 28) {
  const g = new THREE.Group();
  g.name = name;
  const cleanPts = ensureOutwardWindingXZ(pts);

  const pos = [];
  const uvs = [];
  const idx = [];
  let v = 0;
  let s = 0;

  for (let i = 0; i < cleanPts.length - 1; i += 1) {
    const p0 = cleanPts[i];
    const p1 = cleanPts[i + 1];
    const segLen = Math.hypot(p1.x - p0.x, p1.z - p0.z);
    if (segLen < 0.2) continue;

    const u0 = s / tileSpanM;
    s += segLen;
    const u1 = s / tileSpanM;
    pos.push(p0.x, yMin, p0.z, p1.x, yMin, p1.z, p1.x, yMax, p1.z, p0.x, yMax, p0.z);
    uvs.push(u0, 0, u1, 0, u1, 1, u0, 1);
    idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
    v += 4;
  }

  if (pos.length > 0) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, wallMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
  }

  if (roofHex) {
    const shape = new THREE.Shape();
    cleanPts.forEach((p, i) => {
      if (i === 0) shape.moveTo(p.x, -p.z);
      else shape.lineTo(p.x, -p.z);
    });
    shape.closePath();

    const roof = new THREE.Mesh(
      new THREE.ShapeGeometry(shape),
      new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.86 }),
    );
    roof.rotation.x = -Math.PI / 2;
    roof.position.y = yMax + 0.04;
    roof.receiveShadow = true;
    g.add(roof);
  }

  return g;
}

function resolveAAA028Kind(wayId, pLocal) {
  if (wayId === 1533534901) return 'zenith';
  if (wayId === 776675783) return 'nexus';
  if (wayId === 700635104) return 'adenium';
  if (pLocal.z > -490) return 'zenith';
  if (pLocal.z > -526) return 'nexus';
  return 'adenium';
}

/**
 * Builds custom AAA028 buildings from their exact OSM footprints & 2025/2026 Roadview/Skyview details:
 * - 더 제니스 (way/1533534901, 신송로 154, 10F)
 * - 송도넥서스 / 더 넥서스 (way/776675783, 신송로 160, 9F)
 * - 아데니움플라자 (way/700635104, 신송로 164, 8F)
 */
export function buildAAA028BuildingFromFootprint(pts, cx, cz, wayId, pLocal, parcelLocalToWorld) {
  const kind = resolveAAA028Kind(wayId, pLocal);
  const spec = AAA028_SPECS[kind];
  const group = new THREE.Group();
  group.name = `OsmAAA028-${spec.name}`;

  const wOrigin = parcelLocalToWorld(0, 0);
  const wPlusX = parcelLocalToWorld(10, 0);
  const parcelYaw = Math.atan2(-(wPlusX.z - wOrigin.z), wPlusX.x - wOrigin.x);

  const addLocalBox = (lx, lz, w, d, h, y, mat) => {
    const wp = parcelLocalToWorld(lx, lz);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(wp.x, y, wp.z);
    m.rotation.y = parcelYaw;
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  const parapetMat = new THREE.MeshStandardMaterial({ color: '#e2e5ea', roughness: 0.78 });
  const hvacMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.65 });
  const phMat = new THREE.MeshStandardMaterial({ color: '#c8cfd6', roughness: 0.76 });
  const roofGardenMat = new THREE.MeshStandardMaterial({ color: '#4c7b43', roughness: 0.9 });

  if (kind === 'zenith') {
    // 1F-4F beige stone grid podium + signature 4F purple 자양한방병원 band
    const podiumMat = new THREE.MeshStandardMaterial({
      map: createZenithPodiumTexture(),
      roughness: 0.56,
      side: THREE.DoubleSide,
    });
    const towerMat = new THREE.MeshStandardMaterial({
      map: createZenithTowerTexture(),
      roughness: 0.34,
      metalness: 0.28,
      side: THREE.DoubleSide,
    });

    group.add(
      buildExtrudedVolume(pts, 0, spec.podiumH, podiumMat, '#c5c9cf', `${spec.name}-Podium`, 30),
    );
    // Inset slightly on 5F-10F tower to represent the architectural 5F recessed notch
    const towerPts = insetPolygonXZ(pts, 1.0);
    group.add(
      buildExtrudedVolume(towerPts, spec.podiumH, spec.wallH, towerMat, spec.roofHex, `${spec.name}-Tower`, 28),
    );

    // Skyview-verified green rooftop garden strips & 2x2 white HVAC cluster
    addLocalBox(237.7, -438.0, 20.0, 6.2, 0.36, spec.wallH + 0.2, roofGardenMat);
    addLocalBox(237.7, -475.5, 20.0, 6.0, 0.36, spec.wallH + 0.2, roofGardenMat);
    addLocalBox(237.7, -456.8, 8.8, 7.6, 3.0, spec.wallH + 1.5, phMat);
    for (const [dx, dz] of [[-2.0, -1.8], [2.0, -1.8], [-2.0, 1.8], [2.0, 1.8]]) {
      addLocalBox(237.7 + dx, -456.8 + dz, 2.2, 1.8, 1.2, spec.wallH + 3.6, hvacMat);
    }
    addLocalBox(237.7, -434.0, 24.0, 0.8, 1.15, spec.wallH + 0.58, parapetMat);
    addLocalBox(237.7, -479.8, 24.0, 0.8, 1.15, spec.wallH + 0.58, parapetMat);
  } else if (kind === 'nexus') {
    const facadeMat = new THREE.MeshStandardMaterial({
      map: createNexusFacadeTexture(),
      roughness: 0.28,
      metalness: 0.36,
      side: THREE.DoubleSide,
    });
    group.add(
      buildExtrudedVolume(pts, 0, spec.wallH, facadeMat, spec.roofHex, `${spec.name}-Tower`, 32),
    );
    // Skyview-verified green rooftop garden on SW side + 3x2 white HVAC cluster on NE penthouse
    addLocalBox(233.5, -510.8, 19.0, 20.0, 0.36, spec.wallH + 0.2, roofGardenMat);
    addLocalBox(256.5, -510.8, 10.5, 9.0, 2.8, spec.wallH + 1.4, phMat);
    for (const dx of [-3.0, 0, 3.0]) {
      for (const dz of [-2.0, 2.0]) {
        addLocalBox(256.5 + dx, -510.8 + dz, 1.8, 1.6, 1.1, spec.wallH + 3.35, hvacMat);
      }
    }
  } else {
    // 아데니움플라자 (8F) — distinctive turquoise/teal waterproof roof + perimeter garden
    const facadeMat = new THREE.MeshStandardMaterial({
      map: createAdeniumFacadeTexture(),
      roughness: 0.42,
      metalness: 0.22,
      side: THREE.DoubleSide,
    });
    group.add(
      buildExtrudedVolume(pts, 0, spec.wallH, facadeMat, spec.roofHex, `${spec.name}-Tower`, 30),
    );
    // Green perimeter rooftop garden border framing the turquoise waterproof membrane
    addLocalBox(225.5, -544.5, 5.2, 26.0, 0.35, spec.wallH + 0.2, roofGardenMat);
    addLocalBox(241.5, -556.5, 34.0, 4.8, 0.35, spec.wallH + 0.2, roofGardenMat);
    addLocalBox(242.5, -544.0, 7.6, 6.8, 2.7, spec.wallH + 1.35, phMat);
  }

  return { group, heightM: spec.wallH, floors: spec.floors, name: spec.name };
}

/**
 * Builds the infill 도담프라자 (8F two-wing complex + arched translucent connector canopy + 12 solar panels)
 * behind 아데니움플라자 & 송도넥서스 along the NE rear street.
 */
export function buildAAA028InfillBuildings(parcelLocalToWorld) {
  const group = new THREE.Group();
  group.name = 'OsmAAA028-도담프라자';

  const wOrigin = parcelLocalToWorld(0, 0);
  const wPlusX = parcelLocalToWorld(10, 0);
  const parcelYaw = Math.atan2(-(wPlusX.z - wOrigin.z), wPlusX.x - wOrigin.x);

  const wallH = AAA028_SPECS.dodam.wallH;
  const facadeMat = new THREE.MeshStandardMaterial({
    map: createDodamFacadeTexture(),
    roughness: 0.34,
    metalness: 0.28,
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: AAA028_SPECS.dodam.roofHex, roughness: 0.86 });
  const mats = [facadeMat, facadeMat, roofMat, roofMat, facadeMat, facadeMat];

  const addLocalBox = (lx, lz, w, d, h, y, mat) => {
    const wp = parcelLocalToWorld(lx, lz);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(wp.x, y, wp.z);
    m.rotation.y = parcelYaw;
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  // NW wing (20-15) & SE wing (20-16)
  addLocalBox(290.5, -545.5, 30.0, 23.0, wallH, wallH * 0.5, mats);
  addLocalBox(290.5, -513.0, 30.0, 23.0, wallH, wallH * 0.5, mats);

  // Red entrance canopy on SE wing (20-16)
  addLocalBox(305.8, -513.0, 2.2, 6.2, 0.45, 3.8, new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.5 }));

  // Curved translucent skylight/parking-ramp canopy between NW & SE wings
  const canopyPos = parcelLocalToWorld(290.5, -529.2);
  const canopyGeo = new THREE.CylinderGeometry(4.8, 4.8, 26.0, 16, 1, true, 0, Math.PI);
  const canopyMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    roughness: 0.3,
    metalness: 0.25,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });
  const canopy = new THREE.Mesh(canopyGeo, canopyMat);
  canopy.position.set(canopyPos.x, 3.2, canopyPos.z);
  canopy.rotation.order = 'YXZ';
  canopy.rotation.y = parcelYaw;
  canopy.rotation.z = Math.PI / 2;
  group.add(canopy);

  // NW wing roof: 6x2 array (12 panels) of angled blue-black solar panels
  const solarMat = new THREE.MeshStandardMaterial({ color: '#1a3352', roughness: 0.24, metalness: 0.55 });
  for (let i = 0; i < 6; i += 1) {
    for (let j = 0; j < 2; j += 1) {
      addLocalBox(280.5 + i * 3.8, -549.0 + j * 7.0, 2.8, 4.6, 0.35, wallH + 0.3, solarMat);
    }
  }

  // SE wing roof: green rooftop garden & HVAC mechanical box
  addLocalBox(290.5, -513.0, 19.0, 13.0, 0.36, wallH + 0.2, new THREE.MeshStandardMaterial({ color: '#4c7b43', roughness: 0.9 }));
  addLocalBox(300.5, -506.0, 7.2, 6.2, 2.6, wallH + 1.3, new THREE.MeshStandardMaterial({ color: '#c8cfd6', roughness: 0.76 }));

  const fp = [
    parcelLocalToWorld(275.5, -557.0),
    parcelLocalToWorld(305.5, -557.0),
    parcelLocalToWorld(305.5, -501.5),
    parcelLocalToWorld(275.5, -501.5),
    parcelLocalToWorld(275.5, -557.0),
  ];

  return {
    group,
    name: AAA028_SPECS.dodam.name,
    pLocalX: 290.5,
    pLocalZ: -529.2,
    heightM: wallH,
    floors: AAA028_SPECS.dodam.floors,
    footprint: fp,
  };
}

/**
 * Builds AAA028 landscaping:
 * - Tree-lined pedestrian plaza between 더 제니스 and 송도넥서스 (brick paving, benches, bike racks, trees)
 * - 송도 공영주차장 (20-19차) rear surface parking lot with 4 aisles, perimeter fence & toll booth
 * - Perimeter granite promenades, bollards & street trees
 */
export function buildAAA028Landscaping({
  blockPolygon,
  parcelLocalToWorld,
  buildingFootprints,
}) {
  const group = new THREE.Group();
  group.name = 'AAA028ZenithNexusLandscaping';

  const toWorld = (px, pz) => parcelLocalToWorld(px, pz);
  const wOrigin = toWorld(0, 0);
  const wPlusX = toWorld(10, 0);
  const parcelYaw = Math.atan2(-(wPlusX.z - wOrigin.z), wPlusX.x - wOrigin.x);

  const placeBox = (px, pz, w, d, h, y, mat) => {
    const wp = toWorld(px, pz);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(wp.x, y, wp.z);
    m.rotation.y = parcelYaw;
    m.castShadow = h > 0.25;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  // 1. Clipped AAA028 stone-gray ground base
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
        color: '#888f97',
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

  const promenadeMat = new THREE.MeshStandardMaterial({ map: getAAA028PromenadeTexture(), roughness: 0.88 });
  const plazaMat = new THREE.MeshStandardMaterial({ map: getAAA028PlazaTexture(), roughness: 0.86 });
  const parkingMat = new THREE.MeshStandardMaterial({ map: getAAA028ParkingTexture(), roughness: 0.9 });

  // 2. Perimeter granite promenades
  placeBox(215.5, -496.0, 6.2, 134.0, 0.07, 0.052, promenadeMat);
  placeBox(311.5, -496.0, 6.0, 134.0, 0.07, 0.052, promenadeMat);
  placeBox(263.5, -562.5, 98.0, 5.8, 0.07, 0.052, promenadeMat);
  placeBox(263.5, -427.0, 98.0, 6.0, 0.07, 0.052, promenadeMat);

  // 3. Tree-lined pedestrian plaza between 더 제니스 (z<=-481) and 송도넥서스 (z>=-496)
  placeBox(262.0, -488.8, 92.0, 13.0, 0.07, 0.055, plazaMat);
  const purpleBenchMat = new THREE.MeshStandardMaterial({ color: '#6d28d9', roughness: 0.72 });
  const bikeRackMat = new THREE.MeshStandardMaterial({ color: '#1f2937', metalness: 0.55, roughness: 0.4 });
  const boxGreenMat = new THREE.MeshStandardMaterial({ color: '#2f6a46', roughness: 0.7 });
  placeBox(234.0, -488.8, 4.2, 1.4, 0.58, 0.32, purpleBenchMat);
  placeBox(246.0, -488.8, 3.6, 1.1, 0.72, 0.38, bikeRackMat);
  placeBox(222.5, -485.0, 1.4, 1.2, 1.35, 0.7, boxGreenMat);

  // 4. 송도 공영주차장 (20-19차) behind 더 제니스
  placeBox(284.5, -457.5, 48.0, 51.0, 0.07, 0.056, parkingMat);
  const fenceMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.4, roughness: 0.55 });
  const boothMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.55 });
  const boothRoofMat = new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.5 });
  placeBox(308.5, -457.5, 0.16, 49.0, 1.2, 0.62, fenceMat);
  placeBox(284.5, -432.0, 47.0, 0.16, 1.2, 0.62, fenceMat);
  placeBox(263.5, -480.5, 2.6, 2.6, 2.4, 1.2, boothMat);
  placeBox(263.5, -480.5, 3.0, 3.0, 0.28, 2.52, boothRoofMat);

  // 5. Clipped street trees & plaza double tree row
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5f4634', roughness: 0.92 });
  const pineMat = new THREE.MeshStandardMaterial({ color: '#2f5b34', roughness: 0.86 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#467841', roughness: 0.86 });

  const isInsideBuilding = (wx, wz) => {
    for (const poly of buildingFootprints || []) {
      if (pointInPolyXZ(wx, wz, poly)) return true;
    }
    return false;
  };

  const rand = seededRand(280901);
  const hasPoly = Array.isArray(blockPolygon) && blockPolygon.length >= 3;
  const addTree = (px, pz, isPine = false, scale = 1) => {
    const wp = toWorld(px, pz);
    if (isInsideBuilding(wp.x, wp.z)) return;
    if (hasPoly && !pointInPolyXZ(wp.x, wp.z, blockPolygon)) return;
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16 * scale, 0.22 * scale, 2.2 * scale, 6),
      trunkMat,
    );
    trunk.position.set(wp.x, 1.1 * scale, wp.z);
    trunk.castShadow = true;
    const crown = isPine
      ? new THREE.Mesh(new THREE.ConeGeometry(1.55 * scale, 3.1 * scale, 7), pineMat)
      : new THREE.Mesh(new THREE.DodecahedronGeometry(1.75 * scale, 1), leafMat);
    crown.position.set(wp.x, (isPine ? 3.35 : 3.1) * scale, wp.z);
    crown.castShadow = true;
    group.add(trunk, crown);
  };

  for (let z = -556; z <= -434; z += 15) {
    addTree(214.2, z, false, 0.9 + rand() * 0.14);
    addTree(312.5, z, rand() > 0.6, 0.88 + rand() * 0.15);
  }
  for (let x = 224; x <= 306; x += 14) {
    addTree(x, -485.0, false, 0.84 + rand() * 0.14);
    addTree(x, -492.5, false, 0.84 + rand() * 0.14);
    addTree(x, -562.2, rand() > 0.55, 0.86 + rand() * 0.14);
  }

  return group;
}
