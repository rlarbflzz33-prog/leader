'use strict';

/* =====================================================================
   1. 상태
   ===================================================================== */
const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const screen = $('game'), front = screen.getContext('2d'), back = $('back').getContext('2d'), wallCtx = $('posters').getContext('2d');
let ctx = front; // 배경은 back, 캐릭터는 front, 그 사이에 원본 화질 포스터 층이 있다
const put = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };

let vw = 480, vh = 270, scale = 4, ground = 200, cam = 0, camY = 0, time = 0, shake = 0;
let mode = 'title'; // title → play → advance → ending
let scene = CITY, wipe = null, near = null, advance = 0;
const hero = { x: 60, y: 0, vx: 0, vy: 0, dir: 1, floor: true, jumps: 0, walk: 0, goal: null, throwing: 0, land: 0, job: '초보자', look: 'beginner', level: 1, exp: 0 };
const total = { kills: 0, meso: 0, start: 0, seconds: 0 };
const keys = {};
let shots = [], sparks = [], drops = [];

const cityStations = [
  { id: 'profile', label: '수배서', menu: '프로필', x: 180, y: 0, head: 100, npc: 'officer' },
  { id: 'food', label: '초밥 포장마차', menu: '초밥', x: 810, y: 48, head: 112, npc: 'chef' },
  { id: 'idol', label: '레코드 가게', menu: '엔믹스', x: 1270, y: 0, head: 92, npc: 'sullyoon' },
  { id: 'belief', label: '신념의 비석', menu: '신념', x: 1452, y: 0, head: 100 },
  { id: 'band', label: '컨테이너 버스킹', menu: '루시', x: 1740, y: 72, head: 82, npc: 'sangyeop' },
  { id: 'skill', label: '비급서 서점', menu: '관심사', x: 1990, y: 48, head: 82, npc: 'sage' },
  { id: 'hobby', label: '잠긴 철문', menu: '취미', x: 2490, y: 0, head: 152 }
];
const hideStations = [
  { id: 'exit', label: '커닝시티로', x: 34, y: 0, head: 84 },
  { id: 'lord', label: '다크로드', x: 622, y: 0, head: 208 }
];
CITY.stations = cityStations; HIDEOUT.stations = hideStations; SECRET.stations = [{ id: 'up', label: '옥상으로', x: 40, y: 0, head: 84 }];

// 숨어 있는 수배범 PYO: 두 번 달아나고 세 번째에 붙잡힌다.
const pyo = { n: 0, found: false, spots: [[1096, 60], [455, 88], [128, 0]], img: Object.assign(new Image(), { src: 'images/pyo-small.png' }), face: Object.assign(new Image(), { src: 'images/pyo.png' }) };
const pyoNear = () => { const [x, y] = pyo.spots[pyo.n]; return scene === SECRET && Math.abs(x - hero.x) < 36 && Math.abs(y - hero.y) < 14; };
const onTank = () => scene === CITY && hero.floor && hero.y === 234;
function chase() {
  const [x, y] = pyo.spots[pyo.n];
  if (pyo.n < 2) { burst(x, y + 30, ['#cfd3e0', '#8d92a8', '#fff'], 46, 220); pyo.n++; beep(900, 200, .25); toast(['펑! 연기만 남았다. 왼쪽 선반 위에서 발소리가 들린다.', '또 놓쳤다! 등잔 밑이 어둡다던데…'][pyo.n - 1]); return; }
  if (!pyo.found) { pyo.found = true; addExp(200); total.meso += 500; drawHud(); banner('수배범 PYO 발견!', '진짜 편도영을 찾아냈습니다'); fanfare(); }
  reveal('profile', () => speech('pyo', '여기까지 찾아오다니, 졌다! 그래, 내가 바로 수배범 PYO, 편도영이야.'));
}

const state = {}; // 퀘스트 진행: new → on → ready → done
Object.keys(QUESTS).forEach((id) => { state[id] = { step: 'new', n: 0 }; });
const seen = new Set();
let unlocked = false;

const clues = [
  { color: '#ff5f6d', name: '빨간색', x: 598, y: 160 }, { color: '#ffd84a', name: '노란색', x: 1063, y: 94 },
  { color: '#5fe08a', name: '초록색', x: 1855, y: 138 }, { color: '#5cc8ff', name: '파란색', x: 2221, y: 158 }
].map((c) => ({ ...c, digit: Math.floor(Math.random() * 10), got: false }));
const finds = [
  { quest: 'idol', icon: 'record', x: 684, y: 92 }, { quest: 'idol', icon: 'record', x: 1355, y: 0 }, { quest: 'idol', icon: 'record', x: 2324, y: 90 },
  { quest: 'belief', icon: 'shard', x: 336, y: 0 }, { quest: 'belief', icon: 'shard', x: 1190, y: 0 }, { quest: 'belief', icon: 'shard', x: 2140, y: 24 }
];
const mobs = CITY.mobs.map(([a, b, y], i) => ({ a, b, floor: y, x: (a + b) / 2, y, vx: 0, vy: 0, dir: i % 2 ? 1 : -1, step: 'rest', t: .3 + i * .17, hp: 2, tail: null }));

/* =====================================================================
   2. 소리
   ===================================================================== */
let audio = null, soundOn = true;
function beep(from, to, len, wait) {
  if (!soundOn || !audio) return;
  const o = audio.createOscillator(), v = audio.createGain(), t = audio.currentTime + (wait || 0);
  o.type = 'square'; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  v.gain.setValueAtTime(.04, t); v.gain.exponentialRampToValueAtTime(.001, t + len);
  o.connect(v).connect(audio.destination); o.start(t); o.stop(t + len);
}
const fanfare = () => [523, 659, 784, 1047].forEach((f, i) => beep(f, f, .18, i * .11));

/* =====================================================================
   3. 게임 규칙
   ===================================================================== */
/* ---------- 포스터 배치: 벽마다 [맵, 왼쪽, 오른쪽, 아래 높이, 최대 높이, 장르] ---------- */
const WALLS = [
  [CITY, 756, 874, 200, 50, 'h'], [CITY, 1595, 1682, 226, 46, 'h'], [CITY, 2440, 2592, 267, 54, 'h'], [CITY, 1154, 1222, 68, 42, 'h'], [CITY, 1590, 1714, 82, 44, 'h'], [CITY, 2408, 2448, 26, 58, 'h'], [CITY, 2572, 2622, 26, 58, 'h'],
  [CITY, 32, 88, 14, 46], [CITY, 263, 300, 14, 46], [CITY, 1318, 1412, 14, 44], [CITY, 2138, 2174, 18, 44], [CITY, 426, 894, 4, 38], [CITY, 1884, 2098, 4, 38], [SECRET, 56, 1172, 136, 70, 'h']
];
const papers = []; // { map, x, y, w, h, img }
function pastePosters() {
  const load = (n) => new Promise((ok) => { const img = new Image(); img.onload = () => ok(img); img.onerror = () => ok(null); img.src = `images/posters/${n}.jpg`; });
  return Promise.all([HORROR, OTHERS].map((l) => Promise.all(l.map(load)))).then((sets) => {
    const [scary, other] = sets.map((l) => l.filter(Boolean)); let a = 0, b = 0; if (!scary.length || !other.length) return;
    WALLS.forEach(([map, x1, x2, y, max, kind]) => {
      const row = []; let x = x1; if (map === SECRET) { const used = new Set(papers.map((p) => p.img)); scary.unshift(...[...other, ...scary].filter((i) => !used.has(i))); a = 0; } // 아직 안 붙인 포스터부터
      for (;;) { const horror = kind === 'h' || row.length % 4 === 3, img = horror ? scary[a % scary.length] : other[b % other.length], k = img.width / img.height, h = Math.min(max, (x2 - x1) / k), w = h * k; if (x + w > x2 + .5) break; if (horror) a++; else b++; row.push({ map, x, y: y + (max - h) / 2, w, h, img }); x += w + (map === SECRET ? 14 : 6); }
      const end = row[row.length - 1], gap = end ? (x2 - end.x - end.w) / 2 : 0; row.forEach((p) => { p.x += gap; papers.push(p); });
    });
  });
}
function drawPosters(cx, g) { // 화면 원래 해상도로 그려서 도트로 깨지지 않는다
  const c = $('posters'), kx = c.width / vw, ky = c.height / vh; wallCtx.clearRect(0, 0, c.width, c.height); wallCtx.imageSmoothingEnabled = true; wallCtx.imageSmoothingQuality = 'high';
  const box = (color, x, y, w, h) => { wallCtx.fillStyle = color; wallCtx.fillRect(x * kx, y * ky, w * kx, h * ky); };
  papers.forEach((p) => { const x = p.x - cx, y = g - p.y - p.h; if (p.map !== scene || x > vw || x + p.w < 0) return; box('#0008', x + 1, y + 1.5, p.w, p.h); box('#ece6d6', x - .7, y - .7, p.w + 1.4, p.h + 1.4); wallCtx.drawImage(p.img, x * kx, y * ky, p.w * kx, p.h * ky); });
  if (scene === CITY && pyo.face.naturalWidth) WANTED.forEach((x) => { if (x - cx > vw || x - cx < -60) return; const f = pyo.face, w = f.naturalWidth; wallCtx.drawImage(f, 0, 0, w, w * .95, (x + 7 - cx) * kx, (g - 53) * ky, 40 * kx, 38 * ky); });
}

