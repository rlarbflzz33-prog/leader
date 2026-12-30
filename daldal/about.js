const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

// ---------- 취미 캐러셀: 버튼을 누를 때마다 과녁을 1장씩 넘긴다 ----------
const track = document.querySelector("#hobby-track");
const carousel = document.querySelector(".carousel");
let moving = false;

// 화면 밖의 과녁은 키보드로 선택되지 않게 한다
function updateVisible() {
  const show = Number(getComputedStyle(carousel).getPropertyValue("--show"));
  [...track.children].forEach((card, index) => { card.inert = index >= show; });
}

async function move(direction) {
  if (moving) return;
  moving = true;

  // 카드 1장의 너비 + 카드 사이 간격
  const step = track.children[1].offsetLeft - track.children[0].offsetLeft;
  const shifted = `translateX(${-step}px)`;
  const isNext = direction === "next";

  // 이전: 마지막 카드를 맨 앞으로 옮긴 뒤 밀어 넣는다
  if (!isNext) track.prepend(track.lastElementChild);

  await track.animate(
    { transform: isNext ? ["none", shifted] : [shifted, "none"] },
    { duration: reduceMotion.matches ? 0 : 300, easing: "steps(8)" }
  ).finished;

  // 다음: 밀려난 첫 카드를 맨 뒤로 옮겨 계속 순환시킨다
  if (isNext) track.append(track.firstElementChild);
  updateVisible();
  moving = false;
}

document.querySelector("#hobby-prev").addEventListener("click", () => move("prev"));
document.querySelector("#hobby-next").addEventListener("click", () => move("next"));
window.addEventListener("resize", updateVisible);
updateVisible();

// ---------- 관심 있는 것 상점: 구매하면 메소가 줄고 가방에 담긴다 ----------
const message = document.querySelector("#shop-message");
const mesoText = document.querySelector("#meso");
const bag = document.querySelector("#bag");
const keeper = document.querySelector("#keeper");
let meso = 20000;

function buy(item) {
  const button = item.querySelector(".buy");
  if (button.getAttribute("aria-disabled") === "true") return;

  const { name, price } = item.dataset;
  meso -= Number(price);
  mesoText.textContent = meso.toLocaleString("ko-KR");
  button.setAttribute("aria-disabled", "true");
  button.textContent = "완료";

  // 가방의 첫 빈칸에 같은 그림과 툴팁을 넣는다
  const slot = bag.querySelector(".slot:not(.bought)");
  const tooltip = item.querySelector(".tooltip").cloneNode(true);
  const slotButton = document.createElement("button");
  tooltip.id = `bag-${tooltip.id}`;
  slotButton.type = "button";
  slotButton.setAttribute("aria-label", name);
  slotButton.setAttribute("aria-describedby", tooltip.id);
  const icon = item.querySelector(".goods-icon").cloneNode();
  icon.className = "";
  slotButton.append(icon);
  slot.append(slotButton, tooltip);
  slot.classList.add("bought");

  // 상인이 기뻐서 폴짝 뛴다
  if (!reduceMotion.matches) {
    keeper.animate({ transform: ["none", "translateY(-6%)", "none", "translateY(-4%)", "none"] }, { duration: 450, easing: "steps(6)" });
  }

  const soldOut = !bag.querySelector(".slot:not(.bought)");
  message.textContent = soldOut
    ? "전부 구매하셨네요! 이제 손지원의 관심사를 다 아시겠어요."
    : `구매 완료! 가방에 담았어요: ${name}`;
}

document.querySelectorAll(".goods-item").forEach((item) => {
  item.querySelector(".buy").addEventListener("click", () => buy(item));
});

// 첫 페이지의 스킬 장면을 거쳐 들어왔으면 하얀빛이 걷히며 나타난다
try {
  if (sessionStorage.getItem("fromSkill")) {
    sessionStorage.removeItem("fromSkill");
    document.body.classList.add("arrive");
    document.body.addEventListener("animationend", (event) => {
      if (event.animationName === "arrive") document.body.classList.remove("arrive");
    });
  }
} catch {}

