// 메인 페이지(index.html)에서 쓰는 스크립트를 모은 파일
//   createTreehouseBackground(canvas)  버섯 건물 배경
//   createPixelDice(canvas, shadow)    도트 주사위와 굴리는 효과
//   drawCharacter(canvas, 팀원)        팀원 캐릭터
//   setupTeamIntro(팀원 목록)          주사위를 누르면 다음 팀원으로 전환
//   setupMemberList(팀원 목록)         팀원 소개 버튼과 팝업
//   setupHomeLinks(팀원 목록)          개인 홈페이지 링크
//   setupFullPage()                    휠을 한 번 굴리면 한 화면씩 이동
//   setupHeader()                      히어로 아래에서 헤더를 보이고 현재 화면을 표시

// 팀원 목록. 이 순서대로 주사위 1, 2, 3, 4에 해당한다(최대 6명).
// 캐릭터는 임시로 만든 더미다. job: mage | warrior | pirate | archer | thief
// intro는 팀원 소개 팝업에 나오는 글, page는 개인 홈페이지 주소다.
const TEAM = [
  { name: '김규리', role: '팀장', job: 'pirate', hair: '#2b2a33 #4d4b5c', cloth: '#9c2a2a #d24a3c', intro: '직업은 해적! 노틸러스호를 이끄는 이 팀의 선장입니다.', page: 'kyuri/insa.html' },
  { name: '이호준', role: '팀원', job: 'mage',    hair: '#5b3a24 #8a5a34', cloth: '#2f3f92 #4c62c9', intro: '직업은 마법사! 이 팀의 아이디어를 마법처럼 만들어 냅니다.', page: 'hojun/insa.html' },
  { name: '손지원', role: '팀원', job: 'archer',  hair: '#a8641c #dc9a3a', cloth: '#2c7336 #4fa84a', intro: '직업은 궁수! 치타를 타고 목표를 향해 질주합니다.', page: 'daldal/insa.html' },
  { name: 'PYO',    role: '팀원', job: 'thief',   hair: '#4a3a6b #75609e', cloth: '#3a3d4c #626779', intro: '직업은 도적! 조용히 다가와 멋진 결과물을 훔쳐 옵니다.', page: 'PYO/insa/insa.html' },
];

// 캐릭터 선택 화면 아래에 이어지는 여백의 길이(화면 수). 배경의 나무도 이만큼 아래로 길어진다.
const EXTRA_PAGES = 3;