function resize() {
  const w = innerWidth, h = innerHeight, bar = $('hud').offsetHeight || 60;
  scale = Math.max(1, Math.min(6, Math.floor(Math.min(h / 270, w / 210) * 2) / 2));
  vw = Math.ceil(w / scale); vh = Math.ceil(h / scale);
  [screen, $('back')].forEach((c) => { c.width = vw; c.height = vh; c.getContext('2d').imageSmoothingEnabled = false; }); const dpr = Math.min(2, devicePixelRatio || 1); $('posters').width = Math.round(w * dpr); $('posters').height = Math.round(h * dpr);
  const pad = getComputedStyle($('pad')).display === 'none' || h < 520 ? 0 : 60;
  ground = vh - Math.ceil((bar + pad) / scale) - (h < 520 ? 14 : 40);
  placeMap();
}
const floorAt = (x, limit) => scene.floors.reduce((best, f) => (x >= f.x - 4 && x < f.x + f.w + 4 && f.y <= limit && f.y > best ? f.y : best), 0);

function burst(x, y, colors, n, power) {
  for (let i = 0; i < n; i++) sparks.push({ x, y, vx: (Math.random() - .5) * (power || 150), vy: 40 + Math.random() * (power || 130), life: .4 + Math.random() * .3, color: colors[i % colors.length] });
}
const pop = (text, x, y, color) => sparks.push({ x, y, vx: 0, vy: 46, life: 1, text, color: color || '#ffb02e' });

function jump() {
  if (mode !== 'play' || wipe) return;
  if (hero.floor) { hero.vy = 355; hero.floor = false; hero.jumps = 1; burst(hero.x, hero.y + 2, ['#e6cfa8', '#fff'], 5, 70); beep(420, 620, .09); }
  else if (hero.jumps < 2) { hero.jumps = 2; hero.vy = 285; hero.vx = hero.dir * 250; burst(hero.x, hero.y + 20, ['#fff', '#9fe8ff', '#ffe58a'], 14); beep(620, 1100, .1); }
}
function throwStar() {
  if (mode !== 'play' || wipe || hero.throwing > 0) return;
  hero.throwing = .27; shots.push({ x: hero.x + hero.dir * 16, y: hero.y + 24, dir: hero.dir, life: .55 }); beep(900, 300, .06);
}
// 이스터 에그: 공중전화에 세 번 말을 걸면 키위새가 따라온다.
const egg = { calls: 0, on: false, x: 0, y: 0, walk: 0, dir: 1 };
const atBooth = () => scene === CITY && hero.y === 0 && Math.abs(hero.x - 324) < 30;
function phone() {
  if (egg.on) { toast('전화기에서 삐약 소리가 들린다. 키위가 옆에서 대답한다.'); return; }
  egg.calls++; [0, .16, .32].forEach((t) => beep(950, 950, .09, t));
  if (egg.calls < 3) { toast(['뚜루루… 아무도 받지 않는다.', '뚜루루… 수화기 너머로 "삐약?" 소리가 들린다!'][egg.calls - 1]); return; }
  egg.on = true; egg.x = 350; egg.y = 0; burst(346, 14, ['#8fd14a', '#c8f08a', '#fff'], 40, 240); banner('이스터 에그 발견!', '키위새가 전화를 받고 달려왔습니다'); fanfare();
}
function moveKiwi(dt) {
  if (!egg.on) return; const goal = hero.x - hero.dir * 34, d = goal - egg.x;
  if (Math.abs(d) > 420) { egg.x = goal; egg.y = hero.y; }
  const go = Math.abs(d) > 5; if (go) { egg.dir = Math.sign(d); egg.x += egg.dir * Math.min(Math.abs(d), Math.max(60, Math.abs(d) * 3.2) * dt); egg.walk += dt * 10; } else { egg.dir = hero.dir; egg.walk = 0; }
  const f = floorAt(egg.x, Math.max(egg.y, hero.y) + 13); egg.y += Math.max(-300 * dt, Math.min(260 * dt, f - egg.y));
}
function talk() {
  if (mode !== 'play' || wipe) return;
  if (!near && atBooth()) { phone(); return; }
  if (scene === SECRET && pyoNear()) { chase(); return; }
  if (onTank()) { travel(SECRET, 74); return; }
  if (near) openStation(near.id); else toast('느낌표가 있는 곳 가까이에서 말을 걸 수 있어요');
}
function addExp(n) {
  hero.exp += n;
  while (hero.exp >= hero.level * 60) { hero.exp -= hero.level * 60; hero.level++; pop('LEVEL UP!', hero.x, hero.y + 84, '#ffe65c'); burst(hero.x, hero.y + 30, ['#ffe65c', '#fff'], 26, 220); beep(520, 1500, .3); }
  drawHud();
}

/* ---------- 퀘스트 ---------- */
function accept(id) {
  state[id].step = 'on'; $('win').close(); banner('퀘스트 수락', QUESTS[id].title); beep(500, 900, .15); drawQuests();
}
function progress(id, n) {
  const s = state[id]; if (s.step !== 'on') return;
  s.n = Math.min(QUESTS[id].need, s.n + (n || 1));
  if (s.n >= QUESTS[id].need) { s.step = 'ready'; banner('목표 달성', '의뢰인에게 돌아가세요'); fanfare(); }
  drawQuests();
}
function finish(id) { state[id].step = 'done'; total.meso += 100; addExp(80); drawQuests(); fanfare(); }

function killed(m) {
  total.kills++; m.step = 'dead'; m.t = 4.5; shake = .12; beep(260, 80, .14);
  burst(m.x, m.y + 18, ['#8ed3f4', '#2f8bd3', '#fff'], 20, 190); addExp(26);
  Object.keys(QUESTS).forEach((id) => { if (QUESTS[id].type === 'kill') progress(id); });
  toss('meso', m.x, m.y, null);
  // 받아 둔 수집 퀘스트가 있으면 필요한 물건을 떨어뜨린다.
  const want = Object.keys(QUESTS).filter((id) => QUESTS[id].type === 'drop' && state[id].step === 'on' && state[id].n + drops.filter((d) => d.quest === id).length < QUESTS[id].need);
  want.forEach((id) => { const k = state[id].n + drops.filter((d) => d.quest === id).length; toss(id === 'food' ? ['salmon', 'tuna', 'shrimp'][k] : 'page', m.x, m.y, id); });
}
function toss(icon, x, y, quest) { drops.push({ icon, x, y: y + 16, floor: y, vx: (quest ? 1 : -1) * (20 + Math.random() * 25), vy: 190, quest, age: 0 }); }

function moveMob(m, dt) {
  m.t -= dt;
  if (m.step === 'dead') { if (m.t <= 0) { m.step = 'rest'; m.t = .5; m.hp = 2; m.x = (m.a + m.b) / 2; m.y = m.floor; m.tail = null; } return; }
  if (m.step === 'rest' && m.t <= 0) { m.step = 'crouch'; m.t = .16; }
  else if (m.step === 'crouch' && m.t <= 0) { m.step = 'air'; m.vy = 165; if (m.x < m.a + 24) m.dir = 1; else if (m.x > m.b - 24) m.dir = -1; else if (Math.random() < .2) m.dir *= -1; m.vx = m.dir * 62; }
  else if (m.step === 'air') {
    m.vy -= 1000 * dt; m.y += m.vy * dt; m.x = Math.max(m.a, Math.min(m.b, m.x + m.vx * dt));
    if (m.y <= m.floor) { m.y = m.floor; m.step = 'land'; m.t = .13; }
  } else if (m.step === 'land' && m.t <= 0) { m.step = 'rest'; m.t = .25 + Math.random() * .75; }
  else if (m.step === 'hurt') { m.x = Math.max(m.a, Math.min(m.b, m.x + m.vx * dt)); m.vx *= Math.max(0, 1 - 10 * dt); m.y = Math.max(m.floor, m.y - 200 * dt); if (m.t <= 0) { m.step = 'rest'; m.t = .3; } }
}
const mobShape = (m) => m.step === 'crouch' ? 3 : m.step === 'land' ? (m.t > .06 ? 3 : 2) : m.step === 'air' ? (Math.abs(m.vy) > 70 ? 4 : 0) : Math.floor(time * 2.5 + m.a) % 2;

