import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  analyzeCoverage,
  flattenInventory,
  graphemes,
  normalizeText,
  requiredInventory,
  stripMarks,
} from "../coverage.js";

const here = dirname(fileURLToPath(import.meta.url));
const moduleDir = join(here, "..");
const wordExplorerDir = join(moduleDir, "..");
const load = (path) => JSON.parse(readFileSync(join(moduleDir, path), "utf8"));

const registry = load("data/scripts.json");
const pangrams = load("data/pangrams.json");
const scripts = registry.scripts;
const byId = Object.fromEntries(scripts.map((script) => [script.id, script]));
const entryOf = (scriptId, character) =>
  flattenInventory(byId[scriptId]).find((entry) => entry.char === character);

const EXPECTED_SCRIPTS = [
  "latin", "greek", "cyrillic", "hebrew", "arabic",
  "hiragana", "katakana", "hangul", "devanagari",
];

test("registry defines the nine requested writing systems", () => {
  assert.deepEqual(scripts.map((script) => script.id).sort(), [...EXPECTED_SCRIPTS].sort());
  assert.equal(new Set(scripts.map((script) => script.id)).size, scripts.length);
});

test("every script documents inventory, languages, direction, categories, and normalization", () => {
  for (const script of scripts) {
    assert.ok(["ltr", "rtl"].includes(script.direction), `${script.id} direction`);
    assert.ok(Array.isArray(script.languages) && script.languages.length > 0, `${script.id} languages`);
    for (const language of script.languages) {
      assert.ok(language.name && language.code && language.speech, `${script.id} language metadata`);
    }
    assert.ok(script.normalization?.description, `${script.id} normalization description`);
    assert.ok(script.normalization?.form, `${script.id} normalization form`);
    assert.ok(Array.isArray(script.categories) && script.categories.length > 0, `${script.id} categories`);
    for (const category of script.categories) {
      assert.ok(category.id && category.label, `${script.id} category id/label`);
      assert.ok(Array.isArray(category.characters) && category.characters.length > 0, `${script.id}/${category.id} characters`);
      for (const item of category.characters) {
        assert.ok(typeof item.char === "string" && item.char.length > 0, `${script.id}/${category.id} char`);
      }
    }
    assert.ok(requiredInventory(script).length > 0, `${script.id} required inventory`);
  }
});

test("inventory entries are unique inside each script", () => {
  for (const script of scripts) {
    const chars = flattenInventory(script).map((entry) => entry.char);
    assert.equal(new Set(chars).size, chars.length, `${script.id} has duplicate inventory entries`);
  }
});

test("grapheme segmentation keeps combining sequences together", () => {
  assert.equal(graphemes("a\u0301").length, 1);
  assert.equal(graphemes("कि").length, 1);
  assert.equal(graphemes("한").length, 1);
  assert.equal(graphemes("👩‍💻").length, 1);
});

test("Latin normalization decomposes accents, folds case, and removes marks", () => {
  const latin = byId.latin;
  assert.equal(stripMarks(normalizeText("É", latin), latin), "e");
  const result = analyzeCoverage("É", latin);
  assert.equal(entryOf("latin", "E") && result.inventory.find((entry) => entry.char === "E").covered, true);
  assert.equal(result.inventory.find((entry) => entry.char === "A").covered, false);
});

test("Greek final sigma counts for sigma", () => {
  const result = analyzeCoverage("ς", byId.greek);
  assert.equal(result.inventory.find((entry) => entry.char === "Σ").covered, true);
});

test("Cyrillic case folding covers uppercase inventory entries", () => {
  const result = analyzeCoverage("ё", byId.cyrillic);
  assert.equal(result.inventory.find((entry) => entry.char === "Ё").covered, true);
});

test("Hebrew niqqud are ignored and final forms count for base letters", () => {
  const pointed = analyzeCoverage("בְּ", byId.hebrew);
  assert.equal(pointed.inventory.find((entry) => entry.char === "ב").covered, true);
  const finalNun = analyzeCoverage("ן", byId.hebrew);
  assert.equal(finalNun.inventory.find((entry) => entry.char === "נ").covered, true);
  assert.equal(finalNun.inventory.find((entry) => entry.char === "ן").covered, true);
});

test("Arabic tatweel is removed and presentation forms are compatibility-normalized", () => {
  const repeated = analyzeCoverage("بـب", byId.arabic);
  assert.equal(repeated.inventory.find((entry) => entry.char === "ب").count, 2);
  const ligature = analyzeCoverage("\uFEFB", byId.arabic); // ARABIC LIGATURE LAM WITH ALEF ISOLATED FORM
  assert.equal(ligature.inventory.find((entry) => entry.char === "ل").covered, true);
  assert.equal(ligature.inventory.find((entry) => entry.char === "ا").covered, true);
});

