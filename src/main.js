import { GAMES, readFamilyStars } from "./games.js";
import { renderTrophyRoom } from "./trophy-room.js";
import { initPwa, isRunningAsPwa, canShowMobileInstallButton, hasNativeInstallPrompt, triggerPwaInstall, onPwaStateChange } from "./pwa.js";

initPwa();

const appEl = document.getElementById("app");
const modalRoot = document.getElementById("modalRoot");
let activeFilter = "all";
let viewMode = "arcade"; // arcade | trophy
let selectedPlayerKey = "all";

function esc(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function render() {
  if (viewMode === "trophy") {
    renderTrophyRoom(appEl, {
      selectedPlayerKey,
      onSelectPlayer: (key) => { selectedPlayerKey = key; render(); },
      onBack: () => { viewMode = "arcade"; render(); }
    });
    return;
  }

  const { grandTotal, perGame } = readFamilyStars();
  const visibleGames = activeFilter === "all" ? GAMES : GAMES.filter((g) => g.category === activeFilter);

  appEl.innerHTML = `
    <div class="hud-bar">
      <div class="hud-group">
        <span class="hud-title">🕹️ FAMILY QUEST ARCADE</span>
      </div>
      <div class="hud-group">
        <button type="button" class="hud-pill hud-star-pill hud-star-btn" id="btnOpenTrophyRoom" title="Open Family Star Trophy Room & Printable Scorecards">
          ★ ${grandTotal} FAMILY STARS ▸
        </button>
      </div>
    </div>

    <div class="pixel-panel title-banner" style="margin-bottom:14px;">
      <h1 class="game-logo">★ FAMILY QUEST ARCADE ★</h1>
      <p class="game-tagline">Pick an 8-bit adventure cartridge! Every game works offline, saves its own profiles, and can be installed as its own app!</p>
      <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin-top:10px;">
        <button type="button" class="btn btn-sm${activeFilter === "all" ? " btn-primary" : ""}" data-filter="all">🕹️ All ${GAMES.length} Games</button>
        <button type="button" class="btn btn-sm${activeFilter === "little" ? " btn-primary" : ""}" data-filter="little">🧸 Little Kids (3–6)</button>
        <button type="button" class="btn btn-sm${activeFilter === "reading" ? " btn-primary" : ""}" data-filter="reading">📖 Reading & Typing</button>
        <button type="button" class="btn btn-sm${activeFilter === "stem" ? " btn-primary" : ""}" data-filter="stem">🧪 Elem Math & Sci</button>
        <button type="button" class="btn btn-sm${activeFilter === "stories" ? " btn-primary" : ""}" data-filter="stories">📚 Storybooks</button>
        <button type="button" class="btn btn-sm${activeFilter === "ged" ? " btn-primary" : ""}" data-filter="ged">🎓 Middle/High & GED (11–18)</button>
      </div>
      <div style="margin-top:12px;display:flex;justify-content:center;gap:8px;flex-wrap:wrap;">
        ${
          canShowMobileInstallButton()
            ? `<button type="button" class="btn btn-gold btn-sm" id="btnInstallPortal">📲 Install Arcade Portal</button>`
            : ""
        }
        <a class="btn btn-sm" id="btnDownloadApk" href="https://github.com/jacobbeasley/family-quest-arcade/releases/latest/download/family-quest-arcade-offline.apk" style="text-decoration:none;">🤖 Download Offline Android APK (All 13 Games)</a>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(275px,1fr));gap:14px;">
      ${visibleGames
        .map((g) => {
          const gStars = perGame[g.id] || 0;
          return `
            <article class="pixel-panel" style="padding:14px;display:flex;flex-direction:column;justify-content:space-between;gap:10px;">
              <div>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
                  <span class="world-num" style="background:${g.bg};color:${g.accent};">${g.badge}</span>
                  <span style="font-family:var(--font-mono);font-size:12px;font-weight:900;color:var(--ink-muted);">${esc(g.ages)}</span>
                </div>
                <div style="display:flex;align-items:center;gap:12px;margin-bottom:8px;">
                  <img class="sprite-avatar" src="${g.hero}" alt="${esc(g.title)}" style="width:62px;height:62px;flex-shrink:0;" />
                  <div>
                    <h2 style="font-family:var(--font-mono);font-size:17px;margin:0 0 4px;">${esc(g.title)}</h2>
                    <div style="font-family:var(--font-mono);font-size:12.5px;font-weight:900;color:#b7791f;">
                      ${gStars > 0 ? `★ ${gStars} Stars Earned` : "★ Ready to Play!"}
                    </div>
                  </div>
                </div>
                <p style="font-size:13px;color:var(--ink-muted);margin:0;line-height:1.45;">${esc(g.description)}</p>
              </div>
              <div style="display:flex;gap:8px;align-items:center;margin-top:4px;">
                <a class="btn btn-primary" href="${g.url}${isRunningAsPwa() ? "?from=arcade" : ""}" style="flex:1;justify-content:center;text-decoration:none;font-size:14px;">
                  ▶ PLAY NOW
                </a>
                <a class="btn btn-sm" href="${g.repo}" target="_blank" rel="noopener" style="text-decoration:none;" title="GitHub Repository">
                  Code
                </a>
              </div>
            </article>
          `;
        })
        .join("")}
    </div>
    <footer class="no-print" style="margin-top:16px;padding:10px 12px;text-align:center;font-family:var(--font-mono);font-size:12px;color:var(--ink-muted);">
      Open Source (Apache-2.0) · © 2026 Jacob Beasley ·
      <a href="https://github.com/jacobbeasley/family-quest-arcade" target="_blank" rel="noopener" style="color:var(--ink);font-weight:900;">🐙 GitHub Repo</a>
    </footer>
  `;

  appEl.querySelector("#btnOpenTrophyRoom")?.addEventListener("click", () => {
    viewMode = "trophy";
    selectedPlayerKey = "all";
    render();
  });

  appEl.querySelectorAll("[data-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeFilter = btn.dataset.filter;
      render();
    });
  });

  appEl.querySelector("#btnInstallPortal")?.addEventListener("click", async () => {
    if (hasNativeInstallPrompt()) {
      await triggerPwaInstall();
      render();
    } else {
      openIosInstallModal();
    }
  });
}

