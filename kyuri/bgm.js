// 배경음악: 화면에 보이지 않는 유튜브 플레이어 두 개를 장소에 맞춰 바꿔 재생한다
(() => {
  const YOUTUBE = "https://www.youtube.com";
  const cutscene = document.querySelector("#cutscene");
  const duel = document.querySelector("#duel");
  const main = { frame: document.querySelector("#bgm-frame"), playing: false };
  const arena = { frame: document.querySelector("#bgm-duel-frame"), playing: false };

  const send = ({ frame }, message) => frame.contentWindow.postMessage(JSON.stringify(message), YOUTUBE);
  const command = (player, func, args = []) => send(player, { event: "command", func, args });
  const cutsceneDone = () => cutscene.classList.contains("out");
  const inArena = () => !duel.hidden && duel.classList.contains("playing");
  const current = () => (inArena() ? arena : main);

  // 지금 장소의 음악이 안 나오고 있으면 재생한다
  function play() {
    if (cutsceneDone() && !current().playing) command(current(), "playVideo");
  }

  // 플레이어에게 상태를 알려 달라고 요청한다
  [main, arena].forEach((player) => {
    const listen = () => send(player, { event: "listening" });
    player.frame.addEventListener("load", listen);
    listen();
  });

  window.addEventListener("message", (event) => {
    const player = [main, arena].find(({ frame }) => event.source === frame.contentWindow);
    if (event.origin !== YOUTUBE || !player) return;
    const data = JSON.parse(event.data);
    const state = typeof data.info === "number" ? data.info : data.info?.playerState;
    if (state !== undefined) player.playing = state === 1;
    // 늦게 재생을 시작한 음악은 그 장소가 아니면 멈춘다
    if (player.playing && player !== current()) command(player, "pauseVideo");
    // 플레이어가 컷신보다 늦게 준비된 경우
    if (data.event === "onReady" || data.event === "initialDelivery") play();
  });

  // 컷신이 끝나면 바로 재생한다
  new MutationObserver(play).observe(cutscene, { attributeFilter: ["class"] });

  // 결투장에 들어가면 결투 음악(처음부터), 나오면 원래 음악(이어서)
  let wasInArena = false;
  new MutationObserver(() => {
    if (inArena() === wasInArena) return;
    wasInArena = inArena();
    const other = wasInArena ? main : arena;
    command(other, "pauseVideo");
    other.playing = false;
    if (wasInArena) command(arena, "seekTo", [0, true]);
    command(current(), "playVideo");
  }).observe(duel, { attributeFilter: ["class", "hidden"] });

  // 브라우저가 자동 재생을 막으면, 클릭하거나 키를 누를 때 재생한다
  window.addEventListener("click", play, true);
  window.addEventListener("keydown", play, true);
})();
