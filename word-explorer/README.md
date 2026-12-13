# Word Explorer

Standalone multilingual vocabulary explorer:

https://ancientpagoda-rgb.github.io/word-explorer/

## ASD-STE100 dictionary

The dictionary is being rebuilt around ASD-STE100 Issue 9 (2025-01-15).

- Only approved uppercase STE entries are in scope.
- The English definition shown is the approved meaning from the standard.
- Chinese (Mandarin, Simplified), Hindi, Spanish, Arabic and Hebrew translations are generated against that meaning, not against an unrestricted English headword.
- No generic translation API is used as a fallback.
- The local JSON corpus has all 801 unique headwords (875 approved forms) with draft translations. The translations are model-generated and must be reviewed before you use them as certified meanings.
- Translation status is model-generated and not independently certified. Review is still required.

## Features

- Local controlled-vocabulary lookup
- Native-script display and right-to-left layout for Arabic and Hebrew
- Browser speech playback through the Web Speech API
- IPA and romanization pulled from Wiktionary when the entry has a matching language section
- English etymology lookup through Wiktionary, separate from the STE definition
- Shareable word links (`?word=...`) and a translation-coverage filter in the browse view
- Saved vocabulary stored locally in the browser
- Responsive desktop and mobile layout
- [Alphabet Challenge](alphabet-challenge/): pangrams in nine writing systems, a Unicode-aware character-coverage analyzer, an interactive character grid, speech, and a pangram workshop with automated tests

## Sources and limitations

- English approved meanings: ASD-STE100 Issue 9, Part 2 — Dictionary
- Etymology: Wiktionary (https://www.wiktionary.org/)
- Audio: browser-native speech synthesis; available voices depend on the user's browser and operating system

The current translation batch is not independently certified. IPA and romanization are fetched from Wiktionary at lookup time when available; they are not stored in the local STE entries. Saved words are stored in local browser storage and are not synchronized between devices.

## Local development

From the repository root, run:

    python3 -m http.server 8000

Then visit http://localhost:8000/word-explorer/
