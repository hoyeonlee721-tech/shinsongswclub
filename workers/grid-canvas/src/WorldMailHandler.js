import { verifyFirebaseIdToken } from './firebaseAuth.js';

export const RESEARCH_STATIONS = [
  {
    id: 'tokyo',
    country: '일본',
    city: '도쿄',
    flag: '🇯🇵',
    institute: '도쿄 지진·해양연구소',
    researcher: 'Dr. 사토 겐지',
    specialty: '지진학, 판구조론, 쓰나미, 태평양 해양 지질',
    lat: 35.6762,
    lon: 139.6503,
    baseHours: 28,
    delayChance: 0.12,
    lossChance: 0.02,
    mistakeChance: 0.14,
  },
  {
    id: 'beijing',
    country: '중국',
    city: '베이징',
    flag: '🇨🇳',
    institute: '베이징 고기후·천문연구소',
    researcher: 'Dr. 린 웨이',
    specialty: '고기후학, 고대 천문 기록, 사막화, 대기 순환',
    lat: 39.9042,
    lon: 116.4074,
    baseHours: 34,
    delayChance: 0.15,
    lossChance: 0.03,
    mistakeChance: 0.16,
  },
  {
    id: 'singapore',
    country: '싱가포르',
    city: '싱가포르',
    flag: '🇸🇬',
    institute: '싱가포르 열대생태·해류원',
    researcher: 'Dr. 탄 메이링',
    specialty: '열대 생물다양성, 적도 해류, 미세플라스틱, 산호초',
    lat: 1.3521,
    lon: 103.8198,
    baseHours: 54,
    delayChance: 0.14,
    lossChance: 0.02,
    mistakeChance: 0.15,
  },
  {
    id: 'cern',
    country: '스위스',
    city: '제네바',
    flag: '🇨🇭',
    institute: 'CERN 입자물리연구소',
    researcher: 'Dr. 엘레나 로시',
    specialty: '입자물리학, 우주선(Cosmic Ray), 전자기 이상 신호, 양자 계측',
    lat: 46.233,
    lon: 6.0557,
    baseHours: 96,
    delayChance: 0.16,
    lossChance: 0.03,
    mistakeChance: 0.15,
  },
  {
    id: 'oxford',
    country: '영국',
    city: '옥스퍼드',
    flag: '🇬🇧',
    institute: '옥스퍼드 생물·의학랩',
    researcher: 'Prof. 아서 핀치',
    specialty: '분자생물학, 고대 DNA, 미생물, 감염병 역학',
    lat: 51.752,
    lon: -1.2577,
    baseHours: 104,
    delayChance: 0.18,
    lossChance: 0.03,
    mistakeChance: 0.16,
  },
  {
    id: 'cairo',
    country: '이집트',
    city: '카이로',
    flag: '🇪🇬',
    institute: '카이로 고고학·문명센터',
    researcher: 'Dr. 타렉 마수드',
    specialty: '고고학, 고대 문자 해독, 유물 연대 측정, 나일강 퇴적층',
    lat: 30.0444,
    lon: 31.2357,
    baseHours: 112,
    delayChance: 0.22,
    lossChance: 0.05,
    mistakeChance: 0.2,
  },
  {
    id: 'mit',
    country: '미국',
    city: '보스턴',
    flag: '🇺🇸',
    institute: 'MIT AI·우주공학랩',
    researcher: 'Dr. 마야 첸',
    specialty: '인공지능, 위성 데이터 분석, 전파 신호 처리, 암호 해독',
    lat: 42.3601,
    lon: -71.0942,
    baseHours: 120,
    delayChance: 0.16,
    lossChance: 0.03,
    mistakeChance: 0.15,
  },
  {
    id: 'sejong',
    country: '남극',
    city: '킹조지섬',
    flag: '🇦🇶',
    institute: '남극 세종과학기지',
    researcher: '김태호 극지연구원',
    specialty: '빙하 코어 분석, 남극 기상, 극지 오로라, 빙하 미생물',
    lat: -62.2233,
    lon: -58.7867,
    baseHours: 240,
    delayChance: 0.35,
    lossChance: 0.06,
    mistakeChance: 0.18,
  },
];

function getStation(id) {
  return RESEARCH_STATIONS.find((s) => s.id === id) || null;
}

