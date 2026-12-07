# Third-party notices

## Spellophone / eSpeak NG

The Hebrew browser speech feature loads `@spelling-creator/spellophone` version 0.2.1, a WebAssembly build of eSpeak NG, from the jsDelivr/npm distribution at runtime. Spellophone and its eSpeak NG-derived components are licensed under GPL-3.0-or-later.

- Spellophone project: https://github.com/Spelling-Creator/spellophone
- Spellophone documentation: https://spellophone.spellingcreator.org/
- Package: https://www.npmjs.com/package/@spelling-creator/spellophone
- eSpeak NG source: https://github.com/espeak-ng/espeak-ng
- License: https://www.gnu.org/licenses/gpl-3.0.html

The browser downloads the WebAssembly engine and Hebrew language data on first use. Speech is synthesized on the user's device; the text is not sent to a speech-generation API.
