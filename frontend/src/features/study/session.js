// Pure study-session logic (no DOM, no network) so it is easy to test.
//
// A card is rated with one of three actions:
//   again -> comes back after 3 more cards
//   hard  -> comes back after 6 more cards
//   easy  -> leaves the session (done)
// The session is finished when the queue is empty.

export const REINSERT_AFTER = { again: 3, hard: 6 };
export const ACTIONS = ["again", "hard", "easy"];

function shuffle(items) {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export function createSession(cards, { randomize = true } = {}) {
  const ordered = randomize ? shuffle(cards) : [...cards];
  return {
    queue: ordered.map((card) => ({ card, seen: false })),
    total: cards.length,
    done: 0,
    history: [], // snapshots, so Undo can step back
  };
}

export const currentItem = (session) => session.queue[0] ?? null;
export const isFinished = (session) => session.queue.length === 0;

export function counts(session) {
  return {
    new: session.queue.filter((item) => !item.seen).length,
    learning: session.queue.filter((item) => item.seen).length,
    done: session.done,
    total: session.total,
  };
}

export function rate(session, action) {
  if (!ACTIONS.includes(action)) throw new Error(`Unknown rating: ${action}`);
  if (isFinished(session)) return null;
  session.history.push({ queue: session.queue.slice(), done: session.done });
  const [item] = session.queue.splice(0, 1);
  if (action === "easy") {
    session.done += 1;
  } else {
    const position = Math.min(REINSERT_AFTER[action], session.queue.length);
    session.queue.splice(position, 0, { ...item, seen: true });
  }
  return item.card;
}

export function undo(session) {
  const snapshot = session.history.pop();
  if (!snapshot) return false;
  session.queue = snapshot.queue;
  session.done = snapshot.done;
  return true;
}

// "Physics::electricity" -> folder tree. A folder includes every deck below it.
export function buildFolderTree(decks, cardCounts) {
  const root = { name: "", path: "", children: new Map(), deckIds: [], cardCount: 0 };
  for (const deck of decks) {
    const parts = deck.deck_name.split("::").map((part) => part.trim()).filter(Boolean);
    let node = root;
    let path = "";
    for (const part of parts) {
      path = path ? `${path}::${part}` : part;
      if (!node.children.has(part)) node.children.set(part, { name: part, path, children: new Map(), deckIds: [], cardCount: 0 });
      node = node.children.get(part);
      node.deckIds.push(deck.id);
      node.cardCount += cardCounts[deck.id] ?? 0;
    }
  }
  return root;
}