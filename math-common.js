// ===== 展開圖搶答：共用（幾何、出題、計分）=====
const M_ROOT = 'math';
const M_SHOW_MS = 5000;      // 看題目倒數
const M_ANSWER_MS = 30000;   // 作答時間
const M_TOTAL_Q = 10;
const CN_NUM = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
const FACE_COLORS = ['#ffd8a8', '#a5d8ff', '#b2f2bb', '#ffc9c9', '#d0bfff', '#ffec99', '#99e9f2', '#fcc2d7', '#c0eb75', '#e9ecef'];

// ---------- 向量 ----------
const sub = (a, b) => a.map((v, i) => v - b[i]);
const add = (a, b) => a.map((v, i) => v + b[i]);
const mul = (a, k) => a.map(v => v * k);
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(...a); return a.map(v => v / l); };
const rnd = n => Math.floor(Math.random() * n);
const pick = arr => arr[rnd(arr.length)];

// ---------- 立體 ----------
function solidBox(a, b, c) {
  const V = [[0, 0, 0], [a, 0, 0], [a, b, 0], [0, b, 0], [0, 0, c], [a, 0, c], [a, b, c], [0, b, c]];
  const F = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
  return { V, F };
}
function solidPrism(n, s, h) {
  const R = s / (2 * Math.sin(Math.PI / n)), V = [];
  for (let i = 0; i < n; i++) { const t = 2 * Math.PI * i / n; V.push([R * Math.cos(t), R * Math.sin(t), 0]); }
  for (let i = 0; i < n; i++) V.push([V[i][0], V[i][1], h]);
  const F = [];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; F.push([i, j, n + j, n + i]); }   // 側面 0..n-1
  F.push([...Array(n).keys()].reverse());                                               // 底 n
  F.push([...Array(n).keys()].map(i => n + i));                                         // 頂 n+1
  return { V, F };
}
function solidPyramid(n, s, h) {
  const R = s / (2 * Math.sin(Math.PI / n)), V = [];
  for (let i = 0; i < n; i++) { const t = 2 * Math.PI * i / n; V.push([R * Math.cos(t), R * Math.sin(t), 0]); }
  V.push([0, 0, h]);
  const F = [];
  for (let i = 0; i < n; i++) F.push([i, (i + 1) % n, n]);   // 側面 0..n-1
  F.push([...Array(n).keys()].reverse());                    // 底 n
  return { V, F };
}
function faceNormal(S, f) {
  const p = S.F[f].map(i => S.V[i]);
  return norm(cross(sub(p[1], p[0]), sub(p[2], p[0])));
}
function adjacency(S) {
  const map = {}, adj = S.F.map(() => []);
  S.F.forEach((f, fi) => f.forEach((v, k) => {
    const w = f[(k + 1) % f.length];
    const key = Math.min(v, w) + '_' + Math.max(v, w);
    (map[key] = map[key] || []).push(fi);
  }));
  Object.entries(map).forEach(([key, fs]) => {
    if (fs.length === 2) { const [v, w] = key.split('_').map(Number); adj[fs[0]].push({ f: fs[1], e: [v, w] }); adj[fs[1]].push({ f: fs[0], e: [v, w] }); }
  });
  return adj;
}

