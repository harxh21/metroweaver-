const SVG_NS = "http://www.w3.org/2000/svg";
const SIZE = 600;
const MARGIN = 70;
const ROUTE_COLOR = "#F2A104";

function toPixelX(x)  { return MARGIN + x * (SIZE - 2 * MARGIN); }
function toPixelY(y)  { return MARGIN + y * (SIZE - 2 * MARGIN); }
function toScaleX(px) { return (px - MARGIN) / (SIZE - 2 * MARGIN); }
function toScaleY(py) { return (py - MARGIN) / (SIZE - 2 * MARGIN); }
function clamp(v)     { return Math.max(0, Math.min(1, v)); }

const byId = {};
const lineById = {};

CITY.areas.forEach(function (area) {
  byId[area.id] = area;
  area.startX = area.x;
  area.startY = area.y;
  area.onLine = false;
});
CITY.lines.forEach(function (line) {
  lineById[line.id] = line;
  line.stations.forEach(function (id) { byId[id].onLine = true; });
});

function distanceKm(a, b) {
  const dx = (a.x - b.x) * CITY.settings.widthKm;
  const dy = (a.y - b.y) * CITY.settings.heightKm;
  return Math.sqrt(dx * dx + dy * dy);
}

function rideMinutes(a, b) {
  return distanceKm(a, b) / CITY.settings.speedKmph * 60;
}

function buildGraph() {
  const graph = {};

  CITY.lines.forEach(function (line) {
    line.stations.forEach(function (id) { graph[id + "|" + line.id] = []; });
    for (let i = 0; i < line.stations.length - 1; i++) {
      const a = byId[line.stations[i]];
      const b = byId[line.stations[i + 1]];
      const minutes = rideMinutes(a, b);
      graph[a.id + "|" + line.id].push({ to: b.id + "|" + line.id, minutes: minutes, kind: "ride" });
      graph[b.id + "|" + line.id].push({ to: a.id + "|" + line.id, minutes: minutes, kind: "ride" });
    }
  });

  CITY.areas.forEach(function (area) {
    const keys = CITY.lines
      .filter(function (line) { return line.stations.includes(area.id); })
      .map(function (line) { return area.id + "|" + line.id; });
    keys.forEach(function (k1) {
      keys.forEach(function (k2) {
        if (k1 !== k2) {
          graph[k1].push({ to: k2, minutes: CITY.settings.transferPenaltyMin, kind: "transfer" });
        }
      });
    });
  });

  return graph;
}

function dijkstra(graph, startKeys) {
  const dist = {};
  const prev = {};
  const done = {};
  Object.keys(graph).forEach(function (k) { dist[k] = Infinity; });
  startKeys.forEach(function (k) { dist[k] = 0; });

  while (true) {
    let current = null;
    let best = Infinity;
    Object.keys(graph).forEach(function (k) {
      if (!done[k] && dist[k] < best) { best = dist[k]; current = k; }
    });
    if (current === null) break;
    done[current] = true;

    graph[current].forEach(function (edge) {
      const newDist = dist[current] + edge.minutes;
      if (newDist < dist[edge.to]) {
        dist[edge.to] = newDist;
        prev[edge.to] = { from: current, kind: edge.kind };
      }
    });
  }
  return { dist: dist, prev: prev };
}

function findRoute(fromId, toId) {
  const graph = buildGraph();
  const startKeys = Object.keys(graph).filter(function (k) { return k.split("|")[0] === fromId; });
  const endKeys   = Object.keys(graph).filter(function (k) { return k.split("|")[0] === toId; });
  if (startKeys.length === 0 || endKeys.length === 0) return null;

  const result = dijkstra(graph, startKeys);

  let bestKey = null;
  let bestDist = Infinity;
  endKeys.forEach(function (k) {
    if (result.dist[k] < bestDist) { bestDist = result.dist[k]; bestKey = k; }
  });
  if (bestKey === null) return null;

  const path = [bestKey];
  const kinds = [];
  let key = bestKey;
  while (result.prev[key]) {
    kinds.unshift(result.prev[key].kind);
    key = result.prev[key].from;
    path.unshift(key);
  }

  let transfers = 0;
  kinds.forEach(function (kind) { if (kind === "transfer") transfers++; });

  const stationsPassed = [];
  path.forEach(function (k) {
    const id = k.split("|")[0];
    if (stationsPassed[stationsPassed.length - 1] !== id) stationsPassed.push(id);
  });

  const steps = [];
  steps.push("Board the " + lineById[path[0].split("|")[1]].name + " at " + byId[fromId].name);
  const segments = [];
  for (let i = 0; i < kinds.length; i++) {
    const idA = path[i].split("|")[0];
    const idB = path[i + 1].split("|")[0];
    const lineB = path[i + 1].split("|")[1];
    if (kinds[i] === "transfer") {
      steps.push("Transfer at " + byId[idA].name + " to the " + lineById[lineB].name +
                 " (+" + CITY.settings.transferPenaltyMin + " min)");
    } else {
      segments.push({ a: idA, b: idB });
    }
  }
  steps.push("Get off at " + byId[toId].name);

  return { minutes: bestDist, transfers: transfers, stationsPassed: stationsPassed, steps: steps, segments: segments };
}

const svg = document.getElementById("map");

function makeGroup() {
  const g = document.createElementNS(SVG_NS, "g");
  svg.appendChild(g);
  return g;
}
const gRoute = makeGroup();
const gLines = makeGroup();
const gDots  = makeGroup();

