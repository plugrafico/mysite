/* =====================================================================
   SITE.JS: builds the lists and filters from content.js.
   You should not need to edit this file for routine updates.

   Each page says what it wants with one line of HTML, for example:
     <div id="list" data-type="book"></div>
   The Publications page lists two types: data-type="article chapter".
   ===================================================================== */

/* ---------- Small helpers ---------- */

// Makes text safe to put in the page, and turns *words* into italics.
function format(text) {
  return String(text ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>");
}

// The page on which each type of entry is listed, and its name.
const PAGES = {
  article: ["publications.html", "Article"],
  chapter: ["publications.html", "Chapter"],
  book:    ["books.html", "Book"],
  project: ["projects.html", "Project"],
  dataset: ["data.html", "Dataset"],
};

// Articles and chapters are shown as a full Chicago reference.
const isReference = entry => entry.type === "article" || entry.type === "chapter";

// Entries of one or more types, newest first.
function entriesOf(...types) {
  return ENTRIES.filter(e => types.includes(e.type)).sort((a, b) => b.year - a.year);
}

// Entries connected to this one, whichever of the two mentions the other.
function relatedTo(entry) {
  return ENTRIES.filter(other => other !== entry && PAGES[other.type] &&
    ((entry.related || []).includes(other.id) || (other.related || []).includes(entry.id)));
}

/* ---------- HTML for one entry ---------- */

function linksHTML(entry, asButtons) {
  return (entry.links || []).map(link =>
    `<a ${asButtons ? 'class="button" ' : ""}href="${format(link.url)}">${format(link.label)}</a>`).join(" ");
}

function relatedHTML(entry) {
  const items = relatedTo(entry).map(other => {
    const [page, name] = PAGES[other.type];
    return `${name}: <a href="${page}#${other.id}">${format(other.title)}</a>`;
  });
  return items.length ? `<p class="related">Related. ${items.join("; ")}</p>` : "";
}

// withId is false when the same entry is repeated under the vine,
// because an id may appear only once on a page.
function entryHTML(entry, withId = true) {
  const id = withId ? ` id="${entry.id}"` : "";

  if (isReference(entry)) {
    return `<div class="entry"${id}><p>${format(entry.reference)} ${linksHTML(entry)}</p>${relatedHTML(entry)}</div>`;
  }

  const facts = [entry.status, entry.year, (entry.topics || []).join(", "), (entry.people || []).join(", ")];
  const body =
    `<div><h3>${format(entry.title)}</h3>
     <p class="meta">${facts.filter(Boolean).map(format).join(" · ")}</p>
     <p>${format(entry.text)}</p>
     <div class="links">${linksHTML(entry, true)}</div>
     ${relatedHTML(entry)}</div>`;

  return entry.image
    ? `<div class="entry with-image"${id}><img src="${format(entry.image)}" alt="Cover of ${format(entry.title)}">${body}</div>`
    : `<div class="entry"${id}>${body}</div>`;
}

/* ---------- Filters ---------- */

// Name on the page, then the field in content.js it looks at.
const FILTERS = [["Topic", "topics"], ["Year", "year"], ["Person", "people"], ["Status", "status"]];

// The visitor's current choices, for example { topics: "Cities" }.
const chosen = {};

function valuesOf(entry, field) {
  return [].concat(entry[field] ?? []).map(String);
}

function passesFilters(entry) {
  return FILTERS.every(([, field]) => !chosen[field] || valuesOf(entry, field).includes(chosen[field]));
}

// Draws the menus. A menu with nothing to choose from is left out.
function buildFilters(entries, onChange) {
  const box = document.getElementById("filters");
  if (!box || !SETTINGS.showFilters) return;

  box.className = "controls";
  for (const [name, field] of FILTERS) {
    const values = [...new Set(entries.flatMap(e => valuesOf(e, field)))].sort((a, b) => a.localeCompare(b));
    if (field === "year") values.reverse();
    if (!values.length) continue;

    const label = document.createElement("label");
    label.innerHTML = `${name}<select id="filter-${field}"><option value="">All</option>` +
      values.map(v => `<option>${format(v)}</option>`).join("") + `</select>`;
    label.querySelector("select").onchange = event => { chosen[field] = event.target.value; onChange(); };
    box.append(label);
  }

  const clear = document.createElement("button");
  clear.className = "button";
  clear.textContent = "Clear filters";
  clear.onclick = () => {
    for (const [, field] of FILTERS) chosen[field] = "";
    box.querySelectorAll("select").forEach(select => { select.value = ""; });
    onChange();
  };
  box.append(clear);
}

/* ---------- Building the page ---------- */

function drawList(list, entries) {
  const shown = entries.filter(passesFilters);
  const count = document.getElementById("count");
  if (count && SETTINGS.showFilters) count.textContent = `Showing ${shown.length} of ${entries.length}`;

  let html = "", year = null;
  for (const entry of shown) {
    // Publications are grouped under year headings.
    if (isReference(entry) && entry.year !== year) {
      year = entry.year;
      html += `<h2>${year}</h2>`;
    }
    html += entryHTML(entry);
  }
  list.innerHTML = html || "<p>Nothing matches these filters.</p>";
}

// The "Latest" box on the home page. It stays hidden if there is nothing to show.
function showLatest() {
  const box = document.getElementById("latest");
  if (!box || typeof ENTRIES === "undefined") return;
  const entry = ENTRIES.find(e => e.id === SETTINGS.latest);
  if (!entry) return;
  // Links to the publication itself, or to its place on this site if it has no link yet
  const address = entry.links?.[0]?.url || `${PAGES[entry.type][0]}#${entry.id}`;
  box.innerHTML = `Latest: <a href="${format(address)}">${format(entry.title)}</a>`;
  box.hidden = false;
}

function startPage() {
  const list = document.getElementById("list");
  if (!list) return;

  // If content.js has a typing mistake, the browser cannot read it at all.
  if (typeof ENTRIES === "undefined") {
    list.innerHTML = `<p class="notice">This list could not be loaded. If you are the site's owner, open check.html to see why.</p>`;
    return;
  }

  const entries = entriesOf(...list.dataset.type.split(" "));

  if (!entries.length) {
    list.innerHTML = "<p>Nothing listed yet.</p>";
    return;
  }

  if (list.dataset.type === "media") {
    // One heading and one list of links for each year
    const years = [...new Set(entries.map(e => e.year))];
    list.innerHTML = years.map(year => `<h2>${year}</h2><ul class="plain">` +
      entries.filter(e => e.year === year).map(e =>
        `<li><a href="${format(e.links?.[0]?.url)}">${format(e.title)}</a></li>`).join("") + `</ul>`).join("");
    return;
  }

  buildFilters(entries, () => drawList(list, entries));
  drawList(list, entries);

  // Arriving from a "Related" link: go to that entry now that it exists.
  // Setting the address again makes the browser scroll to it and tint it.
  if (location.hash) location.replace(location.hash);
}

showLatest();
startPage();
