const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

// 간판을 누르면 스킬을 쓰는 장면을 보여 준 뒤 자기소개 페이지로 들어간다
const sign = document.querySelector("#sign");
const skill = document.querySelector("#skill");
// [시작 시각(ms), 장면]: 질주 → 눈매 클로즈업 → 톱니 충전 → 발사 → 발톱 자국 → 하얀 화면
const skillScenes = [[0, "dash"], [850, "cutin"], [1550, "charge"], [2350, "fire"], [2650, "claw"], [2900, "flash"]];
let skillTimers = [];

function enterAbout() {
  stopTimers();
  // 자기소개 페이지가 하얀 화면에서 이어지도록 표시를 남긴다 (저장이 막혀 있으면 그냥 이동)
  try { sessionStorage.setItem("fromSkill", "1"); } catch {}
  location.href = sign.href;
}

function stopTimers() {
  skillTimers.forEach(clearTimeout);
  skillTimers = [];
}

sign.addEventListener("click", (event) => {
  // 새 탭으로 열기와 동작 줄이기 설정에서는 장면 없이 원래 링크로 이동한다
  if (event.ctrlKey || event.shiftKey || event.metaKey || reduceMotion.matches) return;
  event.preventDefault();
  if (skillTimers.length) return;
  skillTimers = skillScenes.map(([time, name]) => setTimeout(() => skill.classList.add(name), time));
  skillTimers.push(setTimeout(enterAbout, 3300));
});

// 장면을 클릭하거나 Esc를 누르면 건너뛴다
skill.addEventListener("click", enterAbout);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && skillTimers.length) enterAbout();
});

// 뒤로 가기로 돌아오면 장면을 지운다
window.addEventListener("pageshow", (event) => {
  if (event.persisted) skill.className = "skill";
});
