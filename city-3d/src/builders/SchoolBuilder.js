import * as THREE from 'three';

function createBrickSchoolFacadeTexture(floors = 4, bays = 6) {
  const wPx = 512;
  const hPx = 512;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Warm salmon/terracotta school brick base
  ctx.fillStyle = '#b47762';
  ctx.fillRect(0, 0, wPx, hPx);

  // Subtle brick courses
  for (let y = 0; y < hPx; y += 8) {
    ctx.fillStyle = (y / 8) % 2 === 0 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(0, y, wPx, 4);
  }

  const floorH = hPx / floors;
  const bayW = wPx / bays;

  for (let f = 0; f < floors; f += 1) {
    const y = f * floorH;
    // Cream horizontal cornice/spandrel band at floor line
    ctx.fillStyle = '#ddd5c7';
    ctx.fillRect(0, y, wPx, Math.max(4, floorH * 0.08));

    for (let b = 0; b < bays; b += 1) {
      const bx = b * bayW;
      // Vertical rain drainpipe / pier shadow every 2 bays
      if (b % 2 === 0) {
        ctx.fillStyle = '#5c4b44';
        ctx.fillRect(bx, y, 4, floorH);
      }

      // Classroom window with white 4x2 mullions
      const wx = bx + bayW * 0.1;
      const ww = bayW * 0.8;
      const wy = y + floorH * 0.22;
      const wh = floorH * 0.56;

      ctx.fillStyle = '#384c5c';
      ctx.fillRect(wx, wy, ww, wh);
      ctx.fillStyle = 'rgba(186, 222, 245, 0.25)';
      ctx.fillRect(wx + 2, wy + 2, ww * 0.45, wh - 4);

      ctx.fillStyle = '#eef2f6';
      ctx.fillRect(wx, wy, ww, 3);
      ctx.fillRect(wx, wy + wh - 3, ww, 3);
      ctx.fillRect(wx, wy, 3, wh);
      ctx.fillRect(wx + ww - 3, wy, 3, wh);
      for (let m = 1; m <= 3; m += 1) {
        ctx.fillRect(wx + (ww * m) / 4 - 1, wy, 2.5, wh);
      }
      ctx.fillRect(wx, wy + wh * 0.5 - 1, ww, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  return tex;
}

function createKindergartenMuralTexture() {
  const wPx = 1024;
  const hPx = 256;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');

  // Sky-blue wall background matching school-playground-ref.jpg
  ctx.fillStyle = '#a8d5e8';
  ctx.fillRect(0, 0, wPx, hPx);

  // Green ground grass strip along bottom
  ctx.fillStyle = '#598d56';
  ctx.fillRect(0, hPx - 28, wPx, 28);

  // Rainbow arc on right side
  const rainbowColors = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6'];
  rainbowColors.forEach((col, i) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(880, hPx - 10, 125 - i * 9, Math.PI, 0);
    ctx.stroke();
  });

  // 4 round white-framed porthole windows
  for (const px of [280, 440, 620, 790]) {
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(px, hPx * 0.54, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#334857';
    ctx.beginPath();
    ctx.arc(px, hPx * 0.54, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  // School kindergarten banner lettering on upper left
  ctx.fillStyle = '#1e3a5f';
  ctx.font = 'bold 28px "Malgun Gothic", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('인천먼우금초등학교 병설유치원', 36, 52);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createBlueVaultRoofTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#4da4c9';
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 8) {
    ctx.fillStyle = (x / 8) % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(15, 50, 70, 0.16)';
    ctx.fillRect(x, 0, 4, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

function sampleSplineXZ(controlPtsXZ, steps = 40) {
  const curve = new THREE.SplineCurve(controlPtsXZ.map(([x, z]) => new THREE.Vector2(x, z)));
  const pts = [];
  for (let i = 0; i <= steps; i += 1) {
    const p = curve.getPoint(i / steps);
    pts.push([p.x, p.y]);
  }
  return pts;
}

function buildCrescentWing({
  outerPts,
  innerPts,
  heightM,
  wallMat,
  roofMat,
  parapetMat,
  tileSpanM = 22,
}) {
  const g = new THREE.Group();
  const steps = outerPts.length - 1;
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  let vertIdx = 0;

  // Outer curved facade
  let sOut = 0;
  for (let i = 0; i < steps; i += 1) {
    const [ax, az] = outerPts[i];
    const [bx, bz] = outerPts[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz);
    if (len < 0.001) continue;
    const nx = dz / len;
    const nz = -dx / len;
    const u0 = sOut / tileSpanM;
    sOut += len;
    const u1 = sOut / tileSpanM;

    positions.push(ax, 0, az, bx, 0, bz, bx, heightM, bz, ax, heightM, az);
    normals.push(nx, 0, nz, nx, 0, nz, nx, 0, nz, nx, 0, nz);
    uvs.push(u0, 0, u1, 0, u1, 1, u0, 1);
    indices.push(vertIdx, vertIdx + 3, vertIdx + 2, vertIdx, vertIdx + 2, vertIdx + 1);
    vertIdx += 4;
  }

  // Inner courtyard curved facade
  let sIn = 0;
  for (let i = 0; i < steps; i += 1) {
    const [ax, az] = innerPts[i];
    const [bx, bz] = innerPts[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz);
    if (len < 0.001) continue;
    const nx = -dz / len;
    const nz = dx / len;
    const u0 = sIn / tileSpanM;
    sIn += len;
    const u1 = sIn / tileSpanM;

    positions.push(ax, 0, az, bx, 0, bz, bx, heightM, bz, ax, heightM, az);
    normals.push(nx, 0, nz, nx, 0, nz, nx, 0, nz, nx, 0, nz);
    uvs.push(u0, 0, u1, 0, u1, 1, u0, 1);
    indices.push(vertIdx, vertIdx + 1, vertIdx + 2, vertIdx, vertIdx + 2, vertIdx + 3);
    vertIdx += 4;
  }

  // End-cap quads (skipped automatically if tapered to a point)
  for (const [a, b] of [[innerPts[0], outerPts[0]], [outerPts[steps], innerPts[steps]]]) {
    const [ax, az] = a;
    const [bx, bz] = b;
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz);
    if (len < 0.08) continue;
    const nx = -dz / len;
    const nz = dx / len;
    const capU = len / tileSpanM;
    positions.push(ax, 0, az, bx, 0, bz, bx, heightM, bz, ax, heightM, az);
    normals.push(nx, 0, nz, nx, 0, nz, nx, 0, nz, nx, 0, nz);
    uvs.push(0, 0, capU, 0, capU, 1, 0, 1);
    indices.push(vertIdx, vertIdx + 1, vertIdx + 2, vertIdx, vertIdx + 2, vertIdx + 3);
    vertIdx += 4;
  }

  const wallGeo = new THREE.BufferGeometry();
  wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  wallGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  wallGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  wallGeo.setIndex(indices);

  const wallMesh = new THREE.Mesh(wallGeo, wallMat);
  wallMesh.castShadow = true;
  wallMesh.receiveShadow = true;
  g.add(wallMesh);

  // Roof slab in (x, -z) rotated by -PI/2 around X -> maps to (x, heightM, z)
  const buildPerimeterShape = () => {
    const shape = new THREE.Shape();
    outerPts.forEach(([x, z], idx) => {
      if (idx === 0) shape.moveTo(x, -z);
      else shape.lineTo(x, -z);
    });
    for (let i = innerPts.length - 1; i >= 0; i -= 1) {
      const [x, z] = innerPts[i];
      shape.lineTo(x, -z);
    }
    shape.closePath();
    return shape;
  };

  const roofMesh = new THREE.Mesh(new THREE.ShapeGeometry(buildPerimeterShape()), roofMat);
  roofMesh.rotation.x = -Math.PI / 2;
  roofMesh.position.y = heightM + 0.02;
  roofMesh.receiveShadow = true;
  g.add(roofMesh);

  // Cream parapet coping rim around the wing perimeter
  const wallThickness = 0.38;
  if (parapetMat) {
    const validIndices = [];
    for (let i = 0; i <= steps; i += 1) {
      const dx = outerPts[i][0] - innerPts[i][0];
      const dz = outerPts[i][1] - innerPts[i][1];
      if (Math.hypot(dx, dz) > wallThickness * 2.5) validIndices.push(i);
    }
    if (validIndices.length >= 6) {
      const i0 = validIndices[1];
      const i1 = validIndices[validIndices.length - 2];
      if (i1 > i0 + 2) {
        const parapetShape = buildPerimeterShape();
        const hole = new THREE.Path();
        for (let i = i0; i <= i1; i += 1) {
          const dx = outerPts[i][0] - innerPts[i][0];
          const dz = outerPts[i][1] - innerPts[i][1];
          const d = Math.hypot(dx, dz);
          const hx = innerPts[i][0] + (dx / d) * wallThickness;
          const hz = innerPts[i][1] + (dz / d) * wallThickness;
          if (i === i0) hole.moveTo(hx, -hz);
          else hole.lineTo(hx, -hz);
        }
        for (let i = i1; i >= i0; i -= 1) {
          const dx = outerPts[i][0] - innerPts[i][0];
          const dz = outerPts[i][1] - innerPts[i][1];
          const d = Math.hypot(dx, dz);
          const hx = outerPts[i][0] - (dx / d) * wallThickness;
          const hz = outerPts[i][1] - (dz / d) * wallThickness;
          hole.lineTo(hx, -hz);
        }
        hole.closePath();
        parapetShape.holes.push(hole);

        const parapetGeo = new THREE.ExtrudeGeometry(parapetShape, {
          depth: 0.36,
          bevelEnabled: false,
          curveSegments: steps,
        });
        const parapetMesh = new THREE.Mesh(parapetGeo, parapetMat);
        parapetMesh.rotation.x = -Math.PI / 2;
        parapetMesh.position.y = heightM + 0.01;
        parapetMesh.castShadow = true;
        parapetMesh.receiveShadow = true;
        g.add(parapetMesh);
      }
    }
  }

  return { group: g, outerPts, innerPts };
}

function buildCircularArcWing({
  cx,
  cz,
  innerR,
  outerR,
  startDeg,
  endDeg,
  heightM,
  wallMat,
  roofMat,
  parapetMat,
  tileSpanM = 22,
  steps = 40,
}) {
  const a0 = THREE.MathUtils.degToRad(Math.min(startDeg, endDeg));
  const a1 = THREE.MathUtils.degToRad(Math.max(startDeg, endDeg));
  const outerPts = [];
  const innerPts = [];

  for (let i = 0; i <= steps; i += 1) {
    const a = a0 + ((a1 - a0) * i) / steps;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    outerPts.push([cx + outerR * ca, cz + outerR * sa]);
    innerPts.push([cx + innerR * ca, cz + innerR * sa]);
  }

  return buildCrescentWing({
    outerPts,
    innerPts,
    heightM,
    wallMat,
    roofMat,
    parapetMat,
    tileSpanM,
  });
}

function buildKindergartenMuralArc(cx, cz, radius, startDeg, endDeg, steps = 40) {
  // Continuous 1F mural strip curved cleanly along the outer NW face of the front circular wing
  const a0 = THREE.MathUtils.degToRad(Math.min(startDeg, endDeg));
  const a1 = THREE.MathUtils.degToRad(Math.max(startDeg, endDeg));
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  const y0 = 0.1;
  const y1 = 3.6;
  let vIdx = 0;

  for (let i = 0; i < steps; i += 1) {
    const t0 = i / steps;
    const t1 = (i + 1) / steps;
    const aa = a0 + (a1 - a0) * t0;
    const ab = a0 + (a1 - a0) * t1;
    const nax = Math.cos(aa);
    const naz = Math.sin(aa);
    const nbx = Math.cos(ab);
    const nbz = Math.sin(ab);
    const ax = cx + radius * nax;
    const az = cz + radius * naz;
    const bx = cx + radius * nbx;
    const bz = cz + radius * nbz;

    const u0 = 1 - t0;
    const u1 = 1 - t1;

    positions.push(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y1, az);
    normals.push(nax, 0, naz, nbx, 0, nbz, nbx, 0, nbz, nax, 0, naz);
    uvs.push(u0, 0, u1, 0, u1, 1, u0, 1);
    indices.push(vIdx, vIdx + 3, vIdx + 2, vIdx, vIdx + 2, vIdx + 1);
    vIdx += 4;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);

  return new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      map: createKindergartenMuralTexture(),
      roughness: 0.72,
      side: THREE.DoubleSide,
    }),
  );
}

function buildRooftopChillers(cluster, entries, heightM) {
  const chillerMat = new THREE.MeshStandardMaterial({ color: '#586069', roughness: 0.6 });
  const fanMat = new THREE.MeshStandardMaterial({ color: '#2b3036', roughness: 0.5 });
  const chillerGeo = new THREE.BoxGeometry(1.5, 1.5, 1.2);
  const fanGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.12, 10);

  for (const [x, z, rotY = 0] of entries) {
    const unit = new THREE.Mesh(chillerGeo, chillerMat);
    unit.position.set(x, heightM + 0.75, z);
    unit.rotation.y = rotY;
    unit.castShadow = true;
    const fan = new THREE.Mesh(fanGeo, fanMat);
    fan.position.set(x, heightM + 1.54, z);
    cluster.add(unit, fan);
  }
}

function createSchoolEntranceSignTexture(text = '인천먼우금초등학교') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#1e334a';
  ctx.fillRect(0, 0, 512, 96);

  ctx.strokeStyle = '#d4c39b';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 500, 84);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 38px "Malgun Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 49);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function buildSchoolMainEntrance() {
  const g = new THREE.Group();
  g.name = 'SchoolMainEntrance';

  const graniteMat = new THREE.MeshStandardMaterial({ color: '#bfc5cc', roughness: 0.78 });
  const frameMat = new THREE.MeshStandardMaterial({ color: '#2b333d', roughness: 0.48, metalness: 0.35 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#6d8fa3',
    roughness: 0.22,
    metalness: 0.35,
  });
  const silverMat = new THREE.MeshStandardMaterial({ color: '#d1d5db', roughness: 0.32, metalness: 0.7 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: '#dfe3e8', roughness: 0.65 });
  const colMat = new THREE.MeshStandardMaterial({ color: '#d2d6dc', roughness: 0.7 });
  const signMat = new THREE.MeshStandardMaterial({
    map: createSchoolEntranceSignTexture('인천먼우금초등학교'),
    roughness: 0.55,
  });

  // Granite landing pad/steps
  const pad = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.24, 3.15), graniteMat);
  pad.position.set(0, 0.12, 1.12);
  pad.receiveShadow = true;
  g.add(pad);

  // Recessed vestibule frame (embedded back to z = -0.35 to hug curved spine wall)
  const frame = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.0, 0.58), frameMat);
  frame.position.set(0, 1.62, -0.06);
  frame.castShadow = true;
  g.add(frame);

  // Glazed double sliding door panels
  const glass = new THREE.Mesh(new THREE.BoxGeometry(5.1, 2.65, 0.08), glassMat);
  glass.position.set(0, 1.56, 0.24);
  g.add(glass);

  // Vertical aluminum mullions + horizontal push bar
  for (const mx of [-1.7, 0, 1.7]) {
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.7, 0.12), silverMat);
    mullion.position.set(mx, 1.58, 0.26);
    g.add(mullion);
  }
  const pushBar = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.07, 0.12), silverMat);
  pushBar.position.set(0, 1.24, 0.28);
  g.add(pushBar);

  // Protruding entrance canopy + twin slim columns + school signboard
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.42, 2.85), canopyMat);
  canopy.position.set(0, 3.65, 0.98);
  canopy.castShadow = true;
  canopy.receiveShadow = true;
  g.add(canopy);

  for (const cx of [-3.3, 3.3]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.4, 0.28), colMat);
    col.position.set(cx, 1.85, 2.15);
    col.castShadow = true;
    g.add(col);
  }

  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 0.68), signMat);
  sign.position.set(0, 3.66, 2.42);
  g.add(sign);

  return g;
}

