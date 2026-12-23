const designBtn = document.getElementById("designBtn");
const restoreBtn = document.getElementById("restoreBtn");
const designSummary = document.getElementById("designSummary");

const DESIGNER = {
  lineCount: 3,
  noMetroMinutes: 45,
  maxRounds: 15,
  nearestGreedy: 10,
  nearestImprove: 6
};

const DESIGN_STYLES = [
  { id: "red",   name: "Red line",   color: "#D6322E" },
  { id: "blue",  name: "Blue line",  color: "#1F5FA8" },
  { id: "green", name: "Green line", color: "#2E8B57" }
];

function designCopyLines(lines) {
  return lines.map(function (line) {
    return { id: line.id, name: line.name, color: line.color, stations: line.stations.slice() };
  });
}

const sampleLines = designCopyLines(CITY.lines);

function designPathsToLines(paths) {
  return paths.map(function (path, i) {
    const style = DESIGN_STYLES[i];
    return { id: style.id, name: style.name, color: style.color, stations: path.slice() };
  });
}

function designEdgeCost(idA, idB) {
  const a = byId[idA];
  const b = byId[idB];
  const hits = crossingsOf(a, b).length;
  return distanceKm(a, b) * (1 + hits * (CITY.settings.crossingMultiplier - 1));
}

function designTotalCost(paths) {
  let total = 0;
  paths.forEach(function (path) {
    for (let i = 0; i < path.length - 1; i++) {
      total += designEdgeCost(path[i], path[i + 1]);
    }
  });
  return total;
}

function designStationSet(paths) {
  const set = {};
  paths.forEach(function (path) {
    path.forEach(function (id) { set[id] = true; });
  });
  return set;
}

function designServedSet(stationSet) {
  const served = {};
  CITY.areas.forEach(function (area) {
    if (stationSet[area.id]) { served[area.id] = true; return; }
    for (const id in stationSet) {
      if (distanceKm(area, byId[id]) <= CITY.settings.walkRadiusKm) {
        served[area.id] = true;
        return;
      }
    }
  });
  return served;
}

function designGain(newIds, served) {
  let gain = 0;
  CITY.areas.forEach(function (area) {
    if (served[area.id]) return;
    const reached = newIds.some(function (id) {
      return id === area.id || distanceKm(area, byId[id]) <= CITY.settings.walkRadiusKm;
    });
    if (reached) gain += areaWeight(area);
  });
  return gain;
}

function designHub() {
  let best = null;
  let bestSum = Infinity;
  CITY.areas.forEach(function (a) {
    let sum = 0;
    CITY.areas.forEach(function (b) { sum += areaWeight(b) * distanceKm(a, b); });
    if (sum < bestSum) { bestSum = sum; best = a; }
  });
  return best.id;
}

function designTurnOk(path, atFront, candidateId) {
  const last = byId[atFront ? path[0] : path[path.length - 1]];
  const prev = byId[atFront ? path[1] : path[path.length - 2]];
  const cand = byId[candidateId];
  const v1x = (last.x - prev.x) * CITY.settings.widthKm;
  const v1y = (last.y - prev.y) * CITY.settings.heightKm;
  const v2x = (cand.x - last.x) * CITY.settings.widthKm;
  const v2y = (cand.y - last.y) * CITY.settings.heightKm;
  return v1x * v2x + v1y * v2y > 0;
}

function designPathOk(path) {
  for (let i = 1; i < path.length - 1; i++) {
    const a = byId[path[i - 1]];
    const b = byId[path[i]];
    const c = byId[path[i + 1]];
    const v1x = (b.x - a.x) * CITY.settings.widthKm;
    const v1y = (b.y - a.y) * CITY.settings.heightKm;
    const v2x = (c.x - b.x) * CITY.settings.widthKm;
    const v2y = (c.y - b.y) * CITY.settings.heightKm;
    if (v1x * v2x + v1y * v2y <= 0) return false;
  }
  return true;
}

