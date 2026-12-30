'use strict';

/* =====================================================================
   도트 그리기: 배경과 캐릭터를 코드로 그립니다.
   ===================================================================== */
const INK = '#1a1418';
const FONT = '12px Galmuri, "Malgun Gothic", monospace';
const BOLD = 'bold ' + FONT;

function sheet(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  draw(g, (color, x, y, rw, rh) => { g.fillStyle = color; g.fillRect(x, y, rw, rh); });
  return c;
}

// 그림 둘레에 1픽셀 검은 테두리를 두른다.
function outlined(w, h, draw) {
  const art = sheet(w, h, draw);
  const dark = sheet(w, h, (g, r) => { g.drawImage(art, 0, 0); g.globalCompositeOperation = 'source-in'; r(INK, 0, 0, w, h); });
  return sheet(w, h, (g) => {
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([x, y]) => g.drawImage(dark, x, y));
    g.drawImage(art, 0, 0);
  });
}

// 글자 하나가 픽셀 하나인 작은 그림
function pixels(rows, colors) {
  return outlined(rows[0].length + 2, rows.length + 2, (g, r) => rows.forEach((row, y) =>
    [...row].forEach((ch, x) => { if (colors[ch]) r(colors[ch], x + 1, y + 1, 1, 1); })));
}

function seeded(n) { return () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646; }

// 번지지 않는 타원과 다각형
function disc(r, color, cx, cy, rx, ry) {
  for (let y = Math.ceil(cy - ry); y < cy + ry; y++) {
    const half = rx * Math.sqrt(Math.max(0, 1 - ((y + .5 - cy) / ry) ** 2)), a = Math.round(cx - half), b = Math.round(cx + half);
    if (b > a) r(color, a, y, b - a, 1);
  }
}
function poly(r, color, p) {
  const ys = p.map((q) => q[1]);
  for (let y = Math.floor(Math.min(...ys)); y < Math.max(...ys); y++) {
    const xs = [];
    p.forEach(([x1, y1], i) => { const [x2, y2] = p[(i + 1) % p.length], m = y + .5; if ((y1 <= m) !== (y2 <= m)) xs.push(x1 + (m - y1) / (y2 - y1) * (x2 - x1)); });
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) { const a = Math.round(xs[i]), b = Math.round(xs[i + 1]); if (b > a) r(color, a, y, b - a, 1); }
  }
}
function line(r, color, x1, y1, x2, y2, w) {
  const n = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1);
  for (let i = 0; i <= n; i++) r(color, Math.round(x1 + (x2 - x1) * i / n), Math.round(y1 + (y2 - y1) * i / n), w || 1, w || 1);
}
function ball(r, color, x, y, w, h) {
  r(color, x + 4, y, w - 8, h); r(color, x + 2, y + 1, w - 4, h - 2);
  r(color, x + 1, y + 2, w - 2, h - 4); r(color, x, y + 4, w, h - 8);
}

const SPR = {};
const HERO_W = 64, HERO_H = 70;

/* ---------- 버블링: q 가 크면 납작, 작으면 길쭉 ---------- */
const BUB_W = 66, BUB_H = 50, BUB_BASE = 48;
function bubbling(q, mood) {
  return outlined(BUB_W, BUB_H, (g, r) => {
    const X = (x) => 32 + (x - 26) * (1 + q * .7), Y = (y) => BUB_BASE - (42 - y) * (1 - q);
    const D = (c, x, y, rx, ry) => disc(r, c, X(x), Y(y), rx * (1 + q * .7), ry * (1 - q));
    const P = (c, p) => poly(r, c, p.map(([x, y]) => [X(x), Y(y)]));
    const hurt = mood === 'hurt';
    const rim = hurt ? '#ffd9d9' : '#8ed3f4', main = hurt ? '#f28a8a' : '#2f8bd3', deep = hurt ? '#d95d6a' : '#1763b0', mid = hurt ? '#f7a5a0' : '#4aa5e2';
    P(rim, [[5, 21], [16, 15], [24, 9], [30, 1], [33, 9], [39, 15], [47, 20]]); D(rim, 26, 28, 25, 14);
    P(main, [[8, 22], [18, 16], [26, 10], [30, 4], [32, 11], [38, 17], [45, 22]]); D(main, 26, 28, 23, 12);
    P(deep, [[11, 21], [20, 16], [27, 10], [30, 6], [31, 13], [25, 19], [14, 24]]); D(mid, 32, 33, 14, 6); D(main, 29, 31, 12, 5);
    D('#fff', 41, 21, 5, 5); D('#dff5ff', 43, 31, 2.4, 2.4);
    if (hurt) { [[10, 24], [29, 27]].forEach(([x, y]) => { const a = Math.round(X(x)), b = Math.round(Y(y)); line(r, INK, a - 2, b - 2, a + 2, b + 2); line(r, INK, a + 2, b - 2, a - 2, b + 2); }); }
    else [[10, 23], [30, 26]].forEach(([x, y]) => { D(INK, x, y, 4, 4); const a = Math.round(X(x)), b = Math.round(Y(y)); r('#fff', a - 1, b - 1, 3, 3); });
    const mx = Math.round(X(18)), my = Math.round(Y(28)); r(INK, mx - 3, my, 1, 2); r(INK, mx - 2, my + 2, 2, 1); r(INK, mx, my + 1, 1, 1); r(INK, mx + 1, my + 2, 2, 1); r(INK, mx + 3, my, 1, 2);
  });
}

/* ---------- 다크로드: 발이 위, 머리가 아래 ---------- */
function darkLord() {
  return outlined(134, 140, (g, r) => {
    const flip = (p) => p.map(([x, y]) => [134 - x, y]);
    const blade = [[27, 33], [25, 48], [28, 62], [38, 75], [34, 64], [42, 61], [54, 63], [54, 55], [43, 56], [39, 46], [37, 56], [31, 51]];
    // 등에 멘 검은 날
    [blade, flip(blade)].forEach((p) => poly(r, '#17171c', p));
    line(r, '#4b4d5c', 27, 40, 29, 58); line(r, '#4b4d5c', 107, 40, 105, 58);
    // 붉은 스카프
    poly(r, '#7b1f12', [[73, 78], [82, 76], [81, 98], [86, 126], [80, 124], [76, 134], [75, 110]]); poly(r, '#b5391e', [[75, 80], [79, 80], [78, 100], [81, 120], [77, 122]]);
    poly(r, '#651a10', [[72, 98], [76, 98], [74, 114], [69, 112]]);
    [[78, 118], [81, 114], [79, 124], [77, 129], [82, 122], [70, 111]].forEach(([x, y]) => r('#f2c230', x, y, 2, 2));
    // 묶은 발과 다리
    disc(r, '#3a1f0a', 62, 6, 4, 6); disc(r, '#3a1f0a', 72, 6, 4, 6); r('#3a1f0a', 61, 9, 12, 14);
    [12, 15, 18].forEach((y) => r('#7a4a20', 60, y, 14, 1));
    disc(r, '#4a2a0e', 67, 31, 13, 13); [[58, 24], [64, 20], [71, 21]].forEach(([x, y]) => line(r, '#2a1505', x, y, x + 1, 42)); line(r, '#6d4219', 61, 23, 60, 38, 2);
    // 팔짱 낀 몸
    disc(r, '#2e1808', 57, 48, 11, 11); disc(r, '#2e1808', 78, 49, 11, 11); disc(r, '#3c210c', 67, 54, 15, 9);
    line(r, '#5a3413', 49, 45, 55, 40, 2); line(r, '#5a3413', 80, 41, 86, 47, 2);
    r('#d79b45', 58, 42, 12, 5); r('#d79b45', 60, 46, 9, 4); r('#f0c070', 59, 43, 8, 2); r('#a86f28', 67, 44, 3, 5);
    // 두건 쓴 머리
    disc(r, '#4a2509', 63, 82, 20, 20); disc(r, '#5f3412', 57, 86, 11, 13); line(r, '#2f1606', 60, 84, 64, 100); line(r, '#2f1606', 74, 84, 70, 99);
    poly(r, '#f0bd8f', [[47, 64], [57, 61], [73, 63], [77, 70], [76, 77], [45, 76]]);
    r('#151015', 47, 62, 28, 2); r('#fff', 48, 66, 9, 5); r('#fff', 63, 66, 10, 5); r(INK, 50, 66, 5, 5); r(INK, 65, 66, 5, 5); r('#fff', 51, 69, 1, 1); r('#fff', 66, 69, 1, 1);
    line(r, INK, 47, 72, 56, 70, 2); line(r, INK, 63, 70, 73, 73, 2);
    // 금색 복면
    poly(r, '#cdb51e', [[43, 83], [46, 76], [54, 71], [64, 71], [71, 76], [73, 83]]); poly(r, '#fff48a', [[47, 80], [50, 76], [56, 73], [60, 73], [53, 78], [51, 82]]); line(r, '#8d7a10', 61, 77, 70, 81); r('#f7ecb0', 44, 82, 28, 2);
    line(r, '#93301c', 74, 78, 81, 82, 2);
  });
}

