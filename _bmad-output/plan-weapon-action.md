---
title: 'Weapon action: sound, identity, specials, new weapons, action events'
type: feature
ticket: ''
created: '2026-12-23'
status: built
baseline_revision: '3b231d651c7f2bf71fb07de463abd6317c2cc497'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - AGENTS.md
  - _bmad-output/brainstorm-weapon-action/ideas.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The game is silent and every weapon looks and plays the same: an emoji, a generic glow trail, and one shared explosion. More coins just buy bigger numbers.

**Approach:** One data-driven style recipe per weapon (sounds, trail, burst shape, debris, Hebrew comic word, power tier, special) drives synthesized Web Audio sound, distinct visuals, impact feel and one signature special each. On top of it: 3 new weapons, a shop preview, and action events (golden star, boss star, meteor round, holiday weapons, element combos).

**Success signal:** With eyes closed, a player can tell which weapon fired by its sound; each weapon's hit looks different; levels feel busier. The build still runs offline and old saves load.

## Boundaries & Constraints

**Always:**
- Sound is synthesized live with Web Audio (`AudioContext`, oscillators and noise buffers); no audio files and no library. The context is created/resumed only on the first user pointer gesture.
- One mute toggle (Hebrew label "צליל") silences sound and vibration; it is stored in a new key `astro-getka.settings.v1` (default unmuted when missing or unreadable). `SavedGame` shape and existing `STORAGE` keys are unchanged.
- Under `prefersReducedMotion()`: no shake, zoom punch, hitstop or slow motion. Sounds and visuals still play.
- New weapon ids live only in `owned` / `upgrades` / `activeWeapon`; any unknown id from a save is ignored (filtered out of `owned`, `activeWeapon` falls back to `rock`).
- All new player-facing text is Hebrew. Touch and mouse behave the same.
- Particle count stays capped (existing `MAX_PARTICLES`). Specials add at most 8 child projectiles per shot.
- Bump `public/sw.js` `CACHE` to `astro-getka-v7`.

**Decisions (human):**
- New weapons: Watermelon (אבטיח) 60🪙 damage 8; Rubber duck (ברווז גומי) 600🪙 damage 45; Lightning (ברק) 9000🪙 damage 220.
- Meteor round: mid-level event, level ≥ 3, ~20% chance per level; for 6s meteors fall from the top and damage stars they hit, for free.
- Boss star: every 5th level one star is a boss with 3× HP and 3 armor plates that break off at 75/50/25% HP, each dropping coins.
- Golden star: from level 3 on ~25% of levels, a fast zigzag star with low HP that pays level × 5 coins and flies away after 8s if not killed.
- Holiday weapons: Hanukkah dreidel (סביבון), Purim gragger (רעשן), Lag BaOmer bonfire (מדורה); free to use only during that holiday week, never added to `owned`.