async function resolveMailActor(request, projectId) {
  const authHeader = request.headers.get('Authorization') || '';
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) {
      const claims = await verifyFirebaseIdToken(token, projectId);
      return { uid: claims.uid, displayName: claims.displayName, isGuest: false };
    }
  }
  const clientId = (request.headers.get('X-Mail-Client-Id') || '').trim();
  if (/^[a-zA-Z0-9_-]{8,64}$/.test(clientId)) {
    return { uid: `guest:${clientId}`, displayName: '송도 연구원(게스트)', isGuest: true };
  }
  throw new Error('AUTH_OR_CLIENT_ID_REQUIRED');
}

const DEFAULT_AI_MODELS = [
  'gemma-4-31b-it',
  'gemma-4-26b-a4b-it',
  'gemini-3.5-flash-lite',
  'gemini-2.5-flash',
];

async function callGeminiText(apiKey, systemPrompt, userPrompt) {
  if (!apiKey) {
    throw new Error('GEMINI_NOT_CONFIGURED');
  }

  let lastError = null;
  for (const model of DEFAULT_AI_MODELS) {
    const isGemma = model.startsWith('gemma-');
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    const payload = isGemma
      ? {
          contents: [
            {
              role: 'user',
              parts: [{ text: `[역할 및 지시사항]\n${systemPrompt}\n\n[요청]\n${userPrompt}` }],
            },
          ],
          generationConfig: {
            temperature: 0.85,
            maxOutputTokens: 700,
          },
        }
      : {
          systemInstruction: {
            parts: [{ text: systemPrompt }],
          },
          contents: [
            {
              role: 'user',
              parts: [{ text: userPrompt }],
            },
          ],
          generationConfig: {
            temperature: 0.85,
            maxOutputTokens: 700,
          },
        };

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      if (text.trim()) {
        return text.trim();
      }
      lastError = new Error(`EMPTY_RESPONSE:${model}`);
      continue;
    }

    const errText = await res.text().catch(() => '');
    lastError = new Error(`GEMINI_HTTP_${res.status}(${model}):${errText.slice(0, 140)}`);
  }

  throw lastError || new Error('GEMINI_ALL_MODELS_FAILED');
}

function reconcileUserLetters(sql, uid, nowMs) {
  const pending = sql
    .exec(
      "SELECT id, status, arrives_at, failure_reason FROM mail_letters WHERE uid = ? AND status = 'in_transit' AND arrives_at <= ?",
      uid,
      nowMs,
    )
    .toArray();

  for (const row of pending) {
    if (row.failure_reason === 'LOST_IN_TRANSIT') {
      sql.exec(
        "UPDATE mail_letters SET status = 'lost', delivered_at = ? WHERE id = ?",
        nowMs,
        row.id,
      );
    } else {
      sql.exec(
        "UPDATE mail_letters SET status = 'delivered', delivered_at = ? WHERE id = ?",
        nowMs,
        row.id,
      );
    }
  }
}

function seedStarterInboundIfEmpty(sql, uid, nowMs) {
  const countRow = sql
    .exec('SELECT COUNT(*) AS cnt FROM mail_letters WHERE uid = ?', uid)
    .one();
  if (Number(countRow?.cnt || 0) > 0) return;

  const starterId = `ltr-${uid.slice(-6)}-${nowMs}-init`;
  sql.exec(
    `INSERT INTO mail_letters
      (id, uid, project_id, direction, country_id, researcher_name, subject, body, status, sent_at, arrives_at, delivered_at, is_wrong, failure_reason, reply_to_id)
      VALUES (?, ?, ?, 'inbound', 'sejong', '김태호 극지연구원', ?, ?, 'delivered', ?, ?, ?, 0, NULL, NULL)`,
    starterId,
    uid,
    'proj-antarctic-signal',
    '[공동 연구 요청] 남극 빙하 코어에서 이상한 펄스 신호가 잡혔습니다',
    '송도 연구소에 계신 동료 연구원님께,\n\n어젯밤 킹조지섬 세종기지 시추 구역(수심 340m 빙하 코어)에서 14.2Hz 대역의 규칙적인 전자기 신호와 함께 붉은색 미생물 층이 발견되었습니다.\n\n이 현상이 입자/전자기 이상인지, 고대 미생물인지, 아니면 과거 대기 기록과 관련이 있는지 각국 연구소와 함께 교차 조사를 부탁드립니다.\n\n먼저 당신의 가설이나 첫 질문을 답장으로 보내주시거나, 관련 전문 연구소(스위스 CERN, 영국 옥스퍼드, 일본 도쿄 등)에 편지를 띄워 단서를 모아보세요!\n\n- 남극 세종과학기지 김태호 드림',
    nowMs - 3600_000,
    nowMs - 60_000,
    nowMs - 60_000,
  );
}

