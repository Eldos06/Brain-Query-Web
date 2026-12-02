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
        <button type="button" class="gemini-open" id="gemini-open" aria-expanded="true" aria-controls="gemini-chat">Hide Gemini chat</button>
        <section class="gemini-chat" id="gemini-chat" aria-label="Chat with Gemini">
          <div class="gemini-chat-heading"><div><h2>Chat with Gemini</h2><p>Ask a question or talk through a topic.</p></div><button type="button" class="gemini-clear" id="gemini-clear">New chat</button></div>
          <div class="gemini-messages" id="gemini-messages" role="log" aria-live="polite" aria-relevant="additions"></div>
          <form class="gemini-form" id="gemini-form"><label class="sr-only" for="gemini-input">Message Gemini</label><textarea id="gemini-input" rows="2" maxlength="4000" placeholder="Ask Gemini anything about your studies…" required></textarea><button type="submit" class="home-primary">Send</button></form>
          <p class="gemini-status" id="gemini-status" role="status">Your conversation is kept on this page while it is open.</p>
        </section>
        <div class="hero-art"><div class="hero-heading"><span>What shall we</span><strong>Learn ?</strong></div><img class="book-art" src="/images/figma/book.png" width="295" height="295" alt="An open book with a pink ribbon"></div>
        <div class="composer-area">
          <div class="upload-actions"><button id="upload-action"><img class="icon" src="/images/figma/upload.svg" width="24" height="24" alt="">Upload</button><button id="photo-action"><img class="icon" src="/images/figma/camera.svg" width="24" height="24" alt="">Photo</button></div>
          <input id="upload-input" type="file" accept=".pdf,.txt,.md,image/*" hidden>
          <input id="photo-input" type="file" accept="image/*" hidden>
          <form class="study-composer" id="study-composer">
            <textarea aria-label="What do you want to study?" placeholder="I want to study..."></textarea>
            <div id="attachment-slot"></div>
            <div class="composer-footer"><button type="button" class="add-source" aria-label="Add source"><img class="icon" src="/images/figma/plus.svg" width="24" height="24" alt=""></button><span id="generate-slot"></span></div>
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
  const notes = page.querySelector("textarea");
  const attachmentSlot = page.querySelector("#attachment-slot");
  const generateSlot = page.querySelector("#generate-slot");
  const dialogSlot = page.querySelector("#home-dialog");
  const chatPanel = page.querySelector("#gemini-chat");
  const chatMessages = page.querySelector("#gemini-messages");
  const chatInput = page.querySelector("#gemini-input");
  const chatStatus = page.querySelector("#gemini-status");
  let conversation = [];

  function drawConversation() {
    chatMessages.replaceChildren();
    if (!conversation.length) {
      const welcome = document.createElement("p");
      welcome.className = "gemini-welcome";
      welcome.textContent = "Your questions and Gemini’s replies will appear here.";
      chatMessages.append(welcome);
      return;
    }
    for (const message of conversation) {
      const bubble = document.createElement("p");
      bubble.className = `gemini-message gemini-message--${message.role === "user" ? "user" : "model"}`;
      bubble.textContent = message.text;
      chatMessages.append(bubble);
    }
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }
  drawConversation();
  page.querySelector("#gemini-open").addEventListener("click", (event) => {
    const isOpen = !chatPanel.hidden;
    chatPanel.hidden = isOpen;
    event.currentTarget.setAttribute("aria-expanded", String(!isOpen));
    event.currentTarget.textContent = isOpen ? "✦ Chat with Gemini" : "Hide Gemini chat";
    if (!isOpen) chatInput.focus();
  });
  page.querySelector("#gemini-clear").addEventListener("click", () => {
    conversation = [];
    chatStatus.textContent = "New conversation. What would you like to learn?";
    drawConversation();
    chatInput.focus();
  });
  async function sendGeminiMessage(text, form) {
    if (!text) return;
    conversation.push({ role: "user", text });
    const sentConversation = conversation.slice(-11);
    if (sentConversation[0]?.role === "model") sentConversation.shift();
    chatInput.value = "";
    drawConversation();
    const sendButton = form.querySelector("button[type='submit']");
    const clearButton = page.querySelector("#gemini-clear");
    sendButton.disabled = true;
    clearButton.disabled = true;
    chatInput.disabled = true;
    chatStatus.textContent = "Gemini is thinking…";
    try {
      const result = await apiClient("/chat", { method: "POST", body: JSON.stringify({ messages: sentConversation }) });
      conversation.push({ role: "model", text: result.reply });
      conversation = conversation.slice(-12);
      drawConversation();
      chatStatus.textContent = "You can ask a follow-up or start a new chat.";
    } catch (error) {
      conversation.pop();
      chatInput.value = text;
      drawConversation();
      chatStatus.textContent = error.message || "Could not reach Gemini. Please try again.";
    } finally {
      sendButton.disabled = false;
      clearButton.disabled = false;
      chatInput.disabled = false;
      chatInput.focus();
    }
  }
  const chatForm = page.querySelector("#gemini-form");
  chatForm.addEventListener("submit", (event) => {
    event.preventDefault();
    sendGeminiMessage(chatInput.value.trim(), chatForm);
  });

  function updateComposer() {
    attachmentSlot.innerHTML = attachment ? `<div class="attached-file"><span>${escapeHtml(attachment.name)}</span><button type="button" aria-label="Remove attachment">×</button></div>` : "";
    generateSlot.innerHTML = attachment
      ? '<button type="submit" class="generate-button">Generate cards <span>↗</span></button>'
      : notes.value.trim() ? '<button type="submit" class="generate-button">Chat with Gemini <span>↗</span></button>' : "";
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
    const question = notes.value.trim();
    if (!question) return;
    notes.value = "";
    updateComposer();
    chatPanel.hidden = false;
    page.querySelector("#gemini-open").setAttribute("aria-expanded", "true");
    chatInput.value = question;
    chatForm.requestSubmit();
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
