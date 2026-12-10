import { SceneManager } from './engine/SceneManager.js';
import { loadDistrict } from './builders/DistrictLoader.js';
import { CoreInteriorController } from './builders/InteriorBuilder.js';
import { UnitInteriorController } from './builders/UnitInteriorBuilder.js';
import { WalkController } from './engine/WalkController.js';
import { HudController } from './ui/HudController.js';

async function bootstrap() {
  const container = document.getElementById('canvas-container');
  const loadingOverlay = document.getElementById('loading-overlay');

  const sceneManager = new SceneManager(container);

  try {
    const district = await loadDistrict('./public/districts/district-01', sceneManager.scene);
    sceneManager.registerExteriorRoot(district.root);
    sceneManager.registerExteriorRoot(district.layers.osm);

    const coreInterior = new CoreInteriorController(sceneManager.interiorWorldGroup);
    const unitInterior = new UnitInteriorController(sceneManager.interiorWorldGroup);

    const walkUiRefs = {
      walkBanner: document.getElementById('walk-banner'),
      locationBadge: document.getElementById('walk-location-badge'),
      crosshair: document.getElementById('walk-crosshair'),
      walkControlsBox: document.getElementById('walk-controls-box'),
      interactPrompt: document.getElementById('interact-prompt'),
      interactBtn: document.getElementById('interact-btn'),
      interactText: document.getElementById('interact-text'),
      elevatorPanel: document.getElementById('elevator-panel'),
      elevatorTitle: document.getElementById('elevator-title'),
      elevatorDisplay: document.getElementById('elevator-display'),
      elevatorFloorGrid: document.getElementById('elevator-floor-grid'),
      doorToggleBtn: document.getElementById('elev-door-toggle-btn'),
      closeElevatorBtn: document.getElementById('elev-close-btn'),
      portalFade: document.getElementById('portal-fade'),
    };

    const walkController = new WalkController(sceneManager, district, coreInterior, walkUiRefs, unitInterior);
    sceneManager.setUpdateCallback((dt) => {
      walkController.update(dt);
      const cullDist = sceneManager.getOsmCullDistance ? sceneManager.getOsmCullDistance() : 950;
      district.osmLoader?.updateCulling(sceneManager.camera.position, cullDist);
    });

    new HudController(sceneManager, district, walkController);

    // Start at calibrated overview preset
    const overview = district.presets.overview;
    sceneManager.camera.position.copy(overview.position);
    sceneManager.controls.target.copy(overview.target);
    sceneManager.controls.update();

    sceneManager.start();
    loadingOverlay.classList.add('hidden');
  } catch (err) {
    console.error(err);
    loadingOverlay.querySelector('p').textContent = `로딩 오류: ${err.message}`;
  }
}

const homeScreen = document.getElementById('home-screen');
const launchCityBtn = document.getElementById('launch-city3d-btn');
const homeBackBtn = document.getElementById('home-back-btn');
const loadingOverlay = document.getElementById('loading-overlay');

let simulatorStarted = false;

launchCityBtn?.addEventListener('click', () => {
  homeScreen?.classList.add('hidden');
  if (!simulatorStarted) {
    simulatorStarted = true;
    loadingOverlay?.classList.remove('hidden');
    bootstrap();
  }
});

homeBackBtn?.addEventListener('click', () => {
  if (document.pointerLockElement) {
    document.exitPointerLock?.();
  }
  homeScreen?.classList.remove('hidden');
});
