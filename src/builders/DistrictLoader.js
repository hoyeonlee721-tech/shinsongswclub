import * as THREE from 'three';
import { buildSoutheastRoad, buildTJunctionAndNeRoad, buildSeRoadExtension } from './RoadBuilder.js?v=20270101-roads';
import { buildDistrictBuildings } from './BuildingBuilder.js';
import { buildSiteFeatures } from './SiteBuilder.js';
import { buildBuildingEntrances } from './InteriorBuilder.js';
import { buildElementarySchool } from './SchoolBuilder.js';
import { buildImmediateSurroundings } from './SurroundingBuilder.js';
import { buildFirstWorldComplex } from './FirstWorldBuilder.js';
import { buildPrugioWorldmarkComplex } from './PrugioWorldmarkBuilder.js';
import { buildIaanSongdoComplex } from './IaanSongdoBuilder.js';
import { OsmCityLoader } from './OsmBuilder.js?v=20270101-roads';

function createRoundedRectPoints(lengthM, depthM, radiusM, segmentsPerCorner = 10) {
  const hw = lengthM * 0.5;
  const hd = depthM * 0.5;
  const r = Math.min(radiusM, hw * 0.4, hd * 0.4);
  const corners = [
    { cx: hw - r, cz: -hd + r, start: -Math.PI / 2, end: 0 },
    { cx: hw - r, cz: hd - r, start: 0, end: Math.PI / 2 },
    { cx: -hw + r, cz: hd - r, start: Math.PI / 2, end: Math.PI },
    { cx: -hw + r, cz: -hd + r, start: Math.PI, end: (Math.PI * 3) / 2 },
  ];

  const pts = [];
  for (const c of corners) {
    for (let i = 0; i <= segmentsPerCorner; i += 1) {
      const angle = c.start + ((c.end - c.start) * i) / segmentsPerCorner;
      pts.push(new THREE.Vector3(c.cx + Math.cos(angle) * r, 0.26, c.cz + Math.sin(angle) * r));
    }
  }
  pts.push(pts[0].clone());
  return pts;
}

function createMeterGrid(halfExtent = 230) {
  const group = new THREE.Group();
  group.name = 'MeterGridGroup';

  const minorVerts = [];
  const majorVerts = [];

  for (let i = -halfExtent; i <= halfExtent; i += 10) {
    const target = i % 50 === 0 ? majorVerts : minorVerts;
    target.push(-halfExtent, 0.24, i, halfExtent, 0.24, i);
    target.push(i, 0.24, -halfExtent, i, 0.24, halfExtent);
  }

  const minorGeo = new THREE.BufferGeometry();
  minorGeo.setAttribute('position', new THREE.Float32BufferAttribute(minorVerts, 3));
  const minorLines = new THREE.LineSegments(
    minorGeo,
    new THREE.LineBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.16 }),
  );

  const majorGeo = new THREE.BufferGeometry();
  majorGeo.setAttribute('position', new THREE.Float32BufferAttribute(majorVerts, 3));
  const majorLines = new THREE.LineSegments(
    majorGeo,
    new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.35 }),
  );

  // North arrow indicator at (0, 0.2, -halfExtent + 10)
  const northShape = new THREE.ConeGeometry(3.2, 9, 4);
  const northArrow = new THREE.Mesh(
    northShape,
    new THREE.MeshBasicMaterial({ color: 0xef4444 }),
  );
  northArrow.rotation.x = -Math.PI / 2;
  northArrow.position.set(0, 0.4, -halfExtent + 12);

  group.add(minorLines, majorLines, northArrow);
  return group;
}

