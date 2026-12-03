import { apiClient } from "../../services/apiClient.js";

const RATING_FOR_ACTION = {
  again: { rating: "HARD", rating_description: "again" },
  hard: { rating: "NORMAL", rating_description: "hard" },
  easy: { rating: "EASY", rating_description: "easy" },
};

export const studyApi = {
  listDecks: () => apiClient("/decks"),
  listCards: () => apiClient("/cards"),
  saveRating: (cardId, action, options = {}) =>
    apiClient("/ratings", { method: "POST", body: JSON.stringify({ card_id: cardId, ...RATING_FOR_ACTION[action] }), ...options }),
  recordStudy: (event, options = {}) => apiClient("/study", { method: "POST", body: JSON.stringify(event), ...options }),
};