/* ---------- 플레이어: 직접 그린 토벤머리(가운데서 갈라 넘긴 앞머리, 밀어 올린 옆머리) ----------
   서기 3장, 걷기 4장, 점프 1장, 던지기 3장. 왼쪽을 보고 있다. */
const POSES = [
  { arm: [[17, 46], [43, 47]], leg: [[24, 60], [35, 60]], y: 0 }, { arm: [[17, 47], [43, 48]], leg: [[24, 60], [35, 60]], y: 1 }, { arm: [[16, 47], [44, 48]], leg: [[24, 60], [35, 60]], y: 1 },
  { arm: [[14, 45], [42, 48]], leg: [[18, 60], [39, 57]], y: 0 }, { arm: [[19, 48], [40, 47]], leg: [[26, 60], [33, 58]], y: 1 }, { arm: [[23, 48], [47, 43]], leg: [[37, 60], [20, 57]], y: 0 }, { arm: [[19, 48], [42, 47]], leg: [[32, 60], [27, 58]], y: 1 },
  { arm: [[13, 38], [47, 39]], leg: [[20, 57], [39, 60]], y: -1 },
  { arm: [[19, 46], [49, 32]], leg: [[21, 60], [38, 60]], y: 0 }, { arm: [[22, 47], [33, 33]], leg: [[19, 60], [39, 60]], y: 1 }, { arm: [[41, 47], [9, 42]], leg: [[17, 60], [41, 60]], y: 1 }
];
function drawPlayer(look) {
  const thief = look === 'thief', skin = '#ffd8b4', shade = '#e9a97c', c = thief ? { top: '#2c3358', topS: '#1c213d', pants: '#20243f', pantsS: '#15182b', shoe: '#3a4270', shoeS: '#252b4d' } : { top: '#fbfdff', topS: '#bfd6e6', pants: '#3f73cf', pantsS: '#2a51a0', shoe: '#e23b2e', shoeS: '#a01f1c' };
  return sheet(HERO_W * POSES.length, HERO_H, (sheetG) => POSES.forEach((p, i) => sheetG.drawImage(outlined(HERO_W, HERO_H, (g, r) => {
    const y = p.y, limb = (color, x1, y1, x2, y2, w) => line(r, color, x1, y1, x2, y2, w), hand = ([x, hy]) => { disc(r, shade, x, hy + y, 4, 4); disc(r, skin, x - .5, hy + y - .5, 3.4, 3.4); };
    // 전직 장비 '그믐밤 세트'(이 게임의 오리지널): 두 갈래 망토
    if (thief) { const sway = p.leg[1][0] - 35; poly(r, '#141729', [[24, 37 + y], [40, 37 + y], [52 + sway, 60 + y], [45 + sway, 56 + y], [41 + sway, 64 + y], [30, 56 + y]]); poly(r, '#1f6f74', [[37, 40 + y], [40, 39 + y], [50 + sway, 58 + y], [45 + sway, 54 + y]]); line(r, '#57d6c4', 40, 40 + y, 51 + sway, 59 + y); }
    // 뒤쪽 팔 → 다리 → 몸 → 앞쪽 팔
    limb(shade, 35, 41 + y, p.arm[1][0] - 1, p.arm[1][1] + y - 2, 4); if (thief) limb('#1c213d', 35, 41 + y, (35 + p.arm[1][0]) >> 1, (41 + p.arm[1][1] >> 1) + y, 4); hand(p.arm[1]);
    p.leg.forEach(([x, ly], k) => { const hip = k ? 32 : 25; limb(k ? shade : skin, hip, 53 + y, x, ly, 4); limb(k ? c.pantsS : c.pants, hip - 1, 50 + y, (hip + x >> 1) - 1, (53 + ly >> 1) + y - 1, 6); if (!thief) r('#8fb4f0', (hip + x >> 1) - 1, (53 + ly >> 1) + y + 4, 6, 1); r(k ? c.shoeS : c.shoe, x - 1, ly + 1, 6, 6); r(k ? c.shoeS : c.shoe, x - 5, ly + 4, 10, 4); if (!k) r(thief ? '#57d6c4' : '#ff8a70', x - 3, ly + 4, 4, 1); if (thief) { r('#d08a52', x - 1, ly - 1, 6, 2); r('#f2bd84', x, ly - 1, 2, 1); } });
    r(c.top, 22, 38 + y, 15, 13); r(c.topS, 33, 38 + y, 4, 13); r(c.topS, 22, 49 + y, 15, 2); r(c.pants, 22, 50 + y, 15, 4); r(c.pantsS, 33, 50 + y, 4, 4);
    if (thief) { // 구리 테를 두른 흉갑, 초승달 문장, 허리띠
      poly(r, '#3f4a80', [[23, 40 + y], [33, 40 + y], [31, 48 + y], [25, 48 + y]]); line(r, '#d08a52', 22, 40 + y, 26, 49 + y); line(r, '#d08a52', 34, 40 + y, 31, 49 + y); disc(r, '#7ff0dc', 28.5, 44 + y, 2.6, 2.6); disc(r, '#3f4a80', 29.6, 43.4 + y, 2, 2);
      r('#8a5230', 22, 49 + y, 15, 3); r('#f2bd84', 26, 49 + y, 5, 3); r('#7ff0dc', 28, 50 + y, 1, 1); r('#141729', 21, 36 + y, 17, 3); r('#57d6c4', 22, 38 + y, 14, 1); poly(r, '#2c3358', [[33, 37 + y], [42, 36 + y], [44, 42 + y], [36, 44 + y]]); line(r, '#d08a52', 36, 43 + y, 44, 41 + y); }
    limb(skin, 21, 41 + y, p.arm[0][0], p.arm[0][1] + y - 2, 4); limb(thief ? '#3f4a80' : c.top, 20, 39 + y, 20 + (p.arm[0][0] - 21 >> 2), 43 + y, 5); hand(p.arm[0]);
    if (thief) { // 어깨 갑옷과 초승달 아대 '새벽별'
      poly(r, '#2c3358', [[15, 40 + y], [19, 35 + y], [27, 37 + y], [26, 42 + y], [18, 44 + y]]); line(r, '#d08a52', 16, 41 + y, 25, 42 + y); r('#7ff0dc', 20, 38 + y, 2, 2);
      const [a, b] = [p.arm[0][0], p.arm[0][1] + y]; disc(r, '#d08a52', a, b, 4, 4); disc(r, '#2c3358', a, b, 3, 3); r('#d9fff6', a - 1, b - 1, 2, 2); curve(r, '#57d6c4', [a - 3, b - 8], [a - 9, b], [a - 3, b + 8], 2); curve(r, '#d9fff6', [a - 3, b - 8], [a - 8, b], [a - 3, b + 7]);
    }
    // 머리
    const h = y; disc(r, '#17171d', 31, 18 + h, 19, 16); disc(r, shade, 47, 27 + h, 4, 5); disc(r, skin, 46.5, 26.5 + h, 3, 4); r(shade, 46, 26 + h, 2, 3);
    disc(r, shade, 29, 24 + h, 18, 13); disc(r, skin, 28, 23 + h, 17, 13);
    poly(r, '#6b6e78', [[42, 14 + h], [49, 15 + h], [48, 24 + h], [43, 25 + h]]); for (let q = 0; q < 9; q++) r(q % 2 ? '#8b8e96' : '#4c4f59', 43 + q % 3 * 2, 16 + h + q, 1, 1); // 밀어 올린 옆머리
    poly(r, '#17171d', [[25, 7 + h], [23, 13 + h], [18, 16 + h], [15, 25 + h], [11, 23 + h], [11, 14 + h], [17, 6 + h]]); // 왼쪽으로 넘긴 앞머리
    poly(r, '#17171d', [[25, 7 + h], [28, 12 + h], [34, 14 + h], [38, 19 + h], [44, 20 + h], [49, 15 + h], [44, 5 + h], [33, 2 + h]]); // 오른쪽
    line(r, '#17171d', 31, 12 + h, 33, 18 + h); line(r, '#17171d', 19, 14 + h, 18, 20 + h);
    line(r, '#5c6278', 16, 9 + h, 21, 6 + h, 2); line(r, '#4a4f63', 30, 5 + h, 38, 8 + h, 2); line(r, '#7c839c', 31, 5 + h, 35, 6 + h); line(r, '#3a3e4e', 40, 11 + h, 44, 13 + h);
    // 얼굴
    line(r, INK, 15, 20 + h, 20, 21 + h, 2); line(r, INK, 28, 21 + h, 35, 19 + h, 2);
    [[16, 24], [30, 24]].forEach(([x, ey], k) => { r('#fff', x - 1, ey + h, k ? 7 : 5, 7); r(INK, x, ey + h, 4, 7); r('#565c70', x + 1, ey + 4 + h, 2, 2); r('#fff', x, ey + 1 + h, 2, 2); });
    r('#ffb08e', 13, 31 + h, 4, 2); r('#ffb08e', 35, 31 + h, 5, 2); r('#9c4a38', 22, 33 + h, 4, 1); r('#9c4a38', 25, 32 + h, 1, 1);
  }), i * HERO_W, 0)));
}

