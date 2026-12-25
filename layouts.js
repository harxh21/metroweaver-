const STORAGE_KEY = "metroweaver.layouts.v2";
const layouts = { A: null, B: null };

const saveABtn = document.getElementById("saveA");
const saveBBtn = document.getElementById("saveB");
const loadABtn = document.getElementById("loadA");
const loadBBtn = document.getElementById("loadB");
const compareBox = document.getElementById("compareBox");
const verdictBox = document.getElementById("verdictBox");

function takeSnapshot() {
  const positions = {};
  CITY.areas.forEach(function (area) { positions[area.id] = [area.x, area.y]; });

  const drawn = CITY.barriers
    .filter(function (b) { return b.userDrawn; })
    .map(function (b) {
      return {
        id: b.id,
        name: b.name,
        type: b.type,
        userDrawn: true,
        points: b.points.map(function (p) { return [p[0], p[1]]; })
      };
    });

  const m = computeMetrics();
  return {
    savedAt: new Date().toLocaleTimeString(),
    positions: positions,
    lines: CITY.lines.map(function (line) {
      return { id: line.id, name: line.name, color: line.color, stations: line.stations.slice() };
    }),
    barriers: drawn,
    budgetKm: CITY.settings.budgetKm,
    metrics: {
      score: designScoreLines(CITY.lines),
      trackCost: m.trackKm,
      budgetKm: m.budgetKm,
      avgMinutes: m.avgMinutes,
      avgTransfers: m.avgTransfers,
      served: m.servedCount,
      crossings: m.crossings.length,
      unserved: m.unserved.map(function (a) { return a.name; })
    }
  };
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      A: layouts.A,
      B: layouts.B,
      verdict: verdictBox.value
    }));
  } catch (error) {
  }
}

function restore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    layouts.A = saved.A || null;
    layouts.B = saved.B || null;
    verdictBox.value = saved.verdict || "";
  } catch (error) {
  }
}

function saveLayout(key) {
  layouts[key] = takeSnapshot();
  persist();
  renderCompare();
}

function loadLayout(key) {
  const layout = layouts[key];
  if (!layout) return;

  Object.keys(layout.positions).forEach(function (id) {
    const area = byId[id];
    if (!area) return;
    area.x = layout.positions[id][0];
    area.y = layout.positions[id][1];
    moveElements(area);
  });

  CITY.barriers = CITY.barriers
    .filter(function (b) { return !b.userDrawn; })
    .concat(layout.barriers.map(function (b) {
      return {
        id: b.id,
        name: b.name,
        type: b.type,
        userDrawn: true,
        points: b.points.map(function (p) { return [p[0], p[1]]; })
      };
    }));

  if (layout.lines) {
    CITY.lines = layout.lines.map(function (line) {
      return { id: line.id, name: line.name, color: line.color, stations: line.stations.slice() };
    });
  }

  CITY.settings.budgetKm = layout.budgetKm;
  budgetSlider.value = layout.budgetKm;
  budgetLabel.textContent = layout.budgetKm + " km";

  drawBarriers();
  showBarrierPanel();
  rebuildNetwork();
}

function fmtMinutes(v) { return v === null ? "-" : Math.round(v) + " min"; }
function fmtTransfers(v) { return v === null ? "-" : v.toFixed(1); }

function compareRows(a, b) {
  return [
    { label: "Overall score", a: a.score, b: b.score, show: function (v) { return v.toFixed(1); }, better: "lower" },
    { label: "Track cost", a: a.trackCost, b: b.trackCost, show: function (v) { return v.toFixed(1) + " km"; }, better: "lower" },
    { label: "Average travel time", a: a.avgMinutes, b: b.avgMinutes, show: fmtMinutes, better: "lower" },
    { label: "Average transfers", a: a.avgTransfers, b: b.avgTransfers, show: fmtTransfers, better: "lower" },
    { label: "Areas served", a: a.served, b: b.served, show: function (v) { return v + " of " + CITY.areas.length; }, better: "higher" },
    { label: "Barrier crossings", a: a.crossings, b: b.crossings, show: function (v) { return String(v); }, better: "lower" }
  ];
}

function winner(row) {
  if (row.a === null || row.b === null) return null;
  const diff = row.a - row.b;
  if (Math.abs(diff) < 0.05) return null;
  const aWins = row.better === "lower" ? diff < 0 : diff > 0;
  return aWins ? "A" : "B";
}

function renderCompare() {
  loadABtn.disabled = layouts.A === null;
  loadBBtn.disabled = layouts.B === null;

  if (layouts.A === null && layouts.B === null) {
    compareBox.innerHTML = "<p class='small'>Save the current design as Layout A, change something (move a station or add a barrier), then save it as Layout B to compare them.</p>";
    return;
  }
  if (layouts.A === null || layouts.B === null) {
    const have = layouts.A === null ? "B" : "A";
    const need = have === "A" ? "B" : "A";
    compareBox.innerHTML = "<p class='small'>Layout " + have + " is saved. Change the design and save it as Layout " + need + " to compare.</p>";
    return;
  }

  const rows = compareRows(layouts.A.metrics, layouts.B.metrics);
  let winsA = 0;
  let winsB = 0;
  let html = "<table class='cmp'><tr><th></th><th>Layout A</th><th>Layout B</th></tr>";
  rows.forEach(function (row) {
    const w = winner(row);
    if (w === "A") winsA++;
    if (w === "B") winsB++;
    html += "<tr><td>" + row.label + "</td>" +
            "<td class='" + (w === "A" ? "better" : "") + "'>" + (row.a === null ? "-" : row.show(row.a)) + "</td>" +
            "<td class='" + (w === "B" ? "better" : "") + "'>" + (row.b === null ? "-" : row.show(row.b)) + "</td></tr>";
  });
  html += "<tr><td>Unserved areas</td><td>" + layouts.A.metrics.unserved.length + "</td><td>" + layouts.B.metrics.unserved.length + "</td></tr>";
  html += "</table>";
  html += "<p class='small'>Better value is highlighted. Layout A wins " + winsA + " measure(s), Layout B wins " + winsB + ".</p>";
  html += "<p class='small'>Saved A at " + layouts.A.savedAt + ", B at " + layouts.B.savedAt + ".</p>";
  compareBox.innerHTML = html;
}

saveABtn.addEventListener("click", function () { saveLayout("A"); });
saveBBtn.addEventListener("click", function () { saveLayout("B"); });
loadABtn.addEventListener("click", function () { loadLayout("A"); });
loadBBtn.addEventListener("click", function () { loadLayout("B"); });
verdictBox.addEventListener("input", persist);

restore();
renderCompare();