import { apiClient } from "../../services/apiClient.js";
import { recordActivity } from "../progress/activity.js";

/* ---------- settings you can tweak ---------- */
const THRESHOLD = 110;            // how many px you must drag to "choose" a side
const REINSERT = { again: 3, hard: 7 }; // card returns after N other cards
const RATING_MAP = { again: "HARD", hard: "NORMAL", easy: "EASY" }; // backend enum
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

async function fetchDecks() {
  try {
    const decks = await apiClient("/decks");
    return await Promise.all(decks.map(async (d) => {
      const cards = await apiClient(`/cards?deck_id=${d.id}`);
      return { id: d.id, title: d.deck_name, description: d.description, cards: cards.map((c) => ({ id: c.id, front: c.front, back: c.back, real: true })) };
    }));
  } catch { return []; }
}

export async function renderStudy(page) {
  page.innerHTML = `<section class="study-page"><p role="status">Loading cards…</p></section>`;
  const decks = await fetchDecks();
  if (!page.isConnected) return;
  const wanted = new URLSearchParams(location.search).get("deck");
  const chosen = decks.find((d) => d.id === wanted);
  if (chosen?.cards.length) return runSession(page, chosen);
  const playableDecks = decks.filter((deck) => deck.cards.length);
  if (!playableDecks.length || (chosen && !chosen.cards.length)) {
    page.innerHTML = `<section class="study-page"><header class="study-head"><a class="study-back" href="/decks" data-link aria-label="Back to My Decks">←</a><h1>${chosen ? esc(chosen.title) : "Study Session"}</h1></header><div class="study-empty panel"><span aria-hidden="true">▤</span><h2>${chosen ? "This deck is empty" : "No cards to study yet"}</h2><p>Add a front and answer to start a study session. Your cards will stay in your library.</p><a class="button button--primary" href="/cards/new${chosen ? `?deck=${encodeURIComponent(chosen.id)}` : ""}" data-link>Create a card</a></div></section>`;
    return;
  }

  // deck picker
  page.innerHTML = `<section class="study-page"><header class="study-head"><h1>Choose a deck</h1></header>
    <div class="study-deck-actions"><p>Pick a deck to begin reviewing.</p><a class="button" href="/cards/new" data-link>＋ Create card</a></div>
    <div class="deck-grid">${playableDecks.map((d) => `<button class="deck-tile" data-id="${esc(d.id)}"><strong>${esc(d.title)}</strong><span>${esc(d.description || "")}</span><small>${d.cards.length} cards</small></button>`).join("")}</div></section>`;
  page.querySelectorAll(".deck-tile").forEach((tile) => tile.addEventListener("click", () => {
    history.pushState({}, "", `/study?deck=${tile.dataset.id}`);
    runSession(page, playableDecks.find((d) => d.id === tile.dataset.id));
  }));
}

let activeKeyHandler = null;

