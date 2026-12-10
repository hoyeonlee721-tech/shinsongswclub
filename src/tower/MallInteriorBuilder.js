import * as THREE from 'three';

const signTexCache = new Map();

function createShopSignTexture(title, subtitle, bgColor = '#1e293b', accentColor = '#d4af37') {
  const key = `${title}|${subtitle}|${bgColor}|${accentColor}`;
  if (signTexCache.has(key)) return signTexCache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 0, 512, 10);
  ctx.fillRect(0, 118, 512, 10);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 38px "Pretendard", "Malgun Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 52);

  if (subtitle) {
    ctx.fillStyle = accentColor;
    ctx.font = '600 20px "Pretendard", "Malgun Gothic", sans-serif';
    ctx.fillText(subtitle, 256, 92);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  signTexCache.set(key, tex);
  return tex;
}

function createCinemaScreenTexture(hallLabel, subtitle) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 512, 256);
  grad.addColorStop(0, '#091529');
  grad.addColorStop(0.5, '#1d4ed8');
  grad.addColorStop(1, '#7c2d12');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle widescreen horizon & stars
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.beginPath();
  ctx.arc(256, 118, 72, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 40px "Pretendard", "Malgun Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(hallLabel, 256, 108);

  ctx.fillStyle = '#fde68a';
  ctx.font = '600 22px "Pretendard", "Malgun Gothic", sans-serif';
  ctx.fillText(subtitle, 256, 158);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds rich department-store interiors across 1F-6F along the r=58..85m outer ring,
 * keeping the r=28..56m promenade and elevator cores completely open, with distance culling.
 */
export function buildMallInteriors(parentGroup, floorMap = null) {
  const mallFloorInteriorGroups = new Map();

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xe7e0d4, roughness: 0.78 });
  const darkWallMat = new THREE.MeshStandardMaterial({ color: 0x262c36, roughness: 0.85 });
  const walnutMat = new THREE.MeshStandardMaterial({ color: 0x6f4e32, roughness: 0.62 });
  const marbleCounterMat = new THREE.MeshStandardMaterial({ color: 0xd9d2c5, roughness: 0.35, metalness: 0.08 });
  const metalRackMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.75, roughness: 0.25 });
  const glassFrontMat = new THREE.MeshStandardMaterial({
    color: 0xbfe4fa,
    transparent: true,
    opacity: 0.28,
    roughness: 0.12,
    side: THREE.DoubleSide,
  });
  const warmLightMat = new THREE.MeshStandardMaterial({
    color: 0xfff3df,
    emissive: 0xffd59e,
    emissiveIntensity: 0.85,
  });

  // Helper: create a radial storefront bay oriented facing the center atrium at radius 96m
  const createRadialShopBay = (floorGroup, angleRad, { title, subtitle, bg, accent, bayW = 26, bayD = 28, floorH = 5.2, openFront = false }) => {
    const bay = new THREE.Group();
    const rCenter = 96.0;
    bay.position.set(Math.cos(angleRad) * rCenter, 0, Math.sin(angleRad) * rCenter);
    // Local +Z faces inward toward (0,0,0)
    bay.rotation.y = -angleRad - Math.PI / 2;

    const wallH = floorH - 0.5;

    // Back & side partition walls
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(bayW, wallH, 0.35), wallMat);
    backWall.position.set(0, wallH * 0.5, -bayD * 0.5);
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.35, wallH, bayD), wallMat);
    sideL.position.set(-bayW * 0.5, wallH * 0.5, 0);
    const sideR = new THREE.Mesh(new THREE.BoxGeometry(0.35, wallH, bayD), wallMat);
    sideR.position.set(bayW * 0.5, wallH * 0.5, 0);
    bay.add(backWall, sideL, sideR);

    // Top illuminated brand header sign facing the promenade
    const header = new THREE.Mesh(new THREE.BoxGeometry(bayW - 0.6, 1.15, 0.45), new THREE.MeshStandardMaterial({ color: bg, roughness: 0.5 }));
    header.position.set(0, wallH - 0.6, bayD * 0.5);
    const signFace = new THREE.Mesh(
      new THREE.PlaneGeometry(bayW - 1.2, 1.0),
      new THREE.MeshBasicMaterial({ map: createShopSignTexture(title, subtitle, bg, accent) }),
    );
    signFace.position.set(0, wallH - 0.6, bayD * 0.5 + 0.24);
    bay.add(header, signFace);

    // Subtle storefront ceiling cove light
    const lightStrip = new THREE.Mesh(new THREE.BoxGeometry(bayW - 3, 0.08, 0.5), warmLightMat);
    lightStrip.position.set(0, wallH - 0.2, bayD * 0.3);
    bay.add(lightStrip);

    // Optional glass display windows flanking a wide center entry
    if (!openFront) {
      const winL = new THREE.Mesh(new THREE.BoxGeometry(bayW * 0.3, wallH - 1.2, 0.08), glassFrontMat);
      winL.position.set(-bayW * 0.33, (wallH - 1.2) * 0.5, bayD * 0.5);
      const winR = new THREE.Mesh(new THREE.BoxGeometry(bayW * 0.3, wallH - 1.2, 0.08), glassFrontMat);
      winR.position.set(bayW * 0.33, (wallH - 1.2) * 0.5, bayD * 0.5);
      bay.add(winL, winR);
    }

    floorGroup.add(bay);
    return bay;
  };

  // Floor themes & store definitions
  const floorSpecs = {
    1: [
      ['MAISON LUXE', '명품 부티크', '#1f1a17', '#d4af37'],
      ['AURA BEAUTY', '스킨케어 · 코스메틱', '#2b1f27', '#f472b6'],
      ['LUMIERE WATCH', '하이엔드 워치', '#17202b', '#93c5fd'],
      ['ATELIER NOIR', '럭셔리 굿즈', '#1c1917', '#eab308'],
      ['CELESTE PERFUME', '니치 향수 갤러리', '#26232e', '#c4b5fd'],
      ['SOLARIS JEWEL', '파인 주얼리', '#211c17', '#fbbf24'],
      ['VELVET BAG', '디자이너 백', '#291d1d', '#fda4af'],
      ['ROYAL SILK', '명품 스카프 · 기프트', '#1a2520', '#6ee7b7'],
    ],
    2: [
      ['MODA STUDIO', '여성 컨템포러리 의류', '#1e293b', '#f472b6'],
      ['URBAN WEAR', '캐주얼 의류 편집샵', '#292524', '#fb923c'],
      ['TAILOR HOUSE', '남성 맞춤 수트 · 코트', '#1c2430', '#94a3b8'],
      ['DENIM LAB', '데님 & 스트리트 의류', '#172554', '#60a5fa'],
      ['K-STYLE', '트렌디 패션 · 원피스', '#311b2b', '#f9a8d4'],
      ['MINIMAL FIT', '모던 베이직 웨어', '#27272a', '#e4e4e7'],
      ['ATELIER COAT', '아우터 · 니트 전문', '#2d231b', '#d6b48c'],
      ['STREET EDIT', '신발 · 모자 · 패션소품', '#18181b', '#38bdf8'],
    ],
    3: [
      ['ACTIVE RUN', '러닝 · 스포츠 웨어', '#0f2922', '#34d399'],
      ['OUTDOOR PEAK', '아웃도어 · 캠핑 기어', '#24291b', '#a3e635'],
      ['SNEAKER LAB', '스니커즈 한정판 갤러리', '#1e1b2e', '#a78bfa'],
      ['YOGA LIFE', '애슬레저 · 필라테스', '#2b2129', '#f9a8d4'],
      ['PAGE & BREW', '북카페 · 로스터리', '#2b2017', '#e6b87d'],
      ['DESIGN STATION', '디자인 문구 · 굿즈', '#1b2733', '#38bdf8'],
      ['GOLF LOUNGE', '프리미엄 골프웨어', '#15261b', '#4ade80'],
      ['TRAVEL GEAR', '캐리어 · 여행 소품', '#1e293b', '#93c5fd'],
    ],
    4: [
      ['SMART TECH', '모바일 · 노트북 쇼룸', '#0f172a', '#38bdf8'],
      ['AUDIO LOUNGE', '하이파이 스피커 · 헤드폰', '#1e1b2e', '#c084fc'],
      ['GAMING ZONE', '게이밍 기어 · VR 체험', '#1a1026', '#f43f5e'],
      ['NORDIC HOME', '북유럽 가구 · 조명', '#2a241e', '#eab308'],
      ['KITCHEN ART', '프리미엄 주방가전', '#25282c', '#94a3b8'],
      ['KIDS PLAY', '키즈 완구 · 체험존', '#2b2016', '#fb923c'],
      ['SLEEP LAB', '침구 · 홈 텍스타일', '#1f252e', '#bae6fd'],
      ['GREEN LIVING', '플랜테리어 · 디퓨저', '#17261c', '#4ade80'],
    ],
    5: [
      ['송도 한식당', '전통 한식 · 솥밥 반상', '#2d1c16', '#f59e0b'],
      ['도쿄 라멘', '자가제면 돈코츠 라멘', '#291a1a', '#fb7185'],
      ['파스타 비스트로', '이탈리안 화덕 피자 · 파스타', '#1f281b', '#a3e635'],
      ['수제버거 하우스', '아메리칸 브리오슈 버거', '#2e1d12', '#fb923c'],
      ['프리미엄 스시', '오마카세 · 회전초밥', '#17222b', '#38bdf8'],
      ['중화요리 차이나', '정통 딤섬 · 사천 요리', '#331616', '#facc15'],
      ['스테이크 하우스', '드라이에이징 그릴', '#211818', '#e11d48'],
      ['디저트 카페', '타르트 · 스페셜티 커피', '#29211b', '#f9a8d4'],
    ],
  };

  // Shared instanced garment colors for 2F clothing stores & dining furniture on 5F
  const garmentPalette = [0xe11d48, 0x2563eb, 0xf59e0b, 0x10b981, 0xf1f5f9, 0x8b5cf6];
  const garmentGeo = new THREE.BoxGeometry(0.14, 0.85, 0.5);
  const garmentMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72 });
  const rackRailGeo = new THREE.BoxGeometry(3.4, 0.08, 0.08);
  const rackPostGeo = new THREE.BoxGeometry(0.08, 1.45, 0.08);

  const tableTopGeo = new THREE.CylinderGeometry(0.65, 0.65, 0.07, 14);
  const tableLegGeo = new THREE.CylinderGeometry(0.08, 0.16, 0.72, 8);
  const chairGeo = new THREE.BoxGeometry(0.45, 0.45, 0.45);
  const screenScreenMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0x0284c7,
    emissiveIntensity: 0.7,
  });

  // Build Floors 1F through 5F
  for (let fNum = 1; fNum <= 5; fNum += 1) {
    const flSpec = floorMap?.get(fNum);
    const fg = new THREE.Group();
    fg.name = `MallInterior_${fNum}F`;
    fg.position.y = flSpec ? flSpec.y : (fNum === 1 ? 0 : 5.2 + (fNum - 2) * 4.8);
    parentGroup.add(fg);
    mallFloorInteriorGroups.set(fNum, fg);

    const floorH = flSpec ? flSpec.height : (fNum === 1 ? 5.2 : 4.8);
    const shops = floorSpecs[fNum];
    const garmentTransforms = [];

    shops.forEach(([title, subtitle, bg, accent], idx) => {
      const ang = (idx / shops.length) * Math.PI * 2 + 0.19;
      const bay = createRadialShopBay(fg, ang, {
        title,
        subtitle,
        bg,
        accent,
        bayW: 26,
        bayD: 28,
        floorH,
        openFront: fNum === 5, // Restaurants on 5F have open counters
      });

      // Add floor-specific interior furniture inside each store bay
      if (fNum === 1) {
        // Luxury glass/marble display podiums
        for (const dx of [-5, 0, 5]) {
          const counter = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.05, 1.4), marbleCounterMat);
          counter.position.set(dx, 0.52, dx === 0 ? -4 : 2);
          bay.add(counter);
        }
      } else if (fNum === 2) {
        // Clothing display tables + metal clothing racks filled with colorful garments
        const foldTable = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.85, 2.0), walnutMat);
        foldTable.position.set(0, 0.42, 4.5);
        bay.add(foldTable);

        for (const [rx, rz] of [
          [-5.5, 2.0],
          [5.5, 2.0],
          [-5.5, -4.5],
          [5.5, -4.5],
          [0, -5.5],
        ]) {
          const topBar = new THREE.Mesh(rackRailGeo, metalRackMat);
          topBar.position.set(rx, 1.45, rz);
          const legL = new THREE.Mesh(rackPostGeo, metalRackMat);
          legL.position.set(rx - 1.65, 0.72, rz);
          const legR = new THREE.Mesh(rackPostGeo, metalRackMat);
          legR.position.set(rx + 1.65, 0.72, rz);
          bay.add(topBar, legL, legR);

          // Record 7 hanging garment slots per rack in world-ish floor coordinates
          bay.updateMatrixWorld(true);
          for (let gIdx = -3; gIdx <= 3; gIdx += 1) {
            const localPt = new THREE.Vector3(rx + gIdx * 0.42, 1.0, rz);
            localPt.applyAxisAngle(new THREE.Vector3(0, 1, 0), bay.rotation.y);
            localPt.add(bay.position);
            garmentTransforms.push({
              x: localPt.x,
              y: localPt.y,
              z: localPt.z,
              rotY: bay.rotation.y,
              colHex: garmentPalette[Math.abs(idx * 3 + gIdx) % garmentPalette.length],
            });
          }
        }
      } else if (fNum === 3) {
        // Sports/bookstore shelves & reading tables
        for (const bx of [-6, 0, 6]) {
          const shelf = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.2, 0.8), walnutMat);
          shelf.position.set(bx, 1.1, -3.5);
          bay.add(shelf);
        }
        const readTbl = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.8, 1.8), marbleCounterMat);
        readTbl.position.set(0, 0.4, 4.0);
        bay.add(readTbl);
      } else if (fNum === 4) {
        // Tech display counters with glowing screens / living sofa sets
        for (const dx of [-5.2, 5.2]) {
          const table = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.85, 2.2), walnutMat);
          table.position.set(dx, 0.42, 2.5);
          const tv = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.7, 0.14), screenScreenMat);
          tv.position.set(dx, 1.9, -4.5);
          bay.add(table, tv);
        }
      } else if (fNum === 5) {
        // Open restaurant serving counter + kitchen backdrop
        const counter = new THREE.Mesh(new THREE.BoxGeometry(16, 1.05, 1.4), marbleCounterMat);
        counter.position.set(0, 0.52, 7.5);
        const menuBoard = new THREE.Mesh(new THREE.BoxGeometry(10, 1.1, 0.2), warmLightMat);
        menuBoard.position.set(0, 3.0, 3.0);
        bay.add(counter, menuBoard);
      }
    });

    // Instanced garments for 2F clothing racks
    if (fNum === 2 && garmentTransforms.length > 0) {
      const dummy = new THREE.Object3D();
      const col = new THREE.Color();
      const gInst = new THREE.InstancedMesh(garmentGeo, garmentMat, garmentTransforms.length);
      garmentTransforms.forEach((gt, i) => {
        dummy.position.set(gt.x, gt.y, gt.z);
        dummy.rotation.set(0, gt.rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        gInst.setMatrixAt(i, dummy.matrix);
        col.setHex(gt.colHex);
        gInst.setColorAt(i, col);
      });
      gInst.instanceMatrix.needsUpdate = true;
      if (gInst.instanceColor) gInst.instanceColor.needsUpdate = true;
      fg.add(gInst);
    }

    // Inner-zone Biophilic Garden Planters, Lounge Benches & Curated Pop-Up Kiosks (fills r=36..62m ring)
    const gardenLeafMat = new THREE.MeshStandardMaterial({ color: 0x417a45, roughness: 0.8 });
    const gardenTrunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4636, roughness: 0.9 });
    const loungeMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.65 });
    const kioskAngles = [42, 138, 222, 318];
    const kioskLabels = {
      1: ['FRAGRANCE POP-UP', '니치 향수 쇼케이스'],
      2: ['DESIGNER CAPSULE', '한정판 패션 팝업'],
      3: ['SOUNDS CAFE', '스페셜티 로스터리'],
      4: ['AI TECH POD', '스마트 디바이스 체험'],
      5: ['ARTISAN BAKERY', '시그니처 베이커리'],
    };

    kioskAngles.forEach((deg, kIdx) => {
      const ang = THREE.MathUtils.degToRad(deg);
      const kr = 54.0;
      const kx = Math.cos(ang) * kr;
      const kz = Math.sin(ang) * kr;
      // Avoid tower elevator cores & mall elevator core
      if (Math.hypot(kx + 62.5, kz) < 18 || Math.hypot(kx - 62.5, kz) < 18 || Math.hypot(kx, kz - 65.5) < 14) {
        return;
      }

      const kiosk = new THREE.Group();
      kiosk.position.set(kx, 0, kz);
      kiosk.rotation.y = -ang - Math.PI / 2;

      const base = new THREE.Mesh(new THREE.BoxGeometry(8.5, 1.05, 5.2), marbleCounterMat);
      base.position.y = 0.52;
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.28, 5.8), walnutMat);
      canopy.position.y = 3.55;
      const lightRing = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.08, 5.2), warmLightMat);
      lightRing.position.y = 3.38;

      for (const px of [-4.0, 4.0]) {
        for (const pz of [-2.3, 2.3]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.4, 8), metalRackMat);
          post.position.set(px, 2.25, pz);
          kiosk.add(post);
        }
      }

      const [kTitle, kSub] = kioskLabels[fNum] || ['POP-UP', '스페셜 부스'];
      const kSign = new THREE.Mesh(
        new THREE.PlaneGeometry(7.6, 0.85),
        new THREE.MeshBasicMaterial({ map: createShopSignTexture(kTitle, kSub, '#1e293b', '#facc15') }),
      );
      kSign.position.set(0, 3.55, 2.95);
      kiosk.add(base, canopy, lightRing, kSign);
      fg.add(kiosk);

      // Adjacent garden planter & curved lounge bench overlooking the atrium (r = 38m)
      const gr = 38.0;
      const gx = Math.cos(ang + (kIdx % 2 === 0 ? 0.18 : -0.18)) * gr;
      const gz = Math.sin(ang + (kIdx % 2 === 0 ? 0.18 : -0.18)) * gr;
      const planter = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.3, 0.55, 14), walnutMat);
      planter.position.set(gx, 0.28, gz);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 2.1, 8), gardenTrunkMat);
      trunk.position.set(gx, 1.4, gz);
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45, 1), gardenLeafMat);
      crown.position.set(gx, 2.75, gz);
      const bench = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.45, 1.0), loungeMat);
      bench.position.set(gx * 0.92, 0.24, gz * 0.92);
      bench.rotation.y = -ang;
      fg.add(planter, trunk, crown, bench);
    });

    // 5F Promenade Food Court Dining Tables & Chairs around r = 56..66m
    if (fNum === 5) {
      const tableCoords = [];
      for (let i = 0; i < 24; i += 1) {
        const ang = (i / 24) * Math.PI * 2;
        const r = i % 2 === 0 ? 58.0 : 65.0;
        const tx = Math.cos(ang) * r;
        const tz = Math.sin(ang) * r;
        if (Math.hypot(tx + 58, tz) < 16 || Math.hypot(tx - 58, tz) < 16 || Math.hypot(tx, tz - 62) < 12) {
          continue;
        }
        tableCoords.push([tx, tz]);
      }

      const dummy = new THREE.Object3D();
      const tops = new THREE.InstancedMesh(tableTopGeo, walnutMat, tableCoords.length);
      const legs = new THREE.InstancedMesh(tableLegGeo, metalRackMat, tableCoords.length);
      const chairs = new THREE.InstancedMesh(chairGeo, walnutMat, tableCoords.length * 4);
      let cIdx = 0;

      tableCoords.forEach(([tx, tz], i) => {
        dummy.position.set(tx, 0.74, tz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        tops.setMatrixAt(i, dummy.matrix);

        dummy.position.set(tx, 0.36, tz);
        dummy.updateMatrix();
        legs.setMatrixAt(i, dummy.matrix);

        for (const [ox, oz] of [
          [0.95, 0],
          [-0.95, 0],
          [0, 0.95],
          [0, -0.95],
        ]) {
          dummy.position.set(tx + ox, 0.24, tz + oz);
          dummy.updateMatrix();
          chairs.setMatrixAt(cIdx, dummy.matrix);
          cIdx += 1;
        }
      });

      tops.instanceMatrix.needsUpdate = true;
      legs.instanceMatrix.needsUpdate = true;
      chairs.instanceMatrix.needsUpdate = true;
      fg.add(tops, legs, chairs);
    }
  }

  // 6F: 151 MULTIPLEX CINEMA (Lobby Snack Bar + Poster Lightboxes + 4 Walkable Theater Halls)
  {
    const fl6Spec = floorMap?.get(6);
    const fg6 = new THREE.Group();
    fg6.name = 'MallInterior_6F';
    fg6.position.y = fl6Spec ? fl6Spec.y : 24.4;
    parentGroup.add(fg6);
    mallFloorInteriorGroups.set(6, fg6);

    const floorH = fl6Spec ? fl6Spec.height : 4.8;

    // 1. Cinema Ticket & Popcorn Concourse Bar (north promenade z=-56)
    const snackCounter = new THREE.Mesh(
      new THREE.BoxGeometry(22, 1.15, 2.4),
      new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.45 }),
    );
    snackCounter.position.set(0, 0.58, -56);
    const snackSign = new THREE.Mesh(
      new THREE.BoxGeometry(18, 1.3, 0.35),
      new THREE.MeshBasicMaterial({
        map: createShopSignTexture('151 CINEMA · POPCORN & TICKET', '6F 멀티플렉스 · 1관~4관', '#450a0a', '#fbbf24'),
      }),
    );
    snackSign.position.set(0, 3.6, -56.5);
    fg6.add(snackCounter, snackSign);

    // 2. 4 Walkable Stadium-Seating Theater Auditoriums (1관 IMAX, 2관 DOLBY, 3관, 4관)
    const seatGeo = new THREE.BoxGeometry(0.75, 0.72, 0.72);
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.65 });
    const stepDeckMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });

    const hallAnglesDeg = [35, 145, 215, 325];
    const hallNames = [
      ['1관 IMAX', '4K LASER PROJECTION'],
      ['2관 DOLBY ATMOS', '프리미엄 사운드관'],
      ['3관 RECLINER', '컴포트 리클라이너관'],
      ['4관 SCREEN-X', '270° 파노라마 상영관'],
    ];

    hallAnglesDeg.forEach((deg, hIdx) => {
      const ang = THREE.MathUtils.degToRad(deg);
      const hg = new THREE.Group();
      hg.position.set(Math.cos(ang) * 94, 0, Math.sin(ang) * 94);
      hg.rotation.y = -ang - Math.PI / 2;

      const hallW = 32;
      const hallD = 28;
      const wallH = floorH - 0.5;

      // Dark acoustic walls + wide open entry on promenade side (+z = +13)
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(hallW, wallH, 0.4), darkWallMat);
      backWall.position.set(0, wallH * 0.5, -hallD * 0.5);
      const wallL = new THREE.Mesh(new THREE.BoxGeometry(0.4, wallH, hallD), darkWallMat);
      wallL.position.set(-hallW * 0.5, wallH * 0.5, 0);
      const wallR = new THREE.Mesh(new THREE.BoxGeometry(0.4, wallH, hallD), darkWallMat);
      wallR.position.set(hallW * 0.5, wallH * 0.5, 0);
      hg.add(backWall, wallL, wallR);

      // Theater entrance portal sign
      const [hTitle, hSub] = hallNames[hIdx];
      const portalHeader = new THREE.Mesh(
        new THREE.BoxGeometry(hallW - 1, 1.2, 0.4),
        new THREE.MeshBasicMaterial({ map: createShopSignTexture(hTitle, hSub, '#18181b', '#facc15') }),
      );
      portalHeader.position.set(0, wallH - 0.65, hallD * 0.5);
      hg.add(portalHeader);

      // Giant glowing widescreen movie screen on back wall
      const screenH = Math.min(3.6, wallH - 0.8);
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(hallW - 4.5, screenH),
        new THREE.MeshBasicMaterial({ map: createCinemaScreenTexture(hTitle, hSub) }),
      );
      screen.position.set(0, screenH * 0.5 + 0.45, -hallD * 0.5 + 0.35);
      hg.add(screen);

      // Tiered stadium seating risers + red velvet seats (5 rows x 14 seats)
      const rows = 5;
      const seatsPerRow = 14;
      const seatInst = new THREE.InstancedMesh(seatGeo, seatMat, rows * seatsPerRow);
      const dummy = new THREE.Object3D();
      let sIdx = 0;

      for (let r = 0; r < rows; r += 1) {
        const rz = -2.0 + r * 2.5;
        const ry = 0.25 + r * 0.36;
        const riser = new THREE.Mesh(new THREE.BoxGeometry(hallW - 5, ry, 2.3), stepDeckMat);
        riser.position.set(0, ry * 0.5, rz);
        hg.add(riser);

        for (let c = 0; c < seatsPerRow; c += 1) {
          const sx = -10.4 + c * 1.6;
          dummy.position.set(sx, ry + 0.36, rz);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          seatInst.setMatrixAt(sIdx, dummy.matrix);
          sIdx += 1;
        }
      }
      seatInst.instanceMatrix.needsUpdate = true;
      hg.add(seatInst);
      fg6.add(hg);
    });
    // 6F Concourse Waiting Lounge Sofas & Garden Planters around r = 42..58m
    for (const deg of [45, 135, 225, 315]) {
      const ang = THREE.MathUtils.degToRad(deg);
      const lx = Math.cos(ang) * 44;
      const lz = Math.sin(ang) * 44;
      const sofa = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.72, 1.6), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 }));
      sofa.position.set(lx, 0.36, lz);
      sofa.rotation.y = -ang;
      const table = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.48, 12), walnutMat);
      table.position.set(Math.cos(ang) * 47, 0.24, Math.sin(ang) * 47);
      fg6.add(sofa, table);
    }
  }

  function updateMallVisibility(cameraPos, activeFloor = null) {
    if (!parentGroup.visible) return;

    const rHoriz = Math.hypot(cameraPos.x, cameraPos.z);
    const nearMall = cameraPos.y <= 55.0 && rHoriz <= 195.0;

    if (!nearMall && (activeFloor === null || activeFloor > 6 || activeFloor < 1)) {
      for (const fg of mallFloorInteriorGroups.values()) {
        fg.visible = false;
      }
      return;
    }

    if (activeFloor !== null && activeFloor >= 1 && activeFloor <= 6) {
      for (const [fNum, fg] of mallFloorInteriorGroups.entries()) {
        fg.visible = Math.abs(fNum - activeFloor) <= 1;
      }
      return;
    }

    for (const fg of mallFloorInteriorGroups.values()) {
      fg.visible = true;
    }
  }

  return {
    mallFloorInteriorGroups,
    updateMallVisibility,
  };
}
