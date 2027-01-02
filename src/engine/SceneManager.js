import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const QUALITY_PRESETS = {
  low: {
    maxDpr: 1,
    shadows: false,
    shadowMapSize: 1024,
    fogNear: 550,
    fogFar: 1500,
    lodDistance: 300,
    osmCullDistance: 850,
  },
  medium: {
    maxDpr: 1.5,
    shadows: true,
    shadowMapSize: 2048,
    fogNear: 800,
    fogFar: 2200,
    lodDistance: 550,
    osmCullDistance: 1250,
  },
  high: {
    maxDpr: 2,
    shadows: true,
    shadowMapSize: 4096,
    fogNear: 1050,
    fogFar: 3200,
    lodDistance: 950,
    osmCullDistance: 1850,
  },
};

/**
 * Manages the WebGL renderer, camera, lighting, controls, and quality presets.
 */
export class SceneManager {
  constructor(container) {
    this.container = container;
    this.scene = new THREE.Scene();
    this.quality = 'medium';
    this.keysDown = new Set();
    this.transition = null;
    this.statsCallback = null;
    this.updateCallback = null;
    this.onQualityChange = null;

    this._frameCount = 0;
    this._fpsTimer = 0;
    this._currentFps = 0;
    this._lastTime = performance.now();

    this.exteriorSkyTexture = null;
    this.exteriorFog = null;
    this.baseGround = null;
    this.interiorWorldGroup = new THREE.Group();
    this.interiorWorldGroup.name = 'InteriorPocketWorld';
    this.interiorWorldGroup.visible = false;
    this._exteriorRoots = [];
    this._inInteriorCell = false;
    this._savedExteriorVis = new Map();
    this._cubeRenderTarget = null;
    this._cubeCamera = null;

    this._initScene();
    this._initCamera();
    this._initRenderer();
    this._initLights();
    this._initControls();
    this._bindEvents();
  }

