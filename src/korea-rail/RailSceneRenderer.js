import * as THREE from 'three';

const KIND_COLORS = {
  ground: 0x10b981,
  bridge: 0x38bdf8,
  tunnel: 0xf97316,
};

export class RailSceneRenderer {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.root.name = 'KoreaRailNetwork';
    this.scene.add(this.root);

    this.stationsGroup = new THREE.Group();
    this.previewGroup = new THREE.Group();
    this.builtLinesGroup = new THREE.Group();
    this.root.add(this.stationsGroup, this.previewGroup, this.builtLinesGroup);

    this.stationMeshes = new Map();
  }

  renderStations(stations, terrainApi, selectedStopIds = []) {
    while (this.stationsGroup.children.length > 0) {
      this.stationsGroup.remove(this.stationsGroup.children[0]);
    }
    this.stationMeshes.clear();

    const yScale = terrainApi.getExaggeration() / 1000;
    const selectedSet = new Set(selectedStopIds);

    for (const st of stations) {
      const g = new THREE.Group();
      const elev = Math.max(0, terrainApi.getElevationMetersXZ(st.x, st.z));
      g.position.set(st.x, elev * yScale, st.z);

      const isSelected = selectedSet.has(st.id);

      if (st.type === 'passenger') {
        const base = new THREE.Mesh(
          new THREE.CylinderGeometry(1.5, 1.8, 0.7, 16),
          new THREE.MeshStandardMaterial({
            color: isSelected ? 0xfacc15 : 0x2563eb,
            emissive: isSelected ? 0xca8a04 : 0x1d4ed8,
            emissiveIntensity: 0.45,
          }),
        );
        base.position.y = 0.35;
        const roof = new THREE.Mesh(
          new THREE.BoxGeometry(2.6, 0.35, 1.5),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 }),
        );
        roof.position.y = 0.95;
        g.add(base, roof);
      } else if (st.type === 'junction') {
        const diamond = new THREE.Mesh(
          new THREE.OctahedronGeometry(1.3, 0),
          new THREE.MeshStandardMaterial({
            color: isSelected ? 0xfacc15 : 0xa855f7,
            emissive: 0x7e22ce,
            emissiveIntensity: 0.4,
          }),
        );
        diamond.position.y = 1.1;
        g.add(diamond);
      } else {
        // Depot (차량사업소)
        const roleColor =
          st.depotRole === 'comprehensive'
            ? 0xef4444
            : st.depotRole === 'stabling_light'
              ? 0xf59e0b
              : 0x64748b;
        const shed = new THREE.Mesh(
          new THREE.BoxGeometry(3.2, 1.0, 2.0),
          new THREE.MeshStandardMaterial({
            color: isSelected ? 0xfacc15 : roleColor,
            roughness: 0.45,
          }),
        );
        shed.position.y = 0.5;
        g.add(shed);
      }

      if (isSelected) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(2.2, 2.7, 24),
          new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }),
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.08;
        g.add(ring);
      }

      g.userData.stationId = st.id;
      this.stationsGroup.add(g);
      this.stationMeshes.set(st.id, g);
    }
  }

  _buildLineGroup(analysis, terrainApi, { isPreview = false, selectedSegIdx = -1 } = {}) {
    const group = new THREE.Group();
    const yScale = terrainApi.getExaggeration() / 1000;

    for (const seg of analysis.segments) {
      const isHighlight = seg.index === selectedSegIdx;

      // Split segment points into contiguous runs of ground / bridge / tunnel
      let runStart = 0;
      while (runStart < seg.points.length - 1) {
        const kind = seg.points[runStart + 1].kind;
        let runEnd = runStart + 1;
        while (
          runEnd < seg.points.length - 1 &&
          seg.points[runEnd + 1].kind === kind
        ) {
          runEnd += 1;
        }

        const runPts = [];
        for (let i = runStart; i <= runEnd; i += 1) {
          const p = seg.points[i];
          const py =
            kind === 'tunnel'
              ? p.trackElev * yScale
              : Math.max(p.trackElev, p.terrainElev + 4) * yScale;
          runPts.push(new THREE.Vector3(p.x, py + 0.12, p.z));
        }

        if (runPts.length >= 2) {
          const curve = new THREE.CatmullRomCurve3(runPts);
          const radius = isHighlight ? 0.55 : isPreview ? 0.36 : 0.42;
          const tubeGeo = new THREE.TubeGeometry(
            curve,
            Math.max(4, runPts.length * 2),
            radius,
            6,
            false,
          );
          const col = isHighlight ? 0xfacc15 : KIND_COLORS[kind] || 0x10b981;
          const mat = new THREE.MeshStandardMaterial({
            color: col,
            emissive: col,
            emissiveIntensity: isPreview ? 0.35 : 0.25,
            transparent: isPreview || kind === 'tunnel',
            opacity: kind === 'tunnel' ? 0.65 : isPreview ? 0.78 : 0.96,
            roughness: 0.4,
          });
          const mesh = new THREE.Mesh(tubeGeo, mat);
          mesh.userData.segmentIndex = seg.index;
          group.add(mesh);

          // Bridge piers down to ground/seafloor
          if (kind === 'bridge') {
            const pierMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.7 });
            for (let i = runStart; i <= runEnd; i += 2) {
              const p = seg.points[i];
              const topY = Math.max(p.trackElev, p.terrainElev + 4) * yScale;
              const botY = Math.min(0, p.terrainElev) * yScale;
              const h = Math.max(0.4, topY - botY);
              const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, h, 6), pierMat);
              pier.position.set(p.x, botY + h * 0.5, p.z);
              group.add(pier);
            }
          }
        }

        runStart = runEnd;
      }
    }

    return group;
  }

  renderPreview(analysis, terrainApi, selectedSegIdx = -1) {
    while (this.previewGroup.children.length > 0) {
      this.previewGroup.remove(this.previewGroup.children[0]);
    }
    if (!analysis) return;
    this.previewGroup.add(
      this._buildLineGroup(analysis, terrainApi, { isPreview: true, selectedSegIdx }),
    );
  }

  renderBuiltLines(builtLines, terrainApi) {
    while (this.builtLinesGroup.children.length > 0) {
      this.builtLinesGroup.remove(this.builtLinesGroup.children[0]);
    }
    for (const line of builtLines) {
      if (line.analysis) {
        this.builtLinesGroup.add(
          this._buildLineGroup(line.analysis, terrainApi, { isPreview: false }),
        );
      }
    }
  }
}
