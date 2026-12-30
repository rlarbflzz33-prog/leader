// 배경 픽셀아트: 480x270 크기로 그린 뒤 CSS로 확대한다.
(() => {
  const W = 480, H = 270, CX = 240;
  const canvas = document.getElementById('bg');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  /* ---------- 그리기 도구 ---------- */
  const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
  const palette = s => s.split(' ').map(hex);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  // 항상 같은 그림이 나오도록 좌표로 만드는 난수
  const hash = (x, y = 0) => {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
  const dither = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
  // 0~1 밝기를 팔레트 색으로 바꾼다. 색 경계는 디더링으로 섞는다
  const shade = (pal, v, x, y, soft = 0.6) =>
    pal[clamp(Math.floor(v * pal.length + (dither(x, y) - 0.5) * soft), 0, pal.length - 1)];

  const newLayer = () => new Uint8ClampedArray(W * H * 4);
  const scene = newLayer();
  let target = scene;

  function px(x, y, c, a = 1) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 4;
    for (let k = 0; k < 3; k++) target[i + k] = target[i + k] * (1 - a) + c[k] * a;
    target[i + 3] = 255;
  }
  function glow(x, y, c, a) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 4;
    for (let k = 0; k < 3; k++) target[i + k] += c[k] * a;
  }
  // 물체를 별도 레이어에 그린 뒤 외곽선을 둘러 합친다
  function object(draw, outline = '#1d110c') {
    const layer = target = newLayer();
    draw();
    target = scene;
    const line = hex(outline);
    const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && layer[(y * W + x) * 4 + 3];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (layer[i + 3]) px(x, y, [layer[i], layer[i + 1], layer[i + 2]]);
      else if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)) px(x, y, line);
    }
  }
  function rect(x, y, w, h, paint) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++)
      px(x + i, y + j, typeof paint === 'function' ? paint(i, j) : paint);
  }
  function poly(pts, paint) {
    const ys = pts.map(p => p[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) {
      const xs = [];
      pts.forEach(([x1, y1], i) => {
        const [x2, y2] = pts[(i + 1) % pts.length];
        if ((y1 <= y) !== (y2 <= y)) xs.push(x1 + (y - y1) / (y2 - y1) * (x2 - x1));
      });
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2)
        for (let x = Math.round(xs[k]); x <= Math.round(xs[k + 1]); x++) paint(x, y);
    }
  }
  function line(x1, y1, x2, y2, plot) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1))));
    for (let i = 0; i <= n; i++) plot(x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n);
  }
  function ellipse(cx, cy, rx, ry, plot, from = 0, to = Math.PI * 2) {
    const n = Math.ceil(Math.max(rx, ry) * 7);
    let last;
    for (let i = 0; i <= n; i++) {
      const a = from + (to - from) * i / n;
      const x = Math.round(cx + Math.cos(a) * rx), y = Math.round(cy + Math.sin(a) * ry);
      if (last !== x + ',' + y) plot(x, y);
      last = x + ',' + y;
    }
  }

  /* ---------- 재료 ---------- */
  const OAK = palette('#4a2712 #6d3d17 #8f5620 #b0722b #cb9040 #e2b463');
  const DARK = palette('#24130c #371e12 #4d2b18 #653b20 #7d4d2a #96633a');
  const VINE = palette('#0f2a12 #1b4a18 #2c6e1f #459429 #6fbb38 #a9e25c');
  const BARK = palette('#23200f #3b3413 #5a4d1a #7a6a24 #98893a #b9ad5c');
  const PIPE = palette('#0d3b22 #14613a #1f8a4c #41b567 #8be39a');
  const IRON = palette('#2b3040 #474f66 #6d7892 #98a5bd #cdd8e6');
  const GOLD = palette('#7a4410 #b9761b #eab036 #ffe07a');

  function beam(x1, y1, x2, y2, thick, pal = OAK) {
    const len = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / len, uy = (y2 - y1) / len, r = thick / 2;
    const seed = x1 * 3 + y1 * 7;
    object(() => {
      for (let y = Math.floor(Math.min(y1, y2) - r); y <= Math.max(y1, y2) + r; y++)
        for (let x = Math.floor(Math.min(x1, x2) - r); x <= Math.max(x1, x2) + r; x++) {
          const u = (x - x1) * ux + (y - y1) * uy, v = (y - y1) * ux - (x - x1) * uy;
          if (u < 0 || u > len || Math.abs(v) > r) continue;
          const row = Math.round(v), grain = hash(row + seed, Math.floor((u + hash(row, seed) * 40) / 17));
          const side = (ux > Math.abs(uy) ? -v : v) / r;
          px(x, y, shade(pal, 0.48 + side * 0.26 + (grain - 0.5) * 0.3, x, y, 0.3));
        }
    });
  }

  function tube(p, r0, r1, seed) {
    const at = t => [0, 1].map(k => {
      const m = 1 - t;
      return m * m * m * p[0][k] + 3 * m * m * t * p[1][k] + 3 * m * t * t * p[2][k] + t * t * t * p[3][k];
    });
    object(() => {
      const n = 500;
      for (let i = 0; i < n; i++) {
        const t = i / n, [x, y] = at(t), [nx, ny] = at(t + 0.002);
        const d = Math.hypot(nx - x, ny - y) || 1, dx = (nx - x) / d, dy = (ny - y) / d;
        const r = r0 + (r1 - r0) * t + Math.sin(t * 23 + seed) * 0.6;
        for (let v = -r; v <= r; v += 0.5) {
          const c = v / r, qx = x - dy * v, qy = y + dx * v;
          const z = Math.sqrt(Math.max(0, 1 - c * c));
          const lane = Math.round(c * r / 1.6 + Math.sin(t * 9 + seed) * 1.5);
          const g = hash(lane + seed * 13, Math.floor(t * 14 + hash(lane, seed) * 5));
          const light = 0.2 + z * 0.38 + (dy * c * 0.62 - dx * c * 0.7) * 0.34 + (g - 0.5) * 0.24;
          px(qx, qy, shade(g > 0.74 ? BARK : VINE, light, Math.round(qx), Math.round(qy), 0.35));
        }
      }
    }, '#0a1a0c');
  }

  function leaves(cx, cy, n, size) {
    for (let i = 0; i < n; i++) {
      const a = hash(cx, i) * Math.PI * 2, d = hash(cy, i) * size;
      const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.7, dir = hash(i, cx) > 0.5 ? 1 : -1;
      object(() => {
        for (let u = -4; u <= 4; u++) for (let v = -2; v <= 2; v++)
          if (Math.abs(v) <= 2.4 - Math.abs(u) * 0.55)
            px(x + u, y + v + u * dir * 0.5, VINE[clamp(4 - v + (v === 0 ? -2 : 0) - (i % 2), 1, 5)]);
      }, '#0a1a0c');
    }
  }

  /* ---------- 벽과 기둥 ---------- */
  const WALL = palette('#4b3a35 #624d44 #7a6354 #927a66 #a88f78 #baa38a');
  rect(0, 0, W, H, (x, y) => {
    const d = Math.hypot((x - CX) / 270, (y - 105) / 190);
    const patch = hash(Math.floor((x + hash(Math.floor(y / 5)) * 30) / 19), Math.floor(y / 5));
    return shade(WALL, 1.02 - d * 0.75 + (patch - 0.5) * 0.09, x, y, 1);
  });
  for (const x of [128, 352]) beam(x, 0, x, 244, 13);
  for (const x of [12, 468]) beam(x, 0, x, 244, 19);
  beam(0, 166, W, 166, 13);
  beam(136, 158, 168, 118, 7); beam(344, 158, 312, 118, 7);
  beam(136, 215, 176, 174, 7); beam(344, 215, 304, 174, 7);

  function pipe(x, w) {
    object(() => rect(x, 113, w, 13, (i, j) => shade(PIPE, [.3, .6, .9, .8, .65, .6, .5, .45, .4, .3, .2, .1, .05][j], i, j, 0.2)));
  }
  pipe(0, W);
  for (const x of [104, 146, 324, 366]) object(() => rect(x, 110, 9, 19, (i, j) => shade(GOLD, 1 - j / 19 - (i > 6 ? 0.2 : 0), i, j)));

  /* ---------- 책장 ---------- */
  const BOOKS = ['#33427f #4d63ab #8297d6', '#7f2a24 #b5432f #e57d4d', '#1e6152 #2f9474 #74d3a5', '#6d4a1d #a4752f #dcb05c', '#4f2f73 #7d4ea8 #b98be0'].map(palette);
  function bookshelf(x, y, w, seed) {
    object(() => {
      rect(x, y, w, 82, (i, j) => shade(DARK, 0.08 + j % 27 / 27 * 0.16, i, j));
      for (let row = 0; row < 3; row++) {
        const base = y + 27 * (row + 1) - 1;
        let bx = x + 6, k = seed + row * 31;
        while (bx < x + w - 10) {
          k++;
          const kind = hash(k, 1);
          if (kind < 0.14) { bx += 5; continue; }
          if (kind < 0.27 && bx < x + w - 24) { // 눕힌 책
            for (let s = 0; s < 3; s++) {
              const b = BOOKS[Math.floor(hash(k, s + 5) * 5)], len = 13 + Math.floor(hash(k, s) * 5);
              rect(bx, base - 5 * (s + 1), len, 4, (i, j) => i > len - 3 ? hex('#efe2bd') : b[j === 0 ? 2 : j === 3 ? 0 : 1]);
            }
            bx += 19; continue;
          }
          if (kind < 0.36) { // 물약
            const c = hash(k, 3) > 0.5 ? palette('#a3224a #ec4b6f #ffc0cc') : palette('#205bb0 #3da2ec #c2f0ff');
            for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++)
              if (i * i + j * j < 19) px(bx + 5 + i, base - 5 + j, j < -1 ? hex('#cfdce6') : i < -1 && j < 2 ? c[2] : i > 1 ? c[0] : c[1]);
            rect(bx + 4, base - 12, 3, 3, hex('#e8eef2')); rect(bx + 4, base - 14, 3, 2, hex('#a8713a'));
            bx += 12; continue;
          }
          const b = BOOKS[Math.floor(hash(k, 2) * 5)], bw = 4 + Math.floor(hash(k, 3) * 3), bh = 14 + Math.floor(hash(k, 4) * 7);
          rect(bx, base - bh, bw, bh, (i, j) => j === 3 || j === bh - 4 ? GOLD[2] : b[i === 0 ? 2 : i === bw - 1 ? 0 : 1]);
          bx += bw + 1;
        }
      }
    });
    for (let row = 1; row < 4; row++) beam(x, y + 27 * row, x + w, y + 27 * row, 4);
    beam(x, y - 3, x, y + 84, 7); beam(x + w, y - 3, x + w, y + 84, 7);
    beam(x - 5, y - 2, x + w + 5, y - 2, 8);
    beam(x - 7, y + 86, x + w + 7, y + 86, 6);
  }
  bookshelf(30, 16, 84, 3);
  bookshelf(366, 16, 84, 71);

  /* ---------- 깃발, 창문, 사다리, 소품 ---------- */
  object(() => {
    poly([[44, 112], [78, 112], [78, 158], [61, 172], [44, 158]], (x, y) => {
      const edge = x < 47 || x > 75 || y > 158 + (17 - Math.abs(x - 61)) * 0.8 - 4;
      px(x, y, edge ? GOLD[2] : shade(palette('#6d1420 #941d28 #b82c31 #d1443d'), 0.55 + Math.sin(x * 0.45) * 0.25, x, y));
    });
    // 별 지팡이 문양
    const star = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 4 : 10;
      star.push([61 + Math.cos(a) * r, 131 + Math.sin(a) * r]);
    }
    rect(60, 136, 3, 21, GOLD[2]);
    poly(star, (x, y) => px(x, y, x < 61 ? GOLD[3] : GOLD[2]));
  });
  beam(39, 110, 83, 110, 5);

  object(() => {
    for (let y = 180; y < 230; y++) for (let x = 34; x <= 74; x++) {
      const dx = x - 54, inside = r => Math.abs(dx) <= r && (y >= 200 || dx * dx + (y - 200) ** 2 <= r * r);
      if (inside(14) && y < 224) {
        const lattice = (x + y) % 9 < 2 || (x - y + 900) % 9 < 2;
        px(x, y, lattice ? hex('#a97b4d') : shade(palette('#cfe9f2 #f2f7e2 #fff8cf'), (y - 185) / 40, x, y));
      } else if (inside(20)) px(x, y, shade(OAK, 0.75 - (dx + 20) / 80 - ((x + y) % 11 === 0 ? 0.3 : 0), x, y));
    }
  });
  beam(30, 230, 78, 230, 6);

  for (const x of [408, 428]) beam(x, 104, x, 243, 4);
  for (let y = 112; y < 240; y += 11) beam(408, y, 428, y, 3);

  function barrel(x, y, w, h) {
    object(() => {
      for (let j = 0; j < h; j++) {
        const half = w / 2 - 2 + Math.sin(j / h * Math.PI) * 2;
        for (let i = Math.round(-half); i <= half; i++) {
          const v = 0.75 - (i + half) / (half * 2) * 0.55;
          const hoop = j === 4 || j === 5 || j === h - 5 || j === h - 6;
          px(x + i, y + j, shade(hoop ? IRON : OAK, v - (!hoop && (i + 40) % 5 === 0 ? 0.25 : 0), x + i, y + j, 0.3));
        }
      }
    });
  }
  barrel(98, 218, 22, 26); barrel(20, 220, 20, 24);

  object(() => { // 보물상자
    rect(366, 218, 34, 26, (i, j) => {
      if (i < 3 || i > 30 || j < 2 || j > 23 || j === 9 || j === 10) return shade(IRON, 0.8 - j / 40, i, j);
      return shade(palette('#54160f #7d2617 #a53d20 #c65e30'), 0.8 - j / 36 - (j % 5 === 0 ? 0.3 : 0), i, j);
    });
    rect(379, 226, 8, 8, (i, j) => GOLD[j < 2 ? 3 : 2]);
    rect(382, 229, 2, 3, hex('#3a1d08'));
  });

  /* ---------- 바닥 ---------- */
  rect(0, 244, W, 26, (x, y) => {
    if (y < 6) return shade(OAK, 0.95 - y * 0.09 - ((x + 7) % 34 < 1 ? 0.6 : 0) + (hash(Math.floor(x / 9), y) - 0.5) * 0.15, x, y, 0.3);
    if (y === 6) return hex('#1d110c');
    const plank = Math.floor(x / 20), edge = x % 20;
    return shade(DARK, 0.6 - (edge === 0 ? 0.55 : edge === 1 ? -0.2 : 0) + (hash(x, Math.floor((y + hash(x) * 20) / 9)) - 0.5) * 0.3 - y * 0.012 + hash(plank) * 0.12, x, y, 0.3);
  });
  rect(0, 243, W, 1, hex('#1d110c'));

  /* ---------- 수정과 덩굴 ---------- */
  for (let y = 0; y < 244; y++) for (let x = 100; x < 380; x++) {
    const d = Math.hypot((x - CX) / 118, (y - 92) / 118);
    if (d < 1) glow(x, y, [120, 130, 255], Math.floor((1 - d) * 7 + dither(x, y)) / 7 * 0.5);
  }

  // 수정 뒤로 지나가는 덩굴과 고리 뒷부분
  tube([[286, 200], [330, 130], [250, 70], [306, -8]], 8, 5, 1);
  tube([[212, 200], [150, 140], [214, 70], [176, -8]], 9, 5, 2);
  const FIRE = palette('#e2571a #ff9a2b #ffe58a');
  function ring(cy, front) {
    const [a, b] = front ? [0, Math.PI] : [Math.PI, Math.PI * 2];
    ellipse(CX, cy, 68, 11, (x, y) => {
      for (let k = -4; k <= 4; k++) glow(x, y + k, [255, 110, 20], 0.12);
      px(x, y - 1, FIRE[1]); px(x, y, FIRE[2]); px(x, y + 1, FIRE[1]); px(x, y + 2, FIRE[0]);
    }, a, b);
  }
  ring(42, false); ring(146, false);

  const TOP = [240, 4], BOTTOM = [241, 182], S1 = 42, S2 = 138;
  const cols = [204, 219, 243, 262, 277];
  const CRYSTAL = palette('#7a55d8 #8f7bf0 #86a8fa #93d2ff #bdeeff #ecfbff');
  const WARM = palette('#a45be0 #d684e8 #ffb1b8 #ffd37a #fff0ae');
  object(() => {
    for (let c = 0; c < 4; c++) {
      const [l, r] = [cols[c], cols[c + 1]], k = [0.6, 0.85, 0.45, 0.25][c];
      const body = (x, y) => {
        const v = k + Math.sin((y + x * 0.7) / 15 + c * 1.9) * 0.24;
        const warm = y > 108 + c * 4 + (x - l) * 0.5;
        px(x, y, shade(warm ? WARM : CRYSTAL, warm ? (y - 105) / 60 + k * 0.3 : v, x, y, 1));
      };
      poly([[l, S1], [r, S1], [r, S2], [l, S2]], body);
      poly([TOP, [r, S1], [l, S1]], (x, y) => px(x, y, shade(c === 1 || c === 2 ? WARM : CRYSTAL, k * 0.6 + 0.6 - y / 90, x, y, 1)));
      poly([[l, S2], [r, S2], BOTTOM], body);
    }
    const white = (x, y) => px(x, y, [255, 255, 255], 0.85);
    cols.forEach((x, i) => {
      line(x, S1, x, S2, white); line(...TOP, x, S1, white); line(x, S2, ...BOTTOM, white);
      if (i < 4) { line(x, S1, cols[i + 1], S1, white); line(x, S2, cols[i + 1], S2, white); }
    });
    for (let i = 0; i < 9; i++) line(222 + i, 78 - i, 240, 60 - i, (x, y) => px(x, y, [255, 255, 255], 0.35));
  }, '#e9f4ff');

  // 뿌리와 앞쪽 덩굴
  tube([[214, 210], [200, 232], [178, 236], [148, 245]], 11, 2, 3);
  tube([[268, 210], [280, 232], [304, 234], [338, 245]], 11, 2, 4);
  tube([[241, 247], [243, 232], [234, 206], [246, 172]], 22, 2, 7);
  tube([[190, 122], [212, 152], [252, 128], [292, 172]], 7, 8, 10);
  tube([[200, 66], [212, 38], [226, 30], [222, -8]], 5, 3, 11);
  tube([[284, 62], [262, 44], [254, 24], [262, -8]], 5, 3, 12);
  tube([[222, 247], [214, 215], [196, 190], [196, 150]], 19, 9, 5);
  tube([[260, 247], [268, 215], [288, 190], [287, 150]], 19, 8, 6);
  tube([[196, 160], [184, 120], [214, 60], [196, -8]], 9, 6, 8);
  tube([[287, 160], [304, 110], [262, 60], [290, -8]], 8, 5, 9);
  leaves(188, 84, 9, 11); leaves(296, 96, 9, 11); leaves(196, 158, 9, 10); leaves(288, 158, 9, 10); leaves(290, 26, 8, 10); leaves(172, 14, 8, 11);
  ring(42, true); ring(146, true);

  // 천장 들보
  for (let x = 0; x < W; x++) {
    const bottom = Math.round(9 - ((x - CX) / 240) ** 2 * 7);
    for (let y = 0; y <= bottom; y++) px(x, y, y === bottom ? hex('#1d110c') : shade(DARK, 0.25 + (bottom - y) / 16 + (hash(y, Math.floor(x / 23)) - 0.5) * 0.25, x, y, 0.3));
  }

  // 창문으로 들어오는 빛
  poly([[46, 186], [66, 188], [170, 244], [78, 244]], (x, y) => glow(x, y, [255, 236, 170], 0.2));

  /* ---------- 움직이는 마법 효과 ---------- */
  const CYAN = [120, 205, 255], PALE = [225, 248, 255];
  const spark = c => (x, y) => { for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) glow(x + i, y + j, [40, 110, 255], 0.22); px(x, y, c, 0.9); };
  const polar = (cx, cy, r, a) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];

  function magicCircle(cx, cy, spin) {
    for (let y = -34; y <= 34; y++) for (let x = -34; x <= 34; x++)
      if (x * x + y * y < 34 * 34) px(cx + x, cy + y, [44, 78, 190], 0.42);
    ellipse(cx, cy, 35, 35, spark(CYAN)); ellipse(cx, cy, 31, 31, spark(PALE)); ellipse(cx, cy, 20, 20, spark(CYAN));
    for (let i = 0; i < 24; i++) line(...polar(cx, cy, 32, i * Math.PI / 12 - spin), ...polar(cx, cy, 34, i * Math.PI / 12 - spin), (x, y) => px(x, y, PALE));
    for (let i = 0; i < 6; i++) {
      const a = spin + i * Math.PI / 3;
      line(...polar(cx, cy, 20, a), ...polar(cx, cy, 20, a + Math.PI * 2 / 3), spark(PALE));
      ellipse(...polar(cx, cy, 25.5, a + Math.PI / 6), 3, 3, spark(CYAN));
    }
    ellipse(cx, cy, 6, 6, spark(PALE));
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (x * x + y * y < 18) px(cx + x, cy + y, [255, 255, 255]);
  }
  function rune(cx, cy, strokes) {
    for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) if (x * x + y * y < 90) px(cx + x, cy + y, [36, 66, 170], 0.6);
    ellipse(cx, cy, 10, 10, spark(CYAN)); ellipse(cx, cy, 7, 7, (x, y) => px(x, y, CYAN, 0.6));
    strokes.forEach(([a, b, c, d]) => line(cx + a, cy + b, cx + c, cy + d, (x, y) => px(x, y, [255, 255, 255])));
  }

  const frame = newLayer();
  function render(time) {
    frame.set(scene);
    target = frame;
    const bob = n => Math.round(Math.sin(time * 1.3 + n) * 2);
    magicCircle(CX, 92, time * 0.25);
    rune(180, 60 + bob(0), [[0, -4, 0, 4], [0, -4, 3, -1], [0, 0, -3, 3]]);
    rune(168, 98 + bob(2), [[-3, 3, 0, -4], [0, -4, 3, 3], [-2, 1, 2, 1]]);
    rune(312, 78 + bob(4), [[-3, -3, 3, 3], [3, -3, -3, 3], [0, -4, 0, 4]]);
    for (let i = 0; i < 34; i++) { // 떠오르는 빛 가루
      const life = (time * (0.05 + hash(i, 1) * 0.07) + hash(i, 2)) % 1;
      const x = CX + (hash(i, 3) - 0.5) * 230 + Math.sin(time + i) * 5, y = 236 - life * 225;
      const c = i % 3 ? [190, 235, 255] : [255, 232, 140], a = Math.sin(life * Math.PI);
      px(x, y, c, a);
      if (i % 4 === 0) for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) px(x + u, y + v, c, a * 0.5);
    }
    target = scene;
    ctx.putImageData(new ImageData(frame, W, H), 0, 0);
  }

  render(0);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let last = 0;
  requestAnimationFrame(function loop(now) {
    // 도트 느낌에 맞춰 초당 약 12장만 다시 그린다
    if (!reduced.matches && now - last > 80) { last = now; render(now / 1000); }
    requestAnimationFrame(loop);
  });
})();