// 버섯 건물 픽셀아트 배경: 한 화면을 480x270 크기로 그린 뒤 CSS로 확대한다. 구름과 낙엽은 계속 움직인다.
function createTreehouseBackground(canvas) {
  const W = 480, PAGE = 270;             // 한 화면의 도트 크기
  // 세로 좌표 0은 캐릭터 선택 화면의 맨 위다. 히어로 화면은 그 위라서 음수 좌표에 그린다
  const ABOVE = PAGE + 30;               // 히어로 화면의 높이. 30도트는 그림을 헤더만큼 내릴 때 쓰는 여유분
  const H = PAGE * (1 + EXTRA_PAGES);    // 캐릭터 선택 화면부터 맨 아래까지의 높이
  const ROWS = ABOVE + H;                // 그림 전체 높이
  const DROP = H - PAGE;                 // 땅과 언덕을 맨 아래로 내리는 거리
  canvas.closest('section').style.setProperty('--scene-rows', ROWS);
  canvas.width = W;
  canvas.height = ROWS;
  const ctx = canvas.getContext('2d');

  /* ---------- 그리기 도구 ---------- */
  const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
  const palette = s => s.split(' ').map(hex);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // 항상 같은 그림이 나오도록 좌표로 만드는 난수
  const hash = (x, y = 0) => {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
  // 0~1 밝기를 팔레트 색으로 바꾼다. 색 경계는 디더링으로 섞는다
  const shade = (pal, v, x, y, soft = 0.5) => {
    const d = BAYER[(Math.round(y) & 3) * 4 + (Math.round(x) & 3)] - 0.5;
    return pal[clamp(Math.floor(v * pal.length + d * soft), 0, pal.length - 1)];
  };

  const newLayer = () => new Uint8ClampedArray(W * ROWS * 4);
  const sky = newLayer();    // 하늘과 먼 언덕
  const front = newLayer();  // 나무와 버섯. 빈 곳은 투명해서 뒤로 구름이 지나간다
  let target = sky;
  let top = H, bottom = -ABOVE - 1;  // object()가 훑을 세로 범위. px가 칠할 때마다 넓힌다

  function px(x, y, c, a = 1) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < -ABOVE || x >= W || y >= H) return;
    const i = ((y + ABOVE) * W + x) * 4;
    for (let k = 0; k < 3; k++) target[i + k] = target[i + k] * (1 - a) + c[k] * a;
    target[i + 3] = 255;
    if (y < top) top = y;
    if (y > bottom) bottom = y;
  }
  // 물체를 별도 레이어에 그린 뒤 외곽선을 둘러 합친다
  function object(draw, outline = '#24140d') {
    const base = target, layer = target = newLayer(), ink = hex(outline);
    top = H; bottom = -ABOVE - 1;
    draw();
    target = base;
    const y1 = Math.max(-ABOVE, top - 1), y2 = Math.min(H - 1, bottom + 1);
    const on = (x, y) => x >= 0 && y >= -ABOVE && x < W && y < H && layer[((y + ABOVE) * W + x) * 4 + 3];
    for (let y = y1; y <= y2; y++) for (let x = 0; x < W; x++) {
      const i = ((y + ABOVE) * W + x) * 4;
      if (layer[i + 3]) px(x, y, [layer[i], layer[i + 1], layer[i + 2]]);
      else if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)) px(x, y, ink);
    }
  }
  // 조건에 맞는 칸만 칠한다
  function fill(x1, y1, x2, y2, inside, paint) {
    for (let y = Math.floor(y1); y <= y2; y++) for (let x = Math.floor(x1); x <= x2; x++)
      if (inside(x, y)) px(x, y, typeof paint === 'function' ? paint(x, y) : paint);
  }
  const rect = (x, y, w, h, paint) => fill(x, y, x + w - 1, y + h - 1, () => true, paint);
  const inEllipse = (cx, cy, rx, ry) => (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

  /* ---------- 재료 ---------- */
  const OAK = palette('#4d2812 #743f18 #9a5b22 #bd7d31 #d99f4c #f0c777');
  const BARK = palette('#2b1a12 #46301c #654827 #846334 #a48247 #c4a565');
  const VINE = palette('#17351a #27561f #3f7d28 #62a535 #93cb4c #c9ec7d');
  const LEAF = palette('#12422e #1c6334 #358a35 #63b136 #9ed53f #dcf06a');
  const FAR_LEAF = palette('#0f3a40 #155049 #1f6b51 #328756 #4ea35b #77bf67');
  const CREAM = palette('#8a6d4c #b3946a #d5b98a #ecd7aa #faeccb');
  const CAP = palette('#8a3510 #b9530f #df7a16 #f6a027 #ffc54b #ffe796');
  const NAVY = palette('#141a3c #202a5c #313f82 #4a5cab #7387d0');
  const GOLD = palette('#7a4410 #b9761b #eab036 #ffe07a');

  // 나뭇결 한 칸. v는 중심에서 떨어진 거리, t는 줄기를 따라간 위치, (dx, dy)는 줄기 방향
  function paintGrain(x, y, v, r, t, dx, dy, seed, pal) {
    const c = v / r;
    const lane = Math.round(v / 2 + Math.sin(t * 8 + seed) * 2);
    const g = hash(lane + seed * 13, Math.floor(t * 12 + hash(lane, seed) * 5));
    const light = 0.24 + Math.sqrt(Math.max(0, 1 - c * c)) * 0.36 + (dy * c * 0.62 - dx * c * 0.7) * 0.34 + (g - 0.5) * 0.24;
    px(x, y, shade(pal, light, x, y, 0.3));
  }
  // 네 점을 잇는 곡선을 따라 줄기를 칠한다
  function paintTube(p, r0, r1, seed, pal) {
    const at = t => [0, 1].map(k => {
      const m = 1 - t;
      return m * m * m * p[0][k] + 3 * m * m * t * p[1][k] + 3 * m * t * t * p[2][k] + t * t * t * p[3][k];
    });
    for (let i = 0; i < 600; i++) {
      const t = i / 600, [x, y] = at(t), [nx, ny] = at(t + 0.002);
      const d = Math.hypot(nx - x, ny - y) || 1, dx = (nx - x) / d, dy = (ny - y) / d;
      const r = r0 + (r1 - r0) * t + Math.sin(t * 19 + seed) * r0 * 0.05;
      for (let v = -r; v <= r; v += 0.5) paintGrain(x - dy * v, y + dx * v, v, r, t, dx, dy, seed, pal);
    }
  }
  const tube = (p, r0, r1, seed, pal = VINE) => object(() => paintTube(p, r0, r1, seed, pal));

  // 둥근 잎 뭉치를 겹쳐 만든 나뭇잎 덩어리
  function foliage(cx, cy, rx, ry, seed, pal = LEAF, outline = '#0c2a22') {
    const tufts = [];
    const count = Math.round(rx * ry / 26);
    for (let i = 0; i < count; i++) {
      const a = hash(seed, i) * Math.PI * 2, d = Math.sqrt(hash(i, seed));
      tufts.push([cx + Math.cos(a) * d * rx, cy + Math.sin(a) * d * ry, 6 + hash(i, seed + 5) * 5]);
    }
    tufts.sort((a, b) => b[1] - a[1]); // 아래에서 위로 쌓아 윗잎이 앞에 오게 한다
    object(() => tufts.forEach(([x, y, r], i) => {
      const high = 0.5 - (y - cy) / ry * 0.2 - (x - cx) / rx * 0.1;
      for (let v = -r - 2; v <= r + 2; v++) for (let u = -r - 2; u <= r + 2; u++) {
        const edge = r * (0.9 + 0.17 * Math.sin(Math.atan2(v, u) * 6 + i)), d = Math.hypot(u, v);
        if (d > edge) continue;
        const speck = hash(Math.floor((x + u) / 2), Math.floor((y + v) / 2)) - 0.5;
        const rim = d > edge - 1.4 && u + v > 0 ? 0.3 : 0;
        px(x + u, y + v, shade(pal, high - (u * 0.5 + v * 0.8) / r * 0.3 + speck * 0.16 - rim, x + u, y + v, 0.3));
      }
    }), outline);
  }

  // 버섯 받침대의 중심과 반지름, 버섯 갓의 반지름과 높이
  const PX = W / 2, PY = 186, PR = 82;
  const CR = 84, CY = 70;

  /* ---------- 하늘과 먼 언덕 ---------- */
  function drawSky() {
    const SKY = palette('#1f63d6 #2f78e4 #438eee #5ea6f5 #82bffa #aad8fd #d3eefe');
    rect(0, -ABOVE, W, ROWS, (x, y) => shade(SKY, Math.pow((y + ABOVE) / ROWS, 0.7) * 0.95 + 0.02, x, y, 1));
    function hills(base, height, pal, seed) {
      for (let x = 0; x < W; x++) {
        const top = base - (Math.sin(x / 47 + seed) + Math.sin(x / 21 + seed * 3) * 0.45) * height;
        for (let y = Math.round(top); y < H; y++) px(x, y, shade(pal, 1 - (y - top) / 26, x, y, 1));
      }
    }
    hills(DROP + 236, 9, palette('#8fc6ee #9ed2f2 #b2def5'), 1);
    hills(DROP + 252, 7, palette('#5fae9e #74bfa2 #93d2a8'), 4);
  }

  /* ---------- 큰 나무 ---------- */
  // 첫 화면 아래 page번째 화면의 시작 높이, 난수 씨앗, 가지의 세로 어긋남, 가지 끝의 가로 위치
  const lowerPage = page => ({
    y: page * PAGE, n: page * 40,
    shift: Math.round((hash(page, 7) - 0.5) * 30), reach: 150 + hash(page, 9) * 30,
  });

  function drawTree() {
    foliage(150, 34, 52, 30, 1, FAR_LEAF); foliage(24, 100, 44, 70, 2, FAR_LEAF); foliage(130, 244, 46, 22, 3, FAR_LEAF);
    tube([[74, 120], [100, 80], [130, 60], [168, 34]], 13, 5, 5, BARK);
    // 히어로 화면의 가지와 뒤쪽 잎
    foliage(120, -236, 62, 30, 41, FAR_LEAF); foliage(14, -120, 40, 60, 42, FAR_LEAF);
    tube([[50, -26], [84, -46], [96, -70], [130, -82]], 11, 4, 43, BARK);
    // 아래쪽 가지는 줄기보다 먼저 그려 밑동을 줄기 뒤에 숨긴다
    for (let page = 1; page <= EXTRA_PAGES; page++) {
      const { y, n, shift, reach } = lowerPage(page);
      tube([[74, y + 130 + shift], [104, y + 112 + shift], [120, y + 92 + shift], [reach, y + 78 + shift]], 13, 4, n + 2, BARK);
    }
    object(() => {
      paintTube([[56, 290], [40, 190], [74, 110], [54, -20]], 42, 27, 6, BARK);
      // 히어로 화면 쪽으로는 점점 가늘어지며 올라간다
      for (let y = -17; y >= -ABOVE; y--) {
        const d = -20 - y, t = 1 + d / 390;
        const x = 54 - Math.sin(d / 75) * 12, r = 27 - Math.max(0, d) * 0.05 + Math.sin(t * 19 + 6) * 2.1;
        for (let v = -r; v <= r; v++) paintGrain(x + v, y, v, r, t, 0, -1, 6, BARK);
      }
      // 위 줄기의 굵기와 나뭇결을 그대로 이어 땅까지 내린다
      for (let y = 286; y < H; y++) {
        const d = y - 290, t = -d / 300;
        const root = Math.pow(clamp((y - (H - 70)) / 70, 0, 1), 2) * 26; // 땅 가까이에서 퍼지는 뿌리
        const x = 56 + Math.sin(d / 75) * 12, r = 42 + Math.min(12, Math.max(0, d) / 50) + Math.sin(t * 19 + 6) * 2.1 + root;
        for (let v = -r; v <= r; v++) paintGrain(x + v, y, v, r, t, 0, -1, 6, BARK);
      }
    });

    // 받침대를 떠받치는 가지
    tube([[60, 262], [110, 268], [140, 240], [200, 214]], 19, 7, 8, BARK);
    foliage(172, 34, 26, 17, 29, FAR_LEAF); // 윗가지 끝을 가리는 잎
  }

  /* ---------- 버섯 받침대 ---------- */
  function drawPlatform() {
    object(() => fill(PX - PR, PY, PX + PR, PY + 46, (x, y) => ((x - PX) / (PR - 8)) ** 2 + ((y - PY) / 44) ** 2 <= 1, (x, y) => {
      const rib = Math.sin((x - PX) / (1.1 - (y - PY) / 60) / 5);
      return shade(CREAM, 0.85 - (x - PX + PR) / (PR * 2) * 0.45 - (y - PY) / 80 + rib * 0.08, x, y);
    }));
    object(() => {
      fill(PX - PR, PY - 13, PX + PR, PY + 26, (x, y) => { // 남색 테두리
        const curve = 13 * Math.sqrt(Math.max(0, 1 - ((x - PX) / PR) ** 2));
        return y >= PY && y <= PY + curve + 9 && Math.abs(x - PX) <= PR;
      }, (x, y) => {
        const curve = 13 * Math.sqrt(Math.max(0, 1 - ((x - PX) / PR) ** 2)), v = y - PY - curve;
        if (v > 7) return shade(GOLD, 0.9 - (x - PX + PR) / (PR * 2.6), x, y);
        return shade(NAVY, 0.8 - (x - PX + PR) / (PR * 2) * 0.55 - Math.abs(v - 2) / 14, x, y);
      });
      fill(PX - PR, PY - 13, PX + PR, PY + 13, inEllipse(PX, PY, PR, 13), (x, y) => {
        const d = ((x - PX) / PR) ** 2 + ((y - PY) / 13) ** 2;
        if (d > 0.86) return shade(GOLD, 0.95 - (x - PX + PR) / (PR * 2.6), x, y);
        const plank = (y - PY + 40) % 5 === 0;
        return shade(OAK, 0.85 - (plank ? 0.28 : 0) + (hash(y, Math.floor(x / 17)) - 0.5) * 0.15 - (Math.hypot((x - PX - 6) / 30, (y - PY - 1) / 6) < 1 ? 0.25 : 0), x, y, 0.3);
      });
    });
    tube([[192, 214], [188, 236], [206, 246], [200, 262]], 5, 1, 14);
    tube([[258, 214], [266, 236], [254, 244], [260, 256]], 4, 1, 15);
    tube([[206, 228], [248, 246], [286, 224], [308, 194]], 6, 1, 13);
    tube([[136, 240], [198, 250], [248, 200], [288, 206]], 9, 1, 12);
    tube([[112, 244], [168, 184], [198, 216], [258, 224]], 10, 1, 11);
    foliage(132, 236, 20, 10, 30);
  }

  /* ---------- 다리 ---------- */
  function drawBridge() {
    const sag = (x, h) => 184 + Math.sin((x - 78) / 92 * Math.PI) * h + (x - 78) / 92 * 2;
    for (let x = 82; x < 168; x += 8) object(() => rect(x, sag(x, 8), 7, 7, (i, j) => shade(OAK, 0.85 - (j - sag(x, 8)) / 10 - hash(x) * 0.2, i, j)));
    for (const x of [82, 124, 166]) object(() => rect(x, sag(x, 8) - 18, 4, 24, (i, j) => shade(OAK, 0.9 - (i - x) / 5, i, j)));
    for (const lift of [16, 8]) for (let x = 84; x < 168; x++) {
      const y = sag(x, 8) - lift + Math.sin(((x - 84) % 42) / 42 * Math.PI) * 4;
      px(x, y, hex(x % 4 < 2 ? '#f0d9a0' : '#c49b58')); px(x, y + 1, hex('#5b3a1a'));
    }
  }

  /* ---------- 버섯 우산 ---------- */
  function drawMushroomCap() {
    const stem = y => 8 + 9 * Math.pow(clamp((y - 130) / 58, 0, 1), 2) + 5 * Math.pow(clamp((100 - y) / 24, 0, 1), 2);
    object(() => fill(PX - 26, 72, PX + 26, 190, (x, y) => Math.abs(x - PX) <= stem(y) && y < 188 + 3 * Math.sqrt(Math.max(0, 1 - ((x - PX) / 18) ** 2)), (x, y) =>
      shade(CREAM, 0.88 - (x - PX + stem(y)) / (stem(y) * 2) * 0.62 + (hash(Math.round((x - PX) / stem(y) * 5), Math.floor(y / 13)) - 0.5) * 0.14 - (y < 90 ? 0.25 : 0), x, y)));
    object(() => {
      fill(PX - CR, CY - 12, PX + CR, CY + 15, inEllipse(PX, CY, CR, 14), (x, y) => { // 갓 아랫면 주름
        const a = Math.atan2((y - CY) * 5, x - PX);
        return shade(palette('#5d3a24 #83572f #ab7a42 #cfa262'), 0.5 + Math.sin(a * 34) * 0.18 - (y - CY) / 60, x, y, 0.3);
      });
      fill(PX - CR, 8, PX + CR, CY + 8, (x, y) => { // 갓
        const u = (x - PX) / CR;
        if (Math.abs(u) > 1) return false;
        const top = CY - 54 * Math.pow(1 - Math.pow(Math.abs(u), 1.35), 0.9);
        return y >= top && y <= CY + 5 * Math.sqrt(1 - u * u);
      }, (x, y) => {
        const u = (x - PX) / CR, rim = y - (CY + 5 * Math.sqrt(Math.max(0, 1 - u * u)));
        if (rim > -2) return shade(GOLD, 0.95 - (u + 1) * 0.25, x, y);
        if (rim > -8) return (x - PX + 900) % 14 < 3 && rim < -3 && rim > -7 ? GOLD[3] : shade(CAP, 0.42 - u * 0.2, x, y);
        const seam = Math.abs(Math.sin(Math.asin(clamp((x - PX) / (12 + (y - 14) * 1.25), -1, 1)) * 4)) < 0.1;
        const shine = Math.hypot((x - PX + 34) / 24, (y - 42) / 9) < 1 ? 0.2 : 0;
        return shade(CAP, 0.74 - u * 0.36 - (y - 20) / 190 + shine - (seam ? 0.2 : 0), x, y);
      });
    });
    object(() => {
      rect(PX - 5, 13, 11, 5, (x, y) => shade(GOLD, 0.9 - (x - PX + 5) / 14, x, y));
      fill(PX - 6, 2, PX + 6, 14, inEllipse(PX, 8, 5, 6), (x, y) => shade(NAVY, 0.7 - (x - PX + y - 8) / 14, x, y));
    });
  }

  /* ---------- 앞쪽 나뭇잎 ---------- */
  function drawFrontLeaves() {
    foliage(34, 18, 60, 30, 21); foliage(122, 8, 46, 18, 22); foliage(14, 76, 30, 26, 23);
    foliage(20, 214, 46, 34, 24); foliage(84, 254, 52, 24, 25); foliage(176, 268, 38, 14, 26);
    foliage(66, 190, 20, 13, 28);
  }

  /* ---------- 첫 화면 아래로 이어지는 나무 ---------- */
  // 화면마다 덩굴과 잎을 조금씩 다른 자리에 붙인다
  function drawLowerTree() {
    for (let page = 1; page <= EXTRA_PAGES; page++) {
      const { y, n, shift, reach } = lowerPage(page);
      foliage(16, y + 60 + shift, 34, 34, n + 1, FAR_LEAF);
      foliage(reach + 4, y + 72 + shift, 34, 19, n + 3);
      foliage(reach - 28, y + 88 + shift, 20, 11, n + 4);
      tube([[-14, y + 34], [70, y + 62], [120, y + 10], [98, y - 30]], 6, 2, n + 5);
      tube([[104, y + 236], [60, y + 200], [30, y + 215], [-14, y + 160]], 6, 2, n + 6);
      foliage(12, y + 150 + shift, 32, 26, n + 7);
      foliage(100, y + 218, 22, 13, n + 8);
    }
    // 땅 위의 덤불
    foliage(20, H - 8, 50, 22, 31); foliage(128, H - 4, 44, 16, 32);
    foliage(470, H - 4, 44, 18, 27); foliage(396, H + 2, 34, 12, 33);
  }

  /* ---------- 히어로 화면의 나뭇잎 ---------- */
  function drawHeroLeaves() {
    foliage(130, -86, 30, 16, 44); foliage(104, -73, 16, 9, 45);
    tube([[-14, -40], [40, -30], [90, -70], [66, -104]], 6, 2, 46);
    foliage(10, -66, 34, 28, 47); foliage(8, -170, 34, 34, 48);
    foliage(44, -236, 74, 34, 49); foliage(140, -262, 50, 18, 50);
    foliage(474, -262, 54, 24, 51);
    foliage(60, -286, 90, 22, 52); foliage(470, -288, 60, 18, 53); // 맨 위 여유분을 덮는 잎
  }

  /* ---------- 배경 그리기 ---------- */
  target = sky;
  drawSky();
  // 아래 순서대로 뒤에서 앞으로 겹친다
  target = front;
  drawTree();
  drawLowerTree();
  drawHeroLeaves();
  drawPlatform();
  drawBridge();
  drawMushroomCap();
  drawFrontLeaves();

  /* ---------- 간판 ---------- */
  // 넓은 화면(wide)은 버섯 오른쪽 황금 장식에, 좁은 화면(narrow)은 받침대 아래에 매단다.
  // 글자, 캐릭터, 주사위는 HTML 요소이고 여기서는 그림에 맞춰 위치만 잡는다.
  const section = canvas.closest('section');
  const withoutSign = front.slice();
  let layout;

  function place(id, x, y, w, h) {
    const percent = (v, size) => `${v / size * 100}%`;
    Object.assign(document.getElementById(id).style, { left: percent(x, W), top: percent(y + ABOVE, ROWS), width: percent(w, W), height: h ? percent(h, ROWS) : '' });
  }

  function setLayout(next) {
    if (next === layout) return;
    layout = section.dataset.layout = next;
    front.set(withoutSign);
    target = front;
    const wide = layout === 'wide';
    const [x0, y0, w, h] = wide ? [338, 94, 104, 136] : [PX - 56, 208, 112, 59];

    if (wide) object(() => {
      const dot = (x, y) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) px(x + i, y + j, GOLD[clamp(2 - i - j, 0, 3)]); };
      const spiral = (cx, cy, r, dir) => { for (let a = 0; a < 9; a += 0.05) dot(cx + Math.sin(a) * dir * r * (1 - a / 11), cy + Math.cos(a) * r * (1 - a / 11)); };
      for (let x = PX + CR - 4; x <= 434; x += 0.5) dot(x, 74);
      spiral(434, 66, 8, 1); spiral(406, 67, 6, -1); spiral(372, 67, 6, -1);
    });
    for (const x of [x0 + 16, x0 + w - 18]) for (let y = wide ? 77 : 194; y < y0; y++)
      px(x + (y % 4 < 2 ? 0 : 1), y, hex(y % 4 < 2 ? '#dcdee3' : '#474a5a'));
    object(() => {
      const nearEdge = (v, size) => v < 2 || v >= size - 2;
      fill(x0, y0, x0 + w - 1, y0 + h - 1, (x, y) => !(nearEdge(x - x0, w) && nearEdge(y - y0, h)), (x, y) =>
        shade(OAK, 0.66 - (y - y0) / 200 + (hash(Math.floor(y / 2), Math.floor(x / 19)) - 0.5) * 0.25, x, y, 0.3));
      rect(x0 + 6, y0 + 6, w - 12, h - 12, OAK[0]);
      rect(x0 + 7, y0 + 7, w - 14, h - 14, (x, y) => shade(CREAM, 1.05 - Math.hypot((x - x0 - w / 2) / 84, (y - y0 - h / 2) / 66) * 0.5, x, y));
      for (const x of [x0 + 2, x0 + w - 4]) for (const y of [y0 + 2, y0 + h - 4]) rect(x, y, 2, 2, GOLD[3]);
    });

    place('treehouseSign', x0 + 7, y0 + 7, w - 14, h - 14);
    place('memberSprite', PX - 20, 141, 40, 55);
    // 주사위(그림자 포함 24x24)는 간판 안쪽의 아래 가운데, 좁은 화면에서는 오른쪽에 둔다
    if (wide) place('teamRollBtn', x0 + w / 2 - 12, y0 + h - 35, 24, 24);
    else place('teamRollBtn', x0 + w - 35, y0 + 18, 24, 24);
  }

  /* ---------- 움직이는 구름과 낙엽 ---------- */
  const CLOUD = palette('#a9cdf4 #c9e2fb #e6f3ff #ffffff #ffffff');
  const cloudSpots = [[40, 46, 1, 3], [215, 128, 1.25, 2], [400, 34, 0.8, 4], [470, 196, 1.4, 2.5], [250, 226, 1.1, 1.8]];
  // 위아래 화면에도 같은 구름을 가로로 어긋나게 띄운다. -1이 히어로 화면이다
  const allSpots = Array.from({ length: 2 + EXTRA_PAGES }, (_, i) => i - 1).flatMap(page =>
    cloudSpots.map(([x, y, size, speed]) => [x + (page < 0 ? 450 : page * 170), y + page * PAGE, size, speed]));
  const clouds = allSpots.map(([x, y, size, speed]) => {
    const puffs = [[-24, 3, 9], [-12, -3, 12], [3, -8, 15], [18, -2, 12], [30, 4, 8]].map(([u, v, r]) => [u * size, v * size, r * size]);
    const dots = [];
    for (let v = Math.floor(-26 * size); v <= 9 * size; v++) for (let u = Math.floor(-36 * size); u <= 42 * size; u++) {
      let light = -1;
      for (const [cx, cy, r] of puffs) {
        const d = Math.hypot(u - cx, v - cy);
        if (d <= r) light = Math.max(light, 0.62 - ((u - cx) * 0.3 + (v - cy) * 0.9) / r * 0.42);
      }
      if (light >= 0) dots.push([u, v, shade(CLOUD, light, u, v)]);
    }
    return { x, y, speed, dots };
  });

  const MAPLE = ['..#..', '#.#.#', '#####', '.###.', '..#..'];
  const LEAVES = 14 * (2 + EXTRA_PAGES);
  const frame = newLayer();
  // 한 칸(4바이트)씩 빠르게 겹치기 위한 보기
  const frameCells = new Uint32Array(frame.buffer), frontCells = new Uint32Array(front.buffer);
  function render(time) {
    frame.set(sky);
    target = frame;
    for (const { x, y, speed, dots } of clouds) {
      const cx = Math.round((x + time * speed + 70) % (W + 140)) - 70;
      for (const [u, v, c] of dots) px(cx + u, y + v, c);
    }
    for (let i = 0; i < frontCells.length; i++) if (frontCells[i]) frameCells[i] = frontCells[i];

    for (let i = 0; i < LEAVES; i++) { // 낙엽
      const life = (time * (0.035 + hash(i, 1) * 0.03) * PAGE / ROWS + hash(i, 2)) % 1;
      const x = hash(i, 3) * W + Math.sin(time * 1.2 + i * 2) * 9 + life * 40, y = life * (ROWS + 12) - 6 - ABOVE;
      const c = hex(['#e2571a', '#f6a027', '#d1382f'][i % 3]), thin = Math.floor(time * 3 + i) % 3 === 0;
      MAPLE.forEach((row, v) => [...row].forEach((ch, u) => { if (ch === '#' && !(thin && (u === 0 || u === 4))) px(x + u, y + v, c); }));
    }
    target = front;
    ctx.putImageData(new ImageData(frame, W, ROWS), 0, 0);
  }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false, last = 0;
  new ResizeObserver(() => {
    setLayout(section.clientWidth / innerHeight >= 1.5 ? 'wide' : 'narrow');
    render(reduced.matches ? 0 : last / 1000);
  }).observe(section);
  new IntersectionObserver(entries => { visible = entries[entries.length - 1].isIntersecting; }).observe(canvas);
  requestAnimationFrame(function loop(now) {
    // 도트 느낌에 맞춰 초당 약 12장, 화면에 보일 때만 다시 그린다
    if (visible && !reduced.matches && now - last > 80) { last = now; render(now / 1000); }
    requestAnimationFrame(loop);
  });
}

