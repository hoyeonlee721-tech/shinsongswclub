import * as THREE from 'three';
import { isNorthKorea, worldToLatLon } from './KoreaProjection.js';
import {
  computeOverallSentiment,
  findMunicipalityAt,
} from './KoreaMunicipalities.js';

export const TRACK_SPECS = {
  100: { speed: 100, costPerKm: 0.008, maxGrade: 0.045, label: '100 km/h (일반·인입선)' }, // 80억/km (조 단위)
  200: { speed: 200, costPerKm: 0.018, maxGrade: 0.035, label: '200 km/h (준고속선)' },
  300: { speed: 300, costPerKm: 0.034, maxGrade: 0.025, label: '300 km/h (표준 고속선)' },
  400: { speed: 400, costPerKm: 0.056, maxGrade: 0.020, label: '400 km/h (차세대 초고속)' },
};

export const FACILITY_COSTS = {
  passenger: 0.15, // 1,500억
  junction: 0.04, // 400억
  depot_comprehensive: 0.45, // 4,500억
  depot_stabling_light: 0.22, // 2,200억
  depot_stabling_only: 0.10, // 1,000억
};

export const DEPOT_ROLES = {
  comprehensive: { label: '정비 종합 (중정비+경정비)', capacity: 20, cost: 0.45 },
  stabling_light: { label: '주박+경정비', capacity: 12, cost: 0.22 },
  stabling_only: { label: '주박 전용', capacity: 10, cost: 0.10 },
};