// 依父節點陣列（樹）把立體攤平；回傳 faces:[{pts, parent, hinge:[[x,y],[x,y]], angle}]
function unfold(S, parent, root) {
  const adj = adjacency(S), n = S.F.length;
  const pos2 = Array(n).fill(null); // 每個面：頂點索引 -> 2D
  const local = fi => {
    const p = S.F[fi].map(i => S.V[i]);
    const nr = faceNormal(S, fi), e1 = norm(sub(p[1], p[0])), e2 = cross(nr, e1);
    return p.map(q => [dot(sub(q, p[0]), e1), dot(sub(q, p[0]), e2)]);
  };
  pos2[root] = {}; local(root).forEach((xy, k) => pos2[root][S.F[root][k]] = xy);
  const order = [root], faces = [];
  for (let qi = 0; qi < order.length; qi++) {
    const p = order[qi];
    for (let c = 0; c < n; c++) {
      if (parent[c] !== p || c === root) continue;
      const shared = adj[c].find(a => a.f === p).e;
      const L = local(c), idx = S.F[c];
      const lu = L[idx.indexOf(shared[0])], lv = L[idx.indexOf(shared[1])];
      const U = pos2[p][shared[0]], Vt = pos2[p][shared[1]];
      const a1 = Math.atan2(lv[1] - lu[1], lv[0] - lu[0]), a2 = Math.atan2(Vt[1] - U[1], Vt[0] - U[0]), r = a2 - a1;
      const cr = Math.cos(r), sr = Math.sin(r);
      pos2[c] = {};
      L.forEach((xy, k) => { const dx = xy[0] - lu[0], dy = xy[1] - lu[1]; pos2[c][idx[k]] = [U[0] + cr * dx - sr * dy, U[1] + sr * dx + cr * dy]; });
      order.push(c);
    }
  }
  if (order.length !== n) return null;
  order.forEach(fi => {
    const f = { pts: S.F[fi].map(v => pos2[fi][v]), parent: -1, src: fi };
    if (fi !== root) {
      const p = parent[fi], shared = adj[fi].find(a => a.f === p).e;
      f.parentSrc = p;
      f.hinge = [pos2[p][shared[0]], pos2[p][shared[1]]];
      f.angle = Math.acos(Math.max(-1, Math.min(1, dot(faceNormal(S, fi), faceNormal(S, p))))) * 180 / Math.PI;
    }
    faces.push(f);
  });
  faces.forEach(f => { if (f.parentSrc !== undefined) f.parent = faces.findIndex(g => g.src === f.parentSrc); delete f.parentSrc; });
  return faces;
}

function randomTree(S, root) {
  const adj = adjacency(S), parent = Array(S.F.length).fill(-1), inT = new Set([root]);
  let frontier = adj[root].map(a => [root, a.f]);
  while (inT.size < S.F.length) {
    frontier = frontier.filter(([, c]) => !inT.has(c));
    const [p, c] = frontier.splice(rnd(frontier.length), 1)[0];
    parent[c] = p; inT.add(c);
    adj[c].forEach(a => { if (!inT.has(a.f)) frontier.push([c, a.f]); });
  }
  return parent;
}

// ---------- 重疊判斷（凸多邊形 SAT，稍微內縮）----------
function shrink(pts, k) { const c = centroid(pts); return pts.map(p => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k]); }
function centroid(pts) { return [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length]; }
function convexOverlap(A, B) {
  for (const P of [A, B]) for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], ax = [-(b[1] - a[1]), b[0] - a[0]];
    const pa = A.map(p => p[0] * ax[0] + p[1] * ax[1]), pb = B.map(p => p[0] * ax[0] + p[1] * ax[1]);
    if (Math.max(...pa) <= Math.min(...pb) || Math.max(...pb) <= Math.min(...pa)) return false;
  }
  return true;
}
function netOverlaps(faces) {
  const sh = faces.map(f => shrink(f.pts, 0.97));
  for (let i = 0; i < sh.length; i++) for (let j = i + 1; j < sh.length; j++) if (convexOverlap(sh[i], sh[j])) return true;
  return false;
}
function regularOnEdge(U, V, n, ref) {
  // 在邊 UV 上畫正 n 邊形，放在遠離 ref 點的那一側
  const pts = [U, V];
  const side = (() => { const d = sub(V, U), r = sub(ref, U); return Math.sign(d[0] * r[1] - d[1] * r[0]); })();
  const turn = -side * (2 * Math.PI / n);
  let cur = V, dir = Math.atan2(V[1] - U[1], V[0] - U[0]); const s = Math.hypot(V[0] - U[0], V[1] - U[1]);
  for (let k = 0; k < n - 2; k++) { dir += turn; cur = [cur[0] + s * Math.cos(dir), cur[1] + s * Math.sin(dir)]; pts.push(cur); }
  return pts;
}

// ---------- 題目產生 ----------
const SHAPE_NAME = s => s.kind === 'cube' ? '正方體' : s.kind === 'box' ? '長方體' : CN_NUM[s.n] + (s.kind === 'prism' ? '角柱' : '角錐');

