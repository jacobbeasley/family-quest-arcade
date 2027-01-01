import { GAMES } from "./games.js";
import { aggregateFamilyAnalytics, buildTimeline, setOfficeOwnerOverride, exportAnalyticsCsv } from "./analytics.js";

function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatRelDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  const diffDays = Math.floor((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000);
  if (diffDays <= 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays} days ago`;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function renderBarChartSvg(items) {
  const nonZero = items.filter((it) => it.stars > 0);
  if (nonZero.length === 0) {
    return `<div style="padding:24px;text-align:center;font-family:var(--font-mono);font-size:12.5px;color:var(--ink-muted);">Play any game to earn your first ★ Stars and light up this chart!</div>`;
  }
  const maxS = Math.max(1, ...nonZero.map((x) => x.stars));
  const rowH = 26;
  const h = nonZero.length * rowH + 14;
  const bars = nonZero
    .map((it, idx) => {
      const y = 8 + idx * rowH;
      const w = Math.max(10, Math.round((it.stars / maxS) * 210));
      const shortName = it.title.length > 18 ? `${it.title.slice(0, 17)}…` : it.title;
      return `
        <text x="128" y="${y + 15}" text-anchor="end" font-family="ui-monospace,Consolas,monospace" font-size="11" font-weight="bold" fill="#1b2a4a">${esc(shortName)}</text>
        <rect x="136" y="${y + 3}" width="${w}" height="17" rx="4" fill="${esc(it.accent)}" stroke="#1b2a4a" stroke-width="1.5" />
        <text x="${142 + w}" y="${y + 15}" font-family="ui-monospace,Consolas,monospace" font-size="11" font-weight="900" fill="#1b2a4a">★ ${it.stars}</text>
      `;
    })
    .join("");
  return `<svg viewBox="0 0 395 ${h}" style="width:100%;height:auto;display:block;">${bars}</svg>`;
}

function renderTimelineSvg(timeline, accent = "#0d9488") {
  const slots = timeline.slots || [];
  if (slots.length === 0) return "";
  const maxS = Math.max(5, ...slots.map((s) => s.stars));
  const W = 380, H = 148, padL = 26, padR = 14, padT = 18, padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const stepX = slots.length > 1 ? plotW / (slots.length - 1) : 0;

  const pts = slots.map((s, i) => ({
    x: padL + i * stepX,
    y: padT + plotH - Math.round((s.stars / maxS) * plotH),
    s
  }));
  const polyPts = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const areaPts = `${padL},${padT + plotH} ${polyPts} ${(padL + plotW).toFixed(1)},${padT + plotH}`;

  const gridLines = [0, 0.5, 1]
    .map((frac) => {
      const gy = padT + plotH - Math.round(frac * plotH);
      const val = Math.round(frac * maxS);
      return `<line x1="${padL}" y1="${gy}" x2="${W - padR}" y2="${gy}" stroke="#e2e8f0" stroke-width="1" /><text x="${padL - 4}" y="${gy + 3}" text-anchor="end" font-family="ui-monospace,monospace" font-size="9" fill="#64748b">${val}</text>`;
    })
    .join("");

  const dots = pts
    .map((p, i) => {
      const showLbl = i === 0 || i === slots.length - 1 || i % 3 === 0;
      return `
        ${p.s.stars > 0 ? `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4" fill="${esc(accent)}" stroke="#1b2a4a" stroke-width="1.5" /><text x="${p.x.toFixed(1)}" y="${(p.y - 7).toFixed(1)}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="9.5" font-weight="900" fill="#1b2a4a">${p.s.stars}</text>` : `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="2" fill="#cbd5e1" />`}
        ${showLbl ? `<text x="${p.x.toFixed(1)}" y="${H - 8}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="9" fill="#475569">${esc(p.s.label)}</text>` : ""}
      `;
    })
    .join("");

  return `
    <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block;">
      ${gridLines}
      <polygon points="${areaPts}" fill="${esc(accent)}" opacity="0.16" />
      <polyline fill="none" stroke="${esc(accent)}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" points="${polyPts}" />
      ${dots}
    </svg>
  `;
}

function renderPodium(players) {
  if (players.length === 0) {
    return `<div class="pixel-panel-soft" style="padding:20px;text-align:center;font-size:13px;color:var(--ink-muted);">No family players recorded yet! Start any game and earn your first ★ Star!</div>`;
  }
  // Display order: 2nd (left), 1st (center), 3rd (right)
  const slots = [];
  if (players[1]) slots.push({ rank: 2, p: players[1], medal: "🥈", h: 72, bg: "#e2e8f0", border: "#64748b" });
  if (players[0]) slots.push({ rank: 1, p: players[0], medal: "👑", h: 98, bg: "#fef08a", border: "#b7791f" });
  if (players[2]) slots.push({ rank: 3, p: players[2], medal: "🥉", h: 56, bg: "#fed7aa", border: "#c2410c" });

  return `
    <div class="podium-wrap">
      ${slots
        .map(
          (sl) => `
          <button type="button" class="podium-col" data-pick-player="${esc(sl.p.key)}" title="View ${esc(sl.p.name)}'s Scorecard">
            <div style="font-size:22px;line-height:1;">${sl.medal}</div>
            <img class="sprite-avatar" src="${sl.p.heroSprite}" alt="${esc(sl.p.name)}" style="width:54px;height:54px;margin:4px auto;" />
            <div style="font-family:var(--font-mono);font-weight:900;font-size:13px;color:var(--ink);">${esc(sl.p.name)}</div>
            <div style="font-family:var(--font-mono);font-size:11px;color:var(--ink-muted);margin-bottom:4px;">${esc(sl.p.rankTitle)}</div>
            <div class="podium-step" style="height:${sl.h}px;background:${sl.bg};border-color:${sl.border};">
              <div style="font-family:var(--font-mono);font-weight:900;font-size:15px;">#${sl.rank}</div>
              <div style="font-family:var(--font-mono);font-weight:900;font-size:13px;color:#854d0e;">★ ${sl.p.totalStars}</div>
            </div>
          </button>
        `
        )
        .join("")}
    </div>
  `;
}

function renderPlayerScorecard(player, data) {
  const playerGames = GAMES.map((g) => ({
    ...g,
    stars: player.perGame[g.id]?.stars || 0,
    detail: player.perGame[g.id]?.detail || ""
  }));
  const played = playerGames.filter((g) => g.stars > 0).sort((a, b) => b.stars - a.stars);
  const unplayed = playerGames.filter((g) => g.stars === 0);
  const maxGameStars = Math.max(10, ...played.map((g) => g.stars));
  const pTimeline = buildTimeline(player.events, 14);
  const todayStr = new Date().toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });

  return `
    <section class="scorecard-cert pixel-panel">
      <div class="scorecard-banner">
        <div style="font-family:var(--font-mono);font-size:12px;font-weight:900;letter-spacing:0.12em;color:#854d0e;">★ OFFICIAL FAMILY QUEST ARCADE SCORECARD ★</div>
        <div style="font-size:11.5px;color:var(--ink-muted);margin-top:2px;">Awarded on ${esc(todayStr)}</div>
      </div>

      <div class="scorecard-hero-row">
        <img class="sprite-avatar" src="${player.heroSprite}" alt="${esc(player.name)}" style="width:76px;height:76px;flex-shrink:0;" />
        <div style="flex:1;min-width:180px;">
          <h2 style="font-family:var(--font-mono);font-size:clamp(22px,4vw,30px);margin:0;">${esc(player.name)}</h2>
          <div style="font-family:var(--font-mono);font-size:13.5px;font-weight:900;color:var(--teal-dark);margin-top:2px;">
            ${player.rankBadge} ${esc(player.rankTitle)}
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
            <span class="hud-pill">🕹️ ${player.gamesPlayedCount}/${GAMES.length} Apps</span>
            ${player.bestWpm > 0 ? `<span class="hud-pill">⌨️ Best ${player.bestWpm} WPM</span>` : ""}
            ${player.storiesCompleted > 0 ? `<span class="hud-pill">📚 ${player.storiesCompleted} Stories</span>` : ""}
            ${player.puzzlesSolved > 0 ? `<span class="hud-pill">🥋 ${player.puzzlesSolved} Coding Puzzles</span>` : ""}
            ${player.officeMissions > 0 ? `<span class="hud-pill">💼 ${player.officeMissions} Office Missions</span>` : ""}
          </div>
        </div>
        <div class="scorecard-star-box">
          <div style="font-size:28px;line-height:1;">★</div>
          <div style="font-family:var(--font-mono);font-size:28px;font-weight:900;line-height:1.1;">${player.totalStars}</div>
          <div style="font-family:var(--font-mono);font-size:10.5px;font-weight:900;letter-spacing:0.06em;">TOTAL STARS</div>
        </div>
      </div>

      <div class="trophy-two-col">
        <div class="pixel-panel-soft" style="padding:12px;">
          <h3 style="font-family:var(--font-mono);font-size:14px;margin:0 0 10px;">📊 Subject &amp; Activity Mastery</h3>
          ${
            played.length === 0
              ? `<div style="font-size:13px;color:var(--ink-muted);">Ready for your first adventure!</div>`
              : played
                  .map((g) => {
                    const pct = Math.max(10, Math.round((g.stars / maxGameStars) * 100));
                    return `
                      <div style="margin-bottom:9px;">
                        <div style="display:flex;justify-content:space-between;font-family:var(--font-mono);font-size:12px;font-weight:900;margin-bottom:3px;">
                          <span>${g.badge} · ${esc(g.title)}</span>
                          <span style="color:#854d0e;">★ ${g.stars}</span>
                        </div>
                        <div class="mastery-bar-track">
                          <div class="mastery-bar-fill" style="width:${pct}%;background:${g.accent};"></div>
                        </div>
                        ${g.detail ? `<div style="font-size:11px;color:var(--ink-muted);margin-top:2px;">${esc(g.detail)}</div>` : ""}
                      </div>
                    `;
                  })
                  .join("")
          }
          ${
            unplayed.length > 0
              ? `<div class="no-print" style="margin-top:10px;padding-top:8px;border-top:2px dashed #cbd5e1;">
                   <div style="font-family:var(--font-mono);font-size:11.5px;font-weight:900;color:var(--ink-muted);margin-bottom:5px;">✨ Next Quests to Try:</div>
                   <div style="display:flex;gap:5px;flex-wrap:wrap;">
                     ${unplayed.slice(0, 5).map((g) => `<a href="${g.url}${window.matchMedia?.("(display-mode: standalone)").matches ? "?from=arcade" : ""}" class="btn btn-sm" style="text-decoration:none;font-size:11px;padding:3px 7px;">${g.badge}</a>`).join("")}
                   </div>
                 </div>`
              : ""
          }
        </div>

        <div style="display:flex;flex-direction:column;gap:12px;">
          <div class="pixel-panel-soft" style="padding:12px;">
            <h3 style="font-family:var(--font-mono);font-size:14px;margin:0 0 8px;">🏅 Unlocked 8-Bit Badges (${player.badges.length})</h3>
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:7px;">
              ${player.badges
                .map(
                  (b) => `
                  <div class="badge-tile">
                    <div style="font-size:22px;line-height:1.1;">${b.icon}</div>
                    <div style="font-family:var(--font-mono);font-size:11.5px;font-weight:900;margin-top:3px;">${esc(b.name)}</div>
                    <div style="font-size:10.5px;color:var(--ink-muted);line-height:1.25;">${esc(b.desc)}</div>
                  </div>
                `
                )
                .join("")}
            </div>
          </div>

          <div class="pixel-panel-soft" style="padding:12px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;flex-wrap:wrap;gap:6px;">
              <h3 style="font-family:var(--font-mono);font-size:14px;margin:0;">📈 14-Day Star Journey</h3>
              <span class="hud-pill" style="font-size:11px;">🔥 ${pTimeline.streakDays}-Day Streak · ${pTimeline.activeDays} Active Days</span>
            </div>
            ${renderTimelineSvg(pTimeline, "#2563eb")}
          </div>
        </div>
      </div>

      <div class="scorecard-footer">
        ⭐ Great Job, ${esc(player.name)}! Keep Exploring &amp; Learning! ⭐
      </div>
    </section>
  `;
}

function downloadCsv(text, filename) {
  const blob = new Blob([text], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function renderTrophyRoom(appEl, { selectedPlayerKey = "all", onSelectPlayer, onBack }) {
  const data = aggregateFamilyAnalytics();
  const activePlayer = selectedPlayerKey !== "all" ? data.players.find((p) => p.key === selectedPlayerKey) : null;
  const effectiveKey = activePlayer ? activePlayer.key : "all";

  const hasOfficeExplorer = data.players.some((p) => p.key === "office explorer");
  const namedFamily = data.players.filter((p) => p.key !== "office explorer");

  appEl.innerHTML = `
    <div class="hud-bar no-print">
      <div class="hud-group">
        <button type="button" class="btn btn-sm" id="btnBackArcade">◀ Back to Arcade</button>
        <span class="hud-title">🏆 FAMILY STAR TROPHY ROOM</span>
      </div>
      <div class="hud-group">
        <button type="button" class="btn btn-sm" id="btnExportTrophyCsv">📊 Export CSV</button>
        <button type="button" class="btn btn-gold btn-sm" id="btnPrintTrophy">
          🖨️ Print ${activePlayer ? `${esc(activePlayer.name)}'s Scorecard` : "Family Report"}
        </button>
      </div>
    </div>

    <div class="pixel-panel no-print" style="padding:10px 12px;margin-bottom:12px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn btn-sm${effectiveKey === "all" ? " btn-primary" : ""}" data-pick-player="all">
            👨‍👩‍👧‍👦 All Family (★ ${data.grandTotal})
          </button>
          ${data.players
            .map(
              (p) => `
              <button type="button" class="btn btn-sm${effectiveKey === p.key ? " btn-primary" : ""}" data-pick-player="${esc(p.key)}">
                <img src="${p.heroSprite}" alt="" style="width:18px;height:18px;image-rendering:pixelated;border-radius:3px;" />
                ${esc(p.name)} (★ ${p.totalStars})
              </button>
            `
            )
            .join("")}
        </div>
        ${
          (hasOfficeExplorer || data.officeOwner) && namedFamily.length > 0
            ? `<label style="font-family:var(--font-mono);font-size:11.5px;font-weight:800;display:flex;align-items:center;gap:5px;">
                 💼 Office Stars →
                 <select id="selOfficeOwner" class="pixel-input" style="padding:3px 6px;font-size:11.5px;">
                   <option value="Office Explorer"${!data.officeOwner ? " selected" : ""}>Office Explorer</option>
                   ${namedFamily.map((p) => `<option value="${esc(p.name)}"${data.officeOwner.toLowerCase() === p.key ? " selected" : ""}>${esc(p.name)}</option>`).join("")}
                 </select>
               </label>`
            : ""
        }
      </div>
    </div>

    ${
      activePlayer
        ? renderPlayerScorecard(activePlayer, data)
        : `
          <div class="print-only-header">
            <h1 style="font-family:var(--font-mono);margin:0;">🏆 FAMILY QUEST ARCADE — STAR REPORT</h1>
            <p style="margin:4px 0 12px;color:#52607a;">Total Family Stars: ★ ${data.grandTotal} · ${data.players.length} Active Player(s) · Printed ${esc(new Date().toLocaleDateString())}</p>
          </div>

          <div class="trophy-two-col" style="margin-bottom:14px;">
            <div class="pixel-panel" style="padding:14px;">
              <div class="section-head">
                <h2 style="margin:0;font-size:16px;">🏆 Family Winner's Podium</h2>
                <span class="hud-pill hud-star-pill">★ ${data.grandTotal} TOTAL</span>
              </div>
              ${renderPodium(data.players)}
              ${
                data.players.length > 0
                  ? `<div style="margin-top:12px;display:flex;flex-direction:column;gap:6px;">
                       ${data.players
                         .map(
                           (p, i) => `
                           <div class="hof-row${i === 0 ? " hof-top1" : ""}" style="justify-content:space-between;">
                             <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                               <strong style="font-family:var(--font-mono);width:24px;">#${i + 1}</strong>
                               <img class="sprite-avatar-sm" src="${p.heroSprite}" alt="${esc(p.name)}" />
                               <div style="min-width:0;">
                                 <div style="font-family:var(--font-mono);font-weight:900;font-size:13px;">${esc(p.name)} <span style="font-weight:700;color:var(--ink-muted);font-size:11px;">(${p.gamesPlayedCount} apps)</span></div>
                                 <div style="font-size:11.5px;color:var(--ink-muted);">${p.rankBadge} ${esc(p.rankTitle)} · ${p.badges.length} badges</div>
                               </div>
                             </div>
                             <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
                               <span class="hud-pill hud-star-pill" style="font-size:12px;">★ ${p.totalStars}</span>
                               <button type="button" class="btn btn-sm no-print" data-pick-player="${esc(p.key)}" style="padding:4px 8px;font-size:11px;">Scorecard ▶</button>
                             </div>
                           </div>
                         `
                         )
                         .join("")}
                     </div>`
                  : ""
              }
            </div>

            <div style="display:flex;flex-direction:column;gap:14px;">
              <div class="pixel-panel" style="padding:14px;">
                <h2 style="margin:0 0 8px;font-size:16px;">📊 Stars by Game &amp; Subject</h2>
                ${renderBarChartSvg(data.byGame)}
              </div>

              <div class="pixel-panel" style="padding:14px;">
                <div class="section-head" style="margin-bottom:6px;">
                  <h2 style="margin:0;font-size:16px;">📈 Family Star Timeline (14 Days)</h2>
                  <span class="hud-pill" style="font-size:11px;">🔥 ${data.timeline.streakDays}-Day Streak · ${data.timeline.activeDays} Active Days</span>
                </div>
                ${renderTimelineSvg(data.timeline, "#0d9488")}
              </div>
            </div>
          </div>

          <div class="pixel-panel" style="padding:14px;">
            <h2 style="margin:0 0 10px;font-size:16px;">✨ Recent Star Achievements</h2>
            ${
              data.recentEvents.length === 0
                ? `<div class="pixel-panel-soft" style="padding:16px;text-align:center;font-size:13px;color:var(--ink-muted);">Play any game to start filling the Family Achievement Feed!</div>`
                : `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:8px;">
                     ${data.recentEvents
                       .slice(0, 18)
                       .map(
                         (ev) => `
                         <div class="pixel-panel-soft" style="padding:8px 10px;display:flex;align-items:center;gap:10px;">
                           <img class="sprite-avatar-sm" src="${ev.heroSprite}" alt="${esc(ev.player)}" />
                           <div style="flex:1;min-width:0;">
                             <div style="font-family:var(--font-mono);font-size:12.5px;font-weight:900;">
                               ${esc(ev.player)} <span style="color:#b7791f;">+${ev.delta} ★</span>
                             </div>
                             <div style="font-size:11.5px;color:var(--ink-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                               ${ev.gameBadge} ${esc(ev.gameTitle)} · ${esc(ev.activity)}
                             </div>
                           </div>
                           <span style="font-family:var(--font-mono);font-size:10.5px;color:var(--ink-muted);flex-shrink:0;">${esc(formatRelDate(ev.ts))}</span>
                         </div>
                       `
                       )
                       .join("")}
                   </div>`
            }
          </div>
        `
    }
  `;

  appEl.querySelector("#btnBackArcade")?.addEventListener("click", () => onBack());
  appEl.querySelector("#btnPrintTrophy")?.addEventListener("click", () => window.print());
  appEl.querySelector("#btnExportTrophyCsv")?.addEventListener("click", () => {
    const csv = exportAnalyticsCsv(data, effectiveKey);
    const slug = activePlayer ? activePlayer.name.toLowerCase().replace(/[^a-z0-9]+/g, "_") : "family";
    downloadCsv(csv, `family_arcade_${slug}_stars.csv`);
  });
  appEl.querySelector("#selOfficeOwner")?.addEventListener("change", (e) => {
    setOfficeOwnerOverride(e.target.value);
    onSelectPlayer(effectiveKey);
  });
  appEl.querySelectorAll("[data-pick-player]").forEach((btn) => {
    btn.addEventListener("click", () => onSelectPlayer(btn.dataset.pickPlayer));
  });
}
