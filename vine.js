/* =====================================================================
   VINE.JS: the second view of the page "My Tree of Knowledge".

   It is an arc graph with two lines of names:
     Left:    people.  Arcs join people who wrote a work together.
     Right:   topics.  Arcs join topics that appear in the same work.
     Middle:  lines join each person to the topics of the shared works.
   A thicker line means more works. The works themselves are not drawn:
   they are listed under the vine when a name is selected.
   Everything comes from content.js, so there is nothing to update here.
   ===================================================================== */

let selected = null;       // the selected name, for example "Diplomacy"

/* ---------- 1. What is in the vine ---------- */

function vineData() {
  const works = entriesOf("article", "chapter", "book").filter(passesFilters);
  const nodes = new Map();
  for (const work of works) {
    for (const [group, names] of [["person", work.people], ["topic", work.topics]]) {
      for (const name of names || []) {
        if (!nodes.has(name)) nodes.set(name, { name, group, works: [] });
        nodes.get(name).works.push(work);
      }
    }
  }

  // Two names are joined if they share at least one work
  const all = [...nodes.values()], edges = [];
  all.forEach((a, i) => all.slice(i + 1).forEach(b => {
    const shared = a.works.filter(work => b.works.includes(work)).length;
    if (shared) edges.push({ a, b, shared });
  }));
  return { works, nodes, edges };
}

/* ---------- 2. Where everything goes ---------- */

// Orders both lines so that joined names sit close together. It starts from
// the most frequent names and swaps pairs for as long as that shortens the lines.
function orderNames(people, topics, edges) {
  const place = line => line.forEach((node, i) => { node.level = (i + .5) / line.length; });
  const links = new Map([...people, ...topics].map(node => [node, []]));
  for (const edge of edges) { links.get(edge.a).push(edge); links.get(edge.b).push(edge); }
  const length = (...nodes) => nodes.flatMap(node => links.get(node))
    .reduce((sum, edge) => sum + edge.shared * Math.abs(edge.a.level - edge.b.level), 0);

  for (const line of [people, topics]) {
    line.sort((a, b) => b.works.length - a.works.length || a.name.localeCompare(b.name));
    place(line);
  }
  for (let round = 0, better = true; better && round < 30; round++) {
    better = false;
    for (const line of [people, topics]) {
      for (let i = 0; i < line.length; i++) for (let j = i + 1; j < line.length; j++) {
        const before = length(line[i], line[j]);
        [line[i], line[j]] = [line[j], line[i]]; place(line);
        if (length(line[i], line[j]) < before - 1e-9) better = true;
        else { [line[i], line[j]] = [line[j], line[i]]; place(line); }
      }
    }
  }
}