/* ---------- 이스터 에그: 키위새 ---------- */
const kiwi = (step) => outlined(30, 24, (g, r) => {
  disc(r, '#7a5230', 18, 11, 9, 8); disc(r, '#9a6d42', 17, 9, 7, 5); disc(r, '#7a5230', 9, 9, 5, 5); disc(r, '#9a6d42', 8.5, 8, 3.5, 3);
  line(r, '#e9c98a', 5, 10, 0, 14, 1); r(INK, 7, 7, 2, 2); r('#fff', 7, 7, 1, 1); [[14, 8], [18, 12], [22, 9], [20, 5]].forEach(([x, y]) => r('#5c3b20', x, y, 1, 3)); r('#8fd14a', 20, 2, 4, 2); r('#c8f08a', 19, 1, 2, 2);
  r('#e9a84a', step ? 13 : 15, 18, 1, 4); r('#e9a84a', step ? 21 : 19, 18, 1, 4); r('#e9a84a', step ? 11 : 13, 22, 3, 1); r('#e9a84a', step ? 19 : 17, 22, 3, 1);
});

function sushi(fish, stripe) {
  return pixels(['...aaaaaaaa...', '.aaabbaabbaaa.', 'aabbaabbaabbaa', 'aaaaaaaaaaaaaa', '.rrrrrrrrrrrr.', '.rrsrrrsrrrsr.', '..rrrrrrrrrr..'], { a: fish, b: stripe, r: '#fffdf2', s: '#d5d3c6' });
}

function makeSprites() {
  SPR.beginner = drawPlayer('beginner'); SPR.thief = drawPlayer('thief'); SPR.kiwi = [kiwi(0), kiwi(1)];
  makePeople();
  SPR.bub = [0, .05, .14, .24, -.12].map((q) => bubbling(q));
  SPR.bubHurt = bubbling(.16, 'hurt');
  SPR.lord = darkLord();
  SPR.star = pixels(['....a....', '....a....', '...aba...', '..abbba..', 'aabbcbbaa', '..abbba..', '...aba...', '....a....', '....a....'], { a: '#eef4ff', b: '#93a5c4', c: '#2a2f45' });
  SPR.pearl = outlined(13, 13, (g, r) => { disc(r, '#9fc3ea', 6.5, 6.5, 5, 5); disc(r, '#e4f1ff', 6, 5.5, 3.5, 3.5); r('#fff', 4, 4, 2, 2); });
  SPR.icons = {
    key: pixels(['..aaaa........', '.abbbba.......', 'ab....ba......', 'ab....baaaaaaa', 'ab....bbbbbbbb', '.abbbba...a.a.', '..aaaa....b.b.'], { a: '#ffd95a', b: '#c98a1e' }),
    salmon: sushi('#ff9254', '#ffd0a8'), tuna: sushi('#d53a4b', '#f0808a'), shrimp: sushi('#ffc6bb', '#fff1ec'),
    book: pixels(['.aaaaaaaaaa.', 'abbbbbbbbbba', 'abccccccccba', 'abcddddddcba', 'abccccccccba', 'abcddddcccba', 'abccccccccba', 'abbbbbbbbbba', '.aaaaaaaaaa.'], { a: '#8a3fc0', b: '#c07bea', c: '#fff6df', d: '#8a7a9c' }),
    page: pixels(['aaaaaaaa..', 'abbbbbaaa.', 'abcccbbba.', 'abbbbbbba.', 'abcccccba.', 'abbbbbbba.', 'abccccbba.', 'abbbbbbba.', 'aaaaaaaaa.'], { a: '#c9a873', b: '#fff4d6', c: '#8a6a9c' }),
    record: outlined(16, 16, (g, r) => { disc(r, '#2b2733', 8, 8, 7, 7); disc(r, '#55506a', 6, 6, 3, 3); disc(r, '#ff6fb5', 8, 8, 3, 3); r('#fff', 7, 7, 2, 2); }),
    shard: pixels(['..aaaaaa...', '.abbbbbba..', 'abbccbbbba.', 'abbbbccbbda', 'abcccbbbdda', '.abbbbbdda.', '..addddda..'], { a: '#c9cfdf', b: '#9aa2bb', c: '#4d546e', d: '#6d7590' }),
    meso: outlined(13, 13, (g, r) => { disc(r, '#b87414', 6.5, 6.5, 5, 5); disc(r, '#ffc936', 6, 6, 4, 4); r('#fff2a8', 4, 4, 2, 3); r('#b87414', 6, 4, 1, 5); })
  };
}

/* =====================================================================
   지도 데이터
   ===================================================================== */
