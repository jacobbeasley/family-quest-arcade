import { GAMES } from "./games.js";

export const LEDGER_KEY = "fqa_star_ledger_v1";
export const OFFICE_OWNER_KEY = "fqa_office_owner_v1";

const VALID_HERO_IDS = new Set([
  "adelaide", "ava", "boaz", "erica", "jacob", "jennifer",
  "june", "leona", "rosie", "shelby", "tesca", "thea", "william", "yuna"
]);

export function heroSpriteUrl(heroId, fallback = "./assets/sprites/heroes/erica.png") {
  const clean = String(heroId || "").trim().toLowerCase();
  if (VALID_HERO_IDS.has(clean)) return `./assets/sprites/heroes/${clean}.png`;
  return fallback;
}

export function computeRank(totalStars) {
  const s = Number(totalStars || 0);
  if (s >= 200) return { title: "Grand Arcade Legend", badge: "👑" };
  if (s >= 100) return { title: "Century Star Master", badge: "🏆" };
  if (s >= 60) return { title: "Quest Champion", badge: "🌟" };
  if (s >= 30) return { title: "Rising Trailblazer", badge: "🚀" };
  if (s >= 10) return { title: "Star Explorer", badge: "⭐" };
  return { title: "Arcade Rookie", badge: "🎮" };
}

export function computePlayerBadges(player) {
  const badges = [];
  const g = player.perGame || {};
  const stars = (id) => Number(g[id]?.stars || 0);

  if (stars("click-scroll-quest") >= 10) badges.push({ icon: "🖱️", name: "Computer Whiz", desc: "10+ ★ in Click & Scroll Quest" });
  if (stars("abc-123-dash") >= 10) badges.push({ icon: "🔤", name: "ABC & 123 Star", desc: "10+ ★ in ABC & 123 Dash" });
  if (player.storiesCompleted >= 3 || stars("eight-bit-story-quests") >= 9) badges.push({ icon: "📚", name: "Story Explorer", desc: "Finished 3+ Storybooks" });
  if (player.bestWpm >= 25 || stars("typer-escape-artist") >= 15) badges.push({ icon: "⌨️", name: "Speed Typist", desc: player.bestWpm >= 25 ? `Reached ${player.bestWpm} WPM!` : "15+ ★ in Typer Escape Artist" });
  if (stars("word-quest-escape") >= 10) badges.push({ icon: "📖", name: "Word Master", desc: "10+ ★ in Word Quest Escape" });
  if (stars("math-escape-artist") + stars("equation-escape") >= 12) badges.push({ icon: "🧮", name: "Math Champion", desc: "12+ ★ across Math & Equations" });
  if (stars("lab-kitchen-escape") + stars("hypothesis-heroes") >= 10) badges.push({ icon: "🧪", name: "Junior Scientist", desc: "10+ ★ in Science Quests" });
  if (player.puzzlesSolved >= 5 || stars("logic-code-dojo") >= 10) badges.push({ icon: "🥋", name: "Code Sensei", desc: "Solved 5+ Logic & Code Puzzles" });
  if (stars("grammar-rhetoric-quest") >= 8) badges.push({ icon: "📰", name: "Grammar Ace", desc: "8+ ★ in Grammar & Rhetoric" });
  if (stars("republic-runners") >= 8) badges.push({ icon: "🏛️", name: "Civics Scholar", desc: "8+ ★ in Republic Runners" });
  if (player.officeMissions >= 5 || stars("pixel-office-academy") >= 10) badges.push({ icon: "💼", name: "Office Pro", desc: "Completed 5+ Office Missions" });
  if (player.gamesPlayedCount >= 4) badges.push({ icon: "🌈", name: "Multi-Quest Hero", desc: `Earned ★ in ${player.gamesPlayedCount} different apps!` });
  if (player.totalStars >= 50) badges.push({ icon: "🔥", name: "50-Star Club", desc: "Earned 50+ Total Stars" });
  if (player.totalStars >= 100) badges.push({ icon: "👑", name: "Century Club", desc: "Earned 100+ Total Stars!" });

  if (badges.length === 0 && player.totalStars > 0) {
    badges.push({ icon: "✨", name: "First Star!", desc: "Started the Family Quest Arcade journey!" });
  }
  return badges;
}

function toDayKey(isoOrDate) {
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return null;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function buildTimeline(events, days = 14, nowDate = new Date()) {
  const bucketMap = new Map();
  const slots = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(nowDate);
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const key = toDayKey(d);
    const label = `${d.getMonth() + 1}/${d.getDate()}`;
    const slot = { dateKey: key, label, stars: 0 };
    slots.push(slot);
    bucketMap.set(key, slot);
  }
  for (const ev of events || []) {
    const key = toDayKey(ev.ts);
    if (key && bucketMap.has(key)) {
      bucketMap.get(key).stars += Math.max(0, Number(ev.delta || 0));
    }
  }
  const activeDays = slots.filter((s) => s.stars > 0).length;
  let streakDays = 0;
  for (let i = slots.length - 1; i >= 0; i--) {
    if (slots[i].stars > 0) streakDays++;
    else if (i < slots.length - 1) break;
  }
  return { slots, activeDays, streakDays };
}