// 배경과 같은 도트로 그린 2D 나무 주사위. createPixelDice(canvas, 그림자 canvas)의 roll(번호)로 굴린다.
// 통통 튀는 동안 눈이 빠르게 바뀌다가 정해진 번호에서 멈춘다.
function createPixelDice(canvas, shadow) {
  const SIZE = 18, DEPTH = 3; // 윗면 크기와 아래쪽 두께(도트)
  const PIPS = [[5], [1, 9], [1, 5, 9], [1, 3, 7, 9], [1, 3, 5, 7, 9], [1, 3, 4, 6, 7, 9]]; // 3x3 칸 번호
  canvas.width = SIZE;
  canvas.height = SIZE + DEPTH;
  const ctx = canvas.getContext('2d');
  const box = (x, y, w, h, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); };

  function draw(number) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // 외곽선과 두께. 모서리는 도트 단위로 깎는다
    box(2, 0, SIZE - 4, SIZE + DEPTH, '#24140d');
    box(1, 1, SIZE - 2, SIZE + DEPTH - 2, '#24140d');
    box(0, 2, SIZE, SIZE + DEPTH - 4, '#24140d');
    box(2, SIZE - 3, SIZE - 4, DEPTH + 2, '#743f18');
    box(1, SIZE - 3, SIZE - 2, DEPTH, '#743f18');
    // 나무 테두리: 왼쪽 위는 밝게, 오른쪽 아래는 어둡게
    box(2, 1, SIZE - 4, SIZE - 2, '#bd7d31');
    box(1, 2, SIZE - 2, SIZE - 4, '#bd7d31');
    box(2, 1, SIZE - 5, 1, '#f0c777'); box(1, 2, 1, SIZE - 5, '#f0c777');
    box(3, SIZE - 2, SIZE - 5, 1, '#9a5b22'); box(SIZE - 2, 3, 1, SIZE - 5, '#9a5b22');
    // 간판과 같은 크림색 면
    box(3, 3, SIZE - 6, SIZE - 6, '#ecd7aa');
    box(3, 3, SIZE - 7, SIZE - 7, '#faeccb');
    for (let i = 4; i < SIZE - 4; i += 2) { box(i, SIZE - 5, 1, 1, '#ecd7aa'); box(SIZE - 5, i, 1, 1, '#ecd7aa'); }
    for (const n of PIPS[number - 1]) {
      const x = 5 + (n - 1) % 3 * 3, y = 5 + Math.floor((n - 1) / 3) * 3;
      if (number === 1) { // 1은 가운데에 크고 빨갛게
        box(x, y - 1, 2, 4, '#b8321f'); box(x - 1, y, 4, 2, '#b8321f');
        box(x, y, 1, 1, '#f0795a');
      } else box(x, y, 2, 2, '#4d2812');
    }
  }

  // 바닥의 둥근 그림자. 가운데는 진하고 가장자리는 옅다
  function drawShadow() {
    const w = shadow.width = 24, h = shadow.height = 7;
    const shadowCtx = shadow.getContext('2d');
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const d = ((x + 0.5 - w / 2) / (w / 2)) ** 2 + ((y + 0.5 - h / 2) / (h / 2)) ** 2;
      if (d > 1) continue;
      shadowCtx.fillStyle = d < 0.65 ? 'rgb(60 30 12 / 50%)' : 'rgb(60 30 12 / 25%)';
      shadowCtx.fillRect(x, y, 1, 1);
    }
  }
  // 주사위가 높이 뜰수록 그림자는 작고 옅어진다. jumps: [시점, 높이(0~1)] 목록
  function animateShadow(jumps, duration) {
    shadow.animate(jumps.map(([offset, height]) => ({
      offset,
      scale: String(1 - height * 0.45),
      opacity: 1 - height * 0.5,
      easing: height ? 'ease-in' : 'ease-out',
    })), { duration });
  }

  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  drawShadow();
  let shown = 1;
  draw(shown);

  return {
    // 눌러 보라고 알려주는 작은 움직임: 제자리에서 두 번 통통 뛴다
    nudge() {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      canvas.animate([
        { translate: '0 0', scale: '1 1', easing: 'ease-out' },
        { translate: '0 0', scale: '1.06 0.92', offset: 0.12, easing: 'ease-out' },
        { translate: '0 -14%', scale: '1 1', offset: 0.35, easing: 'ease-in' },
        { translate: '0 0', scale: '1.05 0.94', offset: 0.58, easing: 'ease-out' },
        { translate: '0 -7%', scale: '1 1', offset: 0.78, easing: 'ease-in' },
        { translate: '0 0', scale: '1 1' },
      ], { duration: 700 });
      animateShadow([[0, 0], [0.12, 0], [0.35, 0.3], [0.58, 0], [0.78, 0.15], [1, 0]], 700);
    },
    async roll(number) {
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        canvas.animate([
          { translate: '0 0', scale: '1 1', easing: 'ease-out' },
          { translate: '0 0', scale: '1.12 0.82', offset: 0.1, easing: 'ease-out' },
          { translate: '0 -45%', scale: '0.94 1.08', offset: 0.38, easing: 'ease-in' },
          { translate: '0 0', scale: '1.12 0.84', offset: 0.64, easing: 'ease-out' },
          { translate: '0 -12%', scale: '1 1', offset: 0.8, easing: 'ease-in' },
          { translate: '0 0', scale: '1 1' },
        ], { duration: 750 });
        animateShadow([[0, 0], [0.1, 0], [0.38, 1], [0.64, 0], [0.8, 0.27], [1, 0]], 750);
        for (const delay of [70, 70, 70, 80, 90, 110]) { // 점점 느리게 바뀐다
          shown = shown % 6 + 1;
          draw(shown);
          await wait(delay);
        }
        shown = number;
        draw(shown);
        await wait(260);
      }
      shown = number;
      draw(shown);
    },
  };
}

