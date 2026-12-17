import {
  initFirebaseAuth,
  signInWithGoogle,
  signOutGoogle,
  getCurrentIdToken,
} from '../grid-canvas/firebaseAuth.js?v=2';
import { WorldMapCanvas } from './WorldMapCanvas.js?v=1';

const API_BASE = 'https://grid-api.shinsongsw.club';
const CLIENT_ID_KEY = 'shinsong_world_mail_client_id';

const PRESET_PROJECTS = {
  'proj-antarctic-signal': {
    title: '남극 빙하 14.2Hz 이상 신호',
    topic: '남극 빙하 아래 340m 지점에서 포착된 14.2Hz 주기적 진동과 해저 지각·자기장·미생물 연관성 규명',
  },
  'proj-pacific-glow': {
    title: '태평양 심해 발광 조류 미스터리',
    topic: '심해 2,000m 부근에서 주기적으로 푸른빛을 내는 미지의 플랑크톤 군집과 해류·화산 열수구 변화 연구',
  },
  'proj-nile-tablet': {
    title: '나일강 상류 미지의 석판 해독',
    topic: '기원전 1500년경으로 추정되는 사암 석판의 천문 기호와 고대 DNA 흔적 분석',
  },
  'free-research': {
    title: '자유 연구 프로젝트',
    topic: '원하는 과학/역사/우주 미스터리 주제를 직접 적고 전 세계 연구원에게 편지로 자문을 구해보세요.',
  },
};