// ---------- 처음으로: 치타를 타고 달려가 간판에 화살을 쏘고, 맞으면 첫 페이지로 돌아간다 ----------
const $ = (selector) => document.querySelector(selector);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const home = $("#home");
const ride = $("#ride");
const actor = $("#actor");
const cheetah = $("#cheetah");
const hunterStand = $("#hunter-stand");
const hunterRide = $("#hunter-ride");
const rideSign = $("#ride-sign");
const bolt = $("#bolt");
let riding = false;

// 요소 안의 한 점(가로, 세로 비율)을 장면 기준 좌표로 바꾼다
function pointOf(element, x, y) {
  const box = element.getBoundingClientRect();
  const base = ride.getBoundingClientRect();
  return { x: box.left - base.left + box.width * x, y: box.top - base.top + box.height * y };
}

async function callCheetah() {
  const distance = actor.offsetLeft + actor.offsetWidth;
  cheetah.style.visibility = "visible";
  actor.classList.add("running");
  await cheetah.animate(
    { transform: [`translateX(${-distance}px)`, "none"] },
    { duration: 700, easing: "ease-out" }
  ).finished;
  actor.classList.remove("running");
}

async function mountCheetah() {
  // 서 있는 그림은 탄 그림보다 12칸 아래에 그려져 있다 (전체 높이 84칸)
  const unit = actor.offsetHeight / 84;
  await hunterStand.animate(
    { transform: ["none", `translateY(${-34 * unit}px)`, `translateY(${-12 * unit}px)`] },
    { duration: 380, easing: "ease-in-out" }
  ).finished;
  hunterStand.style.visibility = "hidden";
  hunterRide.style.visibility = "visible";
}

async function shoot() {
  const from = pointOf(actor, 0.8, 0.37);
  const to = pointOf(rideSign, 0.5, 0.5);
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const place = ({ x, y }) =>
    `translate(${x - bolt.offsetWidth}px, ${y - bolt.offsetHeight / 2}px) rotate(${angle}rad)`;

  bolt.style.visibility = "visible";
  bolt.style.transform = place(to);
  await bolt.animate({ transform: [place(from), place(to)] }, { duration: 260 }).finished;

  // 명중: 간판이 흔들린다
  await rideSign.animate(
    { transform: ["none", "rotate(5deg)", "rotate(-4deg)", "rotate(2deg)", "none"] },
    { duration: 380 }
  ).finished;
}

async function playRide() {
  riding = true;
  ride.classList.add("playing");
  await wait(350);
  await callCheetah();
  await mountCheetah();

  // 간판 바로 앞까지 달려가면서 중간에 화살을 쏜다
  const distance = Math.max(0, rideSign.offsetLeft - actor.offsetLeft - actor.offsetWidth * 0.95);
  actor.classList.add("running");
  const run = actor.animate(
    { transform: ["none", `translateX(${distance}px)`] },
    { duration: 900, easing: "ease-in", fill: "forwards" }
  );
  run.finished.then(() => actor.classList.remove("running"));
  await wait(450);
  await Promise.all([shoot(), run.finished]);
  await wait(200);
  goHome();
}

function goHome() {
  // 건너뛰어서 이미 이동 중이면 다시 이동하지 않는다
  if (!riding) return;
  riding = false;
  location.href = home.href;
}

home.addEventListener("click", (event) => {
  // 새 탭으로 열기와 동작 줄이기 설정에서는 장면 없이 원래 링크로 이동한다
  if (event.ctrlKey || event.shiftKey || event.metaKey || reduceMotion.matches) return;
  event.preventDefault();
  if (!riding) playRide();
});

// 장면을 클릭하거나 Esc를 누르면 건너뛴다
ride.addEventListener("click", goHome);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") goHome();
});

// 뒤로 가기로 돌아오면 장면을 처음 상태로 되돌린다
window.addEventListener("pageshow", (event) => {
  if (!event.persisted) return;
  actor.getAnimations().forEach((animation) => animation.cancel());
  actor.classList.remove("running");
  for (const element of [cheetah, hunterRide, hunterStand, bolt]) element.style.visibility = "";
  ride.classList.remove("playing");
});
