import { TowerSceneManager } from './TowerSceneManager.js';
import { buildIncheonTower } from './IncheonTowerBuilder.js';
import { TowerWalkController } from './TowerWalkController.js';
import { TowerHudController } from './TowerHudController.js';

function bootstrapTower() {
  const container = document.getElementById('canvas-container');
  const loadingOverlay = document.getElementById('loading-overlay');

  const sceneManager = new TowerSceneManager(container);

  try {
    const tower = buildIncheonTower(sceneManager.scene);

    let hudController = null;
    const walkUiRefs = {
      walkBanner: document.getElementById('walk-banner'),
      locationBadge: document.getElementById('walk-location-badge'),
      crosshair: document.getElementById('walk-crosshair'),
      walkBtn: document.getElementById('toggle-walk-btn'),
    };

    const walkController = new TowerWalkController(sceneManager, tower, walkUiRefs, (fl) => {
      hudController?.syncFloorDisplay(fl);
    });

    hudController = new TowerHudController(sceneManager, tower, walkController);

    sceneManager.setUpdateCallback((dt) => {
      walkController.update(dt);
      tower.updateFloorWindow(
        sceneManager.camera.position,
        walkController.active ? walkController.currentFloor : null,
        sceneManager.getFloorWindowRadius(),
      );
    });

    const overview = tower.presets.overview;
    sceneManager.camera.position.copy(overview.position);
    sceneManager.controls.target.copy(overview.target);
    sceneManager.controls.update();

    tower.updateFloorWindow(sceneManager.camera.position, 1, sceneManager.getFloorWindowRadius());
    sceneManager.start();
    loadingOverlay?.classList.add('hidden');
  } catch (err) {
    console.error(err);
    const p = loadingOverlay?.querySelector('p');
    if (p) p.textContent = `로딩 오류: ${err.message}`;
  }
}

bootstrapTower();
