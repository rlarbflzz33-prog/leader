// 대화창 넘기기: 섹션을 한 번에 하나만 보여주고, 주소의 #id가 바뀌면 그 대화창으로 교체한다.
// 마우스 휠을 한 번 움직이면 섹션 순서대로 하나씩 넘어간다.
// 이전/다음 버튼은 href="#섹션id" 링크라서 브라우저 뒤로 가기도 그대로 동작한다.
(() => {
  const sections = [...document.querySelectorAll('section[id]')];

  const MOVE_TIME = 400;  // 넘어간 직후 추가 휠을 무시하는 시간(ms)
  const WHEEL_GAP = 120;  // 이보다 짧은 간격의 휠은 같은 동작(트랙패드 관성)으로 본다
  let movedAt = -Infinity;
  let wheeledAt = -Infinity;

  function show(moveFocus) {
    const id = location.hash.slice(1);
    const current = sections.find(s => s.id === id) || sections[0];
    sections.forEach(s => { s.hidden = s !== current; });
    scrollTo(0, 0);
    if (moveFocus) current.querySelector('.dialog').focus({ preventScroll: true });
  }

  addEventListener('wheel', event => {
    // Ctrl+휠(확대/축소)과 가로 스크롤은 건드리지 않는다
    if (event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    const now = performance.now();
    const sameGesture = now - wheeledAt < WHEEL_GAP;
    wheeledAt = now;

    // 대화창이 화면보다 길면 끝까지 스크롤한 뒤에 넘어간다
    const down = event.deltaY > 0;
    const maxScroll = document.documentElement.scrollHeight - innerHeight;
    if (down ? scrollY < maxScroll - 2 : scrollY > 2) return;

    const next = sections[sections.findIndex(s => !s.hidden) + (down ? 1 : -1)];
    if (!next || sameGesture || now - movedAt < MOVE_TIME) return;
    movedAt = now;
    location.hash = next.id;
  }, { passive: true });

  addEventListener('hashchange', () => show(true));
  show(false);
})();