function solidOf(shape) {
  if (shape.kind === 'cube') return solidBox(1, 1, 1);
  if (shape.kind === 'box') return solidBox(...shape.dims);
  if (shape.kind === 'prism') return solidPrism(shape.n, 1, shape.h);
  return solidPyramid(shape.n, 1, shape.h);
}
function rootOf(shape) { return shape.kind === 'prism' ? 0 : shape.kind === 'pyramid' ? shape.n : 2; }

// 有效展開圖（隨機或指定版型）
function validNet(shape, layout) {
  const S = solidOf(shape);
  for (let tries = 0; tries < 200; tries++) {
    let parent, root = rootOf(shape);
    const n = shape.n;
    if (layout === 'strip' && shape.kind === 'prism') {
      parent = Array(n + 2).fill(-1); root = Math.floor(n / 2);
      for (let i = 0; i < n; i++) if (i !== root) parent[i] = i < root ? i + 1 : i - 1;
      parent[n] = rnd(n); parent[n + 1] = rnd(n);
    } else if (layout === 'star' && shape.kind === 'pyramid') {
      parent = Array(n + 1).fill(-1); root = n; for (let i = 0; i < n; i++) parent[i] = n;
    } else if (layout === 'fan' && shape.kind === 'pyramid') {
      parent = Array(n + 1).fill(-1); root = 0; for (let i = 1; i < n; i++) parent[i] = i - 1; parent[n] = rnd(n);
    } else parent = randomTree(S, root);
    const faces = unfold(S, parent, root);
    if (faces && !netOverlaps(faces)) return faces;
  }
  return null;
}

// 正方體不能拼的六連方（由測試程式從 35 種六連方中挑出，已驗證不是正方體展開圖）
const CUBE_BAD = [[[0,0],[0,1],[0,2],[1,2],[1,3],[2,2]],[[0,0],[0,1],[1,1],[1,2],[2,0],[2,1]],[[0,0],[0,1],[0,2],[0,3],[0,4],[1,2]],[[0,0],[0,1],[0,2],[0,3],[1,0],[1,2]],[[0,0],[0,1],[0,2],[0,3],[0,4],[1,1]],[[0,0],[0,1],[0,2],[0,3],[1,1],[2,1]],[[0,0],[0,1],[0,2],[1,1],[2,0],[2,1]],[[0,0],[0,1],[0,2],[1,2],[1,3],[2,3]],[[0,0],[0,1],[0,2],[1,0],[1,2],[1,3]],[[0,0],[0,1],[0,2],[0,3],[1,3],[1,4]],[[0,0],[0,1],[0,2],[1,0],[1,2],[2,0]],[[0,0],[0,1],[0,2],[1,2],[2,2],[2,3]],[[0,0],[0,1],[0,2],[0,3],[1,0],[1,3]],[[0,0],[0,1],[0,2],[0,3],[1,0],[2,0]],[[0,0],[1,0],[2,0],[0,1],[1,1],[2,1]]];

function cellsToFaces(cells) {
  return cells.map(([x, y]) => ({ pts: [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]], parent: -1 }));
}

// 檢查方格展開圖能不能摺成正方體（滾動模擬）
function cubeNetValid(cells) {
  const key = c => c.join(',');
  const set = new Set(cells.map(key));
  const seen = new Map();
  // 方向：每格記錄「朝下的面」與「北面、東面」
  const start = cells[0];
  const st = [{ c: start, down: 'D', n: 'N', e: 'E' }];
  const opp = { U: 'D', D: 'U', N: 'S', S: 'N', E: 'W', W: 'E' };
  seen.set(key(start), 'D');
  const used = new Set(['D']);
  while (st.length) {
    const cur = st.pop();
    const moves = [[1, 0, 'east'], [-1, 0, 'west'], [0, -1, 'north'], [0, 1, 'south']];
    for (const [dx, dy, m] of moves) {
      const nc = [cur.c[0] + dx, cur.c[1] + dy];
      if (!set.has(key(nc)) || seen.has(key(nc))) continue;
      let { down, n, e } = cur; const up = opp[down], s = opp[n], w = opp[e];
      if (m === 'east') { const nd = e; e = up; down = nd; }
      else if (m === 'west') { const nd = w; e = down; down = nd; }
      else if (m === 'north') { const nd = n; n = up; down = nd; }
      else { const nd = s; n = down; down = nd; }
      if (used.has(down)) return false;
      used.add(down); seen.set(key(nc), down);
      st.push({ c: nc, down, n, e });
    }
  }
  return used.size === 6 && seen.size === 6;
}

