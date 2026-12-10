import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const QUALITY_PRESETS = {
  low: {
    maxDpr: 1,
    shadows: false,
    shadowMapSize: 1024,
    fogNear: 900,
    fogFar: 2400,
    floorWindowRadius: 2,
  },
  medium: {
    maxDpr: 1.5,
    shadows: true,
    shadowMapSize: 2048,
    fogNear: 1100,
    fogFar: 3200,
    floorWindowRadius: 4,
  },
  high: {
    maxDpr: 2,
    shadows: true,
    shadowMapSize: 4096,
    fogNear: 1400,
    fogFar: 4200,
    floorWindowRadius: 6,
  },
};

/**
 * Scene, renderer, lighting, camera, and quality manager dedicated to the 613m Incheon Tower view.
 */
export class TowerSceneManager {
  constructor(container) {
    this.container = container;
    this.scene = new THREE.Scene();
    this.quality = 'medium';
    this.keysDown = new Set();
    this.transition = null;
    this.statsCallback = null;
    this.updateCallback = null;

    this._frameCount = 0;
    this._fpsTimer = 0;
    this._currentFps = 0;
    this._lastTime = performance.now();

    this._initScene();
    this._initCamera();
    this._initRenderer();
    this._initLights();
    this._initControls();
    this._bindEvents();
  }

  _initScene() {
    this.exteriorSkyTexture = this._createSkyTexture();
    this.exteriorFog = new THREE.Fog(0x9fbcd8, 1100, 3200);
    this.scene.background = this.exteriorSkyTexture;
    this.scene.fog = this.exteriorFog;
  }

