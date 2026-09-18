import { getActivity, recordActivity, summarize, renderCalendar, fullDate } from "./activity.js";

export async function renderProgress(page) {
  page.innerHTML = `<section class="progress-page"><header class="progress-header"><div><span class="eyebrow">YOUR LEARNING JOURNEY</span><h1>Learning statistics</h1><p>A little progress, every day. Watch your knowledge grow.</p></div><a class="button button--primary" href="/dashboard" data-link>Keep learning</a></header><p role="status">Loading your learning activity…</p></section>`;
  let activity;
  try { activity = await getActivity(); }
  catch { page.querySelector('[role="status"]').innerHTML = 'Could not load your activity. <button class="button" type="button">Try again</button>'; page.querySelector('[role="status"] button').onclick = () => renderProgress(page); return; }
  if (!page.isConnected) return;
  let year = Number(activity.today.slice(0, 4));
  const section = page.querySelector(".progress-page");
  section.querySelector('[role="status"]').remove();
  section.insertAdjacentHTML("beforeend", `<div class="stat-cards"></div>
    <section class="learning-calendar" aria-labelledby="calendar-title"><div class="calendar-heading"><div><h2 id="calendar-title">Your learning activity</h2><p id="year-summary"></p></div><label class="year-picker">Year <select aria-label="Activity year"></select></label></div><div id="year-calendar"></div><p class="calendar-hint">One square, one day. Darker squares mean more cards learned. Hover or select a day for details.</p></section>
    <div class="progress-bottom"><section class="day-details"><span class="eyebrow">A DAY AT A TIME</span><h2 id="selected-date"></h2><p class="selected-count" id="selected-count" role="status"></p><p id="selected-message"></p><div class="today-goal"><label for="cards-goal">Today’s goal <strong id="goal-label"></strong></label><progress id="cards-goal" max="20" value="0"></progress><p>Aim for 20 cards a day to build a steady habit.</p></div></section>
    <section class="log-study"><h2>Log cards learned</h2><p>Studied offline? Add the cards you reviewed to your calendar.</p><form id="log-study-form"><div class="log-fields"><label>Study date<input type="date" name="date" min="2000-01-01" max="${activity.today}" value="${activity.today}" required></label><label>Cards learned<input type="number" name="count" min="1" max="10000" step="1" placeholder="e.g. 25" required></label></div><button class="button button--primary" type="submit">Save study activity</button><p id="save-status" role="status"></p></form></section></div>`);
  const select = section.querySelector("select");
  function fillYears() {
    const first = Math.min(Number(activity.today.slice(0, 4)), ...Object.keys(activity.days).map(key => Number(key.slice(0, 4))));
    select.innerHTML = Array.from({ length: Number(activity.today.slice(0, 4)) - first + 1 }, (_, i) => { const value = Number(activity.today.slice(0, 4)) - i; return `<option value="${value}" ${value === year ? "selected" : ""}>${value}</option>`; }).join("");
  }
  function showDay(date, count) {
    section.querySelector("#selected-date").textContent = fullDate(date);
    section.querySelector("#selected-count").textContent = `${count.toLocaleString()} ${count === 1 ? "card" : "cards"} learned`;
    section.querySelector("#selected-message").textContent = count ? "Every review is a step forward. Keep it going." : "No study activity recorded for this day yet.";
  }
  function draw() {
    const stats = summarize(activity.days, activity.today, year);
    section.querySelector(".stat-cards").innerHTML = [["Cards learned", stats.total.toLocaleString(), `in ${year}`], ["Active days", stats.active, `in ${year}`], ["Current streak", stats.streak, "consecutive days"], ["Longest streak", stats.best, `days in ${year}`]].map(([label, value, hint]) => `<article class="stat-card"><span>${label}</span><strong>${value}</strong><small>${hint}</small></article>`).join("");
    section.querySelector("#year-summary").textContent = `${stats.total.toLocaleString()} cards learned in ${year}`;
    renderCalendar(section.querySelector("#year-calendar"), activity.days, { today: activity.today, year, onSelect: showDay });
    showDay(year === Number(activity.today.slice(0, 4)) ? activity.today : `${year}-12-31`, activity.days[year === Number(activity.today.slice(0, 4)) ? activity.today : `${year}-12-31`] || 0);
    section.querySelector("#cards-goal").value = Math.min(stats.today, 20);
    section.querySelector("#goal-label").textContent = `${stats.today} / 20 cards`;
  }
  fillYears(); draw();
  select.addEventListener("change", () => { year = Number(select.value); draw(); });
  const form = section.querySelector("form");
  let pending = null;
  form.addEventListener("input", () => { pending = null; });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(form), button = form.querySelector("button"), status = form.querySelector('[role="status"]');
    pending ??= { id: crypto.randomUUID(), date: data.get("date"), count: Number(data.get("count")) };
    const submitted = pending;
    for (const input of form.querySelectorAll("input")) input.disabled = true;
    button.disabled = true; status.textContent = "Saving…";
    try {
      activity = await recordActivity(submitted);
      year = Number(submitted.date.slice(0, 4)); fillYears(); draw(); showDay(submitted.date, activity.days[submitted.date]);
      status.textContent = `${submitted.count} cards added to ${fullDate(submitted.date)}.`;
      pending = null; form.elements.count.value = "";
    } catch (error) { status.textContent = error.message; }
    finally { button.disabled = false; for (const input of form.querySelectorAll("input")) input.disabled = false; }
  });
}
