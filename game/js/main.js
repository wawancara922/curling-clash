// Curling Clash — match flow, input (mouse, touch, keyboard) and HUD.
// Physics lives in physics.js, AI in ai.js, scoring in scoring.js,
// drawing in render.js, constants in config.js, sound in audio.js.

import {
  HACK, HOUSE, MAX_SPEED, MIN_SPEED, STONES_PER_TEAM, TOTAL_ENDS, W, H,
  clamp, other, ownerName,
} from "./config.js";
import { stepPhysics } from "./physics.js";
import { computeEndScore, currentShotStone, isOutOfPlay } from "./scoring.js";
import { chooseAiShot } from "./ai.js";
import { drawGame } from "./render.js";
import { createAudio } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const audio = createAudio();
const $ = (id) => document.getElementById(id);

/* ------------------------------- State ------------------------------- */
let stones = [];
let particles = [];
let end = 1;
let scores = { you: 0, ai: 0 };
let endScores = []; // [{you, ai}] per completed end
let thrown = { you: 0, ai: 0 };
let firstThrower = "you"; // alternates each end (hammer swaps)
let turn = "you";
let phase = "aim"; // aim | charging | sliding | aiThinking | endOver | matchOver
let aimAngle = -Math.PI / 2;
let power = 0;
let powerDir = 1;
let spinSel = 1;
let sweeping = false;
let aiSweeping = false;
let message = "";
let settleTimer = 0;
let lastTime = performance.now();

const stonesLeft = (owner) => STONES_PER_TEAM - thrown[owner];
const allThrown = () =>
  thrown.you >= STONES_PER_TEAM && thrown.ai >= STONES_PER_TEAM;

/* ----------------------------- Match flow ---------------------------- */
function newMatch() {
  end = 1;
  scores = { you: 0, ai: 0 };
  endScores = [];
  firstThrower = "you";
  hideBanner();
  startEnd();
}

function startEnd() {
  stones = [];
  particles = [];
  thrown = { you: 0, ai: 0 };
  turn = firstThrower;
  phase = "aim";
  power = 0;
  sweeping = false;
  aiSweeping = false;
  aimAngle = -Math.PI / 2;
  message =
    "End " + end + " — " + (turn === "you" ? "you throw first." : "AI throws first.");
  updateHUD();
  maybeAI();
}

function replayEnd() {
  if (phase === "matchOver") {
    newMatch();
    return;
  }
  hideBanner();
  startEnd();
}

function deliver(owner, angle, speed, spin) {
  stones.push({
    x: HACK.x,
    y: HACK.y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    owner,
    spin,
    angle: Math.random() * Math.PI * 2,
  });
  thrown[owner]++;
  phase = "sliding";
  sweeping = false;
  aiSweeping = owner === "ai" && Math.random() < 0.55;
  message =
    ownerName(owner) +
    (owner === "you" ? " throw" : " throws") +
    " stone " + thrown[owner] + " of " + STONES_PER_TEAM + ".";
  audio.beep(320, 0.07, 0.04);
  updateHUD();
}

function afterShotSettles() {
  const before = stones.length;
  stones = stones.filter((s) => !isOutOfPlay(s));
  if (stones.length < before) message = "Stone out of play and removed.";
  aiSweeping = false;
  sweeping = false;
  $("sweepBtn").classList.remove("active");

  if (allThrown()) {
    scoreEnd();
    return;
  }
  turn = other(turn);
  if (stonesLeft(turn) === 0) turn = other(turn);
  phase = "aim";
  power = 0;
  updateHUD();
  maybeAI();
}

function scoreEnd() {
  phase = "endOver";
  const { pts, winner } = computeEndScore(stones);
  scores.you += pts.you;
  scores.ai += pts.ai;
  endScores[end - 1] = pts;
  updateHUD();

  const lastEnd = end >= TOTAL_ENDS;
  const tied = scores.you === scores.ai;
  if (lastEnd && !tied) {
    phase = "matchOver";
    const champ = scores.you > scores.ai ? "you" : "ai";
    showBanner(
      champ === "you" ? "You win the match!" : "AI wins the match",
      "Final score after " + end + " ends: You " + scores.you + " — " +
        scores.ai + " AI. " +
        (champ === "you" ? "Champion of the sheet!" : "Run it back and take the rematch."),
      "Play again",
      newMatch
    );
    audio.beep(champ === "you" ? 660 : 220, 0.35, 0.08);
    return;
  }
  const endText = winner
    ? ownerName(winner) + (winner === "you" ? " score " : " scores ") + pts[winner] +
      (pts[winner] === 1 ? " point" : " points") + " in end " + end + "."
    : "Blank end — no stones in the house, nobody scores.";
  showBanner(
    "End " + end + " complete",
    endText + " Match score: You " + scores.you + " — " + scores.ai + " AI." +
      (lastEnd && tied ? " Tied after " + TOTAL_ENDS + " ends — extra end!" : ""),
    "Start end " + (end + 1),
    () => {
      end++;
      firstThrower = other(firstThrower);
      hideBanner();
      startEnd();
    }
  );
}

