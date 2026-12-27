/* =====================================================================
   TREE.JS: the two buttons of the page "My Tree of Knowledge".
   Each button shows one view: the rings (rings.js) or the vine (vine.js).
   ===================================================================== */

function showView(name) {
  for (const view of ["rings", "vine"]) document.getElementById("view-" + view).hidden = view !== name;
  for (const button of document.querySelectorAll("[data-view]"))
    button.setAttribute("aria-pressed", button.dataset.view === name);
  if (name === "vine") drawVine();          // it needs to be visible to measure the space it has
}

for (const button of document.querySelectorAll("[data-view]"))
  button.onclick = () => showView(button.dataset.view);

startRings();
startVine();
showView(location.hash === "#vine" ? "vine" : "rings");      // tree.html#vine opens the second view
