import { DurableObject } from 'cloudflare:workers';
import { verifyFirebaseIdToken } from './firebaseAuth.js';
import { handleMailRequest } from './WorldMailHandler.js';

const INITIAL_INK = 200;
const MAX_INK = 1000;
const CHARGE_INTERVAL_MS = 600_000; // 10 minutes
const CHARGE_AMOUNT = 10;
const MAX_COORD = 100_000;

function hslToHex(h, sPct, lPct) {
  const s = sPct / 100;
  const l = lPct / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) {
    r = c;
    g = x;
  } else if (h < 120) {
    r = x;
    g = c;
  } else if (h < 180) {
    g = c;
    b = x;
  } else if (h < 240) {
    g = x;
    b = c;
  } else if (h < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }
  const toHex = (v) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function randomVividHex() {
  const hue = Math.floor(Math.random() * 360);
  const sat = 78 + Math.floor(Math.random() * 15);
  const light = 44 + Math.floor(Math.random() * 11);
  return hslToHex(hue, sat, light);
}

export class GridCanvasRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.ctx.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair('ping', 'pong'),
    );

    this.ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS users (
          uid TEXT PRIMARY KEY,
          display_name TEXT NOT NULL DEFAULT '',
          ink_meters REAL NOT NULL DEFAULT 200.0,
          last_charged_at INTEGER NOT NULL,
          total_lines INTEGER NOT NULL DEFAULT 0,
          total_length REAL NOT NULL DEFAULT 0.0
        );
        CREATE TABLE IF NOT EXISTS lines (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          uid TEXT NOT NULL,
          x1 INTEGER NOT NULL,
          y1 INTEGER NOT NULL,
          x2 INTEGER NOT NULL,
          y2 INTEGER NOT NULL,
          length REAL NOT NULL,
          color TEXT NOT NULL,
          created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_lines_created_at ON lines(created_at);
        CREATE TABLE IF NOT EXISTS rail_saves (
          uid TEXT PRIMARY KEY,
          state_json TEXT NOT NULL,
          updated_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS mail_projects (
          id TEXT PRIMARY KEY,
          uid TEXT NOT NULL,
          title TEXT NOT NULL,
          topic TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'active',
          score INTEGER,
          summary TEXT,
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS mail_letters (
          id TEXT PRIMARY KEY,
          uid TEXT NOT NULL,
          project_id TEXT,
          direction TEXT NOT NULL,
          country_id TEXT NOT NULL,
          researcher_name TEXT NOT NULL,
          subject TEXT NOT NULL,
          body TEXT NOT NULL,
          status TEXT NOT NULL,
          sent_at INTEGER NOT NULL,
          arrives_at INTEGER NOT NULL,
          delivered_at INTEGER,
          is_wrong INTEGER NOT NULL DEFAULT 0,
          failure_reason TEXT,
          reply_to_id TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_mail_letters_uid ON mail_letters(uid, sent_at);
      `);
    });
  }

  reconcileUserInk(uid, displayName, nowMs) {
    const existing = this.ctx.storage.sql
      .exec(
        'SELECT uid, display_name, ink_meters, last_charged_at, total_lines, total_length FROM users WHERE uid = ?',
        uid,
      )
      .toArray();

    if (existing.length === 0) {
      const safeName = displayName || '참여자';
      this.ctx.storage.sql.exec(
        'INSERT INTO users (uid, display_name, ink_meters, last_charged_at, total_lines, total_length) VALUES (?, ?, ?, ?, 0, 0)',
        uid,
        safeName,
        INITIAL_INK,
        nowMs,
      );
      return {
        uid,
        displayName: safeName,
        inkMeters: INITIAL_INK,
        lastChargedAt: nowMs,
        totalLines: 0,
        totalLength: 0,
        serverNow: nowMs,
      };
    }

    const row = existing[0];
    let ink = Number(row.ink_meters);
    let lastChargedAt = Number(row.last_charged_at);
    let dirty = false;

    if (ink >= MAX_INK - 1e-6) {
      if (ink !== MAX_INK || lastChargedAt !== nowMs) {
        ink = MAX_INK;
        lastChargedAt = nowMs;
        dirty = true;
      }
    } else {
      const elapsed = Math.max(0, nowMs - lastChargedAt);
      const ticks = Math.floor(elapsed / CHARGE_INTERVAL_MS);
      if (ticks > 0) {
        ink = Math.min(MAX_INK, Number((ink + ticks * CHARGE_AMOUNT).toFixed(4)));
        if (ink >= MAX_INK - 1e-6) {
          ink = MAX_INK;
          lastChargedAt = nowMs;
        } else {
          lastChargedAt = lastChargedAt + ticks * CHARGE_INTERVAL_MS;
        }
        dirty = true;
      }
    }

    const nextName =
      displayName && displayName !== row.display_name ? displayName : row.display_name;
    if (nextName !== row.display_name) {
      dirty = true;
    }

    if (dirty) {
      this.ctx.storage.sql.exec(
        'UPDATE users SET display_name = ?, ink_meters = ?, last_charged_at = ? WHERE uid = ?',
        nextName,
        ink,
        lastChargedAt,
        uid,
      );
    }

    return {
      uid,
      displayName: nextName,
      inkMeters: ink,
      lastChargedAt,
      totalLines: Number(row.total_lines),
      totalLength: Number(row.total_length),
      serverNow: nowMs,
    };
  }

  getAllLines() {
    return this.ctx.storage.sql
      .exec(
        'SELECT id, uid, x1, y1, x2, y2, length, color, created_at FROM lines ORDER BY id ASC',
      )
      .toArray();
  }

  getPresenceInfo(excludeWs = null) {
    const sockets = this.ctx.getWebSockets().filter((s) => s !== excludeWs);
    const userMap = new Map();
    let guestCount = 0;

    for (const sock of sockets) {
      let att = null;
      try {
        att = sock.deserializeAttachment();
      } catch {
        att = null;
      }
      if (att && att.uid) {
        const existing = userMap.get(att.uid);
        if (existing) {
          existing.count += 1;
        } else {
          userMap.set(att.uid, {
            uid: att.uid,
            displayName: att.displayName || '참여자',
            userId: att.userId || att.uid.slice(0, 8),
            count: 1,
          });
        }
      } else {
        guestCount += 1;
      }
    }

    return {
      onlineCount: sockets.length,
      onlineUsers: Array.from(userMap.values()),
      guestCount,
    };
  }

  broadcast(payload, excludeWs = null) {
    const message = typeof payload === 'string' ? payload : JSON.stringify(payload);
    for (const sock of this.ctx.getWebSockets()) {
      if (sock === excludeWs) continue;
      try {
        sock.send(message);
      } catch {
        // Ignore already closing sockets
      }
    }
  }

  sendJson(ws, payload) {
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // Ignore closed socket
    }
  }

  async fetch(request) {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api/mail/')) {
      return handleMailRequest(request, this.ctx.storage.sql, this.env);
    }

    if (url.pathname === '/api/rail/save' && (request.method === 'GET' || request.method === 'POST')) {
      const authHeader = request.headers.get('Authorization') || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      let claims;
      try {
        claims = await verifyFirebaseIdToken(token, this.env.FIREBASE_PROJECT_ID);
      } catch (err) {
        return Response.json(
          { ok: false, error: err?.message || 'UNAUTHORIZED' },
          { status: 401 },
        );
      }

      if (request.method === 'GET') {
        const rows = this.ctx.storage.sql
          .exec('SELECT state_json, updated_at FROM rail_saves WHERE uid = ?', claims.uid)
          .toArray();
        if (rows.length === 0) {
          return Response.json({
            ok: true,
            uid: claims.uid,
            displayName: claims.displayName,
            state: null,
            updatedAt: null,
          });
        }
        let parsedState = null;
        try {
          parsedState = JSON.parse(rows[0].state_json);
        } catch {
          parsedState = null;
        }
        return Response.json({
          ok: true,
          uid: claims.uid,
          displayName: claims.displayName,
          state: parsedState,
          updatedAt: Number(rows[0].updated_at),
        });
      }

      let body;
      try {
        body = await request.json();
      } catch {
        return Response.json({ ok: false, error: 'INVALID_JSON' }, { status: 400 });
      }
      if (!body || typeof body.state !== 'object' || body.state === null) {
        return Response.json({ ok: false, error: 'MISSING_STATE' }, { status: 400 });
      }
      const serialized = JSON.stringify(body.state);
      if (serialized.length > 512_000) {
        return Response.json({ ok: false, error: 'STATE_TOO_LARGE' }, { status: 413 });
      }
      const nowMs = Date.now();
      this.ctx.storage.sql.exec(
        'INSERT INTO rail_saves (uid, state_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(uid) DO UPDATE SET state_json = excluded.state_json, updated_at = excluded.updated_at',
        claims.uid,
        serialized,
        nowMs,
      );
      return Response.json({
        ok: true,
        uid: claims.uid,
        updatedAt: nowMs,
      });
    }

    if (url.pathname === '/api/snapshot' && request.method === 'GET') {
      const lines = this.getAllLines();
      const presence = this.getPresenceInfo();
      return Response.json({
        lines,
        onlineCount: presence.onlineCount,
        onlineUsers: presence.onlineUsers,
        guestCount: presence.guestCount,
        serverNow: Date.now(),
        authConfigured: Boolean(this.env.FIREBASE_PROJECT_ID),
      });
    }

    if (url.pathname === '/ws') {
      const upgradeHeader = request.headers.get('Upgrade');
      if (!upgradeHeader || upgradeHeader.toLowerCase() !== 'websocket') {
        return new Response('Expected Upgrade: websocket', { status: 426 });
      }

      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);

      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({ uid: null, displayName: null, userId: null });

      const lines = this.getAllLines();
      const presence = this.getPresenceInfo();

      this.sendJson(server, {
        type: 'init',
        lines,
        onlineCount: presence.onlineCount,
        onlineUsers: presence.onlineUsers,
        guestCount: presence.guestCount,
        serverNow: Date.now(),
        config: {
          maxInk: MAX_INK,
          chargeIntervalSec: CHARGE_INTERVAL_MS / 1000,
          chargeAmount: CHARGE_AMOUNT,
          authConfigured: Boolean(this.env.FIREBASE_PROJECT_ID),
        },
      });

      this.broadcast(
        {
          type: 'presence',
          onlineCount: presence.onlineCount,
          onlineUsers: presence.onlineUsers,
          guestCount: presence.guestCount,
        },
        server,
      );

      return new Response(null, { status: 101, webSocket: client });
    }

    return new Response('Not Found', { status: 404 });
  }

  async webSocketMessage(ws, rawMessage) {
    if (typeof rawMessage !== 'string') return;
    let msg;
    try {
      msg = JSON.parse(rawMessage);
    } catch {
      return;
    }
    if (!msg || typeof msg.type !== 'string') return;

    if (msg.type === 'auth') {
      try {
        const claims = await verifyFirebaseIdToken(
          msg.idToken,
          this.env.FIREBASE_PROJECT_ID,
        );
        const nowMs = Date.now();
        const user = this.reconcileUserInk(claims.uid, claims.displayName, nowMs);
        ws.serializeAttachment({
          uid: claims.uid,
          displayName: claims.displayName,
          userId: claims.userId,
        });
        this.sendJson(ws, { type: 'auth_ok', user });
        const presence = this.getPresenceInfo();
        this.broadcast({
          type: 'presence',
          onlineCount: presence.onlineCount,
          onlineUsers: presence.onlineUsers,
          guestCount: presence.guestCount,
        });
      } catch (err) {
        this.sendJson(ws, {
          type: 'auth_error',
          code: err?.message || 'AUTH_FAILED',
          message:
            err?.message === 'AUTH_NOT_CONFIGURED'
              ? '서버에 Firebase 프로젝트 ID가 아직 설정되지 않았습니다.'
              : 'Google 로그인 인증 검증에 실패했습니다.',
        });
      }
      return;
    }

    if (msg.type === 'sync_user') {
      let claims = null;
      if (msg.idToken) {
        try {
          claims = await verifyFirebaseIdToken(
            msg.idToken,
            this.env.FIREBASE_PROJECT_ID,
          );
          ws.serializeAttachment({
            uid: claims.uid,
            displayName: claims.displayName,
            userId: claims.userId,
          });
        } catch {
          this.sendJson(ws, {
            type: 'auth_error',
            code: 'TOKEN_INVALID',
            message: '인증 세션이 만료되었습니다. 다시 로그인해 주세요.',
          });
          return;
        }
      } else {
        const att = ws.deserializeAttachment();
        if (att && att.uid) {
          claims = att;
        }
      }

      if (!claims || !claims.uid) return;
      const user = this.reconcileUserInk(claims.uid, claims.displayName, Date.now());
      this.sendJson(ws, { type: 'user_state', user });
      return;
    }

    if (msg.type === 'logout') {
      ws.serializeAttachment({ uid: null, displayName: null, userId: null });
      this.sendJson(ws, { type: 'logged_out' });
      const presence = this.getPresenceInfo();
      this.broadcast({
        type: 'presence',
        onlineCount: presence.onlineCount,
        onlineUsers: presence.onlineUsers,
        guestCount: presence.guestCount,
      });
      return;
    }

    if (msg.type === 'draw_line') {
      let claims;
      try {
        claims = await verifyFirebaseIdToken(
          msg.idToken,
          this.env.FIREBASE_PROJECT_ID,
        );
      } catch (err) {
        this.sendJson(ws, {
          type: 'draw_error',
          code: err?.message || 'AUTH_REQUIRED',
          message:
            err?.message === 'AUTH_NOT_CONFIGURED'
              ? '서버 Firebase 인증이 아직 연결되지 않았습니다.'
              : '로그인이 필요하거나 인증 토큰이 만료되었습니다.',
        });
        return;
      }

      const x1 = Number(msg.x1);
      const y1 = Number(msg.y1);
      const x2 = Number(msg.x2);
      const y2 = Number(msg.y2);

      if (
        !Number.isInteger(x1) ||
        !Number.isInteger(y1) ||
        !Number.isInteger(x2) ||
        !Number.isInteger(y2) ||
        Math.abs(x1) > MAX_COORD ||
        Math.abs(y1) > MAX_COORD ||
        Math.abs(x2) > MAX_COORD ||
        Math.abs(y2) > MAX_COORD
      ) {
        this.sendJson(ws, {
          type: 'draw_error',
          code: 'INVALID_COORDS',
          message: '좌표는 허용 범위 내의 정수 격자점이어야 합니다.',
        });
        return;
      }

      if (x1 === x2 && y1 === y2) {
        this.sendJson(ws, {
          type: 'draw_error',
          code: 'ZERO_LENGTH',
          message: '시작점과 끝점이 같을 수 없습니다.',
        });
        return;
      }

      const length = Math.hypot(x2 - x1, y2 - y1);
      if (!Number.isFinite(length) || length <= 0 || length > MAX_INK) {
        this.sendJson(ws, {
          type: 'draw_error',
          code: 'LENGTH_OUT_OF_RANGE',
          message: `선 길이(${length.toFixed(2)}m)가 허용 범위를 초과했습니다.`,
        });
        return;
      }

      // Synchronous atomic balance check, deduction, and insert
      const nowMs = Date.now();
      const user = this.reconcileUserInk(claims.uid, claims.displayName, nowMs);

      if (user.inkMeters + 1e-6 < length) {
        this.sendJson(ws, {
          type: 'draw_error',
          code: 'INSUFFICIENT_INK',
          message: `남은 거리가 부족합니다. (필요 ${length.toFixed(2)}m / 보유 ${user.inkMeters.toFixed(1)}m)`,
          user,
        });
        return;
      }

      const wasAtMax = user.inkMeters >= MAX_INK - 1e-6;
      const nextInk = Math.max(0, Number((user.inkMeters - length).toFixed(4)));
      const nextLastChargedAt = wasAtMax ? nowMs : user.lastChargedAt;
      const nextTotalLines = user.totalLines + 1;
      const nextTotalLength = Number((user.totalLength + length).toFixed(4));
      const color = randomVividHex();

      this.ctx.storage.sql.exec(
        'UPDATE users SET display_name = ?, ink_meters = ?, last_charged_at = ?, total_lines = ?, total_length = ? WHERE uid = ?',
        claims.displayName,
        nextInk,
        nextLastChargedAt,
        nextTotalLines,
        nextTotalLength,
        claims.uid,
      );

      const inserted = this.ctx.storage.sql
        .exec(
          'INSERT INTO lines (uid, x1, y1, x2, y2, length, color, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING id, uid, x1, y1, x2, y2, length, color, created_at',
          claims.uid,
          x1,
          y1,
          x2,
          y2,
          length,
          color,
          nowMs,
        )
        .one();

      ws.serializeAttachment({
        uid: claims.uid,
        displayName: claims.displayName,
        userId: claims.userId,
      });

      this.broadcast({ type: 'line_added', line: inserted });

      this.sendJson(ws, {
        type: 'user_state',
        user: {
          uid: claims.uid,
          displayName: claims.displayName,
          inkMeters: nextInk,
          lastChargedAt: nextLastChargedAt,
          totalLines: nextTotalLines,
          totalLength: nextTotalLength,
          serverNow: nowMs,
        },
      });
    }
  }

  webSocketClose(ws, code, reason) {
    try {
      ws.close(code || 1000, reason || 'Closed');
    } catch {
      // Ignore close failures
    }
    const presence = this.getPresenceInfo(ws);
    this.broadcast(
      {
        type: 'presence',
        onlineCount: presence.onlineCount,
        onlineUsers: presence.onlineUsers,
        guestCount: presence.guestCount,
      },
      ws,
    );
  }

  webSocketError(ws) {
    try {
      ws.close(1011, 'WebSocket error');
    } catch {
      // Ignore
    }
    const presence = this.getPresenceInfo(ws);
    this.broadcast(
      {
        type: 'presence',
        onlineCount: presence.onlineCount,
        onlineUsers: presence.onlineUsers,
        guestCount: presence.guestCount,
      },
      ws,
    );
  }
}