const slope = (x1, y1, x2, y2) => { const n = Math.ceil(Math.abs(y2 - y1) / 6); return Array.from({ length: n }, (_, i) => ({ x: x1 + (x2 - x1) * i / n, w: (x2 - x1) / n, y: Math.round(y1 + (y2 - y1) * (i + .5) / n), roof: true })); };
const stairs = (x, base, dir) => [0, 1, 2, 3].map((i) => ({ x: x + i * 14, w: 14, y: base + 12 * (dir > 0 ? i + 1 : 3 - i) }));
const CITY = {
  id: 'city', name: '커닝시티', sub: '빅토리아 로드', W: 2660,
  floors: [
    ...stairs(364, 0, 1), { x: 420, w: 480, y: 48 }, ...stairs(900, 0, -1),
    { x: 556, w: 84, y: 136 }, { x: 640, w: 86, y: 92 }, { x: 985, w: 156, y: 70 },
    { x: 1564, w: 48, y: 36 }, { x: 1612, w: 200, y: 72 }, { x: 1824, w: 62, y: 114 },
    ...stairs(1824, 0, 1), { x: 1880, w: 220, y: 48 }, ...stairs(2100, 0, -1),
    { x: 2174, w: 90, y: 44 }, { x: 2282, w: 84, y: 90 }, { x: 2184, w: 74, y: 134 },
    // 담장과 지붕
    { x: 26, w: 336, y: 74 }, { x: 1150, w: 262, y: 116 }, { x: 1425, w: 55, y: 80 }, { x: 734, w: 152, y: 149 },
    ...slope(440, 132, 492, 186), { x: 492, w: 74, y: 186 }, ...slope(566, 186, 616, 132), { x: 752, w: 128, y: 170 },
    { x: 1742, w: 74, y: 152 }, { x: 1588, w: 246, y: 196 }, { x: 1690, w: 42, y: 234 },
    { x: 2270, w: 74, y: 180 }, { x: 2186, w: 70, y: 224 }, { x: 2160, w: 222, y: 268 }, ...slope(2392, 210, 2424, 250), { x: 2424, w: 182, y: 250 }, ...slope(2606, 250, 2636, 210)
  ],
  mobs: [[200, 340, 0], [440, 600, 48], [600, 740, 48], [960, 1200, 0], [1300, 1420, 0], [1470, 1555, 0], [1900, 2080, 48], [2150, 2270, 0], [2270, 2390, 0]]
};
// 물탱크 아래에 숨은 맵
const SECRET = { id: 'secret', name: '폐쇄된 방탈출 창고', sub: '아무도 모르는 곳', W: 1180, mobs: [], floors: [{ x: 200, w: 120, y: 44 }, { x: 360, w: 130, y: 88 }, { x: 540, w: 140, y: 44 }, { x: 730, w: 120, y: 76 }, { x: 900, w: 100, y: 116 }, { x: 1040, w: 110, y: 60 }] };
const HIDEOUT = { id: 'hideout', name: '도둑들의 아지트', sub: '숨겨진 지역을 발견했습니다', W: 780, floors: [{ x: 268, w: 196, y: 30 }, { x: 486, w: 86, y: 60 }, { x: 566, w: 48, y: 22 }, { x: 578, w: 24, y: 44 }], mobs: [] };

/* =====================================================================
   커닝시티 배경
   ===================================================================== */
const DEEP = 350, UNDER = 110;
const WANTED = [92, 206];
const BOARDS = [[756, 198, 118, 54, 170], [1594, 224, 88, 50, 196], [2438, 264, 156, 60, 250]]; // 옥상 광고판: x, 아래 높이, 너비, 높이, 지붕
let farSky, midSky, cityArt, hideArt, secretArt;

function bricks(r, x, y, w, h, seed, dim) {
  const rnd = seeded(seed), c = dim ? ['#5d3a22', '#8a5a34', '#9c693c', '#4b2d1a', '#7c4e2c'] : ['#6b3a1c', '#bd7238', '#cc8347', '#7d431f', '#ab6230'];
  r(c[0], x, y, w, h);
  for (let j = 0; j * 7 < h; j++) for (let i = x - (j % 2) * 8; i < x + w; i += 16) {
    const v = rnd(), a = Math.max(x, i), b = Math.min(x + w, i + 15), k = v > .95 ? c[3] : v > .7 ? c[2] : v > .4 ? c[4] : c[1];
    if (b <= a) continue;
    const bh = Math.min(6, h - j * 7); r(k, a, y + j * 7, b - a, bh); if (v <= .95 && bh > 1) r(dim ? '#ad7a48' : '#dc9a5c', a, y + j * 7, b - a, 1);
  }
}

function lattice(r, x, top, w, bottom) {
  r('#4c2a18', x, top, w, bottom - top); r('#9a5a34', x + 1, top, 3, bottom - top); r('#9a5a34', x + w - 4, top, 3, bottom - top);
  for (let y = top; y < bottom; y += w) { line(r, '#b8703f', x + 3, y, x + w - 4, Math.min(bottom, y + w), 2); line(r, '#7d4527', x + w - 4, y, x + 3, Math.min(bottom, y + w), 2); }
}

function makeSkies() {
  farSky = sheet(640, 260, (g, r) => { // 먼 스모그 속 건물
    const rnd = seeded(31);
    for (let x = 0; x < 640;) { const w = Math.min(640 - x, 24 + Math.floor(rnd() * 34)), h = 80 + Math.floor(rnd() * 110); r('#7f9a9d', x, 260 - h, w, h); r('#8da8a8', x, 260 - h, 3, h); if (rnd() > .5) r('#7f9a9d', x + 8, 248 - h, 2, 12); for (let y = 268 - h; y < 250; y += 9) for (let i = x + 5; i < x + w - 4; i += 7) if (rnd() > .7) r('#a9bfb6', i, y, 3, 4); x += w; }
  });
  midSky = sheet(900, 340, (g, r) => { // 철골 위 콘크리트 집과 크레인
    [[90, 1], [540, 0]].forEach(([x, big]) => {
      const t = big ? 96 : 130; [0, 34, 92, 128].forEach((d) => lattice(r, x + d, t + 60, 20, 340));
      r('#34424a', x - 12, t + 8, 180, 62); r('#c4ccbf', x - 10, t + 10, 176, 58); r('#8b9a98', x + 80, t + 10, 86, 58);
      poly(r, '#34424a', [[x - 22, t + 12], [x + 24, t - 42], [x + 104, t - 42], [x + 104, t + 12]]); poly(r, '#dfe3d2', [[x - 18, t + 9], [x + 26, t - 39], [x + 62, t - 39], [x + 34, t + 9]]); poly(r, '#98a7a4', [[x + 36, t + 9], [x + 64, t - 39], [x + 101, t - 39], [x + 101, t + 9]]);
      [-26, -10].forEach((d) => { r('#5c6b70', x + 2 - d, t + d, 40, 5); r('#eef0e2', x + 2 - d, t + d, 40, 2); });
      for (let i = 0; i < 7; i++) r('#e6eadc', x + 78 + i * 8, t + 60 - i * 8, 14, 4);
      r('#2f3b42', x + 14, t + 30, 18, 26); r('#2f3b42', x + 122, t + 18, 32, 26); for (let i = 0; i < 32; i += 4) r('#71828a', x + 122 + i, t + 18, 1, 26);
      g.font = BOLD; g.fillStyle = '#6f807f'; g.fillText(big ? 'C-5' : 'C-7', x + 84, t + 2);
    });
  });
}

