import * as THREE from 'three';

const aaa022TexCache = new Map();
let aaa022PromenadeTexCache = null;
let aaa022ParkingTexCache = null;
let aaa022AlleyTexCache = null;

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
 * 2026-08 Kakao Roadview & Skyview verified specs for AAA022:
 * - goldengate: 골든게이트 (해돋이로 160-4, 8F, way/312895885)
 * - dreamstairs: 꿈에계단 (해돋이로 160-6, 8F, infill 송도동 21-52)
 * - jblock: 송도 제이블록 J.BLOCK (해돋이로 160-14, 9F, way/1533551083)
 * - daehong: 대홍프라자 (해돋이로152번길 9, 8F, way/1533551084)
 */
const AAA022_SPECS = {
  goldengate: {
    name: '골든게이트 (아주네트웍스)',
    wallH: 31.2,
    floors: 8,
    roofHex: '#cbd1d8',
    roughness: 0.34,
    metalness: 0.3,
    baseColor: '#d4cfc5',
    spandrelColor: '#b7c2cc',
    podiumColor: '#d6d0c4',
    glassColor: '#4a7688',
    mullionColor: '#283340',
    titleText: 'GOLDEN GATE  골든게이트',
    titleBg: '#1e293b',
    titleFg: '#f8fafc',
    bays: 8,
    midSigns: [
      [0, 1, 'NINE · 나인멘토즈학원 8F', '#1e3a8a', '#ffffff'],
      [1, 4, 'ER영어학원 7F', '#0369a1', '#ffffff'],
      [4, 2, '노블성형외과 4F', '#334155', '#f8fafc'],
      [5, 0, '아인동물의료센터 · 남문석내과 3F', '#6d688a', '#ffffff'],
      [6, 1, 'THE NEW RANGE ROVER', '#1e293b', '#e2e8f0'],
    ],
    groundSigns: [
      [20, 310, '랜드로버 송도전시장 (아주네트웍스)', '#1f2937', '#f8fafc'],
      [360, 220, '약국 · 메디컬', '#15803d', '#ffffff'],
      [615, 195, 'NINE MENTORS 로비', '#1e3a8a', '#ffffff'],
      [835, 170, '근린상가 · 주차입구', '#334155', '#f8fafc'],
    ],
  },
  dreamstairs: {
    name: '꿈에계단',
    wallH: 30.8,
    floors: 8,
    roofHex: '#cfd4da',
    roughness: 0.44,
    metalness: 0.22,
    baseColor: '#dfd0be',
    spandrelColor: '#cdbca9',
    podiumColor: '#363c44',
    glassColor: '#3c6278',
    mullionColor: '#25313d',
    titleText: '꿈에계단  DREAM STAIRS',
    titleBg: '#1e3a8a',
    titleFg: '#ffffff',
    bays: 8,
    midSigns: [
      [0, 0, 'SD글로벌어학원 · 유앤아이국제어학원 8F', '#1e3a8a', '#ffffff'],
      [1, 4, '서울항외과의원 7F', '#0f766e', '#ffffff'],
      [3, 2, '국가대표 PT 빅토리짐 5F', '#18181b', '#facc15'],
      [4, 5, '1:1 탁구레슨 · 미래TOP', '#1d4ed8', '#ffffff'],
      [6, 0, '코엔 아동발달센터 2F', '#1b6b45', '#ffffff'],
    ],
    groundSigns: [
      [20, 230, '치킨마루 송도점', '#b45309', '#fef3c7'],
      [275, 225, 'BIG PHO 1982', '#1e293b', '#f8fafc'],
      [530, 230, '꿈에계단 로비 · 학원', '#334155', '#ffffff'],
      [785, 215, '근린생활상가', '#0f766e', '#ffffff'],
    ],
  },
  jblock: {
    name: '송도 제이블록 (J.BLOCK)',
    wallH: 36.0,
    floors: 9,
    roofHex: '#cfd5dc',
    roughness: 0.3,
    metalness: 0.34,
    baseColor: '#d7dce3',
    spandrelColor: '#586472',
    podiumColor: '#343a42',
    glassColor: '#2b576d',
    mullionColor: '#1e2935',
    titleText: 'J.BLOCK  송도 제이블록',
    titleBg: '#0f172a',
    titleFg: '#f8fafc',
    bays: 8,
    midSigns: [
      [0, 4, 'GOLF PERFORMANCE LAB 9F', '#1e293b', '#e2e8f0'],
      [1, 1, 'TRAUM · S.J 리딩 8F', '#334155', '#ffffff'],
      [3, 2, '도란도란소아치과 · 유어스 더 프라이빗', '#0369a1', '#ffffff'],
      [5, 0, '아리스 휘트니스 · 와이키즈', '#1e40af', '#fde047'],
      [6, 5, '독서로국어 · 엠아이어학원', '#0f766e', '#ffffff'],
    ],
    groundSigns: [
      [20, 235, 'J.BLOCK 가로수길 카페', '#1e293b', '#f8fafc'],
      [280, 230, '아리스휘트니스 입구', '#1d4ed8', '#ffffff'],
      [535, 225, '브런치 · 레스토랑', '#78350f', '#fef3c7'],
      [785, 215, '캣툰 · 샌디 상가', '#334155', '#ffffff'],
    ],
  },
  daehong: {
    name: '대홍프라자',
    wallH: 31.6,
    floors: 8,
    roofHex: '#d4cfc4',
    roughness: 0.48,
    metalness: 0.2,
    baseColor: '#e5ded1',
    spandrelColor: '#d6cebf',
    podiumColor: '#2b3038',
    glassColor: '#355b6e',
    mullionColor: '#242e38',
    titleText: '대홍프라자  DAE HONG PLAZA',
    titleBg: '#1e293b',
    titleFg: '#f8fafc',
    bays: 8,
    midSigns: [
      [1, 1, '타입필라테스 요가 송도본점 7F', '#334155', '#f8fafc'],
      [2, 5, '스파르타샘 · 입시관', '#1e40af', '#ffffff'],
      [4, 2, '맑은숲한의원 · 피부·비만', '#0f766e', '#ffffff'],
      [5, 0, '피즈벨머의원 · 클리닉', '#0369a1', '#ffffff'],
    ],
    groundSigns: [
      [20, 220, 'Little Scholar 영어도서관', '#0f766e', '#ffffff'],
      [265, 235, '도그송 · 근린상가', '#334155', '#f8fafc'],
      [525, 225, '고래온누리약국', '#0284c7', '#ffffff'],
      [775, 230, 'HOLLYS 할리스', '#dc2626', '#ffffff'],
    ],
  },
};