function designHasDuplicates(paths) {
  const seen = {};
  for (let p = 0; p < paths.length; p++) {
    for (let i = 0; i < paths[p].length - 1; i++) {
      const a = paths[p][i];
      const b = paths[p][i + 1];
      const key = a < b ? a + "|" + b : b + "|" + a;
      if (seen[key]) return true;
      seen[key] = true;
    }
  }
  return false;
}

function designScoreLines(lines) {
  const saved = CITY.lines;
  CITY.lines = lines;
  markLines();

  const graph = buildGraph();
  const access = CITY.areas.map(function (area) { return accessStation(area); });
  const cache = {};
  let sumWeight = 0;
  let sumTime = 0;

  for (let i = 0; i < CITY.areas.length; i++) {
    for (let j = i + 1; j < CITY.areas.length; j++) {
      const weight = areaWeight(CITY.areas[i]) * areaWeight(CITY.areas[j]);
      let minutes = DESIGNER.noMetroMinutes;
      if (access[i] !== null && access[j] !== null) {
        const from = access[i].station.id;
        const to = access[j].station.id;
        if (from === to) {
          minutes = 0;
        } else {
          if (!cache[from]) cache[from] = tripsFrom(graph, from);
          const trip = cache[from][to];
          if (trip) minutes = Math.min(trip.minutes, DESIGNER.noMetroMinutes);
        }
      }
      sumWeight += weight;
      sumTime += weight * minutes;
    }
  }

  CITY.lines = saved;
  markLines();
  return sumTime / sumWeight;
}

function designScore(paths) {
  return designScoreLines(designPathsToLines(paths));
}

function designNearest(endId, path, count) {
  return CITY.areas
    .filter(function (c) { return path.indexOf(c.id) === -1; })
    .sort(function (a, b) { return distanceKm(byId[endId], a) - distanceKm(byId[endId], b); })
    .slice(0, count)
    .map(function (c) { return c.id; });
}

function designGreedy(budget) {
  const paths = [];
  let cost = 0;
  let score = DESIGNER.noMetroMinutes;
  const hub = designHub();

  let first = null;
  CITY.areas.forEach(function (c) {
    if (c.id === hub) return;
    const edge = designEdgeCost(hub, c.id);
    if (cost + edge > budget) return;
    const reduction = score - designScore([[hub, c.id]]);
    const ratio = reduction / edge;
    if (reduction > 0 && (first === null || ratio > first.ratio)) {
      first = { path: [hub, c.id], cost: edge, ratio: ratio };
    }
  });
  if (first === null) return paths;
  paths.push(first.path);
  cost += first.cost;
  score = designScore(paths);

  while (paths.length < DESIGNER.lineCount) {
    const stations = designStationSet(paths);
    let best = null;
    Object.keys(stations).forEach(function (startId) {
      CITY.areas.forEach(function (c) {
        if (stations[c.id]) return;
        const edge = designEdgeCost(startId, c.id);
        if (cost + edge > budget) return;
        const candidate = paths.concat([[startId, c.id]]);
        const reduction = score - designScore(candidate);
        const ratio = reduction / edge;
        if (reduction > 0 && (best === null || ratio > best.ratio)) {
          best = { path: [startId, c.id], cost: edge, ratio: ratio };
        }
      });
    });
    if (best === null) break;
    paths.push(best.path);
    cost += best.cost;
    score = designScore(paths);
  }

  while (true) {
    let best = null;
    paths.forEach(function (path, lineIndex) {
      [true, false].forEach(function (atFront) {
        const endId = atFront ? path[0] : path[path.length - 1];
        designNearest(endId, path, DESIGNER.nearestGreedy).forEach(function (id) {
          const edge = designEdgeCost(endId, id);
          if (cost + edge > budget) return;
          const candidate = designChange(paths, lineIndex, atFront, "extend", id);
          if (!designPathOk(candidate[lineIndex]) || designHasDuplicates(candidate)) return;
          const reduction = score - designScore(candidate);
          const ratio = reduction / edge;
          if (reduction > 0 && (best === null || ratio > best.ratio)) {
            best = { paths: candidate, cost: edge, ratio: ratio };
          }
        });
      });
    });
    if (best === null) break;
    paths.length = 0;
    best.paths.forEach(function (p) { paths.push(p); });
    cost += best.cost;
    score = designScore(paths);
  }

  return paths;
}

