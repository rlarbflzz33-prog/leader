// 메인 화면 배경음악: 화면에 보이지 않는 유튜브 플레이어를 재생한다
(() => {
  const YOUTUBE = "https://www.youtube.com";
  const player = document.querySelector("#main-bgm");
  const START_AT = 0.1; // 음원의 앞 0.1초를 건너뛰고 시작한다
  let playing = false;
  let started = false; // 한 번이라도 재생되었는가

  const send = (message) => player.contentWindow.postMessage(JSON.stringify(message), YOUTUBE);
  const play = () => {
    if (playing) return;
    if (!started) send({ event: "command", func: "seekTo", args: [START_AT, true] });
    send({ event: "command", func: "playVideo", args: [] });
  };

  // 플레이어에게 상태를 알려 달라고 요청한다
  const listen = () => send({ event: "listening" });
  player.addEventListener("load", listen);
  listen();

  window.addEventListener("message", (event) => {
    if (event.origin !== YOUTUBE || event.source !== player.contentWindow) return;
    const data = JSON.parse(event.data);
    const state = typeof data.info === "number" ? data.info : data.info?.playerState;
    if (state !== undefined) playing = state === 1;
    if (playing) started = true;
    // 플레이어가 준비되면 바로 재생을 시도한다
    if (data.event === "onReady" || data.event === "initialDelivery") play();
  });

  // 브라우저가 자동 재생을 막으면, 처음 클릭하거나 키를 누를 때 재생한다
  window.addEventListener("click", play, true);
  window.addEventListener("keydown", play, true);
})();
