// 시간대에 맞는 인사말
const hour = new Date().getHours();
let greeting = "좋은 저녁입니다";

if (hour >= 5 && hour < 12) {
  greeting = "좋은 아침입니다";
} else if (hour >= 12 && hour < 18) {
  greeting = "좋은 오후입니다";
}

document.querySelector("#greeting").textContent = greeting;

// 밝은 화면 / 어두운 화면 전환
const toggle = document.querySelector("#theme-toggle");

toggle.addEventListener("click", () => {
  const isDark = document.body.classList.toggle("dark");
  toggle.textContent = isDark ? "☀️ 밝은 화면" : "🌙 어두운 화면";
});