function designChange(paths, lineIndex, atFront, kind, id) {
  const copy = paths.map(function (path) { return path.slice(); });
  const path = copy[lineIndex];
  if (kind === "remove" || kind === "replace") {
    if (atFront) path.shift(); else path.pop();
  }
  if (kind === "extend" || kind === "replace") {
    if (atFront) path.unshift(id); else path.push(id);
  }
  return copy;
}

function designImprove(paths, budget) {
  let current = paths;
  let currentScore = designScore(current);

  for (let round = 0; round < DESIGNER.maxRounds; round++) {
    let best = null;
    current.forEach(function (path, lineIndex) {
      [true, false].forEach(function (atFront) {
        const endId = atFront ? path[0] : path[path.length - 1];
        const tries = [];
        if (path.length > 2) tries.push({ kind: "remove", id: null });
        designNearest(endId, path, DESIGNER.nearestImprove).forEach(function (id) {
          tries.push({ kind: "extend", id: id });
          if (path.length > 2) tries.push({ kind: "replace", id: id });
        });
        tries.forEach(function (t) {
          const candidate = designChange(current, lineIndex, atFront, t.kind, t.id);
          if (!designPathOk(candidate[lineIndex]) || designHasDuplicates(candidate)) return;
          if (designTotalCost(candidate) > budget + 1e-9) return;
          const score = designScore(candidate);
          if (best === null || score < best.score) best = { paths: candidate, score: score };
        });
      });
    });
    if (best === null || best.score > currentScore - 0.01) break;
    current = best.paths;
    currentScore = best.score;
  }
  return current;
}

function stationNames(path) {
  return path.map(function (id) { return byId[id].name; }).join(" &rarr; ");
}

function runDesigner() {
  const started = Date.now();
  const budget = CITY.settings.budgetKm;
  const before = designScoreLines(CITY.lines);

  let paths = designGreedy(budget);
  if (paths.length === 0) {
    designSummary.innerHTML = "<p class='warn'>The budget is too small to build even one line.</p>";
    return;
  }
  const greedyScore = designScore(paths);
  paths = designImprove(paths, budget);
  const finalScore = designScore(paths);

  CITY.lines = designPathsToLines(paths);
  rebuildNetwork();

  let html = "<p class='small'><b>Designed " + paths.length + " line(s)</b> in " + (Date.now() - started) +
             " ms, using " + designTotalCost(paths).toFixed(1) + " of " + budget + " km.</p>";
  html += "<ul class='small'>" + CITY.lines.map(function (line) {
    return "<li><b>" + line.name + ":</b> " + stationNames(line.stations) + "</li>";
  }).join("") + "</ul>";
  html += "<p class='small'>Score (lower is better): before " + before.toFixed(1) +
          ", first greedy plan " + greedyScore.toFixed(1) + ", after improving " + finalScore.toFixed(1) + ".</p>";
  if (paths.length < DESIGNER.lineCount) {
    html += "<p class='warn'>Only " + paths.length + " line(s) fit in this budget.</p>";
  }
  html += "<p class='small'>Score = average trip time over all pairs of areas. A pair with no metro service counts as " +
          DESIGNER.noMetroMinutes + " minutes (an assumption), so covering more areas lowers the score. " +
          (CITY.areas.some(function (a) { return a.population > 0; })
            ? "Areas are weighted by population."
            : "Population data is not added yet, so every area counts equally.") + "</p>";
  designSummary.innerHTML = html;
}

designBtn.addEventListener("click", runDesigner);

restoreBtn.addEventListener("click", function () {
  CITY.lines = designCopyLines(sampleLines);
  rebuildNetwork();
  designSummary.innerHTML = "<p class='small'>Sample lines restored.</p>";
});