function drawCity() {
  cityArt = sheet(CITY.W, DEEP + UNDER, (g, r) => {
    const G = DEEP;
    const box = (c, x, top, w, h) => r(c, x, G - top, w, h);
    const P = (c, pts) => poly(r, c, pts.map(([x, y]) => [x, G - y]));
    const text = (s, x, y, color) => { g.font = BOLD; g.textAlign = 'center'; g.fillStyle = color; g.fillText(s, x, G - y); };
    const sign = (s, x, y, w, back, color) => { box(INK, x - w / 2 - 2, y + 2, w + 4, 22); box('#fff', x - w / 2 - 1, y + 1, w + 2, 20); box(back, x - w / 2, y, w, 18); text(s, x, y - 13, color || '#fff'); };
    const fan = (x, y) => { box(INK, x, y, 22, 20); box('#d9dcd0', x + 1, y - 1, 20, 18); disc(r, '#4a555a', x + 11, G - y + 10, 8, 8); disc(r, '#8b979a', x + 11, G - y + 10, 6, 6); line(r, '#2f383d', x + 6, G - y + 5, x + 15, G - y + 14, 2); line(r, '#2f383d', x + 15, G - y + 5, x + 6, G - y + 14, 2); };
    const slit = (x, y, w, h) => { box(INK, x, y, w, h); box('#59686e', x + 1, y - 1, w - 2, h - 2); for (let i = 3; i < h - 2; i += 3) box('#9fb0ae', x + 2, y - i, w - 4, 1); };
    const wall = (x, y, w, h) => { box(INK, x - 1, y + h + 1, w + 2, h + 1); box('#cfd1c2', x, y + h, w, h); box('#a4aaa0', x + w * .62 | 0, y + h, w - (w * .62 | 0), h); box('#7f8986', x + w - 10, y + h, 10, h); box('#eceddd', x, y + h, w, 2); const rnd = seeded(x + 3); for (let i = 0; i < w * h / 260; i++) box('#b9bdaf', x + 3 + rnd() * (w - 16) | 0, y + 4 + rnd() * (h - 8) | 0, 4 + rnd() * 6 | 0, 1); };
    const pipe = (x1, y1, x2, y2) => { const h = y1 === y2; const a = Math.min(x1, x2), t = Math.max(y1, y2), n = h ? Math.abs(x2 - x1) : Math.abs(y2 - y1); if (h) { box(INK, a, t + 1, n, 10); box('#7d8a8c', a, t, n, 8); box('#d5dbd3', a, t - 1, n, 2); for (let i = 0; i < n; i += 40) { box(INK, a + i, t + 2, 7, 12); box('#a9b4b1', a + i + 1, t + 1, 5, 10); } } else { box(INK, a, t, 10, n); box('#7d8a8c', a + 1, t, 8, n); box('#d5dbd3', a + 2, t, 2, n); for (let i = 4; i < n; i += 40) { box(INK, a - 1, t - i, 12, 7); box('#a9b4b1', a, t - i - 1, 10, 5); } } };
    const pole = (x, b) => { box(INK, x - 1, b + 214, 11, 214); box('#b4b5a6', x, b + 214, 9, 214); box('#dfdfce', x + 1, b + 214, 2, 214); box('#7e8279', x + 7, b + 214, 2, 214); for (let i = 60; i < 200; i += 18) box(INK, x - 3, b + i, 15, 1); [206, 190].forEach((y, i) => { box(INK, x - 24 + i * 6, b + y, 58 - i * 12, 5); box('#5d7075', x - 23 + i * 6, b + y - 1, 56 - i * 12, 2); for (let k = 0; k < 6 - i; k++) box('#2f3b42', x - 22 + i * 6 + k * 10, b + y + 5, 4, 5); }); box(INK, x - 18, b + 166, 18, 30); box('#4a4a4e', x - 17, b + 165, 16, 28); box('#85868a', x - 15, b + 162, 2, 22); for (let i = 0; i < 24; i += 8) { box('#e9c21f', x, b + 40 - i, 9, 4); box(INK, x, b + 36 - i, 9, 4); } };
    const booth = (x, b) => { box(INK, x - 1, b + 74, 46, 74); box('#2f8f86', x, b + 73, 44, 73); box('#6fcdbd', x, b + 73, 44, 12); box('#21655f', x + 2, b + 59, 40, 2); text('Phone', x + 22, b + 62, '#0f3d3a'); box('#9fd8d6', x + 4, b + 56, 36, 48); box('#c9f0ea', x + 7, b + 54, 8, 44); box('#21655f', x + 21, b + 56, 2, 50); box('#e08a2c', x + 26, b + 44, 10, 16); box(INK, x + 28, b + 42, 5, 4); };
    const poster = (s, x, y, c) => { box(INK, x, y, 38, 28); box('#efe9d6', x + 1, y - 1, 36, 26); text(s, x + 19, y - 12, c || '#9d2c20'); box('#a9a28e', x + 6, y - 16, 26, 2); box('#a9a28e', x + 6, y - 20, 18, 2); };
    const barrier = (x, b) => { box(INK, x, b + 24, 5, 24); box(INK, x + 40, b + 24, 5, 24); box(INK, x - 4, b + 26, 53, 13); for (let i = 0; i < 51; i++) for (let j = 0; j < 11; j++) if (((i + j) % 14) < 7) box('#f3cd22', x - 3 + i, b + 25 - j, 1, 1); };
    const hydrant = (x, b) => { box(INK, x, b + 18, 12, 18); box('#c1492b', x + 1, b + 17, 10, 17); box('#ef8258', x + 3, b + 16, 2, 14); box(INK, x - 2, b + 12, 16, 5); box('#c1492b', x - 1, b + 11, 14, 3); };
    const sewer = (x, y) => { disc(r, INK, x, G - y, 17, 17); disc(r, '#8f9896', x, G - y, 16, 16); disc(r, '#30383a', x, G - y, 12, 12); for (let i = -8; i <= 8; i += 5) r('#66706f', x + i, G - y - 10, 2, 20); };
    const plank = (x, y, w, b) => { [x + 6, x + w - 10].forEach((i) => { box(INK, i, y, 5, y - b); box('#8a5a34', i + 1, y, 3, y - b); }); for (let q = b + 14; q < y - 12; q += 28) { box(INK, x + 6, q, w - 12, 4); box('#a9713f', x + 7, q - 1, w - 14, 2); } box(INK, x, y + 1, w, 10); box('#c08a4c', x + 1, y, w - 2, 7); box('#ecc583', x + 1, y, w - 2, 2); };
    const block = (x, w, y, seed) => { bricks(r, x, G - y, w, y, seed); for (let i = x; i < x + w; i += 12) { box(INK, i, y + 1, Math.min(12, x + w - i), 1); box('#eab074', i, y, Math.min(11, x + w - i), 3); box('#8b4d25', i, y - 3, Math.min(11, x + w - i), 1); } };
    const crate = (x, w, h, c, d, l) => { box(INK, x, h, w, h); box(c, x + 1, h - 1, w - 2, h - 1); box(l, x + 1, h - 1, w - 2, 2); for (let i = x + 9; i < x + w - 6; i += 9) box(d, i, h - 3, 1, h - 5); box(d, x + w - 4, h - 1, 3, h - 1); };

    // 뒤쪽 담장과 그래피티
    const fence = (x, w, b, h) => { box(INK, x - 1, b + h + 1, w + 2, h + 1); box('#c3c5b6', x, b + h, w, h); box('#e4e4d5', x, b + h, w, 3); box('#9da296', x, b + 8, w, 8); const rnd = seeded(x); for (let i = 0; i < 14; i++) box('#adb0a2', x + rnd() * (w - 12) | 0, b + 12 + rnd() * (h - 20) | 0, 9, 1); };
    fence(26, 336, 0, 74); fence(1150, 262, 0, 116); fence(2136, 260, 0, 66);

    // 무기점: 푸른 지붕 집
    wall(452, 48, 150, 86); P(INK, [[440, 132], [492, 186], [566, 186], [616, 132]]); P('#8197a8', [[444, 134], [493, 183], [530, 183], [528, 134]]); P('#5b7386', [[530, 134], [532, 183], [565, 183], [611, 134]]);
    for (let i = 0; i < 6; i++) line(r, '#a9bcc8', 452 + i * 9, G - 138, 496 + i * 6, G - 180); box(INK, 506, 168, 30, 24); box('#3a4a55', 508, 166, 26, 20); box('#e9ebdd', 508, 166, 26, 2);
    slit(464, 122, 22, 22); slit(492, 122, 22, 22); sign('무기점', 480, 96, 54, '#c93a26'); box(INK, 536, 98, 26, 50); box('#46545a', 538, 96, 22, 48); box('#ffd95a', 555, 74, 2, 3); fan(572, 88); pipe(604, 48, 604, 130);
    // 병원
    wall(752, 48, 128, 122); sign('병원', 774, 190, 40, '#3f9e3a'); [[764, 158], [840, 158]].forEach(([x, y]) => slit(x, y, 26, 18));
    // 레코드 가게가 붙은 그래피티 담장
    const spray = (s, x, y, size, c1, c2) => { g.font = `bold ${size}px Galmuri`; g.textAlign = 'center'; for (const [a, b, c] of [[-2, 0, INK], [2, 0, INK], [0, -2, INK], [0, 2, INK], [3, 3, c2], [0, 0, c1]]) { g.fillStyle = c; g.fillText(s, x + a, G - y + b); } };
    spray('NMIXX', 1364, 78, 24, '#ff8ac4', '#4a4fd0'); disc(r, '#ffd23f', 1396, G - 104, 5, 5);
    // 카페 건물과 비상계단
    wall(1588, 0, 246, 196); for (let k = 0; k < 2; k++) { const y = 150 - k * 46 + 24; for (let i = 0; i < 7; i++) box(i % 2 ? '#e9ebdd' : '#c3c8bd', 1746 + i * 10, y - 30 + i * 5, 12, 4); line(r, INK, 1746, G - y + 10, 1816, G - y - 24); }
    [[1604, 178], [1640, 178]].forEach(([x, y]) => slit(x, y, 24, 24)); fan(1690, 178); fan(1720, 126); sign('禁城', 1614, 216, 40, '#f5efe0', '#c42d20'); sign('PC방', 1808, 132, 38, '#e8f1ff', '#2456b8');
    box(INK, 1690, 234, 42, 36); box('#c9992e', 1691, 233, 40, 34); box('#f0d076', 1695, 233, 6, 34); box('#8f6718', 1722, 233, 9, 34);
    // 철골
    [2170, 2246, 2300, 2350].forEach((x) => lattice(r, x, G - 250, 20, G)); box(INK, 2160, 268, 222, 20); box('#c4ccbf', 2162, 266, 218, 16); box('#8b9a98', 2162, 256, 218, 6);
    // 마지막 건물: JAZZ 바
    wall(2404, 0, 220, 214); P(INK, [[2392, 210], [2424, 250], [2606, 250], [2636, 210]]); P('#9aa7a0', [[2397, 212], [2426, 247], [2604, 247], [2630, 212]]); [[2418, 184], [2584, 184], [2418, 120], [2584, 120]].forEach(([x, y]) => slit(x, y, 26, 30)); pipe(2560, 0, 2560, 206); fan(2526, 176);

    [150, 960, 1500, 2116].forEach((x) => pole(x, 0));

    // 벽돌 언덕과 계단
    CITY.floors.forEach((f) => { if (f.w === 14 || f.y === 48) block(f.x, f.w, f.y, f.x + 7); });
    plank(556, 136, 84, 48); plank(640, 92, 86, 48);

    // 1) 수배서 담장
    const wanted = (x, y) => { box(INK, x, y, 54, 64); box('#f1e4bf', x + 1, y - 1, 52, 62); text('WANTED', x + 27, y - 13, '#9d2c20'); box('#c9a873', x + 7, y - 17, 40, 38); box('#a9a28e', x + 8, y - 57, 38, 2); };
    WANTED.forEach((x) => wanted(x, 70));     booth(302, 0); hydrant(350, 0);
    // 2) 초밥 포장마차
    const B = 48; box(INK, 742, B + 82, 5, 82); box(INK, 874, B + 82, 5, 82); box(INK, 734, B + 34, 152, 34); box('#a8683b', 735, B + 33, 150, 32); box('#d99a58', 735, B + 33, 150, 5); box('#7a4628', 735, B + 5, 150, 4);
    for (let i = 0; i < 9; i++) { box(INK, 730 + i * 18, B + 101, 19, 25); box(i % 2 ? '#f7efe0' : '#d64533', 731 + i * 18, B + 100, 17, 22 - (i % 2)); } box('#8f2a28', 731, B + 100, 161, 3);
    ['salmon', 'tuna', 'shrimp'].forEach((k, i) => g.drawImage(SPR.icons[k], 836 + i * 16, G - B - 43)); [748, 862].forEach((x) => { box(INK, x, B + 74, 12, 16); box('#ff7c4d', x + 1, B + 73, 10, 14); box('#ffd38a', x + 4, B + 71, 4, 10); });
    // 지하철역
    box(INK, 984, 71, 158, 71); box('#3c4a55', 986, 60, 154, 60); box('#1f2a33', 1000, 48, 126, 48); for (let i = 0; i < 6; i++) { box('#8b989c', 1008 + i * 8, 40 - i * 6, 110 - i * 16, 6); box('#56646a', 1008 + i * 8, 35 - i * 6, 110 - i * 16, 1); }
    [990, 1126].forEach((x) => { box(INK, x, 52, 10, 52); box('#9aa7aa', x + 1, 52, 7, 52); }); box('#1e61c9', 985, 70, 156, 18); box('#6aa5ff', 985, 70, 156, 2); text('SUBWAY STATION', 1063, 56, '#fff');
    // 3) 엔믹스 레코드 가게
    box(INK, 1226, 34, 88, 34); box('#4b3f78', 1227, 33, 86, 33); box('#7d6bc0', 1227, 33, 86, 3); for (let i = 0; i < 3; i++) g.drawImage(SPR.icons.record, 1233 + i * 27, G - 26); hydrant(1424, 0);
    // 4) 신념의 비석
    box(INK, 1410 + 4, 12, 76, 12); box('#7c8199', 1415, 11, 74, 11); box('#aab0c6', 1415, 11, 74, 3); box(INK, 1424, 80, 56, 69); box(INK, 1430, 86, 44, 8); box('#8b91aa', 1425, 79, 54, 68); box('#8b91aa', 1431, 85, 42, 8); box('#b9bfd4', 1427, 81, 4, 66); box('#646a84', 1473, 78, 6, 66); [62, 50, 38].forEach((y, i) => box('#525873', 1438, y, [28, 18, 28][i], 3)); barrier(1520 - 14, 0);
    // 5) 버스킹 컨테이너
    crate(1564, 48, 36, '#c28a3e', '#8d5c2b', '#e6b866'); crate(1612, 200, 72, '#c04a34', '#8a2f24', '#e8806a'); text('LUCY LIVE', 1712, 30, '#fff0c0'); box(INK, 1776, 96, 24, 24); box('#3b3550', 1777, 95, 22, 22); disc(r, '#8379a0', 1788, G - 84, 7, 7); box(INK, 1702, 112, 2, 40); box('#cfd6e6', 1699, 116, 7, 6); plank(1824, 114, 62, 48);
    // 6) 비급서 서점
    box('#8a3f5f', 1932, B + 5, 116, 5); box('#e08aa6', 1932, B + 5, 116, 2); [1940, 1954, 2022].forEach((x) => g.drawImage(SPR.icons.book, x, G - B - 15)); booth(2050, 48); poster('비급', 1900, 100, '#5d3f86');
    // 발판과 소품
    plank(2174, 44, 90, 0); plank(2282, 90, 84, 0); plank(2184, 134, 74, 0); barrier(2388 - 60, 0);
    // 7) 잠긴 철문
    sign('JAZZ BAR', 2490, 138, 84, '#2e2a48', '#ffd95a'); box(INK, 2450, 98, 80, 98); for (let i = 0; i < 76; i++) for (let j = 0; j < 8; j++) box(((i + j) % 14) < 7 ? '#f3cd22' : INK, 2452 + i, 96 - j, 1, 1); box('#6b7590', 2456, 87, 68, 87); box('#a3aec9', 2456, 87, 4, 87); box('#4b5470', 2464, 80, 52, 34); box('#4b5470', 2464, 40, 52, 34); box('#ffd95a', 2509, 46, 7, 10); box(INK, 2511, 42, 3, 4);
    // 지붕으로 가는 발판과 옥상 광고판
    const ledge = (x, y, w) => { box(INK, x, y + 1, w, 8); box('#7d8a8c', x + 1, y, w - 2, 5); box('#d5dbd3', x + 1, y, w - 2, 2); for (let i = x + 6; i < x + w - 4; i += 12) line(r, INK, i, G - y + 8, i + 6, G - y + 14); };
    ledge(1742, 152, 74); ledge(2270, 180, 74); ledge(2186, 224, 70);
    BOARDS.forEach(([x, y, w, h, base]) => { for (let i = x + 8; i < x + w; i += w - 20) { box(INK, i, y, 5, y - base); box('#6b7275', i + 1, y, 2, y - base); } box(INK, x - 4, y + h + 4, w + 8, h + 8); box('#4b4f63', x - 3, y + h + 3, w + 6, h + 6); box('#2a2c3a', x, y + h, w, h); });
    // 전깃줄
    [[0, 150], [160, 960], [970, 1500], [1510, 2116], [2126, 2660]].forEach(([a, b]) => { for (let x = a; x < b; x++) { const s = Math.round(Math.sin((x - a) / (b - a) * Math.PI) * 20); r(INK, x, G - 196 + s, 1, 1); r('#4a4a44', x, G - 180 + s, 1, 1); } });

    // 바닥 벽돌
    bricks(r, 0, G, CITY.W, UNDER, 5); for (let i = 0; i < CITY.W; i += 12) { r(INK, i, G - 1, 12, 1); r('#eab074', i, G, 11, 3); r('#8b4d25', i, G + 3, 11, 1); }
    pipe(20, -22, 330, -22); pipe(1160, -26, 1540, -26); pipe(1800, -20, 2140, -20); [620, 662, 704, 2440, 2560].forEach((x) => sewer(x, -21));
  });
}

