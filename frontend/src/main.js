import { renderHome } from "./features/home/pages/home.js";
import { renderGroups } from "./features/groups/pages/groups.js";
import { renderProgress } from "./features/progress/progress.js";
import { renderStudy } from "./features/study/study.js";
import { renderDecks } from "./features/decks/decks.js";
import { renderCardEditor } from "./features/cards/cardEditor.js";

const routes = [
  ["Dashboard", "/dashboard", "home"],
  ["My Decks", "/decks", "folder"],
  ["Progress", "/progress", "progress"],
  ["Study Session", "/study", "study"],
  ["Groups", "/groups", "groups"],
];

const root = document.getElementById("root");
let teardown = null; // cleanup function returned by the current page, if any

function render() {
  teardown?.();
  teardown = null;
  const path = window.location.pathname === "/" ? "/dashboard" : window.location.pathname;
  const activePath = path.startsWith("/cards/") ? "/decks" : path;
  root.innerHTML = `<div class="app-shell">
    <aside class="sidebar">
      <a href="/dashboard" class="brand" data-link><span class="brand-mark"><img src="/images/figma/brain-logo.svg" width="26" height="23" alt=""></span>BrainQuery</a>
      <nav aria-label="Main navigation">${routes.map(([label, href, icon]) =>
        `<a href="${href}" data-link class="${activePath === href ? "active" : ""}" ${activePath === href ? 'aria-current="page"' : ""}><img class="nav-icon" src="/images/figma/${icon}.svg" width="20" height="20" alt="">${label}</a>`).join("")}</nav>
      <div class="profile"><img class="student-avatar" src="/images/figma/student-avatar.png" width="40" height="40" alt=""><div><span>Dinmukhamed</span><small>Premium Student</small></div></div>
    </aside>
    <main class="app-content" id="page"></main>
  </div>`;

  const page = document.getElementById("page");
  if (path === "/dashboard") renderHome(page);
  else if (path === "/groups") renderGroups(page);
  else if (path === "/progress") renderProgress(page);
  else if (path === "/study") teardown = renderStudy(page); 
  else if (path === "/decks") renderDecks(page);
  else if (path === "/cards/new") renderCardEditor(page);
  else if (path === "/cards/edit") {
    const cardId = new URLSearchParams(location.search).get("card");
    if (cardId) renderCardEditor(page, cardId);
    else {
      history.replaceState({}, "", "/decks");
      renderDecks(page, "Choose a card from your library to edit it.");
    }
  }
  else {
    const title = routes.find(([, href]) => href === path)?.[0] ?? "Page not found";
    page.innerHTML = `<section class="panel"><h1>${title}</h1><p>This feature is ready for implementation.</p></section>`;
  }
}

document.addEventListener("click", (event) => {
  const link = event.target.closest("a[data-link]");
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (window.location.pathname + window.location.search !== link.pathname + link.search) {
    history.pushState({}, "", `${link.pathname}${link.search}${link.hash}`);
    render();
  }
});
window.addEventListener("popstate", render);
render();
