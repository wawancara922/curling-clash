// Curling Clash — submission builder for the make.fun curling bounty.
//
// What this does (Node 22, standard library only, deterministic):
//   1. Validates the submission gates that can be checked locally:
//      - game/index.html exists; game/ has no symlinks, stays within the
//        file-count / size limits, and contains no external references
//        (no http/https/protocol-relative URLs, no paths escaping game/).
//      - screenshots/ holds 3-4 PNG/JPEG files, each <= 256 KiB, with
//        gate-safe file names.
//   2. Copies game/ and screenshots/ into the output directory
//      (default: dist/, or argv[2]) in sorted order.
//   3. Writes dossier.json using buildDossier from vendor/makefun-game.ts,
//      copied unmodified from the official make.fun bounty kit.
//
// Output directory: MAKEFUN_OUTPUT_DIR if set, else argv[2], else /output
// (the grader's hand-in directory). Local check:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, type DossierCaps } from "./vendor/makefun-game.ts";

const rootDir = dirname(fileURLToPath(import.meta.url));
const gameDir = join(rootDir, "game");
const screenshotsDir = join(rootDir, "screenshots");
const outputDir = resolve(
  rootDir,
  process.env.MAKEFUN_OUTPUT_DIR ?? process.argv[2] ?? "/output"
);

const MAX_GAME_ENTRIES = 993;
const MAX_GAME_BYTES = 48 * 1024 * 1024;
const MAX_SCREENSHOT_BYTES = 256 * 1024;

type FileEntry = {
  path: string; // posix-style path relative to repo root
  bytes: number;
  sha256: string;
};

function fail(message: string): never {
  console.error("main.ts: " + message);
  process.exit(1);
}

// Recursively list a directory in deterministic (sorted) order.
// Symlinks are a gate failure, so they are reported, never followed.
function listTree(dir: string, label: string): FileEntry[] {
  if (!existsSync(dir)) fail(label + "/ directory is missing: " + dir);
  const entries: FileEntry[] = [];
  let entryCount = 0;
  const walk = (current: string): void => {
    const dirents = readdirSync(current, { withFileTypes: true }).sort((a, b) =>
      a.name < b.name ? -1 : a.name > b.name ? 1 : 0
    );
    for (const dirent of dirents) {
      const full = join(current, dirent.name);
      entryCount++;
      if (dirent.isSymbolicLink()) {
        fail("symlink is not allowed in submission: " + relative(rootDir, full));
      }
      if (dirent.isDirectory()) {
        walk(full);
      } else if (dirent.isFile()) {
        const data = readFileSync(full);
        entries.push({
          path: relative(rootDir, full).split(sep).join("/"),
          bytes: data.length,
          sha256: createHash("sha256").update(data).digest("hex"),
        });
      }
    }
  };
  walk(dir);
  if (label === "game" && entryCount > MAX_GAME_ENTRIES) {
    fail("game/ has " + entryCount + " entries, limit is " + MAX_GAME_ENTRIES);
  }
  return entries.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
}

function checkGameReferences(gameFiles: FileEntry[]): void {
  const externalRef =
    /(?:https?:)?\/\/[^\s"'`)]+|(?:src|href)\s*=\s*["']\/(?!\/)|(?:src|href)\s*=\s*["'][^"']*\.\.\//i;
  for (const file of gameFiles) {
    if (!/\.(html|css|js|mjs)$/i.test(file.path)) continue;
    const text = readFileSync(join(rootDir, file.path), "utf8");
    const match = text.match(externalRef);
    if (match) {
      fail(
        "external or escaping reference in " + file.path + ": " + match[0] +
          " (game must be fully offline, references inside game/ only)"
      );
    }
    if (/\beval\s*\(|new\s+Function\s*\(|document\.cookie|serviceWorker/.test(text)) {
      fail("forbidden construct (eval/Function/cookies/service worker) in " + file.path);
    }
  }
}

function checkScreenshots(files: FileEntry[]): void {
  const shots = files.filter((f) => /\.(png|jpe?g)$/i.test(f.path));
  if (shots.length < 3 || shots.length > 4) {
    fail("screenshots/ must contain 3 or 4 PNG/JPEG files, found " + shots.length);
  }
  for (const shot of shots) {
    const name = shot.path.split("/").pop() ?? "";
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name)) {
      fail("screenshot file name is not gate-safe: " + name);
    }
    if (shot.bytes > MAX_SCREENSHOT_BYTES) {
      fail("screenshot exceeds 256 KiB: " + shot.path + " (" + shot.bytes + " bytes)");
    }
  }
}

async function main(): Promise<void> {
  if (!existsSync(join(gameDir, "index.html"))) {
    fail("game/index.html is missing (entry point)");
  }
  const gameFiles = listTree(gameDir, "game");
  const gameBytes = gameFiles.reduce((sum, f) => sum + f.bytes, 0);
  if (gameBytes > MAX_GAME_BYTES) {
    fail("game/ is " + gameBytes + " bytes, limit is " + MAX_GAME_BYTES);
  }
  checkGameReferences(gameFiles);

  const screenshotFiles = listTree(screenshotsDir, "screenshots");
  checkScreenshots(screenshotFiles);

  // Deterministic copy: sorted traversal, no timestamps preserved.
  mkdirSync(outputDir, { recursive: true });
  cpSync(gameDir, join(outputDir, "game"), { recursive: true, dereference: false });
  cpSync(screenshotsDir, join(outputDir, "screenshots"), {
    recursive: true,
    dereference: false,
  });
  console.log(
    "Copied " + gameFiles.length + " game files (" + gameBytes + " bytes) and " +
      screenshotFiles.length + " screenshots to " + outputDir
  );

  // dossier.json via the official kit helper, with the scorer's caps.
  // buildDossier reads the copied game/ and screenshots/ under outputDir
  // and returns the exact bytes the gate rebuilds and compares.
  const caps: DossierCaps = {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  };
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, "dossier.json"), dossier);
  console.log(
    "Wrote " + join(outputDir, "dossier.json") + " (" + dossier.length + " bytes)"
  );
}

await main();