// A* terrain grid pathfinder across Korean Peninsula (~4.2 km step)
function findTerrainPathXZ(p0, p1, mode, terrainApi, infiniteMode) {
  const stepKm = 4.2;
  const minX = Math.min(p0.x, p1.x) - 55;
  const maxX = Math.max(p0.x, p1.x) + 55;
  const minZ = Math.min(p0.z, p1.z) - 55;
  const maxZ = Math.max(p0.z, p1.z) + 55;

  const cols = Math.max(6, Math.min(90, Math.ceil((maxX - minX) / stepKm) + 1));
  const rows = Math.max(6, Math.min(90, Math.ceil((maxZ - minZ) / stepKm) + 1));

  const toGrid = (wx, wz) => ({
    gx: Math.max(0, Math.min(cols - 1, Math.round((wx - minX) / stepKm))),
    gz: Math.max(0, Math.min(rows - 1, Math.round((wz - minZ) / stepKm))),
  });
  const toWorld = (gx, gz) => ({
    x: minX + gx * stepKm,
    z: minZ + gz * stepKm,
  });

  const start = toGrid(p0.x, p0.z);
  const goal = toGrid(p1.x, p1.z);
  const total = cols * rows;
  const startIdx = start.gz * cols + start.gx;
  const goalIdx = goal.gz * cols + goal.gx;

  if (startIdx === goalIdx) {
    return [{ x: p0.x, z: p0.z }, { x: p1.x, z: p1.z }];
  }

  const gScore = new Float32Array(total).fill(Infinity);
  const fScore = new Float32Array(total).fill(Infinity);
  const cameFrom = new Int32Array(total).fill(-1);
  const closed = new Uint8Array(total);
  const openList = [startIdx];

  const elevCache = new Float32Array(total);
  for (let gz = 0; gz < rows; gz += 1) {
    for (let gx = 0; gx < cols; gx += 1) {
      const w = toWorld(gx, gz);
      elevCache[gz * cols + gx] = terrainApi.getElevationMetersXZ(w.x, w.z);
    }
  }

  const tunnelWeight = mode === 'cost' ? 14.0 : mode === 'balanced' ? 4.2 : 1.35;
  const bridgeWeight = mode === 'cost' ? 5.5 : mode === 'balanced' ? 2.2 : 1.3;
  const curveWeight = mode === 'cost' ? 0.1 : mode === 'balanced' ? 0.8 : 2.6;

  gScore[startIdx] = 0;
  fScore[startIdx] = Math.hypot(goal.gx - start.gx, goal.gz - start.gz) * stepKm;

  const dirs = [
    [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
    [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414],
  ];

  let iter = 0;
  const maxIter = 7500;

  while (openList.length > 0 && iter < maxIter) {
    iter += 1;
    let bestPos = 0;
    for (let i = 1; i < openList.length; i += 1) {
      if (fScore[openList[i]] < fScore[openList[bestPos]]) {
        bestPos = i;
      }
    }
    const curr = openList[bestPos];
    openList[bestPos] = openList[openList.length - 1];
    openList.pop();

    if (curr === goalIdx) break;
    if (closed[curr]) continue;
    closed[curr] = 1;

    const cx = curr % cols;
    const cz = Math.floor(curr / cols);
    const prev = cameFrom[curr];
    const prevDx = prev >= 0 ? cx - (prev % cols) : 0;
    const prevDz = prev >= 0 ? cz - Math.floor(prev / cols) : 0;
    const elevA = elevCache[curr];

    for (const [dx, dz, dMul] of dirs) {
      const nx = cx + dx;
      const nz = cz + dz;
      if (nx < 0 || nx >= cols || nz < 0 || nz >= rows) continue;
      const nIdx = nz * cols + nx;
      if (closed[nIdx]) continue;

      const w = toWorld(nx, nz);
      if (!infiniteMode) {
        const ll = worldToLatLon(w.x, w.z);
        if (isNorthKorea(ll.lat, ll.lon)) continue;
      }

      const elevB = elevCache[nIdx];
      let cost = dMul * stepKm;

      // Water/sea crossing penalty (bridge / subsea tunnel)
      if (elevB < -5) {
        cost += dMul * stepKm * bridgeWeight * (elevB < -40 ? 2.5 : 1.0);
      } else if (elevB > 260) {
        // High mountain ridge -> likely tunnel
        cost += dMul * stepKm * tunnelWeight * Math.min(3.0, (elevB - 200) / 300);
      }

      // Slope change penalty
      const dElev = Math.abs(elevB - elevA);
      if (dElev > 120) {
        cost += (dElev / 100) * (mode === 'cost' ? 2.8 : 1.2);
      }

      // Straightness vs urban curve allowance
      if (prev >= 0 && (dx !== prevDx || dz !== prevDz)) {
        const nearEndpoint =
          Math.hypot(w.x - p0.x, w.z - p0.z) < 14 ||
          Math.hypot(w.x - p1.x, w.z - p1.z) < 14;
        const localCurvePenalty = mode === 'premium' && nearEndpoint ? 0.35 : curveWeight;
        cost += localCurvePenalty;
      }

      const tentativeG = gScore[curr] + cost;
      if (tentativeG < gScore[nIdx]) {
        cameFrom[nIdx] = curr;
        gScore[nIdx] = tentativeG;
        fScore[nIdx] = tentativeG + Math.hypot(goal.gx - nx, goal.gz - nz) * stepKm;
        openList.push(nIdx);
      }
    }
  }

  // Reconstruct & subsample control points
  const rawPts = [];
  let trace = goalIdx;
  if (cameFrom[trace] === -1) {
    // Direct fallback if blocked
    return [{ x: p0.x, z: p0.z }, { x: p1.x, z: p1.z }];
  }
  while (trace !== -1) {
    const gx = trace % cols;
    const gz = Math.floor(trace / cols);
    rawPts.push(toWorld(gx, gz));
    trace = cameFrom[trace];
  }
  rawPts.reverse();
  rawPts[0] = { x: p0.x, z: p0.z };
  rawPts[rawPts.length - 1] = { x: p1.x, z: p1.z };

  // Simplify every ~3 points to feed smooth Catmull-Rom spline
  const simplified = [rawPts[0]];
  const stride = mode === 'premium' ? 5 : 3;
  for (let i = stride; i < rawPts.length - 1; i += stride) {
    simplified.push(rawPts[i]);
  }
  simplified.push(rawPts[rawPts.length - 1]);
  return simplified;
}

export function pickAutoTrackSpec(autoMode, segIndex, totalSegments, segLengthKm) {
  if (autoMode === 'cost') return segLengthKm < 25 ? 100 : 200;
  if (autoMode === 'balanced') return segLengthKm < 22 ? 200 : 300;
  // Premium: 400km/h on trunk segments, 200km/h on tight short urban approaches
  return segLengthKm < 16 && (segIndex === 0 || segIndex === totalSegments - 1) ? 200 : 400;
}

/**
 * Generates smooth 3D spline samples, vertical grade-clamped track profile,
 * automatic Tunnel / Bridge / Ground classification, and cost/speed metrics.
 */
export function buildPlannedLineAnalysis({
  stops,
  autoMode = 'balanced',
  segmentSpecs = null,
  defaultSpec = 300,
  terrainApi,
  infiniteMode = false,
}) {
  if (!stops || stops.length < 2) return null;

  const segments = [];
  let totalLengthKm = 0;
  let groundKm = 0;
  let bridgeKm = 0;
  let tunnelKm = 0;
  let totalCostJo = 0;
  let passengerStopsCount = 0;

  for (const s of stops) {
    if (s.type === 'passenger') passengerStopsCount += 1;
  }

  for (let sIdx = 0; sIdx < stops.length - 1; sIdx += 1) {
    const a = stops[sIdx];
    const b = stops[sIdx + 1];
    const directKm = Math.hypot(b.x - a.x, b.z - a.z);

    const ctrl = findTerrainPathXZ(a, b, autoMode, terrainApi, infiniteMode);
    const curvePts = ctrl.map((pt) => new THREE.Vector3(pt.x, 0, pt.z));
    const curve = new THREE.CatmullRomCurve3(curvePts, false, 'centripetal', 0.4);
    const approxLen = curve.getLength();

    const specSpeed =
      segmentSpecs?.[sIdx] ??
      (autoMode === 'manual'
        ? defaultSpec
        : pickAutoTrackSpec(autoMode, sIdx, stops.length - 1, approxLen));
    const spec = TRACK_SPECS[specSpeed] || TRACK_SPECS[300];

    const sampleCount = Math.max(12, Math.ceil(approxLen / 1.8));
    const pts = [];
    for (let i = 0; i <= sampleCount; i += 1) {
      const p = curve.getPoint(i / sampleCount);
      const terrainElev = terrainApi.getElevationMetersXZ(p.x, p.z);
      pts.push({
        x: p.x,
        z: p.z,
        terrainElev,
        trackElev: Math.max(8, terrainElev),
        kind: 'ground',
      });
    }

    // Clamp vertical profile by track maxGrade so mountains become tunnels & valleys become bridges
    pts[0].trackElev = Math.max(10, pts[0].terrainElev);
    pts[pts.length - 1].trackElev = Math.max(10, pts[pts.length - 1].terrainElev);

    // Smooth ground target first, then enforce max grade forward & backward
    const smoothElev = pts.map((pt, idx) => {
      let sum = 0;
      let cnt = 0;
      for (let k = Math.max(0, idx - 3); k <= Math.min(pts.length - 1, idx + 3); k += 1) {
        sum += Math.max(8, pts[k].terrainElev);
        cnt += 1;
      }
      return sum / cnt;
    });

    for (let i = 1; i < pts.length - 1; i += 1) {
      pts[i].trackElev = smoothElev[i];
    }

    for (let pass = 0; pass < 3; pass += 1) {
      for (let i = 1; i < pts.length - 1; i += 1) {
        const dKm = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
        const maxDeltaM = dKm * 1000 * spec.maxGrade;
        pts[i].trackElev = THREE.MathUtils.clamp(
          pts[i].trackElev,
          pts[i - 1].trackElev - maxDeltaM,
          pts[i - 1].trackElev + maxDeltaM,
        );
      }
      for (let i = pts.length - 2; i >= 1; i -= 1) {
        const dKm = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z);
        const maxDeltaM = dKm * 1000 * spec.maxGrade;
        pts[i].trackElev = THREE.MathUtils.clamp(
          pts[i].trackElev,
          pts[i + 1].trackElev - maxDeltaM,
          pts[i + 1].trackElev + maxDeltaM,
        );
      }
    }

    // Classify ground / bridge / tunnel and compute segment cost
    let segLen = 0;
    let segCost = 0;
    let segGround = 0;
    let segBridge = 0;
    let segTunnel = 0;

    for (let i = 0; i < pts.length; i += 1) {
      const diff = pts[i].terrainElev - pts[i].trackElev;
      if (pts[i].terrainElev < -2 || diff < -16) {
        pts[i].kind = 'bridge';
      } else if (diff > 18) {
        pts[i].kind = 'tunnel';
      } else {
        pts[i].kind = 'ground';
      }

      if (i > 0) {
        const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
        segLen += d;
        const k = pts[i].kind;
        const mul = k === 'tunnel' ? 5.2 : k === 'bridge' ? 2.6 : 1.0;
        segCost += d * spec.costPerKm * mul;
        if (k === 'tunnel') segTunnel += d;
        else if (k === 'bridge') segBridge += d;
        else segGround += d;
      }
    }

    totalLengthKm += segLen;
    groundKm += segGround;
    bridgeKm += segBridge;
    tunnelKm += segTunnel;
    totalCostJo += segCost;

    segments.push({
      index: sIdx,
      fromName: a.name,
      toName: b.name,
      specSpeed,
      directKm,
      lengthKm: segLen,
      groundKm: segGround,
      bridgeKm: segBridge,
      tunnelKm: segTunnel,
      costJo: segCost,
      points: pts,
    });
  }

  // Average scheduled speed & local-train ("전철화") check
  const avgStopSpacingKm =
    passengerStopsCount >= 2 ? totalLengthKm / (passengerStopsCount - 1) : totalLengthKm;
  const maxSpecSpeed = Math.max(...segments.map((s) => s.specSpeed));
  const stopPenaltyHours = Math.max(0, passengerStopsCount - 2) * 0.085; // ~5.1 min accel/decel/dwell per intermediate stop
  const cruiseHours = segments.reduce(
    (acc, s) => acc + s.lengthKm / (s.specSpeed * 0.88),
    0,
  );
  const scheduledSpeedKmh = totalLengthKm / Math.max(0.05, cruiseHours + stopPenaltyHours);
  const localTrainWarning =
    passengerStopsCount >= 3 && avgStopSpacingKm < 28 && maxSpecSpeed >= 200;

  return {
    segments,
    totalLengthKm,
    groundKm,
    bridgeKm,
    tunnelKm,
    totalCostJo,
    avgStopSpacingKm,
    scheduledSpeedKmh,
    localTrainWarning,
    passengerStopsCount,
  };
}