function update(dt) {
  total.seconds += dt;
  const input = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  let move = input;
  if (input) hero.goal = null;
  else if (hero.goal) {
    const d = hero.goal.x - hero.x;
    if (Math.abs(d) < 5) { const go = hero.goal; hero.goal = null; if (go.station) openStation(go.station.id); }
    else move = Math.sign(d);
  }
  if (move) hero.dir = move;
  if (hero.floor) hero.vx = move * 145; else hero.vx += (move * 145 - hero.vx) * Math.min(1, dt * 4);
  hero.walk = move && hero.floor ? hero.walk + dt * 10 : 0;
  hero.throwing -= dt; hero.land -= dt;
  hero.x = Math.max(22, Math.min(scene.W - 22, hero.x + hero.vx * dt));

  // 계단은 걸어서 오르내리고, 발판은 아래에서 위로 통과한다.
  if (keys.down && onTank()) { travel(SECRET, 74); return; }
  if (keys.down && hero.floor && hero.y > 0) { const under = floorAt(hero.x, hero.y - 15); hero.floor = false; hero.vy = -30; hero.y = Math.max(under, hero.y - 15); }
  if (hero.floor) {
    const f = floorAt(hero.x, hero.y + 13);
    if (hero.y - f <= 13) hero.y = f; else { hero.floor = false; hero.vy = 0; hero.jumps = 1; }
  } else {
    const before = hero.y;
    hero.vy -= 1100 * dt; hero.y += hero.vy * dt;
    const f = floorAt(hero.x, before + .01);
    if (hero.vy <= 0 && hero.y <= f) { if (hero.vy < -240) { burst(hero.x, f + 2, ['#e6cfa8', '#fff'], 6, 80); hero.land = .1; } hero.y = f; hero.vy = 0; hero.floor = true; hero.jumps = 0; }
  }

  near = scene.stations.find((s) => (s.id === 'lord' ? Math.abs(s.x - hero.x) < 92 : Math.abs(s.x - hero.x) < 40 && Math.abs(s.y - hero.y) < 14)) || null; // 다크로드는 아래에서도 발판 위에서도 대화

  if (scene === CITY) {
    clues.forEach((c) => {
      if (c.got || Math.abs(c.x - hero.x) > 22 || c.y < hero.y - 6 || c.y > hero.y + 74) return;
      c.got = true; burst(c.x, c.y, [c.color, '#fff'], 18); beep(660, 1320, .2); drawQuests();
      toast(`탈출 단서 발견! ${c.name} 숫자는 ${c.digit}`);
    });
    finds.forEach((f) => {
      if (f.got || state[f.quest].step !== 'on' || Math.abs(f.x - hero.x) > 18 || Math.abs(f.y - hero.y) > 30) return;
      f.got = true; burst(f.x, f.y + 10, ['#fff', '#ffe65c'], 14); beep(700, 1200, .12); pop(QUESTS[f.quest].item + ' 획득', f.x, f.y + 70, '#fff'); progress(f.quest);
    });
    mobs.forEach((m) => moveMob(m, dt));
  }

  moveKiwi(dt);

  shots.forEach((s) => {
    s.x += s.dir * 360 * dt; s.life -= dt;
    const m = scene === CITY && mobs.find((k) => k.step !== 'dead' && Math.abs(k.x - s.x) < 24 && s.y > k.y - 4 && s.y < k.y + 42);
    if (!m) return;
    s.life = 0; m.hp--; pop(String(1000 + Math.floor(Math.random() * 8999)), m.x, m.y + 50);
    if (m.hp <= 0) killed(m); else { m.step = 'hurt'; m.t = .35; m.vx = s.dir * 110; beep(300, 180, .08); burst(s.x, s.y, ['#fff', '#8ed3f4'], 6); }
  });
  shots = shots.filter((s) => s.life > 0);

  drops.forEach((d) => {
    d.age += dt;
    if (d.y > d.floor || d.vy > 0) { d.vy -= 700 * dt; d.y += d.vy * dt; d.x += d.vx * dt; if (d.y <= d.floor) { d.y = d.floor; d.vy = 0; } }
    if (d.age > .45 && Math.abs(d.x - hero.x) < 20 && Math.abs(d.y - hero.y) < 34) {
      d.taken = true; beep(880, 1320, .07);
      if (d.quest) { pop(QUESTS[d.quest].item + ' 획득', hero.x, hero.y + 78, '#fff'); progress(d.quest); }
      else { const n = 10 + Math.floor(Math.random() * 40); total.meso += n; pop('+' + n + ' 메소', hero.x, hero.y + 78, '#ffe65c'); drawHud(); }
    }
  });
  drops = drops.filter((d) => !d.taken && (d.quest || d.age < 25));
}

function always(dt) { // 창이 열려 있어도 움직이는 것들
  time += dt; shake = Math.max(0, shake - dt);
  sparks.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; if (!p.text) p.vy -= 420 * dt; p.life -= dt; });
  sparks = sparks.filter((p) => p.life > 0);
  if (mode === 'title') { mobs.forEach((m) => moveMob(m, dt)); cam = calm ? 0 : (Math.sin(time * .07 - 1.57) + 1) / 2 * (CITY.W - vw); return; }
  const want = scene.W <= vw ? (scene.W - vw) / 2 : Math.max(0, Math.min(scene.W - vw, hero.x - vw / 2 + hero.dir * 20));
  cam += (want - cam) * Math.min(1, dt * 6);
  camY += (Math.max(0, hero.y + 120 - ground) - camY) * Math.min(1, dt * 6);
  if (mode === 'advance') {
    advance += dt;
    if (!calm && Math.random() < dt * 60) sparks.push({ x: hero.x + (Math.random() - .5) * 70, y: Math.random() * 20, vx: 0, vy: 190, life: .8, color: ['#ffe65c', '#fff', '#c99bff', '#7fe0ff'][Math.floor(Math.random() * 4)] });
    if (advance > 1.5 && hero.job !== '도적') { hero.job = '도적'; hero.look = 'thief'; shake = .3; burst(hero.x, hero.y + 34, ['#ffe65c', '#fff', '#c99bff'], 70, 330); banner('그믐밤 세트 장착!', '무기: 초승달 아대 새벽별'); pop('도적으로 전직!', hero.x, hero.y + 88, '#ffe65c'); fanfare(); drawHud(); }
    if (advance > 3.6) showEnding();
  }
}

function travel(to, x, y) { // 도트 블록이 화면을 덮었다가 걷힌다
  hero.goal = null; Object.keys(keys).forEach((k) => { keys[k] = false; });
  wipe = { t: 0, mid() { scene = to; hero.x = x; hero.y = y || 0; hero.vy = 0; hero.vx = 0; hero.floor = true; hero.dir = 1; shots = []; near = null; egg.x = x - 30; egg.y = hero.y; cam = Math.max(0, Math.min(Math.max(0, to.W - vw), x - vw / 2)); camY = 0; $('map-name').textContent = to.name; banner(to.name, to.sub); if (to === SECRET && !pyo.found) setTimeout(() => toast('어둠 속에 누군가 숨어 있다. 가까이 가서 ↑로 붙잡자'), 2000); if (to === HIDEOUT) setTimeout(() => toast('다크로드 아래에서도, 옆 발판 위에서도 말을 걸 수 있어요'), 2000); } };
}

/* =====================================================================
   4. 화면 그리기
   ===================================================================== */
function flipDraw(img, sx, sw, h, x, y, flip) {
  ctx.save(); ctx.translate(Math.round(x), Math.round(y)); if (flip) ctx.scale(-1, 1);
  ctx.drawImage(img, sx, 0, sw, h, -Math.round(sw / 2), 0, sw, h); ctx.restore();
}
function label(s, x, y, color, back) {
  ctx.font = BOLD; ctx.textAlign = 'center';
  const w = Math.ceil(ctx.measureText(s).width) + 8;
  put(back || '#17121ce0', Math.round(x - w / 2), y - 13, w, 18); ctx.fillStyle = color; ctx.fillText(s, Math.round(x), y);
}
function outText(s, x, y, color) {
  ctx.font = BOLD; ctx.textAlign = 'center'; ctx.fillStyle = INK;
  [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => ctx.fillText(s, x + a, y + b)); ctx.fillStyle = color; ctx.fillText(s, x, y);
}

function drawSky(g) {
  const bands = ['#2f4a63', '#456579', '#648490', '#8ba59f', '#bcc3a4', '#e6d7a2', '#f3d490'], n = bands.length;
  bands.forEach((c, i) => put(c, 0, Math.floor(g * i / n), vw, Math.ceil(g / n) + 1));
  for (let i = 1; i < n; i++) { const y = Math.floor(g * i / n); ctx.fillStyle = bands[i]; for (let x = 0; x < vw; x += 4) { ctx.fillRect(x, y - 2, 2, 2); ctx.fillRect(x + 2, y - 5, 1, 1); } }
  const sx = Math.round(vw * .7 - cam * .02), sy = Math.round(g * .5); disc(put, '#ffe9ac', sx, sy, 20, 20); disc(put, '#fff6d0', sx, sy, 15, 15);
  for (let i = 0; i < 6; i++) { // 구름
    const w = 46 + i * 9 % 30, x = Math.round(((i * 137 + time * (calm ? 0 : 4 + i % 3 * 2) - cam * .06) % (vw + 160) + vw + 160) % (vw + 160) - 90), y = Math.round(g * (.1 + (i * 37 % 40) / 100));
    [['#9fb3b0', 3], ['#dfe3cf', 0]].forEach(([c, d]) => { put(c, x, y + d, w, 6); put(c, x + 8, y - 5 + d, w - 24, 6); put(c, x + 16, y - 9 + d, w * .35 | 0, 5); });
  }
  const tile = (img, k, y) => { for (let x = -Math.round(cam * k) % img.width; x < vw; x += img.width) ctx.drawImage(img, x, y); };
  tile(farSky, .15, g - 262);
  tile(midSky, .4, g - 340);
  for (let base = -Math.round(cam * .4) % 900; base < vw; base += 900) [[0, 270, 14, 28], [430, 290, 52, 446]].forEach(([a, w, y, hook], i) => { // 크레인
    const top = g - 340 + y, x0 = base + a; if (x0 > vw || x0 + w < 0) return;
    put('#4c2a18', x0, top, w, 12); put('#b8703f', x0, top + 1, w, 2); put('#b8703f', x0, top + 9, w, 2); for (let q = 0; q < w; q += 12) line(put, '#9a5a34', x0 + q, top + (q / 12 % 2 ? 2 : 9), x0 + q + 11, top + (q / 12 % 2 ? 9 : 2)); put('#8b9a98', x0 - 6, top - 3, 18, 18);
    const s = calm ? 0 : Math.sin(time * .9 + i * 2) * 7, hx = base + hook; line(put, '#2c2c30', hx, top + 12, Math.round(hx + s), top + 70); const ex = Math.round(hx + s); put('#d5b13a', ex - 4, top + 70, 9, 7); put('#2c2c30', ex, top + 77, 2, 5); put('#2c2c30', ex - 4, top + 81, 6, 2);
  });
}