// 팀원 캐릭터를 도트로 그린다.
function drawCharacter(sprite, { job, hair, cloth }) {
  const W = sprite.width, H = sprite.height, CX = 20;
  const ctx = sprite.getContext('2d');
  const cells = new Map();
  const px = (x, y, c) => cells.set(`${x},${y}`, c);
  const rect = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(x + i, y + j, c); };
  const ellipse = (cx, cy, rx, ry, paint) => {
    for (let y = Math.ceil(cy - ry); y <= cy + ry; y++) for (let x = Math.ceil(cx - rx); x <= cx + rx; x++)
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) { const c = paint(x, y); if (c) px(x, y, c); }
  };
  const [hairDark, hairLight] = hair.split(' '), [clothDark, clothLight] = cloth.split(' ');
  const SKIN = '#ffdcb8', SKIN_DARK = '#eeb48a', WOOD = '#8f5620', GOLD = '#eab036', STEEL = '#cdd8e6';

  // 등 뒤의 무기
  if (job === 'mage') { rect(33, 16, 2, 34, WOOD); ellipse(33.5, 13, 3.6, 3.6, (x, y) => x + y < 46 ? '#d9f4ff' : '#55b4f0'); }
  if (job === 'warrior') { rect(33, 14, 3, 22, STEEL); rect(35, 14, 1, 22, '#8e9bb0'); px(34, 13, STEEL); rect(31, 36, 7, 2, GOLD); rect(33, 38, 3, 5, WOOD); }
  if (job === 'archer') for (let y = 22; y <= 48; y++) {
    const x = 32 + Math.round(5 * Math.sqrt(Math.max(0, 1 - ((y - 35) / 13.5) ** 2)));
    rect(x, y, 2, 1, WOOD); px(31, y, '#efe2bd');
  }

  // 다리, 몸통, 팔
  for (const x of [15, 21]) { rect(x, 43, 4, 5, '#4a3b34'); rect(x - 1, 48, 6, 3, '#7a4a22'); rect(x - 1, 48, 6, 1, '#a86a34'); }
  rect(14, 33, 12, 11, clothLight); rect(22, 33, 4, 11, clothDark); rect(14, 41, 12, 2, GOLD);
  if (job === 'mage') { rect(13, 43, 14, 4, clothLight); rect(22, 43, 5, 4, clothDark); }
  rect(10, 34, 3, 6, clothLight); rect(10, 40, 3, 3, SKIN);
  rect(27, 34, 4, 5, clothDark); rect(30, 38, 4, 3, SKIN);

  // 머리와 얼굴
  ellipse(CX - 0.5, 22, 11.5, 10.5, (x, y) => (x - CX) * 0.7 + (y - 22) > 9 ? SKIN_DARK : SKIN);
  for (const x of [14, 23]) { rect(x, 22, 3, 5, '#2a1a1c'); rect(x, 22, 1, 2, '#ffffff'); rect(x + 1, 26, 2, 1, '#7d4d3a'); }
  rect(11, 28, 3, 1, '#ff9f8f'); rect(26, 28, 3, 1, '#ff9f8f'); rect(19, 29, 2, 1, '#b5533f');
  // 앞머리는 톱니 모양으로 자른다
  ellipse(CX - 0.5, 20, 13, 12.5, (x, y) => {
    const fringe = Math.abs(x - 19.5) > 10 ? 27 : 18 + Math.abs((x + 1) % 6 - 3);
    return y < fringe && (y < 13 && x < 22 && y > 9 || (x * 2 + y) % 11 === 0 ? hairLight : hairDark);
  });

  // 머리 장식
  if (job === 'mage') {
    for (let y = 0; y < 13; y++) { const half = 1 + y * 0.72, lean = Math.max(0, 5 - y) * 0.8; for (let x = Math.round(CX - half + lean); x <= CX + half + lean; x++) px(x, y, x > CX + lean + half * 0.3 ? clothDark : clothLight); }
    rect(10, 11, 20, 2, GOLD); ellipse(CX - 0.5, 14, 15, 2.4, x => x > 24 ? clothDark : clothLight);
  }
  if (job === 'warrior') { rect(8, 14, 24, 3, '#d24a3c'); rect(8, 16, 24, 1, '#9c2a2a'); rect(18, 13, 4, 5, GOLD); rect(4, 15, 4, 2, '#d24a3c'); rect(3, 17, 3, 4, '#9c2a2a'); }
  if (job === 'pirate') {
    // 검은 삼각 모자: 둥근 윗부분, 양끝이 들린 챙, 금색 테
    const HAT = '#2b2833', HAT_LIGHT = '#48434f', BONE = '#f4f1e6';
    ellipse(CX - 0.5, 13, 11, 8, (x, y) => y <= 14 && (x < 14 && y < 11 ? HAT_LIGHT : HAT));
    rect(5, 14, 29, 3, HAT); rect(3, 12, 4, 3, HAT); rect(32, 12, 4, 3, HAT); rect(2, 10, 3, 3, HAT); rect(34, 10, 3, 3, HAT);
    rect(6, 16, 27, 1, GOLD);
    // 해골 표시와 엇갈린 뼈
    rect(17, 7, 5, 4, BONE); rect(18, 11, 3, 2, BONE); px(18, 9, HAT); px(20, 9, HAT); px(19, 11, HAT);
    for (const [x, y] of [[15, 11], [16, 12], [22, 12], [23, 11], [15, 14], [16, 13], [22, 13], [23, 14]]) px(x, y, BONE);
    // 허리춤의 총: 나무 손잡이, 쇠 총신, 금색 방아쇠
    rect(6, 42, 8, 2, STEEL); rect(5, 42, 1, 2, '#6b7688'); rect(8, 44, 5, 1, '#8e9bb0');
    rect(12, 40, 4, 3, WOOD); rect(14, 43, 3, 3, WOOD); px(12, 45, GOLD);
  }
  if (job === 'archer') {
    ellipse(CX - 0.5, 12, 13, 8, (x, y) => y <= 13 && (x > 24 ? clothDark : clothLight)); rect(5, 13, 28, 2, clothDark);
    for (let i = 0; i < 9; i++) rect(27 + Math.floor(i / 2), 11 - i, 3, 1, i > 5 ? '#ffffff' : '#f0c777');
  }
  if (job === 'thief') {
    ellipse(CX - 0.5, 15, 13.5, 9, (x, y) => y <= 15 && (x > 24 ? clothDark : clothLight)); rect(6, 15, 27, 2, '#9c2a2a');
    rect(10, 27, 20, 5, clothDark); rect(10, 27, 20, 1, clothLight);
    for (const x of [9, 31]) for (const i of [0, 2]) rect(x + i, 42, 1, 4, STEEL);
  }

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = 'rgb(40 20 10 / 35%)';
  ctx.fillRect(9, 50, 22, 3); ctx.fillRect(12, 53, 16, 1);
  ctx.fillStyle = '#24140d'; // 외곽선
  for (const key of cells.keys()) {
    const [x, y] = key.split(',').map(Number);
    for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!cells.has(`${x + i},${y + j}`)) ctx.fillRect(x + i, y + j + 1, 1, 1);
  }
  for (const [key, c] of cells) { const [x, y] = key.split(',').map(Number); ctx.fillStyle = c; ctx.fillRect(x, y + 1, 1, 1); }
}