/* -------------------------------- AI --------------------------------- */
function maybeAI() {
  if (turn !== "ai" || phase !== "aim") return;
  phase = "aiThinking";
  message = "AI is reading the ice...";
  updateHUD();
  setTimeout(() => {
    if (phase !== "aiThinking") return;
    const shot = chooseAiShot(stones);
    deliver("ai", shot.angle, shot.speed, shot.spin);
  }, 750 + Math.random() * 600);
}

/* -------------------------------- HUD -------------------------------- */
function updateHUD() {
  $("scoreYou").textContent = scores.you;
  $("scoreAI").textContent = scores.ai;
  const dots = (o) => "●".repeat(stonesLeft(o)) + "○".repeat(thrown[o]);
  let turnHtml;
  if (phase === "matchOver") turnHtml = "<b>Match over.</b>";
  else if (phase === "endOver") turnHtml = "<b>End " + end + " scored.</b>";
  else {
    turnHtml =
      "End <b>" + end + "</b>" + (end > TOTAL_ENDS ? " (extra)" : " of " + TOTAL_ENDS) +
      " · Turn: <b>" + ownerName(turn) + "</b>" +
      (turn === firstThrower ? "" : " · hammer");
  }
  const shot = currentShotStone(stones);
  $("turnInfo").innerHTML =
    turnHtml +
    "<br><span class='stonesLeft' style='color:var(--red)'>" + dots("you") + "</span> your stones" +
    "<br><span class='stonesLeft' style='color:var(--yellow)'>" + dots("ai") + "</span> AI stones" +
    (shot
      ? "<br>Counting: <b>" + ownerName(shot.owner) + "</b>"
      : "") +
    (message ? "<br><span style='color:var(--muted)'>" + message + "</span>" : "");

  const cols = Math.max(TOTAL_ENDS, end, endScores.length);
  let html = "<tr><th></th>";
  for (let i = 1; i <= cols; i++) html += "<th>" + i + "</th>";
  html += "<th>Tot</th></tr>";
  for (const o of ["you", "ai"]) {
    html +=
      "<tr" + (turn === o && phase !== "matchOver" ? " class='current'" : "") +
      "><td class='team'>" + ownerName(o) + "</td>";
    for (let i = 0; i < cols; i++) {
      const v = endScores[i] ? endScores[i][o] : i === end - 1 ? "·" : "";
      html += "<td>" + v + "</td>";
    }
    html += "<td><b>" + scores[o] + "</b></td></tr>";
  }
  $("board").innerHTML = html;
  updatePowerUI();
}

function powerLabel(p) {
  return p < 0.13 ? "guard weight"
    : p < 0.34 ? "house weight"
    : p < 0.58 ? "firm draw / hit"
    : "takeout weight";
}
function updatePowerUI() {
  $("powerBar").style.width = (power * 100).toFixed(1) + "%";
  if (phase === "charging") {
    $("powerLabel").textContent =
      "Power: " + Math.round(power * 100) + "% — " + powerLabel(power);
  } else if (turn === "you" && phase === "aim") {
    $("powerLabel").textContent = "Power: hold on the ice (or Space) to charge...";
  } else {
    $("powerLabel").textContent = "Power: —";
  }
}

/* ------------------------------ Banner ------------------------------- */
let bannerAction = null;
function showBanner(title, text, btnLabel, action) {
  $("bannerTitle").textContent = title;
  $("bannerText").textContent = text;
  $("bannerBtn").textContent = btnLabel;
  bannerAction = action;
  $("banner").classList.add("show");
  updateHUD();
}
function hideBanner() {
  $("banner").classList.remove("show");
  bannerAction = null;
}
$("bannerBtn").addEventListener("click", () => {
  if (bannerAction) bannerAction();
});