test("Hangul syllable blocks decompose to jamo", () => {
  const result = analyzeCoverage("한", byId.hangul);
  for (const jamo of ["ㅎ", "ㅏ", "ㄴ"]) {
    assert.equal(result.inventory.find((entry) => entry.char === jamo).covered, true, jamo);
  }
});

test("Devanagari handles matras, vowel equivalence, and multi-code-point characters", () => {
  const syllable = analyzeCoverage("कि", byId.devanagari);
  assert.equal(syllable.inventory.find((entry) => entry.char === "क").covered, true);
  assert.equal(syllable.inventory.find((entry) => entry.char === "इ").covered, true);
  assert.equal(syllable.inventory.find((entry) => entry.char === "ि").covered, true);
  assert.equal(syllable.graphemes.length, 1);
  const nukta = analyzeCoverage("क़", byId.devanagari);
  assert.equal(nukta.inventory.find((entry) => entry.char === "क़").covered, true);
});

test("analyzer identifies missing characters and reports a percentage", () => {
  const result = analyzeCoverage("abc", byId.latin);
  assert.equal(result.requiredTotal, 26);
  assert.equal(result.requiredCovered, 3);
  assert.equal(result.coveragePercent, 11.5);
  assert.ok(result.missingRequired.includes("Z"));
  assert.ok(!result.missingRequired.includes("A"));
  assert.equal(result.isComplete, false);
});

test("empty input covers nothing", () => {
  const result = analyzeCoverage("", byId.latin);
  assert.equal(result.coveragePercent, 0);
  assert.equal(result.missingRequired.length, 26);
  assert.equal(result.isComplete, false);
});

test("pangram ids are unique", () => {
  const ids = pangrams.entries.map((entry) => entry.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("every pangram has verified 100% coverage of its documented script", () => {
  for (const entry of pangrams.entries) {
    const script = byId[entry.script];
    assert.ok(script, `${entry.id} references an unknown script ${entry.script}`);
    const result = analyzeCoverage(entry.text, script);
    assert.equal(result.isComplete, true, `${entry.id} is missing: ${result.missingRequired.join(" ")}`);
    assert.equal(result.coveragePercent, 100, `${entry.id} coverage`);
    assert.equal(entry.verification.status, "verified", `${entry.id} verification status`);
    assert.equal(entry.verification.coverage, result.coveragePercent, `${entry.id} stored coverage`);
    assert.ok(["natural", "constructed"].includes(entry.verification.kind), `${entry.id} verification kind`);
  }
});

test("every pangram carries the required database fields", () => {
  for (const entry of pangrams.entries) {
    assert.ok(entry.text && entry.language && entry.script, `${entry.id} core fields`);
    assert.ok(entry.translation, `${entry.id} translation`);
    assert.ok(entry.source?.name, `${entry.id} source`);
    assert.ok(entry.verification?.method && entry.verification?.checked, `${entry.id} verification metadata`);
    assert.ok("transliteration" in entry, `${entry.id} transliteration field`);
    assert.ok("pronunciation" in entry, `${entry.id} pronunciation field`);
    const languages = scripts.flatMap((script) => script.languages);
    assert.ok(languages.some((language) => language.code === entry.language), `${entry.id} language resolves for speech`);
  }
});

test("the ASD-STE100 dictionary is unchanged", () => {
  const dictionary = JSON.parse(readFileSync(join(wordExplorerDir, "data", "ste-dictionary.json"), "utf8"));
  assert.equal(dictionary.standard, "ASD-STE100 Simplified Technical English");
  assert.equal(dictionary.issue, 9);
  assert.equal(dictionary.uniqueHeadwordCount, 801);
  assert.equal(dictionary.approvedFormCount, 875);
  assert.equal(dictionary.entries.length, 801);
  assert.deepEqual(dictionary.languages, ["zh-CN", "hi", "es", "ar", "he"]);
});

test("Word Explorer keeps its speech infrastructure and links to the new module", () => {
  const index = readFileSync(join(wordExplorerDir, "index.html"), "utf8");
  const app = readFileSync(join(wordExplorerDir, "app.js"), "utf8");
  const speech = readFileSync(join(wordExplorerDir, "speech.js"), "utf8");
  assert.match(index, /alphabet-challenge\//);
  assert.match(index, /speech\.js/);
  assert.match(app, /window\.WordExplorerSpeech\.speak/);
  assert.doesNotMatch(app, /createEspeak/);
  assert.match(speech, /window\.WordExplorerSpeech/);
  assert.match(speech, /speakWithEspeak/);
});