// 주사위 효과음: 음원 파일 없이 짧은 소음으로 나무가 부딪치는 소리를 만든다
let diceAudio;
function playDiceSound() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  diceAudio ||= new Audio();
  diceAudio.resume();

  // 0.05초짜리 잦아드는 소음 한 조각
  const length = Math.floor(diceAudio.sampleRate * 0.05);
  const buffer = diceAudio.createBuffer(1, length, diceAudio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 4;

  // [시점(초), 높낮이(Hz), 크기]: 구르는 동안 달그락, 마지막에 바닥에 툭툭
  [[0, 2200, 0.5], [0.07, 2800, 0.4], [0.14, 1900, 0.5], [0.22, 2600, 0.35], [0.31, 2100, 0.4],
   [0.48, 900, 1], [0.6, 1300, 0.6], [0.74, 800, 0.45]].forEach(([at, pitch, volume]) => {
    const source = diceAudio.createBufferSource();
    const filter = diceAudio.createBiquadFilter();
    const gain = diceAudio.createGain();
    source.buffer = buffer;
    filter.type = 'bandpass';
    filter.frequency.value = pitch;
    filter.Q.value = 4;
    gain.gain.value = volume * 2;
    source.connect(filter).connect(gain).connect(diceAudio.destination);
    source.start(diceAudio.currentTime + at);
  });
}

