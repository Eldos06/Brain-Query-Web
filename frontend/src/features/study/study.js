import { studyApi } from "./studyApi.js";
import { dayKey } from "../progress/activity.js";
import { buildFolderTree, counts, createSession, currentItem, isFinished, rate, undo } from "./session.js";
import { ACHIEVEMENTS, GOAL_OPTIONS, cloneState, finishSession, lastDays, levelInfo, loadState, localDay, recordRating, saveState, streakStatus, todayProgress } from "./engagement.js";
import { confetti, floatText, haptic, playSound, toast } from "./effects.js";

const DRAG_THRESHOLD = 110; // px the card must travel before a rating counts
const FLY_OUT = { again: [-1300, 0], hard: [0, 900], easy: [1300, 0] };
const LABELS = { again: ["Again", "< 1m"], hard: ["Hard", "< 6m"], easy: ["Easy", "4d"] };

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const plural = (n, word) => `${n.toLocaleString()} ${word}${n === 1 ? "" : "s"}`;

/**
 * Renders the Study Session page. Returns a cleanup function that main.js calls
 * when the user navigates away (removes key listeners and saves unsaved progress).
 */
export function renderStudy(page) {
  const lifetime = new AbortController();
  let session = null;
  let allCards = [];
  let unsaved = [];        // ratings made this session that are not on the server yet
  let pendingStudies = []; // "cards learned" events not on the server yet
  let saving = Promise.resolve();
  let eng = loadState();   // XP, streak, goal, achievements (kept in localStorage)
  const baseTitle = document.title;

  showPicker();
  return () => {
    lifetime.abort();
    document.title = baseTitle;
    flush({ keepalive: true });
  };

  // ---------- small shared UI pieces ----------
  function ring(percent, label, sub) {
    const r = 42, c = 2 * Math.PI * r;
    return `<div class="goal-ring" role="img" aria-label="${escapeHtml(label)} ${escapeHtml(sub)}"><svg viewBox="0 0 100 100"><circle class="ring-bg" cx="50" cy="50" r="${r}"/><circle class="ring-fg" cx="50" cy="50" r="${r}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - percent / 100)}"/></svg><div><strong>${escapeHtml(label)}</strong><small>${escapeHtml(sub)}</small></div></div>`;
  }
  function streakText(st) {
    return st.studiedToday ? `${plural(st.current, "day")} streak` : st.atRisk ? `${st.current}-day streak at risk` : st.lost ? "Streak ended" : "No streak yet";
  }

  // ---------- saving ----------
  function flush(options = {}) {
    saving = saving.then(() => doFlush(options));
    return saving;
  }

  async function doFlush(options) {
    const events = unsaved;
    unsaved = [];
    const finished = events.filter((event) => event.action === "easy").length;
    if (finished) pendingStudies.push({ id: crypto.randomUUID(), date: dayKey(new Date()), count: finished });
    for (const event of events) {
      try { await studyApi.saveRating(event.cardId, event.action, options); }
      catch { unsaved.push(event); }
    }
    const remaining = [];
    for (const study of pendingStudies) {
      try { await studyApi.recordStudy(study, options); }
      catch { remaining.push(study); }
    }
    pendingStudies = remaining;
    return unsaved.length === 0 && pendingStudies.length === 0;
  }

  // ---------- deck / folder picker ----------
  async function showPicker() {
    session = null;
    page.innerHTML = `<section class="study-page"><header class="study-header"><span class="eyebrow">STUDY SESSION</span><h1>Choose what to study</h1><p>Pick a folder or a single deck. A folder includes every topic inside it.</p></header><p role="status">Loading your decks…</p></section>`;
    const section = page.querySelector(".study-page");
    let decks;
    try { [decks, allCards] = await Promise.all([studyApi.listDecks(), studyApi.listCards()]); }
    catch {
      section.querySelector('[role="status"]').innerHTML = `Could not load your decks. <button class="button" type="button">Try again</button>`;
      section.querySelector('[role="status"] button').onclick = showPicker;
      return;
    }
    if (!page.isConnected || lifetime.signal.aborted) return;

    const cardCounts = {};
    for (const card of allCards) cardCounts[card.deck_id] = (cardCounts[card.deck_id] ?? 0) + 1;
    const tree = buildFolderTree(decks, cardCounts);
    const byPath = new Map();
    const row = (node, depth) => {
      byPath.set(node.path, node);
      const children = [...node.children.values()].sort((a, b) => a.name.localeCompare(b.name));
      return `<li><div class="folder-row" style="--depth:${depth}"><span class="folder-name">${escapeHtml(node.name)}</span><small>${plural(node.cardCount, "card")}</small><button class="button button--primary" type="button" data-path="${escapeHtml(node.path)}" ${node.cardCount ? "" : "disabled"}>Study</button></div>${children.length ? `<ul>${children.map((child) => row(child, depth + 1)).join("")}</ul>` : ""}</li>`;
    };
    const top = [...tree.children.values()].sort((a, b) => a.name.localeCompare(b.name));
    section.querySelector('[role="status"]').remove();
    section.querySelector(".study-header").insertAdjacentHTML("afterend", engagementPanel());
    section.querySelector(".study-header").insertAdjacentHTML("afterend", streakBanner());
    const st = streakStatus(eng);
    document.title = st.atRisk ? `🔥 Keep your ${st.current}-day streak · BrainQuery` : baseTitle;
    section.addEventListener("change", (event) => {
      if (event.target.matches("[data-goal]")) { eng.goal = Number(event.target.value); saveState(eng); showPicker(); }
    });
    section.addEventListener("click", (event) => {
      if (event.target.closest("[data-sound]")) { eng.prefs.sound = !eng.prefs.sound; saveState(eng); showPicker(); }
    });
    if (!top.length) {
      section.insertAdjacentHTML("beforeend", `<div class="panel">You have no decks yet. Create a deck with some cards, then come back to study.</div>`);
      return;
    }
    section.insertAdjacentHTML("beforeend", `<ul class="folder-tree">${top.map((node) => row(node, 0)).join("")}</ul>`);
    section.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-path]");
      const node = button && byPath.get(button.dataset.path);
      if (node) startSession(node.deckIds, node.path);
    });
  }

  function streakBanner() {
    const st = streakStatus(eng);
    if (st.atRisk) return `<p class="streak-banner streak-banner--risk">🔥 Your <b>${st.current}-day streak</b> is on the line. Learn just one card today to keep it${st.usesFreeze ? " (a streak freeze will cover yesterday)" : ""}.</p>`;
    if (st.lost) return `<p class="streak-banner">Your ${st.lost}-day streak ended, but every great run starts with day one. Learn a card today to begin a new one.</p>`;
    return "";
  }

  function engagementPanel() {
    const st = streakStatus(eng), lvl = levelInfo(eng.xp), goal = todayProgress(eng);
    const week = lastDays(7).map((day) => `<span class="week-dot ${eng.days[day]?.cards ? "is-on" : ""} ${eng.days[day]?.goalHit ? "is-goal" : ""}" title="${day}: ${plural(eng.days[day]?.cards ?? 0, "card")}"></span>`).join("");
    const unlocked = Object.keys(eng.achievements).length;
    const badges = ACHIEVEMENTS.map((a) => `<li class="badge ${eng.achievements[a.id] ? "is-unlocked" : ""}" title="${escapeHtml(a.desc)}"><span>${eng.achievements[a.id] ? a.icon : "🔒"}</span><small>${escapeHtml(a.title)}</small></li>`).join("");
    return `<section class="engage-panel" aria-label="Your progress">
      <div class="engage-top">
        ${ring(goal.percent, `${goal.cards} / ${goal.goal}`, goal.hit ? "Goal reached! 🎉" : "cards today")}
        <div class="engage-card"><span class="engage-label">Streak</span><strong>🔥 ${st.current}</strong><small>${escapeHtml(streakText(st))}</small><div class="week">${week}</div><small>${st.freezes ? `🧊 ${st.freezes} freeze${st.freezes > 1 ? "s" : ""} saved` : "Earn a 🧊 freeze every 7 days"}</small></div>
        <div class="engage-card"><span class="engage-label">Level</span><strong>⭐ ${lvl.level}</strong><div class="xp-bar" role="progressbar" aria-valuenow="${lvl.percent}" aria-valuemin="0" aria-valuemax="100"><span style="width:${lvl.percent}%"></span></div><small>${lvl.into} / ${lvl.needed} XP to level ${lvl.level + 1}</small></div>
      </div>
      <div class="engage-settings"><label>Daily goal <select data-goal>${GOAL_OPTIONS.map((n) => `<option ${n === eng.goal ? "selected" : ""}>${n}</option>`).join("")}</select> cards</label><button type="button" class="tool" data-sound aria-pressed="${eng.prefs.sound}">${eng.prefs.sound ? "🔊 Sound on" : "🔇 Sound off"}</button></div>
      <details class="badges"><summary>Achievements · ${unlocked} / ${ACHIEVEMENTS.length}</summary><ul>${badges}</ul></details>
    </section>`;
  }

  // ---------- the session ----------
  function startSession(deckIds, label) {
    const ids = new Set(deckIds);
    session = createSession(allCards.filter((card) => ids.has(card.deck_id)));
    document.title = baseTitle;
    // Per-session stats. Each rating pushes a snapshot so Undo can restore XP, combo and tallies too.
    let combo = 0, bestCombo = 0, sessionXp = 0, startedAt = Date.now();
    let tally = { again: 0, hard: 0, easy: 0 };
    const unlockedNow = [];
    const engHistory = [];

    page.innerHTML = `<section class="study-page study-session">
      <div class="study-stage" data-dir="">
        <header class="session-header">
          <button class="round-back" type="button" aria-label="Back to decks"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M12 19l-7-7 7-7"/></svg></button>
          <h1>${escapeHtml(label.replaceAll("::", " › "))}</h1>
          <div class="hud" aria-label="Your stats"><span class="hud-chip hud-streak" title="Streak"></span><span class="hud-chip hud-level" title="Level and XP"></span><span class="hud-chip hud-combo" hidden></span></div>
        </header>
        <div class="session-progress" role="progressbar" aria-label="Session progress" aria-valuemin="0" aria-valuemax="100"><span></span></div>
        <p class="session-counts"><span class="c-new">● <b data-count="new"></b> new</span><span class="c-learning">● <b data-count="learning"></b> learning</span><span class="c-done">● <b data-count="done"></b> done</span></p>
        <div class="card-area"><article class="study-card" tabindex="0" aria-live="polite">
          <small class="card-label">QUESTION</small>
          <p class="card-question"></p>
          <div class="card-answer" hidden><hr><small class="card-label">ANSWER</small><p class="card-answer-text"></p></div>
        </article></div>
        <button class="show-answer" type="button">Show answer</button>
        <div class="rate-buttons" hidden>${Object.entries(LABELS).map(([action, [name, hint]]) => `<button type="button" class="rate rate--${action}" data-action="${action}"><strong>${name}</strong><small>${hint}</small></button>`).join("")}</div>
        <p class="session-hint">Tap space or the card to flip it. Then drag it: left = Again, down = Hard, right = Easy.</p>
        <div class="session-tools"><button type="button" class="tool" data-tool="undo">Undo</button><button type="button" class="tool" data-tool="sound" aria-pressed="${eng.prefs.sound}">${eng.prefs.sound ? "🔊 Sound on" : "🔇 Sound off"}</button></div>
      </div></section>`;

    const $ = (selector) => page.querySelector(selector);
    const stage = $(".study-stage"), card = $(".study-card");
    const showBtn = $(".show-answer"), rateBox = $(".rate-buttons"), undoBtn = $('[data-tool="undo"]');
    const rateButtons = [...page.querySelectorAll(".rate")];
    let revealed = false, busy = false, dragging = false, startX = 0, startY = 0, direction = null;

    const highlight = (action) => {
      stage.dataset.dir = action ?? "";
      for (const button of rateButtons) button.classList.toggle("is-active", button.dataset.action === action);
    };

    function draw() {
      revealed = false; busy = false; dragging = false;
      highlight(null);
      card.style.transition = "none";
      card.style.transform = "";
      card.style.opacity = "";
      card.classList.remove("dragging", "enter");
      void card.offsetWidth; // apply the reset instantly
      card.style.transition = "";

      const stats = counts(session);
      for (const el of page.querySelectorAll("[data-count]")) el.textContent = stats[el.dataset.count];
      const percent = stats.total ? Math.round((stats.done / stats.total) * 100) : 0;
      $(".session-progress span").style.width = `${percent}%`;
      $(".session-progress").setAttribute("aria-valuenow", percent);
      undoBtn.disabled = session.history.length === 0;
      updateHud();

      if (isFinished(session)) return finish();
      const { card: current } = currentItem(session);
      $(".card-question").textContent = current.front; // textContent: card text is never treated as HTML
      $(".card-answer-text").textContent = current.back;
      $(".card-answer").hidden = true;
      rateBox.hidden = true;
      showBtn.hidden = false;
      card.classList.add("enter");
    }

    function updateHud() {
      const st = streakStatus(eng), lvl = levelInfo(eng.xp);
      $(".hud-streak").textContent = `🔥 ${st.current}`;
      $(".hud-level").innerHTML = `⭐ ${lvl.level}<span class="hud-xp"><span style="width:${lvl.percent}%"></span></span>`;
      const chip = $(".hud-combo");
      chip.hidden = combo < 3;
      chip.textContent = `⚡ x${combo}`;
    }

    function celebrate(events) {
      for (const event of events) {
        if (event.type === "level-up") { toast(`Level ${event.level}! Keep going.`, { icon: "⭐", tone: "level" }); playSound("level", eng.prefs.sound); haptic([30, 40, 30]); confetti({ count: 70 }); }
        else if (event.type === "achievement") { unlockedNow.push(event.achievement); toast(`${event.achievement.title}: ${event.achievement.desc}`, { icon: event.achievement.icon, tone: "badge" }); playSound("achievement", eng.prefs.sound); }
        else if (event.type === "goal") { toast(`Daily goal reached! +${event.bonus} XP`, { icon: "🎯", tone: "goal" }); confetti({ count: 100 }); }
        else if (event.type === "streak") toast(`${event.current}-day streak!`, { icon: "🔥", tone: "streak" });
        else if (event.type === "freeze-used") toast("A streak freeze saved your streak.", { icon: "🧊" });
        else if (event.type === "freeze-earned") toast("You earned a streak freeze.", { icon: "🧊" });
        else if (event.type === "combo") { toast(`${event.combo} in a row!`, { icon: "⚡", tone: "combo" }); playSound("combo", eng.prefs.sound); }
      }
    }

    function reveal() {
      if (revealed || busy || isFinished(session)) return;
      revealed = true;
      $(".card-answer").hidden = false;
      rateBox.hidden = false;
      showBtn.hidden = true;
    }

    function choose(action) {
      if (!revealed || busy) return;
      busy = true;
      highlight(action);
      const [x, y] = FLY_OUT[action];
      card.classList.remove("dragging");
      card.style.transform = `translate(${x}px, ${y}px) rotate(${x / 18}deg)`;
      card.style.opacity = "0";
      setTimeout(() => {
        if (lifetime.signal.aborted || !page.isConnected) return;
        engHistory.push({ eng: cloneState(eng), combo, bestCombo, sessionXp, tally: { ...tally }, unlocked: unlockedNow.length });
        const rated = rate(session, action);
        if (rated) {
          unsaved.push({ cardId: rated.id, action });
          tally[action] += 1;
          combo = action === "again" ? 0 : combo + 1;
          bestCombo = Math.max(bestCombo, combo);
          const result = recordRating(eng, action, { combo });
          sessionXp += result.gained;
          saveState(eng);
          playSound(action, eng.prefs.sound);
          haptic(action === "easy" ? 10 : 18);
          floatText($(".card-area"), `+${result.gained} XP`, action);
          celebrate(result.events);
        }
        draw();
      }, 240);
    }

    function stepBack() {
      if (busy || !undo(session)) return;
      unsaved.pop(); // the undone rating was never sent, so just forget it
      const before = engHistory.pop();
      if (before) { // roll XP, streak, combo and badges back too, so Undo cannot be used to farm XP
        eng = before.eng; combo = before.combo; bestCombo = before.bestCombo; sessionXp = before.sessionXp; tally = before.tally;
        unlockedNow.length = before.unlocked;
        saveState(eng);
      }
      draw();
    }

    async function finish() {
      const stats = counts(session);
      const bonus = finishSession(eng, { total: stats.total, again: tally.again, bestCombo });
      sessionXp += bonus.gained;
      celebrate(bonus.events);
      saveState(eng);
      const seconds = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
      const ratings = tally.again + tally.hard + tally.easy;
      const firstTry = ratings ? Math.round(((ratings - tally.again - tally.hard) / ratings) * 100) : 100;
      const lvl = levelInfo(eng.xp), goal = todayProgress(eng), st = streakStatus(eng);
      const time = seconds >= 60 ? `${Math.floor(seconds / 60)}m ${seconds % 60}s` : `${seconds}s`;
      const newBadges = unlockedNow.map((a) => `<li>${a.icon} ${escapeHtml(a.title)}</li>`).join("");
      $(".card-area").innerHTML = `<div class="session-complete"><h2>🎉 Session complete!</h2><p>You learned ${plural(stats.total, "card")} in ${time}.</p>
        <div class="summary-grid">
          <div><strong>+${sessionXp}</strong><small>XP earned</small></div>
          <div><strong>${firstTry}%</strong><small>right first time</small></div>
          <div><strong>x${bestCombo}</strong><small>best combo</small></div>
          <div><strong>${tally.again} / ${tally.hard} / ${tally.easy}</strong><small>again / hard / easy</small></div>
        </div>
        <div class="summary-level"><span>⭐ Level ${lvl.level}</span><div class="xp-bar"><span style="width:${lvl.percent}%"></span></div><small>${lvl.needed - lvl.into} XP to level ${lvl.level + 1}</small></div>
        <p class="summary-line">🔥 ${escapeHtml(streakText(st))} · 🎯 ${goal.cards} / ${goal.goal} cards today${goal.hit ? "" : ` · ${goal.goal - goal.cards} to go`}</p>
        ${newBadges ? `<ul class="new-badges" aria-label="New achievements">${newBadges}</ul>` : ""}
        <p class="save-status" role="status">Saving your progress…</p>
        <div class="summary-actions"><button class="button button--primary" type="button" data-tool="again-session">Study again</button><button class="button" type="button" data-tool="back">Back to decks</button></div></div>`;
      showBtn.hidden = true; rateBox.hidden = true;
      undoBtn.hidden = true; // the session is over, nothing left to undo
      $(".session-hint").hidden = true;
      playSound("complete", eng.prefs.sound);
      confetti();
      updateHud();
      const status = $(".save-status");
      const ok = await flush();
      if (!status.isConnected) return;
      status.innerHTML = ok ? "Progress saved." : `Could not save all progress. <button class="button" type="button" data-tool="retry">Retry</button>`;
    }

    // ----- drag with mouse or touch -----
    const directionFor = (dx, dy) => {
      if (dy > DRAG_THRESHOLD && dy > Math.abs(dx)) return "hard";
      if (dx > DRAG_THRESHOLD) return "easy";
      if (dx < -DRAG_THRESHOLD) return "again";
      return null;
    };
    card.addEventListener("pointerdown", (event) => {
      if (!revealed || busy) return;
      dragging = true; startX = event.clientX; startY = event.clientY;
      card.setPointerCapture(event.pointerId);
      card.classList.add("dragging");
    });
    card.addEventListener("pointermove", (event) => {
      if (!dragging) return;
      const dx = event.clientX - startX, dy = Math.max(0, event.clientY - startY); // cannot drag upward
      card.style.transform = `translate(${dx}px, ${dy}px) rotate(${dx / 15}deg)`;
      direction = directionFor(dx, dy);
      highlight(direction);
    });
    const release = () => {
      if (!dragging) return;
      dragging = false;
      card.classList.remove("dragging");
      if (direction) choose(direction);
      else { card.style.transform = ""; highlight(null); } // spring back
      direction = null;
    };
    card.addEventListener("pointerup", release);
    card.addEventListener("pointercancel", release);
    card.addEventListener("click", () => { if (!revealed) reveal(); });

    // ----- buttons and keyboard -----
    showBtn.addEventListener("click", reveal);
    for (const button of rateButtons) button.addEventListener("click", () => choose(button.dataset.action));
    page.querySelector(".study-page").addEventListener("click", async (event) => {
      const tool = event.target.closest("[data-tool]")?.dataset.tool;
      if (tool === "undo") stepBack();
      if (tool === "sound") { eng.prefs.sound = !eng.prefs.sound; saveState(eng); event.target.closest("[data-tool]").textContent = eng.prefs.sound ? "🔊 Sound on" : "🔇 Sound off"; }
      if (tool === "again-session") { await flush(); startSession(deckIds, label); }
      if (tool === "back" || event.target.closest(".round-back")) { await flush(); showPicker(); }
      if (tool === "retry") { event.target.disabled = true; const ok = await flush(); if (page.isConnected) $(".save-status").textContent = ok ? "Progress saved." : "Still could not save. Check your connection and try again."; }
    });
    document.addEventListener("keydown", (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const action = { Digit1: "again", ArrowLeft: "again", Digit2: "hard", ArrowDown: "hard", Digit3: "easy", ArrowRight: "easy" }[event.code];
      if (event.code === "Space") { event.preventDefault(); reveal(); }
      else if (action && revealed) { event.preventDefault(); choose(action); }
      else if (event.code === "KeyZ") stepBack();
    }, { signal: lifetime.signal });
    window.addEventListener("pagehide", () => flush({ keepalive: true }), { signal: lifetime.signal });

    draw();
  }
}