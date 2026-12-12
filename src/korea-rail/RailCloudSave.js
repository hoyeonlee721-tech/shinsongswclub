import { API_BASE_URL } from '../grid-canvas/config.js?v=2';
import {
  initFirebaseAuth,
  signInWithGoogle,
  signOutGoogle,
  getCurrentIdToken,
} from '../grid-canvas/firebaseAuth.js?v=2';

export { initFirebaseAuth, signInWithGoogle, signOutGoogle };

export async function loadRailSaveFromCloud() {
  const token = await getCurrentIdToken(false);
  if (!token) {
    return { ok: false, error: 'AUTH_REQUIRED' };
  }

  const res = await fetch(`${API_BASE_URL}/api/rail/save`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    return { ok: false, error: data.error || `HTTP_${res.status}` };
  }
  return {
    ok: true,
    state: data.state || null,
    updatedAt: data.updatedAt || null,
  };
}

export async function saveRailToCloud(state) {
  const token = await getCurrentIdToken(false);
  if (!token) {
    return { ok: false, error: 'AUTH_REQUIRED' };
  }

  const res = await fetch(`${API_BASE_URL}/api/rail/save`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ state }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    return { ok: false, error: data.error || `HTTP_${res.status}` };
  }
  return {
    ok: true,
    updatedAt: data.updatedAt || Date.now(),
  };
}
