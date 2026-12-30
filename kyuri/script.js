const $ = (selector) => document.querySelector(selector);
const VIEW = 620; // 화면의 논리 크기 (620 x 350)

const frame = $(".frame");
const stage = $("#stage");
const hero = $("#hero");
const pirate = $("#pirate");
const portal = $("#portal");
const nextPortal = $("#portal-next");
const portalGuide = $("#portal-guide");

// ----- 포탈의 빛: 가는 빛줄기를 캔버스에 직접 그린다 -----
const GLOW_W = 120;
const GLOW_H = 220;
const GLOW_SCALE = 3; // 화면을 확대해도 선이 뭉개지지 않게 3배로 그린다
const BASE = GLOW_H - 12; // 바닥 높이

// 0 ~ 1 사이의 고정된 난수 (줄기마다 늘 같은 값)
const noise = (n) => Math.abs(Math.sin(n * 127.1) * 43758.5453) % 1;

const glows = [$("#beam"), portal, nextPortal].map((element) => {
  const canvas = document.createElement("canvas");
  canvas.width = GLOW_W * GLOW_SCALE;
  canvas.height = GLOW_H * GLOW_SCALE;
  canvas.className = "glow";
  element.append(canvas);
  const context = canvas.getContext("2d");
  context.scale(GLOW_SCALE, GLOW_SCALE);
  return { element, context };
});

// 아래(x1)에서 위(x2)로 갈수록 투명해지는 선 하나
function streak(context, x1, x2, length, width, color, alpha) {
  const gradient = context.createLinearGradient(0, BASE, 0, BASE - length);
  gradient.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
  gradient.addColorStop(0.35, `rgba(${color}, ${alpha * 0.85})`);
  gradient.addColorStop(1, `rgba(${color}, 0)`);
  context.strokeStyle = gradient;
  context.lineWidth = width;
  context.beginPath();
  context.moveTo(x1, BASE);
  context.lineTo(x2, BASE - length);
  context.stroke();
}

// 가운데가 밝고 가장자리로 갈수록 사라지는 타원
function halo(context, y, radiusX, radiusY, stops) {
  context.save();
  context.translate(GLOW_W / 2, y);
  context.scale(radiusX, radiusY);
  const gradient = context.createRadialGradient(0, 0, 0, 0, 0, 1);
  stops.forEach(([offset, color]) => gradient.addColorStop(offset, color));
  context.fillStyle = gradient;
  context.fillRect(-1, -1, 2, 2);
  context.restore();
}

function drawGlow(context, time) {
  const middle = GLOW_W / 2;
  // 줄기마다 다른 속도로 천천히 오르내리는 값 (0 ~ 1)
  const wave = (i) => 0.5 + 0.5 * Math.sin(time * (0.8 + noise(i + 3) * 1.6) + noise(i + 7) * 6.28);
  context.clearRect(0, 0, GLOW_W, GLOW_H);

  // 아치 모양의 옅은 연보라빛 몸통
  context.save();
  context.filter = "blur(6px)";
  const body = context.createLinearGradient(0, BASE, 0, BASE - 100);
  body.addColorStop(0, "rgba(255, 255, 255, 0.95)");
  body.addColorStop(0.4, "rgba(232, 222, 255, 0.7)");
  body.addColorStop(1, "rgba(190, 150, 210, 0.3)");
  context.fillStyle = body;
  context.beginPath();
  context.moveTo(middle - 34, BASE);
  context.bezierCurveTo(middle - 37, BASE - 125, middle + 37, BASE - 125, middle + 34, BASE);
  context.fill();
  context.restore();

  // 몸통 안의 촘촘한 결
  for (let i = 0; i < 70; i++) {
    const side = (i / 69) * 2 - 1; // -1(왼쪽 끝) ~ 1(오른쪽 끝)
    const start = middle + side * 30;
    const length = (40 + 56 * Math.sqrt(1 - side * side * 0.9)) * (0.65 + 0.35 * wave(i)) + noise(i) * 10;
    const color = i % 3 === 0 ? "255, 255, 255" : i % 3 === 1 ? "176, 150, 255" : "226, 190, 236";
    streak(context, start, start + side * 7, length, 0.5 + noise(i + 1) * 1.1, color, 0.3 + 0.6 * wave(i + 20));
  }

  // 아치 위로 길게 솟는 실선
  for (let i = 0; i < 13; i++) {
    const start = middle + (i - 6) * 4.6 + (noise(i + 50) - 0.5) * 4;
    const length = 110 + noise(i + 60) * 80 + wave(i + 40) * 25;
    streak(context, start, start, length, 0.7, "255, 255, 255", 0.5 + 0.5 * wave(i + 90));
  }

  // 바닥에서 부채꼴로 터지는 짧고 밝은 빛
  for (let i = 0; i < 36; i++) {
    const side = (i / 35) * 2 - 1;
    const start = middle + side * 27;
    const length = 14 + noise(i + 30) * 24 * (0.6 + 0.4 * wave(i + 70));
    streak(context, start, start + side * 13, length, 1.2, "200, 230, 255", 0.9);
  }
  halo(context, BASE - 4, 44, 17, [
    [0, "rgba(255, 255, 255, 1)"],
    [0.5, "rgba(255, 255, 255, 0.9)"],
    [0.75, "rgba(190, 225, 255, 0.55)"],
    [1, "rgba(190, 170, 255, 0)"],
  ]);
}