function drawMob(m, cx, g) {
  if (m.step === 'dead') { const age = 4.5 - m.t; if (age < .3) { ctx.globalAlpha = 1 - age / .3; flipDraw(SPR.bub[3], 0, BUB_W, BUB_H, m.x - cx, g - m.y - BUB_BASE, m.dir > 0); ctx.globalAlpha = 1; } return; }
  const x = Math.round(m.x - cx), y = Math.round(g - m.y); if (x < -60 || x > vw + 60) return;
  const shape = mobShape(m), q = [0, .05, .14, .24, -.12][shape], side = m.dir > 0 ? -1 : 1;
  ctx.fillStyle = '#00000045'; ctx.fillRect(x - 20, Math.round(g - m.floor) - 1, 40, 3);
  // 구슬 더듬이는 몸보다 한 박자 늦게 따라온다.
  const tip = [x + side * (4 - q * 2), y - 41 * (1 - q)], goal = [tip[0] + side * 32 + cam - Math.sign(m.vx || 0) * (m.step === 'air' ? 5 : 0), Math.min(-6, -(20 - q * 18) + (m.step === 'air' ? m.vy * .05 : 0)) - m.floor * 0];
  if (!m.tail || Math.abs(m.tail[0] - goal[0]) > 80) m.tail = goal.slice();
  if (!$('win').open) { m.tail[0] += (goal[0] - m.tail[0]) * .2; m.tail[1] += (goal[1] - m.tail[1]) * .2; }
  const bx = m.tail[0] - cam, by = Math.min(g - m.floor - 6, y + m.tail[1]);
  for (let i = 0; i <= 26; i++) { const t = i / 26, u = 1 - t, c1 = [tip[0] + side * 14, tip[1] - 15], c2 = [bx - side * 3, tip[1] - 10]; put(INK, Math.round(u * u * u * tip[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * bx), Math.round(u * u * u * tip[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * by), 1, 1); }
  flipDraw(m.step === 'hurt' ? SPR.bubHurt : SPR.bub[shape], 0, BUB_W, BUB_H, x, y - BUB_BASE + 1, m.dir > 0);
  ctx.drawImage(SPR.pearl, Math.round(bx) - 6, Math.round(by) - 6);
  if (m.hp === 1) { put(INK, x - 14, y - 52, 28, 5); put('#e8432e', x - 13, y - 51, 13, 3); }
}

function drawCityLife(cx, g) { // 배경에서 계속 움직이는 것들
  [[583, 78], [1701, 168], [1731, 116], [2537, 166]].forEach(([x, y], i) => { const a = calm ? 0 : Math.floor(time * 12 + i) % 4; const X = x - cx, Y = g - y; disc(put, '#8b979a', X, Y, 6, 6); if (a % 2) { put('#2f383d', X - 1, Y - 6, 2, 12); put('#2f383d', X - 6, Y - 1, 12, 2); } else { line(put, '#2f383d', X - 4, Y - 4, X + 3, Y + 3, 2); line(put, '#2f383d', X + 3, Y - 4, X - 4, Y + 3, 2); } });
  [620, 662, 704, 2440, 2560].forEach((x, i) => { const X = x - cx, Y = g + 21; if (X < -20 || X > vw + 20) return; put('#9fd6e6', X - 8, Y + 4, 16, vh); for (let k = 0; k < 4; k++) { const o = calm ? k * 14 : Math.floor(time * 60 + k * 17 + i * 5) % 60; put('#e9fbff', X - 7 + k * 4, Y + 4 + o, 2, 9); } });
  if (calm) return;
  for (let i = 0; i < 5; i++) { const t = (time * .5 + i / 5) % 1; put(`rgba(255,255,255,${(.6 * (1 - t)).toFixed(2)})`, Math.round(766 - cx + Math.sin(t * 6 + i) * 5), Math.round(g - 86 - t * 40), 4, 4); }
  for (let i = 0; i < 4; i++) { const t = (time * .35 + i / 4) % 1; put(`rgba(240,240,230,${(.5 * (1 - t)).toFixed(2)})`, Math.round(1712 - cx + Math.sin(t * 5 + i) * 7), Math.round(g - 236 - t * 50), 6, 5); }
  const loud = nowPlaying ? 2 : 1;
  [[1270, 66, '#ff5fae'], [1788, 100, '#ffe58a']].forEach(([x, y, c], k) => { for (let i = 0; i < 2 * loud; i++) { const t = (time * .45 + i / (2 * loud) + k / 3) % 1; ctx.globalAlpha = 1 - t; outText('♪', Math.round(x + 22 - cx + Math.sin(t * 7) * 8), Math.round(g - y - t * 44), c); } ctx.globalAlpha = 1; });
  for (let i = 0; i < 7; i++) { const h = 4 + Math.floor(Math.abs(Math.sin(time * 5 + i * 1.3)) * 14); put('#ff8ac4', 1236 + i * 10 - cx, g - 34 - h, 7, h); }
}

function drawHideLife(cx, g) {
  const flick = calm || Math.sin(time * 9) + Math.sin(time * 23) > -1.5; outText('Fusion Bar', 192 - cx, g - 124, flick ? '#ff5a48' : '#7a2d2a'); if (flick) { put('#7fd8ff', 160 - cx, g - 118, 64, 1); }
  [300, 400, 520, 660].forEach((x, i) => { // 흔들리는 전등
    const s = calm ? 0 : Math.round(Math.sin(time * 1.3 + i) * 3), X = x - cx + s; line(put, INK, x - cx, g - 200, X, g - 168);
    ctx.fillStyle = '#ffe9a024'; ctx.beginPath(); ctx.moveTo(X - 9, g - 160); ctx.lineTo(X + 9, g - 160); ctx.lineTo(X + 44, g); ctx.lineTo(X - 44, g); ctx.fill();
    poly(put, '#4a4a4c', [[X - 14, g - 160], [X - 5, g - 170], [X + 6, g - 170], [X + 15, g - 160]]); put('#fff3c0', X - 5, g - 160, 11, 4);
  });
  const p = calm ? 0 : Math.round(Math.sin(time * 1.7) * 4), px = 470 - cx; line(put, '#8c8c88', px, g - 200, px + p, g - 92); put(INK, px + p - 10, g - 92, 21, 44); put('#4a4c50', px + p - 9, g - 91, 19, 42); put('#e7e4d8', px + p - 9, g - 78, 19, 14); put('#7a7d80', px + p - 7, g - 90, 3, 40);
  const a = Math.floor(time * 10) % 2, fx = 734 - cx, fy = g - 82; if (a) { put('#a9a79c', fx - 2, fy - 16, 5, 32); put('#a9a79c', fx - 16, fy - 2, 32, 5); } else { line(put, '#a9a79c', fx - 11, fy - 11, fx + 9, fy + 9, 4); line(put, '#a9a79c', fx + 9, fy - 11, fx - 11, fy + 9, 4); }
  // 다크로드: 밧줄에 매달려 천천히 흔들린다. 아래로 갈수록 더 많이 움직인다.
  const X = 622 - cx, sway = calm ? 0 : Math.sin(time * 1.4) * 5; line(put, '#8a5a2c', X, g - 206, X, g - 192, 2);
  for (let y = 0; y < 140; y += 5) ctx.drawImage(SPR.lord, 0, y, 134, 5, Math.round(X - 67 + sway * (y / 140)), g - 196 + y, 134, 5);
}

// 재질을 비추는 불빛: 초롱, 네온, 문 등, 전등, 날아가는 표창, 전직 빛기둥
function lamps() {
  const L = [], add = (x, y, r, c, z) => L.push({ x, y: DEEP - y, r, c, z }), pulse = (k, i) => calm ? k : k * (.88 + Math.sin(time * 7 + i * 2) * .08 + Math.sin(time * 17 + i) * .04);
  if (scene === SECRET) { add(hero.x, hero.y + 44, 190, [pulse(2.3, 1), pulse(1.7, 1), .9], 40); add(705, 86, 60, [.5, .9, .8]); }
  else if (scene === CITY) {
    [754, 868].forEach((x, i) => add(x, 112, 95, [pulse(2.4, i), pulse(1.1, i), .35])); add(1270, 44, 95, [pulse(1.9, 3), .45, 1.3]); add(1788, 86, 85, [1.4, 1.1, .5]); add(2490, 118, 105, [pulse(2, 5), pulse(1.5, 5), .5]); add(1063, 62, 95, [.4, .9, 2]); add(1990, 96, 80, [1.1, .6, 1.8]);
    clues.forEach((c) => { if (!c.got) add(c.x, c.y - 12, 50, [1, 3, 5].map((k) => parseInt(c.color.slice(k, k + 2), 16) / 150), 18); });
  } else {
    [300, 400, 520, 660].forEach((x, i) => add(x + (calm ? 0 : Math.sin(time * 1.3 + i) * 5), 158, 165, [2.6, 1.9, 1.05], 34)); add(192, 122, 95, [pulse(2.2, 1), .5, .4]); add(110, 60, 120, [.5, 1.6, 2.1]);
  }
  shots.forEach((s) => add(s.x, s.y, 70, [1.8, 2.1, 2.6], 16));
  if (mode === 'advance') add(hero.x, 60, 260, [3.4, 3, 1.7], 40);
  return L;
}

function render() {
  const g = ground + Math.round(camY) + (shake && !calm ? Math.round(Math.sin(time * 90) * 2) : 0), cx = Math.round(cam);
  const city = scene === CITY; ctx = back;
  if (city) drawSky(g); else put('#0d0908', 0, 0, vw, vh);
  const lit = PBR.draw(scene.id, vw, vh, cx, DEEP - g, lamps());
  if (lit) ctx.drawImage(lit, 0, 0); else ctx.drawImage({ city: cityArt, hideout: hideArt, secret: secretArt }[scene.id], -cx, g - DEEP);
  if (vh > g + UNDER) put('#4b2d1a', 0, g + UNDER, vw, vh);
  drawPosters(cx, g); ctx = front; ctx.clearRect(0, 0, vw, vh);
  if (city) { drawCityLife(cx, g); if (!pyo.found && time % 8 < .3) { put('#9dff8a', 1704 - cx, g - 216, 3, 2); put('#9dff8a', 1711 - cx, g - 216, 3, 2); } } // 물탱크 틈에서 반짝이는 눈
  else if (scene === HIDEOUT) drawHideLife(cx, g); else drawPyo(cx, g);
  const bob = calm ? 0 : Math.floor(time * 1.6) % 2;

  scene.stations.forEach((s) => {
    const x = s.x - cx, y = g - s.y; if (x < -130 || x > vw + 130) return;
    if (s.npc === 'chef') { ctx.save(); ctx.beginPath(); ctx.rect(x - 34, y - 90, 68, 56); ctx.clip(); ctx.drawImage(SPR.chef, Math.round(x - 32), y - 78 + bob); ctx.restore(); }
    else if (s.npc) { ctx.fillStyle = '#00000045'; ctx.fillRect(x - 12, y - 1, 24, 3); // 발은 붙이고 상체만 숨쉰다
      ctx.drawImage(SPR[s.npc], 0, 56, 64, 14, Math.round(x - 32), y - 13, 64, 14); ctx.drawImage(SPR[s.npc], 0, 0, 64, 57, Math.round(x - 32), y - 69 + bob, 64, 57); }
    const active = near === s, q = state[s.id], done = seen.has(s.id);
    label((done ? '✓ ' : '') + s.label, x, y - s.head, active ? '#1d1a2b' : '#ffe58a', active ? '#ffcf3f' : null);
    if (!done || active) {
      const hop = calm ? 0 : Math.round(Math.abs(Math.sin(time * 4)) * 3), by = y - s.head - 33 - hop, mark = active ? '↑' : q && q.step === 'ready' ? '?' : q && q.step === 'on' ? '…' : '!';
      put(INK, Math.round(x) - 9, by, 18, 17); put(q && q.step === 'ready' ? '#ffe65c' : '#fff', Math.round(x) - 8, by + 1, 16, 15); put(INK, Math.round(x) - 2, by + 17, 4, 2);
      ctx.fillStyle = '#d2431f'; ctx.textAlign = 'center'; ctx.font = BOLD; ctx.fillText(mark, Math.round(x), by + 13);
    }
  });

  if (city) {
    clues.forEach((c, i) => {
      if (c.got) return; const x = Math.round(c.x - cx), y = Math.round(g - c.y + 12), w = calm ? 12 : [12, 8, 4, 8][Math.floor(time * 5 + i) % 14] || 12; // 제자리에서 가끔 뒤집힌다
      put(INK, x - w / 2 - 1, y - 9, w + 2, 18); put('#fff', x - w / 2, y - 8, w, 16); put(c.color, x - w / 2 + 1, y - 7, w - 2, 14); if (w === 12) { ctx.fillStyle = INK; ctx.font = BOLD; ctx.textAlign = 'center'; ctx.fillText('?', x, y + 5); }
    });
    finds.forEach((f, i) => { if (f.got || state[f.quest].step !== 'on') return; const img = SPR.icons[f.icon], x = Math.round(f.x - cx), y = g - f.y; ctx.drawImage(img, x - (img.width >> 1), y - img.height + 1); const t = Math.floor(time * 6 + i * 3) % 9; if (t < 3) { const sx = x + [6, -7, 2][t], sy = y - [16, 9, 19][t]; put('#fff', sx - 2, sy, 5, 1); put('#fff', sx, sy - 2, 1, 5); } });
    mobs.forEach((m) => drawMob(m, cx, g));
    drops.forEach((d) => { const img = SPR.icons[d.icon]; if (d.age > 21 && !d.quest && Math.floor(time * 8) % 2) return; ctx.drawImage(img, Math.round(d.x - cx) - (img.width >> 1), Math.round(g - d.y) - img.height + 1); });
  }
  shots.forEach((s) => { ctx.save(); ctx.translate(Math.round(s.x - cx), Math.round(g - s.y)); put('#ffffff66', -s.dir * 16 - 5, 0, 12, 1); ctx.rotate(Math.floor(time * 30) % 2 * Math.PI / 4); ctx.drawImage(SPR.star, -5, -5); ctx.restore(); });

  if (mode !== 'title') {
    const X = Math.round(hero.x - cx), Y = g - Math.round(hero.y);
    if (mode === 'advance') { // 전직 빛기둥
      const w = Math.min(1, advance * 2) * 34 * (advance > 3 ? Math.max(0, (3.6 - advance) / .6) : 1);
      [[1, '#ffe65c44'], [.7, '#fff3a877'], [.4, '#ffffffaa']].forEach(([k, c]) => put(c, Math.round(X - w * k), 0, Math.round(w * k * 2), Y));
      for (let i = 0; i < 6; i++) { const a = time * 3 + i * 1.05; ctx.drawImage(SPR.star, Math.round(X + Math.cos(a) * 38) - 5, Math.round(Y - 36 + Math.sin(a) * 13) - 5); }
    }
    if (egg.on) { const k = SPR.kiwi[egg.walk ? Math.floor(egg.walk) % 2 : 0]; flipDraw(k, 0, 30, 24, egg.x - cx, g - egg.y - 23, egg.dir > 0); }
    ctx.fillStyle = '#00000050'; ctx.fillRect(X - 13, g - Math.round(floorAt(hero.x, hero.y + 1)) - 1, 26, 3);
    const frame = hero.throwing > 0 ? 8 + Math.min(2, Math.floor((.27 - hero.throwing) / .09)) : !hero.floor ? 7 : hero.walk ? 3 + Math.floor(hero.walk) % 4 : calm ? 0 : [0, 1, 2, 1][Math.floor(time * 2.4) % 4];
    flipDraw(SPR[hero.look], frame * HERO_W, HERO_W, HERO_H, X, Y - HERO_H + 1, hero.dir > 0);
    if (hero.throwing > .14) { ctx.fillStyle = '#ffffffb0'; for (let i = 0; i < 7; i++) ctx.fillRect(X + hero.dir * (16 + Math.round(Math.sin(i / 6 * 3.14) * 7)), Y - 38 + i * 4, 2, 4); }
  }
  if (scene === SECRET) { const X = hero.x - cx, Y = g - hero.y - 34, d = ctx.createRadialGradient(X, Y, 45, X, Y, 170); d.addColorStop(0, '#07060b00'); d.addColorStop(1, '#07060bd8'); ctx.fillStyle = d; ctx.fillRect(0, 0, vw, vh); }
  sparks.forEach((p) => { const x = Math.round(p.x - cx), y = Math.round(g - p.y); if (p.text) outText(p.text, x, y, p.color); else put(p.color, x, y, 2, 2); });
  if (mode === 'advance' && advance > 1.45 && advance < 1.7) put('#ffffffcc', 0, 0, vw, vh);
  if (wipe) { const k = wipe.t < .5 ? wipe.t * 2 : 2 - wipe.t * 2, s = 24; for (let y = 0; y < vh; y += s) for (let x = 0; x < vw; x += s) { const n = Math.max(0, Math.min(1, k * 2.2 - (x / vw + y / vh) * .6)), z = Math.ceil(s * n); if (z) put('#120d12', x + (s - z >> 1), y + (s - z >> 1), z, z); } }
}

function drawPyo(cx, g) {
  const [x, y] = pyo.spots[pyo.n], X = Math.round(x - cx), Y = g - y;
  if (pyo.img.naturalWidth) { const w = pyo.img.naturalWidth, h = pyo.img.naturalHeight, bob = calm ? 0 : Math.floor(time * 1.6) % 2; ctx.drawImage(pyo.img, X - (w >> 1), Y - h + 1 + bob, w, h); }
  if (pyo.n === 2 && !pyo.found) { put(INK, X - 26, Y - 48, 52, 48); put('#80603f', X - 25, Y - 47, 50, 46); put('#a98459', X - 25, Y - 47, 50, 4); line(put, '#543a22', X - 22, Y - 40, X + 20, Y - 6, 3); } // 상자 뒤로 고글만 보인다
}

function drawMinimap() {
  const g = $('minimap').getContext('2d'), k = 150 / scene.W, r = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  r('#0b1020', 0, 0, 150, 30); r('#b9783f', 0, 26, 150, 4);
  scene.floors.forEach((p) => r('#b9783f', p.x * k, 25 - p.y * .12, Math.max(1, p.w * k), p.y === 48 || p.w === 14 ? p.y * .12 + 1 : 1));
  scene.stations.forEach((s) => r(seen.has(s.id) ? '#7dd66b' : '#ffcf3f', Math.round(s.x * k) - 1, 22 - s.y * .12, 3, 3));
  r('#ff5f4a', Math.round(hero.x * k) - 1, 20 - hero.y * .12, 3, 5);
}

let last = 0;
function loop(now) {
  const dt = Math.min(.033, (now - last) / 1000 || 0); last = now;
  if (wipe) { const was = wipe.t; wipe.t += dt / .9; if (was < .5 && wipe.t >= .5) wipe.mid(); if (wipe.t >= 1) wipe = null; }
  else if (mode === 'play' && !$('win').open) update(dt);
  always(dt);
  if (mode !== 'ending') { render(); if (mode === 'play') drawMinimap(); }
  requestAnimationFrame(loop);
}

/* =====================================================================
   5. 창 만들기
   ===================================================================== */
function el(tag, attrs, ...children) {
  const node = document.createElement(tag);
  Object.entries(attrs || {}).forEach(([k, v]) => { if (k === 'onclick') node.addEventListener('click', v); else node.setAttribute(k, v); });
  node.append(...children); return node;
}
const button = (text, gold, onclick) => el('button', { type: 'button', class: gold ? 'btn gold' : 'btn', onclick }, text);
const value = (v) => v || el('span', { class: 'unknown' }, '???');
const mail = () => el('a', { href: 'mailto:' + ME.email }, ME.email);
const details = (pairs) => el('dl', {}, ...pairs.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, value(v))]));

