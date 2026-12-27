/* =====================================================================
   RINGS.JS: the first view of the page "My Tree of Knowledge".

   One ring for each year, growing outward, in three sections: people,
   publications and places. Each block is one of them.
   Everything comes from content.js: publications and people from ENTRIES,
   places from PLACES. The years, sizes, angles and shades are worked out
   from those lists, so there is nothing to update here when they grow.
   A year with nothing in it gets no ring.
   ===================================================================== */

function startRings() {
  const WORKS = entriesOf("article", "chapter", "book");

  // The three sections, clockwise from the top. Each has five shades, from dark to
  // light. A ring takes one of the last four, according to its tier: the lightest is
  // for the most productive years, as in wood that grew fast. The rim of a ring is one
  // shade darker than the ring, so the first shade is used only for rims.
  const SECTIONS = [
    { kind: "people",       name: "People",       shades: ["#143750", "#24587f", "#4381ad", "#79abce", "#b3d2e6"] },
    { kind: "publications", name: "Publications", shades: ["#553c0f", "#7d5d1e", "#a88134", "#cba55a", "#e7d19c"] },
    { kind: "places",       name: "Places",       shades: ["#153c28", "#296543", "#48916b", "#7db895", "#b3dac3"] },
  ];

  const YEARS = [];
  const known = [...WORKS, ...PLACES].map(item => item.year);
  for (let y = Math.min(...known); y <= Math.max(...known); y++) {
    const works = WORKS.filter(w => w.year === y);
    const ring = { year: y, publications: works, people: [...new Set(works.flatMap(w => w.people || []))],
      places: PLACES.filter(p => p.year === y) };
    ring.total = ring.publications.length + ring.people.length + ring.places.length;
    if (ring.total) YEARS.push(ring);          // a year with nothing gets no ring
  }

  // The tiers. The years are sorted by their total and cut into four groups of about
  // the same size, so all shades stay in use however the numbers grow. Years with the
  // same total always get the same tier.
  const TIERS = 4;
  const sorted = YEARS.map(ring => ring.total).sort((a, b) => a - b);
  for (const ring of YEARS) {
    ring.tier = 1;
    while (ring.tier < TIERS && ring.total > sorted[Math.ceil(sorted.length * ring.tier / TIERS) - 1]) ring.tier++;
  }

  // Each section is filled by its own best year, and is as wide as that number, so
  // that all blocks have the same angle. No section gets less than a fifth of the
  // circle: one exceptional year in a section then cannot squeeze out the others.
  const LEAST = .2;
  for (const s of SECTIONS) s.most = Math.max(1, ...YEARS.map(ring => ring[s.kind].length));
  const total = list => list.reduce((sum, s) => sum + s.most, 0);
  const small = SECTIONS.filter(s => s.most / total(SECTIONS) < LEAST), others = SECTIONS.filter(s => !small.includes(s));
  let turn = 0;
  for (const s of SECTIONS) {
    s.start = turn;
    s.span = 360 * (small.includes(s) ? LEAST : (1 - LEAST * small.length) * s.most / total(others));
    s.unit = s.span / s.most;          // the angle of one block
    turn += s.span;
  }

  let selected = null;      // position of the selected year in YEARS

  /* ---------- Drawing ---------- */

  const C = 330, CORE = 36, EDGE = 290;      // center, and radius of the first and last rings

  const at = (radius, degrees) => {
    const angle = (degrees - 90) * Math.PI / 180;
    return `${(C + radius * Math.cos(angle)).toFixed(2)} ${(C + radius * Math.sin(angle)).toFixed(2)}`;
  };
  // A piece of a ring, with an even gap on both sides
  function piece(inner, outer, from, to, gap) {
    // The gap never takes more than a third of a very narrow block
    const trim = radius => Math.min((to - from) / 6, gap / 2 / radius * 180 / Math.PI);
    const a = trim(inner), b = trim(outer), large = to - from > 180 ? 1 : 0;
    return `M${at(outer, from + b)}A${outer} ${outer} 0 ${large} 1 ${at(outer, to - b)}L${at(inner, to - a)}A${inner} ${inner} 0 ${large} 0 ${at(inner, from + a)}Z`;
  }
  const counts = ring => SECTIONS.map(s => `${ring[s.kind].length} ${s.kind}`).join(", ");

  // A name that follows the outside of the circle. In the lower half it runs
  // the other way, so that it is never upside down.
  function curvedName(s) {
    const middle = s.start + s.span / 2, low = middle > 90 && middle < 270;
    const radius = EDGE + (low ? 25 : 9), from = middle + (low ? 60 : -60), to = middle + (low ? -60 : 60);
    return `<path id="along-${s.kind}" fill="none" d="M${at(radius, from)}A${radius} ${radius} 0 0 ${low ? 0 : 1} ${at(radius, to)}"/>
      <text text-anchor="middle"><textPath href="#along-${s.kind}" startOffset="50%">${s.name}</textPath></text>`;
  }

  const svg = document.getElementById("rings"), panel = document.getElementById("year-list");
  const width = (EDGE - CORE) / YEARS.length;
  const first = YEARS[0].year, last = YEARS[YEARS.length - 1].year;

  function draw() {
    let html = "";
    YEARS.forEach((ring, i) => {
      const space = Math.min(.5, width * .08);              // white line between rings
      const inner = CORE + i * width + space, outer = CORE + (i + 1) * width - space;
      const edge = outer - (outer - inner) * .3;             // the outer edge of a ring is one shade darker
      html += `<g role="button" tabindex="0" data-index="${i}" aria-pressed="${i === selected}" aria-label="${ring.year}: ${counts(ring)}"
        class="${selected !== null && i !== selected ? "off" : ""}"><title>${ring.year}: ${counts(ring)}</title>
        <circle class="hit" cx="${C}" cy="${C}" r="${(inner + outer) / 2}" stroke-width="${width}"/>`;
      for (const s of SECTIONS) {
        html += `<path fill="${s.shades[2]}" opacity=".12" d="${piece(inner, outer, s.start, s.start + s.span, 0)}"/>`;
        for (let n = 0; n < ring[s.kind].length; n++) {
          const from = s.start + n * s.unit, to = from + s.unit;
          html += `<path fill="${s.shades[ring.tier]}" d="${piece(inner, outer, from, to, 1.4)}"/>
            <path fill="${s.shades[ring.tier - 1]}" d="${piece(edge, outer, from, to, 1.4)}"/>`;
        }
      }
      html += `</g>`;
    });
    if (selected !== null) for (const r of [selected, selected + 1])
      html += `<circle class="outline" cx="${C}" cy="${C}" r="${CORE + r * width}"/>`;
    svg.innerHTML = html + `<circle cx="${C}" cy="${C}" r="${CORE - 3}" fill="#e8edef"/>
      <text class="year" x="${C}" y="${C}" dominant-baseline="central">${first}</text>
      <text class="year" x="${C}" y="${C - EDGE - 9}">${last}</text>` + SECTIONS.map(curvedName).join("");
    drawPanel();
  }

  // How each kind of thing is written in the list
  const line = {
    publications: work => `<a href="${PAGES[work.type][0]}#${work.id}">${format(work.title)}</a>`,
    people: name => format(name),
    places: place => `${format(place.city)}: ${format(place.visit)}`,
  };

  // The list of everything in the selected year
  function drawPanel() {
    panel.hidden = selected === null;
    if (selected === null) return;
    const ring = YEARS[selected];
    const step = (to, text) => `<button class="button" data-step="${to}" aria-label="${text}" ${YEARS[to] ? "" : "disabled"}>${to < selected ? "‹" : "›"}</button>`;
    panel.innerHTML = `<div class="head"><h2>${ring.year}</h2>${step(selected - 1, "Previous year")}${step(selected + 1, "Next year")}
      <button class="button" data-step="close">Close</button></div>` +
      `<div class="lists">` + ["publications", "people", "places"].map(kind => {
        const s = SECTIONS.find(section => section.kind === kind);
        return `<div><h3><i style="background:${s.shades[2]}"></i>${s.name} (${ring[kind].length})</h3>` + (ring[kind].length
          ? `<ul>${ring[kind].map(item => `<li>${line[kind](item)}</li>`).join("")}</ul>` : `<p>None this year.</p>`) + `</div>`;
      }).join("") + `</div>`;
  }

  /* ---------- Clicks and keyboard ---------- */

  function choose(index) {
    const opening = selected === null;
    selected = index;
    draw();
    // The list is below the picture. If it opens out of sight, bring its top into view.
    if (opening && selected !== null) {
      const below = panel.getBoundingClientRect().top - window.innerHeight * .7;
      if (below > 0) window.scrollBy(0, below);
    }
  }
  svg.addEventListener("click", event => {
    const ring = event.target.closest("[data-index]");
    if (!ring) return;
    const index = +ring.dataset.index;
    choose(index === selected ? null : index);
    svg.querySelector(`[data-index="${index}"]`).focus({ preventScroll: true });
  });
  svg.addEventListener("keydown", event => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    event.target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  panel.addEventListener("click", event => {
    const step = event.target.dataset.step;
    if (!step) return;
    choose(step === "close" ? null : +step);
    if (step !== "close") panel.querySelectorAll("button")[event.target.getAttribute("aria-label") === "Previous year" ? 0 : 1].focus();
  });

  draw();
}
