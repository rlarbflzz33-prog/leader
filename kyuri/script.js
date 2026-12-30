const $ = (selector) => document.querySelector(selector);
const VIEW = 620; // 화면의 논리 크기 (620 x 350)

const frame = $(".frame");
const stage = $("#stage");
const hero = $("#hero");
const pirate = $("#pirate");
const portal = $("#portal");
const nextPortal = $("#portal-next");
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
let speed = 0;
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

// 캐릭터 움직임: 속도, 걸음 박자, 착지 눌림, 엎드림 정도, 발사 반동
let velocity = 0;
let step = 0;
let squash = 0;
let crouch = 0;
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
setTimeout(arrive, 4200); // 애니메이션이 꺼진 환경 대비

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
    line: "안녕! 귤이 좋아하는 영화는 해리포터래. 최애 기숙사는 후플푸프! 성실함과 의리를 소중히 여기는 점이 마음에 든대.",
  },
  {
    element: $(".chef"),
    room: 3,
    name: "판다 요리사",
    face: "images/chef-face.png",
    line: "어서 와! 귤이 가장 좋아하는 건 스쿠버다이빙이래. 일본에서 스노클링 가이드를 했고, 스쿠버다이빙 강사래.",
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
function jump() {
  if (height === 0) speed = 230;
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
  const walk = height > 0 ? 0 : Math.min(1, Math.abs(velocity) / 210);
  step = walk ? step + delta * 9 * walk : 0;
  squash = Math.max(0, squash - delta * 6);
  kick = Math.max(0, kick - delta * 8);

  // 점프 중에는 다리를 벌린 첫 번째 그림을 쓴다
  const image = height > 0 ? WALK[0] : walk ? WALK[Math.floor(step) % WALK.length] : STAND;
  if (pirate.getAttribute("src") !== image) pirate.setAttribute("src", image);

  const air = height > 0 ? (Math.abs(speed) / 230) * 0.12 : 0;
  const wide = (1 - air * 0.6) * (1 + squash * 0.16) * (1 + crouch * 0.1);
  const tall = (1 + air) * (1 - squash * 0.2) * (1 - crouch * 0.4);
  // 원래 그림이 왼쪽을 보고 있으므로 오른쪽(facing = 1)일 때 뒤집는다
  pirate.style.transform = `translateX(${-facing * kick * 3}px) scale(${-facing * wide}, ${tall})`;
}

function tick(now) {
  const delta = Math.min((now - last) / 1000, 0.05);
  last = now;
  // 지금 있는 장면이나 방의 범위 (선내에서는 방 밖으로 걸어 나갈 수 없다)
  const { left, width } = scene === "inside" ? rooms[roomAt(x)] : { left: 0, width: VIEW };

  const prone = held.down && height === 0; // 엎드리면 걷지 않는다
  const direction = prone ? 0 : held.right - held.left;
  if (direction) facing = direction;
  // 바로 최고 속도가 되지 않고, 출발할 때 빨라지고 멈출 때 살짝 미끄러진다
  velocity += (direction * 210 - velocity) * Math.min(1, delta * 14);
  if (prone || (!direction && Math.abs(velocity) < 5)) velocity = 0;
  x = Math.min(left + width - 40, Math.max(left + 40, x + velocity * delta));

  const airborne = height > 0;
  height = Math.max(0, height + speed * delta);
  speed = height > 0 ? speed - 720 * delta : 0;
  if (airborne && height === 0) squash = 1; // 착지
  crouch += ((prone ? 1 : 0) - crouch) * Math.min(1, delta * 18);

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
  $("#up-hint").hidden = !nearPortal();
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