function strip(n, h, k, m) {
  // 側面排一排，底面接在第 k、第 m 個側面
  const S = solidPrism(n, 1, h), root = Math.floor(n / 2), parent = Array(n + 2).fill(-1);
  for (let i = 0; i < n; i++) if (i !== root) parent[i] = i < root ? i + 1 : i - 1;
  parent[n] = k; parent[n + 1] = m;
  return unfold(S, parent, root);
}
const plain = faces => faces.map(g => ({ pts: g.pts, parent: g.parent }));

function invalidNet(shape) {
  const n = shape.n;
  if (shape.kind === 'cube') {
    return { faces: cellsToFaces(pick(CUBE_BAD)), why: '摺起來有兩個面會疊在一起，另一邊會缺一個面。' };
  }
  if (shape.kind === 'box') {
    for (let t = 0; t < 200; t++) {
      const faces = validNet(shape);
      const leaves = faces.map((f, i) => i).filter(i => faces[i].parent >= 0 && !faces.some(g => g.parent === i));
      const li = pick(leaves), f = faces[li], [U, V] = f.hinge;
      const hx = norm(sub(V, U)), v = sub(centroid(f.pts), U), perp = sub(v, mul(hx, dot(v, hx)));
      const depth = 2 * Math.hypot(...perp), dir = norm(perp);
      const options = shape.dims.filter(x => Math.abs(x - depth) > 0.2);
      if (!options.length) continue;
      const nd = pick(options);
      const nf = plain(faces);
      nf[li] = { pts: [U, V, add(V, mul(dir, nd)), add(U, mul(dir, nd))], parent: f.parent, bad: true };
      if (!netOverlaps(nf)) return { faces: nf, why: '有一個面的邊長不對，摺起來會對不上。' };
    }
  }
  if (shape.kind === 'prism') {
    if (Math.random() < 0.5) {
      for (let t = 0; t < 200; t++) {
        const k = rnd(n), m = rnd(n);
        if (Math.abs(k - m) < 2) continue;
        const faces = strip(n, shape.h, k, m); if (!faces) continue;
        const iA = faces.findIndex(f => f.src === n), iB = faces.findIndex(f => f.src === n + 1);
        const A = faces[iA], B = faces[iB], pa = faces[A.parent], pb = faces[B.parent];
        const ca = centroid(pa.pts), cb = centroid(pb.pts);
        if (Math.sign(centroid(A.pts)[1] - ca[1]) === Math.sign(centroid(B.pts)[1] - cb[1])) continue;
        const nf = plain(faces);
        nf[iB] = { pts: A.pts.map(p => [p[0] + cb[0] - ca[0], p[1] + cb[1] - ca[1]]), parent: B.parent, bad: true };
        if (!netOverlaps(nf)) return { faces: nf, why: '兩個底面在同一側，摺起來會疊在一起，另一邊沒有底面。' };
      }
    }
    for (let t = 0; t < 200; t++) {
      const m = n + 1, faces = strip(m, shape.h, rnd(m), rnd(m)); if (!faces) continue;
      const nf = plain(faces);
      faces.forEach((f, i) => {
        if (f.src >= m) { const [U, V] = f.hinge; nf[i] = { pts: regularOnEdge(U, V, n, centroid(faces[f.parent].pts)), parent: f.parent, bad: true }; }
      });
      if (!netOverlaps(nf)) return { faces: nf, why: `側面有 ${m} 個長方形，可是底面是${CN_NUM[n]}邊形，數量對不上。` };
    }
  }
  if (shape.kind === 'pyramid') {
    if (Math.random() < 0.5) {
      const S = solidPyramid(n + 1, 1, shape.h);
      for (let t = 0; t < 200; t++) {
        const parent = Array(n + 2).fill(-1); for (let i = 1; i < n + 1; i++) parent[i] = i - 1; parent[n + 1] = rnd(n + 1);
        const fs = unfold(S, parent, 0); if (!fs) continue;
        const out = plain(fs), bi = fs.findIndex(f => f.src === n + 1);
        const [U, V] = fs[bi].hinge;
        out[bi] = { pts: regularOnEdge(U, V, n, centroid(fs[fs[bi].parent].pts)), parent: fs[bi].parent, bad: true };
        if (!netOverlaps(out)) return { faces: out, why: `有 ${n + 1} 個三角形，可是底面是${CN_NUM[n]}邊形，數量對不上。` };
      }
    }
    const faces = validNet(shape, 'star'), drop = 1 + rnd(n);
    const nf = plain(faces).filter((f, i) => i !== drop);
    return { faces: nf, why: `底面是${CN_NUM[n]}邊形，需要 ${n} 個三角形，這裡只有 ${n - 1} 個。` };
  }
  return null;
}