function picture(sprite, w, h) {
  const c = el('canvas', { width: w, height: h, 'aria-hidden': 'true' });
  c.getContext('2d').drawImage(sprite, Math.floor((w - sprite.width) / 2), Math.floor((h - sprite.height) / 2)); return c;
}
let typing = 0;
function type(p, text) { // 게임 대사처럼 한 글자씩. 누르면 바로 다 보인다.
  clearInterval(typing); const ghost = el('span', { class: 'ghost' }, text), live = el('span', { class: 'live', 'aria-hidden': 'true' });
  p.replaceChildren(ghost, live); if (calm) { live.textContent = text; return; }
  let i = 0; typing = setInterval(() => { live.textContent = text.slice(0, ++i); if (i >= text.length) clearInterval(typing); }, 24);
  p.onclick = () => { clearInterval(typing); live.textContent = text; };
}
function speech(who, text) {
  const big = SPR[who + 'Face'], s = big || (who ? SPR[who] : SPR.icons.shard), face = who === 'pyo' ? el('img', { src: 'images/pyo.png', alt: '' }) : who === 'lord' ? picture(s, 134, 140) : big ? picture(s, 112, 128) : who ? picture(s, 64, 70) : picture(s, 22, 29);
  face.className = who === 'lord' ? 'face lord' : who === 'pyo' ? 'face pyo' : big ? 'face big' : who ? 'face' : 'face shard'; const p = el('p', {}); type(p, text);
  return el('div', { class: 'talk' }, face, p);
}
function rows(list) {
  return el('ul', { class: 'rows' }, ...list.map((i) => el('li', {}, picture(SPR.icons[i.icon || 'book'], 16, 16), el('div', {}, el('h4', {}, i.name), ...(i.text ? [el('p', {}, i.text)] : [])))));
}