function getOrCreateClientId() {
  let cid = localStorage.getItem(CLIENT_ID_KEY);
  if (!cid || !/^[a-zA-Z0-9_-]{8,64}$/.test(cid)) {
    cid = `wm_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
    localStorage.setItem(CLIENT_ID_KEY, cid);
  }
  return cid;
}

const state = {
  clientId: getOrCreateClientId(),
  user: null,
  idToken: null,
  actor: null,
  stations: [],
  letters: [],
  projects: [],
  selectedStationId: 'sejong',
  selectedLetterId: null,
  replyToId: null,
  activeTab: 'inbox',
  serverOffsetMs: 0,
};

const els = {
  actorBadge: document.getElementById('wm-actor-badge'),
  authBtn: document.getElementById('wm-auth-btn'),
  refreshBtn: document.getElementById('wm-refresh-btn'),
  toast: document.getElementById('wm-toast'),
  projectSelect: document.getElementById('wm-project-select'),
  topicInput: document.getElementById('wm-topic-input'),
  evidenceCount: document.getElementById('wm-evidence-count'),
  conclusionInput: document.getElementById('wm-conclusion-input'),
  evaluateBtn: document.getElementById('wm-evaluate-btn'),
  evalResult: document.getElementById('wm-eval-result'),
  pastProjects: document.getElementById('wm-past-projects'),
  mapCanvas: document.getElementById('wm-map-canvas'),
  stFlag: document.getElementById('wm-st-flag'),
  stInstitute: document.getElementById('wm-st-institute'),
  stLocation: document.getElementById('wm-st-location'),
  stResearcher: document.getElementById('wm-st-researcher'),
  stSpecialty: document.getElementById('wm-st-specialty'),
  stHours: document.getElementById('wm-st-hours'),
  stRisks: document.getElementById('wm-st-risks'),
  focusComposeBtn: document.getElementById('wm-focus-compose-btn'),
  inboundBtn: document.getElementById('wm-inbound-btn'),
  tabs: Array.from(document.querySelectorAll('.wm-tab')),
  inboxCnt: document.getElementById('wm-inbox-cnt'),
  sentCnt: document.getElementById('wm-sent-cnt'),
  listView: document.getElementById('wm-list-view'),
  letterList: document.getElementById('wm-letter-list'),
  letterDetail: document.getElementById('wm-letter-detail'),
  composeForm: document.getElementById('wm-compose-form'),
  replyBadge: document.getElementById('wm-reply-badge'),
  replyText: document.getElementById('wm-reply-text'),
  cancelReplyBtn: document.getElementById('wm-cancel-reply-btn'),
  recipientSelect: document.getElementById('wm-recipient-select'),
  transitNotice: document.getElementById('wm-transit-notice'),
  subjectInput: document.getElementById('wm-subject-input'),
  bodyInput: document.getElementById('wm-body-input'),
  sendBtn: document.getElementById('wm-send-btn'),
};

let toastTimer = null;
function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.classList.add('hidden');
  }, 3600);
}

function formatDuration(ms) {
  if (ms <= 0) return '도착 임박';
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

async function apiFetch(path, options = {}) {
  const headers = new Headers(options.headers || {});
  headers.set('X-Mail-Client-Id', state.clientId);
  const token = state.user ? await getCurrentIdToken().catch(() => state.idToken) : null;
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) {
    throw new Error(data.error || `HTTP_${res.status}`);
  }
  return data;
}

const mapView = new WorldMapCanvas(els.mapCanvas, (stationId) => {
  selectStation(stationId);
});

function selectStation(stationId) {
  state.selectedStationId = stationId;
  mapView.setSelectedStation(stationId);
  els.recipientSelect.value = stationId;

  const st = state.stations.find((s) => s.id === stationId);
  if (!st) return;

  els.stFlag.textContent = st.flag;
  els.stInstitute.textContent = st.institute;
  els.stLocation.textContent = `${st.country} · ${st.city}`;
  els.stResearcher.textContent = st.researcher;
  els.stSpecialty.textContent = st.specialty;
  const days = (st.baseHours / 24).toFixed(1);
  els.stHours.textContent = `약 ${st.baseHours}시간 (${days}일)`;
  els.stRisks.textContent = `${Math.round(st.delayChance * 100)}% / ${Math.round(st.lossChance * 100)}% / ${Math.round(st.mistakeChance * 100)}%`;

  els.transitNotice.textContent = `${st.flag} ${st.country} ${st.city}(${st.researcher})까지 실제 1:1 왕복 약 ${st.baseHours}시간(${days}일) 소요 · 기상 지연 및 분실 가능`;
}

function populateStationSelect() {
  els.recipientSelect.innerHTML = '';
  for (const st of state.stations) {
    const opt = document.createElement('option');
    opt.value = st.id;
    opt.textContent = `${st.flag} ${st.country} ${st.city} — ${st.researcher} (${st.baseHours}h)`;
    els.recipientSelect.appendChild(opt);
  }
  if (state.stations.some((s) => s.id === state.selectedStationId)) {
    selectStation(state.selectedStationId);
  } else if (state.stations[0]) {
    selectStation(state.stations[0].id);
  }
}

function renderProjects() {
  const projId = els.projectSelect.value;
  const deliveredForProject = state.letters.filter(
    (l) => l.direction === 'inbound' && l.status === 'delivered' && l.project_id === projId,
  );
  els.evidenceCount.textContent = `수집 편지 ${deliveredForProject.length}통`;

  if (state.projects.length === 0) {
    els.pastProjects.innerHTML = '<p class="wm-muted">아직 완료된 연구가 없습니다.</p>';
    return;
  }

  els.pastProjects.innerHTML = '';
  for (const p of state.projects) {
    const div = document.createElement('div');
    div.className = 'wm-past-item';
    div.innerHTML = `
      <div><strong>${escapeHtml(p.title)}</strong> · <span style="color:#34d399">${p.score ?? '-'}점</span></div>
      <div class="wm-muted" style="margin-top:3px">${escapeHtml(p.summary || '')}</div>
    `;
    els.pastProjects.appendChild(div);
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function switchTab(tab) {
  state.activeTab = tab;
  for (const btn of els.tabs) {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  }
  if (tab === 'compose') {
    els.listView.classList.add('hidden');
    els.composeForm.classList.remove('hidden');
  } else {
    els.composeForm.classList.add('hidden');
    els.listView.classList.remove('hidden');
    renderLetters();
  }
}

function renderLetters() {
  const inbox = state.letters.filter((l) => l.direction === 'inbound');
  const sent = state.letters.filter((l) => l.direction === 'outbound');
  els.inboxCnt.textContent = String(inbox.length);
  els.sentCnt.textContent = String(sent.length);

  const list = state.activeTab === 'sent' ? sent : inbox;
  const now = Date.now() + state.serverOffsetMs;

  if (list.length === 0) {
    els.letterList.innerHTML = '<p class="wm-muted" style="padding:10px">아직 편지가 없습니다.</p>';
    els.letterDetail.classList.add('hidden');
    return;
  }

  els.letterList.innerHTML = '';
  for (const letter of list) {
    const st = state.stations.find((s) => s.id === letter.country_id);
    const item = document.createElement('div');
    item.className = `wm-letter-item${letter.id === state.selectedLetterId ? ' active' : ''}`;

    let statusBadge = '<span class="wm-status-pill status-delivered">도착</span>';
    if (letter.status === 'in_transit') {
      const rem = Math.max(0, letter.arrives_at - now);
      statusBadge = `<span class="wm-status-pill status-transit" data-arrives="${letter.arrives_at}">✈️ ${formatDuration(rem)}</span>`;
    } else if (letter.status === 'lost') {
      statusBadge = '<span class="wm-status-pill status-lost">분실</span>';
    }

    const delayTag =
      letter.failure_reason && letter.failure_reason.startsWith('WEATHER_DELAY_')
        ? ' · ⛈️지연'
        : '';

    item.innerHTML = `
      <div class="wm-letter-top">
        <span>${st ? `${st.flag} ${st.researcher}` : letter.researcher_name}${delayTag}</span>
        ${statusBadge}
      </div>
      <div class="wm-letter-subject">${escapeHtml(letter.subject)}</div>
    `;
    item.addEventListener('click', () => {
      state.selectedLetterId = letter.id;
      if (st) selectStation(st.id);
      renderLetters();
      renderLetterDetail(letter);
    });
    els.letterList.appendChild(item);
  }

  const activeLetter = list.find((l) => l.id === state.selectedLetterId) || list[0];
  if (activeLetter) {
    state.selectedLetterId = activeLetter.id;
    renderLetterDetail(activeLetter);
  }
}

function renderLetterDetail(letter) {
  const st = state.stations.find((s) => s.id === letter.country_id);
  const now = Date.now() + state.serverOffsetMs;
  const isTransit = letter.status === 'in_transit';

  els.letterDetail.classList.remove('hidden');

  if (isTransit) {
    const rem = Math.max(0, letter.arrives_at - now);
    els.letterDetail.innerHTML = `
      <h3>✈️ 국제 우편이 비행 중입니다</h3>
      <div class="wm-muted">${st ? `${st.flag} ${st.institute} (${st.researcher})` : letter.researcher_name}</div>
      <p style="margin:12px 0">실제 1:1 배송 시간에 맞춰 운송 중입니다.<br/>도착 예정까지 남은 시간: <strong data-arrives="${letter.arrives_at}">${formatDuration(rem)}</strong></p>
    `;
    return;
  }

  els.letterDetail.innerHTML = `
    <h3>${escapeHtml(letter.subject)}</h3>
    <div class="wm-muted">${st ? `${st.flag} ${st.institute} · ${st.researcher}` : letter.researcher_name} · ${new Date(letter.delivered_at || letter.sent_at).toLocaleString('ko-KR')}</div>
    <div class="wm-letter-body">${escapeHtml(letter.body)}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      ${letter.direction === 'inbound' && letter.status === 'delivered' ? '<button id="wm-reply-this-btn" class="wm-btn wm-btn-primary" type="button">↩️ 이 편지에 답장하기</button>' : ''}
      ${letter.status === 'lost' ? '<button id="wm-resend-btn" class="wm-btn wm-btn-secondary" type="button">📮 다시 편지 보내기</button>' : ''}
    </div>
  `;

  const replyBtn = document.getElementById('wm-reply-this-btn');
  if (replyBtn) {
    replyBtn.addEventListener('click', () => {
      state.replyToId = letter.id;
      if (st) selectStation(st.id);
      els.replyText.textContent = `답장 대상: ${letter.researcher_name} — ${letter.subject}`;
      els.replyBadge.classList.remove('hidden');
      els.subjectInput.value = letter.subject.startsWith('Re:') ? letter.subject : `Re: ${letter.subject}`.slice(0, 80);
      switchTab('compose');
      els.bodyInput.focus();
    });
  }

  const resendBtn = document.getElementById('wm-resend-btn');
  if (resendBtn) {
    resendBtn.addEventListener('click', () => {
      if (st) selectStation(st.id);
      switchTab('compose');
      els.subjectInput.focus();
    });
  }
}

async function refreshState() {
  try {
    const data = await apiFetch('/api/mail/state');
    state.actor = data.actor;
    state.stations = data.stations || [];
    state.letters = data.letters || [];
    state.projects = data.projects || [];
    state.serverOffsetMs = (data.serverNow || Date.now()) - Date.now();

    els.actorBadge.textContent = data.actor?.isGuest
      ? `🧑‍🔬 ${data.actor.displayName}`
      : `✅ ${data.actor?.displayName || '연구원'}`;

    mapView.setData({
      stations: state.stations,
      letters: state.letters,
      selectedStationId: state.selectedStationId,
      serverNow: data.serverNow,
    });

    if (els.recipientSelect.options.length === 0) {
      populateStationSelect();
    }
    renderProjects();
    renderLetters();
  } catch (err) {
    showToast(`불러오기 실패: ${err.message}`);
  }
}

function syncProjectTopicFromSelect() {
  const preset = PRESET_PROJECTS[els.projectSelect.value];
  if (preset) {
    els.topicInput.value = preset.topic;
  }
  renderProjects();
}

els.projectSelect.addEventListener('change', syncProjectTopicFromSelect);
els.recipientSelect.addEventListener('change', () => {
  selectStation(els.recipientSelect.value);
});
els.focusComposeBtn.addEventListener('click', () => {
  switchTab('compose');
  els.subjectInput.focus();
});
els.cancelReplyBtn.addEventListener('click', () => {
  state.replyToId = null;
  els.replyBadge.classList.add('hidden');
});

for (const tabBtn of els.tabs) {
  tabBtn.addEventListener('click', () => {
    switchTab(tabBtn.dataset.tab);
  });
}

els.refreshBtn.addEventListener('click', () => {
  refreshState();
  showToast('우편함을 새로고침했습니다.');
});

els.authBtn.addEventListener('click', async () => {
  try {
    if (state.user) {
      await signOutGoogle();
      showToast('로그아웃되었습니다. 게스트 연구원으로 전환합니다.');
    } else {
      await signInWithGoogle();
      showToast('Google 계정으로 로그인되었습니다!');
    }
  } catch (err) {
    showToast(`인증 오류: ${err.message}`);
  }
});

els.composeForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  els.sendBtn.disabled = true;
  try {
    const res = await apiFetch('/api/mail/send', {
      method: 'POST',
      body: JSON.stringify({
        countryId: els.recipientSelect.value,
        subject: els.subjectInput.value.trim(),
        body: els.bodyInput.value.trim(),
        projectId: els.projectSelect.value,
        projectTopic: els.topicInput.value.trim(),
        replyToId: state.replyToId,
      }),
    });
    els.subjectInput.value = '';
    els.bodyInput.value = '';
    state.replyToId = null;
    els.replyBadge.classList.add('hidden');

    const msg = res.willLose
      ? '📮 편지를 발송했습니다! (우편 운송이 불안정할 수 있습니다)'
      : `📮 편지를 발송했습니다! 답장은 약 ${res.baseHours + res.delayedHours}시간 뒤 도착 예정입니다.`;
    showToast(msg);
    switchTab('sent');
    await refreshState();
  } catch (err) {
    showToast(`발송 실패: ${err.message}`);
  } finally {
    els.sendBtn.disabled = false;
  }
});

els.inboundBtn.addEventListener('click', async () => {
  els.inboundBtn.disabled = true;
  els.inboundBtn.textContent = '📨 수신 중...';
  try {
    await apiFetch('/api/mail/inbound', {
      method: 'POST',
      body: JSON.stringify({
        countryId: els.recipientSelect.value,
        projectId: els.projectSelect.value,
        projectTopic: els.topicInput.value.trim(),
      }),
    });
    showToast('해외 연구원으로부터 새 연구 편지가 도착했습니다!');
    switchTab('inbox');
    await refreshState();
  } catch (err) {
    showToast(`수신 실패: ${err.message}`);
  } finally {
    els.inboundBtn.disabled = false;
    els.inboundBtn.textContent = '📨 해외 연구원 편지 받기';
  }
});

els.evaluateBtn.addEventListener('click', async () => {
  const conclusion = els.conclusionInput.value.trim();
  if (!conclusion) {
    showToast('최종 연구 결론을 먼저 작성해 주세요.');
    return;
  }
  els.evaluateBtn.disabled = true;
  els.evaluateBtn.textContent = '🧪 AI 학술 평가 중...';
  try {
    const preset = PRESET_PROJECTS[els.projectSelect.value];
    const res = await apiFetch('/api/mail/evaluate', {
      method: 'POST',
      body: JSON.stringify({
        projectId: els.projectSelect.value,
        title: preset ? preset.title : '자유 연구 프로젝트',
        topic: els.topicInput.value.trim(),
        conclusion,
      }),
    });
    els.evalResult.classList.remove('hidden');
    els.evalResult.innerHTML = `
      <div class="wm-eval-score">연구 평가 점수: ${res.score} / 100점</div>
      <div>${escapeHtml(res.summary)}</div>
    `;
    showToast(`연구 평가 완료! (${res.score}점)`);
    await refreshState();
  } catch (err) {
    showToast(`평가 실패: ${err.message}`);
  } finally {
    els.evaluateBtn.disabled = false;
    els.evaluateBtn.textContent = '🧪 최종 연구 결론 제출 & 평가받기';
  }
});

// Live 1-second countdown updater for in-transit letters
setInterval(() => {
  const now = Date.now() + state.serverOffsetMs;
  let shouldRefresh = false;
  document.querySelectorAll('[data-arrives]').forEach((el) => {
    const arrivesAt = Number(el.dataset.arrives);
    const rem = arrivesAt - now;
    if (rem <= 0) {
      shouldRefresh = true;
    } else {
      el.textContent = el.classList.contains('wm-status-pill')
        ? `✈️ ${formatDuration(rem)}`
        : formatDuration(rem);
    }
  });
  if (shouldRefresh) {
    refreshState();
  }
}, 1000);

syncProjectTopicFromSelect();

initFirebaseAuth(async (user, idToken) => {
  state.user = user;
  state.idToken = idToken;
  els.authBtn.textContent = user ? '로그아웃' : 'Google 로그인';
  await refreshState();
});