function createAAA022FacadeTexture(kind = 'goldengate') {
  if (aaa022TexCache.has(kind)) return aaa022TexCache.get(kind);

  const spec = AAA022_SPECS[kind] || AAA022_SPECS.goldengate;
  const wPx = 1024;
  const hPx = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = spec.baseColor;
  ctx.fillRect(0, 0, wPx, hPx);

  const floors = spec.floors;
  const floorH = hPx / floors;
  const podiumFloors = kind === 'jblock' ? 1 : 2;
  const podiumTop = hPx - floorH * podiumFloors;
  const bays = spec.bays;
  const bayW = wPx / bays;

  // Stone/curtain-wall vertical panel seams
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.22)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= wPx; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, hPx);
    ctx.stroke();
  }

  // Lower podium band
  ctx.fillStyle = spec.podiumColor;
  ctx.fillRect(0, podiumTop, wPx, hPx - podiumTop);
  ctx.fillStyle = '#1b2026';
  ctx.fillRect(0, podiumTop - 4, wPx, 6);

  // Special facade zoning matching 2026-08 Roadview
  if (kind === 'dreamstairs') {
    // Upper 7-8F blue curtain-wall crown & left/east 2-bay blue glass wing
    ctx.fillStyle = '#2c5170';
    ctx.fillRect(0, 0, wPx, floorH * 2.05);
    ctx.fillRect(0, 0, bayW * 2, podiumTop);
    // 2F full-width green fascia (코엔 아동발달센터)
    ctx.fillStyle = '#1b6b45';
    ctx.fillRect(0, podiumTop, wPx, floorH);
  } else if (kind === 'daehong') {
    // 2F full-width cyan-blue reflective curtain-wall band
    ctx.fillStyle = '#3b7088';
    ctx.fillRect(0, podiumTop, wPx, floorH);
  } else if (kind === 'jblock') {
    // Full-height dark blue-teal glass curtain wall above 1F dark stone podium
    ctx.fillStyle = '#2b576d';
    ctx.fillRect(0, 0, wPx, podiumTop);
  }

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    const isPodium = y >= podiumTop - 2;
    const is1F = f === floors - 1;

    ctx.fillStyle = isPodium ? '#22272f' : spec.spandrelColor;
    ctx.fillRect(0, y, wPx, isPodium ? 6 : floorH * 0.2);

    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      const winY = is1F ? y + floorH * 0.14 : y + floorH * 0.2;
      const winH = is1F ? floorH * 0.78 : floorH * 0.72;

      if (is1F) {
        if (kind === 'daehong' && b >= 6) {
          // Bold red HOLLYS flagship portal frame
          ctx.fillStyle = '#dc2626';
          ctx.fillRect(bx + 2, y + 4, bayW - 4, floorH - 8);
          ctx.fillStyle = '#222b36';
          ctx.fillRect(bx + 12, y + 20, bayW - 24, floorH - 28);
        } else {
          ctx.fillStyle = kind === 'goldengate' ? '#2c4657' : '#243544';
          ctx.fillRect(bx + 7, winY, bayW - 14, winH);
          ctx.fillStyle = 'rgba(254, 240, 138, 0.24)';
          ctx.fillRect(bx + 11, winY + 5, (bayW - 22) * 0.45, winH * 0.58);
        }
      } else {
        const useBlueGlass =
          kind === 'jblock' ||
          kind === 'goldengate' ||
          (kind === 'daehong' && f === floors - 2) ||
          (kind === 'dreamstairs' && (f < 2 || b < 2));
        ctx.fillStyle = useBlueGlass ? '#2e5c73' : spec.glassColor;
        ctx.fillRect(bx + 6, winY, bayW - 12, winH);
        ctx.fillStyle = 'rgba(186, 226, 248, 0.24)';
        ctx.fillRect(bx + 10, winY + 4, (bayW - 20) * 0.44, winH * 0.56);
      }

      ctx.strokeStyle = spec.mullionColor;
      ctx.lineWidth = 3;
      ctx.strokeRect(bx + 6, winY, bayW - 12, winH);
      ctx.fillStyle = spec.mullionColor;
      ctx.fillRect(bx + bayW * 0.5 - 2, winY, 4, winH);
    }
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Top building title banner
  ctx.fillStyle = spec.titleBg;
  ctx.fillRect(wPx * 0.24, 5, wPx * 0.52, 26);
  ctx.fillStyle = spec.titleFg;
  ctx.font = 'bold 15px "Malgun Gothic", sans-serif';
  ctx.fillText(spec.titleText, wPx * 0.5, 18);

  // Mid-upper floor tenant banners
  for (const [fl, bayIdx, label, bg, fg] of spec.midSigns) {
    const sy = fl * floorH + 5;
    const sx = bayIdx * bayW + 10;
    const sw = bayW * 2.55;
    ctx.fillStyle = bg;
    ctx.fillRect(sx, sy, sw, 23);
    ctx.fillStyle = fg;
    ctx.font = 'bold 13px "Malgun Gothic", sans-serif';
    ctx.fillText(label, sx + sw * 0.5, sy + 11.5);
  }

  // 1F street-level storefront signs
  const y1 = (floors - 1) * floorH + 4;
  for (const [sx, sw, label, bg, fg] of spec.groundSigns) {
    ctx.fillStyle = bg;
    ctx.fillRect(sx, y1, sw, 26);
    ctx.fillStyle = fg;
    ctx.font = 'bold 13px "Malgun Gothic", sans-serif';
    ctx.fillText(label, sx + sw * 0.5, y1 + 13);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa022TexCache.set(kind, tex);
  return tex;
}