/* ---------- 30초 미리듣기: '좋아하는 것들.html'과 같은 방식 ---------- */
const player = new Audio();
let nowPlaying = null;
function setPlaying(b) {
  if (nowPlaying) { nowPlaying.setAttribute('aria-pressed', 'false'); nowPlaying.querySelector('.badge').textContent = '▶'; nowPlaying.style.removeProperty('--p'); }
  nowPlaying = b;
  if (b) { b.setAttribute('aria-pressed', 'true'); b.querySelector('.badge').textContent = '■'; }
}
let source = null, sourceTimer = 0;
function silence() { BGM.duck(false); player.pause(); clearInterval(sourceTimer); if (source) { source.onended = null; source.stop(); source = null; } }
function stopMusic() { silence(); setPlaying(null); }
function musicDone() { silence(); setPlaying(null); document.querySelectorAll('.note').forEach((n) => n.replaceChildren()); }

// 재생 버튼이 눌린 것만 믿지 않고, 재생 시간이 실제로 흐르는지 확인한다.
function playElement(src, from) {
  return new Promise((ok, no) => {
    const began = performance.now(); let started = false;
    const watch = setInterval(() => {
      if (started && player.currentTime > (from || 0) + .05) { clearInterval(watch); ok(); }
      else if (performance.now() - began > 5000) { clearInterval(watch); no(new Error('소리가 멈춰 있음')); }
    }, 100);
    player.volume = 1; player.muted = false; player.onloadedmetadata = () => { if (from && from < player.duration - 5) player.currentTime = from; else from = 0; }; player.src = src;
    player.play().then(() => { started = true; }, (e) => { clearInterval(watch); no(e); });
  });
}
// Deezer 미리듣기 주소는 자주 바뀌므로 누를 때마다 새로 받는다(JSONP).
function deezer(id) {
  return new Promise((ok, no) => {
    const fn = 'deezer' + id + Date.now(), tag = document.createElement('script'), end = (f, v) => { clearTimeout(slow); delete window[fn]; tag.remove(); f(v); }, slow = setTimeout(() => end(no, new Error('Deezer 응답 없음')), 6000);
    window[fn] = (d) => d.preview ? end(ok, d.preview) : end(no, new Error('Deezer 미리듣기 없음')); tag.onerror = () => end(no, new Error('Deezer 연결 실패'));
    tag.src = `https://api.deezer.com/track/${id}?output=jsonp&callback=${fn}`; document.head.append(tag);
  });
}
// 1) 후렴에 가까운 음원 → 2) 다른 음원 → 3) 내려받아 게임 오디오 장치로 직접 재생
async function listen(b, mp3, apple, note, name) {
  silence(); document.querySelectorAll('.note').forEach((n) => n.replaceChildren());
  BGM.duck(true); setPlaying(b); note.textContent = '불러오는 중…';
  const turn = listen.turn = (listen.turn || 0) + 1, mine = () => nowPlaying === b && listen.turn === turn;
  if (audio && audio.state === 'suspended') audio.resume();
  let address = '';
  const direct = async (url) => {
    player.pause(); if (!audio) throw new Error('오디오 장치 없음');
    const f = await fetch(url); if (!f.ok) throw new Error(f.status);
    const sound = await audio.decodeAudioData(await f.arrayBuffer()); if (!mine()) return;
    source = audio.createBufferSource(); source.buffer = sound; source.connect(audio.destination); source.onended = musicDone; source.start();
    const from = audio.currentTime; sourceTimer = setInterval(() => b.style.setProperty('--p', (audio.currentTime - from) / sound.duration * 100 + '%'), 250);
  };
  const [best, from] = HIGHLIGHT[name] || ['mp3', 0];
  const viaMp3 = async () => { address = typeof mp3 === 'number' ? await deezer(mp3) : SPOTIFY_MP3 + mp3; if (mine()) await playElement(address, best === 'mp3' ? from : 0); }, viaApple = () => playElement(apple, best === 'apple' ? from : 0);
  const ways = [
    ...(best === 'apple' ? [viaApple, viaMp3] : [viaMp3, viaApple]),
    () => direct(address || apple),
    () => direct(apple)
  ];
  for (const way of ways) {
    try { await way(); if (mine()) note.textContent = '♪ 재생 중'; return; }
    catch (e) { if (!mine()) return; console.warn('미리듣기 다른 방법으로 재시도', e); }
  }
  stopMusic(); note.replaceChildren('이 화면에서는 소리를 재생할 수 없어요. ', el('a', { href: 'https://music.apple.com/kr/search?term=' + encodeURIComponent(name), target: '_blank', rel: 'noopener' }, 'Apple Music에서 듣기'));
}
player.addEventListener('ended', musicDone);
player.addEventListener('timeupdate', () => { if (nowPlaying && player.duration) nowPlaying.style.setProperty('--p', player.currentTime / player.duration * 100 + '%'); });

function albums(list) {
  const guide = '앨범 자켓을 누르면 미리듣기가 하이라이트 쪽부터 재생돼요.', status = el('p', { class: 'muted', role: 'status' }, guide);
  const cards = el('div', { class: 'cards' }, ...list.map(([name, meta, sound, cover, mp3, text]) => {
    const b = el('button', { type: 'button', class: 'play', 'aria-label': name + ' 미리듣기', 'aria-pressed': 'false' },
      el('img', { class: 'album', src: APPLE_IMAGE + cover + '/600x600bb.jpg', alt: name + ' 앨범 자켓', width: 600, height: 600, loading: 'lazy' }),
      el('span', { class: 'eq', 'aria-hidden': 'true' }, el('i'), el('i'), el('i'), el('i'), el('i')), el('span', { class: 'badge', 'aria-hidden': 'true' }, '▶'));
    const note = el('p', { class: 'note', role: 'status' });
    b.addEventListener('click', () => { if (b === nowPlaying) { stopMusic(); note.replaceChildren(); } else listen(b, mp3, APPLE_AUDIO + sound, note, name); });
    return el('article', { class: 'card' }, b, note, el('h4', {}, name), el('p', { class: 'muted' }, meta), ...(text ? [el('p', {}, text)] : []));
  }));
  return [status, cards, el('p', { class: 'muted' }, '미리듣기 출처: Spotify, Deezer, Apple Music · 앨범 자켓 출처: Apple Music')];
}

