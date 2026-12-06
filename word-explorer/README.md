# Word Explorer

Standalone multilingual vocabulary explorer, published at:

https://ancientpagoda-rgb.github.io/word-explorer/

## Features
- English lookup into Mandarin Chinese (Simplified), Hindi, Spanish, Arabic and Hebrew
- Native-script display and right-to-left layout for Arabic and Hebrew
- Alternative translations when supplied by the translation provider
- IPA lookup from Wiktionary where available
- Speech playback through the browser Web Speech API
- English etymology extraction with a link to the full Wiktionary entry
- Saved vocabulary stored locally in the browser
- Responsive desktop and mobile layout

## Data sources and limitations
- Translations: MyMemory Translation API (https://mymemory.translated.net/doc/spec.php)
- Pronunciation and etymology: Wiktionary (https://www.wiktionary.org/)
- Audio: browser-native speech synthesis; available voices depend on the user's browser and operating system

Machine translation can miss context and sense distinctions. IPA availability varies by entry. Browser speech is synthetic and may use a fallback voice if a matching voice is not installed. Saved words are stored in local browser storage and are not synchronized between devices.

## Local development
From the repository root, run:

    python3 -m http.server 8000

Then visit http://localhost:8000/word-explorer/

This directory is served by the root ancientpagoda-rgb.github.io GitHub Pages site.