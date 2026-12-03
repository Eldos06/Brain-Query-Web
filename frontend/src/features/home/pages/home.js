import { getActivity, recordActivity, summarize, renderCalendar, fullDate } from "../../progress/activity.js";
import { apiClient } from "../../../services/apiClient.js";
const studyCards = [100, 70, 30];

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

export function renderHome(page) {
  let attachment = null;
  page.innerHTML = `<div class="home-page">
    <header class="home-toolbar">
      <button class="flash-live" data-dialog="live">Flash Live</button>
      <button class="round-button" aria-label="Notifications" data-dialog="notifications"><img class="icon" src="/images/figma/bell.svg" width="24" height="24" alt=""></button>
      <button class="account-button" aria-label="Your profile" data-dialog="profile"><img class="avatar" src="/images/figma/account-avatar.png" width="37" height="37" alt=""><img class="chevron-icon" src="/images/figma/chevron-down.svg" width="17" height="9" alt=""></button>
    </header>
    <div class="home-workspace">
      <section class="learning-area" aria-labelledby="home-title">
        <h1 id="home-title">Home</h1>
        <div class="hero-art"><div class="hero-heading"><span>What shall we</span><strong>Learn ?</strong></div><img class="book-art" src="/images/figma/book.png" width="295" height="295" alt="An open book with a pink ribbon"></div>
        <div class="composer-area">
          <div class="upload-actions"><button id="upload-action"><img class="icon" src="/images/figma/upload.svg" width="24" height="24" alt="">Upload</button><button id="photo-action"><img class="icon" src="/images/figma/camera.svg" width="24" height="24" alt="">Photo</button></div>
          <input id="upload-input" type="file" accept=".pdf,.txt,.md,image/*" hidden>
          <input id="photo-input" type="file" accept="image/*" hidden>
          <form class="study-composer" id="study-composer">
            <div class="grok-thread" id="grok-thread" hidden>
              <div class="grok-thread-heading"><span>AI chat</span><button type="button" class="grok-clear" id="grok-clear">New chat</button></div>
              <div class="grok-messages" id="grok-messages" role="log" aria-live="polite" aria-relevant="additions"></div>
            </div>
            <textarea id="grok-input" aria-label="Ask AI or say what you want to study" placeholder="I want to study..." maxlength="4000"></textarea>
            <div id="attachment-slot"></div>
            <div class="composer-footer"><button type="button" class="add-source" aria-label="Add source"><img class="icon" src="/images/figma/plus.svg" width="24" height="24" alt=""></button><span id="generate-slot"></span></div>
            <p class="grok-status" id="grok-status" role="status"></p>
          </form>
        </div>
      </section>
      <aside class="progress-area" aria-label="Your learning progress">
        <section class="activity-panel" aria-label="Study activity over the past 15 weeks"><p role="status">Loading learning activity…</p></section>
        <h2>My Progress Reminders</h2>
        <section class="streak-panel"><div class="streak-heading"><span class="flame" aria-hidden="true">🔥</span><div><h3 id="home-streak">Your study streak</h3><p>A little learning, every day.</p></div></div><label for="daily-goal" id="home-goal-label">DAILY GOAL · 20 CARDS</label><progress id="daily-goal" value="0" max="20">0 of 20 cards</progress></section>
      </aside>
    </div>
    <section class="recent-progress" aria-label="Continue studying">${studyCards.map((value) => `<button class="mini-deck" data-dialog="study"><span class="progress-ring" style="--progress:${value}%"><b>${value}%</b></span><span class="mini-deck-copy"><strong>Computer Architecture</strong><small>What different between GPU and CPU</small></span></button>`).join("")}</section>
    <section class="friends-section"><h2>Deck your friends studied recently</h2><div class="friend-decks">${[1, 2, 3].map(() => `<button class="friend-deck" data-dialog="study"><strong>Computer Architecture</strong><span>43 cards</span><span class="deck-author"><img class="avatar" src="/images/figma/friend-avatar.png" width="33" height="33" alt="">Zhasmina Oralbekova</span></button>`).join("")}</div></section>
    <div id="home-dialog"></div>
  </div>`;

  async function refreshActivity() {
    const panel = page.querySelector(".activity-panel");
    try {
      const data = await getActivity();
      if (!page.isConnected) return;
      const stats = summarize(data.days, data.today);
      panel.innerHTML = '<div class="home-calendar"></div><p class="home-calendar-detail" role="status">Select a day to see cards learned.</p><div class="activity-stats"></div><a class="activity-link" href="/progress" data-link>View learning statistics →</a>';
      renderCalendar(panel.querySelector(".home-calendar"), data.days, { today: data.today, weeks: 15, onSelect: (date, count) => { panel.querySelector(".home-calendar-detail").textContent = `${fullDate(date)}: ${count} cards learned`; } });
      panel.querySelector(".activity-stats").innerHTML = `<span>Today: <b>${stats.today} cards</b></span><span>Active days: <b>${stats.active}</b></span><span>Longest streak: <b>${stats.best} days</b></span><span>Current streak: <b>${stats.streak} days</b></span>`;
      page.querySelector("#home-streak").textContent = `${stats.streak} Day${stats.streak === 1 ? "" : "s"} Streak`;
      page.querySelector("#home-goal-label").textContent = `DAILY GOAL (${stats.today}/20 CARDS)`;
      page.querySelector("#daily-goal").value = Math.min(stats.today, 20);
    } catch { panel.innerHTML = '<p role="status">Could not load learning activity.</p><a href="/progress" data-link>Open learning statistics</a>'; }
  }
  refreshActivity();
  const upload = page.querySelector("#upload-input");
  const photo = page.querySelector("#photo-input");
  const notes = page.querySelector("#grok-input");
  const attachmentSlot = page.querySelector("#attachment-slot");
  const generateSlot = page.querySelector("#generate-slot");
  const dialogSlot = page.querySelector("#home-dialog");
  const learningArea = page.querySelector(".learning-area");
  const thread = page.querySelector("#grok-thread");
  const chatMessages = page.querySelector("#grok-messages");
  const chatStatus = page.querySelector("#grok-status");
  const clearButton = page.querySelector("#grok-clear");
  const composerForm = page.querySelector("#study-composer");
  let conversation = [];
  let waiting = false;

  function drawConversation() {
    chatMessages.replaceChildren();
    const hasChat = conversation.length > 0 || waiting;
    thread.hidden = !hasChat;
    learningArea.classList.toggle("has-chat", hasChat);
    for (const message of conversation) {
      const bubble = document.createElement("p");
      bubble.className = `grok-message grok-message--${message.role === "user" ? "user" : "assistant"}`;
      bubble.textContent = message.text;
      chatMessages.append(bubble);
    }
    if (waiting) {
      const typing = document.createElement("p");
      typing.className = "grok-message grok-message--assistant grok-typing";
      typing.textContent = "AI is thinking…";
      chatMessages.append(typing);
    }
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }
  drawConversation();

  clearButton.addEventListener("click", () => {
    if (waiting) return;
    conversation = [];
    chatStatus.textContent = "";
    drawConversation();
    updateComposer();
    notes.focus();
  });

  async function sendGrokMessage(text) {
    if (!text || waiting) return;
    conversation.push({ role: "user", text });
    const sentConversation = conversation.slice(-11);
    if (sentConversation[0]?.role === "assistant") sentConversation.shift();
    notes.value = "";
    waiting = true;
    chatStatus.textContent = "";
    drawConversation();
    updateComposer();
    try {
      const result = await apiClient("/chat", { method: "POST", body: JSON.stringify({ messages: sentConversation }) });
      conversation.push({ role: "assistant", text: result.reply });
      conversation = conversation.slice(-12);
      chatStatus.textContent = "You can ask a follow-up or start a new chat.";
    } catch (error) {
      conversation.pop();
      notes.value = text;
      chatStatus.textContent = error.message || "Could not reach the AI. Please try again.";
    } finally {
      waiting = false;
      drawConversation();
      updateComposer();
      notes.focus();
    }
  }

  notes.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      composerForm.requestSubmit();
    }
  });

  function updateComposer() {
    attachmentSlot.innerHTML = attachment ? `<div class="attached-file"><span>${escapeHtml(attachment.name)}</span><button type="button" aria-label="Remove attachment">×</button></div>` : "";
    generateSlot.innerHTML = attachment
      ? '<button type="submit" class="generate-button">Generate cards <span>↗</span></button>'
      : notes.value.trim() ? '<button type="submit" class="generate-button" ${waiting ? "disabled" : ""}>Ask AI <span>↗</span></button>' : "";
    attachmentSlot.querySelector("button")?.addEventListener("click", () => { attachment = null; upload.value = ""; photo.value = ""; updateComposer(); });
  }

  page.querySelector("#upload-action").addEventListener("click", () => upload.click());
  page.querySelector("#photo-action").addEventListener("click", () => photo.click());
  page.querySelector(".add-source").addEventListener("click", () => upload.click());
  for (const input of [upload, photo]) input.addEventListener("change", () => { attachment = input.files?.[0] ?? null; updateComposer(); });
  notes.addEventListener("input", updateComposer);
  page.querySelector("#study-composer").addEventListener("submit", (event) => {
    event.preventDefault();
    if (attachment) {
      openDialog("generate");
      return;
    }
    sendGrokMessage(notes.value.trim());
  });
  page.querySelectorAll("[data-dialog]").forEach((button) => button.addEventListener("click", () => openDialog(button.dataset.dialog)));

  function closeDialog() { dialogSlot.innerHTML = ""; }
  function openDialog(kind) {
    const titles = { live: "Join Flash Live", notifications: "You're all caught up", profile: "Your profile", generate: "Your study source is ready", study: "Computer Architecture" };
    const bodies = {
      live: `<form id="live-form"><p>Study together. Enter the invitation code from your host.</p><input aria-label="Invitation code" placeholder="Enter invitation code" required><button class="home-primary">Join session</button></form>`,
      notifications: "<p>No new notifications. Your next study session is waiting for you.</p>",
      profile: '<p>Dinmukhamed</p><span class="profile-badge">Premium Student</span>',
      generate: `<p>${attachment ? `Source: ${escapeHtml(attachment.name)}` : escapeHtml(notes.value)}</p><p class="preview-note">Frontend preview: AI generation will be available when the backend is connected.</p>`,
      study: '<span class="preview-note">SAMPLE CARD · 1 / 43</span><div class="sample-card"><small>QUESTION</small><p>What is the difference between a CPU and a GPU?</p></div><button class="home-primary" id="reveal-answer">Reveal answer</button><button class="home-primary" id="mark-learned" hidden>Mark as learned</button>',
    };
    dialogSlot.innerHTML = `<div class="home-modal-backdrop"><section class="home-modal" role="dialog" aria-modal="true" aria-labelledby="dialog-title"><button class="modal-close" aria-label="Close dialog">×</button><h2 id="dialog-title">${titles[kind]}</h2>${bodies[kind]}<p id="dialog-notice" role="status" class="preview-note"></p></section></div>`;
    dialogSlot.querySelector(".modal-close").focus();
    dialogSlot.querySelector(".modal-close").addEventListener("click", closeDialog);
    dialogSlot.querySelector(".home-modal-backdrop").addEventListener("click", (event) => { if (event.target.classList.contains("home-modal-backdrop")) closeDialog(); });
    if (kind === "live") dialogSlot.querySelector("#live-form").addEventListener("submit", (event) => { event.preventDefault(); dialogSlot.querySelector("#dialog-notice").textContent = "This is a frontend preview. Live sessions will be available when the backend is connected."; });
    if (kind === "study") {
      let answer = false;
      const learnedButton = dialogSlot.querySelector("#mark-learned");
      const eventId = crypto.randomUUID();
      learnedButton.addEventListener("click", async () => {
        learnedButton.disabled = true;
        try {
          const data = await getActivity();
          await recordActivity({ id: eventId, date: data.today, count: 1 });
          learnedButton.textContent = "Saved to your progress";
          refreshActivity();
        } catch {
          learnedButton.disabled = false;
          learnedButton.textContent = "Try saving again";
        }
      });
      dialogSlot.querySelector("#reveal-answer").addEventListener("click", (event) => {
        answer = !answer;
        dialogSlot.querySelector("#mark-learned").hidden = !answer;
        dialogSlot.querySelector(".sample-card small").textContent = answer ? "ANSWER" : "QUESTION";
        dialogSlot.querySelector(".sample-card p").textContent = answer ? "A CPU handles general-purpose tasks; a GPU processes many similar calculations in parallel." : "What is the difference between a CPU and a GPU?";
        event.target.textContent = answer ? "Show question" : "Reveal answer";
      });
    }
  }
  page.addEventListener("keydown", (event) => { if (event.key === "Escape") closeDialog(); });
}
