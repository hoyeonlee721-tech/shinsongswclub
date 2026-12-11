import { SceneManager } from './engine/SceneManager.js';
import { loadDistrict } from './builders/DistrictLoader.js';
import { CoreInteriorController } from './builders/InteriorBuilder.js';
import { UnitInteriorController } from './builders/UnitInteriorBuilder.js';
import { WalkController } from './engine/WalkController.js';
import { HudController } from './ui/HudController.js';

function initTabTitlePlayground() {
  const form = document.getElementById('tab-title-form');
  const input = document.getElementById('tab-title-input');
  const status = document.getElementById('tab-title-status');
  if (!form || !input || !status) return;

  const DEFAULT_TITLE = document.title || '신송중학교 미래채움';
  let delayTimer = null;
  let revertTimer = null;
  let tickTimer = null;

  const clearTimers = () => {
    if (delayTimer) clearTimeout(delayTimer);
    if (revertTimer) clearTimeout(revertTimer);
    if (tickTimer) clearInterval(tickTimer);
    delayTimer = null;
    revertTimer = null;
    tickTimer = null;
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const nextTitle = input.value.trim();
    if (!nextTitle) {
      status.textContent = '바꿀 이름을 먼저 입력해 주세요!';
      input.focus();
      return;
    }

    clearTimers();
    status.textContent = '잠시 후 탭 이름이 바뀝니다...';

    delayTimer = setTimeout(() => {
      document.title = nextTitle;
      let remain = 5;
      status.textContent = `"${nextTitle}" 적용됨! (${remain}초 후 복구)`;

      tickTimer = setInterval(() => {
        remain -= 1;
        if (remain > 0) {
          status.textContent = `"${nextTitle}" 적용됨! (${remain}초 후 복구)`;
        }
      }, 1000);

      revertTimer = setTimeout(() => {
        clearTimers();
        document.title = DEFAULT_TITLE;
        status.textContent = `원래 탭(${DEFAULT_TITLE})으로 돌아왔습니다!`;
      }, 5000);
    }, 1500);
  });
}

initTabTitlePlayground();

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