function createParcelBoundary(meta) {
  const group = new THREE.Group();
  group.name = 'ParcelBoundaryGroup';

  const pts = createRoundedRectPoints(meta.parcelLengthM, meta.parcelDepthM, meta.cornerRadiusM);
  const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
  const lineMat = new THREE.LineBasicMaterial({ color: 0x34d399 });
  const borderLine = new THREE.Line(lineGeo, lineMat);

  // Subtle ribbon along perimeter for crisp visibility against satellite
  const curve = new THREE.CatmullRomCurve3(pts.slice(0, -1), true, 'catmullrom', 0.05);
  const tubeGeo = new THREE.TubeGeometry(curve, 160, 0.45, 6, true);
  const tubeMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.85,
  });
  const tube = new THREE.Mesh(tubeGeo, tubeMat);
  tube.position.y = 0.26;

  group.add(borderLine, tube);
  return group;
}

function createParcelGroundPad(meta) {
  const pts = createRoundedRectPoints(meta.parcelLengthM, meta.parcelDepthM, meta.cornerRadiusM);
  const shape = new THREE.Shape();
  pts.forEach((p, idx) => {
    if (idx === 0) shape.moveTo(p.x, -p.z);
    else if (idx < pts.length - 1) shape.lineTo(p.x, -p.z);
  });
  shape.closePath();

  const geo = new THREE.ShapeGeometry(shape);
  const mat = new THREE.MeshStandardMaterial({
    color: 0x48574a,
    roughness: 0.95,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  const pad = new THREE.Mesh(geo, mat);
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = 0.0;
  pad.receiveShadow = true;
  return pad;
}

function computeCameraPresets(meta) {
  const rotRad = THREE.MathUtils.degToRad(meta.parcelRotationYDeg);
  const localToWorld = (lx, ly, lz) =>
    new THREE.Vector3(lx, ly, lz).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotRad);

  return {
    overview: {
      position: localToWorld(-145, 165, 245),
      target: localToWorld(10, 8, 25),
    },
    'se-road': {
      position: localToWorld(-165, 38, 128),
      target: localToWorld(45, 8, 92),
    },
    pedestrian: {
      position: localToWorld(-95, 2.2, 108),
      target: localToWorld(25, 11, 88),
    },
    facade: {
      position: localToWorld(-48, 2.2, 108),
      target: localToWorld(-48, 22, 71),
    },
    'mgmt-office': {
      position: localToWorld(-74, 14, -52),
      target: localToWorld(-106, 12, -56),
    },
    't-junction': {
      position: localToWorld(222, 46, 140),
      target: localToWorld(176, 4, 98),
    },
    school: {
      position: localToWorld(154, 48, 72),
      target: localToWorld(126, 12, 152),
    },
    'top-down': {
      position: new THREE.Vector3(0, 420, 0.5),
      target: new THREE.Vector3(0, 0, 0),
    },
  };
}

/**
 * Loads a district directory (`meta.json` + `layout.json`) and mounts its layers into the scene.
 */
export async function loadDistrict(basePath, scene) {
  const [metaRes, layoutRes] = await Promise.all([
    fetch(`${basePath}/meta.json`),
    fetch(`${basePath}/layout.json?v=20270101-roads`),
  ]);
  if (!metaRes.ok || !layoutRes.ok) {
    throw new Error(`구역 데이터를 불러오지 못했습니다: ${basePath}`);
  }

  const meta = await metaRes.json();
  const layout = await layoutRes.json();

  const root = new THREE.Group();
  root.name = meta.id;
  root.position.set(...(meta.worldOffset || [0, 0, 0]));
  scene.add(root);

  // 1. Calibrated satellite plane (world axis aligned, N = -Z)
  const sat = meta.satellite;
  const satMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.96,
    metalness: 0.0,
    transparent: true,
    opacity: 0.92,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const texLoader = new THREE.TextureLoader();
  const satTexture = await new Promise((resolve, reject) => {
    texLoader.load(`${basePath}/${sat.file}`, resolve, undefined, reject);
  });
  satTexture.colorSpace = THREE.SRGBColorSpace;
  satTexture.anisotropy = 8;
  satMat.map = satTexture;
  satMat.needsUpdate = true;

  const satGeo = new THREE.PlaneGeometry(sat.widthM, sat.heightM);
  const satelliteMesh = new THREE.Mesh(satGeo, satMat);
  satelliteMesh.rotation.x = -Math.PI / 2;
  satelliteMesh.position.set(sat.offsetX, 0.04, sat.offsetZ);
  satelliteMesh.receiveShadow = true;
  satelliteMesh.visible = false;
  root.add(satelliteMesh);

  // 2. Meter grid (10m / 50m)
  const gridGroup = createMeterGrid(230);
  root.add(gridGroup);

  // 3. Parcel-local coordinate group aligned with the SE road
  const parcelGroup = new THREE.Group();
  parcelGroup.name = `${meta.id}-parcel`;
  parcelGroup.rotation.y = THREE.MathUtils.degToRad(meta.parcelRotationYDeg);
  root.add(parcelGroup);

  const parcelPad = createParcelGroundPad(meta);
  parcelGroup.add(parcelPad);

  const boundaryGroup = createParcelBoundary(meta);
  parcelGroup.add(boundaryGroup);

  const { roadGroup, greeneryGroup } = buildSoutheastRoad(layout.seRoad);
  parcelGroup.add(roadGroup, greeneryGroup);

  if (layout.tJunction) {
    const { junctionRoadGroup, junctionGreeneryGroup } = buildTJunctionAndNeRoad(
      layout.tJunction,
      layout.seRoad,
      layout.seJunction || null,
    );
    roadGroup.add(junctionRoadGroup);
    greeneryGroup.add(junctionGreeneryGroup);

    if (layout.seJunction) {
      const { extRoadGroup, extGreeneryGroup } = buildSeRoadExtension(layout.seJunction, layout.tJunction);
      roadGroup.add(extRoadGroup);
      greeneryGroup.add(extGreeneryGroup);
    }
  }

  const buildingsList = layout.buildings || layout.provisionalBuildings || [];
  const { siteGroup, siteTreesGroup } = buildSiteFeatures(layout.siteFeatures || {}, buildingsList);
  parcelGroup.add(siteGroup);
  greeneryGroup.add(siteTreesGroup);

  const buildingsGroup = buildDistrictBuildings(buildingsList);
  const { entrancesGroup, entrances } = buildBuildingEntrances(buildingsList);
  buildingsGroup.add(entrancesGroup);
  parcelGroup.add(buildingsGroup);

  let schoolGroup = null;
  let schoolColliders = [];
  if (layout.school) {
    const builtSchool = buildElementarySchool(layout.school);
    schoolGroup = builtSchool.schoolGroup;
    schoolColliders = builtSchool.schoolColliders;
    parcelGroup.add(schoolGroup);
  }

  const surroundingsGroup = buildImmediateSurroundings();
  parcelGroup.add(surroundingsGroup);

  const firstWorldGroup = buildFirstWorldComplex();
  parcelGroup.add(firstWorldGroup);

  const prugioWmGroup = buildPrugioWorldmarkComplex();
  parcelGroup.add(prugioWmGroup);

  const iaanSongdoGroup = buildIaanSongdoComplex();
  parcelGroup.add(iaanSongdoGroup);

  const osmLoader = new OsmCityLoader(meta, scene);

  const layers = {
    satellite: satelliteMesh,
    grid: gridGroup,
    boundary: boundaryGroup,
    road: roadGroup,
    greenery: greeneryGroup,
    siteFeatures: siteGroup,
    buildings: buildingsGroup,
    school: schoolGroup,
    surroundings: surroundingsGroup,
    osm: osmLoader.osmGroup,
  };

  return {
    meta,
    layout,
    root,
    parcelGroup,
    buildingsList,
    schoolColliders,
    entrances,
    osmLoader,
    layers,
    satelliteMaterial: satMat,
    presets: computeCameraPresets(meta),
  };
}
