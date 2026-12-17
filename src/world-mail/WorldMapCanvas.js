const HOME_HUB = {
  id: 'songdo',
  label: '인천 송도 본부',
  lat: 37.46,
  lon: 126.44,
};

// Simplified continent & island polygons [lon, lat]
const CONTINENTS = [
  // North America
  [
    [-168, 66], [-140, 70], [-125, 70], [-95, 70], [-80, 62], [-64, 60],
    [-55, 48], [-67, 45], [-75, 35], [-81, 25], [-83, 30], [-90, 29],
    [-97, 26], [-96, 19], [-87, 21], [-83, 10], [-78, 8], [-85, 11],
    [-94, 15], [-105, 20], [-112, 28], [-117, 32], [-124, 42], [-125, 49],
    [-136, 58], [-152, 60], [-164, 55], [-168, 66],
  ],
  // South America
  [
    [-78, 9], [-72, 12], [-62, 10], [-50, 1], [-35, -6], [-38, -14],
    [-41, -22], [-48, -28], [-54, -34], [-62, -40], [-67, -50], [-70, -55],
    [-75, -52], [-73, -42], [-71, -30], [-70, -18], [-77, -12], [-81, -5],
    [-79, 2], [-78, 9],
  ],
  // Europe
  [
    [-9, 37], [-9, 43], [-2, 43], [-4, 48], [2, 51], [8, 54], [9, 58],
    [5, 61], [15, 69], [28, 71], [40, 67], [55, 68], [58, 55], [48, 45],
    [38, 45], [29, 41], [23, 37], [18, 40], [15, 38], [12, 44], [7, 43],
    [3, 42], [-5, 36], [-9, 37],
  ],
  // UK
  [[-6, 50], [1.5, 51], [0, 54], [-3, 58], [-6, 57], [-5, 52], [-6, 50]],
  // Africa
  [
    [-17, 15], [-13, 28], [-6, 36], [10, 37], [12, 33], [25, 32], [33, 31],
    [43, 12], [51, 12], [49, 4], [41, -2], [40, -11], [35, -20], [31, -29],
    [20, -35], [15, -26], [12, -16], [12, -6], [9, 4], [2, 6], [-8, 5],
    [-16, 11], [-17, 15],
  ],
  // Asia
  [
    [28, 41], [42, 42], [52, 40], [58, 55], [68, 70], [105, 76], [140, 72],
    [175, 66], [162, 55], [142, 53], [135, 44], [129, 35], [126, 38],
    [122, 40], [121, 31], [116, 23], [108, 20], [109, 12], [104, 2],
    [99, 8], [97, 16], [90, 22], [80, 14], [77, 8], [72, 20], [66, 25],
    [56, 26], [49, 30], [44, 13], [35, 30], [35, 36], [28, 41],
  ],
  // Japan
  [[130, 32], [136, 34], [141, 38], [145, 44], [140, 42], [136, 36], [130, 33], [130, 32]],
  // Australia
  [
    [114, -22], [122, -17], [131, -12], [137, -14], [143, -11], [148, -20],
    [153, -28], [150, -37], [141, -38], [134, -34], [125, -33], [115, -34],
    [113, -26], [114, -22],
  ],
  // Antarctica
  [
    [-180, -72], [-120, -73], [-60, -64], [-55, -62], [-30, -74], [30, -70],
    [90, -67], [150, -70], [180, -72], [180, -85], [-180, -85], [-180, -72],
  ],
];

export class WorldMapCanvas {
  constructor(canvas, onSelectStation) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onSelectStation = onSelectStation;
    this.stations = [];
    this.letters = [];
    this.selectedStationId = 'sejong';
    this.serverOffsetMs = 0;
    this.hoverStationId = null;
    this.rafId = null;

    this._handleResize = this._resize.bind(this);
    this._handleClick = this._onClick.bind(this);
    this._handleMove = this._onMove.bind(this);

    window.addEventListener('resize', this._handleResize);
    this.canvas.addEventListener('click', this._handleClick);
    this.canvas.addEventListener('mousemove', this._handleMove);