/* ---------- 소개 내용 ---------- */
const info = {
  profile: () => ['수배범 PYO의 정보', [el('div', { class: 'stat' }, el('div', { class: 'stat-face' }, el('b', {}, 'WANTED'), el('img', { src: 'images/pyo.png', alt: '수배범 PYO의 얼굴' })),
    details([['이름', ME.name], ['별명', ME.nickname], ['생년월일', ME.birthday], ['MBTI', ME.mbti], ['이메일', mail()]]))]],
  food: () => ['좋아하는 음식: 초밥', [el('p', {}, '녹진하면서 감칠맛이 있고, 맛이 풍부한 데다 식감까지 좋아서 초밥을 좋아해요.'), el('h3', {}, '추천 초밥 BEST 3'),
    rows([{ name: '연어 초밥', text: '부드럽고 고소한 맛이 입안에서 사르르 녹아요.', icon: 'salmon' }, { name: '참치 초밥', text: '진한 감칠맛과 깔끔한 풍미가 매력이에요.', icon: 'tuna' }, { name: '생새우 초밥', text: '탱글하면서도 녹진한 단맛이 좋아요.', icon: 'shrimp' }]),
    el('h3', {}, '요즘 맛있는 초밥집'), el('p', {}, '대전 재주초밥. 요즘 제가 맛있게 먹고 있는 곳이에요.')]],
  idol: () => ['좋아하는 아이돌: 엔믹스', [el('p', {}, '2022년 2월에 데뷔한 JYP엔터테인먼트의 걸그룹이에요. 현재 릴리, 해원, 설윤, 배이, 지우, 규진 여섯 명이 활동하고 있어요.'), el('h3', {}, '대표곡'), ...albums(NMIXX)]],
  belief: () => ['PYO의 신념', [el('p', { class: 'motto', 'aria-label': ME.motto.join(' ') }, ...ME.motto.map((w, i) => el('span', { 'aria-hidden': 'true', style: `--i:${i}` }, w)))]],
  band: () => ['좋아하는 밴드: 루시', [el('p', {}, '2019년 JTBC 《슈퍼밴드》에서 결성되어 2위를 차지하고, 2020년 5월 8일 《DEAR.》로 데뷔한 4인조 밴드예요. 멤버는 신예찬, 최상엽, 조원상, 신광일이에요.'), el('h3', {}, '내 pick 대표곡'), ...albums(LUCY),
    el('h3', {}, '일부러 뺀 곡'), el('p', {}, "'개화', '아니 근데 진짜'는 너무 국룰 노래라서 제외했어요.")]],
  skill: () => ['PYO의 관심사', [rows(ME.interests)]],
  hobby: () => ['PYO의 취미', [rows(ME.hobbies)]]
};

function show(title, body) {
  stopMusic(); clearInterval(typing); Object.keys(keys).forEach((k) => { keys[k] = false; }); hero.goal = null; hero.walk = 0; hero.vx = 0;
  const w = $('win'); $('win-title').textContent = title; $('win-body').replaceChildren(...body());
  if (!w.open) { w.style.translate = ''; w.dataset.x = w.dataset.y = 0; w.showModal(); beep(500, 760, .08); }
  $('win-body').scrollTop = 0;
}
function reveal(id, first) { // 소개 공개
  const [title, body] = info[id](); if (!seen.has(id)) { seen.add(id); drawHud(); }
  show(title, () => first ? [first(), ...body] : body);
}
function openStation(id) {
  if (id === 'booth') { phone(); return; }
  if (id === 'up') { travel(CITY, 1711, 234); return; }
  if (id === 'exit') { travel(CITY, 2490); return; }
  if (id === 'lord') { meetLord(); return; }
  if (id === 'hobby') { door(); return; }
  const q = QUESTS[id], s = state[id], npc = cityStations.find((k) => k.id === id).npc;
  if (s.step === 'ready') { finish(id); reveal(id, () => speech(npc, q.done)); return; }
  if (seen.has(id) && s.step !== 'on') { reveal(id); return; }
  const skip = button(seen.has(id) ? '정보 다시 보기' : '퀘스트 없이 정보 보기', false, () => reveal(id));
  if (s.step === 'on') show(q.title, () => [speech(npc, npc ? '아직 조금 모자라네요. 조금만 더 부탁해요!' : '글자 조각이 아직 모자라다.'), goalBox(id), el('div', { class: 'actions' }, button('계속하기', true, () => $('win').close()), skip)]);
  else show(q.title, () => [speech(npc, q.ask), goalBox(id), el('div', { class: 'actions' }, button('퀘스트 수락', true, () => accept(id)), skip)]);
}
function goalBox(id) {
  const q = QUESTS[id], s = state[id]; return el('div', { class: 'goal' }, el('span', {}, '목표'), el('strong', {}, `${q.item} ${s.n}/${q.need}`), el('span', {}, '보상'), el('strong', {}, '소개 공개 · 경험치 80 · 100메소'));
}

/* ---------- 방탈출 문 ---------- */
function door() {
  if (unlocked) { show('열린 철문', () => [el('p', {}, '문 너머로 지하로 내려가는 길이 보입니다.'), el('div', { class: 'actions' }, button('도둑들의 아지트로', true, () => { $('win').close(); travel(HIDEOUT, 70); }), button('취미 다시 보기', false, () => reveal('hobby')))]); return; }
  const guess = [0, 0, 0, 0], n = clues.filter((c) => c.got).length;
  const msg = el('p', { class: 'lock-msg', role: 'status' }, n === 4 ? '단서를 모두 모았습니다. 색깔에 맞춰 돌려 보세요.' : `찾은 단서 ${n}/4. 높은 발판 위를 살펴보세요.`);
  const lock = el('div', { class: 'lock' }, ...clues.map((c, i) => {
    const out = el('output', {}, '0'), turn = (d) => () => { guess[i] = (guess[i] + d + 10) % 10; out.textContent = guess[i]; beep(300, 340, .04); };
    const bar = el('i', {}, c.got ? String(c.digit) : '?'); bar.style.background = c.color;
    return el('div', { class: 'dial', role: 'group', 'aria-label': c.name + ' 자물쇠' }, bar, el('button', { type: 'button', 'aria-label': '숫자 올리기', onclick: turn(1) }, '▲'), out, el('button', { type: 'button', 'aria-label': '숫자 내리기', onclick: turn(-1) }, '▼'));
  }));
  const open = button('문 열기', true, () => {
    if (clues.some((c, i) => c.digit !== guess[i])) { msg.textContent = '철컥… 열리지 않아요. 색을 다시 확인해 보세요.'; beep(180, 90, .2); lock.classList.remove('no'); void lock.offsetWidth; lock.classList.add('no'); return; }
    unlocked = true; cityStations[6].label = '열린 철문'; addExp(120); fanfare(); drawQuests(); banner('방탈출 성공!', '비밀 통로가 열렸습니다');
    seen.add('hobby'); drawHud();
    show('방탈출 성공!', () => [el('p', {}, '자물쇠가 풀리고 PYO의 취미가 밝혀졌습니다.'), ...info.hobby()[1], el('div', { class: 'actions' }, button('도둑들의 아지트로 들어가기', true, () => { $('win').close(); travel(HIDEOUT, 70); }))]);
  });
  show('잠긴 철문', () => [el('p', {}, '마을에 숨은 색깔 단서 4장을 찾아 같은 색 자물쇠를 맞추면 문이 열립니다.'), lock, el('div', { class: 'actions' }, open, button('방탈출 없이 정보 보기', false, () => reveal('hobby'))), msg]);
}

/* ---------- 다크로드와 전직 ---------- */
function meetLord() {
  const all = seen.size === cityStations.length;
  const lines = ['…거꾸로 매달린 나를 찾아낸 걸 보니, 눈썰미가 보통이 아니군. 도둑들의 아지트에 온 것을 환영한다.',
    all ? '커닝시티에 숨은 수배범 PYO의 정보를 모두 찾아냈군. 축하한다! 완벽한 솜씨다.' : `방탈출에 성공한 것을 축하한다! 다만 PYO의 정보는 ${cityStations.length}개 중 ${seen.size}개만 찾았군. 돌아가서 더 찾아도 좋다.`,
    '아, 그러고 보니 커닝시티에 붙어 있는 포스터들을 보았나? 편도영이라는 작자가 본인이 좋아하는 방탈출 포스터를 덕지덕지 붙여 놨더군.',
    '편도영이 이 마을 어딘가에 숨어있다는데 내가 바빠서 말이야. 한 번 찾아보는 것도 좋다네. …자, 이제 너는 초보자가 아니다. 그림자처럼 빠르고 조용한 자, 도적이 될 준비가 되었나?'];
  let i = 0; const say = speech('lord', lines[0]), p = say.querySelector('p'), acts = el('div', { class: 'actions' });
  const next = () => { i++; type(p, lines[i]); draw(); };
  const draw = () => acts.replaceChildren(...(i < lines.length - 1 ? [button('다음', true, next)] : [button('도적으로 전직하기', true, () => { $('win').close(); hero.dir = 1; mode = 'advance'; advance = 0; near = null; $('pad').hidden = true; beep(200, 900, 1.3); }), ...(all ? [] : [button('정보를 더 찾아보기', false, () => { $('win').close(); travel(CITY, 2490); })])]));
  draw(); show('다크로드', () => [say, acts]); type(p, lines[0]);
}

function showEnding() {
  mode = 'ending'; const has = (id, v) => seen.has(id) ? v : null, m = Math.floor(total.seconds / 60), s = Math.floor(total.seconds % 60);
  const names = (list) => list.map((i) => i.name).join(', '), clear = Object.values(state).filter((q) => q.step === 'done').length + (unlocked ? 1 : 0);
  $('ending-lead').textContent = seen.size === cityStations.length ? 'PYO의 모든 정보를 찾았습니다!' : `PYO의 정보 ${cityStations.length}개 중 ${seen.size}개를 찾았습니다.`;
  $('ending-info').replaceChildren(...details([['이름', has('profile', ME.name)], ['별명', has('profile', ME.nickname)], ['생년월일', has('profile', ME.birthday)], ['MBTI', has('profile', ME.mbti)], ['이메일', has('profile', mail())],
    ['신념', has('belief', ME.motto.join(' '))], ['관심사', has('skill', names(ME.interests))], ['취미', has('hobby', names(ME.hobbies))], ['좋아하는 음식', has('food', '초밥')], ['좋아하는 아이돌', has('idol', '엔믹스')], ['좋아하는 밴드', has('band', '루시')]]).childNodes);
  $('ending-info').querySelectorAll('dd').forEach((d, i) => { d.style.setProperty('--i', i); d.previousSibling.style.setProperty('--i', i); });
  $('ending-stats').replaceChildren(...[['레벨', hero.level], ['완료한 퀘스트', `${clear}/7`], ['잡은 버블링', total.kills], ['모은 메소', total.meso], ['플레이 시간', `${m}분 ${s}초`], ['이스터 에그', egg.on ? '키위새 발견' : '???'], ['숨은 PYO', pyo.found ? '검거 완료' : '???'], ['장비', '그믐밤 세트 · 새벽별']].map(([k, v]) => el('li', {}, el('span', {}, k), el('strong', {}, String(v)))));
  ['map', 'sound', 'pad', 'hud'].forEach((id) => { $(id).hidden = true; }); $('ending').hidden = false; $('ending').scrollTop = 0; $('ending-title').focus({ preventScroll: true });
}
$('retry').addEventListener('click', () => location.reload());
$('go-main').addEventListener('click', () => { location.href = '../../index.html'; });

