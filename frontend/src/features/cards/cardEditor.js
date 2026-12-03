import { apiClient } from "../../services/apiClient.js";
import { renderDecks } from "../decks/decks.js";

const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[character]);
const NEW_DECK = "__new_deck__";

export async function renderCardEditor(page, cardId = null) {
  const initialDeckId = new URLSearchParams(location.search).get("deck");
  page.innerHTML = `<section class="card-editor-page"><p role="status">Loading card editor…</p></section>`;
  try {
    const [decks, students, card] = await Promise.all([
      apiClient("/decks"),
      apiClient("/students"),
      cardId ? apiClient(`/cards/${encodeURIComponent(cardId)}`) : Promise.resolve(null),
    ]);
    if (!page.isConnected) return;
    if (cardId && !card) throw new Error("Card not found.");

    const selectedDeckId = card?.deck_id || (decks.some((deck) => deck.id === initialDeckId) ? initialDeckId : decks.find((deck) => deck.deck_name === "Physics")?.id || decks[0]?.id);
    page.innerHTML = `<section class="card-editor-page">
      <header class="card-editor-head">
        <div class="card-editor-title"><a class="card-editor-back" href="/decks" data-link aria-label="Back to My Decks">←</a><div><p class="card-editor-eyebrow">YOUR LIBRARY</p><h1>${cardId ? "Update card" : "Add card"}</h1></div></div>
        <div class="card-editor-head-actions"><p>Changes are saved to your library</p><div class="card-editor-menu-wrap">
          <button class="card-editor-menu-trigger" id="card-menu-trigger" type="button" aria-label="Card actions" aria-haspopup="menu" aria-expanded="false">⋮</button>
          <div class="card-editor-menu" id="card-menu" role="menu" hidden>
            <button type="button" role="menuitem" data-menu-action="copy">Copy</button>
            <button type="button" role="menuitem" data-menu-action="paste">Paste</button>
            <button type="button" role="menuitem" data-menu-action="clipboard">Clipboard</button>
            ${cardId ? `<button class="card-editor-menu-delete" type="button" role="menuitem" data-menu-action="delete">Delete</button>` : ""}
          </div>
        </div></div>
      </header>
      <form class="card-editor-form" id="card-editor-form">
        <div class="card-editor-settings">
          <label class="card-editor-select-row" for="card-type"><span>Type</span><select id="card-type" aria-label="Card type"><option value="basic">Basic</option></select></label>
          <label class="card-editor-select-row" for="card-deck"><span>Deck</span><select id="card-deck" required aria-label="Choose a deck">
            ${decks.map((deck) => `<option value="${esc(deck.id)}" ${deck.id === selectedDeckId ? "selected" : ""}>${esc(deck.deck_name)}</option>`).join("")}
            <option value="${NEW_DECK}" ${!selectedDeckId ? "selected" : ""}>＋ Create a new deck</option>
          </select></label>
        </div>
        <div class="new-deck-fields" id="new-deck-fields" ${selectedDeckId ? "hidden" : ""}>
          <label for="new-deck-name">New deck name<input id="new-deck-name" name="deck_name" maxlength="160" placeholder="e.g. Biology — cell structure" ${selectedDeckId ? "" : "required"}></label>
          <label for="new-deck-description">Description <span>(optional)</span><input id="new-deck-description" name="description" maxlength="10000" placeholder="What are you studying?"></label>
        </div>
        <div class="card-editor-fields">
          <label class="card-editor-field" for="card-front"><span class="card-editor-field-heading"><strong>Front</strong><small id="front-count">0 / 20000</small></span>
            <textarea id="card-front" name="front" rows="1" maxlength="20000" placeholder="Write a question or prompt…" required>${esc(card?.front || "")}</textarea>
          </label>
          <label class="card-editor-field" for="card-back"><span class="card-editor-field-heading"><strong>Back</strong><small id="back-count">0 / 20000</small></span>
            <textarea id="card-back" name="back" rows="1" maxlength="20000" placeholder="Write the answer…" required>${esc(card?.back || "")}</textarea>
          </label>
        </div>
        <footer class="card-editor-footer"><a href="/decks" data-link class="card-editor-cancel">Cancel</a><p class="card-editor-status" id="card-editor-status" role="status" aria-live="polite"></p><button type="submit" class="button button--primary" id="card-save">${cardId ? "Save changes" : "Save card"}</button></footer>
      </form>
    </section>`;

    const form = page.querySelector("#card-editor-form");
    const deckSelect = page.querySelector("#card-deck");
    const newDeckFields = page.querySelector("#new-deck-fields");
    const newDeckName = page.querySelector("#new-deck-name");
    const newDeckDescription = page.querySelector("#new-deck-description");
    const front = page.querySelector("#card-front");
    const back = page.querySelector("#card-back");
    const status = page.querySelector("#card-editor-status");
    const saveButton = page.querySelector("#card-save");
    let createdDeckId = null;
    let lastFocusedField = front;

    function toggleNewDeck() {
      const creatingDeck = deckSelect.value === NEW_DECK;
      newDeckFields.hidden = !creatingDeck;
      newDeckName.required = creatingDeck;
    }
    function updateCount(field, output) {
      page.querySelector(output).textContent = `${field.value.length.toLocaleString()} / 20000`;
    }
    deckSelect.addEventListener("change", toggleNewDeck);
    front.addEventListener("focus", () => { lastFocusedField = front; });
    back.addEventListener("focus", () => { lastFocusedField = back; });
    front.addEventListener("input", () => updateCount(front, "#front-count"));
    back.addEventListener("input", () => updateCount(back, "#back-count"));
    updateCount(front, "#front-count");
    updateCount(back, "#back-count");

    async function resolveDeckId() {
      if (deckSelect.value !== NEW_DECK) return deckSelect.value;
      if (createdDeckId) return createdDeckId;
      const name = newDeckName.value.trim();
      if (!name) throw new Error("Enter a name for your new deck.");
      if (!students.length) throw new Error("A student profile is required before creating a deck.");
      const deck = await apiClient("/decks", {
        method: "POST",
        body: JSON.stringify({ student_id: students[0].id, deck_name: name, description: newDeckDescription.value.trim() }),
      });
      createdDeckId = deck.id;
      deckSelect.insertAdjacentHTML("afterbegin", `<option value="${esc(deck.id)}">${esc(deck.deck_name)}</option>`);
      deckSelect.value = deck.id;
      toggleNewDeck();
      return deck.id;
    }

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const frontText = front.value.trim();
      const backText = back.value.trim();
      if (!frontText || !backText) {
        status.textContent = "Add text to both sides of the card.";
        (!frontText ? front : back).focus();
        return;
      }
      saveButton.disabled = true;
      saveButton.textContent = "Saving…";
      status.textContent = "Saving your card…";
      try {
        const deckId = await resolveDeckId();
        const payload = JSON.stringify({ deck_id: deckId, front: frontText, back: backText });
        if (cardId) await apiClient(`/cards/${encodeURIComponent(cardId)}`, { method: "PUT", body: payload });
        else await apiClient("/cards", { method: "POST", body: payload });
        if (!page.isConnected) return;
        history.pushState({}, "", "/decks");
        await renderDecks(page, cardId ? "Changes saved." : "Card saved to your library.");
        window.scrollTo(0, 0);
      } catch (error) {
        status.textContent = error.message || "Could not save this card. Please try again.";
        saveButton.disabled = false;
        saveButton.textContent = cardId ? "Save changes" : "Save card";
      }
    });

    const menu = page.querySelector("#card-menu");
    const menuTrigger = page.querySelector("#card-menu-trigger");
    const activeField = () => lastFocusedField;
    function closeMenu() {
      menu.hidden = true;
      menuTrigger.setAttribute("aria-expanded", "false");
    }
    menuTrigger.addEventListener("click", () => {
      menu.hidden = !menu.hidden;
      menuTrigger.setAttribute("aria-expanded", String(!menu.hidden));
    });
    menu.addEventListener("click", async (event) => {
      const action = event.target.closest("[data-menu-action]")?.dataset.menuAction;
      if (!action) return;
      closeMenu();
      if (action === "delete" && cardId) {
        if (!window.confirm("Delete this card? This can’t be undone.")) return;
        try {
          await apiClient(`/cards/${encodeURIComponent(cardId)}`, { method: "DELETE" });
          history.pushState({}, "", "/decks");
          await renderDecks(page, "Card deleted.");
        } catch (error) {
          status.textContent = error.message || "Could not delete this card.";
        }
        return;
      }
      try {
        if (action === "copy") {
          await navigator.clipboard.writeText(`${front.value}\t${back.value}`);
          status.textContent = "Card copied to clipboard.";
        } else {
          const text = await navigator.clipboard.readText();
          if (action === "paste") {
            const field = activeField();
            const start = field.selectionStart;
            const end = field.selectionEnd;
            field.setRangeText(text, start, end, "end");
            field.dispatchEvent(new Event("input", { bubbles: true }));
            status.textContent = "Pasted into the selected field.";
          } else {
            const [frontText = "", backText = ""] = text.includes("\t") ? text.split("\t", 2) : text.split(/\r?\n/, 2);
            front.value = frontText;
            back.value = backText;
            front.dispatchEvent(new Event("input", { bubbles: true }));
            back.dispatchEvent(new Event("input", { bubbles: true }));
            status.textContent = "Card fields filled from clipboard.";
          }
        }
      } catch {
        status.textContent = "Clipboard access isn’t available. You can still type into the fields.";
      }
    });
    page.addEventListener("click", (event) => {
      if (!event.target.closest(".card-editor-menu-wrap")) closeMenu();
    });
    page.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeMenu();
    });
    toggleNewDeck();
  } catch (error) {
    if (!page.isConnected) return;
    page.innerHTML = `<section class="card-editor-page"><header class="card-editor-head"><div class="card-editor-title"><a class="card-editor-back" href="/decks" data-link aria-label="Back to My Decks">←</a><h1>${cardId ? "Update card" : "Add card"}</h1></div></header><div class="panel" role="alert"><h2>Couldn’t open the card editor</h2><p>${esc(error.message || "Please try again.")}</p><a href="/decks" data-link>Back to My Decks</a></div></section>`;
  }
}