/* =====================================================================
   도둑들의 아지트 배경
   ===================================================================== */
function drawHideout() {
  const W = HIDEOUT.W;
  hideArt = sheet(W, DEEP + UNDER, (g, r) => {
    const G = DEEP, box = (c, x, top, w, h) => r(c, x, G - top, w, h);
    bricks(r, 0, 0, W, G, 12, true); r('#1a0f0a', 0, 0, W, G - 260); g.globalAlpha = .35; r('#120a08', 0, 0, W, G); g.globalAlpha = 1;
    // 파란 네온 바
    box(INK, 24, 190, 220, 190); box('#17415c', 26, 188, 216, 188); box('#1f6e97', 26, 188, 216, 40); for (let i = 0; i < 188; i += 8) box('#143a52', 26, i, 216, 1);
    [[40, 140], [40, 104]].forEach(([x, y], k) => { box('#5cc3e8', x, y, 110, 4); box('#0e2b3d', x, y + 30, 110, 30); const c = ['#d6742e', '#cfe8d0', '#8c5fd0', '#e8c04a', '#5fb08a', '#d04a5a']; for (let i = 0; i < 9; i++) { const h = 12 + (i * 7 + k * 5) % 10; box(INK, x + 5 + i * 11, y + h + 5, 7, h + 5); box(c[(i + k * 2) % 6], x + 6 + i * 11, y + h, 5, h); box('#fff', x + 7 + i * 11, y + h - 2, 1, h - 5); } });
    box(INK, 34, 44, 176, 44); box('#2ba2d0', 36, 42, 172, 42); box('#9defff', 36, 42, 172, 4); g.globalAlpha = .5; box('#8ff0ff', 60, 34, 110, 26); g.globalAlpha = 1;
    [62, 100, 138, 176].forEach((x) => { box(INK, x - 10, 32, 22, 7); box('#3a68b8', x - 9, 31, 20, 4); box('#aebfd0', x, 25, 3, 21); box('#aebfd0', x - 6, 4, 15, 3); });
    // 파란 기둥
    [246].forEach((x) => { box(INK, x, 200, 18, 200); box('#3f5fa8', x + 1, 200, 16, 200); box('#8fb0ee', x + 3, 200, 3, 200); box('#26407c', x - 4, 8, 26, 8); box('#26407c', x - 4, 200, 26, 8); });
    // 권투 링
    [[276, '#cf6236'], [466, '#cf6236']].forEach(([x, c]) => { box(INK, x - 1, 200, 18, 200); box(c, x, 200, 16, 200); box('#f09a68', x + 3, 200, 2, 200); box('#8d3a1c', x + 12, 200, 4, 200); });
    box(INK, 266, 31, 200, 31); box('#3f8fbe', 268, 30, 196, 30); box('#a8def5', 268, 30, 196, 5); box('#2b6a92', 268, 8, 196, 8);
    [270, 364, 454].forEach((x) => { box(INK, x - 1, 78, 10, 48); box('#2f6fb0', x, 77, 8, 47); box('#d8402e', x - 2, 70, 12, 12); }); [70, 58, 46].forEach((y) => { box('#f4f0e2', 278, y, 178, 2); box('#8f8a7c', 278, y - 2, 178, 1); });
    // 철망과 통
    box(INK, 486, 78, 66, 78); box('#3a2a20', 488, 76, 62, 76); for (let i = -76; i < 62; i += 8) for (let j = 0; j < 76; j++) { const a = i + j, b = 62 - a; if (a >= 0 && a < 62) box('#a9a596', 488 + a, 76 - j, 1, 1); if (b >= 0 && b < 62) box('#7a776c', 488 + b, 76 - j, 1, 1); }
    // 환풍기 문(돌아가는 길은 왼쪽 사다리)
    box(INK, 706, 110, 56, 110); box('#b7b5a8', 708, 108, 52, 108); box('#8a887d', 712, 104, 44, 44); disc(r, '#2f3030', 734, G - 82, 18, 18); box('#8a887d', 712, 54, 44, 48); box('#5c5a52', 716, 50, 36, 40);
    [6, 18].forEach((x) => box('#c9cdc6', x, 230, 3, 230)); for (let y = 6; y < 230; y += 12) box('#8f9894', 6, y, 15, 3);
    // 천장 철제 보와 배관
    box(INK, 0, 226, W, 28); box('#8f8d84', 0, 224, W, 24); box('#c9c6ba', 0, 224, W, 3); box('#55534c', 0, 203, W, 3); for (let x = 30; x < W; x += 96) { box('#55534c', x, 222, 22, 20); box('#d9d6ca', x - 3, 222, 3, 20); }
    [0, 1].forEach((k) => { const y = 262 + k * 36; box(INK, 0, y, W, 20); box('#75787a', 0, y - 1, W, 17); box('#c9cdca', 0, y - 4, W, 3); for (let x = 40 + k * 60; x < W; x += 120) { box(INK, x, y + 3, 14, 26); box('#a0a5a3', x + 1, y + 2, 12, 23); } });
    // 나무 상자
    [[566, 22], [590, 22], [578, 44]].forEach(([x, y]) => { box(INK, x, y, 24, 22); box('#9a6330', x + 1, y - 1, 22, 20); box('#c98d4d', x + 1, y - 1, 22, 3); line(r, '#6b401b', x + 2, G - y + 4, x + 20, G - y + 18, 2); });
    // 다크로드와 마주 보는 발판
    [492, 560].forEach((x) => { box(INK, x, 60, 6, 60); box('#8a5a34', x + 1, 60, 4, 60); }); box(INK, 486, 61, 86, 10); box('#c08a4c', 487, 60, 84, 7); box('#ecc583', 487, 60, 84, 2);
    // 바닥
    r(INK, 0, G - 1, W, UNDER); r('#c7aa9c', 0, G, W, 6); r('#8d7266', 0, G + 6, W, 8); r('#6f6d66', 0, G + 16, W, UNDER); r('#a5a297', 0, G + 16, W, 3); for (let x = 60; x < W; x += 104) { r('#3f3d39', x, G + 19, 24, UNDER); r('#b9b6aa', x - 3, G + 19, 3, UNDER); }
  });
}