**Never:**
- Weapon combining, mid-flight steering, star gravity, charged shots, daily challenges, catching missiles, ultimate meter, 8-bit mode (WON'T tier).
- Changing the existing 8 weapons' `damage`, `price`, `blastRadius`, `blastRatio`, or the upgrade cost formula.
- Image or audio asset files.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| W1 | Fire any weapon | Release slingshot | Weapon's launch sound, own trail; on hit its burst shape, debris, sound and Hebrew word | Muted: no sound, no vibration |
| W2 | Heavy hit | Power tier ≥ 3 weapon hits | Hitstop 40–120ms, shake and zoom scaled by tier, vibration | Reduced motion: only sound and visuals |
| W3 | Multi-kill | One shot kills ≥ 2 stars | "קומבו xN!" text; kill notes rise in pitch | — |
| W4 | Last star | Final star dies | ~0.8s slow motion, then normal level clear | Reduced motion: no slow-mo |
| W5 | Special triggers | Per weapon (see Design Notes) | Special runs once per shot; child projectiles never spawn more children | — |
| W6 | Tap during flight | Pointer down outside slingshot zone while an own projectile flies | Triggers the earliest pending in-flight special early | No pending special: ignored |
| W7 | Old save | Save without new weapons / with unknown id | Loads; unknown ids dropped | — |
| W8 | First sound | No user gesture yet (menu idle) | Silent, no console errors | AudioContext unavailable: game runs silent |
| W9 | Holiday | Device date inside a holiday window (or `?holiday=` for testing) | Holiday weapon free to use that window | Outside window: weapon hidden |

</frozen-after-approval>

## Code Map

- `src/main.ts` -- `WeaponId`/`Weapon`/`WEAPONS` (15-105) move to `src/weapons.ts`; `onPointerDown/Up` (426-466) launch sound, slingshot creak, tap-to-trigger; `resolveImpact` (689) style burst, word, juice, specials, combos, element combos; `drawGame` (789): `stageElapsed` (794), shake translate (802-804) add zoom; projectile loop (~926) style trails and child/special updates; missile loop (~1000) patriot intercept; `startLevel` (285) golden/boss/meteor setup; `loadSavedGame` (342) filter unknown ids; `renderGameScreen` (369) weapon bar + mute button; `renderSummary` (1111) shop preview button; `frame` (1246) dt scale for hitstop/slow-mo.
- `src/effects.ts` -- extend `Effects`: burst shapes (`ring`, `starburst`, `cross`, `spiral`), debris shapes (pebble, feather, cube, bolt, seed), a `ring` shockwave; keep `MAX_PARTICLES`.
- `src/faces.ts` -- add `frozen` (blue, still) and `dizzy` (spiral eyes) looks; they count as always-shown like hurt.
- `src/hero.ts`, `src/scenery.ts`, `src/blast.ts` -- reuse only (`impactStats`, `splashDamage`); do not change.
- `public/sw.js` -- `CACHE` line 1.
- `src/style.css` -- weapon bar already scrolls; add mute button and preview overlay styles.

## Tasks & Acceptance

**Execution:**
- [x] `src/weapons.ts` (new) -- `WEAPONS` (8 existing unchanged + 3 new) and `WEAPON_STYLE` recipe per id -- single source for every per-weapon behavior.
- [x] `src/sfx.ts` (new) -- lazy `AudioContext`, unlock on first gesture, mute load/save, `play(name, opts)` recipes, master limiter/ducking, `vibrate(ms)` -- all sound in one place.
- [x] `src/holidays.ts` (new) -- holiday window check via `Intl.DateTimeFormat` Hebrew calendar, `?holiday=` override -- offline date logic.
- [x] `src/preview.ts` (new) -- shop preview overlay: small canvas loop firing the weapon at a dummy star with its style and sound, close button -- isolated from game state.
- [x] `src/effects.ts` -- shapes above.
- [x] `src/faces.ts` -- frozen and dizzy looks.
- [x] `src/main.ts` -- wire W1–W9, specials, events, element combos.
- [x] `src/style.css` -- mute button, preview overlay.
- [x] `public/sw.js` -- `astro-getka-v7`.

**Acceptance Criteria:**
- WHEN the slingshot is dragged, the system shall play a creak whose pitch rises with pull distance, at most every 80ms.
- WHEN the mute toggle is pressed, the system shall persist the choice and apply it on the next load.
- WHEN a weapon shop item's preview is opened, the system shall show the weapon's flight, burst and sound on a dummy star without changing coins or saves.
- WHEN a frozen or stunned star is chosen to fire, the system shall pick another star instead.

## Implementation Notes

- Flip-flop return hit deals 50% damage. Dreidel faces: נ freeze, ג hits all stars for 50%, ה doubles blast radius, ש gives level×2 coins. Holiday dates use locale `he-u-ca-hebrew-nu-latn`.

## Plan Change Log

## Review Triage Log

- quick lens: no findings.

## Design Notes

Recipe shape (golden example):
```ts
chicken: { launch: "squawk", impact: "bawk", trail: "feathers", burst: "starburst", debris: "feather",
           word: "קוקוריקו!", palette: ["#fff4d6", "#ff5a3c"], tier: 1, special: "egg" }
```
Tiers: rock/chicken/watermelon 1, fridge/car/duck 2, arrow/arrowPlus 3, patriot/flipflop/lightning 4. Hitstop = tier × 30ms (tier ≥ 3 only); shake and zoom scale with tier.

Specials (child damage derived from `impactStats` direct of the parent):
- rock: splits into 3 pebbles (30% each) on impact, each bounces once. Tap triggers mid-air split.
- chicken: feather puff; egg falls and pops after 0.6s (40%).
- fridge: freezes stars in blast 1.5s (no drift, cannot fire); next hit on frozen star ×1.5 with shatter sound.
- car: skids ~120px leaving a burning track 2s; touching stars burn 3 ticks × 10%.
- arrow: shockwave ring, stronger nudge, smoke column (visual only).
- arrowPlus: after 0.4s flight (or tap) splits into 3 homing mini-rockets (40% each).
- patriot: steers toward enemy missiles within 90px of its path; intercept shows "יירוט!".
- flipflop: after a hit boomerangs back and can hit one more star; hit stars are stunned 2s (dizzy face, cannot fire).
- watermelon: bursts into 6 falling seeds (25% each); makes stars wet 4s.
- duck: bounces to the nearest other living star up to 4 times (60% each), squeak per bounce.
- lightning: chains to up to 4 stars within 160px (70% each); 8 on wet stars.

Element combos: frozen + any hit = shatter ×1.5; wet + lightning = double chain; burning on lava theme ×1.5; fridge freeze lasts 2.5s on ice theme.

Hitstop and slow-mo are a `timeScale` applied to game `dt` in `drawGame`; the stage timer uses scaled dt.

Events: meteors deal level × 2 per hit, one every ~0.4s, with "מטר מטאורים!" toast. Boss plates drop level × 3 coins each; boss uses the normal star with a `boss` flag, ~1.6× radius and drawn plates. Golden star is an extra star (does not block level clear if it escapes) with HP = level × 2.
Holidays (Hebrew calendar via `Intl.DateTimeFormat("he-u-ca-hebrew")`): Hanukkah 25 Kislev–2 Tevet, Purim 10–16 Adar (Adar II in leap years), Lag BaOmer 15–21 Iyar. Holiday weapons show in the weapon bar only during their window, damage 25, radius 55: dreidel spins and drills then lands on נ/ג/ה/ש for a random effect; gragger sends a noise wave stunning all stars 1.5s; bonfire sets stars in blast burning.

## Verification

**Commands:**
- `npm run build` -- expected: exits 0 with no TypeScript errors.

**Manual checks:**
- `npm run preview`: each weapon sounds and bursts differently; mute persists; specials W5/W6; slow-mo on last star; golden/boss/meteor events; shop preview; old save loads; offline reload works.