function getAAA022PromenadeTexture() {
  if (aaa022PromenadeTexCache) return aaa022PromenadeTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#aeb5bd';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.28)';
  ctx.lineWidth = 2;
  for (let p = 0; p <= 256; p += 32) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 256);
    ctx.moveTo(0, p);
    ctx.lineTo(256, p);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
  for (let y = 0; y < 256; y += 64) {
    for (let x = 0; x < 256; x += 64) {
      ctx.fillRect(x + 4, y + 4, 24, 24);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 2);
  aaa022PromenadeTexCache = tex;
  return tex;
}

function getAAA022ParkingTexture() {
  if (aaa022ParkingTexCache) return aaa022ParkingTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#40464f';
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = 'rgba(241, 245, 249, 0.84)';
  ctx.lineWidth = 3;
  for (let x = 24; x <= 488; x += 30) {
    ctx.beginPath();
    ctx.moveTo(x, 14);
    ctx.lineTo(x, 84);
    ctx.moveTo(x, 172);
    ctx.lineTo(x, 242);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
  ctx.setLineDash([14, 12]);
  ctx.beginPath();
  ctx.moveTo(16, 128);
  ctx.lineTo(496, 128);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 17px "Malgun Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('상가 공용 주차장', 256, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  aaa022ParkingTexCache = tex;
  return tex;
}

function getAAA022AlleyTexture() {
  if (aaa022AlleyTexCache) return aaa022AlleyTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#9aa1aa';
  ctx.fillRect(0, 0, 128, 256);
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.25)';
  ctx.lineWidth = 2;
  for (let y = 0; y <= 256; y += 24) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(128, y);
    ctx.stroke();
  }
  for (let x = 0; x <= 128; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 5);
  aaa022AlleyTexCache = tex;
  return tex;
}

