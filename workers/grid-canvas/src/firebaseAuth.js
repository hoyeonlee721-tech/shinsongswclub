const FIREBASE_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

let cachedKeys = null;
let cacheExpiresAt = 0;

function base64UrlToUint8Array(input) {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padding = (4 - (normalized.length % 4)) % 4;
  const base64 = normalized + '='.repeat(padding);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeBase64UrlJson(part) {
  const bytes = base64UrlToUint8Array(part);
  const text = new TextDecoder().decode(bytes);
  return JSON.parse(text);
}

async function fetchFirebaseJwks(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedKeys && now < cacheExpiresAt) {
    return cachedKeys;
  }

  const res = await fetch(FIREBASE_JWKS_URL);
  if (!res.ok) {
    throw new Error(`JWKS_FETCH_FAILED:${res.status}`);
  }

  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Math.max(60, parseInt(maxAgeMatch[1], 10)) : 300;
  cacheExpiresAt = now + maxAgeSec * 1000;

  const data = await res.json();
  if (!data || !Array.isArray(data.keys)) {
    throw new Error('JWKS_INVALID_FORMAT');
  }
  cachedKeys = data.keys;
  return cachedKeys;
}

export async function verifyFirebaseIdToken(idToken, projectId) {
  if (!projectId) {
    throw new Error('AUTH_NOT_CONFIGURED');
  }
  if (typeof idToken !== 'string' || !idToken.includes('.')) {
    throw new Error('INVALID_TOKEN_FORMAT');
  }

  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('INVALID_TOKEN_PARTS');
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  let header;
  let payload;
  try {
    header = decodeBase64UrlJson(headerB64);
    payload = decodeBase64UrlJson(payloadB64);
  } catch {
    throw new Error('TOKEN_DECODE_FAILED');
  }

  if (header?.alg !== 'RS256' || typeof header?.kid !== 'string' || !header.kid) {
    throw new Error('UNSUPPORTED_TOKEN_ALG');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (payload?.aud !== projectId) {
    throw new Error('TOKEN_AUD_MISMATCH');
  }
  if (payload?.iss !== `https://securetoken.google.com/${projectId}`) {
    throw new Error('TOKEN_ISS_MISMATCH');
  }
  if (typeof payload?.sub !== 'string' || !payload.sub) {
    throw new Error('TOKEN_SUB_MISSING');
  }
  if (typeof payload?.exp !== 'number' || payload.exp <= nowSec) {
    throw new Error('TOKEN_EXPIRED');
  }
  if (typeof payload?.iat !== 'number' || payload.iat > nowSec + 300) {
    throw new Error('TOKEN_IAT_INVALID');
  }
  if (typeof payload?.auth_time === 'number' && payload.auth_time > nowSec + 300) {
    throw new Error('TOKEN_AUTH_TIME_INVALID');
  }

  let keys = await fetchFirebaseJwks(false);
  let jwk = keys.find((k) => k.kid === header.kid);
  if (!jwk) {
    keys = await fetchFirebaseJwks(true);
    jwk = keys.find((k) => k.kid === header.kid);
  }
  if (!jwk) {
    throw new Error('SIGNING_KEY_NOT_FOUND');
  }

  const cryptoKey = await crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify'],
  );

  const signedData = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
  const signatureBytes = base64UrlToUint8Array(signatureB64);
  const verified = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    signatureBytes,
    signedData,
  );

  if (!verified) {
    throw new Error('TOKEN_SIGNATURE_INVALID');
  }

  const fallbackName =
    typeof payload.email === 'string' && payload.email.includes('@')
      ? payload.email.split('@')[0]
      : '참여자';

  const userId =
    typeof payload.email === 'string' && payload.email.includes('@')
      ? payload.email.split('@')[0]
      : payload.sub.slice(0, 8);

  return {
    uid: payload.sub,
    userId,
    displayName:
      typeof payload.name === 'string' && payload.name.trim()
        ? payload.name.trim()
        : fallbackName,
  };
}
