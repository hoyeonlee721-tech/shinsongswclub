import { CanvasRenderer } from './CanvasRenderer.js?v=2';
import { GridHudController } from './GridHudController.js?v=2';
import { GridSocketClient } from './GridSocketClient.js?v=2';
import {
  getCurrentIdToken,
  initFirebaseAuth,
  signInWithGoogle,
  signOutGoogle,
} from './firebaseAuth.js?v=2';

let currentFirebaseUser = null;
let lastKnownUserState = null;

const canvasEl = document.getElementById('grid-canvas');

const hud = new GridHudController({
  onSignIn: async () => {
    try {
      const { user, idToken } = await signInWithGoogle();
      currentFirebaseUser = user;
      socket.authenticate(idToken);
      hud.showToast('Google 로그인에 성공했습니다.', 'success');
    } catch (err) {
      if (err?.message === 'FIREBASE_NOT_CONFIGURED') {
        hud.openLoginModal();
        hud.showToast('Firebase 웹 앱 설정 연결이 필요합니다.', 'warn');
      } else if (err?.code !== 'auth/popup-closed-by-user') {
        hud.showToast('Google 로그인에 실패했습니다.', 'error');
      }
    }
  },
  onSignOut: async () => {
    await signOutGoogle();
    currentFirebaseUser = null;
    lastKnownUserState = null;
    socket.logout();
    hud.setUserState(null);
    renderer.setAuthState({ isLoggedIn: false, uid: null, availableInk: 0 });
    hud.showToast('로그아웃되었습니다.', 'info');
  },
  onFlyOrigin: () => renderer.flyToOrigin(),
  onToggleHighlightMine: (enabled) => renderer.setHighlightMine(enabled),
  onInkUpdated: (ink) => renderer.setAvailableInk(ink),
  onRequestSync: async () => {
    const token = await getCurrentIdToken(false);
    if (token) {
      socket.syncUser(token);
    }
  },
});

const renderer = new CanvasRenderer(canvasEl, {
  onHoverCoord: (x, y, scale) => hud.setHoverCoord(x, y, scale),
  onRequireLogin: () => hud.openLoginModal(),
  onNotify: (msg, level) => hud.showToast(msg, level),
  onCommitLine: async (x1, y1, x2, y2) => {
    try {
      const token = await getCurrentIdToken(false);
      if (!token) {
        hud.openLoginModal();
        return;
      }
      const sent = socket.drawLine(token, x1, y1, x2, y2);
      if (!sent) {
        hud.showToast('서버와 연결 중입니다. 잠시 후 다시 시도해 주세요.', 'warn');
      }
    } catch {
      hud.openLoginModal();
    }
  },
});

const socket = new GridSocketClient({
  onStatusChange: (status) => hud.setConnectionStatus(status),
  onInit: (msg) => {
    hud.setServerClock(msg.serverNow);
    hud.setOnlineCount(msg.onlineCount);
    renderer.setLines(msg.lines || []);
  },
  onPresence: (onlineCount) => {
    hud.setOnlineCount(onlineCount);
  },
  onLineAdded: (line) => {
    const added = renderer.addLine(line);
    if (added && lastKnownUserState && line.uid === lastKnownUserState.uid) {
      hud.showToast(`선(${Number(line.length).toFixed(2)}m)이 캔버스에 추가되었습니다.`, 'success');
    }
  },
  onAuthOk: (user) => {
    lastKnownUserState = user;
    hud.setUserState(user);
    renderer.setAuthState({
      isLoggedIn: Boolean(user),
      uid: user?.uid || null,
      availableInk: hud.getProjectedInk(),
    });
  },
  onUserState: (user) => {
    lastKnownUserState = user;
    hud.setUserState(user);
    renderer.setAuthState({
      isLoggedIn: Boolean(user),
      uid: user?.uid || null,
      availableInk: hud.getProjectedInk(),
    });
  },
  onLoggedOut: () => {
    lastKnownUserState = null;
    hud.setUserState(null);
    renderer.setAuthState({ isLoggedIn: false, uid: null, availableInk: 0 });
  },
  onError: (msg) => {
    hud.showToast(msg.message || '인증 오류가 발생했습니다.', 'error');
  },
  onDrawError: (msg) => {
    if (msg.user) {
      lastKnownUserState = msg.user;
      hud.setUserState(msg.user);
      renderer.setAvailableInk(hud.getProjectedInk());
    }
    hud.showToast(msg.message || '선을 그릴 수 없습니다.', 'error');
  },
});

socket.setTokenProvider(getCurrentIdToken);

(async () => {
  await socket.loadFallbackSnapshot();
  socket.connect();

  await initFirebaseAuth((user, idToken) => {
    currentFirebaseUser = user;
    if (user && idToken) {
      socket.authenticate(idToken);
    } else {
      lastKnownUserState = null;
      hud.setUserState(null);
      renderer.setAuthState({ isLoggedIn: false, uid: null, availableInk: 0 });
    }
  });
})();