const NAME_POOL = [
  { kind: 'prism', n: 3, h: 1.6 }, { kind: 'prism', n: 5, h: 1.3 }, { kind: 'prism', n: 6, h: 1.2 },
  { kind: 'pyramid', n: 3, h: 0.816 }, { kind: 'pyramid', n: 4, h: 1.0 }, { kind: 'pyramid', n: 5, h: 1.1 }, { kind: 'pyramid', n: 6, h: 1.2 },
];
const OX_POOL = [
  { kind: 'cube' }, { kind: 'cube' }, { kind: 'box', dims: [1, 1, 2] }, { kind: 'box', dims: [1, 2, 3] }, { kind: 'box', dims: [1, 1.5, 2.5] },
  { kind: 'prism', n: 3, h: 1.6 }, { kind: 'prism', n: 5, h: 1.3 }, { kind: 'prism', n: 6, h: 1.2 },
  { kind: 'pyramid', n: 4, h: 1.0 }, { kind: 'pyramid', n: 5, h: 1.1 }, { kind: 'pyramid', n: 6, h: 1.2 },
];

function makeQuestion(type) {
  if (type === 'name') {
    const shape = pick(NAME_POOL);
    const layout = shape.kind === 'prism' ? 'strip' : pick(['star', 'star', 'fan']);
    const faces = validNet(shape, layout);
    return { t: 'name', q: '這是什麼形體的展開圖？', ans: SHAPE_NAME(shape), faces, ok: true };
  }
  const shape = pick(OX_POOL), ok = Math.random() < 0.5;
  const target = SHAPE_NAME(shape);
  const lay = shape.kind === 'prism' ? 'strip' : shape.kind === 'pyramid' ? pick(['star', 'star', 'fan']) : 'random';
  if (ok) return { t: 'ox', q: `這個展開圖能拼成「${target}」嗎？`, ans: true, target, faces: validNet(shape, lay), ok: true };
  const bad = invalidNet(shape);
  return { t: 'ox', q: `這個展開圖能拼成「${target}」嗎？`, ans: false, target, faces: bad.faces, why: bad.why, ok: false };
}