function buildExtrudedBuilding(pts, wallH, wallMat, roofHex, name, tileSpanM = 34) {
  const g = new THREE.Group();
  g.name = name;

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

  const wallMesh = new THREE.Mesh(wallGeo, wallMat);
  wallMesh.castShadow = true;
  wallMesh.receiveShadow = true;
  g.add(wallMesh);

  const shape = new THREE.Shape();
  pts.forEach((p, idx) => {
    if (idx === 0) shape.moveTo(p.x, -p.z);
    else shape.lineTo(p.x, -p.z);
  });
  shape.closePath();

  const roof = new THREE.Mesh(
    new THREE.ShapeGeometry(shape),
    new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.86 }),
  );
  roof.rotation.x = -Math.PI / 2;
  roof.position.y = wallH + 0.04;
  roof.receiveShadow = true;
  g.add(roof);

  return g;
}

function addRooftopAndStreetAccents(g, spec, kind, parcelLocalToWorld) {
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
    g.add(m);
  };

  const parapetMat = new THREE.MeshStandardMaterial({ color: '#dce0e6', roughness: 0.76 });
  const phMat = new THREE.MeshStandardMaterial({ color: '#cbd2da', roughness: 0.76 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#396176', roughness: 0.25, metalness: 0.35 });
  const hvacMat = new THREE.MeshStandardMaterial({ color: '#8f9aa6', roughness: 0.62 });
  const roofGardenMat = new THREE.MeshStandardMaterial({ color: '#4f7b47', roughness: 0.9 });
  const hollysRedMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.45 });

  if (kind === 'goldengate') {
    addLocalBox(-226.0, -497.0, 17.5, 1.5, 1.25, spec.wallH + 0.62, parapetMat);
    addLocalBox(-226.0, -469.8, 17.5, 1.5, 1.25, spec.wallH + 0.62, parapetMat);
    addLocalBox(-226.0, -483.4, 9.5, 11.0, 2.9, spec.wallH + 1.45, phMat);
    addLocalBox(-222.0, -474.5, 6.0, 4.5, 1.5, spec.wallH + 0.75, hvacMat);
    // NW & SW showroom entrance canopies
    addLocalBox(-235.9, -483.0, 2.2, 10.5, 0.36, 4.3, phMat);
    addLocalBox(-226.0, -498.1, 9.0, 2.1, 0.36, 4.3, phMat);
  } else if (kind === 'dreamstairs') {
    addLocalBox(-192.5, -495.8, 34.5, 1.6, 1.3, spec.wallH + 0.65, parapetMat);
    addLocalBox(-192.5, -466.2, 34.5, 1.6, 1.3, spec.wallH + 0.65, parapetMat);
    addLocalBox(-202.0, -486.0, 11.0, 9.5, 3.0, spec.wallH + 1.5, phMat);
    // Skyview-verified green rooftop garden terrace on dreamstairs
    addLocalBox(-184.5, -480.0, 14.0, 13.0, 0.32, spec.wallH + 0.16, roofGardenMat);
    addLocalBox(-192.5, -497.2, 10.5, 2.3, 0.35, 4.2, phMat);
  } else if (kind === 'jblock') {
    addLocalBox(-93.5, -479.0, 41.0, 1.7, 1.35, spec.wallH + 0.67, parapetMat);
    addLocalBox(-93.5, -462.0, 41.0, 1.7, 1.35, spec.wallH + 0.67, parapetMat);
    addLocalBox(-93.5, -470.5, 13.5, 7.6, 3.2, spec.wallH + 1.6, phMat);
    addLocalBox(-107.0, -470.5, 6.8, 5.2, 1.8, spec.wallH + 0.9, hvacMat);
    addLocalBox(-80.0, -470.5, 6.8, 5.2, 1.8, spec.wallH + 0.9, hvacMat);
    // 1F NW podium entry canopy
    addLocalBox(-93.5, -480.4, 11.0, 2.4, 0.38, 4.2, phMat);
  } else {
    // 대홍프라자 (8F, 할리스 & 스파르타샘 옥상정원 + 대형 채광창)
    addLocalBox(-88.7, -448.1, 28.5, 1.6, 1.3, spec.wallH + 0.65, parapetMat);
    addLocalBox(-88.7, -434.0, 28.5, 1.6, 1.3, spec.wallH + 0.65, parapetMat);
    addLocalBox(-96.0, -441.0, 10.0, 6.5, 2.8, spec.wallH + 1.4, phMat);
    addLocalBox(-81.0, -441.0, 11.5, 8.8, 1.1, spec.wallH + 0.55, glassMat);
    // 1F SE iconic red HOLLYS portal arch frame along 해돋이로152번길
    addLocalBox(-80.2, -433.1, 10.4, 0.75, 4.4, 2.2, hollysRedMat);
    addLocalBox(-95.0, -433.0, 8.5, 2.2, 0.35, 4.1, phMat);
  }
}

