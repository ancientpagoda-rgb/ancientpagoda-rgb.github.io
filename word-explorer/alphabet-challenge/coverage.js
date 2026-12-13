/**
 * Character-coverage analysis for the Alphabet Challenge.
 *
 * The module is deliberately dependency-free so the browser UI and the Node
 * test suite run exactly the same code.
 *
 * It handles:
 *  - per-script normalization (NFC/NFD/NFKC/NFKD, case folding, mark removal,
 *    character maps and removals),
 *  - grapheme-cluster segmentation with Intl.Segmenter,
 *  - combining marks and spacing marks inside one cluster,
 *  - multi-code-point inventory entries (for example Devanagari क़),
 *  - Hangul syllable blocks, which decompose to compatibility jamo under NFKD.
 */

const MARK = /\p{M}/gu;

const segmenter =
  typeof Intl !== "undefined" && typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
    : null;

/** Split text into user-perceived grapheme clusters. */
export function graphemes(text) {
  const value = String(text ?? "");
  if (segmenter) return [...segmenter.segment(value)].map((part) => part.segment);
  return Array.from(value);
}

/** Apply a script's documented normalization rules to a string. */
export function normalizeText(text, script) {
  const rules = script?.normalization || {};
  let value = String(text ?? "");
  if (rules.remove) {
    for (const character of rules.remove) value = value.split(character).join("");
  }
  if (rules.form) value = value.normalize(rules.form);
  if (rules.map) {
    for (const [from, to] of Object.entries(rules.map)) value = value.split(from).join(to);
  }
  if (rules.foldCase) value = value.toLowerCase();
  return value;
}

/** Remove combining marks when a script's rules say marks are not significant. */
export function stripMarks(value, script) {
  return script?.normalization?.ignoreMarks ? value.replace(MARK, "") : value;
}

/** Flatten the category tree into one inventory entry per character. */
export function flattenInventory(script) {
  const entries = [];
  for (const category of script?.categories || []) {
    for (const item of category.characters || []) {
      entries.push({
        ...item,
        category: category.id,
        categoryLabel: category.label,
        required: Boolean(category.required),
      });
    }
  }
  return entries;
}

/** The characters a pangram must cover for a script. */
export function requiredInventory(script) {
  return flattenInventory(script).filter((entry) => entry.required);
}

/**
 * Analyze how much of a script's inventory a piece of text covers.
 *
 * @returns {{
 *   scriptId: string,
 *   text: string,
 *   normalizedText: string,
 *   graphemes: Array<{index:number, raw:string, normalized:string, units:string[], matched:string[]}>,
 *   inventory: Array<object>,
 *   requiredTotal: number,
 *   requiredCovered: number,
 *   coveragePercent: number,
 *   missingRequired: string[],
 *   optionalMissing: string[],
 *   isComplete: boolean
 * }}
 */
export function analyzeCoverage(text, script) {
  const source = String(text ?? "");
  const normalizedText = normalizeText(source, script);
  const entries = flattenInventory(script);
  const entriesByKey = new Map();
  for (const entry of entries) {
    const key = stripMarks(normalizeText(entry.char, script), script);
    if (!key) continue;
    if (!entriesByKey.has(key)) entriesByKey.set(key, []);
    entriesByKey.get(key).push(entry.char);
  }

  const counts = new Map(entries.map((entry) => [entry.char, 0]));
  const clusters = [];
  const equivalents = script?.normalization?.equivalents || {};
  graphemes(source).forEach((raw, index) => {
    const normalized = normalizeText(raw, script);
    const forUnits = stripMarks(normalized, script);
    const units = [...forUnits].filter((unit) => !/[\s\p{Cc}\p{Cf}]/u.test(unit));
    const keys = new Set([forUnits, ...units]);
    for (const unit of units) {
      if (equivalents[unit]) keys.add(equivalents[unit]);
    }
    const matched = new Set();
    for (const key of keys) {
      for (const character of entriesByKey.get(key) || []) matched.add(character);
    }
    for (const character of matched) counts.set(character, (counts.get(character) || 0) + 1);
    clusters.push({ index, raw, normalized, units, matched: [...matched] });
  });

  const inventory = entries.map((entry) => ({
    ...entry,
    count: counts.get(entry.char) || 0,
    covered: (counts.get(entry.char) || 0) > 0,
  }));
  const required = inventory.filter((entry) => entry.required);
  const requiredCovered = required.filter((entry) => entry.covered).length;
  const missingRequired = required.filter((entry) => !entry.covered).map((entry) => entry.char);
  const optionalMissing = inventory
    .filter((entry) => !entry.required && !entry.covered)
    .map((entry) => entry.char);
  const coveragePercent = required.length
    ? Math.round((requiredCovered / required.length) * 1000) / 10
    : 100;

  return {
    scriptId: script?.id || "",
    text: source,
    normalizedText,
    graphemes: clusters,
    inventory,
    requiredTotal: required.length,
    requiredCovered,
    coveragePercent,
    missingRequired,
    optionalMissing,
    isComplete: missingRequired.length === 0,
  };
}

/** Format a coverage percentage for display. */
export function formatPercent(value) {
  return `${Number(value).toFixed(Number.isInteger(value) ? 0 : 1)}%`;
}
