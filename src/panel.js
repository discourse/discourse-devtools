import { evaluate } from "./bridge.js";
import { expression } from "./collect.js";
import { summary } from "./summary.js";
const $ = selector => document.querySelector(selector);
let snapshot;
let generation = 0;
const format = value => typeof value === "string" ? value : JSON.stringify(value, null, 2);
async function copy(text) {
  try { await navigator.clipboard.writeText(text); $("#status").textContent = "Copied to clipboard."; }
  catch { $("#status").textContent = "Clipboard access failed. Keep DevTools focused and try again."; }
}
function renderSettings() {
  const query = $("#query").value.toLowerCase();
  const source = $("#source").value;
  const rows = snapshot.settings.filter(setting => (!source || source === setting.source) && `${setting.name} ${format(setting.value)}`.toLowerCase().includes(query));
  $("#settings").replaceChildren();
  const fragment = document.createDocumentFragment();
  for (const setting of rows) {
    const row = document.createElement("tr");
    for (const [index, value] of [setting.name, format(setting.value), setting.source].entries()) {
      const cell = document.createElement("td");
      const element = index === 1 ? document.createElement("pre") : document.createElement("span");
      element.textContent = value;
      cell.append(element); row.append(cell);
    }
    const cell = document.createElement("td");
    const button = document.createElement("button");
    button.textContent = "Copy";
    button.setAttribute("aria-label", `Copy ${setting.name}`);
    button.addEventListener("click", () => copy(`${setting.name}: ${format(setting.value)}`));
    cell.append(button); row.append(cell); fragment.append(row);
  }
  $("#settings").append(fragment);
  $("#count").textContent = `${rows.length} / ${snapshot.settings.length}`;
  $("#empty").hidden = rows.length !== 0;
}
async function refresh() {
  const request = ++generation;
  snapshot = null;
  $("main").hidden = true;
  $("#copy").disabled = true;
  $("#status").textContent = "Reading the inspected page…";
  try {
    const result = await evaluate(expression);
    if (request !== generation) return;
    if (!result?.available) { $("#status").textContent = result?.reason || "No Discourse runtime found."; return; }
    snapshot = result;
    $("#context").replaceChildren();
    for (const [name, value] of Object.entries(result.context)) {
      const heading = document.createElement("h3"); heading.textContent = name;
      const content = document.createElement("pre"); content.textContent = format(value);
      $("#context").append(heading, content);
    }
    renderSettings();
    $("main").hidden = false;
    $("#copy").disabled = false;
    $("#status").textContent = `Snapshot: ${new Date(result.capturedAt).toLocaleTimeString()}. Refresh after navigating or changing settings.${result.unavailable.length ? ` Unavailable services: ${result.unavailable.join(", ")}.` : ""}`;
  } catch (error) {
    if (request === generation) $("#status").textContent = `Inspection failed: ${error.message}`;
  }
}
$("#refresh").addEventListener("click", refresh);
$("#copy").addEventListener("click", () => { if (snapshot) copy(summary(snapshot)); });
for (const selector of ["#query", "#source"]) $(selector).addEventListener("input", () => { if (snapshot) renderSettings(); });
const api = globalThis.browser ?? globalThis.chrome;
api.devtools.network.onNavigated.addListener(refresh);
refresh();