function resolveAAA022Kind(wayId, pLocal) {
  if (wayId === 312895885 || pLocal.x < -160) return 'goldengate';
  if (wayId === 1533551083 || pLocal.z < -455) return 'jblock';
  return 'daehong';
}

/**
 * Builds custom AAA022 buildings from their exact OSM footprints:
 * - 골든게이트 (way/312895885, 해돋이로 160-4, 8F)
 * - 송도 제이블록 J.BLOCK (way/1533551083, 해돋이로 160-14, 9F)
 * - 대홍프라자 (way/1533551084, 해돋이로152번길 9, 8F)
 */
export function buildAAA022BuildingFromFootprint(pts, cx, cz, wayId, pLocal, parcelLocalToWorld) {
  const kind = resolveAAA022Kind(wayId, pLocal);
  const spec = AAA022_SPECS[kind];

  const wallMat = new THREE.MeshStandardMaterial({
    map: createAAA022FacadeTexture(kind),
    roughness: spec.roughness,
    metalness: spec.metalness,
    side: THREE.DoubleSide,
  });

  const g = buildExtrudedBuilding(pts, spec.wallH, wallMat, spec.roofHex, `OsmAAA022-${spec.name}`, 34);
  addRooftopAndStreetAccents(g, spec, kind, parcelLocalToWorld);

  return { group: g, heightM: spec.wallH, floors: spec.floors, name: spec.name };
}

