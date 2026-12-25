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

function markLines() {
  CITY.areas.forEach(function (area) { area.onLine = false; });
  Object.keys(lineById).forEach(function (id) { delete lineById[id]; });
  CITY.lines.forEach(function (line) {
    lineById[line.id] = line;
    line.stations.forEach(function (id) { byId[id].onLine = true; });
  });
}

markLines();

function distanceKm(a, b) {
  const dx = (a.x - b.x) * CITY.settings.widthKm;
  const dy = (a.y - b.y) * CITY.settings.heightKm;
  return Math.sqrt(dx * dx + dy * dy);
}

function rideMinutes(a, b) {
  return distanceKm(a, b) / CITY.settings.speedKmph * 60;
}

function orientation(p, q, r) {
  return (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
}

function crossingPoint(p1, p2, p3, p4) {
  const o1 = orientation(p1, p2, p3);
  const o2 = orientation(p1, p2, p4);
  const o3 = orientation(p3, p4, p1);
  const o4 = orientation(p3, p4, p2);
  if (o1 * o2 < 0 && o3 * o4 < 0) {
    const t = o3 / (o3 - o4);
    return [p1[0] + t * (p2[0] - p1[0]), p1[1] + t * (p2[1] - p1[1])];
  }
  return null;
}

function crossingsOf(a, b) {
  const hits = [];
  const p1 = [a.x, a.y];
  const p2 = [b.x, b.y];
  CITY.barriers.forEach(function (barrier) {
    for (let i = 0; i < barrier.points.length - 1; i++) {
      const point = crossingPoint(p1, p2, barrier.points[i], barrier.points[i + 1]);
      if (point !== null) hits.push({ barrier: barrier, x: point[0], y: point[1] });
    }
  });
  return hits;
}

function trackStats() {
  let lengthKm = 0;
  let extraKm = 0;
  const crossings = [];
  CITY.lines.forEach(function (line) {
    for (let i = 0; i < line.stations.length - 1; i++) {
      const a = byId[line.stations[i]];
      const b = byId[line.stations[i + 1]];
      const km = distanceKm(a, b);
      const hits = crossingsOf(a, b);
      lengthKm += km;
      extraKm += km * hits.length * (CITY.settings.crossingMultiplier - 1);
      hits.forEach(function (hit) { crossings.push(hit); });
    }
  });
  return { lengthKm: lengthKm, extraKm: extraKm, costKm: lengthKm + extraKm, crossings: crossings };
}

function accessStation(area) {
  if (area.onLine) return { station: area, km: 0 };
  let best = null;
  CITY.areas.forEach(function (other) {
    if (!other.onLine) return;
    const km = distanceKm(area, other);
    if (km <= CITY.settings.walkRadiusKm && (best === null || km < best.km)) {
      best = { station: other, km: km };
    }
  });
  return best;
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

function tripsFrom(graph, stationId) {
  const startKeys = Object.keys(graph).filter(function (k) { return k.split("|")[0] === stationId; });
  const result = dijkstra(graph, startKeys);
  const trips = {};
  Object.keys(graph).forEach(function (endKey) {
    const targetId = endKey.split("|")[0];
    if (targetId === stationId || result.dist[endKey] === Infinity) return;
    if (trips[targetId] && trips[targetId].minutes <= result.dist[endKey]) return;
    let transfers = 0;
    let key = endKey;
    while (result.prev[key]) {
      if (result.prev[key].kind === "transfer") transfers++;
      key = result.prev[key].from;
    }
    trips[targetId] = { minutes: result.dist[endKey], transfers: transfers };
  });
  return trips;
}

function areaWeight(area) {
  if (area.population > 0) return area.population;
  if (area.weight > 0) return area.weight;
  return 1;
}

function weightNote() {
  if (CITY.areas.some(function (a) { return a.population > 0; })) {
    return "Areas are weighted by population.";
  }
  if (CITY.areas.some(function (a) { return a.weight > 0; })) {
    return "Areas are weighted by a rough relative-size estimate (1 to 5), not census data.";
  }
  return "Population data is not added yet, so every area counts equally.";
}

function computeMetrics() {
  const graph = buildGraph();
  const served = [];
  const unserved = [];
  CITY.areas.forEach(function (area) {
    const access = accessStation(area);
    if (access === null) unserved.push(area);
    else served.push({ area: area, stationId: access.station.id });
  });

  const tripCache = {};
  let sumWeight = 0;
  let sumTime = 0;
  let sumTransfers = 0;
  let unreachablePairs = 0;

  for (let i = 0; i < served.length; i++) {
    for (let j = i + 1; j < served.length; j++) {
      const a = served[i];
      const b = served[j];
      if (a.stationId === b.stationId) continue;
      if (!tripCache[a.stationId]) tripCache[a.stationId] = tripsFrom(graph, a.stationId);
      const trip = tripCache[a.stationId][b.stationId];
      if (!trip) { unreachablePairs++; continue; }
      const weight = areaWeight(a.area) * areaWeight(b.area);
      sumWeight += weight;
      sumTime += weight * trip.minutes;
      sumTransfers += weight * trip.transfers;
    }
  }

  const stats = trackStats();

  return {
    trackKm: stats.costKm,
    lengthKm: stats.lengthKm,
    extraKm: stats.extraKm,
    crossings: stats.crossings,
    budgetKm: CITY.settings.budgetKm,
    avgMinutes: sumWeight > 0 ? sumTime / sumWeight : null,
    avgTransfers: sumWeight > 0 ? sumTransfers / sumWeight : null,
    servedCount: served.length,
    unserved: unserved,
    unreachablePairs: unreachablePairs,
    usesPopulation: CITY.areas.some(function (area) { return area.population > 0; })
  };
}

const svg = document.getElementById("map");

function makeGroup() {
  const g = document.createElementNS(SVG_NS, "g");
  svg.appendChild(g);
  return g;
}
const gBarriers = makeGroup();
const gRoute = makeGroup();
const gLines = makeGroup();
const gMarks = makeGroup();
const gDots  = makeGroup();
const gDraft = makeGroup();
gDraft.style.pointerEvents = "none";
gMarks.style.pointerEvents = "none";

const lineSegments = [];

function rebuildLineSegments() {
  while (gLines.firstChild) gLines.removeChild(gLines.firstChild);
  lineSegments.length = 0;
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
}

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

function styleDot(area) {
  const size = area.weight > 0 ? area.weight : 3;
  area.dotEl.setAttribute("r", area.onLine ? 5.5 + size : 3.5 + 1.5 * size);
  area.dotEl.setAttribute("fill", area.onLine ? "white" : "#9aa0a6");
  area.dotEl.style.cursor = area.onLine ? "grab" : "default";
  area.labelEl.setAttribute("font-weight", area.onLine ? "bold" : "normal");
}

CITY.areas.forEach(function (area) {
  const dot = document.createElementNS(SVG_NS, "circle");
  dot.setAttribute("stroke", "#1C2733");
  dot.setAttribute("stroke-width", 2);

  const label = document.createElementNS(SVG_NS, "text");
  label.setAttribute("font-size", 11);
  label.setAttribute("fill", "#1C2733");
  label.style.pointerEvents = "none";
  label.textContent = area.name;

  area.dotEl = dot;
  area.labelEl = label;
  gDots.appendChild(dot);
  gDots.appendChild(label);
  styleDot(area);
  moveElements(area);

  dot.addEventListener("mousedown", function (event) {
    if (!area.onLine || drawing !== null) return;
    dragging = area;
    event.preventDefault();
  });
});

let dragging = null;
let drawing = null;
let barrierCounter = 0;

function eventToScale(event) {
  const box = svg.getBoundingClientRect();
  const scale = box.width > 0 ? SIZE / box.width : 1;
  const px = (event.clientX - box.left) * scale;
  const py = (event.clientY - box.top) * scale;
  return { x: clamp(toScaleX(px)), y: clamp(toScaleY(py)) };
}

svg.addEventListener("mousemove", function (event) {
  if (dragging === null) return;
  const p = eventToScale(event);
  dragging.x = p.x;
  dragging.y = p.y;
  moveElements(dragging);
  refreshAll();
});

window.addEventListener("mouseup", function () { dragging = null; });

const BARRIER_STYLE = {
  river:   { color: "#7FB3D5", width: 10, dash: "" },
  highway: { color: "#555555", width: 6,  dash: "" },
  railway: { color: "#6B7480", width: 3,  dash: "8 5" }
};

function pointsToText(points) {
  return points.map(function (p) { return toPixelX(p[0]) + "," + toPixelY(p[1]); }).join(" ");
}

function drawBarriers() {
  while (gBarriers.firstChild) gBarriers.removeChild(gBarriers.firstChild);
  CITY.barriers.forEach(function (barrier) {
    const style = BARRIER_STYLE[barrier.type];
    const el = document.createElementNS(SVG_NS, "polyline");
    el.setAttribute("points", pointsToText(barrier.points));
    el.setAttribute("fill", "none");
    el.setAttribute("stroke", style.color);
    el.setAttribute("stroke-width", style.width);
    el.setAttribute("stroke-linecap", "round");
    el.setAttribute("stroke-linejoin", "round");
    if (style.dash) el.setAttribute("stroke-dasharray", style.dash);
    gBarriers.appendChild(el);
  });
}

function drawMarks(crossings) {
  while (gMarks.firstChild) gMarks.removeChild(gMarks.firstChild);
  crossings.forEach(function (hit) {
    const el = document.createElementNS(SVG_NS, "circle");
    el.setAttribute("cx", toPixelX(hit.x));
    el.setAttribute("cy", toPixelY(hit.y));
    el.setAttribute("r", 7);
    el.setAttribute("fill", "white");
    el.setAttribute("stroke", ROUTE_COLOR);
    el.setAttribute("stroke-width", 3);
    gMarks.appendChild(el);
  });
}

function drawDraft() {
  while (gDraft.firstChild) gDraft.removeChild(gDraft.firstChild);
  if (drawing === null || drawing.points.length === 0) return;
  if (drawing.points.length > 1) {
    const line = document.createElementNS(SVG_NS, "polyline");
    line.setAttribute("points", pointsToText(drawing.points));
    line.setAttribute("fill", "none");
    line.setAttribute("stroke", ROUTE_COLOR);
    line.setAttribute("stroke-width", 4);
    line.setAttribute("stroke-dasharray", "6 4");
    gDraft.appendChild(line);
  }
  drawing.points.forEach(function (p) {
    const dot = document.createElementNS(SVG_NS, "circle");
    dot.setAttribute("cx", toPixelX(p[0]));
    dot.setAttribute("cy", toPixelY(p[1]));
    dot.setAttribute("r", 4);
    dot.setAttribute("fill", ROUTE_COLOR);
    gDraft.appendChild(dot);
  });
}

const barrierType = document.getElementById("barrierType");
const drawBtn = document.getElementById("drawBtn");
const doneBtn = document.getElementById("doneBtn");
const undoBtn = document.getElementById("undoBtn");
const clearBtn = document.getElementById("clearBtn");
const drawHint = document.getElementById("drawHint");
const barrierList = document.getElementById("barrierList");

function showBarrierPanel() {
  if (drawing === null) {
    drawHint.textContent = "Choose a type and press Draw barrier. Then click points on the map.";
  } else {
    drawHint.textContent = "Drawing a " + drawing.type + ": " + drawing.points.length +
                           " point(s). Click the map to add points, then press Done.";
  }
  svg.style.cursor = drawing === null ? "default" : "crosshair";
  barrierList.innerHTML = CITY.barriers.map(function (b) {
    return "<li>" + b.name + " (" + b.type + (b.userDrawn ? ", drawn by you" : "") + ")</li>";
  }).join("");
}

svg.addEventListener("click", function (event) {
  if (drawing === null) return;
  const p = eventToScale(event);
  drawing.points.push([p.x, p.y]);
  drawDraft();
  showBarrierPanel();
});

drawBtn.addEventListener("click", function () {
  drawing = { type: barrierType.value, points: [] };
  drawDraft();
  showBarrierPanel();
});

doneBtn.addEventListener("click", function () {
  if (drawing === null) return;
  if (drawing.points.length >= 2) {
    barrierCounter++;
    CITY.barriers.push({
      id: "drawn" + barrierCounter,
      name: drawing.type.charAt(0).toUpperCase() + drawing.type.slice(1) + " " + barrierCounter,
      type: drawing.type,
      userDrawn: true,
      points: drawing.points
    });
  }
  drawing = null;
  drawDraft();
  drawBarriers();
  showBarrierPanel();
  refreshAll();
});

undoBtn.addEventListener("click", function () {
  if (drawing === null) return;
  drawing.points.pop();
  drawDraft();
  showBarrierPanel();
});

clearBtn.addEventListener("click", function () {
  CITY.barriers = CITY.barriers.filter(function (b) { return !b.userDrawn; });
  drawing = null;
  drawDraft();
  drawBarriers();
  showBarrierPanel();
  refreshAll();
});

const fromSelect = document.getElementById("fromSelect");
const toSelect = document.getElementById("toSelect");
const resultBox = document.getElementById("result");
const resetBtn = document.getElementById("resetBtn");
const metricsBox = document.getElementById("metrics");
const budgetSlider = document.getElementById("budgetSlider");
const budgetLabel = document.getElementById("budgetLabel");

function fillSelects() {
  const fromValue = fromSelect.value || "virar";
  const toValue = toSelect.value || "naigaon";
  fromSelect.innerHTML = "";
  toSelect.innerHTML = "";
  CITY.areas.forEach(function (area) {
    const text = area.onLine ? area.name : area.name + " (not on a line)";
    fromSelect.add(new Option(text, area.id));
    toSelect.add(new Option(text, area.id));
  });
  fromSelect.value = fromValue;
  toSelect.value = toValue;
}

function rebuildNetwork() {
  markLines();
  rebuildLineSegments();
  CITY.areas.forEach(styleDot);
  fillSelects();
  refreshAll();
}

budgetSlider.value = CITY.settings.budgetKm;
budgetLabel.textContent = CITY.settings.budgetKm + " km";

function clearRouteHighlight() {
  while (gRoute.firstChild) gRoute.removeChild(gRoute.firstChild);
}

function showMetrics() {
  const m = computeMetrics();
  const over = m.trackKm > m.budgetKm;
  const percent = Math.min(100, m.trackKm / m.budgetKm * 100);

  drawMarks(m.crossings);

  let html = "<div class='metric'><span>Track cost</span><b>" + m.trackKm.toFixed(1) + " / " + m.budgetKm + " km</b></div>";
  html += "<div class='bar'><div class='fill" + (over ? " over" : "") + "' style='width:" + percent + "%'></div></div>";
  if (over) html += "<p class='warn'>Over budget by " + (m.trackKm - m.budgetKm).toFixed(1) + " km</p>";

  html += "<p class='small'>Track length " + m.lengthKm.toFixed(1) + " km" +
          (m.crossings.length > 0
            ? " + " + m.extraKm.toFixed(1) + " km extra for " + m.crossings.length + " barrier crossing" +
              (m.crossings.length > 1 ? "s" : "")
            : ", no barrier crossings") + ".</p>";

  html += "<div class='metric'><span>Average travel time</span><b>" +
          (m.avgMinutes === null ? "-" : Math.round(m.avgMinutes) + " min") + "</b></div>";
  html += "<div class='metric'><span>Average transfers</span><b>" +
          (m.avgTransfers === null ? "-" : m.avgTransfers.toFixed(1)) + "</b></div>";
  html += "<div class='metric'><span>Areas served</span><b>" + m.servedCount + " of " + CITY.areas.length + "</b></div>";

  if (m.unserved.length === 0) {
    html += "<p class='small'>Unserved areas: none</p>";
  } else {
    html += "<p class='small'><b>Unserved areas (" + m.unserved.length + "):</b> " +
            m.unserved.map(function (a) { return a.name; }).join(", ") + "</p>";
  }
  html += "<p class='small'>" + weightNote() + " Dot size shows the same estimate.</p>";
  html += "<p class='small'>An area is served if it is a station or within " + CITY.settings.walkRadiusKm +
          " km of one. Times are station to station.</p>";
  if (m.unreachablePairs > 0) {
    html += "<p class='warn'>" + m.unreachablePairs + " pairs of areas are not connected.</p>";
  }
  metricsBox.innerHTML = html;
}

function showRoute() {
  clearRouteHighlight();
  const fromArea = byId[fromSelect.value];
  const toArea = byId[toSelect.value];

  if (fromArea === toArea) {
    resultBox.innerHTML = "<p>Please choose two different places.</p>";
    return;
  }

  const fromAccess = accessStation(fromArea);
  const toAccess = accessStation(toArea);
  if (fromAccess === null || toAccess === null) {
    const missing = [];
    if (fromAccess === null) missing.push(fromArea.name);
    if (toAccess === null) missing.push(toArea.name);
    resultBox.innerHTML = "<p><b>No route.</b> " + missing.join(" and ") + " is more than " +
                          CITY.settings.walkRadiusKm + " km from any station.</p>";
    return;
  }
  if (fromAccess.station === toAccess.station) {
    resultBox.innerHTML = "<p>These two places use the same station (" + fromAccess.station.name + ").</p>";
    return;
  }

  const route = findRoute(fromAccess.station.id, toAccess.station.id);
  if (route === null) {
    resultBox.innerHTML = "<p><b>No route.</b> These stations are not connected.</p>";
    return;
  }

  if (fromAccess.km > 0) {
    route.steps.unshift("Walk from " + fromArea.name + " to " + fromAccess.station.name +
                        " (" + fromAccess.km.toFixed(1) + " km, not counted in the time)");
  }
  if (toAccess.km > 0) {
    route.steps.push("Walk from " + toAccess.station.name + " to " + toArea.name +
                     " (" + toAccess.km.toFixed(1) + " km, not counted in the time)");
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

function refreshAll() {
  updateLines();
  showRoute();
  showMetrics();
}

fromSelect.addEventListener("change", showRoute);
toSelect.addEventListener("change", showRoute);

budgetSlider.addEventListener("input", function () {
  CITY.settings.budgetKm = Number(budgetSlider.value);
  budgetLabel.textContent = CITY.settings.budgetKm + " km";
  showMetrics();
});

resetBtn.addEventListener("click", function () {
  CITY.areas.forEach(function (area) {
    area.x = area.startX;
    area.y = area.startY;
    moveElements(area);
  });
  refreshAll();
});

drawBarriers();
showBarrierPanel();
rebuildNetwork();