function animateGlows(now) {
  glows.forEach(({ element, context }) => {
    if (element.offsetParent) drawGlow(context, now / 1000); // 보이는 포탈만 그린다
  });
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) requestAnimationFrame(animateGlows);
}
requestAnimationFrame(animateGlows);
const miniPortals = [...document.querySelectorAll(".map-inside .mini-portal")];
const talk = $("#talk");
const dialog = $("#dialog");
const zones = [...document.querySelectorAll("[data-zone]")];
const dots = [...document.querySelectorAll(".map-inside i")];

// 선내의 방: 이미지마다 너비와 바닥 높이가 다르다
let edge = 0;
const rooms = [...document.querySelectorAll(".room")].map((element) => {
  const room = { left: edge, width: parseFloat(element.style.width), floor: Number(element.dataset.floor) };
  edge += room.width;
  return room;
});

function roomAt(position) {
  const index = rooms.findIndex((room) => position < room.left + room.width);
  return index < 0 ? rooms.length - 1 : index;
}

// 장면별 설정: 너비, 포탈 위치, 시작 위치
const scenes = {
  outside: { width: VIEW, portal: 451, start: 170 }, // 포탈: 노틸러스호 옆 해치의 빛기둥
  inside: { width: edge, start: 140 },
};

// 방마다 왼쪽은 이전 방(첫 방은 갑판 밖), 오른쪽은 다음 방으로 가는 포탈. 마지막 방에는 오른쪽 포탈이 없다
const PORTAL_INSET = 70;
const leftPortal = (i) => rooms[i].left + PORTAL_INSET;
const rightPortal = (i) => rooms[i].left + rooms[i].width - PORTAL_INSET;
const hasNext = (i) => i < rooms.length - 1;

const floorAt = (position) => (scene === "inside" ? rooms[roomAt(position)].floor : 305);

let scene = "outside";
let x = scenes.outside.start;
let height = 0;
let airTime = null; // 점프를 시작한 뒤 지난 시간(초). 땅에 있으면 null
let facing = 1;
let camera = 0;
let arrived = false;
let showAll = false;
let zone = -1;
let last = performance.now();
let lastShot = 0;
const held = { left: false, right: false, down: false };
const found = new Set();

// 걷기 동작 그림 4장 (미리 불러 둔다)
const STAND = "images/stand.png";
const WALK = [1, 2, 3, 4].map((n) => `images/walk${n}.png`);
WALK.forEach((path) => (new Image().src = path));
const PRONE = "images/prone.png"; // 엎드린 자세
new Image().src = PRONE;

