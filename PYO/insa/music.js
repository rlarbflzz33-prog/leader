'use strict';

/* =====================================================================
   배경음악: 이 페이지를 위해 새로 만든 로파이 곡 '밤골목'
   음원 파일 없이 브라우저가 악보를 직접 연주합니다. 16마디 반복, 74BPM.
   ===================================================================== */
const BGM = (() => {
  const STEP = 60 / 74 / 4, note = (n) => 440 * 2 ** ((n - 69) / 12);
  // 마디마다 [베이스, 화음]
  const CHORDS = [[38, [60, 65, 69, 76]], [43, [58, 62, 65, 69]], [36, [58, 64, 67, 74]], [41, [57, 60, 64, 67]], [46, [57, 62, 65, 72]], [40, [58, 62, 67, 74]], [45, [55, 61, 64, 70]], [38, [57, 60, 65, 76]]];
  // [마디, 16분음표 위치, 음, 길이]: 뒤쪽 8마디에서만 나오는 가락
  const TUNE = [[8, 4, 81, 3], [8, 8, 77, 2], [8, 11, 76, 5], [9, 6, 74, 2], [9, 8, 77, 6], [10, 4, 79, 2], [10, 7, 76, 3], [10, 12, 72, 4], [11, 6, 69, 8], [12, 2, 74, 2], [12, 5, 77, 3], [12, 10, 81, 6], [13, 4, 79, 3], [13, 9, 74, 6], [14, 4, 73, 2], [14, 7, 76, 2], [14, 10, 79, 5], [15, 2, 77, 3], [15, 6, 74, 9]];
  let ac = null, out = null, wet = null, hiss = null, timer = 0, next = 0, step = 0, wanted = false, ducked = false;

  function noise(sec, make) { const b = ac.createBuffer(1, ac.sampleRate * sec, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = make(i); return b; }
  function tone(type, f, t, len, vol, to, bend) {
    const o = ac.createOscillator(), v = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (bend) o.frequency.exponentialRampToValueAtTime(bend, t + len);
    o.detune.value = Math.sin(t * 1.7) * 7; // 늘어진 테이프처럼 음이 살짝 흔들린다
    v.gain.setValueAtTime(.0001, t); v.gain.linearRampToValueAtTime(vol, t + .012); v.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(v).connect(to); o.start(t); o.stop(t + len + .02);
  }
  function hit(t, len, vol, type, freq) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = hiss; f.type = type; f.frequency.value = freq; v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(f).connect(v).connect(out); s.start(t, Math.random()); s.stop(t + len); }
  function play(i, t) {
    const bar = i / 16 | 0, k = i % 16, [bass, chord] = CHORDS[bar % 8];
    if (k === 0 || k === 10) chord.forEach((n, q) => { const len = k ? 1.1 : 2.1, at = t + q * .018; tone('sine', note(n), at, len, k ? .045 : .07, wet); tone('triangle', note(n), at, len * .6, .018, wet); });
    if (k === 0 || k === 7 || k === 10) tone('triangle', note(bass + (k === 7 ? 12 : 0)), t, k ? .35 : .8, .2, out);
    if (k === 0 || k === 7 || (k === 10 && bar % 2)) tone('sine', 120, t, .2, .42, out, 42);
    if (k === 4 || k === 12) { hit(t, .16, .16, 'bandpass', 1500); tone('triangle', 190, t, .08, .07, out, 120); }
    if (k % 2 === 0) hit(t, k === 14 ? .09 : .035, k % 4 ? .05 : .03, 'highpass', 6500);
    TUNE.forEach(([b, at, n, len]) => { if (b === bar && at === k) { tone('sine', note(n), t, len * STEP * 1.6, .075, wet); tone('sine', note(n + 12), t, len * STEP * .5, .012, wet); } });
  }
  function schedule() {
    if (next < ac.currentTime - .2) next = ac.currentTime + .05; // 탭이 쉬었다 돌아온 경우
    while (next < ac.currentTime + .35) { play(step, next + (step % 2 ? STEP * .16 : 0)); next += STEP; step = (step + 1) % 256; }
  }
  const level = () => { if (out) out.gain.setTargetAtTime(wanted && !ducked ? .5 : 0, ac.currentTime, .25); };

  return {
    start(context) {
      if (!context || ac) return; ac = context; out = ac.createGain(); out.gain.value = 0;
      const warm = ac.createBiquadFilter(); warm.type = 'lowpass'; warm.frequency.value = 3000; out.connect(warm).connect(ac.destination);
      wet = ac.createGain(); const echo = ac.createDelay(1), back = ac.createGain(); echo.delayTime.value = STEP * 3; back.gain.value = .28; wet.connect(out); wet.connect(echo); echo.connect(back).connect(echo); back.connect(out);
      hiss = noise(2, () => Math.random() * 2 - 1);
      const vinyl = ac.createBufferSource(), v = ac.createGain(); vinyl.buffer = noise(4, () => (Math.random() - .5) * .012 + (Math.random() < .00012 ? Math.random() - .5 : 0)); vinyl.loop = true; v.gain.value = .3; vinyl.connect(v).connect(out); vinyl.start();
      next = ac.currentTime + .1; timer = setInterval(schedule, 90); wanted = true; level();
    },
    set(on) { wanted = on; level(); },       // 소리 켬/끔 버튼
    duck(on) { ducked = on; level(); },      // 노래 미리듣기 중에는 잠시 멈춘다
    get state() { return { running: !!timer, step, ducked, wanted, gain: out ? out.gain.value : 0 }; }
  };
})();