    this._resize();
    this._startLoop();
  }

  setData({ stations, letters, selectedStationId, serverNow }) {
    if (stations) this.stations = stations;
    if (letters) this.letters = letters;
    if (selectedStationId) this.selectedStationId = selectedStationId;
    if (typeof serverNow === 'number') {
      this.serverOffsetMs = serverNow - Date.now();
    }
  }

  setSelectedStation(stationId) {
    this.selectedStationId = stationId;
  }

  destroy() {
    window.removeEventListener('resize', this._handleResize);
    this.canvas.removeEventListener('click', this._handleClick);
    this.canvas.removeEventListener('mousemove', this._handleMove);
    if (this.rafId) cancelAnimationFrame(this.rafId);
  }

  _resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(320, rect.width);
    this.height = Math.max(240, rect.height);
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  _project(lon, lat) {
    const padX = 22;
    const padY = 18;
    const w = this.width - padX * 2;
    const h = this.height - padY * 2;
    const x = padX + ((lon + 180) / 360) * w;
    const y = padY + ((90 - lat) / 180) * h;
    return { x, y };
  }

  _findStationAt(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    let best = null;
    let bestDist = 22;
    for (const st of this.stations) {
      const p = this._project(st.lon, st.lat);
      const d = Math.hypot(mx - p.x, my - p.y);
      if (d < bestDist) {
        bestDist = d;
        best = st;
      }
    }
    return best;
  }

  _onMove(e) {
    const hit = this._findStationAt(e.clientX, e.clientY);
    this.hoverStationId = hit ? hit.id : null;
    this.canvas.style.cursor = hit ? 'pointer' : 'default';
  }

  _onClick(e) {
    const hit = this._findStationAt(e.clientX, e.clientY);
    if (hit) {
      this.selectedStationId = hit.id;
      this.onSelectStation?.(hit.id);
    }
  }

  _startLoop() {
    const render = () => {
      this._draw();
      this.rafId = requestAnimationFrame(render);
    };
    this.rafId = requestAnimationFrame(render);
  }

  _draw() {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const now = Date.now() + this.serverOffsetMs;

    // Ocean gradient
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#071021');
    bg.addColorStop(1, '#0c1a33');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Graticule grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
    ctx.lineWidth = 1;
    for (let lon = -150; lon <= 150; lon += 30) {
      const a = this._project(lon, 85);
      const b = this._project(lon, -85);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    for (let lat = -60; lat <= 60; lat += 30) {
      const a = this._project(-180, lat);
      const b = this._project(180, lat);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    // Continents
    ctx.fillStyle = '#1b2b47';
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.45)';
    ctx.lineWidth = 1;
    for (const poly of CONTINENTS) {
      ctx.beginPath();
      poly.forEach(([lon, lat], idx) => {
        const pt = this._project(lon, lat);
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    const hubPt = this._project(HOME_HUB.lon, HOME_HUB.lat);

    // Route arcs to all stations
    for (const st of this.stations) {
      const pt = this._project(st.lon, st.lat);
      const isSelected = st.id === this.selectedStationId;
      ctx.beginPath();
      const ctrlX = (hubPt.x + pt.x) / 2;
      const ctrlY = Math.min(hubPt.y, pt.y) - Math.abs(hubPt.x - pt.x) * 0.14;
      ctx.moveTo(hubPt.x, hubPt.y);
      ctx.quadraticCurveTo(ctrlX, ctrlY, pt.x, pt.y);
      ctx.strokeStyle = isSelected
        ? 'rgba(56, 189, 248, 0.72)'
        : 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = isSelected ? 2 : 1;
      ctx.setLineDash(isSelected ? [] : [4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // In-transit mail planes
    const inTransit = this.letters.filter((l) => l.status === 'in_transit');
    for (const letter of inTransit) {
      const st = this.stations.find((s) => s.id === letter.country_id);
      if (!st) continue;
      const stPt = this._project(st.lon, st.lat);
      const total = Math.max(1, letter.arrives_at - letter.sent_at);
      const t = Math.max(0, Math.min(1, (now - letter.sent_at) / total));

      const p0 = letter.direction === 'outbound' ? hubPt : stPt;
      const p2 = letter.direction === 'outbound' ? stPt : hubPt;
      const ctrlX = (p0.x + p2.x) / 2;
      const ctrlY = Math.min(p0.y, p2.y) - Math.abs(p0.x - p2.x) * 0.14;

      const omt = 1 - t;
      const x = omt * omt * p0.x + 2 * omt * t * ctrlX + t * t * p2.x;
      const y = omt * omt * p0.y + 2 * omt * t * ctrlY + t * t * p2.y;

      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(52, 211, 153, 0.28)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(x, y, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = '#34d399';
      ctx.fill();
    }

    // Home Hub (Incheon Songdo)
    ctx.beginPath();
    ctx.arc(hubPt.x, hubPt.y, 9, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(hubPt.x, hubPt.y, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#38bdf8';
    ctx.fill();

    ctx.font = '600 11px Pretendard, sans-serif';
    ctx.fillStyle = '#bae6fd';
    ctx.fillText('송도 본부', hubPt.x + 8, hubPt.y + 4);

    // Research station pins
    for (const st of this.stations) {
      const pt = this._project(st.lon, st.lat);
      const isSelected = st.id === this.selectedStationId;
      const isHover = st.id === this.hoverStationId;

      if (isSelected || isHover) {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, isSelected ? 12 : 9, 0, Math.PI * 2);
        ctx.strokeStyle = isSelected ? '#38bdf8' : 'rgba(251, 191, 36, 0.7)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = isSelected ? '#38bdf8' : '#fbbf24';
      ctx.fill();

      ctx.font = isSelected ? '700 11px Pretendard, sans-serif' : '500 10px Pretendard, sans-serif';
      ctx.fillStyle = isSelected ? '#f8fafc' : '#cbd5e1';
      ctx.fillText(`${st.flag} ${st.city}`, pt.x + 7, pt.y + 3);
    }
  }
}