/**
 * Simulates public reaction & sentiment delta when publishing a route proposal before construction.
 */
export function evaluateProposalPublicReaction(
  analysis,
  stops,
  municipalities,
  infiniteMode,
) {
  const activeMunis = infiniteMode
    ? municipalities
    : municipalities.filter((m) => m.region === 'south');

  const servedMuniIds = new Set();
  for (const st of stops) {
    if (st.type !== 'passenger') continue;
    const exact = findMunicipalityAt(municipalities, st.x, st.z, infiniteMode);
    if (exact) servedMuniIds.add(exact.id);
    // Also serve adjacent dense urban districts within 8km
    for (const m of activeMunis) {
      if (Math.hypot(st.x - m.centroid.x, st.z - m.centroid.z) <= 8) {
        servedMuniIds.add(m.id);
      }
    }
  }

  const nearbyMuniIds = new Set();
  for (const st of stops) {
    if (st.type !== 'passenger') continue;
    for (const m of activeMunis) {
      if (
        !servedMuniIds.has(m.id) &&
        !m.hasStation &&
        Math.hypot(st.x - m.centroid.x, st.z - m.centroid.z) <= 16
      ) {
        nearbyMuniIds.add(m.id);
      }
    }
  }

  // Detect bypassed municipalities (track passes within 8km of centroid without a passenger stop)
  const bypassed = [];
  const bypassedSet = new Set();
  for (const m of activeMunis) {
    if (servedMuniIds.has(m.id) || nearbyMuniIds.has(m.id) || m.hasStation) continue;
    let minDist = Infinity;
    for (const seg of analysis.segments) {
      for (const pt of seg.points) {
        const d = Math.hypot(pt.x - m.centroid.x, pt.z - m.centroid.z);
        if (d < minDist) minDist = d;
      }
    }
    if (minDist <= 8 && bypassed.length < 4) {
      bypassed.push(m);
      bypassedSet.add(m.id);
    }
  }

  const stationBoost = analysis.localTrainWarning ? 34 : 42;
  const nearbyBoost = analysis.localTrainWarning ? 6 : 14;

  const simulated = activeMunis.map((m) => {
    if (servedMuniIds.has(m.id)) {
      return {
        ...m,
        hasStation: true,
        sentiment: Math.min(95, m.sentiment + stationBoost),
        petition: Math.max(5, m.petition - stationBoost),
      };
    }
    if (nearbyMuniIds.has(m.id)) {
      return {
        ...m,
        sentiment: Math.min(92, m.sentiment + nearbyBoost),
        petition: Math.max(5, m.petition - nearbyBoost),
      };
    }
    if (bypassedSet.has(m.id)) {
      return {
        ...m,
        sentiment: Math.max(10, m.sentiment - 4),
        petition: Math.min(95, m.petition + 4),
      };
    }
    return m;
  });

  const beforeSent = computeOverallSentiment(municipalities, infiniteMode);
  const afterSent = computeOverallSentiment(simulated, infiniteMode);

  const reactions = [];
  for (const mid of servedMuniIds) {
    const m = activeMunis.find((x) => x.id === mid);
    if (m) {
      reactions.push({
        type: 'positive',
        text: `👍 ${m.fullName}: "고속철도 역 신설 계획을 환영합니다!"`,
      });
    }
  }
  for (const bm of bypassed) {
    reactions.push({
      type: 'negative',
      text: `😠 ${bm.fullName}: "선로가 지나가기만 하고 정차역이 없어요!"`,
    });
  }
  if (analysis.localTrainWarning) {
    reactions.push({
      type: 'warn',
      text: `⚠️ 이용객 불만: "역 간격(${analysis.avgStopSpacingKm.toFixed(1)}km)이 너무 좁아 전철처럼 느려요!"`,
    });
  }
  if (reactions.length === 0) {
    reactions.push({
      type: 'info',
      text: '💬 시민 여론: 지자체 구역 안에 여객역을 두고 노선을 연결해 보세요.',
    });
  }

  return {
    beforeSentiment: beforeSent,
    projectedSentiment: afterSent,
    delta: afterSent - beforeSent,
    servedMuniIds: Array.from(servedMuniIds),
    nearbyMuniIds: Array.from(nearbyMuniIds),
    bypassedMuniIds: Array.from(bypassedSet),
    stationBoost,
    nearbyBoost,
    reactions,
  };
}