// Breaks a name into lines that fit the space
function wrapName(name, space, measure) {
  const lines = [];
  for (const word of name.split(" ")) {
    const longer = lines.length ? lines[lines.length - 1] + " " + word : word;
    if (lines.length && measure(longer) <= space) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  return lines;
}

function placeNames(svg, nodes, edges) {
  const width = svg.clientWidth, phone = width < 640;
  const arcs = phone ? 30 : Math.min(150, width * .14);         // room for the arcs on each side
  const space = phone ? (width - 2 * arcs) * .37 : 215;         // room for a name
  const lineHeight = phone ? 14 : 17;

  const pen = document.createElement("canvas").getContext("2d");
  pen.font = getComputedStyle(svg).font;
  const measure = text => pen.measureText(text).width;

  const people = [...nodes.values()].filter(n => n.group === "person");
  const topics = [...nodes.values()].filter(n => n.group === "topic");
  orderNames(people, topics, edges);

  for (const node of nodes.values()) {
    node.left = node.group === "person";
    node.x = node.left ? arcs : width - arcs;
    node.r = 3 + 1.6 * Math.sqrt(node.works.length);
    node.lines = wrapName(node.name, space, measure);
    node.tall = Math.max(phone ? 32 : 30, node.lines.length * lineHeight + 8);
    // Where the lines in the middle begin: just after the name
    node.inner = node.x + (node.left ? 1 : -1) * (22 + Math.max(...node.lines.map(measure)));
  }

  // Both lines get the same height, so the shorter one is spread out.
  const top = 34, need = line => line.reduce((sum, n) => sum + n.tall, 0);
  const height = Math.max(need(people), need(topics));
  for (const line of [people, topics]) {
    const extra = Math.min(26, (height - need(line)) / Math.max(1, line.length));
    let y = top + (height - need(line) - extra * line.length) / 2;
    for (const node of line) { node.y = y + (node.tall + extra) / 2; y += node.tall + extra; }
  }
  return { width, phone, arcs, height: height + top, lineHeight, people, topics };
}

/* ---------- 3. Drawing ---------- */

function drawVine() {
  if (document.getElementById("view-vine").hidden) return;
  const svg = document.getElementById("vine");
  const { works, nodes, edges } = vineData();
  if (!nodes.has(selected)) selected = null;
  const { width, phone, arcs, height, lineHeight, people, topics } = placeNames(svg, nodes, edges);

  // Selecting a name highlights it and every name joined to it.
  const lit = new Set([selected]);
  for (const { a, b } of edges) { if (a.name === selected) lit.add(b.name); if (b.name === selected) lit.add(a.name); }
  const state = on => !selected ? "" : on ? "on" : "off";

  const lines = edges.map(({ a, b, shared }) => {
    const on = a.name === selected || b.name === selected;
    let path;
    if (a.group === b.group) {
      // An arc on the outer side. The further apart the names, the wider it is.
      const [from, to] = a.y < b.y ? [a, b] : [b, a], half = (to.y - from.y) / 2;
      const reach = Math.min(arcs - 2, 6 + (arcs - 8) * 2 * half / height);
      const x = from.x + (from.left ? -from.r : from.r), end = to.x + (to.left ? -to.r : to.r);
      path = `M${x} ${from.y}A${reach} ${half} 0 0 ${from.left ? 0 : 1} ${end} ${to.y}`;
    } else {
      const middle = (a.inner + b.inner) / 2;
      path = `M${a.inner} ${a.y}C${middle} ${a.y} ${middle} ${b.y} ${b.inner} ${b.y}`;
    }
    return { on, html: `<path class="${state(on)}" stroke-width="${(phone ? .5 : 1) * Math.min(6, .4 + shared * .8)}" d="${path}"/>` };
  }).sort((a, b) => a.on - b.on).map(line => line.html);

  const names = [...people, ...topics].map(n => {
    const side = n.left ? 1 : -1, x = n.x + side * 12;
    const first = n.y + 5 - (n.lines.length - 1) * lineHeight / 2;
    const label = `${format(n.name)}, ${n.works.length} ${n.works.length === 1 ? "work" : "works"}`;
    return `<g role="button" tabindex="0" data-key="${format(n.name)}" aria-label="${label}" aria-pressed="${n.name === selected}"
        class="${state(lit.has(n.name))}${n.name === selected ? " chosen" : ""}"><title>${label}</title>
      <rect class="hit" x="${Math.min(n.x - side * 10, n.inner)}" y="${n.y - n.tall / 2}" width="${Math.abs(n.inner - n.x) + 10}" height="${n.tall}"/>
      <circle cx="${n.x}" cy="${n.y}" r="${n.r}"/>
      <text text-anchor="${n.left ? "start" : "end"}">${n.lines.map((text, i) =>
        `<tspan x="${x}" y="${first + i * lineHeight}">${format(text)}</tspan>`).join("")}</text></g>`;
  });

  const heading = (text, x, anchor) => `<text class="heading" x="${x}" y="16" text-anchor="${anchor}">${text}</text>`;
  svg.setAttribute("height", height);
  svg.innerHTML = lines.join("") + names.join("") +
    (people.length ? heading("People", arcs - 5, "start") : "") +
    (topics.length ? heading("Topics", width - arcs + 5, "end") : "");

  document.getElementById("count").textContent = works.length
    ? `Showing ${works.length} ${works.length === 1 ? "work" : "works"}. Names are joined when they share a work. Select one to list its works.`
    : "Nothing matches these filters.";
  drawDetails(nodes.get(selected));
}

// The panel under the vine: the works of the selected name
function drawDetails(node) {
  const panel = document.getElementById("details");
  panel.hidden = !node;
  if (!node) return;
  panel.innerHTML = `<button class="button" id="close-details">Close</button>
    <h3>${format(node.name)} (${node.works.length})</h3>` + node.works.map(work => isReference(work)
      ? entryHTML(work, false)
      : `<div class="entry"><a href="books.html#${work.id}">${format(work.title)}</a> (book, ${work.year})</div>`).join("");
  panel.scrollTop = 0;
}

/* ---------- 4. Filters and clicks ---------- */

function startVine() {
  const svg = document.getElementById("vine"), panel = document.getElementById("details");
  buildFilters(entriesOf("article", "chapter", "book"), drawVine);

  // Selects a name, or clears the selection if it was already selected
  const choose = name => {
    const last = name ?? selected;
    selected = name === selected ? null : name;
    drawVine();
    // Drawing replaces the names, so give the keyboard its place back.
    const item = [...svg.querySelectorAll("[data-key]")].find(i => i.dataset.key === last);
    item?.focus({ preventScroll: true });
    // Move the page if the panel would cover the selected name.
    if (item && selected) {
      const covered = item.getBoundingClientRect().bottom + 12 - panel.getBoundingClientRect().top;
      if (covered > 0) window.scrollBy(0, covered);
    }
  };
  const nameAt = event => event.target.closest("[data-key]")?.dataset.key ?? null;
  svg.addEventListener("click", event => choose(nameAt(event)));
  svg.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); choose(nameAt(event)); }
  });
  panel.addEventListener("click", event => { if (event.target.id === "close-details") choose(null); });

  // Redraw when the window changes width (a phone turned sideways, for example)
  let width = window.innerWidth;
  window.addEventListener("resize", () => { if (window.innerWidth !== width) { width = window.innerWidth; drawVine(); } });
}
