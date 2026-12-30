// 객실 복도의 문으로 들어가면 견습 마법사와 마법 결투를 한다.
// script.js 의 $, x, scene, STAND, WALK, PRONE, jumpHeight 등을 함께 쓴다.
(() => {
  const DOOR_X = 508; // 객실 복도 안에서 숨겨진 포탈의 가운데 위치
  const ROOM = 1;
  const FLOOR = 300;
  const WIZARD_X = 530;
  const HERO_HP = 5;
  const WIZARD_HP = 15;
  const INTRO_TIME = 3400; // 장면이 바뀌는 시간은 duel.css 의 animation-delay 로 정한다

  const door = $(".hidden-portal");
  const overlay = $("#duel");
  const canvas = $("#duel-canvas");
  const ctx = canvas.getContext("2d");
  const result = $("#duel-result");

  const load = (src) => Object.assign(new Image(), { src });
  const images = {};
  [STAND, PRONE, ...WALK].forEach((src) => (images[src] = load(src)));
  const wizardImage = load("images/wizard.svg");
  const background = load("images/corridor.jpeg");

  let state = "closed"; // closed → quiz → intro → fight → result
  let introTimer = 0;
  let frameId = 0;
  let last = 0;
  let game = null;
  const keys = { left: false, right: false, down: false };

  const doorPosition = () => rooms[ROOM].left + DOOR_X;
  // 포탈 위에 서 있는가
  const nearDoor = () => scene === "inside" && Math.abs(x - doorPosition()) < 26;

  // 가까이 갈수록 파란 타원이 진해지고, 위에 서면 노란빛으로 바뀐다
  let wasOn = false;
  function watchDoor() {
    const distance = Math.abs(x - doorPosition());
    const closeness = scene === "inside" ? Math.min(1, Math.max(0, (200 - distance) / 175)) : 0;
    door.style.setProperty("--near", closeness.toFixed(2));
    const on = nearDoor();
    if (on !== wasOn) {
      door.classList.toggle("on", on);
      if (on) $("#chat").textContent = "숨겨진 포탈이야. ↑ 키를 누르면 견습 마법사와 대결할 수 있어.";
      wasOn = on;
    }
    requestAnimationFrame(watchDoor);
  }
  requestAnimationFrame(watchDoor);

  // ----- 입장 퀴즈 -----
  const QUESTION = "규리가 좋아하는 기숙사는?";
  const ANSWER = "후플푸프";
  const quiz = $("#quiz");
  const quizForm = quiz.querySelector("form");
  const quizInput = $("#quiz-input");
  const slotBox = quiz.querySelector(".quiz-slots");
  const slots = [...slotBox.querySelectorAll("span")];
  let wrongTimer = 0; // 틀려서 칸이 흔들리는 동안에만 0이 아니다

  // 보이지 않는 입력창의 글자를 4칸에 나눠 보여 준다
  const letters = () => [...quizInput.value.trimStart()].slice(0, ANSWER.length);
  function showLetters() {
    const typed = letters();
    slots.forEach((slot, i) => {
      slot.textContent = typed[i] || "";
      slot.classList.toggle("next", i === Math.min(typed.length, ANSWER.length - 1));
    });
  }

  function clearQuizInput() {
    clearTimeout(wrongTimer);
    wrongTimer = 0;
    slotBox.classList.remove("shake");
    quizInput.value = "";
    quizInput.readOnly = false;
    showLetters();
  }

  function openQuiz() {
    if (state !== "closed" || cutTimer || height > 0) return;
    state = "quiz";
    held.left = held.right = held.down = false;
    velocity = 0;
    endTalk();
    document.activeElement.blur();
    $("#quiz-text").textContent = QUESTION;
    clearQuizInput();
    quiz.hidden = false;
    quizInput.focus();
  }

  function closeQuiz() {
    clearQuizInput();
    quizInput.blur();
    quiz.hidden = true;
    state = "closed";
  }

  function answer() {
    if (state !== "quiz" || wrongTimer) return;
    if (letters().join("").trim() === ANSWER) {
      closeQuiz();
      open();
      return;
    }
    $("#quiz-text").textContent = "음... 다시 생각해 봐!";
    quizInput.readOnly = true;
    slotBox.classList.add("shake");
    wrongTimer = setTimeout(() => {
      clearQuizInput();
      quizInput.blur(); // 조합 중이던 한글이 남지 않게 한 번 풀었다가 다시 잡는다
      quizInput.focus();
    }, 450);
  }

  quizInput.addEventListener("input", (event) => {
    // 한글을 조합하는 중에는 값을 건드리지 않는다
    if (!event.isComposing) quizInput.value = letters().join("");
    showLetters();
  });
  quizInput.addEventListener("compositionend", () => {
    quizInput.value = letters().join("");
    showLetters();
  });
  // 엔터와 "확인" 버튼. 한글 조합이 끝난 뒤의 값을 확인한다
  quizForm.addEventListener("submit", (event) => {
    event.preventDefault();
    setTimeout(answer, 0);
  });
  $("#quiz-close").addEventListener("click", closeQuiz);

  // ----- 열기와 닫기 -----
  function open() {
    if (state !== "closed" || cutTimer || height > 0) return;
    state = "intro";
    held.left = held.right = held.down = false;
    endTalk();
    document.activeElement.blur();
    result.hidden = true;
    overlay.classList.remove("playing");
    overlay.hidden = false;
    introTimer = setTimeout(start, INTRO_TIME);
  }

  function close() {
    state = "closed";
    clearTimeout(introTimer);
    cancelAnimationFrame(frameId);
    overlay.hidden = true;
  }

  // ----- 결투 -----
  function start() {
    clearTimeout(introTimer);
    cancelAnimationFrame(frameId);
    state = "fight";
    document.activeElement.blur(); // 버튼에 남은 포커스를 푼다
    result.hidden = true;
    overlay.classList.add("playing");
    keys.left = keys.right = keys.down = false;
    game = {
      hero: { x: 120, facing: 1, air: null, height: 0, hp: HERO_HP, safe: 0, step: 0 },
      wizard: { hp: WIZARD_HP, wait: 1.2, charge: 0, spell: null, hurt: 0 },
      spells: [],
      shots: [],
      lastShot: 0,
      time: 0,
    };
    last = performance.now();
    frameId = requestAnimationFrame(loop);
  }

  function finish(won) {
    state = "result";
    $("#duel-title").textContent = won ? "승리!" : "패배…";
    $("#duel-message").textContent = won
      ? "견습 마법사: 대단해! 귤 팀장에게는 못 당하겠어."
      : "견습 마법사: 연습 좀 더 하고 와! 노란 빛이 모이면 주문이 날아가.";
    result.hidden = false;
    $("#duel-retry").focus();
  }

  function jumpInDuel() {
    if (state === "fight" && game.hero.air === null) game.hero.air = 0;
  }

  function attack() {
    if (state !== "fight" || game.time - game.lastShot < 0.3) return;
    game.lastShot = game.time;
    const { hero } = game;
    game.shots.push({ x: hero.x + hero.facing * 24, y: FLOOR - hero.height - (keys.down ? 10 : 26), speed: hero.facing * 480 });
  }

  // 주문은 세 가지: 낮게(점프), 높게(엎드리기), 위에서(이동)
  function cast(kind) {
    const speed = game.wizard.hp <= WIZARD_HP / 2 ? 300 : 230; // 절반이 되면 빨라진다
    if (kind === "star") {
      game.spells.push({ kind, x: game.hero.x, y: -20, vx: 0, vy: speed * 1.25, r: 13 });
    } else {
      const y = kind === "low" ? FLOOR - 12 : FLOOR - 50;
      game.spells.push({ kind, x: WIZARD_X - 26, y, vx: -speed, vy: 0, r: 10 });
    }
  }

  function update(delta) {
    const { hero, wizard } = game;
    game.time += delta;

    const prone = keys.down && hero.air === null;
    const direction = prone ? 0 : keys.right - keys.left;
    if (keys.right - keys.left) hero.facing = keys.right - keys.left;
    hero.x = Math.min(430, Math.max(30, hero.x + direction * WALK_SPEED * 1.2 * delta));
    hero.step = direction ? hero.step + delta * 9 : 0;
    hero.safe = Math.max(0, hero.safe - delta);
    if (hero.air !== null) {
      hero.air += delta;
      hero.height = jumpHeight(hero.air);
      if (hero.air >= RISE + HANG + FALL) {
        hero.air = null;
        hero.height = 0;
      }
    }

    // 마법사: 쉬고 → 지팡이에 마력을 모으고 → 주문을 쏜다
    wizard.hurt = Math.max(0, wizard.hurt - delta);
    if (wizard.spell) {
      wizard.charge -= delta;
      if (wizard.charge <= 0) {
        cast(wizard.spell);
        wizard.spell = null;
        wizard.wait = wizard.hp <= WIZARD_HP / 2 ? 0.7 : 1.1;
      }
    } else {
      wizard.wait -= delta;
      if (wizard.wait <= 0) {
        wizard.spell = ["low", "high", "star"][Math.floor(Math.random() * 3)];
        wizard.charge = 0.65;
      }
    }

    const top = hero.height + (prone ? 30 : 56); // 바닥에서 머리까지
    game.spells = game.spells.filter((spell) => {
      spell.x += spell.vx * delta;
      spell.y += spell.vy * delta;
      const bottomEdge = FLOOR - spell.y - spell.r; // 주문의 아래쪽 높이
      const topEdge = FLOOR - spell.y + spell.r;
      const hit = Math.abs(spell.x - hero.x) < spell.r + 14 && bottomEdge < top && topEdge > hero.height;
      if (hit && !hero.safe) {
        hero.hp -= 1;
        hero.safe = 1; // 맞은 뒤 1초 동안은 맞지 않는다
        return false;
      }
      return spell.x > -20 && spell.y < FLOOR;
    });

    game.shots = game.shots.filter((shot) => {
      shot.x += shot.speed * delta;
      if (Math.abs(shot.x - WIZARD_X) < 22 && shot.y > FLOOR - 80) {
        wizard.hp -= 1;
        wizard.hurt = 0.15;
        return false;
      }
      return shot.x > -20 && shot.x < 640;
    });

    if (wizard.hp <= 0) finish(true);
    else if (hero.hp <= 0) finish(false);
  }

  // ----- 그리기 -----
  function orb(px, py, radius, color) {
    const gradient = ctx.createRadialGradient(px, py, 0, px, py, radius);
    gradient.addColorStop(0, "#ffffff");
    gradient.addColorStop(0.4, color);
    gradient.addColorStop(1, "transparent");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  function gauge(px, ratio, label, color, alignRight) {
    ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
    ctx.fillRect(px, 12, 200, 30);
    ctx.fillStyle = color;
    const width = 192 * Math.max(0, ratio);
    ctx.fillRect(alignRight ? px + 196 - width : px + 4, 30, width, 8);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = alignRight ? "right" : "left";
    ctx.fillText(label, alignRight ? px + 195 : px + 5, 24);
  }

  function draw() {
    const { hero, wizard } = game;
    ctx.clearRect(0, 0, 620, 350);
    ctx.drawImage(background, -60, -13, 761, 427);
    ctx.fillStyle = "rgba(35, 10, 70, 0.55)";
    ctx.fillRect(0, 0, 620, 350);
    ctx.imageSmoothingEnabled = false;

    // 별이 떨어질 자리
    game.spells
      .filter((spell) => spell.kind === "star")
      .forEach((spell) => {
        ctx.fillStyle = "rgba(255, 90, 90, 0.55)";
        ctx.beginPath();
        ctx.ellipse(spell.x, FLOOR, 20, 5, 0, 0, Math.PI * 2);
        ctx.fill();
      });

    // 마법사 (지팡이가 내 쪽을 보도록 뒤집는다)
    ctx.save();
    ctx.translate(WIZARD_X, FLOOR);
    ctx.scale(-1, 1);
    ctx.globalAlpha = wizard.hurt ? 0.4 : 1;
    ctx.drawImage(wizardImage, -32, -80, 64, 80);
    ctx.restore();
    if (wizard.spell) {
      orb(WIZARD_X - 24, FLOOR - 40, 8 + (0.65 - wizard.charge) * 22, "#ffd23f");
    }

    // 내 캐릭터
    const prone = keys.down && hero.air === null;
    const walking = hero.step > 0 && hero.air === null;
    const source = hero.air !== null ? WALK[0] : prone ? PRONE : walking ? WALK[Math.floor(hero.step) % WALK.length] : STAND;
    const [width, tall] = prone ? [61, 38] : [52, 64];
    ctx.save();
    ctx.translate(hero.x, FLOOR - hero.height);
    ctx.scale(-hero.facing, 1); // 원래 그림이 왼쪽을 본다
    ctx.globalAlpha = hero.safe && Math.floor(hero.safe * 10) % 2 ? 0.3 : 1;
    ctx.drawImage(images[source], -width / 2, -tall, width, tall);
    ctx.restore();

    game.spells.forEach((spell) => {
      const color = { low: "#ff5a1f", high: "#8f6bff", star: "#39c6ff" }[spell.kind];
      orb(spell.x, spell.y, spell.r * 1.8, color);
    });
    game.shots.forEach((shot) => orb(shot.x, shot.y, 9, "#ffc21f"));

    ctx.font = 'bold 12px "Dotum", "Malgun Gothic", sans-serif';
    gauge(12, hero.hp / HERO_HP, `귤 팀장  ♥ ${Math.max(0, hero.hp)}`, "#ff4d4d", false);
    gauge(408, wizard.hp / WIZARD_HP, "견습 마법사", "#a77bff", true);
    if (game.time < 4) {
      ctx.textAlign = "center";
      ctx.fillStyle = "#ffffff";
      ctx.fillText("주황 = Alt 점프 · 보라 = ↓ 엎드리기 · 별 = ←→ 피하기 · Ctrl 공격", 310, 62);
    }
  }

  function loop(now) {
    const delta = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (state === "fight") update(delta);
    draw();
    if (state === "fight") frameId = requestAnimationFrame(loop);
  }

  // ----- 입력: 결투 중에는 게임 화면(script.js)으로 키를 넘기지 않는다 -----
  const moveKeys = { ArrowLeft: "left", ArrowRight: "right", ArrowDown: "down" };

  window.addEventListener(
    "keydown",
    (event) => {
      if (state === "closed") {
        if (event.key === "ArrowUp" && !event.repeat && nearDoor() && !cutTimer) {
          event.preventDefault();
          event.stopPropagation();
          openQuiz();
        }
        return;
      }
      event.stopPropagation();
      if (state === "quiz") {
        // 게임 키는 막고, 글자 입력과 엔터만 그대로 둔다
        if (event.key === "Escape") closeQuiz();
        if (event.key === "Alt" || event.key === "Control" || event.key.startsWith("Arrow")) event.preventDefault();
        return;
      }
      if (event.key === "Escape") {
        // 컷신에서는 건너뛰고, 결투 중에는 나간다
        if (state === "intro") start();
        else close();
      } else if (moveKeys[event.key]) {
        keys[moveKeys[event.key]] = true;
        event.preventDefault();
      } else if (event.key === "Alt") {
        jumpInDuel();
        event.preventDefault();
      } else if (event.key === "Control") {
        if (!event.repeat) attack();
        event.preventDefault();
      }
    },
    true
  );

  window.addEventListener(
    "keyup",
    (event) => {
      if (state === "closed") return;
      if (moveKeys[event.key]) keys[moveKeys[event.key]] = false;
      if (event.key === "Alt" || event.key === "Control") event.preventDefault();
    },
    true
  );
  window.addEventListener("blur", () => (keys.left = keys.right = keys.down = false));

  // 화면 버튼 (휴대폰용)
  overlay.querySelectorAll("[data-duel]").forEach((button) => {
    const name = button.dataset.duel;
    button.addEventListener("pointerdown", () => {
      if (name === "jump") jumpInDuel();
      else if (name === "attack") attack();
      else keys[name] = true;
    });
    ["pointerup", "pointerleave", "pointercancel"].forEach((type) =>
      button.addEventListener(type, () => (keys[name] = false))
    );
  });

  $("#up").addEventListener("click", () => nearDoor() && openQuiz());
  $("#duel-intro").addEventListener("click", start);
  $("#duel-retry").addEventListener("click", start);
  $("#duel-exit").addEventListener("click", close);
})();