  _initScene() {
    this.exteriorSkyTexture = this._createSkyTexture();
    this.exteriorFog = new THREE.Fog(0x9ab9d4, 650, 1650);
    this.scene.background = this.exteriorSkyTexture;
    this.scene.fog = this.exteriorFog;

    // Subtle dark base horizon ground covering all of Songdo-dong
    const groundGeo = new THREE.PlaneGeometry(16000, 16000);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x1b232e,
      roughness: 0.95,
      metalness: 0.0,
    });
    const baseGround = new THREE.Mesh(groundGeo, groundMat);
    baseGround.rotation.x = -Math.PI / 2;
    baseGround.position.y = -0.25;
    baseGround.receiveShadow = true;
    this.baseGround = baseGround;
    this.scene.add(baseGround);
    this.scene.add(this.interiorWorldGroup);
  }

  _createSkyTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, '#3a669c');
    grad.addColorStop(0.48, '#7ca7d1');
    grad.addColorStop(0.75, '#b6d2ea');
    grad.addColorStop(1.0, '#dce8f2');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 16, 256);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _initCamera() {
    const aspect = this.container.clientWidth / Math.max(1, this.container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(46, aspect, 1.0, 4200);
    this.camera.position.set(240, 190, 260);
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      logarithmicDepthBuffer: true,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.container.appendChild(this.renderer.domElement);
  }

  _initLights() {
    this.hemiLight = new THREE.HemisphereLight(0xddeeff, 0x3b444b, 0.85);
    this.scene.add(this.hemiLight);

    // Sun in South-East matching the NW-pointing building shadows in the satellite photo
    this.sunLight = new THREE.DirectionalLight(0xfff4e2, 2.1);
    this.sunLight.position.set(140, 220, 160);
    this.sunLight.castShadow = true;

    const d = 270;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 20;
    this.sunLight.shadow.camera.far = 750;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.04;

    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.applyQuality('medium');
  }

  _initControls() {
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.maxPolarAngle = Math.PI * 0.488;
    this.controls.minDistance = 4;
    this.controls.maxDistance = 2600;
    this.controls.target.set(0, 0, 0);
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
    this.onQualityChange?.(preset, level);
  }

  getOsmCullDistance() {
    return (QUALITY_PRESETS[this.quality] || QUALITY_PRESETS.medium).osmCullDistance;
  }

  registerExteriorRoot(obj) {
    if (obj && !this._exteriorRoots.includes(obj)) {
      this._exteriorRoots.push(obj);
    }
  }

  setInteriorCellMode(active, { rotY = 0, background = null } = {}) {
    if (active) {
      if (!this._inInteriorCell) {
        this._savedExteriorVis.clear();
        for (const root of this._exteriorRoots) {
          this._savedExteriorVis.set(root, root.visible);
        }
        this._inInteriorCell = true;
      }
      for (const root of this._exteriorRoots) {
        root.visible = false;
      }
      if (this.baseGround) this.baseGround.visible = false;

      this.interiorWorldGroup.visible = true;
      this.interiorWorldGroup.rotation.y = rotY;
      this.interiorWorldGroup.updateMatrixWorld(true);

      this.scene.fog = null;
      this.scene.background = background || new THREE.Color(0x141920);
      return;
    }

    this.interiorWorldGroup.visible = false;
    for (const root of this._exteriorRoots) {
      root.visible = this._savedExteriorVis.get(root) ?? true;
    }
    if (this.baseGround) this.baseGround.visible = true;
    this.scene.background = this.exteriorSkyTexture;
    this.scene.fog = this.exteriorFog;
    this._inInteriorCell = false;
  }

  captureExteriorPanorama(worldPos) {
    if (!this._cubeRenderTarget) {
      this._cubeRenderTarget = new THREE.WebGLCubeRenderTarget(512, {
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
        colorSpace: THREE.SRGBColorSpace,
      });
      this._cubeCamera = new THREE.CubeCamera(0.5, 1800, this._cubeRenderTarget);
    }

    const prevBg = this.scene.background;
    const prevFog = this.scene.fog;
    const prevInteriorVis = this.interiorWorldGroup.visible;
    const prevBaseGroundVis = this.baseGround ? this.baseGround.visible : true;
    const prevRootVis = this._exteriorRoots.map((r) => r.visible);

    this.interiorWorldGroup.visible = false;
    for (const root of this._exteriorRoots) {
      root.visible = this._savedExteriorVis.get(root) ?? true;
    }
    if (this.baseGround) this.baseGround.visible = true;
    this.scene.background = this.exteriorSkyTexture;
    this.scene.fog = this.exteriorFog;

    this._cubeCamera.position.copy(worldPos);
    this._cubeCamera.update(this.renderer, this.scene);

    this.interiorWorldGroup.visible = prevInteriorVis;
    this._exteriorRoots.forEach((root, idx) => {
      root.visible = prevRootVis[idx];
    });
    if (this.baseGround) this.baseGround.visible = prevBaseGroundVis;
    this.scene.background = prevBg;
    this.scene.fog = prevFog;

    return this._cubeRenderTarget.texture;
  }

  /**
   * Smoothly animates camera position and OrbitControls target.
   */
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

    const speed = (this.keysDown.has('ShiftLeft') || this.keysDown.has('ShiftRight') ? 130 : 55) * dt;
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
    if (this.keysDown.has('KeyE')) delta.y += speed * 0.7;
    if (this.keysDown.has('KeyQ')) delta.y -= speed * 0.7;

    if (delta.lengthSq() > 0) {
      this.transition = null;
      this.camera.position.add(delta);
      this.controls.target.add(delta);
      if (this.camera.position.y < 1.2) this.camera.position.y = 1.2;
    }
  }

  _updateTransition(dt) {
    if (!this.transition) return;
    this.transition.elapsed += dt;
    const rawT = Math.min(1, this.transition.elapsed / this.transition.duration);
    // Cubic ease-in-out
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