/* =====================================================================
   폐쇄된 방탈출 창고 배경
   ===================================================================== */
function drawSecret() {
  secretArt = sheet(SECRET.W, DEEP + UNDER, (g, r) => {
    const G = DEEP, W = SECRET.W, box = (c, x, top, w, h) => r(c, x, G - top, w, h), rnd = seeded(77);
    r('#1c1a22', 0, 0, W, G); for (let x = 0; x < W; x += 74) { box('#3d3a47', x, 250, 72, 250); box('#4a4655', x, 250, 72, 2); box('#322f3b', x + 70, 250, 2, 250); for (let i = 0; i < 16; i++) box(rnd() > .5 ? '#46424f' : '#35323e', x + 3 + rnd() * 58 | 0, 8 + rnd() * 236 | 0, 3 + rnd() * 8 | 0, 1); }
    box('#221f29', 0, 122, W, 5); box('#5c5666', 0, 124, W, 2); for (let i = 0; i < 34; i++) { const x = rnd() * W | 0, h = 14 + rnd() * 50 | 0; box('#2b2832', x, 250, 2, h); }
    box(INK, 0, 262, W, 14); box('#6d5a4a', 0, 261, W, 11); box('#9a8068', 0, 261, W, 2);
    [14, 32].forEach((x) => box('#a9aeb0', x, 260, 3, 260)); for (let y = 8; y < 260; y += 13) box('#7d8588', 14, y, 21, 3); // 올라가는 사다리
    // 선반
    SECRET.floors.forEach((f) => { [f.x + 5, f.x + f.w - 11].forEach((x) => { box(INK, x, f.y, 6, f.y); box('#6a5140', x + 1, f.y, 4, f.y); }); box(INK, f.x, f.y + 1, f.w, 10); box('#8a6a4c', f.x + 1, f.y, f.w - 2, 7); box('#c09a70', f.x + 1, f.y, f.w - 2, 2); });
    // 낡은 소품: 자물쇠 궤짝, 괘종시계, 마네킹 머리, 쌓인 상자
    const chest = (x, y) => { box(INK, x, y + 24, 40, 24); box('#7a4a2a', x + 1, y + 23, 38, 22); box('#a56a3c', x + 1, y + 23, 38, 4); box('#c9a24a', x + 17, y + 18, 6, 8); box(INK, x + 19, y + 15, 2, 3); }; chest(232, 44); chest(600, 44); chest(780, 76); chest(1000, 0);
    box(INK, 690, 104, 30, 104); box('#5a3826', 691, 103, 28, 102); disc(r, '#e8dcb8', 705, G - 86, 10, 10); line(r, INK, 705, G - 86, 705, G - 93); line(r, INK, 705, G - 86, 710, G - 84); box('#241510', 696, 68, 18, 54);
    [[392, 88], [930, 116]].forEach(([x, y]) => { box('#8d8580', x + 6, y + 8, 6, 8); disc(r, '#cfc4b8', x + 9, G - y - 16, 8, 10); r('#5b534e', x + 5, G - y - 18, 3, 2); r('#5b534e', x + 11, G - y - 18, 3, 2); });
    [[340, 0], [500, 0], [522, 0], [510, 22], [860, 0], [882, 0], [1120, 0]].forEach(([x, y]) => { box(INK, x, y + 22, 24, 22); box('#80603f', x + 1, y + 21, 22, 20); box('#a98459', x + 1, y + 21, 22, 3); line(r, '#543a22', x + 2, G - y - 17, x + 20, G - y - 3, 2); });
    r(INK, 0, G - 1, W, 1); r('#5a5560', 0, G, W, UNDER); r('#7d7684', 0, G, W, 3); for (let x = 0; x < W; x += 46) r('#48444e', x, G + 3, 2, UNDER);
  });
}