const lineSegments = [];
CITY.lines.forEach(function (line) {
  for (let i = 0; i < line.stations.length - 1; i++) {
    const el = document.createElementNS(SVG_NS, "line");
    el.setAttribute("stroke", line.color);
    el.setAttribute("stroke-width", 6);
    el.setAttribute("stroke-linecap", "round");
    gLines.appendChild(el);
    lineSegments.push({ el: el, a: byId[line.stations[i]], b: byId[line.stations[i + 1]] });
  }
});

function updateLines() {
  lineSegments.forEach(function (s) {
    s.el.setAttribute("x1", toPixelX(s.a.x));
    s.el.setAttribute("y1", toPixelY(s.a.y));
    s.el.setAttribute("x2", toPixelX(s.b.x));
    s.el.setAttribute("y2", toPixelY(s.b.y));
  });
}

function moveElements(area) {
  const px = toPixelX(area.x);
  const py = toPixelY(area.y);
  area.dotEl.setAttribute("cx", px);
  area.dotEl.setAttribute("cy", py);
  if (area.side === "left") {
    area.labelEl.setAttribute("x", px - 12);
    area.labelEl.setAttribute("text-anchor", "end");
  } else {
    area.labelEl.setAttribute("x", px + 12);
  }
  area.labelEl.setAttribute("y", py + 4);
}

CITY.areas.forEach(function (area) {
  const dot = document.createElementNS(SVG_NS, "circle");
  dot.setAttribute("r", area.onLine ? 8 : 5);
  dot.setAttribute("fill", area.onLine ? "white" : "#9aa0a6");
  dot.setAttribute("stroke", "#1C2733");
  dot.setAttribute("stroke-width", 2);
  dot.style.cursor = area.onLine ? "grab" : "default";

  const label = document.createElementNS(SVG_NS, "text");
  label.setAttribute("font-size", 11);
  label.setAttribute("font-weight", area.onLine ? "bold" : "normal");
  label.setAttribute("fill", "#1C2733");
  label.style.pointerEvents = "none";
  label.textContent = area.name;

  area.dotEl = dot;
  area.labelEl = label;
  gDots.appendChild(dot);
  gDots.appendChild(label);
  moveElements(area);

  if (area.onLine) {
    dot.addEventListener("mousedown", function (event) {
      dragging = area;
      event.preventDefault();
    });
  }
});

let dragging = null;

svg.addEventListener("mousemove", function (event) {
  if (dragging === null) return;
  const box = svg.getBoundingClientRect();
  const scale = box.width > 0 ? SIZE / box.width : 1;
  const px = (event.clientX - box.left) * scale;
  const py = (event.clientY - box.top) * scale;
  dragging.x = clamp(toScaleX(px));
  dragging.y = clamp(toScaleY(py));
  moveElements(dragging);
  updateLines();
  showRoute();
});

window.addEventListener("mouseup", function () { dragging = null; });

const fromSelect = document.getElementById("fromSelect");
const toSelect = document.getElementById("toSelect");
const resultBox = document.getElementById("result");
const resetBtn = document.getElementById("resetBtn");

CITY.areas.forEach(function (area) {
  const text = area.onLine ? area.name : area.name + " (no line yet)";
  fromSelect.add(new Option(text, area.id));
  toSelect.add(new Option(text, area.id));
});
fromSelect.value = "virar";
toSelect.value = "naigaon";

function clearRouteHighlight() {
  while (gRoute.firstChild) gRoute.removeChild(gRoute.firstChild);
}

function showRoute() {
  clearRouteHighlight();
  const fromId = fromSelect.value;
  const toId = toSelect.value;

  if (fromId === toId) {
    resultBox.innerHTML = "<p>Please choose two different places.</p>";
    return;
  }
  const route = findRoute(fromId, toId);
  if (route === null) {
    resultBox.innerHTML = "<p><b>No route.</b> At least one of these places is not on any metro line yet.</p>";
    return;
  }

  route.segments.forEach(function (seg) {
    const a = byId[seg.a];
    const b = byId[seg.b];
    const el = document.createElementNS(SVG_NS, "line");
    el.setAttribute("x1", toPixelX(a.x));
    el.setAttribute("y1", toPixelY(a.y));
    el.setAttribute("x2", toPixelX(b.x));
    el.setAttribute("y2", toPixelY(b.y));
    el.setAttribute("stroke", ROUTE_COLOR);
    el.setAttribute("stroke-width", 16);
    el.setAttribute("stroke-linecap", "round");
    el.setAttribute("opacity", 0.85);
    gRoute.appendChild(el);
  });

  const names = route.stationsPassed.map(function (id) { return byId[id].name; });
  let html = "<p class='big'>" + Math.round(route.minutes) + " min</p>";
  html += "<p><b>Transfers:</b> " + route.transfers + " &nbsp; <b>Stations passed:</b> " + names.length + "</p>";
  html += "<ol>" + route.steps.map(function (s) { return "<li>" + s + "</li>"; }).join("") + "</ol>";
  html += "<p class='small'>Path: " + names.join(" &rarr; ") + "</p>";
  resultBox.innerHTML = html;
}

fromSelect.addEventListener("change", showRoute);
toSelect.addEventListener("change", showRoute);

resetBtn.addEventListener("click", function () {
  CITY.areas.forEach(function (area) {
    area.x = area.startX;
    area.y = area.startY;
    moveElements(area);
  });
  updateLines();
  showRoute();
});

updateLines();
showRoute();