/* =====================================================================
   6. HUD와 끌어서 옮기기
   ===================================================================== */
function drawHud() {
  $('hud-job').textContent = hero.job; $('hud-level').textContent = 'LV.' + hero.level; $('hud-meso').textContent = total.meso + ' 메소';
  $('exp-text').textContent = `찾은 정보 ${seen.size}/${cityStations.length}`; $('exp-bar').style.width = seen.size / cityStations.length * 100 + '%';
  [...$('menu').children].forEach((b) => b.classList.toggle('seen', seen.has(b.dataset.id)));
}
function drawQuests() {
  const list = Object.keys(QUESTS).filter((id) => state[id].step === 'on' || state[id].step === 'ready');
  $('quests').replaceChildren(...list.map((id) => el('li', state[id].step === 'ready' ? { class: 'ready' } : {}, el('span', {}, QUESTS[id].title), el('b', {}, state[id].step === 'ready' ? '완료!' : `${state[id].n}/${QUESTS[id].need}`))));
  $('clues').replaceChildren('탈출 단서', ...clues.map((c) => { const b = el('b', c.got ? { class: 'got' } : {}, c.got ? String(c.digit) : '?'); if (c.got) b.style.background = c.color; return b; }));
}
let toastTimer = 0, bannerTimer = 0;
function toast(s) { $('toast').textContent = s; $('toast').classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('on'), 2600); }
function banner(a, b) {
  const n = $('banner'); n.replaceChildren(el('strong', {}, a), el('span', {}, b)); n.classList.remove('on'); void n.offsetWidth; n.classList.add('on');
  clearTimeout(bannerTimer); bannerTimer = setTimeout(() => n.classList.remove('on'), 2200);
}

function dragger(handle, start, move) {
  handle.addEventListener('pointerdown', (e) => {
    if (e.button || e.target.closest('button')) return;
    e.preventDefault(); const from = start(), x = e.clientX, y = e.clientY; handle.setPointerCapture(e.pointerId); handle.classList.add('dragging');
    const go = (v) => move(from[0] + v.clientX - x, from[1] + v.clientY - y);
    const end = () => { handle.classList.remove('dragging'); handle.removeEventListener('pointermove', go); handle.removeEventListener('pointerup', end); handle.removeEventListener('pointercancel', end); };
    handle.addEventListener('pointermove', go); handle.addEventListener('pointerup', end); handle.addEventListener('pointercancel', end);
  });
}
let mapAt = [12, 12];
function placeMap() { // 화면 밖으로 나가지 않게
  const m = $('map'), x = Math.max(6, Math.min(innerWidth - m.offsetWidth - 6, mapAt[0])), y = Math.max(6, Math.min(innerHeight - m.offsetHeight - 6, mapAt[1])); m.style.left = x + 'px'; m.style.top = y + 'px';
}
dragger($('map'), () => [$('map').offsetLeft, $('map').offsetTop], (x, y) => { mapAt = [x, y]; placeMap(); });
$('map').addEventListener('keydown', (e) => {
  const d = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key]; if (!d || e.target !== $('map')) return;
  e.preventDefault(); e.stopPropagation(); mapAt = [$('map').offsetLeft + d[0], $('map').offsetTop + d[1]]; placeMap();
});
$('map-fold').addEventListener('click', () => { const f = $('map').classList.toggle('folded'); $('map-fold').textContent = f ? '+' : '−'; $('map-fold').setAttribute('aria-label', f ? '지도 펼치기' : '지도 접기'); $('map-fold').setAttribute('aria-expanded', !f); placeMap(); });
dragger($('win-head'), () => [+$('win').dataset.x || 0, +$('win').dataset.y || 0], (x, y) => {
  const w = $('win'), lx = innerWidth / 2 - 60, ly = innerHeight / 2; x = Math.max(-lx, Math.min(lx, x)); y = Math.max(-(innerHeight - w.offsetHeight) / 2, Math.min(ly, y)); w.dataset.x = x; w.dataset.y = y; w.style.translate = `${x}px ${y}px`;
});

/* =====================================================================
   7. 입력과 시작
   ===================================================================== */
// 버튼에 초점이 남아 있으면 Space가 점프 대신 버튼을 누르므로 초점을 게임으로 돌려준다.
const unfocus = () => { if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); };
$('win').addEventListener('close', () => { stopMusic(); clearInterval(typing); if (mode === 'play') setTimeout(unfocus); });
['map', 'sound', 'hud'].forEach((id) => $(id).addEventListener('click', (e) => { if (e.detail && !$('win').open) unfocus(); }));
$('win-close').addEventListener('click', () => $('win').close());
let downOutside = false; $('win').addEventListener('pointerdown', (e) => { downOutside = e.target === $('win'); });
$('win').addEventListener('click', (e) => { if (e.target === $('win') && downOutside) $('win').close(); });

const KEYMAP = { ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'down', KeyA: 'left', KeyD: 'right', KeyS: 'down' };
addEventListener('keydown', (e) => {
  if (mode !== 'play' || $('win').open || e.ctrlKey || e.metaKey || e.altKey) return;
  const onButton = e.target.closest && e.target.closest('button');
  if (KEYMAP[e.code]) { if (!wipe) keys[KEYMAP[e.code]] = true; e.preventDefault(); }
  else if (e.code === 'Space' && !onButton) { e.preventDefault(); if (!e.repeat) jump(); }
  else if ((e.code === 'ArrowUp' || e.code === 'KeyW') && !e.repeat) { e.preventDefault(); talk(); }
  else if ((e.key === 'Shift' || e.code === 'KeyX') && !e.repeat) throwStar();
});
addEventListener('keyup', (e) => { if (KEYMAP[e.code]) keys[KEYMAP[e.code]] = false; });
addEventListener('blur', () => Object.keys(keys).forEach((k) => { keys[k] = false; }));

screen.addEventListener('pointerdown', (e) => { // 누른 곳으로 걸어가고, 사람을 누르면 말을 건다
  if (mode !== 'play' || wipe) return;
  const x = e.clientX / scale + cam, y = ground + camY - e.clientY / scale;
  const m = scene === CITY && mobs.find((k) => k.step !== 'dead' && Math.abs(k.x - x) < 30 && y > k.y - 6 && y < k.y + 50);
  if (m && Math.abs(m.y - hero.y) < 20 && Math.abs(m.x - hero.x) < 190) { hero.goal = null; hero.dir = Math.sign(m.x - hero.x) || 1; throwStar(); return; }
  const booth = scene === CITY && Math.abs(x - 324) < 24 && y > 0 && y < 76 && { id: 'booth', x: 324 };
  const station = booth || scene.stations.find((s) => Math.abs(s.x - x) < 46 && y > s.y - 10 && y < s.y + s.head + 40);
  hero.goal = { x: station ? station.x : Math.max(26, Math.min(scene.W - 26, x)), station };
});
document.querySelectorAll('#pad button').forEach((b) => {
  const k = b.dataset.key;
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (k === 'jump') jump(); else if (k === 'throw') throwStar(); else if (k === 'talk') talk(); else keys[k] = true; });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((t) => b.addEventListener(t, () => { keys[k] = false; }));
  b.addEventListener('contextmenu', (e) => e.preventDefault());
});
$('sound').addEventListener('click', () => { soundOn = !soundOn; BGM.set(soundOn); $('sound').textContent = soundOn ? '소리 켬' : '소리 끔'; });

$('start').addEventListener('click', () => {
  if (mode !== 'title') return;
  try { audio = new AudioContext(); } catch (e) { audio = null; }
  BGM.start(audio);
  $('title').classList.add('leaving'); beep(440, 880, .15);
  wipe = { t: 0, mid() {
    mode = 'play'; $('title').hidden = true; ['map', 'sound', 'pad', 'hud'].forEach((id) => { $(id).hidden = false; });
    if (innerHeight < 520) $('map-fold').click();
    cam = 0; resize(); banner('커닝시티', '빅토리아 로드');
    setTimeout(() => toast('느낌표가 있는 사람에게 말을 걸어 퀘스트를 받아 보세요'), 1900);
  } };
});

cityStations.forEach((s) => $('menu').append(el('button', { type: 'button', class: 'btn', 'data-id': s.id, onclick: () => { if (mode === 'play' && !wipe) openStation(s.id); } }, s.menu)));
$('menu').append(el('a', { class: 'btn main-link', href: '../../index.html' }, '메인으로 돌아가기'));
drawHud(); drawQuests();
addEventListener('resize', resize);

Promise.all([document.fonts.load(FONT, '가A'), document.fonts.load(BOLD, '가A')].map((p) => p.catch(() => {}))).then(() => {
  makeSprites(); $('title-hero').getContext('2d').drawImage(SPR.beginner, 10, 0, 42, 68, 0, 0, 42, 68); $('ending-hero').getContext('2d').drawImage(SPR.thief, 0, 0, 64, 70, 0, 0, 64, 70);
  makeSkies(); drawCity(); drawHideout(); drawSecret(); makeMaterials(); pastePosters(); resize(); requestAnimationFrame(loop);
});
