import { apiClient } from "../../services/apiClient.js";

export const getActivity = () => apiClient("/study");
export const recordActivity = (event) => apiClient("/study", { method: "POST", body: JSON.stringify(event) });
export const dayKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
export const parseDay = (key) => new Date(`${key}T12:00:00`);
export const fullDate = (key) => parseDay(key).toLocaleDateString("en", { month: "long", day: "numeric", year: "numeric" });
export const level = (count) => count >= 50 ? 4 : count >= 25 ? 3 : count >= 10 ? 2 : count > 0 ? 1 : 0;

export function summarize(days, today, year = Number(today.slice(0, 4))) {
  const entries = Object.entries(days).filter(([date]) => date.startsWith(`${year}-`) && date <= today);
  let best = 0, running = 0;
  const cursor = new Date(year, 0, 1, 12);
  while (cursor.getFullYear() === year && dayKey(cursor) <= today) {
    running = days[dayKey(cursor)] > 0 ? running + 1 : 0;
    best = Math.max(best, running);
    cursor.setDate(cursor.getDate() + 1);
  }
  let streak = 0;
  const end = parseDay(today);
  if (!days[today]) end.setDate(end.getDate() - 1);
  while (days[dayKey(end)] > 0) { streak++; end.setDate(end.getDate() - 1); }
  return { total: entries.reduce((sum, [, count]) => sum + count, 0), active: entries.filter(([, n]) => n > 0).length, best, streak, today: days[today] || 0 };
}

export function legend() {
  return `<div class="heatmap-legend"><span>Less</span>${[0, 1, 2, 3, 4].map((value) => `<span class="heat-cell heat-${value}" title="${["0", "1–9", "10–24", "25–49", "50+"][value]} cards"></span>`).join("")}<span>More</span></div>`;
}

export function renderCalendar(container, days, { today, year, weeks, onSelect = () => {} }) {
  const first = weeks ? parseDay(today) : new Date(year, 0, 1, 12);
  if (weeks) first.setDate(first.getDate() - first.getDay() - (weeks - 1) * 7);
  const last = weeks ? parseDay(today) : new Date(year, 11, 31, 12);
  const start = new Date(first); start.setDate(start.getDate() - start.getDay());
  const cursor = new Date(start);
  const cells = [], months = [];
  let index = 0, previousMonth = -1;
  while (cursor <= last) {
    const key = dayKey(cursor), column = Math.floor(index / 7) + 2, row = cursor.getDay() + 2;
    if (cursor >= first) {
      const count = Number(days[key] || 0), future = key > today;
      if (cursor.getMonth() !== previousMonth) {
        months.push(`<span class="heat-month" style="grid-column:${column};grid-row:1">${cursor.toLocaleDateString("en", { month: "short" })}</span>`);
        previousMonth = cursor.getMonth();
      }
      cells.push(`<button type="button" class="heat-cell heat-${level(count)}${future ? " heat-future" : ""}" style="grid-column:${column};grid-row:${row}" data-day="${key}" aria-label="${count} cards learned on ${fullDate(key)}${future ? ", future date" : ""}" title="${count} cards · ${fullDate(key)}" tabindex="${key === today || (year < Number(today.slice(0, 4)) && key.endsWith("12-31")) ? 0 : -1}" ${future ? "disabled" : ""}></button>`);
    }
    cursor.setDate(cursor.getDate() + 1); index++;
  }
  container.innerHTML = `<div class="heatmap-scroll" tabindex="0" aria-label="Learning activity calendar; scroll horizontally to see all months"><div class="heatmap-grid" style="--weeks:${Math.ceil(index / 7)}">${months.join("")}${[["Mon", 3], ["Wed", 5], ["Fri", 7]].map(([day, row]) => `<span class="heat-weekday" style="grid-row:${row};grid-column:1">${day}</span>`).join("")}${cells.join("")}</div></div>${legend()}`;
  const choose = (button) => {
    container.querySelectorAll("button[data-day]").forEach((cell) => { cell.tabIndex = -1; cell.setAttribute("aria-pressed", "false"); });
    button.tabIndex = 0; button.setAttribute("aria-pressed", "true");
    onSelect(button.dataset.day, Number(days[button.dataset.day] || 0));
  };
  container.querySelectorAll("button[data-day]").forEach((button) => {
    button.addEventListener("click", () => choose(button));
    button.addEventListener("focus", () => choose(button));
    button.addEventListener("keydown", (event) => {
      const offsets = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 };
      if (!(event.key in offsets)) return;
      event.preventDefault();
      const target = parseDay(button.dataset.day); target.setDate(target.getDate() + offsets[event.key]);
      container.querySelector(`button[data-day="${dayKey(target)}"]:not(:disabled)`)?.focus();
    });
  });
  if (weeks) container.querySelector(".heatmap-scroll").scrollLeft = container.querySelector(".heatmap-scroll").scrollWidth;
}
