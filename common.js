// ===== 共用設定與工具 =====
const TEAMS = [1, 2, 3, 4, 5];
const TEAM_COLORS = { 1: '#e5484d', 2: '#f08c00', 3: '#2f9e44', 4: '#1c7ed6', 5: '#9c36b5' };
const COUNTDOWN_MS = 5000;
const LETTERS = ['A', 'B', 'C', 'D'];

const configMissing = typeof firebaseConfig === 'undefined' || String(firebaseConfig.apiKey).includes('請填入');
let db = null;
let serverOffset = 0;

if (!configMissing) {
  firebase.initializeApp(firebaseConfig);
  db = firebase.database();
  db.ref('.info/serverTimeOffset').on('value', s => { serverOffset = s.val() || 0; });
} else {
  document.addEventListener('DOMContentLoaded', () => {
    document.body.innerHTML = '<div class="config-missing"><h1>尚未設定 Firebase</h1><p>請打開 <b>firebase-config.js</b>，貼上 Firebase 專案的設定後再重新整理。</p></div>';
  });
}

const serverNow = () => Date.now() + serverOffset;
const TS = () => firebase.database.ServerValue.TIMESTAMP;
const INC = n => firebase.database.ServerValue.increment(n);

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function store(key, val) {
  try { if (val === undefined) return localStorage.getItem(key); if (val === null) localStorage.removeItem(key); else localStorage.setItem(key, val); } catch (e) { return null; }
}

// 依分數排名（同分同名次）
function ranking(scores) {
  const list = TEAMS.map(t => ({ team: t, score: (scores && scores['t' + t]) || 0 }))
    .sort((a, b) => b.score - a.score || a.team - b.team);
  let rank = 0, prev = null;
  list.forEach((x, i) => { if (x.score !== prev) { rank = i + 1; prev = x.score; } x.rank = rank; });
  return list;
}

// 搶答開放時間
function openAt(g) { return (g && g.cdStart) ? g.cdStart + COUNTDOWN_MS : Infinity; }

// 從題庫抽題：先抽沒出過的，不夠時（一輪出完）重新開始新的一輪
function pickFrom(total, usedObj, n) {
  const used = new Set(Object.entries(usedObj || {}).filter(([, v]) => v).map(([k]) => Number(k)));
  let pool = [];
  for (let i = 0; i < total; i++) if (!used.has(i)) pool.push(i);
  shuffle(pool);
  let picked = pool.slice(0, n);
  let newUsed = {};
  if (picked.length < n) {
    // 這一輪已出完，重新一輪（排除剛剛抽到的）
    const again = [];
    for (let i = 0; i < total; i++) if (!picked.includes(i)) again.push(i);
    shuffle(again);
    const extra = again.slice(0, n - picked.length);
    picked = picked.concat(extra);
    extra.forEach(i => { newUsed[i] = true; });
  } else {
    used.forEach(i => { newUsed[i] = true; });
    picked.forEach(i => { newUsed[i] = true; });
  }
  return { picked, used: newUsed };
}

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

function typeLabel(q) { return q.t === 'tf' ? '是非題' : '選擇題'; }

function answerText(q) {
  if (q.t === 'tf') return q.a ? '○' : '✕';
  return LETTERS[q.a] + '. ' + q.o[q.a];
}

// QR code（使用 qrcode-generator）
function qrSvg(url, cell) {
  if (typeof qrcode === 'undefined') return '';
  const qr = qrcode(0, 'M');
  qr.addData(url);
  qr.make();
  return qr.createSvgTag({ cellSize: cell || 6, margin: 2, scalable: true });
}

function studentUrl() { return new URL('index.html', location.href).href.split('?')[0]; }
