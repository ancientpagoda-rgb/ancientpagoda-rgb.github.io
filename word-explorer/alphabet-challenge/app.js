import { analyzeCoverage, flattenInventory, formatPercent } from "./coverage.js";

const $ = (selector) => document.querySelector(selector);
const DRAFT_KEY = "word-explorer-alphabet-drafts-v1";

const state = {
  scripts: [],
  scriptsById: {},
  pangrams: [],
  script: null,
  analysis: null,
  selectedChar: null,
  drafts: loadDrafts(),
};

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[character]));
}

function loadDrafts() {
  try {
    const value = JSON.parse(localStorage.getItem(DRAFT_KEY) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function saveDrafts() {
  localStorage.setItem(DRAFT_KEY, JSON.stringify(state.drafts));
  renderDrafts();
}

function allLanguages() {
  return state.scripts.flatMap((script) => script.languages || []);
}

function languageFor(script, code) {
  const languages = [...(script?.languages || []), ...allLanguages()];
  return languages.find((language) => language.code === code) || script?.languages?.[0] || {
    name: "English", code: "en", speech: "en-US", direction: "ltr",
  };
}

function speak(text, script, languageCode) {
  const speech = window.WordExplorerSpeech;
  if (!speech) {
    alert("Speech playback is not available on this page.");
    return;
  }
  const language = languageFor(script, languageCode);
  speech.speak(text, { ...language, region: language.note || language.region || language.name });
}

function directionLabel(direction) {
  return direction === "rtl" ? "Right to left" : "Left to right";
}

function normalizationSummary(script) {
  const rules = script.normalization || {};
  const parts = [];
  if (rules.form) parts.push(rules.form);
  if (rules.foldCase) parts.push("case-folded");
  if (rules.ignoreMarks) parts.push("marks ignored");
  if (rules.map && Object.keys(rules.map).length) parts.push("variants mapped");
  if (rules.equivalents && Object.keys(rules.equivalents).length) parts.push("equivalent forms");
  if (rules.remove) parts.push("some characters removed");
  return parts.join(" · ") || "No normalization rules";
}

function requiredCount(script) {
  return flattenInventory(script).filter((entry) => entry.required).length;
}

function pangramsFor(scriptId) {
  return state.pangrams.filter((entry) => entry.script === scriptId);
}

function renderTabs() {
  $("#script-tabs").innerHTML = state.scripts.map((script) => `
    <button type="button" role="tab" class="script-tab" id="tab-${esc(script.id)}"
      aria-controls="script-panel" aria-selected="${script.id === state.script?.id}"
      data-script-id="${esc(script.id)}">
      <span class="tab-native" lang="${esc(script.languages?.[0]?.code || "")}">${esc(script.nativeName)}</span>
      <span class="tab-name">${esc(script.name)}</span>
    </button>`).join("");
}

function updateTabSelection() {
  document.querySelectorAll(".script-tab").forEach((tab) => {
    tab.setAttribute("aria-selected", String(tab.dataset.scriptId === state.script?.id));
  });
}

function renderScriptPanel() {
  const script = state.script;
  const inventory = flattenInventory(script);
  const entries = pangramsFor(script.id);
  $("#script-panel").innerHTML = `
    <article class="script-card" dir="ltr">
      <div class="script-identity">
        <p class="eyebrow">Writing system</p>
        <h2>${esc(script.name)} <span class="native-title" lang="${esc(script.languages?.[0]?.code || "")}" dir="${esc(script.direction)}">${esc(script.nativeName)}</span></h2>
        <p class="script-direction">${esc(directionLabel(script.direction))} · ${inventory.length} documented characters · ${entries.length} library ${entries.length === 1 ? "pangram" : "pangrams"}</p>
        <div class="language-chips" aria-label="Languages that use this script">
          ${(script.languages || []).map((language) => `<span class="language-chip" title="${esc(language.note || "")}">${esc(language.name)} <small>${esc(language.code)}</small></span>`).join("")}
        </div>
      </div>
      <dl class="script-facts">
        <div><dt>Required</dt><dd>${requiredCount(script)}</dd></div>
        <div><dt>Inventory</dt><dd>${inventory.length}</dd></div>
        <div><dt>Categories</dt><dd>${script.categories.length}</dd></div>
        <div><dt>Direction</dt><dd>${esc(script.direction.toUpperCase())}</dd></div>
      </dl>
      <div class="normalization-box">
        <p class="eyebrow">Normalization</p>
        <p class="normalization-summary">${esc(normalizationSummary(script))}</p>
        <p class="normalization-note">${esc(script.normalization?.description || "")}</p>
      </div>
      <ul class="script-notes">
        ${(script.notes || []).map((note) => `<li>${esc(note)}</li>`).join("")}
      </ul>
    </article>`;
}

function renderPangramList() {
  const entries = pangramsFor(state.script.id);
  $("#pangram-count").textContent = `${entries.length} ${entries.length === 1 ? "entry" : "entries"}`;
  $("#pangram-list").innerHTML = entries.length ? entries.map((entry) => {
    const language = languageFor(state.script, entry.language);
    const verification = entry.verification || {};
    const kindLabel = verification.kind === "natural" ? "natural text" : "constructed";
    const kindTitle = verification.kind === "natural"
      ? "Attested text that was not composed as a pangram"
      : "Sentence composed, adapted, or coined for alphabet coverage";
    const translationFlag = /^model-generated/.test(entry.translationStatus || "")
      ? ` <span class="review-flag" title="This translation has not been independently reviewed">unreviewed</span>`
      : "";
    const pronunciation = entry.pronunciation?.ipa
      ? `<p class="pangram-detail"><span>Pronunciation</span> <span class="ipa-text">${esc(entry.pronunciation.ipa)}</span></p>`
      : entry.pronunciation?.note
        ? `<p class="pangram-detail"><span>Pronunciation</span> ${esc(entry.pronunciation.note)}</p>`
        : "";
    return `
      <article class="pangram-card" data-pangram-id="${esc(entry.id)}">
        <div class="pangram-top">
          <div class="pangram-badges">
            <span class="language-pill">${esc(entry.languageName || language.name)}</span>
            <span class="verify-badge verified" title="Coverage checked by an automated test against the documented inventory">✓ Verified coverage</span>
            <span class="kind-badge ${esc(verification.kind || "")}" title="${esc(kindTitle)}">${esc(kindLabel)}</span>
          </div>
          <span class="pangram-coverage">${formatPercent(verification.coverage ?? 0)}</span>
        </div>
        <p class="pangram-text" lang="${esc(entry.language)}" dir="${esc(state.script.direction)}">${esc(entry.text)}</p>
        <p class="pangram-detail"><span>Translation</span> ${esc(entry.translation)}${translationFlag}</p>
        ${entry.transliteration ? `<p class="pangram-detail"><span>Transliteration</span> <em>${esc(entry.transliteration)}</em></p>` : ""}
        ${pronunciation}
        <p class="pangram-detail pangram-source"><span>Source</span> ${entry.source?.url
          ? `<a href="${esc(entry.source.url)}" target="_blank" rel="noopener">${esc(entry.source.name)} ↗</a>`
          : esc(entry.source?.name || "Not recorded")}</p>
        <div class="pangram-footer">
          <span class="check-note">Checked ${esc(verification.checked || "not recorded")} · ${esc(verification.method || "not recorded")}</span>
          <div class="pangram-actions">
            <button type="button" class="quiet-button" data-analyze-pangram="${esc(entry.id)}">Analyze</button>
            <button type="button" class="listen-button" data-speak-pangram="${esc(entry.id)}">▶ Listen</button>
          </div>
        </div>
        ${entry.notes ? `<p class="pangram-note">${esc(entry.notes)}</p>` : ""}
      </article>`;
  }).join("") : `<p class="muted">No pangrams are stored for this script yet.</p>`;
}

function runAnalysis() {
  if (!state.script) return;
  const text = $("#analyzer-input").value;
  const analysis = analyzeCoverage(text, state.script);
  state.analysis = analysis;
  if (state.selectedChar && !analysis.inventory.some((entry) => entry.char === state.selectedChar)) {
    state.selectedChar = null;
  }
  renderCoverage(analysis);
  renderPreview(analysis);
  renderGrid(analysis);
  renderDetail();
}

function renderCoverage(analysis) {
  const percent = analysis.coveragePercent;
  const badge = $("#coverage-badge");
  badge.textContent = formatPercent(percent);
  badge.classList.toggle("complete", analysis.isComplete);
  badge.classList.toggle("partial", !analysis.isComplete);

  const meter = $("#coverage-meter");
  meter.setAttribute("aria-valuenow", String(percent));
  meter.setAttribute("aria-valuetext", `${formatPercent(percent)} of required characters covered`);
  $("#coverage-fill").style.width = `${percent}%`;
  $("#coverage-fill").classList.toggle("complete", analysis.isComplete);

  const summary = analysis.requiredTotal
    ? `${analysis.requiredCovered} of ${analysis.requiredTotal} required ${state.script.name} characters covered (${formatPercent(percent)}).`
    : "This script has no required characters.";
  $("#coverage-summary").textContent = analysis.text.trim() ? summary : "Type a sentence to analyze it.";

  const missing = analysis.missingRequired;
  $("#missing-list").innerHTML = missing.length
    ? `<p class="missing-title">Missing required characters <span>${missing.length}</span></p>
       <div class="missing-chips">${missing.map((character) => {
         const entry = analysis.inventory.find((item) => item.char === character);
         return `<button type="button" class="missing-chip" data-char="${esc(character)}" title="${esc(entry?.name || character)}">${esc(character)}</button>`;
       }).join("")}</div>`
    : analysis.text.trim()
      ? `<p class="all-covered">✓ Every required character is covered.</p>`
      : "";
}

function renderPreview(analysis) {
  const direction = state.script.direction;
  $("#preview-direction").textContent = direction.toUpperCase();
  const preview = $("#text-preview");
  preview.setAttribute("dir", direction);
  preview.setAttribute("lang", state.script.languages?.[0]?.code || "");
  preview.innerHTML = analysis.graphemes.length
    ? analysis.graphemes.map((grapheme) => {
      const selected = state.selectedChar && grapheme.matched.includes(state.selectedChar);
      const classes = ["grapheme", grapheme.matched.length ? "covered" : "neutral", selected ? "selected" : ""].filter(Boolean).join(" ");
      const title = grapheme.matched.length ? grapheme.matched.join(" ") : "";
      return `<span class="${classes}" data-grapheme-index="${grapheme.index}"${title ? ` title="${esc(title)}"` : ""}>${esc(grapheme.raw)}</span>`;
    }).join("")
    : `<span class="preview-empty">Nothing analyzed yet. Type a sentence above or load a pangram.</span>`;
}

function renderGrid(analysis) {
  const groups = state.script.categories.map((category) => {
    const entries = analysis.inventory.filter((entry) => entry.category === category.id);
    return `
      <section class="char-group" aria-label="${esc(category.label)}">
        <h3>${esc(category.label)} <span>${category.required ? "required" : "optional"} · ${entries.length}</span></h3>
        <div class="char-row">
          ${entries.map((entry) => {
            const status = entry.covered ? "covered" : entry.required ? "missing" : "optional";
            const selected = state.selectedChar === entry.char;
            const label = `${entry.char}, ${entry.name || "character"}, ${status}, ${entry.count} ${entry.count === 1 ? "occurrence" : "occurrences"}`;
            return `<button type="button" class="char ${status}${selected ? " selected" : ""}" data-char="${esc(entry.char)}"
              aria-pressed="${selected}" aria-label="${esc(label)}" title="${esc(entry.name || entry.char)}">
              <span class="char-glyph" lang="${esc(state.script.languages?.[0]?.code || "")}" dir="${esc(state.script.direction)}">${esc(entry.char)}</span>
              ${entry.roman ? `<span class="char-roman">${esc(entry.roman)}</span>` : ""}
              ${entry.count ? `<span class="char-count">${entry.count}</span>` : ""}
            </button>`;
          }).join("")}
        </div>
      </section>`;
  }).join("");
  $("#character-grid").innerHTML = groups;
}

function renderDetail() {
  const panel = $("#char-detail");
  if (!state.selectedChar || !state.analysis) {
    panel.innerHTML = `<p class="eyebrow">Character</p><p class="detail-empty">Select a character in the grid to see its name, transliteration, and occurrences.</p>`;
    return;
  }
  const entry = state.analysis.inventory.find((item) => item.char === state.selectedChar);
  if (!entry) return;
  const status = entry.covered ? "Covered" : entry.required ? "Missing" : "Optional, not present";
  const statusClass = entry.covered ? "covered" : entry.required ? "missing" : "optional";
  panel.innerHTML = `
    <p class="eyebrow">Character</p>
    <div class="detail-head">
      <span class="detail-glyph" lang="${esc(state.script.languages?.[0]?.code || "")}" dir="${esc(state.script.direction)}">${esc(entry.char)}</span>
      <div>
        <h2>${esc(entry.char)}</h2>
        <p>${esc(entry.name || "Unnamed character")}</p>
      </div>
    </div>
    <dl class="detail-facts">
      <div><dt>Script</dt><dd>${esc(state.script.name)}</dd></div>
      <div><dt>Category</dt><dd>${esc(entry.categoryLabel)}</dd></div>
      <div><dt>Requirement</dt><dd>${entry.required ? "Required" : "Optional"}</dd></div>
      <div><dt>Transliteration</dt><dd>${esc(entry.roman || "Not recorded")}</dd></div>
      <div><dt>Pronunciation</dt><dd>${esc(entry.pron || "Not recorded")}</dd></div>
      <div><dt>Status</dt><dd><span class="status-pill ${statusClass}">${esc(status)}</span> ${entry.count} ${entry.count === 1 ? "occurrence" : "occurrences"}</dd></div>
    </dl>
    <button type="button" class="listen-button" data-speak-char="${esc(entry.char)}">▶ Listen</button>`;
}

function renderDrafts() {
  $("#draft-list").innerHTML = state.drafts.length
    ? state.drafts.map((draft) => {
      const script = state.scriptsById[draft.script];
      return `<article class="draft-card">
        <div>
          <p class="draft-meta">${esc(script?.name || draft.script)} · ${formatPercent(draft.coverage ?? 0)} coverage · ${esc(new Date(draft.savedAt).toLocaleString())}</p>
          <p class="draft-text" dir="${esc(script?.direction || "ltr")}">${esc(draft.text)}</p>
        </div>
        <div class="draft-actions">
          <button type="button" class="quiet-button" data-load-draft="${esc(draft.id)}">Load</button>
          <button type="button" class="remove-button" data-remove-draft="${esc(draft.id)}" aria-label="Delete draft">×</button>
        </div>
      </article>`;
    }).join("")
    : `<p class="muted">No drafts yet. Analyze a sentence, then choose “Save draft”.</p>`;
}

function selectScript(id, options = {}) {
  const script = state.scriptsById[id] || state.scripts[0];
  if (!script) return;
  state.script = script;
  state.selectedChar = null;
  document.body.dataset.script = script.id;
  updateTabSelection();
  renderScriptPanel();
  renderPangramList();
  const entries = pangramsFor(script.id);
  $("#analyzer-input").value = options.text ?? entries[0]?.text ?? "";
  runAnalysis();
  const url = new URL(location.href);
  url.searchParams.set("script", script.id);
  if (!options.text) url.searchParams.delete("text");
  history.replaceState(null, "", url);
}

function loadPangram(id) {
  const entry = state.pangrams.find((item) => item.id === id);
  if (!entry) return;
  if (entry.script !== state.script?.id) selectScript(entry.script, { text: entry.text });
  else {
    $("#analyzer-input").value = entry.text;
    runAnalysis();
  }
  $("#analyzer-input").scrollIntoView({ behavior: "smooth", block: "center" });
}

function saveDraft() {
  const text = $("#analyzer-input").value.trim();
  if (!text) return;
  const analysis = analyzeCoverage(text, state.script);
  state.drafts = [{
    id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    script: state.script.id,
    text,
    coverage: analysis.coveragePercent,
    savedAt: new Date().toISOString(),
  }, ...state.drafts].slice(0, 50);
  saveDrafts();
}

async function boot() {
  try {
    const [scriptsResponse, pangramsResponse] = await Promise.all([
      fetch("data/scripts.json", { cache: "no-store" }),
      fetch("data/pangrams.json", { cache: "no-store" }),
    ]);
    if (!scriptsResponse.ok) throw Error(`Script registry request failed (HTTP ${scriptsResponse.status}).`);
    if (!pangramsResponse.ok) throw Error(`Pangram database request failed (HTTP ${pangramsResponse.status}).`);
    const scriptsData = await scriptsResponse.json();
    const pangramData = await pangramsResponse.json();
    state.scripts = scriptsData.scripts || [];
    state.scriptsById = Object.fromEntries(state.scripts.map((script) => [script.id, script]));
    state.pangrams = pangramData.entries || [];
    renderDrafts();
    renderTabs();
    const params = new URLSearchParams(location.search);
    selectScript(params.get("script") || "latin", { text: params.get("text") || undefined });
  } catch (error) {
    $("#coverage-summary").textContent = `Could not load the Alphabet Challenge data: ${error.message}`;
    $("#coverage-summary").classList.add("error-text");
  }
}

document.addEventListener("click", (event) => {
  const target = event.target.closest("button, a");
  if (!target) return;
  if (target.dataset.scriptId) selectScript(target.dataset.scriptId);
  else if (target.dataset.char) {
    state.selectedChar = target.dataset.char;
    renderGrid(state.analysis);
    renderPreview(state.analysis);
    renderDetail();
  } else if (target.dataset.analyzePangram) loadPangram(target.dataset.analyzePangram);
  else if (target.dataset.speakPangram) {
    const entry = state.pangrams.find((item) => item.id === target.dataset.speakPangram);
    if (entry) speak(entry.speechText || entry.text, state.script, entry.language);
  } else if (target.dataset.speakChar) {
    speak(target.dataset.speakChar, state.script, state.script.languages?.[0]?.code);
  } else if (target.dataset.loadDraft) {
    const draft = state.drafts.find((item) => item.id === target.dataset.loadDraft);
    if (draft) selectScript(draft.script, { text: draft.text });
  } else if (target.dataset.removeDraft) {
    state.drafts = state.drafts.filter((item) => item.id !== target.dataset.removeDraft);
    saveDrafts();
  }
});

$("#analyzer-input").addEventListener("input", runAnalysis);
$("#script-tabs").addEventListener("keydown", (event) => {
  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
  const tabs = [...document.querySelectorAll(".script-tab")];
  const index = tabs.indexOf(document.activeElement);
  if (index < 0) return;
  event.preventDefault();
  const next = event.key === "Home" ? 0
    : event.key === "End" ? tabs.length - 1
      : (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
  tabs[next].focus();
  tabs[next].click();
});
$("#analyze-button").addEventListener("click", runAnalysis);
$("#load-pangram").addEventListener("click", () => {
  const entry = pangramsFor(state.script.id)[0];
  if (entry) {
    $("#analyzer-input").value = entry.text;
    runAnalysis();
  }
});
$("#clear-input").addEventListener("click", () => {
  $("#analyzer-input").value = "";
  state.selectedChar = null;
  runAnalysis();
  $("#analyzer-input").focus();
});
$("#save-draft").addEventListener("click", saveDraft);

boot();