// 주사위를 굴리면 버섯 아래 캐릭터와 간판 내용이 다음 팀원으로 바뀐다.
function setupTeamIntro(team) {
  const sprite = document.getElementById('memberSprite');
  const nameText = document.getElementById('memberName');
  const roleText = document.getElementById('memberRole');
  const introText = document.getElementById('memberIntro');
  const button = document.getElementById('teamRollBtn');
  const dice = createPixelDice(document.getElementById('teamDice'), document.getElementById('teamDiceShadow'));
  const IDLE_TIME = 6000;     // 이 시간(ms) 동안 누르지 않으면 주사위가 통통 뛴다
  const NUDGE_INTERVAL = 3000; // 그 뒤로 다시 뛰는 간격(ms)
  let current = 0;
  let idleTimer;

  function waitForClick(delay = IDLE_TIME) {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      dice.nudge();
      waitForClick(NUDGE_INTERVAL);
    }, delay);
  }

  function showMember() {
    const member = team[current];
    drawCharacter(sprite, member);
    sprite.setAttribute('aria-label', `${member.name} 캐릭터`);
    nameText.textContent = member.name;
    roleText.textContent = member.role;
    introText.textContent = member.intro;
  }

  showMember();
  waitForClick();
  button.addEventListener('click', async () => {
    button.disabled = true;
    clearTimeout(idleTimer);
    current = (current + 1) % team.length;
    playDiceSound();
    await dice.roll(current + 1);
    showMember();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      sprite.animate([{ opacity: 0, translate: '0 -12%', filter: 'brightness(3)' }, { opacity: 1, translate: '0 0', filter: 'none' }], { duration: 350, easing: 'ease-out' });
    button.disabled = false;
    waitForClick();
  });
}