/**
 * Builds the verified infill building inside AAA022 not yet mapped in OSM:
 * - 꿈에계단 (해돋이로 160-6, 송도동 21-52, 8F)
 */
export function buildAAA022InfillBuildings(parcelLocalToWorld) {
  const spec = AAA022_SPECS.dreamstairs;
  const localCoords = [
    [-210.5, -496.5],
    [-174.5, -496.5],
    [-174.5, -465.5],
    [-210.5, -465.5],
    [-210.5, -496.5],
  ];
  const worldPts = localCoords.map(([px, pz]) => parcelLocalToWorld(px, pz));
  const wallMat = new THREE.MeshStandardMaterial({
    map: createAAA022FacadeTexture('dreamstairs'),
    roughness: spec.roughness,
    metalness: spec.metalness,
    side: THREE.DoubleSide,
  });

  const g = buildExtrudedBuilding(worldPts, spec.wallH, wallMat, spec.roofHex, 'OsmAAA022-꿈에계단', 34);
  addRooftopAndStreetAccents(g, spec, 'dreamstairs', parcelLocalToWorld);

  return {
    group: g,
    footprint: worldPts,
    heightM: spec.wallH,
    floors: spec.floors,
    name: spec.name,
    pLocalX: -192.5,
    pLocalZ: -481.0,
  };
}

/**
 * Builds AAA022 streetscape, wide granite promenades along 해돋이로/해돋이로152번길/NW street,
 * J.BLOCK & 대홍프라자 central plaza and B2F parking portals, SW green vacant grass lot with
 * low wooden post-and-rope fence, mid-block site hoarding & surface parking, cafe decks, and trees.
 */