function openIosInstallModal() {
  if (!modalRoot) return;
  modalRoot.innerHTML = `
    <div class="modal-backdrop" id="iosInstallBackdrop">
      <div class="modal-card" style="max-width:420px;text-align:center;">
        <h2 style="font-family:var(--font-mono);margin:0 0 8px;">📲 Install Family Quest Arcade</h2>
        <p style="font-size:14px;color:var(--ink-muted);line-height:1.5;margin:0 0 12px;">
          To add this arcade to your Home Screen on iPhone or iPad:
        </p>
        <div class="pixel-panel-soft" style="padding:12px;font-family:var(--font-mono);font-size:13.5px;font-weight:900;margin-bottom:14px;">
          Tap Share (⎋) → Add to Home Screen
        </div>
        <button type="button" class="btn btn-primary" id="btnCloseIosInstall">Got it! ✓</button>
      </div>
    </div>
  `;
  const close = () => {
    modalRoot.innerHTML = "";
    window.removeEventListener("keydown", onEsc);
  };
  const onEsc = (e) => {
    if (e.key === "Escape") close();
  };
  window.addEventListener("keydown", onEsc);
  modalRoot.querySelector("#btnCloseIosInstall")?.addEventListener("click", close);
  modalRoot.querySelector("#iosInstallBackdrop")?.addEventListener("click", (e) => {
    if (e.target.id === "iosInstallBackdrop") close();
  });
}

onPwaStateChange(() => render());
render();
