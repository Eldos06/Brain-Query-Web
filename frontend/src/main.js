import { renderHome } from "./features/home/pages/home.js";
import { renderGroups } from "./features/groups/pages/groups.js";
import { renderProgress } from "./features/progress/progress.js";
import { renderStudy } from "./features/study/study.js";

const routes = [
  ["Dashboard", "/dashboard", "home"],
  ["My Decks", "/decks", "folder"],
  ["Progress", "/progress", "progress"],
  ["Study Session", "/study", "study"],
  ["Groups", "/groups", "groups"],
];

const root = document.getElementById("root");

function render() {
  const path = window.location.pathname === "/" ? "/dashboard" : window.location.pathname;
  root.innerHTML = `<div class="app-shell">
    <aside class="sidebar">
      <a href="/dashboard" class="brand" data-link><span class="brand-mark"><img src="/images/figma/brain-logo.svg" width="26" height="23" alt=""></span>BrainQuery</a>
      <nav aria-label="Main navigation">${routes.map(([label, href, icon]) =>
        `<a href="${href}" data-link class="${path === href ? "active" : ""}" ${path === href ? 'aria-current="page"' : ""}><img class="nav-icon" src="/images/figma/${icon}.svg" width="20" height="20" alt="">${label}</a>`).join("")}</nav>
      <div class="profile"><img class="student-avatar" src="/images/figma/student-avatar.png" width="40" height="40" alt=""><div><span>Dinmukhamed</span><small>Premium Student</small></div></div>
    </aside>
    <main class="app-content" id="page"></main>
  </div>`;

  const page = document.getElementById("page");
  if (path === "/dashboard") renderHome(page);
  else if (path === "/groups") renderGroups(page);
  else if (path === "/progress") renderProgress(page);
  else if (path === "/study") renderStudy(page); 
  else {
    const title = routes.find(([, href]) => href === path)?.[0] ?? "Page not found";
    page.innerHTML = `<section class="panel"><h1>${title}</h1><p>This feature is ready for implementation.</p></section>`;
  }
}

document.addEventListener("click", (event) => {
  const link = event.target.closest("a[data-link]");
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (window.location.pathname !== link.pathname) {
    history.pushState({}, "", link.pathname);
    render();
  }
});
window.addEventListener("popstate", render);
render();
