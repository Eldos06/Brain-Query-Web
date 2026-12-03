import { apiClient } from "../../services/apiClient.js";

const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[character]);

export async function renderDecks(page, notice = "") {
  page.innerHTML = `<section class="decks-page"><p role="status">Loading your decks…</p></section>`;
  try {
    const [decks, cards] = await Promise.all([apiClient("/decks"), apiClient("/cards")]);
    if (!page.isConnected) return;
    const cardsByDeck = new Map();
    cards.forEach((card) => {
      if (!cardsByDeck.has(card.deck_id)) cardsByDeck.set(card.deck_id, []);
      cardsByDeck.get(card.deck_id).push(card);
    });

    page.innerHTML = `<section class="decks-page">
      <header class="decks-heading">
        <div><p class="decks-eyebrow">YOUR LIBRARY</p><h1>My Decks</h1><p class="decks-subtitle">Create and organize cards for the subjects you’re learning.</p></div>
        <a class="button button--primary decks-create" href="/cards/new" data-link><span aria-hidden="true">＋</span> Create card</a>
      </header>
      ${notice ? `<p class="decks-notice" role="status">${esc(notice)}</p>` : ""}
      ${decks.length ? `<div class="decks-list">${decks.map((deck) => {
        const deckCards = cardsByDeck.get(deck.id) || [];
        return `<article class="deck-library-card">
          <div class="deck-library-heading">
            <div><h2>${esc(deck.deck_name)}</h2><p>${esc(deck.description || "Personal flashcards")}</p></div>
            <div class="deck-library-actions"><span class="deck-count">${deckCards.length} ${deckCards.length === 1 ? "card" : "cards"}</span><a class="button button--primary" href="/cards/new?deck=${encodeURIComponent(deck.id)}" data-link>Add card</a></div>
          </div>
          ${deckCards.length ? `<details class="deck-card-details"><summary>View cards</summary><div class="deck-card-list">${deckCards.map((card) => `<article class="deck-card-row">
              <div class="deck-card-copy"><p><span>FRONT</span>${esc(card.front)}</p><p><span>BACK</span>${esc(card.back)}</p></div>
              <div class="deck-card-actions"><a href="/cards/edit?card=${encodeURIComponent(card.id)}" data-link aria-label="Edit card: ${esc(card.front)}">Edit</a><button type="button" class="deck-card-delete" data-delete-card="${esc(card.id)}" aria-label="Delete card: ${esc(card.front)}">Delete</button></div>
            </article>`).join("")}</div></details>` : `<p class="deck-empty-note">This deck is empty. Add your first card to get started.</p>`}
        </article>`;
      }).join("")}</div>` : `<div class="decks-empty panel"><span class="decks-empty-icon" aria-hidden="true">▤</span><h2>No decks yet</h2><p>Create a card and add it to a new deck to start your library.</p><a class="button button--primary" href="/cards/new" data-link>Create your first card</a></div>`}
    </section>`;

    page.querySelectorAll("[data-delete-card]").forEach((button) => {
      button.addEventListener("click", async () => {
        const cardId = button.dataset.deleteCard;
        if (!window.confirm("Delete this card? This can’t be undone.")) return;
        button.disabled = true;
        try {
          await apiClient(`/cards/${encodeURIComponent(cardId)}`, { method: "DELETE" });
          await renderDecks(page, "Card deleted.");
        } catch (error) {
          button.disabled = false;
          window.alert(error.message || "Could not delete this card.");
        }
      });
    });
  } catch (error) {
    if (!page.isConnected) return;
    page.innerHTML = `<section class="decks-page"><header class="decks-heading"><div><p class="decks-eyebrow">YOUR LIBRARY</p><h1>My Decks</h1></div><a class="button button--primary decks-create" href="/cards/new" data-link>Create card</a></header><div class="panel" role="alert"><h2>Couldn’t load your decks</h2><p>${esc(error.message || "Please try again.")}</p><button class="button" type="button" id="retry-decks">Try again</button></div></section>`;
    page.querySelector("#retry-decks").addEventListener("click", () => renderDecks(page));
  }
}