/* ---------- PBR 재질표: [x, 지면 기준 높이, 너비, 높이, 거칠기, 금속성] ---------- */
function makeMaterials() {
  const metal = (x, y, w, h, r) => [x, y, w, h, r || .3, .9];
  PBR.add('city', cityArt, DEEP, [
    [440, 186, 176, 54, .45, .4], [1424, 86, 56, 86, .4, 0], [1564, 36, 48, 36, .7, 0], metal(1612, 72, 200, 72, .38), metal(1690, 234, 42, 36, .28),
    ...[2170, 2246, 2300, 2350].map((x) => metal(x, 250, 20, 250, .55)), metal(302, 74, 46, 74, .22), metal(2050, 122, 46, 74, .22), metal(984, 71, 158, 71, .35), metal(2450, 98, 80, 98, .32),
    metal(20, -20, 310, 13, .25), metal(1160, -24, 380, 13, .25), metal(1800, -18, 340, 13, .25), metal(603, 131, 12, 83, .25), metal(2559, 207, 12, 207, .25), ...[620, 662, 704, 2440, 2560].map((x) => metal(x - 17, -4, 35, 35, .35))
  ], { ambient: [.5, .52, .58], sun: [.62, .55, .42], dir: [.45, -.5, .8] });
  PBR.add('hideout', hideArt, DEEP, [
    metal(0, 226, HIDEOUT.W, 28, .42), metal(0, 264, HIDEOUT.W, 26, .22), metal(0, 300, HIDEOUT.W, 26, .22), metal(246, 200, 18, 200, .35), metal(275, 200, 18, 200, .45), metal(465, 200, 18, 200, .45),
    [34, 44, 176, 44, .16, .3], [26, 188, 216, 144, .35, .1], metal(266, 31, 200, 31, .4), metal(706, 110, 56, 110, .3), metal(486, 78, 66, 78, .3), [0, 0, HIDEOUT.W, 16, .28, 0], metal(0, -16, HIDEOUT.W, 94, .45)
  ], { ambient: [.4, .37, .38], sun: [.12, .11, .13], dir: [0, -.5, .8] });
  PBR.add('secret', secretArt, DEEP, [metal(14, 260, 21, 260, .35), ...SECRET.floors.map((f) => [f.x, f.y + 1, f.w, 10, .6, 0]), [0, 0, SECRET.W, 110, .3, .1]], { ambient: [.2, .2, .27], sun: [.05, .05, .08], dir: [0, -.5, .8] });
}
