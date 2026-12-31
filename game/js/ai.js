// AI shot selection. The AI reads the house and picks between three real
// curling shots, with human-ish execution error so it is beatable:
// - Takeout: hit the opponent's shot stone hard enough to remove it.
// - Draw: slide into the house toward the button.
// - Freeze / come-around: draw in behind or beside the opponent's stone.
// Aim is compensated for the expected curl drift of the chosen spin.

import { FRICTION, HACK, HOUSE, MAX_SPEED, MIN_SPEED, clamp, dist } from "./config.js";

export function chooseAiShot(stones, rng = Math.random) {
  const mine = stones.filter((s) => s.owner === "ai");
  const theirs = stones
    .filter((s) => s.owner === "you")
    .map((s) => ({ s, d: dist(s.x, s.y, HOUSE.x, HOUSE.y) }))
    .filter((o) => o.d <= HOUSE.r + 10)
    .sort((a, b) => a.d - b.d);
  const myBest = mine.reduce(
    (m, s) => Math.min(m, dist(s.x, s.y, HOUSE.x, HOUSE.y)),
    Infinity
  );

  let tx;
  let ty;
  let arriveSpeed = 0;
  let kind = "draw";

  if (theirs.length && theirs[0].d < myBest && rng() < 0.8) {
    kind = "takeout";
    tx = theirs[0].s.x;
    ty = theirs[0].s.y;
    arriveSpeed = 150 + rng() * 90; // arrive hot enough to clear it out
  } else if (theirs.length && rng() < 0.35) {
    kind = "freeze";
    tx = theirs[0].s.x + (rng() * 44 - 22);
    ty = theirs[0].s.y + 30 + rng() * 26;
  } else {
    kind = "draw";
    tx = HOUSE.x + (rng() * 56 - 28);
    ty = HOUSE.y + (rng() * 56 - 28);
  }

  const d = dist(HACK.x, HACK.y, tx, ty);
  // Speed that stops at the target, or arrives with takeout pace.
  let speed = Math.sqrt(arriveSpeed * arriveSpeed + 2 * FRICTION * d);
  speed *= 0.97 + rng() * 0.07; // execution error in weight

  const spin = rng() < 0.25 ? 0 : tx < HOUSE.x ? -1 : 1;
  const curlDrift = spin * 26; // aim off-line so the bend brings it back
  const angle =
    Math.atan2(ty - HACK.y, tx - curlDrift - HACK.x) + (rng() - 0.5) * 0.012;

  return { angle, speed: clamp(speed, MIN_SPEED, MAX_SPEED), spin, kind };
}
