// End scoring and out-of-play rules, following standard curling:
// - Only stones inside the house (touching the outer ring counts) can score.
// - The team with the stone closest to the button scores one point for
//   each of its stones that is closer than the opponent's best stone.
// - A delivered stone that stops short of the hog line, crosses the back
//   line, or leaves the sheet is removed from play.

import { BACK_Y, HOG_Y, HOUSE, SHEET, dist } from "./config.js";

export function isOutOfPlay(s) {
  return (
    s.y <= BACK_Y || // past the back line
    s.y > HOG_Y || // never crossed the hog line
    s.x < SHEET.left - 4 ||
    s.x > SHEET.right + 4
  );
}

// Returns { pts: {you, ai}, winner: 'you'|'ai'|null, ranked } where ranked
// is every stone in the house sorted by distance to the button.
export function computeEndScore(stones) {
  const ranked = stones
    .map((s) => ({ s, d: dist(s.x, s.y, HOUSE.x, HOUSE.y) }))
    .filter((o) => o.d <= HOUSE.r)
    .sort((a, b) => a.d - b.d);

  const pts = { you: 0, ai: 0 };
  let winner = null;
  if (ranked.length) {
    winner = ranked[0].s.owner;
    const oppBest = (ranked.find((o) => o.s.owner !== winner) || { d: Infinity }).d;
    pts[winner] = ranked.filter((o) => o.s.owner === winner && o.d < oppBest).length;
  }
  return { pts, winner, ranked };
}

// Who is currently counting, for the live "shot stone" indicator.
export function currentShotStone(stones) {
  const { ranked, winner } = computeEndScore(stones);
  if (!ranked.length) return null;
  return { owner: winner, stone: ranked[0].s, distance: ranked[0].d };
}
