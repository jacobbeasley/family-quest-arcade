import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { PORTAL_CONFIG, GAMES, readFamilyStars } from "../src/games.js";

test("same-origin isolation guard: portal manifest, sw prefix, and unique game storage keys", () => {
  assert.equal(PORTAL_CONFIG.storageKey, "fqa_portal_v1");
  assert.equal(PORTAL_CONFIG.cachePrefix, "fqa-pwa-");
  const manifest = JSON.parse(fs.readFileSync(path.resolve("manifest.webmanifest"), "utf8"));
  assert.equal(manifest.id, "/family-quest-arcade/");
  const sw = fs.readFileSync(path.resolve("sw.js"), "utf8");
  assert.ok(sw.includes('const CACHE_PREFIX = "fqa-pwa-"'));

  assert.equal(GAMES.length, 13);
  assert.deepEqual(
    GAMES.map((g) => g.id),
    [
      "click-scroll-quest",
      "abc-123-dash",
      "eight-bit-story-quests",
      "typer-escape-artist",
      "word-quest-escape",
      "math-escape-artist",
      "lab-kitchen-escape",
      "equation-escape",
      "logic-code-dojo",
      "grammar-rhetoric-quest",
      "hypothesis-heroes",
      "republic-runners",
      "pixel-office-academy"
    ]
  );
  const keys = GAMES.map((g) => g.storageKey);
  assert.equal(new Set(keys).size, 13, "Every game must have a unique localStorage key!");
  for (const g of GAMES) {
    assert.ok(fs.existsSync(path.resolve(g.hero)), `Missing hero icon ${g.hero}`);
  }
});

test("readFamilyStars aggregates stars safely across all 7 games without mutating storage", () => {
  const map = new Map([
    ["tea_game_state_v1", JSON.stringify({ profiles: [{ totalStars: 12 }] })],
    ["abc_game_state_v1", JSON.stringify({ profiles: [{ totalStars: 8 }, { totalStars: 4 }] })],
    ["sbq_game_state_v1", JSON.stringify({ profiles: [{ totalStars: 9 }] })]
  ]);
  const mockStore = { getItem: (k) => (map.has(k) ? map.get(k) : null) };
  const res = readFamilyStars(mockStore);
  assert.equal(res.grandTotal, 33);
  assert.equal(res.perGame["typer-escape-artist"], 12);
  assert.equal(res.perGame["abc-123-dash"], 12);
  assert.equal(res.perGame["eight-bit-story-quests"], 9);
});
