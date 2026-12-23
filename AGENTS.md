<!-- bmad:context -->
<!-- Verified 2026-12-22 against c9a7c5b64acf. Managed by bmad-project-context; edits inside this block are replaced on refresh. Keep anything you want preserved outside the markers. -->

## Astro-Getka

Astro-Getka is an installable browser slingshot game. It uses TypeScript, Vite, and Canvas 2D. See `README.md` for play and setup; BMad planning artifacts go in `_bmad-output/`.

## Policy

- Write all game-authored player-facing text in Hebrew and lay it out right to left.
- Keep the game playable offline with both touch and mouse. Do not add a server or accounts.
- Keep gameplay in plain TypeScript and Canvas 2D. Ask the maintainer before adding any library or game engine.
- Ask the maintainer before any commit or push.

## Where things are

- Start UI, gameplay, input, and save changes in `src/main.ts`.
- If production asset paths change, keep the `CORE` precache list in `public/sw.js` in sync with the output paths in `vite.config.ts`.

## Running and verifying

- For game changes, run `npm run build` and give the maintainer a manual play checklist for the changed behavior; there is no automated test suite.
- To test offline play, run `npm run build` then `npm run preview`. Open the preview online once so the service worker can cache the game, then disconnect, reload, and play. `npm run dev` does not register the service worker.

## Conventions that differ from defaults

- Keep older `localStorage` saves loadable unless the maintainer approves a breaking change. Supply defaults when loading newly added fields: saved JSON is parsed without schema validation.

## Known pitfalls

- When a release changes the game, bump `CACHE` in `public/sw.js`; the cache-first service worker can otherwise keep serving the previous build to returning players.

<!-- /bmad:context -->