function buildSchoolSideDoor() {
  const g = new THREE.Group();
  g.name = 'SchoolSideDoor';

  const graniteMat = new THREE.MeshStandardMaterial({ color: '#bfc5cc', roughness: 0.78 });
  const frameMat = new THREE.MeshStandardMaterial({ color: '#2f3740', roughness: 0.5, metalness: 0.3 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#6a889b',
    roughness: 0.25,
    metalness: 0.3,
  });
  const handleMat = new THREE.MeshStandardMaterial({ color: '#d8dee6', roughness: 0.3, metalness: 0.75 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: '#d6dbe0', roughness: 0.68 });

  // Low granite threshold
  const threshold = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 1.28), graniteMat);
  threshold.position.set(0, 0.07, 0.46);
  threshold.receiveShadow = true;
  g.add(threshold);

  // Dark-charcoal frame embedded slightly into flat end wall (to z = -0.18)
  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.45, 0.28), frameMat);
  frame.position.set(0, 1.36, -0.04);
  frame.castShadow = true;
  g.add(frame);

  // Twin glazed door leaves + center mullion + handles
  for (const lx of [-0.48, 0.48]) {
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.92, 2.24, 0.06), glassMat);
    leaf.position.set(lx, 1.32, 0.11);
    g.add(leaf);
  }
  const centerMullion = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.28, 0.09), frameMat);
  centerMullion.position.set(0, 1.32, 0.12);
  g.add(centerMullion);

  for (const hx of [-0.14, 0.14]) {
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.08), handleMat);
    handle.position.set(hx, 1.15, 0.16);
    g.add(handle);
  }

  // Small rain canopy
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.14, 1.33), canopyMat);
  canopy.position.set(0, 2.72, 0.48);
  canopy.castShadow = true;
  g.add(canopy);

  return g;
}