// 캐릭터 움직임: 속도, 걸음 박자, 발사 반동
const WALK_SPEED = 135; // 화면 끝에서 끝까지(40 ~ 580) 약 4초
const WALK_BOB = 1.5; // 걸을 때 몸이 위아래로 흔들리는 폭(px)
let velocity = 0;
let step = 0;
let kick = 0;

// 창 크기에 맞춰 게임 화면을 확대/축소한다
function resize() {
  const scale = frame.clientWidth / VIEW;
  stage.style.transform = `scale(${scale})`;
  frame.style.height = `${350 * scale}px`;
}
window.addEventListener("resize", resize);
resize();

// 대화창을 열고 대사를 보여 준다 (아래 상태바의 채팅에도 남긴다)
// 대화창의 화자를 정한다. NPC가 말할 때는 가운데에 띄우고 "다음" 버튼을 숨긴다
function speaker(name, face, isNpc) {
  $("#npc-name").textContent = name;
  $("#npc-face").src = face;
  dialog.classList.toggle("center", isNpc);
  $("#next").hidden = isNpc;
}

function say(text) {
  speaker("김규리", "images/character2.png", false);
  talk.textContent = text;
  $("#chat").textContent = text;
  dialog.hidden = false;
}

// ----- 노틸러스호 도착 -----
function arrive() {
  if (arrived) return;
  arrived = true;
  $("#beam").hidden = false;
  // 배가 가려지지 않게 대화창은 열지 않고 채팅 줄로 알린다
  $("#chat").textContent = "노틸러스호가 도착했어! 배 옆의 빛기둥에서 ↑ 키를 눌러 승선해.";
}
$("#sub").addEventListener("animationend", (event) => {
  if (event.animationName === "sail-in") arrive();
});

// ----- 입장 컷신: 메인 페이지에서 나를 눌러 들어오면 한 번 나온다 -----
// 장면이 바뀌는 시간은 style.css 의 animation-delay 로 정한다
const cutscene = $("#cutscene");

// 화면을 지나가는 하얀 속도선
for (let i = 0; i < 16; i++) {
  const speedLine = document.createElement("span");
  speedLine.style.top = `${(i * 61) % 100}%`;
  speedLine.style.width = `${18 + ((i * 13) % 25)}vw`;
  speedLine.style.animationDuration = `${0.3 + ((i * 7) % 5) / 14}s`;
  speedLine.style.animationDelay = `-${((i * 11) % 10) / 14}s`;
  $(".cut-lines").append(speedLine);
}

// 컷신 동안에는 노틸러스호를 멈춰 두었다가, 끝난 뒤에 들어오게 한다
stage.classList.add("intro");
let cutTimer = setTimeout(endCutscene, 3000); // 컷신이 나오는 동안에만 0이 아니다

// 3초가 지나거나 건너뛰면: 하얀빛을 걷어 내고 게임을 시작한다
function endCutscene() {
  if (!cutTimer) return;
  clearTimeout(cutTimer);
  cutTimer = 0;
  stage.classList.remove("intro");
  setTimeout(arrive, 4200); // 애니메이션이 꺼진 환경 대비
  cutscene.classList.add("out");
  setTimeout(() => (cutscene.hidden = true), 600);
}
cutscene.addEventListener("click", endCutscene);

// ----- 포탈 이동 -----
// 가까이 있는 포탈의 도착지를 돌려준다. 포탈이 없으면 null
function nearPortal() {
  if (!arrived) return null;
  const near = (position) => Math.abs(x - position) < 45;

  if (scene === "outside") {
    return near(scenes.outside.portal) ? { scene: "inside", x: scenes.inside.start } : null;
  }
  const here = roomAt(x);
  if (near(leftPortal(here))) {
    return here === 0
      ? { scene: "outside", x: scenes.outside.portal - 90 }
      : { scene: "inside", x: rightPortal(here - 1) - PORTAL_INSET };
  }
  if (hasNext(here) && near(rightPortal(here))) {
    return { scene: "inside", x: leftPortal(here + 1) + PORTAL_INSET };
  }
  return null;
}

