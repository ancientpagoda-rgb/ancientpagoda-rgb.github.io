# Alphabet Challenge

A module of [Word Explorer](../). It explores pangrams across nine writing systems and shows exactly which characters a sentence covers and which it misses.

Open it at `/word-explorer/alphabet-challenge/`, or from the **Alphabet Challenge** link in the Word Explorer header.

## What it does

- **Script registry**: Latin, Greek, Cyrillic, Hebrew, Arabic, Hiragana, Katakana, Hangul, and Devanagari. Each script documents its character inventory, languages, writing direction, character categories, and normalization rules.
- **Coverage analyzer**: normalizes the input, segments it into grapheme clusters, identifies every required character, highlights covered characters, lists missing ones, and reports a coverage percentage.
- **Character grid**: click any character to highlight its occurrences, see its name, transliteration, pronunciation where recorded, and its coverage status.
- **Pangram library**: each entry carries its original sentence, language, script, translation, transliteration, pronunciation note, source, and verification status.
- **Speech**: the Listen buttons use the shared Word Explorer voice system (`../speech.js`).
- **Pangram workshop**: enter your own sentence, analyze it, and keep drafts in local browser storage. Drafts are never presented as verified pangrams.

## Data files

| File | Purpose |
| --- | --- |
| `data/scripts.json` | Script inventories, categories, languages, direction, normalization rules |
| `data/pangrams.json` | Pangram corpus with translation, transliteration, pronunciation, source, and verification metadata |

## Verification, not assumption

Every pangram in `data/pangrams.json` is checked against its script's documented inventory by the automated test suite. A stored `verification.coverage` value must equal the value the analyzer computes, and every entry must reach 100%.

The library distinguishes:

- `verification.kind: "natural"` — an attested sentence or literary text, not composed as a pangram.
- `verification.kind: "constructed"` — a sentence composed, adapted, or coined to cover the alphabet.

Verification means **coverage against this project's inventory**. It is not a claim of literary attribution, translation accuracy, or phonetic certainty. Translations are marked `model-generated-unreviewed` unless noted.

## Normalization model

Each script declares its rules in `scripts.json`:

- Unicode form (`NFC`, `NFD`, `NFKC`, `NFKD`)
- case folding
- whether combining marks are ignored
- character maps (for example final sigma → sigma, or conjoining Hangul jamo → compatibility jamo)
- characters to remove (for example Arabic tatweel)
- equivalent forms used only for coverage (Hebrew final letters → base letters, Devanagari matras → independent vowels)

The analyzer uses `Intl.Segmenter` for grapheme clusters, so a base letter plus a combining mark stays one display unit. Inventory entries may be more than one code point (for example Devanagari `क़`), and Hangul syllable blocks are decomposed into jamo.

## Tests

No dependencies are needed:

```sh
cd word-explorer/alphabet-challenge
npm test
```

The suite covers Unicode normalization, grapheme segmentation, combining marks, multi-code-point characters, Hangul decomposition, Devanagari matras, missing-character detection, percentage calculation, pangram verification, and a check that the 801-headword / 875-approved-form STE dictionary is unchanged.

## Known limitations

- A script inventory is a documented reference set, not the only defensible inventory. Cyrillic uses the 33-letter Russian alphabet; other Cyrillic languages add letters.
- The Hiragana and Katakana entries adapt the classical *iroha* poem by appending `ん`/`ン`, because the poem predates modern kana usage. They are marked constructed for that reason.
- The Devanagari entry comes from a published Hindi varnamala example. This project verifies its own inventory coverage, not the source's claim.
- Speech depends on the voices installed in the browser and operating system. The shared speech module falls back to eSpeak NG where a browser voice is unavailable.