function buildCornerPlayground(schoolGroup) {
  const g = new THREE.Group();
  g.name = 'CornerPlayground';

  // Dark rubber playground pad below T-junction (localX ~152, localZ ~122)
  const pad = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 13),
    new THREE.MeshStandardMaterial({ color: '#393c42', roughness: 0.92 }),
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(152, 0.08, 122);
  pad.receiveShadow = true;
  g.add(pad);

  // Yellow Whale Climber
  const whaleMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.45 });
  const whaleBody = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.35, 1.4), whaleMat);
  whaleBody.position.set(148, 0.85, 119);
  whaleBody.castShadow = true;
  const whaleTail = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.9, 1.6), whaleMat);
  whaleTail.position.set(149.4, 1.4, 119);
  g.add(whaleBody, whaleTail);

  // H-shaped metallic parallel bars
  const barMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.7, roughness: 0.3 });
  for (const bz of [120.5, 122.0]) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.2, 8), barMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(152.5, 1.15, bz);
    g.add(bar);
  }

  // Rainbow benches
  const benchColors = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6'];
  benchColors.forEach((col, i) => {
    const bench = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.5, 0.55),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.55 }),
    );
    bench.position.set(156.5, 0.25, 118 + i * 1.9);
    g.add(bench);
  });

  // Beige domed multi-play tower + teal slide
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1.75, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    new THREE.MeshStandardMaterial({ color: '#c4b89b', roughness: 0.6 }),
  );
  dome.position.set(153, 2.8, 125.5);
  dome.castShadow = true;
  const towerBase = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.1, 2.8, 10),
    new THREE.MeshStandardMaterial({ color: '#5c918e', roughness: 0.7 }),
  );
  towerBase.position.set(153, 1.4, 125.5);
  const slide = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 0.2, 3.4),
    new THREE.MeshStandardMaterial({ color: '#3898a8', roughness: 0.45 }),
  );
  slide.position.set(155.2, 1.15, 126.2);
  slide.rotation.z = -0.52;
  g.add(dome, towerBase, slide);

  // Dark octagonal umbrella gazebo (팔각 파고라)
  const gazeboRoof = new THREE.Mesh(
    new THREE.ConeGeometry(2.6, 1.1, 8),
    new THREE.MeshStandardMaterial({ color: '#3b4046', roughness: 0.65 }),
  );
  gazeboRoof.position.set(144, 3.1, 127);
  gazeboRoof.castShadow = true;
  const gazeboPost = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 2.6, 8),
    new THREE.MeshStandardMaterial({ color: '#374151', roughness: 0.6 }),
  );
  gazeboPost.position.set(144, 1.3, 127);
  g.add(gazeboRoof, gazeboPost);

  // Yellow/Blue Y-shaped school clock tower along driveway
  const clockStem = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 3.4, 0.42),
    new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.5 }),
  );
  clockStem.position.set(131, 1.7, 119);
  const clockFace = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.55, 0.22, 16),
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 }),
  );
  clockFace.rotation.x = Math.PI / 2;
  clockFace.position.set(131, 3.5, 119);
  g.add(clockStem, clockFace);

  // White metal perimeter fence along corner roads
  const fenceMat = new THREE.MeshStandardMaterial({ color: '#e5e7eb', roughness: 0.5 });
  const fenceA = new THREE.Mesh(new THREE.BoxGeometry(36, 1.15, 0.12), fenceMat);
  fenceA.position.set(150, 0.58, 113.2);
  const fenceB = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.15, 22), fenceMat);
  fenceB.position.set(168.5, 0.58, 124);
  g.add(fenceA, fenceB);

  schoolGroup.add(g);
}