// 팀원 소개 효과음: 나무끼리 한 번 부딪치는 "딱" 소리
let cardAudio;
function playCardSound() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  cardAudio ||= new Audio();
  cardAudio.resume();

  // 0.09초 동안 빠르게 잦아드는 소음을 두 높낮이로 걸러, 두드리는 소리와 몸통 울림을 만든다
  const length = Math.floor(cardAudio.sampleRate * 0.09);
  const buffer = cardAudio.createBuffer(1, length, cardAudio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 5;

  // [높낮이(Hz), 울림, 크기]
  [[800, 12, 4], [2100, 8, 1.5]].forEach(([pitch, q, volume]) => {
    const source = cardAudio.createBufferSource();
    const filter = cardAudio.createBiquadFilter();
    const gain = cardAudio.createGain();
    source.buffer = buffer;
    filter.type = 'bandpass';
    filter.frequency.value = pitch;
    filter.Q.value = q;
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(cardAudio.destination);
    source.start();
  });
}

// 캐릭터, 이름, 직책이 든 칸을 만든다. tag는 button 또는 a
function createMemberCard(tag, member) {
  const card = document.createElement(tag);
  card.className = 'member';
  card.innerHTML = '<canvas width="40" height="55" aria-hidden="true"></canvas><span><span class="name"></span><span class="role"></span></span>';
  drawCharacter(card.querySelector('canvas'), member);
  card.querySelector('.name').textContent = member.name;
  card.querySelector('.role').textContent = member.role;
  return card;
}