/* ------------------------------- Input ------------------------------- */
function pointerPos(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - r.left) * W) / r.width,
    y: ((e.clientY - r.top) * H) / r.height,
  };
}
function setAimFromPointer(e) {
  const p = pointerPos(e);
  aimAngle = clamp(
    Math.atan2(p.y - HACK.y, p.x - HACK.x),
    -Math.PI / 2 - 0.42,
    -Math.PI / 2 + 0.42
  );
}
function beginCharge() {
  if (turn !== "you" || phase !== "aim") return false;
  phase = "charging";
  power = 0;
  powerDir = 1;
  return true;
}
function releaseThrow() {
  if (phase !== "charging" || turn !== "you") return;
  if (power >= 0.06) {
    deliver("you", aimAngle, MIN_SPEED + (MAX_SPEED - MIN_SPEED) * power, spinSel);
  } else {
    phase = "aim";
    message = "Too soft — hold longer to charge power.";
  }
  power = 0;
  updateHUD();
}
function setSweeping(on) {
  sweeping = on;
  $("sweepBtn").classList.toggle("active", on);
}

canvas.addEventListener("pointermove", (e) => {
  if (turn === "you" && (phase === "aim" || phase === "charging")) {
    setAimFromPointer(e);
  }
});
canvas.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  if (e.pointerId !== undefined && canvas.setPointerCapture) {
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  }
  if (turn === "you" && phase === "aim") {
    setAimFromPointer(e);
    beginCharge();
  } else if (phase === "sliding") {
    setSweeping(true);
  }
});
function releasePointer() {
  releaseThrow();
  setSweeping(false);
}
canvas.addEventListener("pointerup", releasePointer);
canvas.addEventListener("pointercancel", releasePointer);

const sweepBtn = $("sweepBtn");
sweepBtn.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  setSweeping(true);
});
for (const ev of ["pointerup", "pointerleave", "pointercancel"]) {
  sweepBtn.addEventListener(ev, () => setSweeping(false));
}

function setSpin(v) {
  spinSel = v;
  for (const b of $("spinRow").children) {
    b.classList.toggle("sel", parseInt(b.dataset.spin, 10) === v);
  }
}
$("spinRow").addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-spin]");
  if (btn) setSpin(parseInt(btn.dataset.spin, 10));
});
$("restartBtn").addEventListener("click", newMatch);
$("restartEndBtn").addEventListener("click", replayEnd);
$("soundBtn").addEventListener("click", () => {
  $("soundBtn").textContent = audio.toggle() ? "Sound on" : "Sound off";
});

window.addEventListener("keydown", (e) => {
  if (e.code === "Space") {
    e.preventDefault();
    if (e.repeat) return;
    if (phase === "sliding") setSweeping(true);
    else beginCharge();
  } else if (e.key === "ArrowLeft") {
    e.preventDefault();
    aimAngle = clamp(aimAngle - 0.015, -Math.PI / 2 - 0.42, -Math.PI / 2 + 0.42);
  } else if (e.key === "ArrowRight") {
    e.preventDefault();
    aimAngle = clamp(aimAngle + 0.015, -Math.PI / 2 - 0.42, -Math.PI / 2 + 0.42);
  } else if (e.key === "q" || e.key === "Q") setSpin(-1);
  else if (e.key === "w" || e.key === "W") setSpin(0);
  else if (e.key === "e" || e.key === "E") setSpin(1);
  else if (e.key === "s" || e.key === "S") setSweeping(true);
  else if (e.key === "r" || e.key === "R") newMatch();
  else if (e.key === "Enter" && bannerAction) bannerAction();
});
window.addEventListener("keyup", (e) => {
  if (e.code === "Space") {
    e.preventDefault();
    releaseThrow();
    setSweeping(false);
  } else if (e.key === "s" || e.key === "S") {
    setSweeping(false);
  }
});

/* ----------------------------- Main loop ----------------------------- */
function frame(now) {
  const dt = clamp((now - lastTime) / 1000, 0, 0.033);
  lastTime = now;

  if (phase === "charging") {
    power += powerDir * dt * 0.55;
    if (power >= 1) { power = 1; powerDir = -1; }
    if (power <= 0) { power = 0; powerDir = 1; }
    updatePowerUI();
  }
  if (phase === "sliding") {
    let moving = false;
    const steps = 3; // sub-step for stable collisions at takeout speed
    for (let i = 0; i < steps; i++) {
      moving =
        stepPhysics(stones, dt / steps, {
          sweeping,
          aiSweeping,
          particles,
          onCollision: (s) => audio.click(s),
        }) || moving;
    }
    if (!moving) {
      settleTimer += dt;
      if (settleTimer > 0.35) {
        settleTimer = 0;
        afterShotSettles();
      }
    } else {
      settleTimer = 0;
    }
  }
  particles = particles.filter((p) => (p.life -= dt) > 0);
  for (const p of particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }

  const shot = currentShotStone(stones);
  drawGame(ctx, {
    stones,
    particles,
    phase,
    turn,
    aimAngle,
    power,
    spinSel,
    sweeping,
    aiSweeping,
    shotStone: shot ? shot.stone : null,
  });
  requestAnimationFrame(frame);
}