/**
 * Builds 인천먼우금초등학교 matching the uploaded aerial/high-floor photos:
 * - Single 5F concentric circular front wing (with 1F sky-blue kindergarten mural, no stepped terrace)
 * - Smooth sweeping 4F middle and south/SW circular wings linked by a curved west connector spine
 * - Red-brick gymnasium with bright sky-blue corrugated barrel-vault roof + exhaust ducts
 * - Corner playground (yellow whale, domed playhouse, octagonal gazebo, clock tower)
 * - Rectangular sand field with colorful striped shade canopies
 */
export function buildElementarySchool(school) {
  const schoolGroup = new THREE.Group();
  schoolGroup.name = school.id || 'meonugeum-elem';
  const schoolColliders = [];

  const p = school.parcel;
  const pW = p.xMax - p.xMin;
  const pD = p.zMax - p.zMin;
  const pCx = (p.xMin + p.xMax) * 0.5;
  const pCz = (p.zMin + p.zMax) * 0.5;

  // 1. School ground pad
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(pW, pD),
    new THREE.MeshStandardMaterial({ color: '#586066', roughness: 0.94 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(pCx, 0.05, pCz);
  ground.receiveShadow = true;
  schoolGroup.add(ground);

  // 2. Rectangular sand schoolyard (운동장) + striped shade canopies along NW edge
  const f = school.field;
  const fieldMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(f.widthM, f.depthM),
    new THREE.MeshStandardMaterial({ color: '#d4c19e', roughness: 0.94 }),
  );
  fieldMesh.rotation.x = -Math.PI / 2;
  fieldMesh.position.set(f.localX, 0.09, f.localZ);
  fieldMesh.receiveShadow = true;
  schoolGroup.add(fieldMesh);

  const canopyColors = ['#f59e0b', '#e2e8f0', '#38bdf8', '#f59e0b', '#e2e8f0', '#38bdf8'];
  canopyColors.forEach((col, i) => {
    const shade = new THREE.Mesh(
      new THREE.BoxGeometry(5.5, 0.16, 3.4),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.7 }),
    );
    shade.position.set(f.localX - 18 + i * 7.2, 2.75, f.localZ - f.depthM * 0.5 - 1.8);
    shade.rotation.x = 0.15;
    shade.castShadow = true;
    schoolGroup.add(shade);
  });

  // 3. North-Up building cluster (counter-rotated by -50.4 deg so +X=East, +Z=South)
  const cluster = new THREE.Group();
  cluster.name = 'SchoolBuildingCluster';
  cluster.position.set(122, 0, 152);
  cluster.rotation.y = -THREE.MathUtils.degToRad(50.4);
  schoolGroup.add(cluster);

  const brickMat3F = new THREE.MeshStandardMaterial({
    map: createBrickSchoolFacadeTexture(3, 6),
    roughness: 0.78,
    side: THREE.DoubleSide,
  });
  const brickMat4F = new THREE.MeshStandardMaterial({
    map: createBrickSchoolFacadeTexture(4, 6),
    roughness: 0.78,
    side: THREE.DoubleSide,
  });
  const brickMat5F = new THREE.MeshStandardMaterial({
    map: createBrickSchoolFacadeTexture(5, 6),
    roughness: 0.78,
    side: THREE.DoubleSide,
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#cfd4da', roughness: 0.88 });
  const parapetMat = new THREE.MeshStandardMaterial({ color: '#e3ddd2', roughness: 0.85 });
  const endBrickMat = new THREE.MeshStandardMaterial({ color: '#b47762', roughness: 0.82 });

  // 3a. Outer 3F Crescent Terrace Wing (with 1F Kindergarten Mural facing North/Playground)
  const frontSteps = 40;
  const frontA0 = THREE.MathUtils.degToRad(-146);
  const frontA1 = THREE.MathUtils.degToRad(-38);
  const frontOuterPts = [];
  for (let i = 0; i <= frontSteps; i += 1) {
    const a = frontA0 + ((frontA1 - frontA0) * i) / frontSteps;
    frontOuterPts.push([29.0 * Math.cos(a), 29.0 * Math.sin(a)]);
  }
  const front3FCrescent = buildCrescentWing({
    outerPts: frontOuterPts,
    innerPts: sampleSplineXZ([[-22.5, -14.5], [-8, -21], [10, -20], [22.3, -17.6]], frontSteps),
    heightM: 10.6,
    wallMat: brickMat3F,
    roofMat,
    parapetMat,
  });
  cluster.add(front3FCrescent.group);
  cluster.add(buildKindergartenMuralArc(0, 0, 29.14, -146, -38, 40));

  // 3b. Inner 5F Boomerang/Crescent Main Wing converging cleanly to the NE tip
  const main5FCrescent = buildCrescentWing({
    outerPts: sampleSplineXZ([[-15.5, -13.5], [-4, -20.5], [10, -21.0], [22.85, -17.85]], frontSteps),
    innerPts: sampleSplineXZ([[-14.0, -4.5], [0, -8.5], [13, -12.5], [22.85, -17.85]], frontSteps),
    heightM: 17.4,
    wallMat: brickMat5F,
    roofMat,
    parapetMat,
  });
  cluster.add(main5FCrescent.group);
  buildRooftopChillers(
    cluster,
    [
      [-2, -13.2, 0.35],
      [1, -13.8, 0.35],
      [4, -14.6, 0.35],
      [7, -15.5, 0.35],
    ],
    17.4,
  );

  // 3c. Smooth Sweeping 4F Middle Circular Wing (no rectangular NE annex)
  const mid4F = buildCircularArcWing({
    cx: 1,
    cz: -12,
    innerR: 17.5,
    outerR: 26.0,
    startDeg: 57,
    endDeg: 124,
    heightM: 14.8,
    wallMat: brickMat4F,
    roofMat,
    parapetMat,
    steps: 40,
  });
  cluster.add(mid4F.group);
  buildRooftopChillers(
    cluster,
    [92, 80, 68].map((deg) => {
      const a = THREE.MathUtils.degToRad(deg);
      return [1 + 21.8 * Math.cos(a), -12 + 21.8 * Math.sin(a), Math.PI / 2 - a];
    }),
    14.8,
  );

  // 3d. Concentric South/SW 4F Circular Brick Wing matching R=29m outer envelope
  const bot4F = buildCircularArcWing({
    cx: 0,
    cz: 0,
    innerR: 20.4,
    outerR: 29.0,
    startDeg: 74,
    endDeg: 148,
    heightM: 14.2,
    wallMat: brickMat4F,
    roofMat,
    parapetMat,
    steps: 40,
  });
  cluster.add(bot4F.group);

  // 3e. Curved Connector Spine bridging frontWing, mid4F, and bot4F along east side of gym + compact elevator core
  const spine = buildCircularArcWing({
    cx: -37,
    cz: 0,
    innerR: 22.5,
    outerR: 29.5,
    startDeg: -36,
    endDeg: 42,
    heightM: 16.2,
    wallMat: brickMat4F,
    roofMat,
    parapetMat,
    steps: 36,
  });
  cluster.add(spine.group);

  const mechCore = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 2.4, 4.6),
    [endBrickMat, endBrickMat, roofMat, endBrickMat, endBrickMat, endBrickMat],
  );
  mechCore.position.set(-11.5, 17.4, 3.5);
  mechCore.rotation.y = 0.08;
  mechCore.castShadow = true;
  cluster.add(mechCore);

  // 3f. Central Main Entrance + 3 Branch-End Auxiliary Doors (anchors saved for future interior build)
  const entrances = [];
  const placeOnFace = (obj, x, z, nx, nz) => {
    obj.position.set(x, 0, z);
    obj.rotation.y = Math.atan2(nx, nz);
    cluster.add(obj);
  };

  // Main entrance on central courtyard spine wall
  const mainAngle = THREE.MathUtils.degToRad(-8.35);
  const mainNx = Math.cos(mainAngle);
  const mainNz = Math.sin(mainAngle);
  const mainX = -37 + 29.5 * mainNx;
  const mainZ = 29.5 * mainNz;
  placeOnFace(buildSchoolMainEntrance(), mainX, mainZ, mainNx, mainNz);
  entrances.push({
    id: 'school-main-entrance',
    label: '중앙 현관',
    type: 'main',
    clusterPos: [mainX, 0, mainZ],
    clusterNormal: [mainNx, 0, mainNz],
  });

  // Small door on converged NE tip of front wing (a1 = -38 deg)
  const frontEndAngle = THREE.MathUtils.degToRad(-38);
  const frontEndX = 22.85;
  const frontEndZ = -17.85;
  const frontEndNx = -Math.sin(frontEndAngle);
  const frontEndNz = Math.cos(frontEndAngle);
  placeOnFace(buildSchoolSideDoor(), frontEndX, frontEndZ, frontEndNx, frontEndNz);
  entrances.push({
    id: 'school-front-door',
    label: '북동측 가지 출입구',
    type: 'side',
    clusterPos: [frontEndX, 0, frontEndZ],
    clusterNormal: [frontEndNx, 0, frontEndNz],
  });

  // Small door on mid4F free end-cap (a0 = 57 deg)
  const midEndAngle = THREE.MathUtils.degToRad(57);
  const midEndR = (17.5 + 26.0) * 0.5;
  const midEndX = 1 + midEndR * Math.cos(midEndAngle);
  const midEndZ = -12 + midEndR * Math.sin(midEndAngle);
  const midEndNx = Math.sin(midEndAngle);
  const midEndNz = -Math.cos(midEndAngle);
  placeOnFace(buildSchoolSideDoor(), midEndX, midEndZ, midEndNx, midEndNz);
  entrances.push({
    id: 'school-mid-door',
    label: '중앙 가지 출입구',
    type: 'side',
    clusterPos: [midEndX, 0, midEndZ],
    clusterNormal: [midEndNx, 0, midEndNz],
  });

  // Small door on bot4F free end-cap (a0 = 74 deg)
  const botEndAngle = THREE.MathUtils.degToRad(74);
  const botEndR = (20.4 + 29.0) * 0.5;
  const botEndX = botEndR * Math.cos(botEndAngle);
  const botEndZ = botEndR * Math.sin(botEndAngle);
  const botEndNx = Math.sin(botEndAngle);
  const botEndNz = -Math.cos(botEndAngle);
  placeOnFace(buildSchoolSideDoor(), botEndX, botEndZ, botEndNx, botEndNz);
  entrances.push({
    id: 'school-bot-door',
    label: '남동측 가지 출입구',
    type: 'side',
    clusterPos: [botEndX, 0, botEndZ],
    clusterNormal: [botEndNx, 0, botEndNz],
  });

  schoolGroup.userData.entrances = entrances;

  // 3g. Brick Gymnasium + Bright Sky-Blue Corrugated Barrel-Vault Roof + Twin Exhaust Ducts
  const gymW = 14.5;
  const gymLen = 24.5;
  const gymWallH = 9.8;
  const gymGroup = new THREE.Group();
  gymGroup.position.set(-21, 0, -2);
  gymGroup.rotation.y = -0.14;

  const gymBox = new THREE.Mesh(
    new THREE.BoxGeometry(gymW, gymWallH, gymLen),
    [brickMat3F, brickMat3F, roofMat, endBrickMat, brickMat3F, brickMat3F],
  );
  gymBox.position.y = gymWallH * 0.5;
  gymBox.castShadow = true;
  gymBox.receiveShadow = true;
  gymGroup.add(gymBox);

  // Curved sky-blue corrugated vault roof
  const archSpan = gymW * 0.5 + 0.35;
  const archRise = 3.8;
  const vaultShape = new THREE.Shape();
  vaultShape.moveTo(-archSpan, 0);
  vaultShape.quadraticCurveTo(0, archRise * 2.0, archSpan, 0);
  vaultShape.closePath();

  const vaultGeo = new THREE.ExtrudeGeometry(vaultShape, {
    depth: gymLen - 1.2,
    bevelEnabled: false,
    curveSegments: 20,
  });
  const blueVaultMat = new THREE.MeshStandardMaterial({
    map: createBlueVaultRoofTexture(),
    roughness: 0.45,
    metalness: 0.2,
  });
  const vaultMesh = new THREE.Mesh(vaultGeo, [endBrickMat, blueVaultMat]);
  vaultMesh.position.set(0, gymWallH, -(gymLen - 1.2) * 0.5);
  vaultMesh.castShadow = true;
  gymGroup.add(vaultMesh);

  // Twin vertical silver exhaust ducts on front-right brick stair bay (visible in school-aerial-ref.jpg)
  const ductMat = new THREE.MeshStandardMaterial({ color: '#9ca3af', metalness: 0.65, roughness: 0.35 });
  for (const dx of [-1.2, 1.2]) {
    const duct = new THREE.Mesh(new THREE.BoxGeometry(0.65, gymWallH + 1.2, 0.65), ductMat);
    duct.position.set(dx, (gymWallH + 1.2) * 0.5, gymLen * 0.5 + 0.35);
    gymGroup.add(duct);
  }
  cluster.add(gymGroup);

  schoolColliders.push({ minX: 90, maxX: 155, minZ: 124, maxZ: 180 });

  // 4. Corner playground, gazebo, clock tower & trees
  buildCornerPlayground(schoolGroup);

  const treeCoords = [
    [138, 117], [144, 116], [159, 116], [164, 121], [160, 128],
    [136, 127], [141, 130], [84, 122], [80, 134], [78, 148],
    [82, 162], [88, 174], [114, 216], [128, 216], [142, 216], [156, 216],
  ];
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.24, 2.5, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4738, roughness: 0.92 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  const crownGeo = new THREE.DodecahedronGeometry(2.05, 1);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCoords.length);
  crowns.castShadow = true;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  treeCoords.forEach(([tx, tz], i) => {
    const s = 0.85 + ((i * 23) % 8) * 0.03;
    dummy.position.set(tx, 1.25 * s, tz);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 3.5 * s, tz);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);

    color.setHSL(0.29, 0.36, 0.25 + ((i * 17) % 8) * 0.01);
    crowns.setColorAt(i, color);
  });
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  schoolGroup.add(trunks, crowns);

  return { schoolGroup, schoolColliders };
}