// 팀원마다 버튼을 만들고, 누르면 그 팀원의 팝업을 띄운다.
function setupMemberList(team) {
  const list = document.getElementById('memberList');
  const modal = document.getElementById('memberModal');

  function openModal(member) {
    drawCharacter(document.getElementById('modalSprite'), member);
    document.getElementById('modalName').textContent = member.name;
    document.getElementById('modalRole').textContent = member.role;
    document.getElementById('modalIntro').textContent = member.intro;
    playCardSound();
    modal.showModal();
  }

  team.forEach(member => {
    const button = createMemberCard('button', member);
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'dialog');
    button.addEventListener('click', () => openModal(member));
    list.append(button);
  });

  document.getElementById('modalClose').addEventListener('click', () => modal.close());
  // 팝업 바깥의 어두운 부분을 눌러도 닫힌다. Esc 키는 브라우저가 처리한다
  modal.addEventListener('click', event => { if (event.target === modal) modal.close(); });
}

// 팀원마다 개인 홈페이지로 가는 링크를 만든다.
function setupHomeLinks(team) {
  const list = document.getElementById('homeLinks');
  team.forEach(member => {
    const link = createMemberCard('a', member);
    link.href = member.page;
    list.append(link);
  });
}

// 풀페이지: 휠을 한 번 굴리면 다음 .page로 넘어간다. 터치와 키보드는 CSS scroll-snap이 맞춘다.
function setupFullPage() {
  const pages = [...document.querySelectorAll('.page')];
  const MOVE_TIME = 700;  // 넘어가는 동안 추가 휠을 무시하는 시간(ms)
  const WHEEL_GAP = 120;  // 이보다 짧은 간격의 휠은 같은 동작(트랙패드 관성)으로 본다
  let movedAt = -Infinity;
  let wheeledAt = -Infinity;

  addEventListener('wheel', event => {
    // Ctrl+휠(확대/축소)과 가로 스크롤은 건드리지 않는다
    if (document.querySelector('dialog[open]')) return; // 팝업이 떠 있으면 넘기지 않는다
    if (event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    const now = performance.now();
    const sameGesture = now - wheeledAt < WHEEL_GAP;
    wheeledAt = now;
    const moving = now - movedAt < MOVE_TIME;

    const down = event.deltaY > 0;
    const tops = pages.map(page => Math.abs(page.getBoundingClientRect().top));
    const current = tops.indexOf(Math.min(...tops));
    // 내용이 화면보다 길면 끝까지 스크롤한 뒤에 넘어간다
    const box = pages[current].getBoundingClientRect();
    if (!moving && box.height > innerHeight + 2 && (down ? box.bottom > innerHeight + 2 : box.top < -2)) return;

    event.preventDefault();
    const next = pages[current + (down ? 1 : -1)];
    if (!next || sameGesture || moving) return;
    movedAt = now;
    next.scrollIntoView(); // 부드러운 이동 여부는 CSS scroll-behavior를 따른다
  }, { passive: false });
}

// 화면 가운데에 걸린 .page를 현재 화면으로 본다. 히어로에서는 헤더를 숨긴다.
function setupHeader() {
  const header = document.querySelector('.site-header');
  const links = header.querySelectorAll('nav a');
  const observer = new IntersectionObserver(entries => {
    const entry = entries.filter(e => e.isIntersecting).pop();
    if (!entry) return;
    const { id } = entry.target;
    header.classList.toggle('shown', id !== 'hero');
    links.forEach(link => {
      if (link.hash === `#${id}`) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  }, { rootMargin: '-50% 0px -50% 0px' });
  document.querySelectorAll('.page').forEach(page => observer.observe(page));
}

/* ---------- 실행 ---------- */
createTreehouseBackground(document.getElementById('treehouseBg'));
setupTeamIntro(TEAM);
setupMemberList(TEAM);
setupHomeLinks(TEAM);
setupFullPage();
setupHeader();