  _createSkyTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, '#2e598c');
    grad.addColorStop(0.42, '#6a97c4');
    grad.addColorStop(0.76, '#b6d2ea');
    grad.addColorStop(1.0, '#e2ebf3');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 16, 256);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _initCamera() {
    const aspect = this.container.clientWidth / Math.max(1, this.container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(50, aspect, 0.15, 6500);
    this.camera.position.set(420, 320, 560);
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      logarithmicDepthBuffer: true,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.container.appendChild(this.renderer.domElement);
  }

  _initLights() {
    this.hemiLight = new THREE.HemisphereLight(0xe6f2ff, 0x4b5563, 0.92);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff5e6, 2.15);
    this.sunLight.position.set(280, 680, 320);
    this.sunLight.target.position.set(0, 220, 0);
    this.sunLight.castShadow = true;

    this.sunLight.shadow.camera.left = -380;
    this.sunLight.shadow.camera.right = 380;
    this.sunLight.shadow.camera.top = 480;
    this.sunLight.shadow.camera.bottom = -280;
    this.sunLight.shadow.camera.near = 50;
    this.sunLight.shadow.camera.far = 1600;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.05;

    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Subtle fill lights inside the sunken root basin and atrium
    const basinFill = new THREE.PointLight(0xeef6ff, 1800, 260, 1.6);
    basinFill.position.set(0, -4, 98);
    this.scene.add(basinFill);

    const basinFillBack = new THREE.PointLight(0xeef6ff, 1800, 260, 1.6);
    basinFillBack.position.set(0, -4, -98);
    this.scene.add(basinFillBack);

    const atriumFill = new THREE.PointLight(0xfffaf0, 2200, 220, 1.5);
    atriumFill.position.set(0, 24, 0);
    this.scene.add(atriumFill);

    this.applyQuality('medium');
  }

  _initControls() {
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.maxPolarAngle = Math.PI * 0.72;
    this.controls.minDistance = 4;
    this.controls.maxDistance = 2400;
    this.controls.target.set(0, 220, 0);
  }

  _bindEvents() {
    window.addEventListener('resize', () => this._onResize());
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT') return;
      this.keysDown.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.keysDown.delete(e.code);
    });
  }

  _onResize() {
    const w = this.container.clientWidth;
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.applyQuality(this.quality);
  }

  applyQuality(level) {
    const preset = QUALITY_PRESETS[level] || QUALITY_PRESETS.medium;
    this.quality = level;

    const dpr = Math.min(window.devicePixelRatio || 1, preset.maxDpr);
    this.renderer.setPixelRatio(dpr);

    this.renderer.shadowMap.enabled = preset.shadows;
    this.sunLight.castShadow = preset.shadows;
    if (this.sunLight.shadow.mapSize.width !== preset.shadowMapSize) {
      this.sunLight.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
      if (this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
    }

    if (this.exteriorFog) {
      this.exteriorFog.near = preset.fogNear;
      this.exteriorFog.far = preset.fogFar;
    }
  }

  getFloorWindowRadius() {
    return (QUALITY_PRESETS[this.quality] || QUALITY_PRESETS.medium).floorWindowRadius;
  }

  flyTo(position, target, durationSec = 0.9) {
    this.transition = {
      startPos: this.camera.position.clone(),
      startTarget: this.controls.target.clone(),
      endPos: position.clone(),
      endTarget: target.clone(),
      elapsed: 0,
      duration: Math.max(0.1, durationSec),
    };
  }

  setStatsCallback(cb) {
    this.statsCallback = cb;
  }

  setUpdateCallback(cb) {
    this.updateCallback = cb;
  }

  _updateKeyboardMove(dt) {
    if (this.keysDown.size === 0) return;

    const speed = (this.keysDown.has('ShiftLeft') || this.keysDown.has('ShiftRight') ? 160 : 65) * dt;
    const forward = new THREE.Vector3();
    this.camera.getWorldDirection(forward);
    forward.y = 0;
    if (forward.lengthSq() > 0.0001) forward.normalize();

    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
    const delta = new THREE.Vector3();

    if (this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp')) delta.addScaledVector(forward, speed);
    if (this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown')) delta.addScaledVector(forward, -speed);
    if (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight')) delta.addScaledVector(right, speed);
    if (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft')) delta.addScaledVector(right, -speed);
    if (this.keysDown.has('KeyE')) delta.y += speed * 0.75;
    if (this.keysDown.has('KeyQ')) delta.y -= speed * 0.75;

    if (delta.lengthSq() > 0) {
      this.transition = null;
      this.camera.position.add(delta);
      this.controls.target.add(delta);
      if (this.camera.position.y < -13.0) this.camera.position.y = -13.0;
    }
  }

  _updateTransition(dt) {
    if (!this.transition) return;
    this.transition.elapsed += dt;
    const rawT = Math.min(1, this.transition.elapsed / this.transition.duration);
    const t = rawT < 0.5 ? 4 * rawT * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 3) / 2;

    this.camera.position.lerpVectors(this.transition.startPos, this.transition.endPos, t);
    this.controls.target.lerpVectors(this.transition.startTarget, this.transition.endTarget, t);

    if (rawT >= 1) {
      this.transition = null;
    }
  }

  start() {
    const tick = (now) => {
      requestAnimationFrame(tick);
      const dt = Math.min(0.1, (now - this._lastTime) / 1000);
      this._lastTime = now;

      if (this.controls.enabled) {
        this._updateTransition(dt);
        this._updateKeyboardMove(dt);
        this.controls.update();
      }
      this.updateCallback?.(dt);
      this.renderer.render(this.scene, this.camera);

      this._frameCount += 1;
      this._fpsTimer += dt;
      if (this._fpsTimer >= 0.4 && this.statsCallback) {
        this._currentFps = Math.round(this._frameCount / this._fpsTimer);
        this.statsCallback({
          fps: this._currentFps,
          calls: this.renderer.info.render.calls,
          triangles: this.renderer.info.render.triangles,
        });
        this._frameCount = 0;
        this._fpsTimer = 0;
      }
    };
    requestAnimationFrame(tick);
  }
}
