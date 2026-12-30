const $ = (selector) => document.querySelector(selector);
const VIEW = 620; // 화면의 논리 크기 (620 x 350)

const frame = $(".frame");
const stage = $("#stage");
const hero = $("#hero");
const pirate = $("#pirate");
const portal = $("#portal");
const talk = $("#talk");
const dialog = $("#dialog");
const zones = [...document.querySelectorAll("[data-zone]")];
const dots = [...document.querySelectorAll(".map-body i")];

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
  outside: { width: VIEW, portal: 250, start: 80 },
  inside: { width: edge, portal: 70, start: 160 },
};

const floorAt = (position) => (scene === "inside" ? rooms[roomAt(position)].floor : 308);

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

// 창 크기에 맞춰 게임 화면을 확대/축소한다
function resize() {
  const scale = frame.clientWidth / VIEW;
  stage.style.transform = `scale(${scale})`;
  frame.style.height = `${350 * scale}px`;
}
window.addEventListener("resize", resize);
resize();

// 대화창을 열고 대사를 보여 준다 (아래 상태바의 채팅에도 남긴다)
function say(text) {
  talk.textContent = text;
  $("#chat").textContent = text;
  dialog.hidden = false;
}

// ----- 노틸러스호 도착 -----
function arrive() {
  if (arrived) return;
  arrived = true;
  portal.hidden = false;
  say("노틸러스호가 도착했어! 빛나는 포탈 앞에서 ↑ 키를 눌러 승선해.");
}
$("#sub").addEventListener("animationend", (event) => {
  if (event.animationName === "sail-in") arrive();
});
setTimeout(arrive, 4500); // 애니메이션이 꺼진 환경 대비

// ----- 포탈 이동 -----
function nearPortal() {
  return arrived && Math.abs(x - scenes[scene].portal) < 45;
}

function enterPortal() {
  if (!nearPortal() || height > 0 || stage.classList.contains("fade")) return;
  stage.classList.add("fade");
  setTimeout(() => {
    scene = scene === "outside" ? "inside" : "outside";
    stage.dataset.scene = scene;
    x = scene === "outside" ? scenes.outside.portal - 70 : scenes.inside.start;
    camera = 0;
    facing = 1;
    say(
      scene === "inside"
        ? "여기가 내 페이지야! 오른쪽으로 걸어가며 네 구역을 모두 방문해 봐."
        : "갑판 밖이야. 포탈에서 ↑ 키를 누르면 다시 승선할 수 있어."
    );
    stage.classList.remove("fade");
  }, 400);
}

// ----- 구역에 가면 정보 보이기 -----
function updateZone() {
  const next = scene === "inside" ? rooms.findIndex((room) => Math.abs(x - (room.left + room.width / 2)) < 140) : -1;
  if (next === zone) return;
  zone = next;

  if (zone >= 0) {
    if (!found.has(zone)) {
      found.add(zone);
      dots[zone].classList.add("done");
      $("#count").textContent = found.size;
    }
    say(found.size === zones.length ? `퀘스트 완료! ${zones[zone].dataset.line}` : zones[zone].dataset.line);
  }
  renderZones();
}

function renderZones() {
  zones.forEach((section, i) => (section.hidden = !(showAll || i === zone)));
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
  "← → 로 걸어가면 구역마다 내 정보를 볼 수 있어.",
  "내 신념은 하나야. 쪽팔리게는 살지 말자!",
  "스쿠버다이빙을 좋아해. 언젠가 같이 바닷속을 모험하자!",
];
let line = 0;

$("#next").addEventListener("click", () => say(lines[line++ % lines.length]));
$("#close").addEventListener("click", () => (dialog.hidden = true));

// ----- 행동 -----
function jump() {
  if (height === 0) speed = 230;
}

function shoot() {
  const now = performance.now();
  if (now - lastShot < 250) return; // 연사 간격
  lastShot = now;

  const startX = x - camera + facing * 40;
  const startY = floorAt(x) - height - (held.down ? 17 : 29);
  const bullet = document.createElement("span");
  bullet.className = "bullet";
  bullet.style.left = `${startX}px`;
  bullet.style.top = `${startY}px`;
  stage.append(bullet);

  const distance = facing > 0 ? VIEW - startX : -startX;
  bullet.animate([{ translate: "0" }, { translate: `${distance}px` }], Math.abs(distance) * 2)
    .onfinish = () => bullet.remove();
}

function tick(now) {
  const delta = Math.min((now - last) / 1000, 0.05);
  last = now;
  const { width } = scenes[scene];

  const prone = held.down && height === 0; // 엎드리면 걷지 않는다
  const direction = prone ? 0 : held.right - held.left;
  if (direction) {
    facing = direction;
    x = Math.min(width - 40, Math.max(40, x + direction * 210 * delta));
  }

  height = Math.max(0, height + speed * delta);
  speed = height > 0 ? speed - 720 * delta : 0;

  const floor = floorAt(x);
  camera = Math.min(width - VIEW, Math.max(0, x - VIEW / 2));
  $("#world").style.transform = `translateX(${-camera}px)`;
  hero.style.left = `${x - camera}px`;
  hero.style.top = `${floor - height}px`;
  pirate.style.transform = `scale(${facing}, ${prone ? 0.6 : 1})`;
  pirate.classList.toggle("walking", direction !== 0);

  portal.hidden = !arrived;
  portal.style.left = `${scenes[scene].portal - camera}px`;
  portal.style.top = `${floorAt(scenes[scene].portal)}px`;
  $("#up-hint").hidden = !nearPortal();
  const here = roomAt(x);
  $("#map-name").textContent = scene === "inside" ? `노틸러스호 : ${["조종실", "객실 복도", "화물칸", "식당"][here]}` : "해적 섬";
  // 미니맵은 방마다 같은 칸 너비를 쓴다
  const progress = scene === "inside" ? (here + (x - rooms[here].left) / rooms[here].width) / rooms.length : x / width;
  $(".map-body b").style.left = `${progress * 100}%`;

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