function makeGame() {
  const types = shuffleArr(['name', 'name', 'name', 'name', 'name', 'ox', 'ox', 'ox', 'ox', 'ox']);
  return types.map(makeQuestion).map(roundQ);
}
function shuffleArr(a) { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function roundQ(q) {
  const r = v => Math.round(v * 1000) / 1000;
  q.faces = q.faces.map(f => {
    const o = { pts: f.pts.map(p => [r(p[0]), r(p[1])]), parent: f.parent };
    if (f.hinge) o.hinge = f.hinge.map(p => [r(p[0]), r(p[1])]);
    if (f.angle != null) o.angle = r(f.angle);
    if (f.bad) o.bad = true;
    return o;
  });
  return q;
}

// ---------- 答案判斷與計分 ----------
function normName(s) {
  s = String(s || '').normalize('NFKC').replace(/\s+/g, '');
  s = s.replace(/([0-9]+)/g, d => CN_NUM[+d] || d);
  s = s.replace(/體$/, '').replace(/^正/, '');
  return s;
}
function isCorrect(q, v) {
  if (v == null || v === '') return false;
  if (q.t === 'ox') return v === q.ans;
  return normName(v) === normName(q.ans);
}
function pointsFor(q, a, startAt) {
  if (!a || !isCorrect(q, a.v)) return 0;
  const t = Math.max(0, Math.min(M_ANSWER_MS, (a.at || 0) - startAt));
  if (a.at > startAt + M_ANSWER_MS + 1500) return 0;
  return Math.round(1000 - 500 * t / M_ANSWER_MS);
}
function answerLabel(q, v) {
  if (v == null || v === '') return '未作答';
  if (q.t === 'ox') return v ? '○' : '✕';
  return String(v);
}

// ---------- 繪圖 ----------
function bbox(faces) {
  const xs = faces.flatMap(f => f.pts.map(p => p[0])), ys = faces.flatMap(f => f.pts.map(p => p[1]));
  return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
}
function netSvg(faces, opt) {
  opt = opt || {};
  const b = bbox(faces), pad = Math.max(b.w, b.h) * 0.06;
  const vb = [b.x - pad, b.y - pad, b.w + 2 * pad, b.h + 2 * pad].map(v => +v.toFixed(3)).join(' ');
  const sw = Math.max(b.w, b.h) * 0.012;
  const polys = faces.map((f, i) => `<polygon points="${f.pts.map(p => p.join(',')).join(' ')}" fill="${opt.mark && f.bad ? '#ffa8a8' : FACE_COLORS[i % FACE_COLORS.length]}" stroke="#343a40" stroke-width="${sw}" stroke-linejoin="round"/>`).join('');
  return `<svg viewBox="${vb}" preserveAspectRatio="xMidYMid meet" style="width:100%;height:100%;display:block">${polys}</svg>`;
}

// 3D 摺疊動畫（CSS 3D 巢狀）
function foldAnimation(container, faces, ms) {
  const b = bbox(faces);
  const box = container.getBoundingClientRect();
  const k = Math.min(box.width / (b.w * 1.25), box.height / (b.h * 1.25));
  const W = b.w * k, H = b.h * k;
  const toPx = p => [(p[0] - b.x) * k, (p[1] - b.y) * k];
  container.innerHTML = '';
  container.style.perspective = '1400px';
  const scene = document.createElement('div');
  scene.style.cssText = `position:absolute;left:50%;top:50%;width:${W}px;height:${H}px;margin-left:${-W / 2}px;margin-top:${-H / 2}px;transform-style:preserve-3d;transform-origin:50% 50%;`;
  container.appendChild(scene);
  const els = [];
  faces.forEach((f, i) => {
    const el = document.createElement('div');
    el.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${H}px;transform-style:preserve-3d;transform-origin:0 0;pointer-events:none;`;
    const pts = f.pts.map(toPx).map(p => p.join(',')).join(' ');
    el.innerHTML = `<svg width="${W}" height="${H}" style="position:absolute;left:0;top:0;overflow:visible"><polygon points="${pts}" fill="${FACE_COLORS[i % FACE_COLORS.length]}" fill-opacity="0.9" stroke="#343a40" stroke-width="2" stroke-linejoin="round"/></svg>`;
    els.push(el);
  });
  faces.forEach((f, i) => { (f.parent >= 0 ? els[f.parent] : scene).appendChild(els[i]); });
  const info = faces.map((f, i) => {
    if (f.parent < 0) return null;
    const U = toPx(f.hinge[0]), V = toPx(f.hinge[1]);
    const d = norm([V[0] - U[0], V[1] - U[1], 0]);
    const c = toPx(centroid(f.pts));
    const m = new DOMMatrix().translate(U[0], U[1]).rotateAxisAngle(d[0], d[1], 0, 10).translate(-U[0], -U[1]);
    const z = m.transformPoint(new DOMPoint(c[0], c[1], 0)).z;
    return { U, d, s: z > 0 ? 1 : -1, angle: f.angle };
  });
  let start = null, raf;
  const step = ts => {
    if (!start) start = ts;
    const t = Math.min(1, (ts - start) / ms), e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    info.forEach((x, i) => { if (!x) return; els[i].style.transform = `translate(${x.U[0]}px,${x.U[1]}px) rotate3d(${x.d[0]},${x.d[1]},0,${x.s * x.angle * e}deg) translate(${-x.U[0]}px,${-x.U[1]}px)`; });
    const spin = Math.max(0, (ts - start - ms) / 60);
    scene.style.transform = `rotateX(${60 * e}deg) rotateZ(${-25 * e + spin}deg) scale(${1 + 0.35 * e})`;
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  return () => cancelAnimationFrame(raf);
}