function enterPortal() {
  const target = nearPortal();
  if (!target || height > 0 || stage.classList.contains("fade")) return;
  stage.classList.add("fade");
  setTimeout(() => {
    const changedScene = scene !== target.scene;
    scene = target.scene;
    stage.dataset.scene = scene;
    x = target.x;
    velocity = 0;
    dialog.hidden = true;
    if (changedScene) {
      facing = 1;
      if (scene === "outside") $("#chat").textContent = "갑판 밖이야. 배 옆의 빛기둥에서 ↑ 키를 누르면 다시 승선할 수 있어.";
    }
    stage.classList.remove("fade");
  }, 400);
}

// ----- NPC에게 말 걸기: 화면 가운데에 대화창이 뜬다 -----
const npcs = [
  {
    element: $(".wizard"),
    room: 1,
    name: "견습 마법사",
    face: "images/wizard.svg",
    line: "쉿, 비밀 하나 알려줄게! 귤이 제일 좋아하는 영화는 해리포터야. 기숙사를 고르라면 무조건 후플푸프래. 성실하고 의리 있는 사람들이 모인 곳이라서 마음에 든대.",
  },
  {
    element: $(".chef"),
    room: 3,
    name: "판다 요리사",
    face: "images/chef-face.png",
    line: "어서 와! 오늘의 특선 메뉴는 '바닷속'이야. 귤이 제일 좋아하는 건 스쿠버다이빙이래. 일본 미야코지마에서 스노클링 가이드로 일했고, 지금은 스쿠버다이빙 강사래!",
  },
];
let talking = null; // 지금 말하고 있는 NPC
let talkedAt = 0; // 말을 건 때의 내 위치

const npcX = (npc) => rooms[npc.room].left + npc.element.offsetLeft + npc.element.offsetWidth / 2;

function talkTo(npc) {
  talking = npc;
  talkedAt = x;
  collect(npc.room);
  speaker(npc.name, npc.face, true);
  talk.textContent = npc.line;
  zones.forEach((section) => (section.hidden = true));
  dialog.hidden = false;
}

function endTalk() {
  talking = null;
  dialog.hidden = true;
}

npcs.forEach((npc) => npc.element.addEventListener("click", () => talkTo(npc)));
// 머리 위의 전구를 눌러도 같은 내용이 나온다
$(".bulb-wizard").addEventListener("click", () => talkTo(npcs[0]));
$(".bulb-chef").addEventListener("click", () => talkTo(npcs[1]));

// NPC가 있는 방은 자동으로 대화창을 띄우지 않는다
const hasNpc = (i) => npcs.some((npc) => npc.room === i);

function collect(i) {
  if (found.has(i)) return;
  found.add(i);
  dots[i].classList.add("done");
  $("#count").textContent = found.size;
}

function updateZone() {
  const next = scene === "inside" ? roomAt(x) : -1;
  if (next === zone) return;
  zone = next;

  if (zone < 0) {
    dialog.hidden = true;
  } else if (hasNpc(zone)) {
    dialog.hidden = true;
    $("#chat").textContent = zones[zone].dataset.line;
  } else {
    collect(zone);
    say(found.size === zones.length ? `퀘스트 완료! ${zones[zone].dataset.line}` : zones[zone].dataset.line);
  }
  renderZones();
}

function renderZones() {
  zones.forEach((section, i) => (section.hidden = !(showAll || (i === zone && !hasNpc(i)))));
}

$("#all").addEventListener("click", (event) => {
  showAll = !showAll;
  event.currentTarget.textContent = showAll ? "정보 닫기" : "전체 정보";
  renderZones();
  dialog.hidden = !showAll && zone < 0;
});

// ----- 대화창 버튼 -----
const lines = [
  "내 이름은 김규리, 별명은 귤이야. 노틸러스호의 팀장을 맡고 있어.",
  "방 끝의 포탈에서 ↑ 를 누르면 다른 방으로 갈 수 있어.",
  "스쿠버다이빙을 좋아해. 언젠가 같이 바닷속을 모험하자!",
];
let line = 0;

