const manualInputs = [
  document.getElementById("manual1"),
  document.getElementById("manual2"),
  document.getElementById("manual3")
];
const applyBtn = document.getElementById("applyBtn");
const compareBtn = document.getElementById("compareBtn");
const manualMessage = document.getElementById("manualMessage");

function manualFindArea(text) {
  const clean = text.trim().toLowerCase();
  if (clean === "") return null;
  const found = CITY.areas.find(function (area) {
    const name = area.name.toLowerCase();
    return clean === area.id || clean === name || clean === name.replace(" station", "");
  });
  return found || null;
}

function manualParse() {
  const lines = [];
  const errors = [];

  manualInputs.forEach(function (input, index) {
    const raw = input.value.trim();
    if (raw === "") return;
    const names = raw.split(/,|->|\u2192|>/).map(function (s) { return s.trim(); })
      .filter(function (s) { return s !== ""; });
    const ids = [];
    names.forEach(function (name) {
      const area = manualFindArea(name);
      if (area === null) {
        errors.push("Line " + (index + 1) + ": I do not know \"" + name + "\".");
      } else if (ids.indexOf(area.id) !== -1) {
        errors.push("Line " + (index + 1) + ": " + area.name + " appears twice.");
      } else {
        ids.push(area.id);
      }
    });
    if (ids.length < 2) errors.push("Line " + (index + 1) + " needs at least 2 stations.");
    lines.push(ids);
  });

  if (lines.length === 0 && errors.length === 0) errors.push("Type at least one line.");
  return { lines: lines, errors: errors };
}

function manualApply() {
  const result = manualParse();
  if (result.errors.length > 0) {
    manualMessage.innerHTML = "<p class='warn'>" + result.errors.join("<br>") + "</p>" +
      "<p class='small'>Known names: " + CITY.areas.map(function (a) { return a.name; }).join(", ") + ".</p>";
    return false;
  }

  CITY.lines = designPathsToLines(result.lines);
  rebuildNetwork();

  const stats = trackStats();
  const budget = CITY.settings.budgetKm;
  let html = "<p class='small'>Applied " + result.lines.length + " line(s). Track cost " +
             stats.costKm.toFixed(1) + " of " + budget + " km. Score of your lines (lower is better): " +
             designScoreLines(CITY.lines).toFixed(1) + ".</p>";
  if (stats.costKm > budget) {
    html += "<p class='warn'>Over budget by " + (stats.costKm - budget).toFixed(1) + " km.</p>";
  }
  manualMessage.innerHTML = html;
  return true;
}

applyBtn.addEventListener("click", manualApply);

compareBtn.addEventListener("click", function () {
  if (!manualApply()) return;
  saveLayout("A");
  runDesigner();
  saveLayout("B");
  manualMessage.innerHTML += "<p class='small'>Your lines are saved as Layout A and the designer's lines as Layout B. " +
                             "Read the comparison under Layouts.</p>";
});