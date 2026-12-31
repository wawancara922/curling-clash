// Canvas rendering: top-down ice sheet, house rings, stones with coloured
// handles, aim guide, sweeping brush and particles. Everything is drawn
// with code (no images), so the game works fully offline.

import {
  BACK_Y, H, HACK, HOG_Y, HOUSE, HOUSE_WEIGHT_SPEED, MAX_SPEED, MIN_SPEED,
  SHEET, STONE_R, W,
} from "./config.js";
import { previewPath } from "./physics.js";

function drawSheet(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#eef7ff");
  g.addColorStop(0.5, "#d9ecfb");
  g.addColorStop(1, "#c4e0f6");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Pebble texture (deterministic positions so it never shimmers).
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  for (let i = 0; i < 260; i++) {
    const x = ((i * 173) % 440) + 40;
    const y = ((i * 311) % 800) + 30;
    ctx.beginPath();
    ctx.arc(x, y, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Faint skate/sweep sheen down the middle of the sheet.
  const sheen = ctx.createLinearGradient(SHEET.left, 0, SHEET.right, 0);
  sheen.addColorStop(0, "rgba(255,255,255,0)");
  sheen.addColorStop(0.5, "rgba(255,255,255,0.35)");
  sheen.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);

  ctx.strokeStyle = "#7fb2dd";
  ctx.lineWidth = 3;
  ctx.strokeRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);

  // Centre line and tee line.
  ctx.strokeStyle = "rgba(90,140,190,0.55)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(HOUSE.x, SHEET.top);
  ctx.lineTo(HOUSE.x, SHEET.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(SHEET.left, HOUSE.y);
  ctx.lineTo(SHEET.right, HOUSE.y);
  ctx.stroke();

  // Hog line and back line.
  ctx.strokeStyle = "#e63946";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(SHEET.left, HOG_Y);
  ctx.lineTo(SHEET.right, HOG_Y);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(SHEET.left, BACK_Y);
  ctx.lineTo(SHEET.right, BACK_Y);
  ctx.stroke();
  ctx.fillStyle = "rgba(180,40,55,0.85)";
  ctx.font = "bold 12px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("HOG LINE", SHEET.left + 6, HOG_Y - 8);
  ctx.fillText("BACK LINE", SHEET.left + 6, BACK_Y - 8);

  // House rings: blue, white, red, white button.
  const rings = [
    [HOUSE.r, "#2f6fd0"],
    [HOUSE.r * 0.66, "#ffffff"],
    [HOUSE.r * 0.38, "#e63946"],
    [13, "#ffffff"],
  ];
  for (const [r, c] of rings) {
    ctx.beginPath();
    ctx.arc(HOUSE.x, HOUSE.y, r, 0, Math.PI * 2);
    ctx.fillStyle = c;
    ctx.fill();
    ctx.strokeStyle = "rgba(30,70,120,0.35)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Hack (delivery foothold).
  ctx.fillStyle = "#334155";
  ctx.fillRect(HACK.x - 26, HACK.y + 14, 52, 7);
  ctx.fillStyle = "rgba(51,65,85,0.8)";
  ctx.font = "bold 12px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("HACK", HACK.x, HACK.y + 38);
}

export function drawStone(ctx, s, highlight = false) {
  ctx.save();
  ctx.translate(s.x, s.y);
  if (highlight) {
    ctx.beginPath();
    ctx.arc(0, 0, STONE_R + 5, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(2,132,199,0.9)";
    ctx.lineWidth = 2.5;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.beginPath();
  ctx.ellipse(3, 5, STONE_R, STONE_R * 0.92, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(20,50,90,0.28)";
  ctx.fill();
  const body = ctx.createRadialGradient(-6, -7, 3, 0, 0, STONE_R);
  body.addColorStop(0, "#f1f5f9");
  body.addColorStop(0.55, "#b6c2cf");
  body.addColorStop(1, "#7d8ea0");
  ctx.beginPath();
  ctx.arc(0, 0, STONE_R, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = "#5b6b7c";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Coloured top disc identifies the team; the handle rotates with spin.
  ctx.beginPath();
  ctx.arc(0, 0, STONE_R * 0.62, 0, Math.PI * 2);
  ctx.fillStyle = s.owner === "you" ? "#e63946" : "#f4c542";
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.25)";
  ctx.stroke();
  ctx.rotate(s.angle || 0);
  ctx.fillStyle = s.owner === "you" ? "#991b1b" : "#92600a";
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(-11, -3.5, 22, 7, 3.5);
  else ctx.rect(-11, -3.5, 22, 7);
  ctx.fill();
  ctx.restore();
}

function drawAimGuide(ctx, view) {
  if (view.turn !== "you" || (view.phase !== "aim" && view.phase !== "charging")) return;
  drawStone(ctx, { x: HACK.x, y: HACK.y, owner: "you", angle: 0 });
  const speed =
    view.phase === "charging"
      ? MIN_SPEED + (MAX_SPEED - MIN_SPEED) * view.power
      : HOUSE_WEIGHT_SPEED;
  const { points, stop } = previewPath(HACK.x, HACK.y, view.aimAngle, speed, view.spinSel);
  ctx.fillStyle = "rgba(2,105,161,0.75)";
  let endPoint = stop;
  for (const p of points) {
    if (p.y < SHEET.top || p.x < SHEET.left || p.x > SHEET.right) continue;
    // The guide stops at first contact with another stone: beyond that,
    // the outcome depends on the collision, not the delivery line.
    if (view.stones.some((s) => Math.hypot(s.x - p.x, s.y - p.y) < STONE_R * 2)) {
      endPoint = p;
      break;
    }
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(endPoint.x, endPoint.y, STONE_R, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(2,105,161,0.85)";
  ctx.setLineDash([5, 5]);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawSweepBroom(ctx, view) {
  const active = view.stones.find(
    (s) =>
      Math.hypot(s.vx, s.vy) > 40 &&
      ((s.owner === "you" && view.sweeping) || (s.owner === "ai" && view.aiSweeping))
  );
  if (!active) return;
  const wob = Math.sin(performance.now() / 45) * 10;
  ctx.save();
  ctx.translate(active.x + wob, active.y - STONE_R - 16);
  ctx.rotate(0.5);
  ctx.fillStyle = "#92600a";
  ctx.fillRect(-2.5, -46, 5, 40); // handle
  ctx.fillStyle = "#7c3aed";
  ctx.fillRect(-17, -8, 34, 11); // brush head
  ctx.strokeStyle = "rgba(124,58,237,0.7)";
  ctx.lineWidth = 2;
  for (let i = -15; i <= 15; i += 5) {
    ctx.beginPath();
    ctx.moveTo(i, 3);
    ctx.lineTo(i + wob * 0.25, 13);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = "#5b21b6";
  ctx.font = "bold 15px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("SWEEPING!", active.x, active.y - STONE_R - 74);
}

// view: { stones, particles, phase, turn, aimAngle, power, spinSel,
//         sweeping, aiSweeping, shotStone }
export function drawGame(ctx, view) {
  drawSheet(ctx);
  drawAimGuide(ctx, view);
  for (const s of view.stones) drawStone(ctx, s, view.shotStone === s);
  drawSweepBroom(ctx, view);
  for (const p of view.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 2.2));
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (view.phase === "aiThinking") {
    ctx.fillStyle = "rgba(146,96,10,0.95)";
    ctx.font = "bold 17px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("AI is aiming...", W / 2, H - 18);
  }
}
