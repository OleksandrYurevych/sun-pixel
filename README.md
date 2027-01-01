# sun-pixel
Sun Pixel — Pixel RPG | Light of the Sun

## v0.91 static asset layout

- `index.html` holds the same page structure and styles, a small localized loading/retry status, and the flag picker.
- `sun-pixel-locales-v091.js?v=split1` contains the exact 40-locale object from the original inline script at commit `43bd7f4adde0535d3c464be0237fe8c480713127` (417 keys per locale).
- `sun-pixel-game-v091.js?v=split1` contains the exact remaining game runtime, without gameplay, story, controls, procedural audio, account or storage changes.

Both are classic same-origin scripts, at the previous inline script location, localization before runtime. The game continues to initialize eagerly so saved adventures, language selection and the start screen behave the same. Each asset can be cached/versioned independently; a cold load still downloads both, and no service-worker offline guarantee is introduced. Keep the respective cache query current when changing either file. A resource-load failure presents a localized retry action and does not clear progress. Local save key and format are unchanged.
