// Engagement / habit logic: XP, levels, daily goal, streaks (with freezes),
// combos and achievements. Pure functions + localStorage, no DOM and no server.
// Every function takes the state object explicitly, so it is easy to unit test.

const KEY = "bq.engagement.v1";

export const XP = { again: 2, hard: 5, easy: 10 };
export const SESSION_BONUS = 25;
export const GOAL_BONUS = 30;
export const COMBO_BONUS_CAP = 5;
export const GOAL_OPTIONS = [10, 20, 50];
export const MAX_FREEZES = 2;

// ---------- dates ----------
export const localDay = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
export const dayDiff = (later, earlier) =>
  Math.round((Date.parse(`${later}T12:00:00`) - Date.parse(`${earlier}T12:00:00`)) / 86_400_000);
export function lastDays(count, now = new Date()) {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (count - 1 - i), 12);
    return localDay(d);
  });
}

// ---------- state ----------
export function defaultState() {
  return {
    version: 1, xp: 0, cards: 0, reviews: 0, sessions: 0, perfectSessions: 0, bestCombo: 0, goal: 20,
    streak: { current: 0, best: 0, lastDay: null, freezes: 1 },
    days: {},          // "YYYY-MM-DD": { cards, reviews, xp, goalHit }
    achievements: {},  // id -> day unlocked
    prefs: { sound: true },
  };
}

export function loadState(storage = globalThis.localStorage) {
  const base = defaultState();
  try {
    const saved = JSON.parse(storage.getItem(KEY));
    if (!saved || typeof saved !== "object") return base;
    return { ...base, ...saved, streak: { ...base.streak, ...saved.streak }, prefs: { ...base.prefs, ...saved.prefs },
      days: saved.days ?? {}, achievements: saved.achievements ?? {} };
  } catch { return base; }
}