$("#next").addEventListener("click", () => say(lines[line++ % lines.length]));
$("#close").addEventListener("click", () => {
  talking = null;
  dialog.hidden = true;
});

// ----- 행동 -----
const JUMP_HEIGHT = 64; // 캐릭터 키만큼
const RISE = 0.22; // 올라가는 시간(초): 빠르게
const HANG = 0.1; // 꼭대기에서 멈추는 시간
const FALL = 0.3; // 내려오는 시간

function jump() {
  if (airTime === null) airTime = 0;
}

// 점프를 시작하고 t초 뒤의 높이
function jumpHeight(t) {
  if (t < RISE) return JUMP_HEIGHT * (1 - (1 - t / RISE) ** 2); // 빠르게 솟았다가 느려진다
  if (t < RISE + HANG) return JUMP_HEIGHT;
  return JUMP_HEIGHT * Math.max(0, 1 - ((t - RISE - HANG) / FALL) ** 2); // 점점 빠르게 떨어진다
}

function shoot() {
  const now = performance.now();
  if (now - lastShot < 250) return; // 연사 간격
  lastShot = now;
  kick = 1;

  const startX = x - camera + facing * 22;
  const startY = floorAt(x) - height - (held.down ? 9 : 16);
  const bullet = document.createElement("span");
  bullet.className = "bullet";
  bullet.style.left = `${startX}px`;
  bullet.style.top = `${startY}px`;
  stage.append(bullet);

  const distance = facing > 0 ? VIEW - startX : -startX;
  bullet.animate([{ translate: "0" }, { translate: `${distance}px` }], Math.abs(distance) * 2)
    .onfinish = () => bullet.remove();
}

// 상태에 맞춰 캐릭터의 그림과 자세를 고른다. 몸은 그대로 두고 다리만 번갈아 내딛는다
function pose(delta) {
  const walk = height > 0 ? 0 : Math.min(1, Math.abs(velocity) / WALK_SPEED);
  step = walk ? step + delta * 9 * walk : 0;
  kick = Math.max(0, kick - delta * 8);

  // 점프 중에는 다리를 벌린 첫 번째 그림, 땅에서 ↓ 를 누르면 엎드린 그림을 쓴다
  const prone = held.down && height === 0;
  const image = height > 0 ? WALK[0] : prone ? PRONE : walk ? WALK[Math.floor(step) % WALK.length] : STAND;
  pirate.classList.toggle("prone", prone);
  if (pirate.getAttribute("src") !== image) pirate.setAttribute("src", image);

  // 한 걸음 내디딜 때마다 몸이 한 번 살짝 솟는다
  const bob = walk ? Math.abs(Math.sin((step * Math.PI) / 2)) * WALK_BOB : 0;
  // 원래 그림이 왼쪽을 보고 있으므로 오른쪽(facing = 1)일 때 뒤집는다
  pirate.style.transform = `translate(${-facing * kick * 3}px, ${-bob}px) scale(${-facing}, 1)`;
}