/* ------------------- Demo scenes (for screenshots) ------------------- */
// Deterministic mid-match scenes, only with ?demo=cover|aim|sweep|scoreboard.
// Normal play (no query string) is unaffected. These render the real game;
// they exist so screenshots show genuine gameplay states.
function demoStone(x, y, owner, vx = 0, vy = 0, spin = 0) {
  return { x, y, vx, vy, owner, spin, angle: (x * 7 + y * 13) % Math.PI };
}
function setupDemo(name) {
  if (name === "cover" || name === "scoreboard") {
    end = 6;
    endScores = [
      { you: 2, ai: 0 }, { you: 0, ai: 1 }, { you: 1, ai: 0 },
      { you: 0, ai: 2 }, { you: 2, ai: 0 },
    ];
    scores = { you: 5, ai: 3 };
    firstThrower = "ai";
    thrown = { you: 5, ai: 6 };
    turn = "you";
    phase = "aim";
    aimAngle = -Math.PI / 2 + 0.045;
    spinSel = -1;
    setSpin(-1);
    stones = [
      demoStone(HOUSE.x - 8, HOUSE.y + 14, "you"),       // shot stone
      demoStone(HOUSE.x + 44, HOUSE.y - 30, "ai"),
      demoStone(HOUSE.x - 58, HOUSE.y + 42, "you"),
      demoStone(HOUSE.x + 18, HOUSE.y + 78, "ai"),
      demoStone(HOUSE.x - 30, HOUSE.y - 66, "ai"),
      demoStone(HOUSE.x + 86, HOUSE.y + 30, "you"),
      demoStone(HOUSE.x - 16, HOUSE.y + 168, "ai"),      // guard
      demoStone(HOUSE.x + 52, HOUSE.y + 205, "you"),     // guard
    ];
    message = "End 6 — you to throw, AI counting second shot.";
    if (name === "scoreboard") {
      thrown = { you: 8, ai: 8 };
      phase = "endOver";
      endScores[5] = { you: 2, ai: 0 };
      scores = { you: 7, ai: 3 };
      message = "End 6 scored — you take 2 points.";
      showBanner(
        "End 6 complete",
        "You score 2 points in end 6. Match score: You 7 — 3 AI.",
        "Start end 7",
        () => { end = 7; firstThrower = "you"; hideBanner(); startEnd(); }
      );
    }
  } else if (name === "aim") {
    end = 1;
    thrown = { you: 2, ai: 2 };
    turn = "you";
    phase = "charging";
    power = 0.27;
    powerDir = 0; // hold the meter steady for the screenshot
    aimAngle = -Math.PI / 2 - 0.055;
    spinSel = 1;
    setSpin(1);
    stones = [
      demoStone(HOUSE.x + 26, HOUSE.y + 20, "ai"),
      demoStone(HOUSE.x - 64, HOUSE.y + 58, "you"),
      demoStone(HOUSE.x - 10, HOUSE.y + 150, "ai"),
    ];
    message = "Charging a draw around the guard...";
  } else if (name === "sweep") {
    end = 3;
    endScores = [{ you: 1, ai: 0 }, { you: 0, ai: 2 }];
    scores = { you: 1, ai: 2 };
    thrown = { you: 4, ai: 4 };
    turn = "you";
    phase = "sliding";
    stones = [
      demoStone(HOUSE.x + 30, HOUSE.y + 26, "ai"),
      demoStone(HOUSE.x - 48, HOUSE.y + 44, "you"),
      demoStone(HOUSE.x + 6, 452, "you", -6, -168, 1), // sliding, being swept
    ];
    setSweeping(true);
    message = "Sweeping the draw to hold the line...";
  } else {
    return false;
  }
  updateHUD();
  updatePowerUI();
  return true;
}

const demo = new URLSearchParams(window.location.search).get("demo");
if (!demo || !setupDemo(demo)) newMatch();
requestAnimationFrame(frame);
