const BLOCK_HIGHWAYS = new Set([
  'motorway',
  'trunk',
  'primary',
  'secondary',
  'tertiary',
  'unclassified',
  'residential',
]);

function pointInPolygon(px, pz, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const zi = poly[i].z;
    const xj = poly[j].x;
    const zj = poly[j].z;
    const intersect = zi > pz !== zj > pz && px < ((xj - xi) * (pz - zi)) / (zj - zi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function polygonStats(poly) {
  let twiceArea = 0;
  let perimeter = 0;
  let cx = 0;
  let cz = 0;
  const n = poly.length;
  for (let i = 0; i < n; i += 1) {
    const a = poly[i];
    const b = poly[(i + 1) % n];
    const cross = a.x * b.z - b.x * a.z;
    twiceArea += cross;
    cx += (a.x + b.x) * cross;
    cz += (a.z + b.z) * cross;
    perimeter += Math.hypot(b.x - a.x, b.z - a.z);
  }
  const signedArea = twiceArea * 0.5;
  if (Math.abs(twiceArea) > 1e-6) {
    cx /= 3 * twiceArea;
    cz /= 3 * twiceArea;
  } else if (n > 0) {
    cx = poly.reduce((s, p) => s + p.x, 0) / n;
    cz = poly.reduce((s, p) => s + p.z, 0) / n;
  }
  return { signedArea, areaM2: Math.abs(signedArea), perimeterM: perimeter, cx, cz };
}

function inferKnownComplexName(pLocalX, pLocalZ, buildings) {
  if (pLocalX >= -180 && pLocalX <= 175 && pLocalZ >= -98 && pLocalZ <= 98) {
    return '풍림아이원 2단지 (201~214동)';
  }
  if (pLocalX >= 68 && pLocalX <= 176 && pLocalZ >= 106 && pLocalZ <= 248) {
    return '인천먼우금초등학교';
  }
  if (pLocalX >= -168 && pLocalX <= 68 && pLocalZ >= 106 && pLocalZ <= 256) {
    return '송도풍림아이원 3단지 (301~307동) · 먼우금초';
  }
  if (pLocalX >= 186 && pLocalX <= 448 && pLocalZ >= -80 && pLocalZ <= 248) {
    return '풍림아이원 1단지';
  }
  if (pLocalX >= -56 && pLocalX <= 178 && pLocalZ >= 256 && pLocalZ <= 496) {
    return '송도 금호어울림';
  }
  if (pLocalX >= 195 && pLocalX <= 395 && pLocalZ >= 258 && pLocalZ <= 515) {
    return '송도풍림아이원 4단지 (401~413동)';
  }
  if (pLocalX >= -220 && pLocalX <= -45 && pLocalZ >= 258 && pLocalZ <= 535) {
    return '송도풍림아이원 6단지 (601~610동)';
  }
  if (pLocalX >= -240 && pLocalX <= -178 && pLocalZ >= -100 && pLocalZ <= 100) {
    return '센트럴프라자 · 세진프라자 상가단지';
  }
  if (pLocalX >= -236 && pLocalX <= -176 && pLocalZ >= 122 && pLocalZ <= 258) {
    return '송도동우체국 · 송도1동행정복지센터 · 교회단지';
  }
  if (pLocalX >= -145 && pLocalX <= 135 && pLocalZ >= 540 && pLocalZ <= 690) {
    return '신송중학교 · 인천신송초등학교 · 신송공원';
  }
  if (pLocalX >= -190 && pLocalX <= 210 && pLocalZ >= -418 && pLocalZ <= -305) {
    return '송도힐스테이트 3·4·5단지 (301~502동)';
  }
  if (pLocalX >= 220 && pLocalX <= 415 && pLocalZ >= -412 && pLocalZ <= -312) {
    return '송도푸르지오월드마크 1·2단지 (101~202동)';
  }
  if (pLocalX >= -590 && pLocalX <= -245 && pLocalZ >= -295 && pLocalZ <= 130) {
    return '송도 더샵 퍼스트월드 (1~6동 · A~H동)';
  }
  if (
    (pLocalX >= -258 && pLocalX <= 207 && pLocalZ >= -285 && pLocalZ <= -188) ||
    (pLocalX >= -258 && pLocalX < -31 && pLocalZ > -188 && pLocalZ <= -96)
  ) {
    return '해양경찰청 · 드림시티 · 송도 밀레니엄';
  }
  if (pLocalX >= -31 && pLocalX <= 205 && pLocalZ >= -188 && pLocalZ <= -90) {
    return '센타프라자 · 이리옴프라자 · 아크리아1·2 상가단지';
  }
  if (pLocalX >= 210 && pLocalX <= 325 && pLocalZ >= -184 && pLocalZ <= -96) {
    return '송도프라자 · 위드 프리상뜨 주상복합';
  }
  if (pLocalX >= 218 && pLocalX <= 345 && pLocalZ >= -262 && pLocalZ <= -185) {
    return '송도 대우 이안 주상복합 (이안송도 101·102동)';
  }
  if (pLocalX >= 20 && pLocalX <= 207 && pLocalZ >= -498 && pLocalZ <= -410) {
    return '더 마란츠타워 · 기은빌딩 · 제이큐브 상가단지';
  }
  if (pLocalX >= -252 && pLocalX <= -60 && pLocalZ >= -506 && pLocalZ <= -412) {
    return '골든게이트 · 꿈에계단 · 제이블록 · 대홍프라자 상가단지';
  }
  if (pLocalX >= -472 && pLocalX <= -248 && pLocalZ >= -428 && pLocalZ <= -306) {
    return '송도푸르지오월드마크 7·8단지 (701~802동)';
  }
  if (pLocalX >= -62 && pLocalX <= 22 && pLocalZ >= -574 && pLocalZ <= -494) {
    return '대경스위트리아 · 해온프라자 더파크 · 카리스프라자';
  }
  if (pLocalX >= 22 && pLocalX <= 204 && pLocalZ >= -574 && pLocalZ <= -494) {
    return '월드메르디앙 송도 (101~104동) · 송도 더하이츠';
  }
  if (pLocalX >= 208 && pLocalX <= 316 && pLocalZ >= -568 && pLocalZ <= -415) {
    return '더 제니스 · 송도넥서스 · 아데니움플라자 · 도담프라자';
  }
  if (pLocalX >= -246 && pLocalX <= -62 && pLocalZ >= -579 && pLocalZ <= -506) {
    return '에스원타워 · 송도대경스위트리아파크뷰 · 더퍼스트시티송도';
  }
  if (pLocalX >= -356 && pLocalX <= -248 && pLocalZ >= -579 && pLocalZ <= -428) {
    return '세종프라자 · 차오름프라자 · 가온누리기독학교 · 인피니티타워 · 송도아리스타프라임';
  }
  if (pLocalX >= -242 && pLocalX <= 204 && pLocalZ >= -625 && pLocalZ <= -579) {
    return '혜인프라자 · 송정프라자 · 레드원프라자 · 더 아르곤 · 노브랜드 상가단지';
  }
  if (pLocalX >= 317 && pLocalX <= 425 && pLocalZ >= -567 && pLocalZ <= -407) {
    return '송도 하늘채 아이비원 (101~108동 · 그랜드 스트리트몰)';
  }
  if (pLocalX >= 205 && pLocalX <= 318 && pLocalZ >= -617 && pLocalZ <= -567) {
    return '이든프라자 · 에스엠프라자 상가단지 (신송로 168)';
  }
  if (pLocalX >= -465 && pLocalX <= -355 && pLocalZ >= -585 && pLocalZ <= -430) {
    return '송도 센트럴파크 리버리치 (101~103동) · 송도스위트리아 · 송도메디컬타워';
  }
  if (pLocalX >= -355 && pLocalX <= -248 && pLocalZ >= -625 && pLocalZ <= -579) {
    return '힐링플라자 · 해돋이로 171 상가단지 (송도본한의원 · 아티제)';
  }
  if (pLocalX >= -1010 && pLocalX <= -600 && pLocalZ >= -1360 && pLocalZ <= -330) {
    return '송도 센트럴파크 (해수공원 · 한옥마을 · 국립세계문자박물관 · 트라이보울)';
  }

  const nameCounts = new Map();
  for (const b of buildings) {
    if (!b.name || b.name === 'building' || b.name === 'apartments' || b.name === 'yes') continue;
    const base = b.name.replace(/\s*\d+동$/, '').trim() || b.name;
    nameCounts.set(base, (nameCounts.get(base) || 0) + 1);
  }
  if (nameCounts.size > 0) {
    const sorted = [...nameCounts.entries()].sort((a, b) => b[1] - a[1]);
    return sorted[0][0];
  }
  return null;
}

/**
 * Extracts all closed city blocks (단위 단지/블록) surrounded by drivable public roads
 * from raw OSM ways & nodes using planar half-edge face traversal.
 */
export function extractRoadBlocks({ ways, nodes, latLonToWorld, worldToParcelLocal }) {
  if (!ways || !nodes) return [];

  // 1. Spatial vertex merger (snap within 1.5m so nearby road endpoints connect)
  const snapSize = 1.5;
  const cellMap = new Map();
  const vertices = []; // { x, z }

  const getVertex = (x, z) => {
    const gx = Math.round(x / snapSize);
    const gz = Math.round(z / snapSize);
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dz = -1; dz <= 1; dz += 1) {
        const list = cellMap.get(`${gx + dx},${gz + dz}`);
        if (!list) continue;
        for (const vid of list) {
          const v = vertices[vid];
          if (Math.hypot(v.x - x, v.z - z) <= snapSize) return vid;
        }
      }
    }
    const vid = vertices.length;
    vertices.push({ x, z });
    const key = `${gx},${gz}`;
    if (!cellMap.has(key)) cellMap.set(key, []);
    cellMap.get(key).push(vid);
    return vid;
  };

  // 2. Collect undirected road edges & OSM buildings
  const edgeSet = new Set();
  const rawEdges = []; // { u, v, name }
  const osmBuildings = [];

  for (const w of ways) {
    if (!w.tags || !Array.isArray(w.nodes) || w.nodes.length < 2) continue;

    if (w.tags.highway && BLOCK_HIGHWAYS.has(w.tags.highway)) {
      const roadName = w.tags.name || w.tags.highway;
      for (let i = 0; i < w.nodes.length - 1; i += 1) {
        const n0 = nodes.get(w.nodes[i]);
        const n1 = nodes.get(w.nodes[i + 1]);
        if (!n0 || !n1) continue;
        const p0 = latLonToWorld(n0.lat, n0.lon);
        const p1 = latLonToWorld(n1.lat, n1.lon);
        const u = getVertex(p0.x, p0.z);
        const v = getVertex(p1.x, p1.z);
        if (u === v) continue;
        const key = u < v ? `${u}_${v}` : `${v}_${u}`;
        if (!edgeSet.has(key)) {
          edgeSet.add(key);
          rawEdges.push({ u, v, name: roadName });
        }
      }
    } else if (w.tags.building && w.nodes.length >= 3) {
      let cx = 0;
      let cz = 0;
      let cnt = 0;
      for (const nid of w.nodes) {
        const nd = nodes.get(nid);
        if (!nd) continue;
        const p = latLonToWorld(nd.lat, nd.lon);
        cx += p.x;
        cz += p.z;
        cnt += 1;
      }
      if (cnt >= 3) {
        osmBuildings.push({
          osmId: `way/${w.id}`,
          name: w.tags.name || w.tags['addr:housenumber'] || w.tags.building,
          x: cx / cnt,
          z: cz / cnt,
        });
      }
    }
  }

  if (rawEdges.length === 0) return [];

  // 3. Iteratively prune degree-1 dead-end vertices
  const adj = new Map();
  for (let i = 0; i < rawEdges.length; i += 1) {
    const { u, v } = rawEdges[i];
    if (!adj.has(u)) adj.set(u, new Set());
    if (!adj.has(v)) adj.set(v, new Set());
    adj.get(u).add(i);
    adj.get(v).add(i);
  }

  const removedEdge = new Uint8Array(rawEdges.length);
  const queue = [];
  for (const [vid, eSet] of adj.entries()) {
    if (eSet.size <= 1) queue.push(vid);
  }
  while (queue.length > 0) {
    const vid = queue.pop();
    const eSet = adj.get(vid);
    if (!eSet || eSet.size === 0) continue;
    for (const eid of [...eSet]) {
      if (removedEdge[eid]) continue;
      removedEdge[eid] = 1;
      const { u, v } = rawEdges[eid];
      const other = u === vid ? v : u;
      adj.get(vid).delete(eid);
      const otherSet = adj.get(other);
      if (otherSet) {
        otherSet.delete(eid);
        if (otherSet.size === 1) queue.push(other);
      }
    }
  }

  // 4. Build directed half-edges and sort outgoing half-edges at each vertex by angle
  const halfEdges = []; // { u, v, angle, roadName, twin, next }
  const outByVertex = new Map();

  for (let i = 0; i < rawEdges.length; i += 1) {
    if (removedEdge[i]) continue;
    const { u, v, name } = rawEdges[i];
    const pu = vertices[u];
    const pv = vertices[v];
    const he0 = halfEdges.length;
    const he1 = he0 + 1;
    halfEdges.push({
      u,
      v,
      angle: Math.atan2(pv.z - pu.z, pv.x - pu.x),
      roadName: name,
      twin: he1,
      next: -1,
    });
    halfEdges.push({
      u: v,
      v: u,
      angle: Math.atan2(pu.z - pv.z, pu.x - pv.x),
      roadName: name,
      twin: he0,
      next: -1,
    });
    if (!outByVertex.has(u)) outByVertex.set(u, []);
    if (!outByVertex.has(v)) outByVertex.set(v, []);
    outByVertex.get(u).push(he0);
    outByVertex.get(v).push(he1);
  }

  const outIndex = new Int32Array(halfEdges.length);
  for (const [, list] of outByVertex.entries()) {
    list.sort((a, b) => halfEdges[a].angle - halfEdges[b].angle);
    for (let i = 0; i < list.length; i += 1) {
      outIndex[list[i]] = i;
    }
  }

  // Link next half-edge: at vertex v, pick outgoing edge just before twin(u->v)
  for (let i = 0; i < halfEdges.length; i += 1) {
    const he = halfEdges[i];
    const list = outByVertex.get(he.v);
    if (!list || list.length === 0) continue;
    const revIdx = outIndex[he.twin];
    const nextIdx = (revIdx - 1 + list.length) % list.length;
    he.next = list[nextIdx];
  }

  // 5. Traverse minimal faces
  const visited = new Uint8Array(halfEdges.length);
  const blocks = [];

  for (let i = 0; i < halfEdges.length; i += 1) {
    if (visited[i]) continue;
    const cycleVerts = [];
    const roadNames = new Set();
    let cur = i;
    let guard = 0;
    let closed = false;

    while (cur !== -1 && guard < 2000) {
      if (visited[cur]) {
        closed = cur === i;
        break;
      }
      visited[cur] = 1;
      const he = halfEdges[cur];
      cycleVerts.push(vertices[he.u]);
      if (he.roadName) roadNames.add(he.roadName);
      cur = he.next;
      guard += 1;
    }

    if (!closed || cycleVerts.length < 3) continue;

    const stats = polygonStats(cycleVerts);
    // Interior minimal faces have positive signedArea; outer unbounded face has negative signedArea
    if (stats.signedArea <= 500 || stats.areaM2 > 600000) continue;

    const pLocal = worldToParcelLocal(stats.cx, stats.cz);
    // Keep within Songdo-dong island extent from district origin
    if (Math.hypot(stats.cx, stats.cz) > 5500) continue;

    const insideBuildings = [];
    for (const b of osmBuildings) {
      if (pointInPolygon(b.x, b.z, cycleVerts)) {
        insideBuildings.push(b);
      }
    }

    const knownName = inferKnownComplexName(pLocal.x, pLocal.z, insideBuildings);
    const roadHint = [...roadNames].slice(0, 2).join(' · ');

    blocks.push({
      polygon: cycleVerts,
      centroid: { x: stats.cx, z: stats.cz },
      pLocal: {
        x: Math.round(pLocal.x * 10) / 10,
        z: Math.round(pLocal.z * 10) / 10,
      },
      areaM2: Math.round(stats.areaM2),
      perimeterM: Math.round(stats.perimeterM),
      buildingCount: insideBuildings.length,
      buildings: insideBuildings,
      roadNames: [...roadNames],
      label: knownName || (roadHint ? `${roadHint} 일대` : '무명 블록'),
      distFromOrigin: Math.hypot(stats.cx, stats.cz),
    });
  }

  blocks.sort((a, b) => a.distFromOrigin - b.distFromOrigin);
  blocks.forEach((blk, idx) => {
    const num = (idx % 999) + 1;
    const letterIdx = Math.floor(idx / 999);
    const c1 = String.fromCharCode(65 + (Math.floor(letterIdx / 676) % 26));
    const c2 = String.fromCharCode(65 + (Math.floor(letterIdx / 26) % 26));
    const c3 = String.fromCharCode(65 + (letterIdx % 26));
    blk.index = idx + 1;
    blk.code = `${c1}${c2}${c3}${String(num).padStart(3, '0')}`;
  });

  return blocks;
}

/**
 * Finds the road-surrounded block containing world coordinates (wx, wz).
 */
export function findRoadBlockAt(blocks, wx, wz) {
  if (!Array.isArray(blocks) || blocks.length === 0) return null;
  for (const blk of blocks) {
    if (blk.polygon && pointInPolygon(wx, wz, blk.polygon)) {
      return blk;
    }
  }
  return null;
}