function tick(now) {
  const delta = Math.min((now - last) / 1000, 0.05);
  last = now;
  // 지금 있는 장면이나 방의 범위 (선내에서는 방 밖으로 걸어 나갈 수 없다)
  const { left, width } = scene === "inside" ? rooms[roomAt(x)] : { left: 0, width: VIEW };

  const prone = held.down && height === 0; // 엎드리면 걷지 않는다
  const direction = prone ? 0 : held.right - held.left;
  if (direction) facing = direction;
  // 출발할 때는 빨라지고, 땅에서 방향키를 떼면 바로 멈춘다
  velocity += (direction * WALK_SPEED - velocity) * Math.min(1, delta * 14);
  if (prone || (!direction && (height === 0 || Math.abs(velocity) < 5))) velocity = 0;
  x = Math.min(left + width - 40, Math.max(left + 40, x + velocity * delta));

  if (airTime !== null) {
    airTime += delta;
    height = jumpHeight(airTime);
    if (airTime >= RISE + HANG + FALL) {
      airTime = null; // 착지
      height = 0;
    }
  }

  const floor = floorAt(x);
  camera = left + Math.min(width - VIEW, Math.max(0, x - left - VIEW / 2));
  $("#world").style.transform = `translateX(${-camera}px)`;
  hero.style.left = `${x - camera}px`;
  hero.style.top = `${floor - height}px`;
  pose(delta);

  const here = roomAt(x);

  // 바깥의 포탈은 #beam 이므로 선내에서만 그린다
  [[portal, leftPortal(here)], [nextPortal, rightPortal(here)]].forEach(([element, position]) => {
    element.hidden = scene !== "inside" || (element === nextPortal && !hasNext(here));
    element.style.left = `${position - camera}px`;
    element.style.top = `${rooms[here].floor}px`;
  });
  // 말을 건 자리에서 멀리 걸어가거나 방을 옮기면 대화창을 닫는다
  if (talking && (roomAt(x) !== talking.room || Math.abs(x - talkedAt) > 90)) endTalk();
  const onPortal = nearPortal();
  $("#up-hint").hidden = !onPortal;
  portalGuide.hidden = !onPortal;
  if (onPortal) {
    // 지금 밟고 있는 포탈의 화면 위치
    const position =
      scene === "outside" ? scenes.outside.portal
      : Math.abs(x - leftPortal(here)) < Math.abs(x - rightPortal(here)) ? leftPortal(here)
      : rightPortal(here);
    portalGuide.style.left = `${position - camera}px`;
    portalGuide.style.top = `${floor}px`;
    portalGuide.classList.toggle("flip", position - camera < VIEW / 2);
  }
  $("#map-name").textContent = scene === "inside" ? `${["조종실", "객실 복도", "화물칸", "식당"][here]}` : "노틸러스 선착장";
  // 미니맵은 방마다 같은 칸 너비를 쓴다
  const onMap = (position) => (here + (position - rooms[here].left) / rooms[here].width) / rooms.length;
  $(".map-body > b").style.left = `${(scene === "inside" ? onMap(x) : x / VIEW) * 100}%`;
  miniPortals[0].style.left = `${onMap(leftPortal(here)) * 100}%`;
  miniPortals[1].style.left = `${onMap(rightPortal(here)) * 100}%`;
  miniPortals[1].hidden = !hasNext(here);

  updateZone();
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

// ----- 키보드 -----
const moves = { ArrowLeft: "left", ArrowRight: "right", ArrowDown: "down" };
const actions = { ArrowUp: enterPortal, Alt: jump, Control: shoot };

document.addEventListener("keydown", (event) => {
  if (cutTimer) {
    // 컷신 중에는 Esc(건너뛰기)만 받는다
    if (event.key === "Escape") endCutscene();
    if (moves[event.key] || actions[event.key]) event.preventDefault();
    return;
  }
  if (moves[event.key]) {
    held[moves[event.key]] = true;
    event.preventDefault();
  } else if (actions[event.key]) {
    if (!event.repeat) actions[event.key]();
    event.preventDefault();
  }
});

document.addEventListener("keyup", (event) => {
  if (moves[event.key]) held[moves[event.key]] = false;
  if (event.key === "Alt") event.preventDefault();
});

// 창을 벗어나면 누르고 있던 키를 해제한다
window.addEventListener("blur", () => {
  held.left = held.right = held.down = false;
});

// ----- 화면 버튼 (휴대폰용) -----
document.querySelectorAll("[data-move]").forEach((button) => {
  const side = button.dataset.move;
  button.addEventListener("pointerdown", () => (held[side] = true));
  ["pointerup", "pointerleave", "pointercancel"].forEach((type) =>
    button.addEventListener(type, () => (held[side] = false))
  );
});
$("#up").addEventListener("click", enterPortal);
$("#jump").addEventListener("click", jump);
$("#attack").addEventListener("click", shoot);
