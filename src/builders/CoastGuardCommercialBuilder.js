import * as THREE from 'three';

const aaa005TexCache = new Map();
let kcgParkingTexCache = null;
let kcgFutsalTexCache = null;
let kcgTennisTexCache = null;
let aaa005PlazaTexCache = null;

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
 * 2026-08 Kakao Roadview verified facades for AAA005:
 * - 'kcg-main': Korea Coast Guard HQ (10F light cool-gray vertical fins + deep slate-blue curtain-wall bays + granite plinth + KCG badge)
 * - 'kcg-annex': Coast Guard 3F annex / civic hall (light cool-gray concrete panels + horizontal dark window bands)
 * - 'dreamcity': Dreamcity 8F (black-charcoal 1-2F granite podium + blue-teal curtain wall with gray grid + clinic/academy signage)
 * - 'millenium': Songdo Millenium 8F (dark 1-2F granite podium + cool-gray stone grid + teal horizontal ribbon glass + upper signage)
 */
function createAAA005FacadeTexture(kind = 'kcg-main') {
  if (aaa005TexCache.has(kind)) return aaa005TexCache.get(kind);

  const wPx = 1024;
  const hPx = kind === 'kcg-annex' ? 512 : 1024;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  if (kind === 'kcg-main') {
    ctx.fillStyle = '#dde2e8';
    ctx.fillRect(0, 0, wPx, hPx);

    const floors = 10;
    const floorH = hPx / floors;
    const podiumTop = hPx - floorH * 2;

    // Dark slate-gray granite 1-2F civic podium
    ctx.fillStyle = '#48515b';
    ctx.fillRect(0, podiumTop, wPx, hPx - podiumTop);
    ctx.fillStyle = '#2d343d';
    ctx.fillRect(0, podiumTop - 6, wPx, 8);

    // Upper 3-10F vertical glass bays alternating with silver-gray stone fins
    const bays = 8;
    const bayW = wPx / bays;
    for (let f = 0; f < floors; f += 1) {
      const y = f * floorH;
      const isPodium = y >= podiumTop - 2;
      ctx.fillStyle = isPodium ? '#2a3038' : '#b8c1cb';
      ctx.fillRect(0, y, wPx, isPodium ? 6 : 8);

      for (let b = 0; b < bays; b += 1) {
        const bx = b * bayW;
        if (isPodium) {
          ctx.fillStyle = '#283d4d';
          ctx.fillRect(bx + 14, y + floorH * 0.16, bayW - 28, floorH * 0.72);
          ctx.fillStyle = 'rgba(186, 224, 248, 0.22)';
          ctx.fillRect(bx + 18, y + floorH * 0.2, (bayW - 36) * 0.48, floorH * 0.56);
        } else {
          // Recessed deep blue-gray curtain-wall glazing framed by light stone fins
          ctx.fillStyle = '#2d4b5e';
          ctx.fillRect(bx + 16, y + floorH * 0.14, bayW - 32, floorH * 0.74);
          ctx.fillStyle = 'rgba(165, 212, 238, 0.22)';
          ctx.fillRect(bx + 20, y + floorH * 0.18, (bayW - 40) * 0.44, floorH * 0.6);
          ctx.fillStyle = '#cfd6de';
          ctx.fillRect(bx + bayW * 0.5 - 3, y + floorH * 0.14, 6, floorH * 0.74);
        }
      }
    }

    // Coast Guard wave stripe & Korean emblem banner on upper fascia + entrance sign
    ctx.fillStyle = '#0f3c73';
    ctx.fillRect(wPx * 0.3, 18, wPx * 0.4, 46);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(wPx * 0.3, 56, wPx * 0.4, 7);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 26px "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('해양경찰청', wPx * 0.5, 39);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(wPx * 0.34, podiumTop + 6, wPx * 0.32, 32);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 17px "Malgun Gothic", sans-serif';
    ctx.fillText('KOREA COAST GUARD', wPx * 0.5, podiumTop + 22);
  } else if (kind === 'kcg-annex') {
    ctx.fillStyle = '#e3e6eb';
    ctx.fillRect(0, 0, wPx, hPx);

    const floors = 3;
    const floorH = hPx / floors;
    ctx.fillStyle = '#555d66';
    ctx.fillRect(0, hPx - floorH * 0.35, wPx, floorH * 0.35);

    for (let f = 0; f < floors; f += 1) {
      const y = f * floorH;
      ctx.fillStyle = '#c4cbd4';
      ctx.fillRect(0, y, wPx, 8);
      for (let b = 0; b < 6; b += 1) {
        const bx = b * (wPx / 6);
        ctx.fillStyle = '#334857';
        ctx.fillRect(bx + 18, y + floorH * 0.24, wPx / 6 - 36, floorH * 0.54);
        ctx.fillStyle = 'rgba(186, 224, 248, 0.22)';
        ctx.fillRect(bx + 22, y + floorH * 0.28, (wPx / 6 - 44) * 0.45, floorH * 0.42);
      }
    }
  } else if (kind === 'dreamcity') {
    // Dreamcity 8F: Blue-teal curtain wall with cool-gray grid + black granite 1-2F podium
    ctx.fillStyle = '#cfd6de';
    ctx.fillRect(0, 0, wPx, hPx);

    const floors = 8;
    const floorH = hPx / floors;
    const podiumTop = hPx - floorH * 2;

    ctx.fillStyle = '#1f2328';
    ctx.fillRect(0, podiumTop, wPx, hPx - podiumTop);

    const bays = 8;
    const bayW = wPx / bays;
    const upperSigns = [
      [1, 1, '서울시카고치과 · 톡스앤필', '#0f766e', '#ffffff'],
      [3, 5, 'DREAMCITY MEDICAL', '#1e3a8a', '#e0f2fe'],
      [5, 2, '미올한의원 · 클리닉', '#b91c1c', '#ffffff'],
      [6, 1, '함께하는교회 · 스터디', '#334155', '#fde047'],
    ];

    for (let f = 0; f < floors; f += 1) {
      const y = f * floorH;
      const isPodium = y >= podiumTop - 2;
      ctx.fillStyle = isPodium ? '#11151a' : '#bcc4ce';
      ctx.fillRect(0, y, wPx, isPodium ? 10 : 12);

      for (let b = 0; b < bays; b += 1) {
        const bx = b * bayW;
        if (isPodium) {
          ctx.fillStyle = '#243442';
          ctx.fillRect(bx + 6, y + floorH * 0.16, bayW - 12, floorH * 0.78);
          ctx.fillStyle = 'rgba(254, 240, 138, 0.2)';
          ctx.fillRect(bx + 10, y + floorH * 0.22, (bayW - 20) * 0.52, floorH * 0.58);
        } else {
          ctx.fillStyle = (f + b) % 3 === 0 ? '#3d799b' : '#2f6282';
          ctx.fillRect(bx + 5, y + floorH * 0.14, bayW - 10, floorH * 0.8);
          ctx.fillStyle = 'rgba(205, 236, 252, 0.25)';
          ctx.fillRect(bx + 8, y + floorH * 0.18, (bayW - 16) * 0.45, floorH * 0.52);
          ctx.fillStyle = '#263340';
          ctx.fillRect(bx + bayW * 0.5 - 1.5, y + floorH * 0.14, 3, floorH * 0.8);
        }
      }

      if (f === floors - 2) {
        // Black fascia band with "드림시티" silver lettering + 1F/2F shop banners
        ctx.fillStyle = '#181c20';
        ctx.fillRect(0, y, wPx, 28);
        ctx.fillStyle = '#e5e7eb';
        ctx.font = 'bold 20px "Malgun Gothic", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('드림시티  DREAMCITY', wPx * 0.5, y + 14);
      } else if (f === floors - 1) {
        for (const [sx, lbl, bg, fg] of [
          [40, '교촌치킨 · 1F', '#991b1b', '#ffffff'],
          [320, '드림약국 · 카페', '#15803d', '#ffffff'],
          [660, '하나은행 · 편의점', '#0369a1', '#ffffff'],
        ]) {
          ctx.fillStyle = bg;
          ctx.fillRect(sx, y + 4, 240, 26);
          ctx.fillStyle = fg;
          ctx.font = 'bold 15px "Malgun Gothic", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(lbl, sx + 120, y + 17);
        }
      }
    }

    for (const [fl, bxIdx, text, bg, fg] of upperSigns) {
      const sy = fl * floorH + floorH * 0.7;
      const sx = bxIdx * bayW + 12;
      ctx.fillStyle = bg;
      ctx.fillRect(sx, sy, 230, 26);
      ctx.fillStyle = fg;
      ctx.font = 'bold 14px "Malgun Gothic", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, sx + 115, sy + 13);
    }
  } else {
    // Songdo Millenium 8F: Cool-gray stone/panel horizontal bands + teal-blue-gray ribbon glazing + dark 1-2F podium
    ctx.fillStyle = '#d8dde3';
    ctx.fillRect(0, 0, wPx, hPx);

    const floors = 8;
    const floorH = hPx / floors;
    const podiumTop = hPx - floorH * 2;

    ctx.fillStyle = '#252a30';
    ctx.fillRect(0, podiumTop, wPx, hPx - podiumTop);

    const bays = 8;
    const bayW = wPx / bays;
    for (let f = 0; f < floors; f += 1) {
      const y = f * floorH;
      const isPodium = y >= podiumTop - 2;
      if (!isPodium) {
        ctx.fillStyle = '#c4cbd3';
        ctx.fillRect(0, y, wPx, floorH * 0.28);
      }

      for (let b = 0; b < bays; b += 1) {
        const bx = b * bayW;
        if (isPodium) {
          ctx.fillStyle = '#263642';
          ctx.fillRect(bx + 8, y + floorH * 0.16, bayW - 16, floorH * 0.76);
        } else {
          ctx.fillStyle = '#3b6978';
          ctx.fillRect(bx + 6, y + floorH * 0.28, bayW - 12, floorH * 0.66);
          ctx.fillStyle = 'rgba(205, 235, 245, 0.24)';
          ctx.fillRect(bx + 10, y + floorH * 0.32, (bayW - 20) * 0.48, floorH * 0.45);
          ctx.fillStyle = '#2d3742';
          ctx.fillRect(bx + bayW * 0.5 - 1.5, y + floorH * 0.28, 3, floorH * 0.66);
        }
      }

      if (f === 0) {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(wPx * 0.06, y + 6, 260, 28);
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 17px "Malgun Gothic", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('22세기서울 · 송도밀레니엄', wPx * 0.06 + 130, y + 20);
      } else if (f === 2) {
        ctx.fillStyle = '#1d4ed8';
        ctx.fillRect(wPx * 0.55, y + 6, 240, 26);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 15px "Malgun Gothic", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('내과 · 정형외과 · 어학원', wPx * 0.55 + 120, y + 19);
      } else if (f === floors - 2) {
        ctx.fillStyle = '#111827';
        ctx.fillRect(0, y, wPx, 26);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 18px "Malgun Gothic", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('송도 밀레니엄  MAD MEN · CAFE', wPx * 0.5, y + 13);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  aaa005TexCache.set(kind, tex);
  return tex;
}

function getKcgParkingTexture() {
  if (kcgParkingTexCache) return kcgParkingTexCache;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#40464f';
  ctx.fillRect(0, 0, 512, 512);

  // Double-row parking bays with central driving lane
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.85)';
  ctx.lineWidth = 3;
  for (const [y0, y1] of [
    [18, 128],
    [192, 318],
    [382, 494],
  ]) {
    ctx.strokeRect(20, y0, 472, y1 - y0);
    for (let x = 20; x <= 492; x += 34) {
      ctx.beginPath();
      ctx.moveTo(x, y0);
      ctx.lineTo(x, y1);
      ctx.stroke();
    }
  }
  // Green EV charging spots near SE row
  ctx.fillStyle = '#15803d';
  ctx.fillRect(360, 384, 96, 108);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 16px "Malgun Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EV', 408, 444);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  kcgParkingTexCache = tex;
  return tex;
}

function getKcgFutsalTexture() {
  if (kcgFutsalTexCache) return kcgFutsalTexCache;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 384;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2d6e43';
  ctx.fillRect(0, 0, 512, 384);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let x = 0; x < 512; x += 64) {
    ctx.fillRect(x, 0, 32, 384);
  }
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, 464, 336);
  ctx.beginPath();
  ctx.moveTo(256, 24);
  ctx.lineTo(256, 360);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(256, 192, 46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeRect(24, 106, 68, 172);
  ctx.strokeRect(420, 106, 68, 172);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  kcgFutsalTexCache = tex;
  return tex;
}

function getKcgTennisTexture() {
  if (kcgTennisTexCache) return kcgTennisTexCache;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 384;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#b4ab99';
  ctx.fillRect(0, 0, 512, 384);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4;
  ctx.strokeRect(44, 44, 424, 296);
  ctx.strokeRect(44, 82, 424, 220);
  ctx.beginPath();
  ctx.moveTo(256, 44);
  ctx.lineTo(256, 340);
  ctx.moveTo(136, 82);
  ctx.lineTo(136, 302);
  ctx.moveTo(376, 82);
  ctx.lineTo(376, 302);
  ctx.moveTo(136, 192);
  ctx.lineTo(376, 192);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  kcgTennisTexCache = tex;
  return tex;
}

function getAAA005PlazaTexture() {
  if (aaa005PlazaTexCache) return aaa005PlazaTexCache;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#bfc5cc';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    for (let x = 0; x < 256; x += 16) {
      if (((x + y) / 16) % 2 === 0) {
        ctx.fillStyle = '#aeb5bd';
        ctx.fillRect(x, y, 16, 16);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 6);
  aaa005PlazaTexCache = tex;
  return tex;
}

function buildExtrudedBuilding(pts, wallH, wallMat, roofHex, name) {
  const g = new THREE.Group();
  g.name = name;

  const pos = [];
  const uvs = [];
  const idx = [];
  let vOff = 0;
  let dist = 0;
  const tileSpan = 34;

  for (let i = 0; i < pts.length - 1; i += 1) {
    const a = pts[i];
    const b = pts[i + 1];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len < 0.25) continue;
    const u0 = dist / tileSpan;
    dist += len;
    const u1 = dist / tileSpan;

    pos.push(a.x, 0, a.z, b.x, 0, b.z, b.x, wallH, b.z, a.x, wallH, a.z);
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
  roof.position.y = wallH + 0.04;
  roof.receiveShadow = true;
  g.add(roof);

  return g;
}

/**
 * Builds custom AAA005 buildings from their exact OSM footprints:
 * - 송도 밀레니엄 (way/312657895, 8F, bright emerald-green roof + penthouse)
 * - 드림시티 (way/313555547, 8F, deep green roof + central skylight courtyard)
 * - 해양경찰청 본청 (way/313798760, 10F, white/slate HQ + Save Life sculptural canopy + atrium + mast)
 * - 해양경찰청 부속동 3개 (3F each; SE annex features Skyview-verified white dome)
 */
export function buildAAA005BuildingFromFootprint(pts, cx, cz, wayId, pLocal, parcelLocalToWorld) {
  let kind = 'kcg-annex';
  let wallH = 11.0;
  let floors = 3;
  let roofHex = '#cfd5dc';
  let labelName = '해양경찰청 부속동';

  if (wayId === 312657895 || (pLocal.x >= 85 && pLocal.z <= -195)) {
    kind = 'millenium';
    wallH = 33.0;
    floors = 8;
    roofHex = '#3c8c64';
    labelName = '송도 밀레니엄';
  } else if (wayId === 313555547 || (pLocal.x >= -30 && pLocal.x < 85 && pLocal.z <= -195)) {
    kind = 'dreamcity';
    wallH = 31.0;
    floors = 8;
    roofHex = '#226b54';
    labelName = '드림시티';
  } else if (wayId === 313798760 || (pLocal.x <= -122 && pLocal.z <= -155)) {
    kind = 'kcg-main';
    wallH = 40.0;
    floors = 10;
    roofHex = '#d5dbe2';
    labelName = '해양경찰청 본청';
  } else if (wayId === 313798765 || pLocal.z >= -146) {
    kind = 'kcg-annex';
    wallH = 11.2;
    floors = 3;
    roofHex = '#d5dbe2';
    labelName = '해양경찰청 민원동';
  } else if (wayId === 313798761) {
    kind = 'kcg-annex';
    wallH = 11.5;
    floors = 3;
    roofHex = '#cbd2da';
    labelName = '해양경찰청 별관';
  }

  const wallMat = new THREE.MeshStandardMaterial({
    map: createAAA005FacadeTexture(kind),
    roughness: kind === 'dreamcity' ? 0.36 : kind === 'millenium' ? 0.52 : 0.62,
    metalness: kind === 'dreamcity' ? 0.34 : 0.18,
    side: THREE.DoubleSide,
  });

  const g = buildExtrudedBuilding(pts, wallH, wallMat, roofHex, `OsmAAA005-${labelName}`);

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
    return m;
  };

  if (kind === 'millenium') {
    const phMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.78 });
    const hvacMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.6 });
    addLocalBox(139, -226, 22, 14, 3.2, wallH + 1.6, phMat);
    addLocalBox(114, -236, 9, 7, 2.2, wallH + 1.1, hvacMat);
    addLocalBox(164, -218, 9, 7, 2.2, wallH + 1.1, hvacMat);
  } else if (kind === 'dreamcity') {
    // Central lightwell skylight & rooftop mechanical penthouses (Skyview verified)
    const glassMat = new THREE.MeshStandardMaterial({ color: '#47768f', roughness: 0.25, metalness: 0.35 });
    const parapetMat = new THREE.MeshStandardMaterial({ color: '#e5e7eb', roughness: 0.78 });
    addLocalBox(27, -224, 36, 18, 1.4, wallH + 0.7, parapetMat);
    addLocalBox(27, -224, 32, 14, 1.7, wallH + 0.85, glassMat);
    addLocalBox(54, -224, 10, 12, 2.8, wallH + 1.4, parapetMat);
    addLocalBox(0, -224, 10, 12, 2.8, wallH + 1.4, parapetMat);
  } else if (kind === 'kcg-main') {
    // Rooftop skylight atrium, green roof strips, radar mast & iconic white 'Save Life' boat crest
    const glassMat = new THREE.MeshStandardMaterial({ color: '#5b8ea8', roughness: 0.25, metalness: 0.3 });
    const phMat = new THREE.MeshStandardMaterial({ color: '#e5e7eb', roughness: 0.78 });
    const greenRoofMat = new THREE.MeshStandardMaterial({ color: '#4e7946', roughness: 0.88 });
    const mastMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.55, roughness: 0.4 });

    addLocalBox(-154, -196, 26, 20, 2.2, wallH + 1.1, glassMat);
    addLocalBox(-155, -218, 22, 12, 3.6, wallH + 1.8, phMat);
    addLocalBox(-156, -172, 18, 10, 0.35, wallH + 0.2, greenRoofMat);

    // Communication / radar mast on HQ roof
    const wpMast = parcelLocalToWorld(-154, -218);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.35, 11, 8), mastMat);
    mast.position.set(wpMast.x, wallH + 7.5, wpMast.z);
    g.add(mast);

    // Stylized white rescue-boat sculptural crest ('Save Life') cantilevered on SW HQ facade
    const wpBoat = parcelLocalToWorld(-176, -195);
    const hull = new THREE.Mesh(
      new THREE.ConeGeometry(2.4, 13.5, 4),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 }),
    );
    hull.position.set(wpBoat.x, wallH - 3.5, wpBoat.z);
    hull.rotation.z = Math.PI / 2;
    hull.rotation.y = parcelYaw + 0.45;
    hull.castShadow = true;
    g.add(hull);
  } else if (wayId === 313798765 || pLocal.z >= -146) {
    // SE annex white hemispherical roof dome (verified in Skyview)
    const wpDome = parcelLocalToWorld(-88, -128);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(5.6, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
      new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.55 }),
    );
    dome.position.set(wpDome.x, wallH, wpDome.z);
    dome.castShadow = true;
    g.add(dome);
  }

  return { group: g, heightM: wallH, floors, name: labelName };
}

