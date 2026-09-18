import { apiClient } from "../../../services/apiClient.js";

export const groupsApi = {
  list: async () => {
    const groups = await apiClient("/groups");
    return groups.map((group) => ({
      ...group,
      memberCount: group.member_count,
      sharedDeckCount: group.shared_deck_count,
    }));
  },
  join: (code) => apiClient("/groups/join", { method: "POST", body: JSON.stringify({ code }) }),
  create: (payload) => apiClient("/groups", { method: "POST", body: JSON.stringify(payload) }),
};
