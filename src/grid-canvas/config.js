export const API_BASE_URL = 'https://grid-api.shinsongsw.club';
export const WS_URL = 'wss://grid-api.shinsongsw.club/ws';

export const MAX_INK_METERS = 1000;
export const CHARGE_INTERVAL_SEC = 600;
export const CHARGE_AMOUNT_METERS = 10;

// Firebase 웹 앱 설정이 연결되면 아래 값을 채워 Google 로그인을 활성화하세요.
export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyAaguS619bvGZ6aVjrIeFe_gH3DDrdTinQ',
  authDomain: 'shinsong-sw.firebaseapp.com',
  projectId: 'shinsong-sw',
  storageBucket: 'shinsong-sw.firebasestorage.app',
  messagingSenderId: '332393196737',
  appId: '1:332393196737:web:771fcad4dc1dd0b6827840',
};

export function isFirebaseConfigured() {
  return Boolean(
    FIREBASE_CONFIG.apiKey &&
      FIREBASE_CONFIG.authDomain &&
      FIREBASE_CONFIG.projectId,
  );
}