/**
 * Builds Skyview & Roadview verified landscaping for AAA005:
 * - Block green lawn clipped inside AAA005 polygon
 * - Korea Coast Guard SW ceremonial granite forecourt, main gate, flagpole trio & monument
 * - Multi-aisle asphalt surface parking lot with EV bays
 * - Outdoor green turf futsal court (with 4-lamp floodlights) & tan tennis court
 * - Dreamcity & Songdo Millenium front checkerboard granite promenade, boxwood hedges & stone sculpture
 * - Perimeter Korean red pines, deciduous trees, white iron fence & natural stone retaining wall
 */
export function buildAAA005Landscaping({
  blockPolygon,
  parcelLocalToWorld,
  buildingFootprints,
}) {
  const group = new THREE.Group();
  group.name = 'AAA005CoastGuardCommercialLandscaping';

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

  // 1. Clipped AAA005 grass ground base matching the exact road-enclosed polygon (sits beneath road/sidewalk layers)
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
        color: '#496640',
        roughness: 0.94,
        polygonOffset: true,
        polygonOffsetFactor: 2,
        polygonOffsetUnits: 2,
      }),
    );
    base.rotation.x = -Math.PI / 2;
    base.position.y = 0.028;
    base.receiveShadow = true;
    group.add(base);
  }

  // 2. Coast Guard HQ SW Ceremonial Forecourt, Gatehouse, Flagpoles & Monument
  const plazaMat = new THREE.MeshStandardMaterial({ map: getAAA005PlazaTexture(), roughness: 0.85 });
  placeBox(-192, -182, 34, 72, 0.08, 0.055, plazaMat, 0);
  placeBox(-180, -135, 30, 32, 0.08, 0.055, plazaMat, 0);
  // Central square lawn garden inside SW forecourt
  placeBox(-196, -162, 16, 18, 0.14, 0.09, new THREE.MeshStandardMaterial({ color: '#4f7a44', roughness: 0.92 }), 0);

  // Main Gate Guardhouse & Granite Monument Sign (해양경찰청) along 해돋이로
  placeBox(-214, -172, 5.2, 7.2, 3.1, 1.55, new THREE.MeshStandardMaterial({ color: '#dce2e8', roughness: 0.72 }), 0);
  placeBox(-218, -148, 1.2, 4.4, 2.3, 1.15, new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.65 }), 0);
  const poleMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.6, roughness: 0.35 });
  for (const fz of [-174, -170, -166]) {
    placeBox(-203, fz, 0.14, 0.14, 8.5, 4.25, poleMat, 0);
  }

  // 3. Large Surface Parking Lot (NE of Coast Guard HQ)
  const parkingMat = new THREE.MeshStandardMaterial({ map: getKcgParkingTexture(), roughness: 0.9 });
  placeBox(-86, -220, 74, 56, 0.08, 0.06, parkingMat, 0);
  // Connecting asphalt driveway to 컨벤시아대로 & 신송로125번길
  const driveMat = new THREE.MeshStandardMaterial({ color: '#3f454e', roughness: 0.9 });
  placeBox(-56, -182, 10, 40, 0.07, 0.055, driveMat, 0);
  placeBox(-132, -140, 12, 62, 0.07, 0.055, driveMat, 0);

  // 4. Outdoor Sports Courts: Green Futsal Court + Tan Tennis Court + 4-Lamp Floodlights
  const futsalMat = new THREE.MeshStandardMaterial({ map: getKcgFutsalTexture(), roughness: 0.88 });
  const tennisMat = new THREE.MeshStandardMaterial({ map: getKcgTennisTexture(), roughness: 0.88 });
  placeBox(-48, -165, 28, 20, 0.09, 0.065, futsalMat, 0);
  placeBox(-42, -140, 26, 18, 0.09, 0.065, tennisMat, 0);

  // Green mesh fence posts & stadium floodlight masts around futsal court (Roadview verified)
  const fenceMat = new THREE.MeshStandardMaterial({ color: '#166534', roughness: 0.7 });
  placeBox(-48, -175, 28, 0.2, 2.8, 1.4, fenceMat, 0);
  placeBox(-48, -155, 28, 0.2, 2.8, 1.4, fenceMat, 0);
  placeBox(-62, -165, 0.2, 20, 2.8, 1.4, fenceMat, 0);
  placeBox(-34, -165, 0.2, 20, 2.8, 1.4, fenceMat, 0);

  const lampMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', emissive: '#e0f2fe', emissiveIntensity: 0.3 });
  for (const [fx, fz] of [
    [-61, -174],
    [-35, -174],
    [-61, -156],
    [-35, -156],
  ]) {
    placeBox(fx, fz, 0.24, 0.24, 10.5, 5.25, poleMat, 0);
    placeBox(fx, fz, 1.8, 0.5, 0.7, 10.6, lampMat, 0);
  }

  // 5. Dreamcity & Songdo Millenium Front Granite Promenade, Stone Sculpture & Rear Service Apron
  placeBox(80, -257, 224, 14, 0.08, 0.06, plazaMat, 0);
  placeBox(80, -195, 210, 12, 0.07, 0.055, driveMat, 0);
  // Outdoor stone plaza sculpture in front of Dreamcity (Roadview verified)
  placeBox(12, -254, 2.8, 2.8, 0.6, 0.3, new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.5 }), 0);
  placeBox(12, -254, 1.5, 1.2, 2.8, 2.0, new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.55 }), 0);

  // 6. White Iron Perimeter Fence (NW 컨벤시아대로) & Boulder Retaining Wall (SE 해돋이로120번길)
  const whiteFenceMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.5 });
  for (let x = -225; x <= -125; x += 16) {
    placeBox(x, -264, 14, 0.22, 1.15, 0.6, whiteFenceMat, 0);
  }
  const boulderMat = new THREE.MeshStandardMaterial({ color: '#6b7280', roughness: 0.92 });
  for (let x = -225; x <= -55; x += 8.5) {
    placeBox(x, -108, 2.4, 1.8, 1.25, 0.62, boulderMat, (x * 13) % 40);
  }

  // 7. Trimmed Boxwood Hedges, Korean Red Pines & Deciduous Street Trees (filtered clear of buildings)
  const hedgeMat = new THREE.MeshStandardMaterial({ color: '#2f5e2c', roughness: 0.9 });
  for (let x = -220; x <= 185; x += 14) {
    placeBox(x, -262, 11, 1.3, 0.7, 0.35, hedgeMat, 0);
  }

  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5f4634', roughness: 0.92 });
  const pineMat = new THREE.MeshStandardMaterial({ color: '#2f5b34', roughness: 0.86 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#457640', roughness: 0.86 });

  const isInsideBuilding = (wx, wz) => {
    for (const poly of buildingFootprints || []) {
      if (pointInPolyXZ(wx, wz, poly)) return true;
    }
    return false;
  };

  const rand = seededRand(5005);
  const addTree = (px, pz, isPine = false, scale = 1) => {
    const wp = toWorld(px, pz);
    if (isInsideBuilding(wp.x, wp.z)) return;
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18 * scale, 0.25 * scale, 2.2 * scale, 6),
      trunkMat,
    );
    trunk.position.set(wp.x, 1.1 * scale, wp.z);
    trunk.castShadow = true;
    group.add(trunk);

    const crown = isPine
      ? new THREE.Mesh(new THREE.ConeGeometry(1.7 * scale, 3.3 * scale, 7), pineMat)
      : new THREE.Mesh(new THREE.DodecahedronGeometry(1.85 * scale, 1), leafMat);
    crown.position.set(wp.x, (isPine ? 3.5 : 3.2) * scale, wp.z);
    crown.castShadow = true;
    group.add(crown);
  };

  for (let x = -230; x <= 188; x += 16) {
    addTree(x, -260, rand() > 0.55, 0.95 + rand() * 0.25);
    if (x <= -45) {
      addTree(x, -110, rand() > 0.45, 0.95 + rand() * 0.25);
    }
  }
  for (let z = -252; z <= -114; z += 16) {
    addTree(-238, z, rand() > 0.4, 1.0 + rand() * 0.2);
  }
  // Courtyard & parking island groves
  for (const [tx, tz] of [
    [-128, -210],
    [-128, -196],
    [-68, -248],
    [-68, -194],
    [-156, -138],
    [-142, -124],
    [-202, -218],
    [-198, -125],
    [86, -230],
    [86, -210],
  ]) {
    addTree(tx, tz, rand() > 0.5, 0.95);
  }

  return group;
}
