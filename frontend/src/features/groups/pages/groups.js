import { groupsApi } from "../api/groupsApi.js";

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

export function renderGroups(page) {
  let groups = [];
  let filter = "All";
  page.innerHTML = `<section class="groups-page">
    <header><h1>Groups &amp; My Classes</h1><p>Study with classmates, share decks, and keep track of your classes.</p></header>
    <div class="groups-page__actions">
      <input id="group-search" aria-label="Search groups or classes" placeholder="Search groups or classes…">
      <button class="button" id="join-group">Join with code</button>
      <button class="button button--primary" id="create-group">+ Create group</button>
    </div>
    <div class="group-filters" role="tablist">${["All", "Classes", "Study Groups", "Invitations"].map((value) => `<button type="button" data-filter="${value}" class="${value === filter ? "active" : ""}">${value}</button>`).join("")}</div>
    <p id="groups-status" role="status">Loading groups…</p>
    <div class="groups-grid"></div>
    <div id="groups-dialog"></div>
  </section>`;

  const status = page.querySelector("#groups-status");
  const grid = page.querySelector(".groups-grid");
  const dialogSlot = page.querySelector("#groups-dialog");
  const search = page.querySelector("#group-search");

  function drawGroups() {
    const query = search.value.trim().toLowerCase();
    const visible = groups.filter((group) => {
      const matchesType = filter === "All" || (filter === "Classes" && group.type === "Class") || (filter === "Study Groups" && group.type === "Study Group");
      return matchesType && group.name.toLowerCase().includes(query);
    });
    grid.innerHTML = visible.map((group) => `<article class="group-card">
      <div class="group-card__cover"><span>${escapeHtml(group.subject)}</span><small>${escapeHtml(group.type)}</small></div>
      <h3>${escapeHtml(group.name)}</h3><p>${escapeHtml(group.owner)}</p>
      <p>${Number(group.memberCount)} members · ${Number(group.sharedDeckCount)} shared decks</p>
      ${group.progress == null ? "" : `<progress value="${Number(group.progress)}" max="100"></progress>`}
      <p class="group-card__activity">${escapeHtml(group.activity)}</p>
      <button class="button" type="button" data-group="${escapeHtml(group.name)}">Open ${group.type === "Class" ? "class" : "group"}</button>
    </article>`).join("");
    if (!visible.length) status.textContent = "No groups match your search.";
    else status.textContent = "";
    grid.querySelectorAll("[data-group]").forEach((button) => button.addEventListener("click", () => showDialog("details", button.dataset.group)));
  }

  search.addEventListener("input", drawGroups);
  page.querySelectorAll("[data-filter]").forEach((button) => button.addEventListener("click", () => {
    filter = button.dataset.filter;
    page.querySelectorAll("[data-filter]").forEach((item) => item.classList.toggle("active", item === button));
    drawGroups();
  }));
  page.querySelector("#join-group").addEventListener("click", () => showDialog("join"));
  page.querySelector("#create-group").addEventListener("click", () => showDialog("create"));

  function showDialog(kind, name = "") {
    const title = kind === "join" ? "Join with code" : kind === "create" ? "Create group" : name;
    const fields = kind === "join" ? '<label>Invitation code<input name="code" required pattern="[A-Za-z0-9-]{4,32}"></label>'
      : kind === "create" ? '<label>Group name<input name="name" required minlength="2" maxlength="160"></label><label>Subject<input name="subject" required minlength="2" maxlength="120"></label><label>Description<textarea name="description"></textarea></label><label><input type="checkbox" name="is_class"> This is a class</label>'
      : '<p>Group details will be available here.</p>';
    dialogSlot.innerHTML = `<div class="modal"><form class="modal__panel"><h2>${escapeHtml(title)}</h2>${fields}<p role="status" id="group-dialog-status"></p><div class="modal__actions"><button class="button" type="button" id="cancel-dialog">Cancel</button>${kind === "details" ? "" : `<button class="button button--primary" type="submit">${kind === "join" ? "Join group" : "Create group"}</button>`}</div></form></div>`;
    const modal = dialogSlot.querySelector(".modal");
    dialogSlot.querySelector("#cancel-dialog").addEventListener("click", () => { dialogSlot.innerHTML = ""; });
    modal.addEventListener("click", (event) => { if (event.target === modal) dialogSlot.innerHTML = ""; });
    const form = dialogSlot.querySelector("form");
    form.querySelector("input")?.focus();
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const data = new FormData(form);
      const message = form.querySelector("#group-dialog-status");
      const submit = form.querySelector('[type="submit"]');
      submit.disabled = true;
      try {
        if (kind === "join") {
          const result = await groupsApi.join(data.get("code"));
          message.textContent = `Joined ${result.name}.`;
        } else {
          const result = await groupsApi.create({ name: data.get("name"), subject: data.get("subject"), description: data.get("description"), is_class: data.has("is_class") });
          message.textContent = `Group created. Invitation code: ${result.code}`;
          form.reset();
        }
        groups = await groupsApi.list();
        drawGroups();
      } catch (error) {
        message.textContent = error.message;
      } finally {
        submit.disabled = false;
      }
    });
  }

  groupsApi.list().then((data) => { groups = data; drawGroups(); }).catch(() => { status.textContent = "Could not load your groups."; status.setAttribute("role", "alert"); });
}