export function saveState(state, storage = globalThis.localStorage) {
  try { storage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode / quota: progress just won't persist */ }
}

export const cloneState = (state) => JSON.parse(JSON.stringify(state));

// ---------- levels ----------
// Level n starts at 40 * (n-1)^2 XP: 0, 40, 160, 360, 640, ...
export function levelInfo(xp) {
  const level = Math.floor(Math.sqrt(xp / 40)) + 1;
  const base = 40 * (level - 1) ** 2, next = 40 * level ** 2;
  return { level, into: xp - base, needed: next - base, percent: Math.round(((xp - base) / (next - base)) * 100) };
}

// ---------- streak ----------
export function streakStatus(state, today = localDay()) {
  const s = state.streak;
  if (!s.lastDay) return { current: 0, studiedToday: false, atRisk: false, lost: 0, freezes: s.freezes };
  const gap = dayDiff(today, s.lastDay);
  if (gap <= 0) return { current: s.current, studiedToday: true, atRisk: false, lost: 0, freezes: s.freezes };
  if (gap === 1) return { current: s.current, studiedToday: false, atRisk: true, lost: 0, freezes: s.freezes };
  if (gap === 2 && s.freezes > 0) return { current: s.current, studiedToday: false, atRisk: true, usesFreeze: true, lost: 0, freezes: s.freezes };
  return { current: 0, studiedToday: false, atRisk: false, lost: s.current, freezes: s.freezes };
}

function advanceStreak(state, today, events) {
  const s = state.streak;
  if (s.lastDay === today) return;
  if (!s.lastDay) s.current = 1;
  else {
    const gap = dayDiff(today, s.lastDay);
    if (gap === 1) s.current += 1;
    else if (gap === 2 && s.freezes > 0) { s.freezes -= 1; s.current += 1; events.push({ type: "freeze-used" }); }
    else s.current = 1;
  }
  s.lastDay = today;
  s.best = Math.max(s.best, s.current);
  if (s.current > 1) events.push({ type: "streak", current: s.current });
  if (s.current % 7 === 0 && s.freezes < MAX_FREEZES) { s.freezes += 1; events.push({ type: "freeze-earned" }); }
}

// ---------- achievements ----------
const goalDays = (s) => Object.values(s.days).filter((d) => d.goalHit).length;
export const ACHIEVEMENTS = [
  { id: "first-card", icon: "🌱", title: "First step", desc: "Learn your first card", test: (s) => s.cards >= 1 },
  { id: "cards-25", icon: "📚", title: "Getting going", desc: "Learn 25 cards", test: (s) => s.cards >= 25 },
  { id: "cards-100", icon: "💯", title: "Century", desc: "Learn 100 cards", test: (s) => s.cards >= 100 },
  { id: "cards-500", icon: "🎓", title: "Scholar", desc: "Learn 500 cards", test: (s) => s.cards >= 500 },
  { id: "cards-1000", icon: "🏛️", title: "Master", desc: "Learn 1,000 cards", test: (s) => s.cards >= 1000 },
  { id: "streak-3", icon: "🔥", title: "On a roll", desc: "3-day streak", test: (s) => s.streak.best >= 3 },
  { id: "streak-7", icon: "🗓️", title: "Full week", desc: "7-day streak", test: (s) => s.streak.best >= 7 },
  { id: "streak-30", icon: "🏆", title: "Unbreakable", desc: "30-day streak", test: (s) => s.streak.best >= 30 },
  { id: "level-5", icon: "⭐", title: "Level 5", desc: "Reach level 5", test: (s) => levelInfo(s.xp).level >= 5 },
  { id: "level-10", icon: "🌟", title: "Level 10", desc: "Reach level 10", test: (s) => levelInfo(s.xp).level >= 10 },
  { id: "combo-10", icon: "⚡", title: "On fire", desc: "10 cards in a row without Again", test: (s) => s.bestCombo >= 10 },
  { id: "combo-25", icon: "🚀", title: "Unstoppable", desc: "25 in a row without Again", test: (s) => s.bestCombo >= 25 },
  { id: "flawless", icon: "💎", title: "Flawless", desc: "Finish a 5+ card session with no Again", test: (s) => s.perfectSessions >= 1 },
  { id: "goal-1", icon: "🎯", title: "Goal getter", desc: "Reach your daily goal", test: (s) => goalDays(s) >= 1 },
  { id: "goal-7", icon: "🧠", title: "Habit builder", desc: "Reach your goal on 7 different days", test: (s) => goalDays(s) >= 7 },
  { id: "sessions-5", icon: "🔁", title: "Regular", desc: "Complete 5 sessions", test: (s) => s.sessions >= 5 },
  { id: "early-bird", icon: "🌅", title: "Early bird", desc: "Study before 8 am", test: (s, c) => c.hour < 8 },
  { id: "night-owl", icon: "🦉", title: "Night owl", desc: "Study after 10 pm", test: (s, c) => c.hour >= 22 },
];

function unlock(state, today, hour, events) {
  for (const a of ACHIEVEMENTS) {
    if (!state.achievements[a.id] && a.test(state, { hour })) {
      state.achievements[a.id] = today;
      events.push({ type: "achievement", achievement: a });
    }
  }
}

// ---------- recording ----------
const dayRecord = (state, today) => (state.days[today] ??= { cards: 0, reviews: 0, xp: 0, goalHit: false });

function addXp(state, today, amount, events) {
  const before = levelInfo(state.xp).level;
  state.xp += amount;
  dayRecord(state, today).xp += amount;
  const after = levelInfo(state.xp).level;
  if (after > before) events.push({ type: "level-up", level: after });
}

/** Call once per card rating. `combo` = consecutive non-Again ratings INCLUDING this one. */
export function recordRating(state, action, { combo = 0, now = new Date() } = {}) {
  const today = localDay(now), events = [];
  advanceStreak(state, today, events);
  const day = dayRecord(state, today);
  const bonus = action === "again" ? 0 : Math.min(Math.max(combo - 1, 0), COMBO_BONUS_CAP);
  const gained = XP[action] + bonus;
  state.reviews += 1; day.reviews += 1;
  if (action === "easy") { state.cards += 1; day.cards += 1; }
  state.bestCombo = Math.max(state.bestCombo, combo);
  addXp(state, today, gained, events);
  if ([5, 10, 25, 50].includes(combo) && action !== "again") events.push({ type: "combo", combo });
  let total = gained;
  if (!day.goalHit && day.cards >= state.goal) {
    day.goalHit = true; total += GOAL_BONUS;
    addXp(state, today, GOAL_BONUS, events);
    events.push({ type: "goal", goal: state.goal, bonus: GOAL_BONUS });
  }
  unlock(state, today, now.getHours(), events);
  return { gained: total, comboBonus: bonus, events };
}

/** Call once when a session is completed. */
export function finishSession(state, { total, again, bestCombo }, now = new Date()) {
  const today = localDay(now), events = [];
  state.sessions += 1;
  if (total >= 5 && again === 0) state.perfectSessions += 1;
  state.bestCombo = Math.max(state.bestCombo, bestCombo);
  addXp(state, today, SESSION_BONUS, events);
  unlock(state, today, now.getHours(), events);
  return { gained: SESSION_BONUS, events };
}

export const todayProgress = (state, today = localDay()) => {
  const day = state.days[today] ?? { cards: 0, xp: 0, goalHit: false };
  return { cards: day.cards, goal: state.goal, percent: Math.min(100, Math.round((day.cards / state.goal) * 100)), hit: day.cards >= state.goal };
};