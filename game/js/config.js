// Shared sheet geometry and tuning constants for Curling Clash.
// All distances are in canvas units; the canvas is 520 x 860.

export const W = 520;
export const H = 860;

// Playing surface and markings.
export const SHEET = { left: 40, right: 480, top: 30, bottom: 830 };
export const HOUSE = { x: 260, y: 185, r: 112 }; // house centre = the button
export const HACK = { x: 260, y: 772 };          // delivery point
export const HOG_Y = 618;                         // a stone must cross this line
export const BACK_Y = HOUSE.y - HOUSE.r - 6;      // beyond this a stone is out

export const STONE_R = 18;
export const STONES_PER_TEAM = 8;                 // standard curling end
export const TOTAL_ENDS = 10;

// Ice physics tuning. Stopping distance = v^2 / (2 * FRICTION), so a
// house-weight draw to the button (587 units) needs v ~= 332.
export const FRICTION = 92;                       // units/s^2 deceleration
export const SWEEP_FRICTION = 66;                 // swept ice is faster
export const CURL_ACCEL = 30;                     // lateral bend at low speed
export const MIN_SPEED = 210;
export const MAX_SPEED = 680;
export const HOUSE_WEIGHT_SPEED = 332;

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
export const other = (owner) => (owner === "you" ? "ai" : "you");
export const ownerName = (owner) => (owner === "you" ? "You" : "AI");