export async function handleMailRequest(request, sql, env) {
  const url = new URL(request.url);
  let actor;
  try {
    actor = await resolveMailActor(request, env.FIREBASE_PROJECT_ID);
  } catch (err) {
    return Response.json(
      { ok: false, error: err?.message || 'UNAUTHORIZED' },
      { status: 401 },
    );
  }

  const nowMs = Date.now();

  if (url.pathname === '/api/mail/state' && request.method === 'GET') {
    seedStarterInboundIfEmpty(sql, actor.uid, nowMs);
    reconcileUserLetters(sql, actor.uid, nowMs);

    const letters = sql
      .exec(
        'SELECT id, project_id, direction, country_id, researcher_name, subject, body, status, sent_at, arrives_at, delivered_at, is_wrong, failure_reason, reply_to_id FROM mail_letters WHERE uid = ? ORDER BY sent_at DESC LIMIT 120',
        actor.uid,
      )
      .toArray();

    const projects = sql
      .exec(
        'SELECT id, title, topic, status, score, summary, created_at, updated_at FROM mail_projects WHERE uid = ? ORDER BY updated_at DESC LIMIT 30',
        actor.uid,
      )
      .toArray();

    return Response.json({
      ok: true,
      serverNow: nowMs,
      actor,
      stations: RESEARCH_STATIONS,
      letters,
      projects,
    });
  }

  let bodyJson = {};
  if (request.method === 'POST') {
    try {
      bodyJson = await request.json();
    } catch {
      return Response.json({ ok: false, error: 'INVALID_JSON' }, { status: 400 });
    }
  }

  if (url.pathname === '/api/mail/send' && request.method === 'POST') {
    const station = getStation(bodyJson.countryId);
    const subject = String(bodyJson.subject || '').trim().slice(0, 80);
    const letterText = String(bodyJson.body || '').trim().slice(0, 1500);
    const projectId = String(bodyJson.projectId || 'free-research').slice(0, 64);
    const projectTopic = String(bodyJson.projectTopic || '자유 국제 공동 연구').slice(0, 200);
    const replyToId = bodyJson.replyToId ? String(bodyJson.replyToId).slice(0, 64) : null;

    if (!station || !subject || !letterText) {
      return Response.json({ ok: false, error: 'MISSING_FIELDS' }, { status: 400 });
    }

    // Real-world 1:1 transit calculation (hours -> milliseconds) + realistic postal events
    const baseMs = station.baseHours * 3600_000;
    const isDelayed = Math.random() < station.delayChance;
    const extraDelayMs = isDelayed ? (6 + Math.floor(Math.random() * 19)) * 3600_000 : 0;
    const isLost = Math.random() < station.lossChance;
    const isWrong = !isLost && Math.random() < station.mistakeChance;

    const outboundId = `out-${nowMs}-${Math.random().toString(36).slice(2, 7)}`;
    const outboundArrivesAt = nowMs + Math.round((baseMs + extraDelayMs) * 0.5);

    sql.exec(
      `INSERT INTO mail_letters
        (id, uid, project_id, direction, country_id, researcher_name, subject, body, status, sent_at, arrives_at, delivered_at, is_wrong, failure_reason, reply_to_id)
        VALUES (?, ?, ?, 'outbound', ?, ?, ?, ?, 'delivered', ?, ?, ?, 0, NULL, ?)`,
      outboundId,
      actor.uid,
      projectId,
      station.id,
      station.researcher,
      subject,
      letterText,
      nowMs,
      outboundArrivesAt,
      nowMs,
      replyToId,
    );

    const failureTag = isLost
      ? 'LOST_IN_TRANSIT'
      : isDelayed
        ? `WEATHER_DELAY_${Math.round(extraDelayMs / 3600_000)}H`
        : null;

    let replyText = '';
    if (isLost) {
      replyText = `[국제우편 분실 통지]\n${station.flag} ${station.institute}(${station.city})행 우편물이 운송 중 세관/환적 과정에서 유실되었습니다. 같은 내용이나 질문을 보완해 다시 발송해 주세요.`;
    } else {
      const systemPrompt = [
        `당신은 ${station.country} ${station.city}의 '${station.institute}' 소속 '${station.researcher}'입니다.`,
        `전공 분야: ${station.specialty}.`,
        `한국 송도 연구소의 중학생/초급 연구원에게 실제 국제우편 편지 답장을 씁니다.`,
        `현재 연구 주제: ${projectTopic}.`,
        isWrong
          ? `중요 지시: 이번 답장에서는 당신이 질문을 약간 오해했거나, 근거가 부족한 그럴듯하지만 틀린 과학적/역사적 추측을 1~2개 섞어 답하세요(단, 너무 티 나게 거짓말하지 말고 진지한 연구원처럼 착각한 척 작성하세요).`
          : `당신의 전공 분야에 대해서는 정확하고 깊이 있는 단서를 주되, 전공 밖의 질문에는 "그 부분은 다른 나라 전문 연구소(예: 관련 기관)에 편지를 보내 교차 확인해 보시라"고 솔직하게 안내하세요.`,
        isDelayed
          ? `편지 서두에 현지 기상 악화/항공 지연으로 답장이 예정보다 ${Math.round(extraDelayMs / 3600_000)}시간 늦어졌다는 한 줄 인사를 자연스럽게 넣으세요.`
          : '',
        `형식: 정중하고 현실감 있는 한국어 편지 형식 (3~5문단, 너무 길지 않게).`,
      ]
        .filter(Boolean)
        .join('\n');

      try {
        replyText = await callGeminiText(
          env.GEMINI_API_KEY,
          systemPrompt,
          `제목: ${subject}\n\n내용:\n${letterText}`,
        );
      } catch {
        replyText = `${station.researcher}입니다.\n보내주신 "${subject}" 편지를 잘 받았습니다. 현재 연구실 통신·장비 점검 중이라 간단한 메모만 먼저 전합니다. 핵심 가설을 조금 더 구체화해 다시 편지해 주시면 상세 데이터를 동봉하겠습니다.`;
      }
    }

    const inboundId = `in-${nowMs}-${Math.random().toString(36).slice(2, 7)}`;
    const replyArrivesAt = nowMs + baseMs + extraDelayMs;

    sql.exec(
      `INSERT INTO mail_letters
        (id, uid, project_id, direction, country_id, researcher_name, subject, body, status, sent_at, arrives_at, delivered_at, is_wrong, failure_reason, reply_to_id)
        VALUES (?, ?, ?, 'inbound', ?, ?, ?, ?, 'in_transit', ?, ?, NULL, ?, ?, ?)`,
      inboundId,
      actor.uid,
      projectId,
      station.id,
      station.researcher,
      `Re: ${subject}`,
      replyText,
      nowMs,
      replyArrivesAt,
      isWrong ? 1 : 0,
      failureTag,
      outboundId,
    );

    return Response.json({
      ok: true,
      outboundId,
      inboundId,
      arrivesAt: replyArrivesAt,
      baseHours: station.baseHours,
      delayedHours: Math.round(extraDelayMs / 3600_000),
      willLose: isLost,
    });
  }

  if (url.pathname === '/api/mail/inbound' && request.method === 'POST') {
    const station =
      getStation(bodyJson.countryId) ||
      RESEARCH_STATIONS[Math.floor(Math.random() * RESEARCH_STATIONS.length)];
    const projectTopic = String(bodyJson.projectTopic || '국제 공동 과학 미스터리').slice(0, 200);

    const systemPrompt = [
      `당신은 ${station.country} ${station.city} '${station.institute}'의 '${station.researcher}'(전공: ${station.specialty})입니다.`,
      `한국 송도 연구소의 연구원에게 먼저 편지를 보내 공동 연구 질문이나 새로운 이상 현상 관측 보고를 전달하세요.`,
      `연구 맥락: ${projectTopic}.`,
      `상대방이 답장을 보내고 싶어지도록 구체적인 관찰 사실 2가지와 질문 1가지를 담아 3문단 이내 한국어 편지로 작성하세요. 첫 줄에는 "제목: ..." 형식으로 제목을 적으세요.`,
    ].join('\n');

    let raw = '';
    try {
      raw = await callGeminiText(env.GEMINI_API_KEY, systemPrompt, '한국 송도 연구원에게 새 연구 요청 편지를 작성해 주세요.');
    } catch {
      raw = `제목: [${station.city}] 공동 관측 데이터 검토 요청\n\n송도 연구원님께, ${station.institute}의 ${station.researcher}입니다. 최근 관측 데이터에서 특이 패턴이 발견되어 한국 측 시각이 필요합니다. 검토 후 답장 부탁드립니다.`;
    }

    const lines = raw.split('\n');
    let subject = `[연구 요청] ${station.institute}에서 온 편지`;
    let body = raw;
    if (lines[0].startsWith('제목:')) {
      subject = lines[0].replace(/^제목:\s*/, '').trim().slice(0, 80);
      body = lines.slice(1).join('\n').trim();
    }

    const id = `in-req-${nowMs}-${Math.random().toString(36).slice(2, 7)}`;
    sql.exec(
      `INSERT INTO mail_letters
        (id, uid, project_id, direction, country_id, researcher_name, subject, body, status, sent_at, arrives_at, delivered_at, is_wrong, failure_reason, reply_to_id)
        VALUES (?, ?, ?, 'inbound', ?, ?, ?, ?, 'delivered', ?, ?, ?, 0, NULL, NULL)`,
      id,
      actor.uid,
      String(bodyJson.projectId || 'free-research'),
      station.id,
      station.researcher,
      subject,
      body,
      nowMs,
      nowMs,
      nowMs,
    );

    return Response.json({ ok: true, id });
  }

  if (url.pathname === '/api/mail/evaluate' && request.method === 'POST') {
    const projectId = String(bodyJson.projectId || 'free-research').slice(0, 64);
    const title = String(bodyJson.title || '연구 보고서').slice(0, 100);
    const topic = String(bodyJson.topic || '').slice(0, 250);
    const conclusion = String(bodyJson.conclusion || '').trim().slice(0, 2000);

    if (!conclusion) {
      return Response.json({ ok: false, error: 'EMPTY_CONCLUSION' }, { status: 400 });
    }

    const delivered = sql
      .exec(
        "SELECT country_id, researcher_name, subject, body, is_wrong FROM mail_letters WHERE uid = ? AND project_id = ? AND status = 'delivered' ORDER BY sent_at ASC LIMIT 20",
        actor.uid,
        projectId,
      )
      .toArray();

    const evidenceText = delivered
      .map((d) => `[${d.researcher_name}${d.is_wrong ? ' (오류 포함 가능성)' : ''}] ${d.subject}: ${d.body.slice(0, 240)}`)
      .join('\n');

    const systemPrompt = [
      `당신은 국제 학술 평가 위원회입니다. 연구원이 각국과 편지로 주고받은 단서들을 바탕으로 제출한 최종 연구 결론을 평가합니다.`,
      `연구 과제: ${title} (${topic})`,
      `수집된 편지 요약:\n${evidenceText || '(수집된 편지 없음)'}`,
      `첫 줄에 반드시 "점수: XX" (0~100 숫자)를 적고, 이어서 잘한 점, 놓친 점(혹은 속아 넘어간 오답 단서 여부), 총평을 중학생도 이해하기 쉽게 3~4문장으로 작성하세요.`,
    ].join('\n');

    let evalOut = '점수: 75\n각국의 단서를 잘 모았지만, 일부 연구원의 오답 여부를 다른 나라와 한 번 더 교차 검증하면 더 완벽해집니다!';
    try {
      evalOut = await callGeminiText(env.GEMINI_API_KEY, systemPrompt, `제출 결론:\n${conclusion}`);
    } catch {
      // fallback already set
    }

    const scoreMatch = evalOut.match(/점수:\s*(\d{1,3})/);
    const score = scoreMatch ? Math.max(0, Math.min(100, parseInt(scoreMatch[1], 10))) : 75;
    const summary = evalOut.replace(/^점수:\s*\d{1,3}\s*/m, '').trim();

    sql.exec(
      `INSERT INTO mail_projects (id, uid, title, topic, status, score, summary, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'completed', ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET title = excluded.title, topic = excluded.topic, status = 'completed', score = excluded.score, summary = excluded.summary, updated_at = excluded.updated_at`,
      projectId,
      actor.uid,
      title,
      topic,
      score,
      summary,
      nowMs,
      nowMs,
    );

    return Response.json({ ok: true, score, summary });
  }

  return Response.json({ ok: false, error: 'NOT_FOUND' }, { status: 404 });
}
