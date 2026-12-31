export const PORTAL_CONFIG = {
  id: "family-quest-arcade",
  storageKey: "fqa_portal_v1",
  cachePrefix: "fqa-pwa-",
  manifestId: "/family-quest-arcade/"
};

export const GAMES = [
  // Ordered learning progression: Computer Basics → Early Learning → Elementary → Middle/High & GED → Office Suite
  {
    id: "click-scroll-quest",
    title: "Click & Scroll Quest",
    ages: "Ages 4–9",
    category: "little",
    badge: "🖱️ Computer Basics",
    accent: "#0284c7",
    bg: "#e0f2fe",
    hero: "./assets/sprites/heroes/boaz.png",
    storageKey: "csq_game_state_v1",
    url: "https://jacobbeasley.github.io/click-scroll-quest/",
    repo: "https://github.com/jacobbeasley/click-scroll-quest",
    description: "Hands-on practice clicking, double-clicking, dragging, scrolling, Space, Backspace & browser UI!"
  },
  {
    id: "abc-123-dash",
    title: "ABC & 123 Dash",
    ages: "Ages 3–6",
    category: "little",
    badge: "🔤 Letters & Numbers",
    accent: "#ec4899",
    bg: "#fce7f3",
    hero: "./assets/sprites/heroes/leona.png",
    storageKey: "abc_game_state_v1",
    url: "https://jacobbeasley.github.io/abc-123-dash/",
    repo: "https://github.com/jacobbeasley/abc-123-dash",
    description: "Pre-reader friendly! Built-in voice reads letters A–Z, numbers 1–20, counting & phonics aloud."
  },
  {
    id: "eight-bit-story-quests",
    title: "8-Bit Story Quests",
    ages: "Ages 6–10",
    category: "stories",
    badge: "📚 30 Storybooks",
    accent: "#b91c1c",
    bg: "#fee2e2",
    hero: "./assets/sprites/heroes/thea.png",
    storageKey: "sbq_game_state_v1",
    url: "https://jacobbeasley.github.io/eight-bit-story-quests/",
    repo: "https://github.com/jacobbeasley/eight-bit-story-quests",
    description: "30 illustrated Read-Aloud storybooks: Bible Adventures, Classic Legends, American & World History!"
  },
  {
    id: "typer-escape-artist",
    title: "Typer Escape Artist",
    ages: "Ages 6–12",
    category: "reading",
    badge: "⌨️ Touch Typing",
    accent: "#2563eb",
    bg: "#dbeafe",
    hero: "./assets/sprites/heroes/erica.png",
    storageKey: "tea_game_state_v1",
    url: "https://jacobbeasley.github.io/typer-escape-artist/",
    repo: "https://github.com/jacobbeasley/typer-escape-artist",
    description: "Outrun silly monsters across 7 themed mazes + infinite 50→120 WPM bonus worlds!"
  },
  {
    id: "word-quest-escape",
    title: "Word Quest Escape",
    ages: "Ages 4–8",
    category: "reading",
    badge: "📖 Reading & Phonics",
    accent: "#7c3aed",
    bg: "#f3e8ff",
    hero: "./assets/sprites/heroes/rosie.png",
    storageKey: "wqe_game_state_v1",
    url: "https://jacobbeasley.github.io/word-quest-escape/",
    repo: "https://github.com/jacobbeasley/word-quest-escape",
    description: "Master CVC words, blends, Magic-E rhymes, sight words, compounds & mini-stories!"
  },
  {
    id: "math-escape-artist",
    title: "Math Escape Artist",
    ages: "Ages 5–10",
    category: "stem",
    badge: "🧮 Math, Money & Algebra",
    accent: "#059669",
    bg: "#d1fae5",
    hero: "./assets/sprites/heroes/william.png",
    storageKey: "mea_game_state_v1",
    url: "https://jacobbeasley.github.io/math-escape-artist/",
    repo: "https://github.com/jacobbeasley/math-escape-artist",
    description: "Counting, +/-20, visual coins & bills, times tables, making change, and intro algebra (x)!"
  },
  {
    id: "lab-kitchen-escape",
    title: "Lab & Kitchen Escape",
    ages: "Ages 6–10",
    category: "stem",
    badge: "🧪 Science & Cooking",
    accent: "#ea580c",
    bg: "#ffedd5",
    hero: "./assets/sprites/heroes/june.png",
    storageKey: "lke_game_state_v1",
    url: "https://jacobbeasley.github.io/lab-kitchen-escape/",
    repo: "https://github.com/jacobbeasley/lab-kitchen-escape",
    description: "Explore kitchen measurements, plant & animal biology, human body, kitchen chemistry & space!"
  },
  // Middle & High School / GED / ACT / SAT Prep (Ages 11-18)
  {
    id: "equation-escape",
    title: "Equation Escape",
    ages: "Ages 11–18",
    category: "ged",
    badge: "📐 GED/ACT/SAT Math",
    accent: "#4f46e5",
    bg: "#e0e7ff",
    hero: "./assets/sprites/heroes/ava.png",
    storageKey: "eqe_game_state_v1",
    url: "https://jacobbeasley.github.io/equation-escape/",
    repo: "https://github.com/jacobbeasley/equation-escape",
    description: "Ratios, PEMDAS, live SVG slope graphs (y=mx+b), quadratics, Pythagorean geometry & statistics!"
  },
  {
    id: "logic-code-dojo",
    title: "Logic & Code Dojo",
    ages: "Ages 11–18",
    category: "ged",
    badge: "🥋 Scratch Block Coding",
    accent: "#0f766e",
    bg: "#ccfbf1",
    hero: "./assets/sprites/heroes/jacob.png",
    storageKey: "lcd_game_state_v1",
    url: "https://jacobbeasley.github.io/logic-code-dojo/",
    repo: "https://github.com/jacobbeasley/logic-code-dojo",
    description: "Snap Scratch-style drag-and-drop code blocks to solve 14 loop, if-else, debugging & function puzzles!"
  },
  {
    id: "grammar-rhetoric-quest",
    title: "Grammar & Rhetoric Quest",
    ages: "Ages 11–18",
    category: "ged",
    badge: "📰 GED RLA / ACT Eng",
    accent: "#be185d",
    bg: "#fce7f3",
    hero: "./assets/sprites/heroes/jennifer.png",
    storageKey: "grq_game_state_v1",
    url: "https://jacobbeasley.github.io/grammar-rhetoric-quest/",
    repo: "https://github.com/jacobbeasley/grammar-rhetoric-quest",
    description: "SAT/ACT punctuation, word roots, reading evidence, logical fallacies & persuasive essay structure!"
  },
  {
    id: "hypothesis-heroes",
    title: "Hypothesis Heroes",
    ages: "Ages 11–18",
    category: "ged",
    badge: "🔬 GED/ACT Science",
    accent: "#0891b2",
    bg: "#cffafe",
    hero: "./assets/sprites/heroes/shelby.png",
    storageKey: "hph_game_state_v1",
    url: "https://jacobbeasley.github.io/hypothesis-heroes/",
    repo: "https://github.com/jacobbeasley/hypothesis-heroes",
    description: "Live SVG lab charts, Punnett squares, pH & reactions, Newton's Laws & conflicting scientist passages!"
  },
  {
    id: "republic-runners",
    title: "Republic Runners",
    ages: "Ages 11–18",
    category: "ged",
    badge: "🏛️ GED Civics & Econ",
    accent: "#1e3a8a",
    bg: "#dbeafe",
    hero: "./assets/sprites/heroes/tesca.png",
    storageKey: "rpr_game_state_v1",
    url: "https://jacobbeasley.github.io/republic-runners/",
    repo: "https://github.com/jacobbeasley/republic-runners",
    description: "U.S. Constitution, primary sources, U.S. History, world geography, supply/demand & compound interest!"
  },
  {
    id: "pixel-office-academy",
    title: "Pixel Office Academy",
    ages: "Ages 8–18",
    category: "ged",
    badge: "💼 Docs, Sheets, Slides & Base",
    accent: "#2563eb",
    bg: "#dbeafe",
    hero: "./assets/sprites/heroes/june.png",
    storageKey: "poa_office_state_v1",
    url: "https://jacobbeasley.github.io/pixel-office-academy/",
    repo: "https://github.com/jacobbeasley/pixel-office-academy",
    description: "Full browser Office Suite (Writer .docx, Sheets .xlsx with formulas & pivots, Slides .pptx, Base SQL + Dashboards & 20 Guided Missions)!"
  }
];

export function readFamilyStars(storage = typeof globalThis !== "undefined" ? globalThis.localStorage : null) {
  let grandTotal = 0;
  const perGame = {};
  for (const g of GAMES) {
    let stars = 0;
    try {
      const raw = storage?.getItem(g.storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.profiles)) {
          stars = parsed.profiles.reduce((sum, p) => sum + Math.max(0, Number(p.totalStars || 0)), 0);
        }
      }
    } catch {
      stars = 0;
    }
    perGame[g.id] = stars;
    grandTotal += stars;
  }
  return { grandTotal, perGame };
}
