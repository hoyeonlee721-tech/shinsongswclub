import * as THREE from 'three';

let midClassroomTexCache = null;
let midEndWallTexCache = null;
let midGymTexCache = null;
let elemClassroomTexCache = null;
let elemEndWallTexCache = null;
let elemGymTexCache = null;
let sandFieldTexCache = null;
let bballCourtTexCache = null;
let parkingTexCache = null;

function createMidClassroomTexture() {
  if (midClassroomTexCache) return midClassroomTexCache;
  const wPx = 1024;
  const hPx = 512;
  const c = document.createElement('canvas');
  c.width = wPx;
  c.height = hPx;
  const ctx = c.getContext('2d');

  // Terracotta-orange brick base + light gray classroom window bays (step_62_shot_1.png)
  ctx.fillStyle = '#b4653d';
  ctx.fillRect(0, 0, wPx, hPx);

  const floors = 4;
  const floorH = hPx / floors;
  const bays = 4;
  const bayW = wPx / bays;

  // Light-gray concrete/stone panels across classroom bays
  for (let b = 0; b < bays; b += 1) {
    const bx = b * bayW;
    if (b === 0) {
      // Teal-green glass curtain-wall stairwell corner
      ctx.fillStyle = '#266a6d';
      ctx.fillRect(bx + 18, 12, bayW * 0.48, hPx - 16);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 3;
      for (let f = 1; f < floors; f += 1) {
        ctx.beginPath();
        ctx.moveTo(bx + 18, f * floorH);
        ctx.lineTo(bx + 18 + bayW * 0.48, f * floorH);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = '#dfe3e8';
      ctx.fillRect(bx + 10, 14, bayW - 20, hPx - 28);
    }
  }

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    // Terracotta horizontal spandrel bands
    ctx.fillStyle = '#a45632';
    ctx.fillRect(0, y, wPx, floorH * 0.22);

    for (let b = 1; b < bays; b += 1) {
      const bx = b * bayW;
      // White-framed 3-pane horizontal classroom windows
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(bx + 22, y + floorH * 0.28, bayW - 44, floorH * 0.58);
      ctx.fillStyle = '#334d5c';
      const paneW = (bayW - 56) / 3;
      for (let p = 0; p < 3; p += 1) {
        ctx.fillRect(bx + 26 + p * (paneW + 2), y + floorH * 0.32, paneW - 2, floorH * 0.5);
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  midClassroomTexCache = tex;
  return tex;
}

function createMidEndWallTexture() {
  if (midEndWallTexCache) return midEndWallTexCache;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#b4653d';
  ctx.fillRect(0, 0, 256, 512);

  // Horizontal concrete cornice bands
  ctx.fillStyle = '#d6cfc7';
  for (let y = 110; y < 480; y += 116) {
    ctx.fillRect(0, y, 256, 8);
  }

  // Decorative diamond brick motifs & diagonal triangle relief (step_62_shot_1 & step_58)
  ctx.strokeStyle = '#7c3f23';
  ctx.lineWidth = 4;
  for (const cy of [80, 196, 312, 428]) {
    ctx.beginPath();
    ctx.moveTo(128, cy - 22);
    ctx.lineTo(154, cy);
    ctx.lineTo(128, cy + 22);
    ctx.lineTo(102, cy);
    ctx.closePath();
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  midEndWallTexCache = tex;
  return tex;
}

function createMidGymTexture() {
  if (midGymTexCache) return midGymTexCache;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#b4653d';
  ctx.fillRect(0, 0, 512, 256);
  // Tall vertical teal curtain-wall strips + clerestory ribbon windows
  ctx.fillStyle = '#266a6d';
  ctx.fillRect(54, 24, 96, 208);
  ctx.fillRect(362, 24, 96, 208);
  ctx.fillStyle = '#334d5c';
  ctx.fillRect(178, 36, 156, 48);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  midGymTexCache = tex;
  return tex;
}

function createElemClassroomTexture() {
  if (elemClassroomTexCache) return elemClassroomTexCache;
  const wPx = 1024;
  const hPx = 512;
  const c = document.createElement('canvas');
  c.width = wPx;
  c.height = hPx;
  const ctx = c.getContext('2d');

  // Warm tan / light-beige brick cladding (step_54.png)
  ctx.fillStyle = '#bfa27e';
  ctx.fillRect(0, 0, wPx, hPx);

  const floors = 4;
  const floorH = hPx / floors;
  const bays = 4;
  const bayW = wPx / bays;

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    // Pale stone horizontal spandrel band
    ctx.fillStyle = '#d9cfc1';
    ctx.fillRect(0, y, wPx, floorH * 0.16);

    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      if (b === 0) {
        // Vertical teal/blue-green tinted curtain-wall stair tower
        ctx.fillStyle = '#2b7075';
        ctx.fillRect(bx + 18, 10, bayW * 0.45, hPx - 16);
      } else {
        // Dark-bronze/brown-framed 3-pane rectangular classroom windows
        ctx.fillStyle = '#4a3d33';
        ctx.fillRect(bx + 18, y + floorH * 0.24, bayW - 36, floorH * 0.62);
        ctx.fillStyle = '#384c59';
        const paneW = (bayW - 48) / 3;
        for (let p = 0; p < 3; p += 1) {
          ctx.fillRect(bx + 22 + p * (paneW + 2), y + floorH * 0.28, paneW - 2, floorH * 0.54);
        }
      }
    }
  }

  // Blue-lettered "인천신송초등학교" cornice sign at top
  ctx.fillStyle = '#e5dfd5';
  ctx.fillRect(wPx * 0.3, 4, wPx * 0.4, 30);
  ctx.fillStyle = '#1d4ed8';
  ctx.font = 'bold 20px "Malgun Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('인천신송초등학교', wPx * 0.5, 26);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  elemClassroomTexCache = tex;
  return tex;
}

function createElemEndWallTexture() {
  if (elemEndWallTexCache) return elemEndWallTexCache;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#bfa27e';
  ctx.fillRect(0, 0, 256, 512);

  // Stylized dark-brown brick mountain-and-cloud relief + diamond accents (step_54.png)
  ctx.strokeStyle = '#6f533a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(40, 280);
  ctx.lineTo(100, 200);
  ctx.lineTo(148, 250);
  ctx.lineTo(190, 210);
  ctx.lineTo(220, 280);
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(128, 130, 48, 16, 0, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  elemEndWallTexCache = tex;
  return tex;
}

function createElemGymTexture() {
  if (elemGymTexCache) return elemGymTexCache;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#bfa27e';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#d9cfc1';
  ctx.fillRect(0, 0, 512, 26);
  ctx.fillStyle = '#384c59';
  for (let x = 32; x < 480; x += 64) {
    ctx.fillRect(x, 38, 44, 42);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  elemGymTexCache = tex;
  return tex;
}

function createSandFieldTexture() {
  if (sandFieldTexCache) return sandFieldTexCache;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#cbb792';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle white soccer & track lines
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, 464, 208);
  ctx.beginPath();
  ctx.moveTo(256, 24);
  ctx.lineTo(256, 232);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(256, 128, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeRect(24, 72, 48, 112);
  ctx.strokeRect(440, 72, 48, 112);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  sandFieldTexCache = tex;
  return tex;
}

function createBasketballCourtTexture() {
  if (bballCourtTexCache) return bballCourtTexCache;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 192;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#256b5e';
  ctx.fillRect(0, 0, 256, 192);
  ctx.fillStyle = '#1d4d44';
  ctx.fillRect(20, 20, 216, 152);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, 216, 152);
  ctx.beginPath();
  ctx.moveTo(128, 20);
  ctx.lineTo(128, 172);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(128, 96, 22, 0, Math.PI * 2);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  bballCourtTexCache = tex;
  return tex;
}

function createSchoolParkingTexture() {
  if (parkingTexCache) return parkingTexCache;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#474e57';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#e2e8f0';
  for (let i = 0; i <= 10; i += 1) {
    ctx.fillRect(0, i * 25.6 - 1, 256, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  parkingTexCache = tex;
  return tex;
}

function buildTexturedWing(pts, wallH, frontMat, sideMat, roofColor, roofKind = 'pitched', name = 'SchoolWing') {
  const g = new THREE.Group();
  g.name = name;
  const tileSpanM = 28;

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

    if (segLen <= 14.5) {
      sidePos.push(p0.x, 0, p0.z, p1.x, 0, p1.z, p1.x, wallH, p1.z, p0.x, wallH, p0.z);
      sideUvs.push(0, 0, 1, 0, 1, 1, 0, 1);
      sideIdx.push(sideV, sideV + 1, sideV + 2, sideV, sideV + 2, sideV + 3);
      sideV += 4;
    } else {
      const u0 = s / tileSpanM;
      s += segLen;
      const u1 = s / tileSpanM;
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
    const fm = new THREE.Mesh(fg, frontMat);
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
    const sm = new THREE.Mesh(sg, sideMat);
    sm.castShadow = true;
    sm.receiveShadow = true;
    g.add(sm);
  }

  // Roof slab / pitched or barrel-vault cap
  const roofShape = new THREE.Shape();
  pts.forEach((p, idx) => {
    if (idx === 0) roofShape.moveTo(p.x, -p.z);
    else roofShape.lineTo(p.x, -p.z);
  });
  roofShape.closePath();

  const roofMat = new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.78, side: THREE.DoubleSide });
  const roofBase = new THREE.Mesh(new THREE.ShapeGeometry(roofShape), roofMat);
  roofBase.rotation.x = -Math.PI / 2;
  roofBase.position.y = wallH;
  roofBase.receiveShadow = true;
  g.add(roofBase);

  if (roofKind === 'pitched' || roofKind === 'barrel') {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const spanX = maxX - minX;
    const spanZ = maxZ - minZ;

    if (roofKind === 'barrel') {
      const alongX = spanX >= spanZ;
      const r = (alongX ? spanZ : spanX) * 0.46;
      const len = (alongX ? spanX : spanZ) * 0.94;
      const arch = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r, len, 18, 1, false, 0, Math.PI),
        roofMat,
      );
      arch.rotation.z = Math.PI / 2;
      if (!alongX) arch.rotation.y = Math.PI / 2;
      // Local +X maps to world +Y after rotation.z = PI/2, so scale.x flattens arch height
      arch.scale.set(0.24, 1, 1);
      arch.position.set(cx, wallH, cz);
      arch.castShadow = true;
      g.add(arch);
    }
  }

  return g;
}

export function buildShinsongSchoolBuildingFromFootprint(pts, cx, cz, wayId, pLocal) {
  // Shinsong Middle School: way/228340928 (main), way/228340934 (barrel-vault gym), way/228340927 (annex)
  if (wayId === 228340934 || (pLocal.x < 0 && pLocal.z < 592 && pLocal.x > -62)) {
    const mat = new THREE.MeshStandardMaterial({ map: createMidGymTexture(), roughness: 0.82, side: THREE.DoubleSide });
    return {
      group: buildTexturedWing(pts, 13.5, mat, mat, '#9cc0d9', 'barrel', 'ShinsongMid-Gym'),
      heightM: 13.5,
      name: '신송중학교 체육관',
    };
  }
  if (wayId === 228340927 || (pLocal.x < -64 && pLocal.z > 615)) {
    const mat = new THREE.MeshStandardMaterial({ map: createMidEndWallTexture(), roughness: 0.82, side: THREE.DoubleSide });
    return {
      group: buildTexturedWing(pts, 7.2, mat, mat, '#2e7a72', 'flat', 'ShinsongMid-Annex'),
      heightM: 7.2,
      name: '신송중학교 남측 별관',
    };
  }
  if (wayId === 228340928 || pLocal.x < 0) {
    const frontMat = new THREE.MeshStandardMaterial({ map: createMidClassroomTexture(), roughness: 0.8, side: THREE.DoubleSide });
    const sideMat = new THREE.MeshStandardMaterial({ map: createMidEndWallTexture(), roughness: 0.82, side: THREE.DoubleSide });
    return {
      group: buildTexturedWing(pts, 14.4, frontMat, sideMat, '#a34e36', 'pitched', 'ShinsongMid-Main'),
      heightM: 14.4,
      name: '신송중학교 본관·교사동',
    };
  }

  // Incheon Shinsong Elementary School: way/228340930 (terracotta gym), way/228340929 (main)
  if (wayId === 228340930 || (pLocal.x >= 90 && pLocal.z < 592)) {
    const mat = new THREE.MeshStandardMaterial({ map: createElemGymTexture(), roughness: 0.82, side: THREE.DoubleSide });
    return {
      group: buildTexturedWing(pts, 13.5, mat, mat, '#b8633e', 'pitched', 'ShinsongElem-Gym'),
      heightM: 13.5,
      name: '인천신송초등학교 체육관',
    };
  }

  const frontMat = new THREE.MeshStandardMaterial({ map: createElemClassroomTexture(), roughness: 0.8, side: THREE.DoubleSide });
  const sideMat = new THREE.MeshStandardMaterial({ map: createElemEndWallTexture(), roughness: 0.82, side: THREE.DoubleSide });
  return {
    group: buildTexturedWing(pts, 14.4, frontMat, sideMat, '#2d786c', 'pitched', 'ShinsongElem-Main'),
    heightM: 14.4,
    name: '인천신송초등학교 본관·교사동',
  };
}

/**
 * Builds detailed campus grounds, sand sports fields with goalposts, basketball & multipurpose courts,
 * blue-green shade canopies, school gates, fences, sports netting, parking lots, and trees
 * for both 신송중학교 and 인천신송초등학교 in AAA036.
 */
export function buildShinsongSchoolsLandscaping({ parcelLocalToWorld }) {
  const group = new THREE.Group();
  group.name = 'ShinsongSchoolsLandscapingGroup';

  const toWorld = (px, pz) => parcelLocalToWorld(px, pz);
  const wOrigin = toWorld(0, 0);
  const wPlusX = toWorld(10, 0);
  const parcelYaw = Math.atan2(-(wPlusX.z - wOrigin.z), wPlusX.x - wOrigin.x);

  const placePad = (px, pz, w, d, y, mat, yawLocal = 0) => {
    const wp = toWorld(px, pz);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    m.rotation.order = 'YXZ';
    m.rotation.y = parcelYaw + (yawLocal * Math.PI) / 180;
    m.rotation.x = -Math.PI / 2;
    m.position.set(wp.x, y, wp.z);
    m.receiveShadow = true;
    group.add(m);
  };

  const placeBox = (px, pz, w, d, h, y, mat, yawLocal = 0) => {
    const wp = toWorld(px, pz);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(wp.x, y, wp.z);
    m.rotation.y = parcelYaw + (yawLocal * Math.PI) / 180;
    m.castShadow = h > 0.25;
    m.receiveShadow = true;
    group.add(m);
  };

  const addSoccerGoals = (px1, pz1, px2, pz2, alongZ = true) => {
    const goalMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.5 });
    for (const [gx, gz] of [[px1, pz1], [px2, pz2]]) {
      if (alongZ) {
        placeBox(gx - 2.6, gz, 0.14, 0.14, 2.2, 1.1, goalMat);
        placeBox(gx + 2.6, gz, 0.14, 0.14, 2.2, 1.1, goalMat);
        placeBox(gx, gz, 5.3, 0.14, 0.14, 2.2, goalMat);
      } else {
        placeBox(gx, gz - 2.6, 0.14, 0.14, 2.2, 1.1, goalMat);
        placeBox(gx, gz + 2.6, 0.14, 0.14, 2.2, 1.1, goalMat);
        placeBox(gx, gz, 0.14, 5.3, 0.14, 2.2, goalMat);
      }
    }
  };

  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c4033', roughness: 0.94 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#3b7537', roughness: 0.9 });
  const pineMat = new THREE.MeshStandardMaterial({ color: '#1f4e32', roughness: 0.92 });
  const addTree = (px, pz, pine = false, scale = 1.0) => {
    const wp = toWorld(px, pz);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * scale, 0.24 * scale, 2.3 * scale, 6), trunkMat);
    trunk.position.set(wp.x, 1.15 * scale, wp.z);
    const crown = new THREE.Mesh(
      pine ? new THREE.ConeGeometry(1.7 * scale, 4.2 * scale, 7) : new THREE.DodecahedronGeometry(1.8 * scale, 1),
      pine ? pineMat : leafMat,
    );
    crown.position.set(wp.x, (pine ? 3.8 : 3.2) * scale, wp.z);
    crown.castShadow = true;
    group.add(trunk, crown);
  };

  const courtyardMat = new THREE.MeshStandardMaterial({
    color: '#737880',
    roughness: 0.92,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const grassMat = new THREE.MeshStandardMaterial({
    color: '#3f633b',
    roughness: 0.95,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const sandMat = new THREE.MeshStandardMaterial({ map: createSandFieldTexture(), roughness: 0.94 });
  const bballMat = new THREE.MeshStandardMaterial({ map: createBasketballCourtTexture(), roughness: 0.88 });
  const parkingMat = new THREE.MeshStandardMaterial({ map: createSchoolParkingTexture(), roughness: 0.9 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: '#2b8a82', transparent: true, opacity: 0.78, roughness: 0.45 });
  const stoneGateMat = new THREE.MeshStandardMaterial({ color: '#cfc7b8', roughness: 0.82 });
  const whiteFenceMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.65 });
  const greenNetMat = new THREE.MeshStandardMaterial({ color: '#15803d', transparent: true, opacity: 0.45, roughness: 0.7, side: THREE.DoubleSide });

  // =========================================================================
  // 1. 신송중학교 캠퍼스 (pLocal.x in [-144, -14], pLocal.z in [550, 650])
  // =========================================================================
  placePad(-78, 600, 128, 96, 0.048, courtyardMat);
  placePad(-48, 602, 58, 32, 0.052, grassMat); // Landscaped inner courtyard

  // Sand sports field on SW side
  placePad(-115, 602, 46, 72, 0.06, sandMat, 90);
  addSoccerGoals(-115, 570, -115, 634, true);

  // Curved polycarbonate bicycle/spectator sheds along NW fence & NE edge
  placeBox(-115, 558, 34, 3.2, 2.7, 1.35, canopyMat);
  placeBox(-90, 598, 2.8, 36, 2.7, 1.35, canopyMat);

  // Green & teal multipurpose basketball court SE of sand field
  placePad(-108, 632, 22, 16, 0.065, bballMat);
  // Long green multipurpose/tennis court inside eastern courtyard
  placePad(-44, 606, 36, 15, 0.065, bballMat);

  // Sports netting along NW & SW field edges
  placeBox(-115, 554, 48, 0.15, 5.2, 2.6, greenNetMat);
  placeBox(-140, 602, 0.15, 82, 5.2, 2.6, greenNetMat);

  // Main gate pillars & white picket fence along 해돋이로56번길 (z=552)
  placeBox(-78, 553, 1.8, 1.8, 3.2, 1.6, stoneGateMat);
  placeBox(-66, 553, 1.8, 1.8, 3.2, 1.6, stoneGateMat);
  placeBox(-42, 553, 40, 0.25, 1.8, 0.9, whiteFenceMat);

  // =========================================================================
  // 2. 인천신송초등학교 캠퍼스 (pLocal.x in [-2, 128], pLocal.z in [542, 646])
  // =========================================================================
  placePad(63, 594, 126, 98, 0.048, courtyardMat);

  // Sand playground on SW side
  placePad(36, 598, 52, 66, 0.06, sandMat, 90);
  addSoccerGoals(36, 568, 36, 628, true);

  // Curved translucent polycarbonate shade canopies along NE edge of field
  placeBox(64, 596, 2.8, 42, 2.7, 1.35, canopyMat);

  // Front parking lot along NW front (inside fence) & east courtyard roundabout parking
  placePad(22, 558, 36, 14, 0.062, parkingMat);
  placePad(92, 596, 20, 14, 0.062, parkingMat);

  // Solar panel array on west end of front wing roof
  placeBox(44, 570, 12, 6, 0.35, 15.1, new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.35, metalness: 0.5 }));

  // Main gate (NW on 해돋이로56번길) + white fence with green leaf panels
  placeBox(28, 548, 1.9, 1.9, 3.4, 1.7, stoneGateMat);
  placeBox(16, 548, 1.9, 1.9, 3.4, 1.7, stoneGateMat);
  placeBox(64, 548, 66, 0.25, 1.8, 0.9, whiteFenceMat);

  // Perimeter trees along both school fronts & park boundary
  for (let x = -132; x <= 120; x += 18) {
    addTree(x, 546, x % 36 === 0, 0.95);
    addTree(x, 646, x % 36 === 0, 1.0);
  }
  for (let z = 556; z <= 640; z += 18) {
    addTree(-141, z, true, 1.0);
    addTree(124, z, false, 1.0);
  }

  return group;
}