function runSession(page, deck) {
  // ----- session state -----
  const queue = deck.cards.map((c) => ({ ...c, seen: false }));
  const total = queue.length;
  let done = 0, flipped = false, easyCount = 0, busy = false;

  page.innerHTML = `<section class="study-page" id="study-root">
    <header class="study-head">
      <a class="study-back" href="/study" data-link aria-label="Back to decks">←</a>
      <h1>${esc(deck.title)}</h1>
    </header>
    <div class="study-progress"><div class="study-progress-fill" id="sp-fill"></div></div>
    <div class="study-counts"><span><i class="dot dot-new"></i><b id="c-new"></b> new</span><span><i class="dot dot-learn"></i><b id="c-learn"></b> learning</span><span><i class="dot dot-done"></i><b id="c-done"></b> done</span></div>
    <div class="study-stage" id="stage"></div>
    <div class="study-actions" id="actions"></div>
    <p class="study-hint" id="hint"></p>
  </section>`;

  const root = page.querySelector("#study-root");
  const stage = root.querySelector("#stage");
  const actions = root.querySelector("#actions");
  const hint = root.querySelector("#hint");

  function counts() {
    const fresh = queue.filter((c) => !c.seen).length;
    root.querySelector("#c-new").textContent = fresh;
    root.querySelector("#c-learn").textContent = queue.length - fresh;
    root.querySelector("#c-done").textContent = done;
    root.querySelector("#sp-fill").style.width = `${total ? (done / total) * 100 : 0}%`;
  }

  function show() {
    root.style.setProperty("--glow", "transparent");
    counts();
    if (!queue.length) return finish();
    const card = queue[0];
    card.seen = true; flipped = false; busy = false;
    stage.innerHTML = `<article class="study-card" id="card" tabindex="0" aria-label="Flashcard. Press space to show the answer.">
      <span class="study-label">QUESTION</span>
      <p class="study-front">${esc(card.front)}</p>
      <div class="study-answer" hidden><hr><span class="study-label">ANSWER</span><p class="study-answer-text">${esc(card.back)}</p>${card.note ? `<small>${esc(card.note)}</small>` : ""}</div>
    </article>`;
    actions.innerHTML = `<button class="study-show" id="show">Show answer</button>`;
    hint.textContent = "Tap space or the card to flip it";
    root.querySelector("#show").onclick = flip;
    attachDrag(stage.querySelector("#card"));
    counts();
  }

  function flip() {
    if (flipped || busy) return;
    flipped = true;
    stage.querySelector(".study-answer").hidden = false;
    stage.querySelector("#card").classList.add("is-flipped");
    actions.innerHTML = `
      <button class="rate rate-again" data-rate="again">Again<small>&lt; 1m</small></button>
      <button class="rate rate-hard" data-rate="hard">Hard<small>&lt; 6m</small></button>
      <button class="rate rate-easy" data-rate="easy">Easy<small>4d</small></button>`;
    actions.querySelectorAll("[data-rate]").forEach((b) => (b.onclick = () => rate(b.dataset.rate)));
    hint.textContent = "Drag the card: left = Again, down = Hard, right = Easy (or press 1 / 2 / 3)";
  }

  // direction a card flies for each rating
  const FLY = { again: [-1.6, 0.1], hard: [0, 1.4], easy: [1.6, 0.1] };

  function rate(kind) {
    if (!flipped || busy) return;
    busy = true;
    const card = queue.shift();
    const el = stage.querySelector("#card");
    const [fx, fy] = FLY[kind];
    root.style.setProperty("--glow", `var(--glow-${kind})`);
    el.style.transition = "transform .35s ease-in, opacity .35s";
    el.style.transform = `translate(${fx * 100}vw, ${fy * 100}vh) rotate(${fx * 25 + (fy ? 8 : 0)}deg)`;
    el.style.opacity = "0";
    actions.querySelectorAll("button").forEach((b) => (b.disabled = true));

    if (kind === "easy") { done++; easyCount++; }
    else queue.splice(Math.min(REINSERT[kind], queue.length), 0, card); // comes back later
    if (card.real) apiClient("/ratings", { method: "POST", body: JSON.stringify({ card_id: card.id, rating: RATING_MAP[kind] }) }).catch(() => {});

    setTimeout(show, 330);
  }

  function attachDrag(el) {
    let sx = 0, sy = 0, drag = false, moved = false;
    const pick = (dx, dy) => {
      if (Math.abs(dx) < THRESHOLD && dy < THRESHOLD) return null;
      return dy > THRESHOLD && dy > Math.abs(dx) ? "hard" : dx > THRESHOLD ? "easy" : dx < -THRESHOLD ? "again" : null;
    };
    el.addEventListener("pointerdown", (e) => { if (busy) return; drag = true; moved = false; sx = e.clientX; sy = e.clientY; el.setPointerCapture(e.pointerId); });
    el.addEventListener("pointermove", (e) => {
      if (!drag || !flipped) return;
      const dx = e.clientX - sx, dy = Math.max(0, e.clientY - sy);
      if (Math.abs(dx) + dy > 6) moved = true;
      el.style.transition = "none";
      el.style.transform = `translate(${dx}px, ${dy}px) rotate(${dx / 14}deg)`;
      const choice = pick(dx, dy);
      root.style.setProperty("--glow", choice ? `var(--glow-${choice})` : "transparent");
      actions.querySelectorAll("[data-rate]").forEach((b) => b.classList.toggle("is-active", b.dataset.rate === choice));
    });
    const end = (e) => {
      if (!drag) return; drag = false;
      const dx = e.clientX - sx, dy = Math.max(0, e.clientY - sy);
      const choice = flipped && moved ? pick(dx, dy) : null;
      if (choice) return rate(choice);
      el.style.transition = "transform .25s ease";
      el.style.transform = "";
      root.style.setProperty("--glow", "transparent");
      actions.querySelectorAll("[data-rate]").forEach((b) => b.classList.remove("is-active"));
      if (!moved) flip(); // simple tap flips the card
    };
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
  }

  function onKey(e) {
    if (!page.isConnected) return document.removeEventListener("keydown", onKey);
    if (e.target.matches("input,textarea,select")) return;
    if (e.code === "Space") { e.preventDefault(); flip(); }
    else if (flipped && e.key === "1") rate("again");
    else if (flipped && e.key === "2") rate("hard");
    else if (flipped && e.key === "3") rate("easy");
  }
  if (activeKeyHandler) document.removeEventListener("keydown", activeKeyHandler);
  activeKeyHandler = onKey;
  document.addEventListener("keydown", onKey);
  root.querySelector(".study-back").addEventListener("click", () => { // back to the deck list
    history.pushState({}, "", "/study");
    renderStudy(page);
  });

  async function finish() {
    stage.innerHTML = `<article class="study-card study-finished"><h2>🎉 Session complete</h2><p>You learned ${easyCount} ${easyCount === 1 ? "card" : "cards"}.</p></article>`;
    actions.innerHTML = `<a class="button button--primary" href="/progress" data-link>See progress</a>`;
    hint.textContent = "";
    if (easyCount) { // adds today's cards to the Progress calendar
      try { await recordActivity({ id: crypto.randomUUID(), date: today(), count: easyCount }); } catch { hint.textContent = "Could not save to your activity calendar."; }
    }
  }

  show();
}
