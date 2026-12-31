import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { PORTAL_CONFIG, GAMES, readFamilyStars } from "../src/games.js";
import { aggregateFamilyAnalytics, exportAnalyticsCsv, LEDGER_KEY, OFFICE_OWNER_KEY } from "../src/analytics.js";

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

test("aggregateFamilyAnalytics merges players case-insensitively, backfills legacy stars, computes badges & CSV", () => {
  const todayIso = new Date().toISOString();
  const map = new Map([
    [
      "tea_game_state_v1",
      JSON.stringify({
        profiles: [
          { name: "Erica", heroId: "erica", totalStars: 22, bestWpm: 34.5, updatedAt: todayIso, levels: { nursery: { completed: true, clearedMonsterIds: ["m1", "m2"] } } }
        ]
      })
    ],
    [
      "mea_game_state_v1",
      JSON.stringify({
        profiles: [
          { name: "erica", heroId: "erica", totalStars: 14, updatedAt: todayIso, levels: { counting: { completed: true, clearedMonsterIds: ["m1"] } } },
          { name: "Boaz", heroId: "boaz", totalStars: 12, updatedAt: todayIso, levels: { counting: { completed: false, clearedMonsterIds: ["m1"] } } }
        ]
      })
    ],
    [
      "poa_office_state_v1",
      JSON.stringify({
        completedMissionIds: ["w1", "w2", "w3", "w4", "w5"],
        profiles: [{ id: "office_learner", name: "Office Explorer", totalStars: 10 }]
      })
    ],
    [OFFICE_OWNER_KEY, "Erica"],
    [
      LEDGER_KEY,
      JSON.stringify([
        { ts: todayIso, player: "Erica", heroId: "erica", gameId: "typer-escape-artist", delta: 5, activity: "World: nursery" }
      ])
    ]
  ]);
  const mockStore = { getItem: (k) => (map.has(k) ? map.get(k) : null) };
  const analytics = aggregateFamilyAnalytics(mockStore);

  assert.equal(analytics.grandTotal, 58); // 22 + 14 + 10 (Erica) + 12 (Boaz)
  assert.equal(analytics.players.length, 2);
  assert.equal(analytics.players[0].name, "Erica");
  assert.equal(analytics.players[0].totalStars, 46);
  assert.equal(analytics.players[0].gamesPlayedCount, 3);
  assert.ok(analytics.players[0].badges.some((b) => b.name === "Speed Typist"));
  assert.ok(analytics.players[0].badges.some((b) => b.name === "Office Pro"));
  assert.ok(analytics.timeline.activeDays >= 1);

  const csv = exportAnalyticsCsv(analytics, "erica");
  assert.ok(csv.includes("Erica") && csv.includes("Typer Escape Artist") && !csv.includes("Boaz"));
});