export function getOfficeOwnerOverride(storage = typeof globalThis !== "undefined" ? globalThis.localStorage : null) {
  try {
    return (storage?.getItem(OFFICE_OWNER_KEY) || "").trim();
  } catch {
    return "";
  }
}

export function setOfficeOwnerOverride(name, storage = typeof globalThis !== "undefined" ? globalThis.localStorage : null) {
  try {
    if (!name || name === "Office Explorer") storage?.removeItem(OFFICE_OWNER_KEY);
    else storage?.setItem(OFFICE_OWNER_KEY, String(name).trim());
  } catch {}
}

/**
 * Aggregates player profiles, per-game breakdowns, badges, and star timelines across all 13 apps.
 * Works read-only on all game storage keys and seamlessly reconciles pre-ledger stars!
 */
export function aggregateFamilyAnalytics(storage = typeof globalThis !== "undefined" ? globalThis.localStorage : null, nowDate = new Date()) {
  const playerMap = new Map();
  const gameMap = new Map(GAMES.map((g) => [g.id, g]));
  const officeOwner = getOfficeOwnerOverride(storage);

  const ensurePlayer = (rawName, heroId, fallbackHero) => {
    const clean = String(rawName || "Player").trim() || "Player";
    const key = clean.toLowerCase();
    if (!playerMap.has(key)) {
      playerMap.set(key, {
        key,
        name: clean,
        heroId: heroId || "",
        heroSprite: heroSpriteUrl(heroId, fallbackHero),
        totalStars: 0,
        gamesPlayedCount: 0,
        bestWpm: 0,
        levelsCleared: 0,
        storiesCompleted: 0,
        puzzlesSolved: 0,
        officeMissions: 0,
        perGame: {},
        events: []
      });
    }
    const p = playerMap.get(key);
    if (!p.heroId && heroId && VALID_HERO_IDS.has(String(heroId).toLowerCase())) {
      p.heroId = heroId;
      p.heroSprite = heroSpriteUrl(heroId, fallbackHero);
    }
    return p;
  };

  // 1. Read shared append-only star ledger (new timestamped events)
  const ledgerEvents = [];
  try {
    const rawLedger = storage?.getItem(LEDGER_KEY);
    if (rawLedger) {
      const parsed = JSON.parse(rawLedger);
      if (Array.isArray(parsed)) {
        for (const ev of parsed) {
          if (!ev || !ev.gameId || !(Number(ev.delta) > 0)) continue;
          const evPlayer = ev.gameId === "pixel-office-academy" && officeOwner ? officeOwner : ev.player;
          ledgerEvents.push({
            ts: ev.ts || nowDate.toISOString(),
            player: String(evPlayer || "Player").trim(),
            playerKey: String(evPlayer || "Player").trim().toLowerCase(),
            heroId: ev.heroId || "",
            gameId: ev.gameId,
            delta: Number(ev.delta),
            activity: ev.activity || "Quest Milestone",
            synthetic: false
          });
        }
      }
    }
  } catch {}

  // Track how many stars per (playerKey, gameId) are already accounted for in ledgerEvents
  const loggedStarsByPair = new Map();
  for (const ev of ledgerEvents) {
    const pairKey = `${ev.playerKey}::${ev.gameId}`;
    loggedStarsByPair.set(pairKey, (loggedStarsByPair.get(pairKey) || 0) + ev.delta);
  }

  // 2. Read all 13 games' isolated localStorage states
  const allEvents = [...ledgerEvents];
  for (const g of GAMES) {
    let parsed = null;
    try {
      const raw = storage?.getItem(g.storageKey);
      if (raw) parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
    if (!parsed || !Array.isArray(parsed.profiles)) continue;

    for (const prof of parsed.profiles) {
      const stars = Math.max(0, Number(prof.totalStars || 0));
      const rawName = g.id === "pixel-office-academy" && officeOwner ? officeOwner : prof.name;
      if (stars === 0 && parsed.profiles.length === 1 && g.id === "pixel-office-academy") continue;

      const p = ensurePlayer(rawName, prof.heroId, g.hero);
      p.totalStars += stars;
      if (Number(prof.bestWpm || 0) > p.bestWpm) p.bestWpm = Math.round(Number(prof.bestWpm) * 10) / 10;

      let detail = "";
      let completedCount = 0;
      if (prof.levels && typeof prof.levels === "object") {
        const lvs = Object.values(prof.levels);
        const clearedLevels = lvs.filter((l) => l?.completed).length;
        const clearedMonsters = lvs.reduce((s, l) => s + (l?.clearedMonsterIds?.length || 0), 0);
        p.levelsCleared += clearedLevels;
        completedCount = clearedLevels;
        detail = clearedLevels > 0
          ? `${clearedLevels} world${clearedLevels === 1 ? "" : "s"} cleared · ${clearedMonsters} challenges`
          : `${clearedMonsters} challenge${clearedMonsters === 1 ? "" : "s"} won`;
      } else if (Array.isArray(prof.completedStoryIds)) {
        completedCount = prof.completedStoryIds.length;
        p.storiesCompleted += completedCount;
        detail = `${completedCount} storybook${completedCount === 1 ? "" : "s"} finished`;
      } else if (prof.solvedPuzzles && typeof prof.solvedPuzzles === "object") {
        completedCount = Object.keys(prof.solvedPuzzles).length;
        p.puzzlesSolved += completedCount;
        detail = `${completedCount} coding puzzle${completedCount === 1 ? "" : "s"} solved`;
      } else if (g.id === "pixel-office-academy") {
        completedCount = (parsed.completedMissionIds || []).length;
        p.officeMissions += completedCount;
        detail = `${completedCount}/20 office missions done`;
      }

      const prevGameEntry = p.perGame[g.id];
      p.perGame[g.id] = {
        gameId: g.id,
        stars: (prevGameEntry?.stars || 0) + stars,
        completedCount: (prevGameEntry?.completedCount || 0) + completedCount,
        detail: detail || prevGameEntry?.detail || "Playing",
        updatedAt: prof.updatedAt || prof.createdAt || nowDate.toISOString()
      };

      // Backfill legacy/pre-ledger stars so 100% of existing stars show in the timeline & feed!
      const pairKey = `${p.key}::${g.id}`;
      const logged = loggedStarsByPair.get(pairKey) || 0;
      const missing = stars - logged;
      if (missing > 0) {
        loggedStarsByPair.set(pairKey, logged + missing);
        allEvents.push({
          ts: prof.updatedAt || prof.createdAt || nowDate.toISOString(),
          player: p.name,
          playerKey: p.key,
          heroId: prof.heroId || p.heroId,
          gameId: g.id,
          delta: missing,
          activity: detail || "Saved Progress",
          synthetic: true
        });
      }
    }
  }

  // 3. Finalize players, ranks, badges, and sorted events
  const players = Array.from(playerMap.values())
    .filter((p) => p.totalStars > 0 || Object.keys(p.perGame).length > 0)
    .map((p) => {
      p.gamesPlayedCount = Object.values(p.perGame).filter((x) => x.stars > 0).length;
      const rk = computeRank(p.totalStars);
      p.rankTitle = rk.title;
      p.rankBadge = rk.badge;
      p.badges = computePlayerBadges(p);
      p.events = allEvents
        .filter((e) => e.playerKey === p.key)
        .sort((a, b) => new Date(b.ts).getTime() - new Date(a.ts).getTime());
      return p;
    })
    .sort((a, b) => b.totalStars - a.totalStars || a.name.localeCompare(b.name));

  const grandTotal = players.reduce((s, p) => s + p.totalStars, 0);

  const byGame = GAMES.map((g) => {
    const stars = players.reduce((s, p) => s + (p.perGame[g.id]?.stars || 0), 0);
    return { id: g.id, title: g.title, badge: g.badge, accent: g.accent, bg: g.bg, hero: g.hero, stars };
  });

  const recentEvents = allEvents
    .map((e) => {
      const gm = gameMap.get(e.gameId);
      const pl = playerMap.get(e.playerKey);
      return {
        ...e,
        gameTitle: gm?.title || e.gameId,
        gameBadge: gm?.badge || "🕹️",
        gameAccent: gm?.accent || "#2563eb",
        gameBg: gm?.bg || "#dbeafe",
        heroSprite: pl?.heroSprite || heroSpriteUrl(e.heroId, gm?.hero)
      };
    })
    .sort((a, b) => new Date(b.ts).getTime() - new Date(a.ts).getTime());

  const timeline = buildTimeline(recentEvents, 14, nowDate);

  return {
    grandTotal,
    players,
    byGame,
    recentEvents,
    timeline,
    officeOwner
  };
}

export function exportAnalyticsCsv(data, playerKey = "all") {
  const escCsv = (v) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const targetPlayers = playerKey === "all" ? data.players : data.players.filter((p) => p.key === playerKey);
  const lines = ["Player,Rank,Game,Stars,Activity Summary,Last Updated"];
  for (const p of targetPlayers) {
    for (const g of GAMES) {
      const entry = p.perGame[g.id];
      if (!entry || entry.stars <= 0) continue;
      lines.push([p.name, p.rankTitle, g.title, entry.stars, entry.detail, entry.updatedAt].map(escCsv).join(","));
    }
  }
  return lines.join("\n");
}
