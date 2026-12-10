import { TowerSceneManager } from './TowerSceneManager.js';
import { buildIncheonTower } from './IncheonTowerBuilder.js';
import { TowerWalkController } from './TowerWalkController.js';
import { TowerElevatorController } from './TowerElevatorController.js';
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
      interactPrompt: document.getElementById('interact-prompt'),
      interactBtn: document.getElementById('interact-btn'),
      interactText: document.getElementById('interact-text'),
    };

    const walkController = new TowerWalkController(sceneManager, tower, walkUiRefs, (fl) => {
      hudController?.syncFloorDisplay(fl);
    });

    const elevUiRefs = {
      panel: document.getElementById('tower-elevator-panel'),
      title: document.getElementById('elevator-title'),
      display: document.getElementById('elevator-display'),
      floorGrid: document.getElementById('elevator-floor-grid'),
      tabs: document.querySelectorAll('.elev-tab-btn'),
      doorToggleBtn: document.getElementById('elev-door-toggle-btn'),
      closeBtn: document.getElementById('elev-close-btn'),
    };

    const elevatorController = new TowerElevatorController(sceneManager, tower, elevUiRefs, (fl, bank) => {
      walkController.syncExternalFloor(fl, bank);
    });
    walkController.setElevatorController(elevatorController);

    hudController = new TowerHudController(sceneManager, tower, walkController, elevatorController);

    sceneManager.setUpdateCallback((dt) => {
      tower.updateEscalators?.(dt);
      elevatorController.update(dt);
      walkController.update(dt);
      const activeFloor = walkController.active ? walkController.currentFloor : null;
      tower.updateFloorWindow(
        sceneManager.camera.position,
        activeFloor,
        sceneManager.getFloorWindowRadius(),
      );
      tower.parkingSystem?.updateParkingVisibility(
        sceneManager.camera.position,
        activeFloor,
        hudController.cutawayMode,
      );
      tower.updateAerialUndergroundMask?.(
        sceneManager.camera.position,
        activeFloor,
        hudController.cutawayMode,
        hudController.rootUserVisible,
      );
      tower.mallInteriorSystem?.updateMallVisibility(
        sceneManager.camera.position,
        activeFloor,
      );
    });

    const overview = tower.presets.overview;
    sceneManager.camera.position.copy(overview.position);
    sceneManager.controls.target.copy(overview.target);
    sceneManager.controls.update();

    tower.updateFloorWindow(sceneManager.camera.position, 1, sceneManager.getFloorWindowRadius());
    tower.parkingSystem?.updateParkingVisibility(sceneManager.camera.position, null, false);
    tower.updateAerialUndergroundMask?.(sceneManager.camera.position, null, false, true);
    tower.mallInteriorSystem?.updateMallVisibility(sceneManager.camera.position, null);
    sceneManager.start();
    loadingOverlay?.classList.add('hidden');
  } catch (err) {
    console.error(err);
    const p = loadingOverlay?.querySelector('p');
    if (p) p.textContent = `로딩 오류: ${err.message}`;
  }
}

bootstrapTower();
