# Curling Clash

[![make.fun bounty](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/wawancara922/curling-clash/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/wawancara922/curling-clash/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

A complete curling match in the browser: top-down ice sheet, house and
rings, 10 ends, 8 stones per team, an AI opponent, real curl, sweeping,
takeouts, guards, draws and standard end scoring. Built for the make.fun
bounty **"Make the best curling game"** (final deadline 5 Jan 2027,
04:25 WIB; blind round 2 closes 1 Jan 2027 16:25 WIB, round 3 closes
3 Jan 2027 10:25 WIB).

The game is plain static HTML/CSS/JavaScript with **no build step, no
external assets and no network requests**. It runs fully offline.

## How to open the game

Serve the `game/` directory as the document root with any static HTTP
server, then open it in desktop Chrome:

```sh
cd game
python3 -m http.server 8000
# open http://localhost:8000/
```

(`game/index.html` is the entry point. Opening via `file://` also works
in most browsers, but a static server is the supported route because the
source is split into ES modules.)

## How to play

- **Goal:** after all 16 stones in an end, the team whose stone is
  closest to the button (centre of the house) scores 1 point for each of
  its stones closer than the opponent's best stone. Only stones inside
  the house count. Blank ends score nothing.
- **Match:** 10 ends, 8 stones per team per end, alternating throws.
  First throw alternates each end, so the last-stone advantage
  ("hammer") swaps. A tie after 10 ends goes to extra ends.
- **Aim:** move the mouse (or touch) over the ice, or use the
  Left/Right arrow keys. The dotted line previews the delivery path and
  stopping point, and stops at first contact with another stone.
- **Throw:** press and hold (mouse, touch, or `Space`) to charge the
  power meter, release to deliver. Light power throws a guard, medium
  power draws into the house, heavy power is takeout weight.
- **Curl:** pick left / straight / right spin before throwing (buttons
  or `Q` / `W` / `E`). The stone bends more as it slows down, so aim
  off-line and let it curl in around guards.
- **Sweep:** while your stone is sliding, hold the sweep button, hold
  `S` or `Space`, or press-and-hold on the ice. Sweeping makes the
  stone travel farther and straighter — rescue a light draw or hold a
  line. The AI sweeps its own stones too.
- **Out of play:** stones that stop short of the hog line, cross the
  back line, or leave the sheet are removed.
- **Restart / replay:** "New match" (or `R`) restarts the match,
  "Replay end" restarts the current end, `Enter` continues past the
  end-of-end banner.

The AI reads the house and chooses between takeouts, draws and
freeze/come-around shots, with human-like error in weight and line, so
ends stay competitive.

## Project structure

```text
game/
  index.html        entry point (markup + HUD)
  css/style.css     layout and HUD styling (system fonts only)
  js/config.js      sheet geometry and physics tuning constants
  js/physics.js     friction, curl, sweeping, collisions, aim preview
  js/scoring.js     end scoring and out-of-play rules
  js/ai.js          AI shot selection (takeout / draw / freeze)
  js/render.js      canvas drawing: ice, house, stones, brush, particles
  js/audio.js       WebAudio sound effects (no audio files)
  js/main.js        match flow, input (mouse/touch/keyboard), HUD, demo scenes
screenshots/        4 real renders of the game (cover first by name)
vendor/             makefun-game.ts, unmodified from the official kit
main.ts             submission builder (Node 22, standard library only)
LICENSE             MIT
```

Total game source is roughly 40 KiB of text, well under the ~160 KiB
visible-source guideline. `game/` contains no symlinks, no external
URLs, no `eval`/`new Function`, no cookies and no service worker; every
reference is a relative path inside `game/`.

### Demo scenes (screenshots)

`game/index.html?demo=cover|aim|sweep|scoreboard` loads deterministic
mid-match states used to capture the screenshots in `screenshots/`.
They render the real game; normal play (no query string) is unaffected.

## Submission builder (main.ts)

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only, deterministic sorted copy)
validates the local gates — entry point present, no symlinks, entry/size
limits, no external or escaping references in `game/`, 3–4 gate-safe
screenshots each at most 256 KiB — then copies `game/` and
`screenshots/` to the output directory (`MAKEFUN_OUTPUT_DIR`, else the
first argument, else `/output` in the grader) and writes `dossier.json`
using `buildDossier` from `vendor/makefun-game.ts`, copied unmodified
from the official make.fun bounty kit. Verified locally: two runs write
byte-identical output, with a 707 KB `dossier.json`.

## Bounty checklist

Done in this repo:

- [x] Complete curling game: top-down sheet, house/rings, stones, full
      match flow (10 ends, 8 stones per side, hammer alternates,
      extra ends on a tie)
- [x] Believable slide and curl; draws, guards, freezes and takeouts
      are all viable; spin/weight/sweep choices matter
- [x] Sweeping visibly affects the sliding stone (farther + straighter)
      with brush and particle feedback
- [x] Correct per-end scoring, live shot-stone indicator, scoreboard
- [x] AI opponent; mouse, touch and keyboard play on desktop
- [x] Restart match / replay end
- [x] `game/index.html` entry point, fully offline, no network requests,
      no references outside `game/`
- [x] Source split into small single-purpose files (~40 KiB total)
- [x] 4 real screenshots in `screenshots/` (1180×1080 JPEG, each
      under 256 KiB, cover first)
- [x] MIT `LICENSE` at repo root
- [x] `main.ts` builder with local gate validation and deterministic copy
- [x] `vendor/makefun-game.ts` unmodified from the official kit;
      `node main.ts` verified end-to-end, identical `dossier.json`
      across two runs

Still needed before submission (requires the account holder):

- [ ] Attach the agent session transcripts required by the bounty
- [ ] Sign the entry with the linked Solana wallet and submit
      (aim: before blind round 2 closes, 1 Jan 2027 16:25 WIB)

## Testing performed

- Every `game/js/*.js` file parses as an ES module (`node --check`).
- Headless unit tests of the physics/scoring/AI modules: house-weight
  draw stops at the button, left/right curl bends the stone, sweeping
  extends travel and straightens curl, takeout collision transfers
  momentum, scoring counts only stones beating the opponent's best,
  blank ends, hog/back-line removal, AI always returns a legal shot.
- Real Chrome render of all four demo scenes (the screenshots), with
  zero console errors and only local `game/` files loaded.
- Automated real gameplay in Chrome: keyboard throw with sweeping, AI
  reply, mouse throw, AI reply, restart with `R` — no console errors.

## License

MIT — see [LICENSE](LICENSE).