/**
 * Estimates daily ridership and fare revenue for a planned or built line.
 */
export function estimateBuiltLineMetrics(
  analysis,
  stops,
  municipalities,
  infiniteMode,
) {
  const activeMunis = infiniteMode
    ? municipalities
    : municipalities.filter((m) => m.region === 'south');

  const passengerStops = (stops || []).filter((s) => s.type === 'passenger');
  const servedMap = new Map();

  for (const st of passengerStops) {
    const exact = findMunicipalityAt(municipalities, st.x, st.z, infiniteMode);
    if (exact && !servedMap.has(exact.id)) {
      servedMap.set(exact.id, exact);
    }
    for (const m of activeMunis) {
      if (!servedMap.has(m.id) && Math.hypot(st.x - m.centroid.x, st.z - m.centroid.z) <= 10) {
        servedMap.set(m.id, m);
      }
    }
  }

  let servedPopMan = 0;
  const servedMuniNames = [];
  for (const m of servedMap.values()) {
    servedPopMan += Number(m.pop || 0);
    servedMuniNames.push(m.name);
  }
  if (servedPopMan <= 0 && passengerStops.length > 0) {
    servedPopMan = passengerStops.length * 15;
  }

  const speedFactor = Math.max(0.55, Math.min(1.85, (analysis?.scheduledSpeedKmh || 180) / 190));
  const stopPairs = Math.max(1, (passengerStops.length * (passengerStops.length - 1)) / 2);
  const networkFactor = 1 + Math.min(2.2, Math.log10(stopPairs + 1) * 0.95);
  const distFactor = Math.max(0.55, Math.min(1.45, (analysis?.totalLengthKm || 50) / 160));
  const localPenalty = analysis?.localTrainWarning ? 0.78 : 1.0;

  const rawRiders =
    servedPopMan * 18 * speedFactor * networkFactor * distFactor * localPenalty;
  const dailyRiders =
    passengerStops.length >= 2 ? Math.max(1200, Math.round(rawRiders / 100) * 100) : 0;

  const avgTripKm = Math.max(20, Math.min((analysis?.totalLengthKm || 40) * 0.58, 280));
  const dailyRevenueEok = Number(((dailyRiders * avgTripKm * 145) / 1e8).toFixed(2));

  return {
    dailyRiders,
    dailyRevenueEok,
    servedPopMan: Math.round(servedPopMan),
    servedMuniNames,
  };
}
