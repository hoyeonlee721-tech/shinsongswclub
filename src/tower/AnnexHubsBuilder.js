import * as THREE from 'three';

function createHubSignTexture(title, subtitle, bgColor = '#17202b', accentColor = '#38bdf8') {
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
  ctx.font = 'bold 34px "Pretendard", "Malgun Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 50);

  ctx.fillStyle = accentColor;
  ctx.font = '600 20px "Pretendard", "Malgun Gothic", sans-serif';
  ctx.fillText(subtitle, 256, 92);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds the 3 separate exterior lobby/hub buildings adjoining the cylindrical department store:
 *  - West Hub: Office Tower Express Lobby (7F~80F)
 *  - North Hub: 140F Skybridge Observatory & Sky Cafe Hub (direct 1F <-> 140F)
 *  - East Hub: Upper-Mid & High-Rise Luxury Hotel Lobby (81F~151F)
 * Also furnishes the 140F Skybridge with a Sky Cafe, window tables, and telescopes.
 */
export function buildAnnexHubs(parentGroup, floorMap) {
  const whiteTrimMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f9, roughness: 0.44 });
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.55 });
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xc8a468, roughness: 0.28, metalness: 0.72 });
  const blueGlassMat = new THREE.MeshStandardMaterial({
    color: 0x3b82b8,
    transparent: true,
    opacity: 0.48,
    roughness: 0.14,
    metalness: 0.45,
    side: THREE.DoubleSide,
  });
  const clearGlassMat = new THREE.MeshStandardMaterial({
    color: 0xbfe4fa,
    transparent: true,
    opacity: 0.34,
    roughness: 0.12,
    side: THREE.DoubleSide,
  });
  const lobbyFloorMat = new THREE.MeshStandardMaterial({ color: 0xc9bba6, roughness: 0.58 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6f4e32, roughness: 0.62 });
  const deskMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45 });
  const elevDoorMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.75, roughness: 0.25 });
  const warmLedMat = new THREE.MeshStandardMaterial({
    color: 0xfff5e4,
    emissive: 0xffd59e,
    emissiveIntensity: 0.9,
  });

  // Helper to build concrete piers supporting exterior hub & link bridge down to sunken basin (y = -14m)
  const addSupportPiers = (coords) => {
    for (const [px, pz] of coords) {
      const pier = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 14.2, 12), whiteTrimMat);
      pier.position.set(px, -7.1, pz);
      pier.castShadow = true;
      parentGroup.add(pier);
    }
  };

  // Helper to build an enclosed glass sky-link bridge connecting mall rim (r=118m) to an exterior hub
  const addLinkCorridor = (x0, z0, x1, z1, width = 14, glassMat = clearGlassMat) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    const cg = new THREE.Group();
    cg.position.set((x0 + x1) * 0.5, 0, (z0 + z1) * 0.5);
    cg.rotation.y = Math.atan2(dx, dz);

    const floor = new THREE.Mesh(new THREE.BoxGeometry(width, 0.45, len), lobbyFloorMat);
    floor.position.y = -0.15;
    floor.receiveShadow = true;

    const roof = new THREE.Mesh(new THREE.BoxGeometry(width + 0.6, 0.55, len), whiteTrimMat);
    roof.position.y = 5.4;
    roof.castShadow = true;

    const wallL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 5.1, len), glassMat);
    wallL.position.set(-width * 0.5, 2.6, 0);
    const wallR = new THREE.Mesh(new THREE.BoxGeometry(0.15, 5.1, len), glassMat);
    wallR.position.set(width * 0.5, 2.6, 0);

    cg.add(floor, roof, wallL, wallR);
    parentGroup.add(cg);
  };

  // =========================================================================
  // 1. WEST HUB: Office Tower Express Lobby (x = -148, z = 0) -> 7F~80F
  // =========================================================================
  {
    const hub = new THREE.Group();
    hub.name = 'OfficeExpressLobbyHub';
    hub.position.set(-148, 0, 0);
    parentGroup.add(hub);

    const w = 36;
    const d = 46;
    const h = 15;

    const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.6, d), lobbyFloorMat);
    floor.position.y = -0.2;
    floor.receiveShadow = true;

    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 1.4, 0.8, d + 1.4), darkSteelMat);
    roof.position.y = h;
    roof.castShadow = true;

    const ceilLed = new THREE.Mesh(new THREE.BoxGeometry(w - 6, 0.1, d - 8), warmLedMat);
    ceilLed.position.y = h - 0.55;

    // Glazed curtain walls with open passage on +X link side
    const wallN = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.2), blueGlassMat);
    wallN.position.set(0, h * 0.5, -d * 0.5);
    const wallS = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.2), blueGlassMat);
    wallS.position.set(0, h * 0.5, d * 0.5);
    const wallW = new THREE.Mesh(new THREE.BoxGeometry(0.35, h, d), darkSteelMat);
    wallW.position.set(-w * 0.5, h * 0.5, 0);

    // Exterior & interior signage
    const signTex = createHubSignTexture('151 OFFICE LOBBY', '타워 중·저층 사무동 전용 (7F~80F)', '#0f172a', '#38bdf8');
    const signOut = new THREE.Mesh(new THREE.PlaneGeometry(24, 3.2), new THREE.MeshBasicMaterial({ map: signTex }));
    signOut.position.set(-w * 0.5 - 0.25, 11.5, 0);
    signOut.rotation.y = -Math.PI / 2;

    const signIn = new THREE.Mesh(new THREE.PlaneGeometry(18, 2.4), new THREE.MeshBasicMaterial({ map: signTex }));
    signIn.position.set(-12, 4.4, 0);
    signIn.rotation.y = Math.PI / 2;

    // Office Express Elevator Bank Core + Reception + Turnstiles
    const core = new THREE.Mesh(new THREE.BoxGeometry(6, h - 1, 14), darkSteelMat);
    core.position.set(-14, (h - 1) * 0.5, 0);

    for (const dz of [-4.2, -1.4, 1.4, 4.2]) {
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.5, 1.45), elevDoorMat);
      door.position.set(-10.9, 1.25, dz);
      hub.add(door);
    }

    const reception = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 10), deskMat);
    reception.position.set(4, 0.55, -10);

    for (let tz = -6; tz <= 6; tz += 2.4) {
      const gate = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.0, 0.24), darkSteelMat);
      gate.position.set(-2.5, 0.5, tz);
      hub.add(gate);
    }

    hub.add(floor, roof, ceilLed, wallN, wallS, wallW, signOut, signIn, core, reception);
    addLinkCorridor(-116, 0, -130, 0, 16, blueGlassMat);
    addSupportPiers([
      [-134, -18],
      [-134, 18],
      [-160, -18],
      [-160, 18],
    ]);
  }

  // =========================================================================
  // 2. NORTH HUB: 140F Skybridge Observatory & Cafe Hub (x = 0, z = -148)
  // =========================================================================
  {
    const hub = new THREE.Group();
    hub.name = 'Sky140ObservatoryHub';
    hub.position.set(0, 0, -148);
    parentGroup.add(hub);

    const w = 46;
    const d = 36;
    const h = 17;

    const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.6, d), lobbyFloorMat);
    floor.position.y = -0.2;
    floor.receiveShadow = true;

    const roofRing = new THREE.Mesh(new THREE.BoxGeometry(w + 1.6, 0.9, d + 1.6), whiteTrimMat);
    roofRing.position.y = h;
    roofRing.castShadow = true;

    const roofDome = new THREE.Mesh(
      new THREE.CylinderGeometry(12, 16, 4.2, 32),
      blueGlassMat,
    );
    roofDome.position.y = h + 2.1;

    const wallE = new THREE.Mesh(new THREE.BoxGeometry(0.2, h, d), blueGlassMat);
    wallE.position.set(w * 0.5, h * 0.5, 0);
    const wallW = new THREE.Mesh(new THREE.BoxGeometry(0.2, h, d), blueGlassMat);
    wallW.position.set(-w * 0.5, h * 0.5, 0);
    const wallN = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.35), darkSteelMat);
    wallN.position.set(0, h * 0.5, -d * 0.5);

    const signTex = createHubSignTexture('140F · 151F OBSERVATORY', '537m 스카이카페 · 584m 최상층 전망대 선개장', '#0c1f38', '#fbbf24');
    const signOut = new THREE.Mesh(new THREE.PlaneGeometry(26, 3.4), new THREE.MeshBasicMaterial({ map: signTex }));
    signOut.position.set(0, 13.0, -d * 0.5 - 0.25);
    signOut.rotation.y = Math.PI;

    const signIn = new THREE.Mesh(new THREE.PlaneGeometry(18, 2.4), new THREE.MeshBasicMaterial({ map: signTex }));
    signIn.position.set(0, 4.6, -12.0);

    // Express 140F Shuttle Elevator Core & Ticket Lounge
    const core = new THREE.Mesh(new THREE.BoxGeometry(14, h - 1, 6), darkSteelMat);
    core.position.set(0, (h - 1) * 0.5, -13);

    for (const dx of [-3.2, 0, 3.2]) {
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.55, 0.16), elevDoorMat);
      door.position.set(dx, 1.28, -9.9);
      hub.add(door);
    }

    const ticketDesk = new THREE.Mesh(new THREE.BoxGeometry(12, 1.1, 2.2), woodMat);
    ticketDesk.position.set(0, 0.55, 4);

    hub.add(floor, roofRing, roofDome, wallE, wallW, wallN, signOut, signIn, core, ticketDesk);
    addLinkCorridor(0, -116, 0, -130, 16, blueGlassMat);
    addSupportPiers([
      [-18, -134],
      [18, -134],
      [-18, -160],
      [18, -160],
    ]);
  }

  // =========================================================================
  // 3. EAST HUB: Upper-Mid & High-Rise Luxury Hotel Lobby (x = +148, z = 0)
  // =========================================================================
  {
    const hub = new THREE.Group();
    hub.name = 'GrandHotelLobbyHub';
    hub.position.set(148, 0, 0);
    parentGroup.add(hub);

    const w = 36;
    const d = 46;
    const h = 16;

    const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.6, d), lobbyFloorMat);
    floor.position.y = -0.2;
    floor.receiveShadow = true;

    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 1.6, 0.9, d + 1.6), whiteTrimMat);
    roof.position.y = h;
    roof.castShadow = true;

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(10, 0.7, 22), goldTrimMat);
    canopy.position.set(w * 0.5 + 5, 5.8, 0);

    const wallN = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.2), clearGlassMat);
    wallN.position.set(0, h * 0.5, -d * 0.5);
    const wallS = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.2), clearGlassMat);
    wallS.position.set(0, h * 0.5, d * 0.5);
    const wallE = new THREE.Mesh(new THREE.BoxGeometry(0.35, h, d), woodMat);
    wallE.position.set(w * 0.5, h * 0.5, 0);

    const signTex = createHubSignTexture('151 GRAND HOTEL', '중상·상층부 호텔 전용 로비 (81F~151F)', '#241a12', '#d4af37');
    const signOut = new THREE.Mesh(new THREE.PlaneGeometry(24, 3.2), new THREE.MeshBasicMaterial({ map: signTex }));
    signOut.position.set(w * 0.5 + 0.25, 11.8, 0);
    signOut.rotation.y = Math.PI / 2;

    const signIn = new THREE.Mesh(new THREE.PlaneGeometry(18, 2.4), new THREE.MeshBasicMaterial({ map: signTex }));
    signIn.position.set(12, 4.5, 0);
    signIn.rotation.y = -Math.PI / 2;

    const core = new THREE.Mesh(new THREE.BoxGeometry(6, h - 1, 14), woodMat);
    core.position.set(14, (h - 1) * 0.5, 0);

    for (const dz of [-4.2, -1.4, 1.4, 4.2]) {
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.5, 1.45), goldTrimMat);
      door.position.set(10.9, 1.25, dz);
      hub.add(door);
    }

    const hotelDesk = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 11), woodMat);
    hotelDesk.position.set(-4, 0.55, 10);

    const chandelier = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.25, 8, 32), goldTrimMat);
    chandelier.rotation.x = Math.PI / 2;
    chandelier.position.set(0, h - 1.6, 0);

    const loungeSofa = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.85, 9.0), new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.72 }));
    loungeSofa.position.set(-3, 0.42, -9);

    hub.add(floor, roof, canopy, wallN, wallS, wallE, signOut, signIn, core, hotelDesk, chandelier, loungeSofa);
    addLinkCorridor(116, 0, 130, 0, 16, clearGlassMat);
    addSupportPiers([
      [134, -18],
      [134, 18],
      [160, -18],
      [160, 18],
    ]);
  }

  // =========================================================================
  // 4. 140F SKYBRIDGE OBSERVATORY & SKY CAFE INTERIOR (y = f140.y)
  // =========================================================================
  const f140 = floorMap.get(140);
  if (f140) {
    const cafeGroup = new THREE.Group();
    cafeGroup.name = 'Skybridge140CafeInterior';
    cafeGroup.position.set(0, f140.y, 0);
    parentGroup.add(cafeGroup);

    // Timber walkway deck inside the 140F skybridge
    const deck = new THREE.Mesh(new THREE.BoxGeometry(44, 0.2, 16.5), woodMat);
    deck.position.set(0, 0.45, 0);
    cafeGroup.add(deck);

    // Espresso bar & SKY CAFE sign
    const bar = new THREE.Mesh(new THREE.BoxGeometry(10, 1.1, 2.2), woodMat);
    bar.position.set(-10, 1.0, 0);
    const cafeSign = new THREE.Mesh(
      new THREE.PlaneGeometry(8.5, 1.35),
      new THREE.MeshBasicMaterial({ map: createHubSignTexture('140F SKY CAFE', '537m 전망대 스카이 라운지', '#1f1813', '#fbbf24') }),
    );
    cafeSign.position.set(-10, 3.4, 1.2);
    cafeGroup.add(bar, cafeSign);

    // Window-side cafe tables & chairs along N/S glass panorama walls
    const tblMat = new THREE.MeshStandardMaterial({ color: 0xd6c7b2, roughness: 0.45 });
    for (const tx of [-14, -4, 4, 14]) {
      for (const tz of [-5.8, 5.8]) {
        const top = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.08, 16), tblMat);
        top.position.set(tx, 1.28, tz);
        const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.35, 0.72, 10), darkSteelMat);
        ped.position.set(tx, 0.9, tz);
        cafeGroup.add(top, ped);
      }
    }

    // Brass observatory telescopes looking out over Songdo
    for (const tx of [-6, 8, 16]) {
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.18, 1.35, 10), goldTrimMat);
      stand.position.set(tx, 1.2, 7.2);
      const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 0.75, 10), goldTrimMat);
      scope.rotation.x = Math.PI / 2 - 0.15;
      scope.position.set(tx, 1.88, 7.35);
      cafeGroup.add(stand, scope);
    }

    // Express 140F/151F Observatory Shuttle Elevator Doors
    const returnSign = new THREE.Mesh(
      new THREE.PlaneGeometry(5.2, 0.95),
      new THREE.MeshBasicMaterial({ map: createHubSignTexture('140F·151F 전망대 셔틀', '1F 허브 · 151F 최상층 운행', '#0f172a', '#38bdf8') }),
    );
    returnSign.position.set(0, 3.2, -6.4);
    const doorL = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.4, 0.15), elevDoorMat);
    doorL.position.set(-0.6, 1.7, -6.5);
    const doorR = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.4, 0.15), elevDoorMat);
    doorR.position.set(0.6, 1.7, -6.5);
    cafeGroup.add(returnSign, doorL, doorR);
  }

  // =========================================================================
  // 5. 151F SUMMIT SKY DECK OBSERVATORY & GLASS SKYWALK (y = f151.y = 574m)
  // =========================================================================
  const f151 = floorMap.get(151);
  if (f151) {
    const obsGroup = new THREE.Group();
    obsGroup.name = 'SkyDeck151Observatory';
    obsGroup.position.set(0, f151.y, 0);
    parentGroup.add(obsGroup);

    // 1. 151F Glass-Floor Skywalk Bridge spanning West 151F <-> East 151F
    const span151 = (f151.eastX - f151.westX) - f151.halfW * 1.45;
    const walkW = 10.5;
    const walkH = 5.0;
    const glassFloorMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.42,
      roughness: 0.12,
      metalness: 0.35,
      side: THREE.DoubleSide,
    });

    const glassWalkDeck = new THREE.Mesh(new THREE.BoxGeometry(span151, 0.16, walkW - 0.6), glassFloorMat);
    glassWalkDeck.position.set(0, 0.32, 0);
    const roofSkywalk = new THREE.Mesh(new THREE.BoxGeometry(span151, 0.25, walkW), darkSteelMat);
    roofSkywalk.position.set(0, walkH, 0);
    const sideGlassWalls = new THREE.Mesh(new THREE.BoxGeometry(span151, walkH - 0.4, walkW), clearGlassMat);
    sideGlassWalls.position.set(0, walkH * 0.5 + 0.15, 0);
    sideGlassWalls.renderOrder = 4;
    obsGroup.add(glassWalkDeck, roofSkywalk, sideGlassWalls);

    for (const sz of [-walkW * 0.5, walkW * 0.5]) {
      const beamTop = new THREE.Mesh(new THREE.BoxGeometry(span151, 0.3, 0.3), goldTrimMat);
      beamTop.position.set(0, walkH - 0.1, sz);
      const beamBot = new THREE.Mesh(new THREE.BoxGeometry(span151, 0.35, 0.35), darkSteelMat);
      beamBot.position.set(0, 0.35, sz);
      obsGroup.add(beamTop, beamBot);
    }

    // 2. West 151F Observatory Welcome Deck + Express Shuttle Elevator Doors
    const westSign = new THREE.Mesh(
      new THREE.PlaneGeometry(8.5, 1.5),
      new THREE.MeshBasicMaterial({ map: createHubSignTexture('151F SKY DECK', '613m 최상층 전망대 · 유리 스카이워크', '#0f172a', '#fbbf24') }),
    );
    westSign.position.set(f151.westX, 4.1, 7.3);

    const doorL = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.5, 0.16), elevDoorMat);
    doorL.position.set(f151.westX - 0.7, 1.55, 7.2);
    const doorR = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.5, 0.16), elevDoorMat);
    doorR.position.set(f151.westX + 0.7, 1.55, 7.2);
    obsGroup.add(westSign, doorL, doorR);

    // 3. East 151F Sky Lounge & Gift Counter + Panoramic Scopes & Ceiling Halo
    const giftCounter = new THREE.Mesh(new THREE.BoxGeometry(10, 1.1, 2.2), woodMat);
    giftCounter.position.set(f151.eastX, 0.85, -10);
    const giftSign = new THREE.Mesh(
      new THREE.PlaneGeometry(8.8, 1.3),
      new THREE.MeshBasicMaterial({ map: createHubSignTexture('151 SKY LOUNGE & GIFT', '송도 최고층 기념품 · 전망 라운지', '#1f1813', '#d4af37') }),
    );
    giftSign.position.set(f151.eastX, 3.6, -10);
    obsGroup.add(giftCounter, giftSign);

    for (const cx of [f151.westX, f151.eastX]) {
      const halo = new THREE.Mesh(new THREE.TorusGeometry(10, 0.18, 8, 48), warmLedMat);
      halo.rotation.x = Math.PI / 2;
      halo.position.set(cx, 8.6, 0);
      obsGroup.add(halo);

      for (const angDeg of [0, 60, 120, 180, 240, 300]) {
        const ang = THREE.MathUtils.degToRad(angDeg);
        const sx = cx + Math.cos(ang) * 16;
        const sz = Math.sin(ang) * 14;
        const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.18, 1.35, 10), goldTrimMat);
        stand.position.set(sx, 1.0, sz);
        const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 0.75, 10), goldTrimMat);
        scope.rotation.z = Math.PI / 2 - 0.12;
        scope.rotation.y = -ang;
        scope.position.set(sx, 1.68, sz);
        obsGroup.add(stand, scope);
      }
    }
  }

  const hubElevatorAnchors = {
    office: { x: -158, y: 0, z: 0 },
    sky140: { x: 0, y: 0, z: -157 },
    hotel: { x: 158, y: 0, z: 0 },
    sky140Top: { x: 0, y: f140 ? f140.y : 534.7, z: -4.2 },
    sky151Top: { x: f151 ? f151.westX : -47.2, y: f151 ? f151.y : 574.0, z: 8.6 },
  };

  const hubPresets = {
    annexHubs: {
      position: new THREE.Vector3(245, 78, -225),
      target: new THREE.Vector3(0, 8, -45),
    },
    skyCafe140: {
      position: new THREE.Vector3(18, (f140 ? f140.y : 534.7) + 4.5, 14),
      target: new THREE.Vector3(-4, (f140 ? f140.y : 534.7) + 1.8, 0),
    },
    skyDeck151: {
      position: new THREE.Vector3(-24, (f151 ? f151.y : 574.0) + 6.5, 42),
      target: new THREE.Vector3(0, (f151 ? f151.y : 574.0) + 2.2, 0),
    },
  };

  return {
    hubElevatorAnchors,
    hubPresets,
  };
}