export function buildAAA022Landscaping({
  blockPolygon,
  parcelLocalToWorld,
  buildingFootprints,
}) {
  const group = new THREE.Group();
  group.name = 'AAA022GoldenGateJBlockLandscaping';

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

  // 1. Clipped AAA022 stone-gray ground base inside road-enclosed polygon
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
        color: '#747b83',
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
    map: getAAA022PromenadeTexture(),
    roughness: 0.88,
  });
  const parkingMat = new THREE.MeshStandardMaterial({
    map: getAAA022ParkingTexture(),
    roughness: 0.9,
  });
  const alleyMat = new THREE.MeshStandardMaterial({
    map: getAAA022AlleyTexture(),
    roughness: 0.88,
  });

  // 2. Wide granite promenades on all 4 sides + 해돋이로 terracotta bike lane border
  placeBox(-154.0, -499.0, 178.0, 7.6, 0.07, 0.048, promenadeMat, 0);
  placeBox(-154.0, -420.5, 176.0, 7.4, 0.07, 0.048, promenadeMat, 0);
  placeBox(-241.0, -460.0, 8.8, 76.0, 0.07, 0.048, promenadeMat, 0);
  placeBox(-65.5, -458.0, 6.8, 74.0, 0.07, 0.048, promenadeMat, 0);

  const bikeLaneMat = new THREE.MeshStandardMaterial({ color: '#a05246', roughness: 0.88 });
  placeBox(-244.2, -460.0, 2.0, 76.0, 0.06, 0.052, bikeLaneMat, 0);

  // 3. Pedestrian alley between 골든게이트 & 꿈에계단, J.BLOCK north plaza, and inner courtyard
  placeBox(-213.4, -482.0, 5.2, 32.0, 0.07, 0.052, alleyMat, 0);
  placeBox(-93.5, -488.0, 46.0, 16.0, 0.07, 0.052, promenadeMat, 0);
  placeBox(-93.5, -455.2, 46.0, 12.6, 0.07, 0.052, promenadeMat, 0);
  placeBox(-88.7, -427.0, 42.0, 12.5, 0.07, 0.052, promenadeMat, 0);

  // 4. Surface visitor parking & B2F garage entrance portals between J.BLOCK and 대홍프라자
  placeBox(-111.0, -441.5, 13.5, 36.0, 0.07, 0.054, parkingMat, 0);
  const rampMat = new THREE.MeshStandardMaterial({ color: '#272c33', roughness: 0.92 });
  const portalMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.6 });
  const pSignMat = new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.5 });
  for (const [rx, rz] of [
    [-110.5, -429.5],
    [-108.0, -458.5],
    [-179.0, -463.0],
  ]) {
    placeBox(rx, rz, 6.0, 5.0, 0.08, 0.06, rampMat, 0);
    placeBox(rx, rz - 1.7, 6.4, 0.5, 2.6, 1.3, portalMat, 0);
    placeBox(rx, rz - 1.7, 1.4, 0.6, 0.75, 2.35, pSignMat, 0);
  }

  // 5. SW green grass vacant parcel (Roadview 2025/2026 verified) + low wooden post-and-rope fence
  const grassLotMat = new THREE.MeshStandardMaterial({ color: '#4d7a40', roughness: 0.94 });
  placeBox(-209.5, -443.5, 52.0, 38.0, 0.08, 0.05, grassLotMat, 0);

  const postMat = new THREE.MeshStandardMaterial({ color: '#6b4f3a', roughness: 0.9 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: '#9a7b5c', roughness: 0.85 });
  for (let z = -462; z <= -425; z += 5.5) {
    placeBox(-235.2, z, 0.16, 0.16, 0.95, 0.48, postMat, 0);
  }
  placeBox(-235.2, -443.5, 0.07, 37.5, 0.07, 0.75, ropeMat, 0);
  for (let x = -234; x <= -184; x += 6.0) {
    placeBox(x, -424.8, 0.16, 0.16, 0.95, 0.48, postMat, 0);
  }
  placeBox(-209.0, -424.8, 50.5, 0.07, 0.07, 0.75, ropeMat, 0);

  // 6. Mid-block white construction site hoarding & gravel/parking yard (송도동 21-54/55)
  const yardMat = new THREE.MeshStandardMaterial({ color: '#8d9289', roughness: 0.95 });
  const hoardMat = new THREE.MeshStandardMaterial({ color: '#eef2f6', roughness: 0.72 });
  const hoardTrimMat = new THREE.MeshStandardMaterial({ color: '#0f766e', roughness: 0.6 });
  placeBox(-148.5, -459.5, 52.0, 68.0, 0.07, 0.048, yardMat, 0);
  placeBox(-148.5, -438.0, 44.0, 22.0, 0.08, 0.055, parkingMat, 0);
  // White hoarding walls along NW & SE street edges (inset inside sidewalks)
  placeBox(-148.5, -493.8, 51.0, 0.45, 2.3, 1.15, hoardMat, 0);
  placeBox(-148.5, -493.8, 51.0, 0.5, 0.25, 2.3, hoardTrimMat, 0);
  placeBox(-148.5, -425.2, 51.0, 0.45, 2.3, 1.15, hoardMat, 0);
  placeBox(-148.5, -425.2, 51.0, 0.5, 0.25, 2.3, hoardTrimMat, 0);
  placeBox(-174.0, -445.0, 0.45, 39.0, 2.3, 1.15, hoardMat, 0);
  placeBox(-123.0, -459.5, 0.45, 68.0, 2.3, 1.15, hoardMat, 0);

  // 7. Street furniture: HOLLYS & J.BLOCK cafe decks, parasols, benches, bollards, boxwood planters
  const bollardMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.55, roughness: 0.35 });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#8a6240', roughness: 0.86 });
  const paraColors = ['#dc2626', '#1e3a8a', '#0f766e'];

  placeBox(-80.2, -430.5, 11.0, 2.8, 0.2, 0.14, woodMat, 0);
  placeBox(-94.0, -483.5, 16.0, 3.0, 0.2, 0.14, woodMat, 0);

  paraColors.forEach((col, i) => {
    const px = i === 0 ? -80.2 : -99.0 + (i - 1) * 10.0;
    const pz = i === 0 ? -430.5 : -483.5;
    const wp = toWorld(px, pz);
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.07, 2.6, 6),
      bollardMat,
    );
    pole.position.set(wp.x, 1.3, wp.z);
    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(1.75, 0.78, 6),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.72 }),
    );
    canopy.position.set(wp.x, 2.75, wp.z);
    canopy.castShadow = true;
    group.add(pole, canopy);
  });

  for (const [bx, bz] of [
    [-200, -497.8],
    [-108, -489.0],
    [-78, -489.0],
    [-96, -429.0],
    [-67, -456.0],
  ]) {
    placeBox(bx, bz, 2.1, 0.68, 0.5, 0.27, woodMat, 0);
  }
  for (let x = -114; x <= -70; x += 9) {
    placeBox(x, -422.8, 0.14, 0.14, 0.85, 0.45, bollardMat, 0);
  }

  // Boxwood curb planters along NW street (matching Roadview 2026-08)
  const hedgeMat = new THREE.MeshStandardMaterial({ color: '#2f5e2c', roughness: 0.9 });
  for (let x = -225; x <= -72; x += 15) {
    placeBox(x, -500.2, 8.5, 1.15, 0.68, 0.34, hedgeMat, 0);
  }

  // 8. Perimeter zelkova & pine trees (clipped inside polygon & clear of building footprints)
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5f4634', roughness: 0.92 });
  const pineMat = new THREE.MeshStandardMaterial({ color: '#2f5b34', roughness: 0.86 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#457640', roughness: 0.86 });

  const isInsideBuilding = (wx, wz) => {
    for (const poly of buildingFootprints || []) {
      if (pointInPolyXZ(wx, wz, poly)) return true;
    }
    return false;
  };

  const rand = seededRand(22022);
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
      : new THREE.Mesh(new THREE.DodecahedronGeometry(1.8 * scale, 1), leafMat);
    crown.position.set(wp.x, (isPine ? 3.5 : 3.25) * scale, wp.z);
    crown.castShadow = true;
    group.add(trunk, crown);
  };

  // 해돋이로 & 해돋이로152번길 zelkova street trees
  for (let z = -494; z <= -422; z += 14) {
    addTree(-240.0, z, false, 0.96 + rand() * 0.18);
    addTree(-65.5, z, rand() > 0.6, 0.92 + rand() * 0.16);
  }
  for (let x = -232; x <= -70; x += 15) {
    addTree(x, -420.0, false, 0.98 + rand() * 0.18);
  }
  // J.BLOCK north plaza ornamental pines
  for (const [tx, tz] of [
    [-112.0, -488.0],
    [-75.0, -488.0],
    [-94.0, -455.5],
  ]) {
    addTree(tx, tz, true, 0.95);
  }

  return group;
}
