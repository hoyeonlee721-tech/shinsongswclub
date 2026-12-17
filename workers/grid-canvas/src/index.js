export { GridCanvasRoom } from './GridCanvasRoom.js';

const ALLOWED_STATIC_ORIGINS = new Set([
  'https://shinsongsw.club',
  'https://www.shinsongsw.club',
]);

function resolveAllowedOrigin(origin) {
  if (!origin) return '*';
  if (ALLOWED_STATIC_ORIGINS.has(origin)) return origin;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) {
    return origin;
  }
  return 'https://shinsongsw.club';
}

function buildCorsHeaders(request) {
  const origin = resolveAllowedOrigin(request.headers.get('Origin'));
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Mail-Client-Id',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function withCors(response, request) {
  if (response.status === 101) return response;
  const headers = new Headers(response.headers);
  const cors = buildCorsHeaders(request);
  for (const [key, val] of Object.entries(cors)) {
    headers.set(key, val);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: buildCorsHeaders(request),
      });
    }

    if (url.pathname === '/health' && request.method === 'GET') {
      return withCors(
        Response.json({
          ok: true,
          service: 'shinsong-grid-canvas',
          authConfigured: Boolean(env.FIREBASE_PROJECT_ID),
          timestamp: Date.now(),
        }),
        request,
      );
    }

    if (
      url.pathname === '/ws' ||
      url.pathname === '/api/snapshot' ||
      url.pathname === '/api/rail/save' ||
      url.pathname.startsWith('/api/mail/')
    ) {
      const stub = env.GRID_ROOM.getByName('global-canvas-v1');
      const res = await stub.fetch(request);
      return withCors(res, request);
    }

    return withCors(
      Response.json(
        {
          error: 'NOT_FOUND',
          endpoints: ['/health', '/api/snapshot', '/ws'],
        },
        { status: 404 },
      ),
      request,
    );
  },
};
