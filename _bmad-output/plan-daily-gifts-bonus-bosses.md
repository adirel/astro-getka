---
title: 'Daily gifts and bonus boss levels'
type: feature
ticket: ''
created: '2026-12-23'
status: built
baseline_revision: '6257319e8582e46a269dcb9f2e4741b48bdcbb83'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - AGENTS.md
  - _bmad-output/brainstorm-daily-gifts-bonus-bosses/ideas.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Levels repeat endlessly with no peak moments and no reason to come back tomorrow.

**Approach:** Every 10th level becomes a bonus level against one cosmic boss built from a data row. The boss throws small projectiles and periodically launches a big one at the slingshot, which the player parries with the astronaut's jump-and-meter timing. Beating a boss earns that boss's trophy power as saved charges. Separately, the first cleared level of each local day leaves a gift box on the summary screen, with a 7-day streak calendar.

**Success signal:** At level 10 a kid meets Saturn, parries a ring saw back at it by tapping at the top of the meter, wins a "טבעת שבתאי" charge and fires it later. The next day, clearing a level opens a new gift. Old saves still load.

## Boundaries & Constraints

**Always:**
- Bonus level when `level % 10 === 0`. Boss index `b = level/10 - 1`; roster `ROSTER[b % 6]`; strength tier `t = b`; loop rank `floor(b/6)` shown as ⭐ next to the name.
- Roster (Hebrew name · small shot · big attack · trophy power): Saturn שבתאי · asteroids · ring saw · טבעת שבתאי 🪐; Sun השמש · fireballs · sun ray · קרן שמש ☀️; Jupiter צדק · hail · storm tornado · סופת צדק 🌪️; Mars מאדים · red rocks · giant boulder · גשם סלעים ☄️; Black hole חור שחור · dark orbs · vortex disc, and it also pulls player shots toward itself · פצצת חור שחור 🕳️; Comet שביט · ice shards · ice comet · פצצת אטום ☢️.
- All bosses share one mechanic and differ only in data and drawing (user decision).
- Parry (user design):
  - When a big attack is incoming, tapping the astronaut or the big "קפוץ!" button makes him jump, and a meter starts rising and falling.
  - The next tap, anywhere on the canvas or the button, strikes.
  - The strike succeeds only when the meter is ≥ 90%. Any other strike, or no strike before arrival, counts as a hit.
- Parry outcomes:
  - A successful parry sends the attack back to the boss for 12% of its max HP.
  - A perfect parry (meter ≥ 98%) deals 36% and shows "מושלם!".
- Player shots also damage the boss through the normal hit pipeline.
- Hitting a small boss shot with any player projectile sends it back at the boss for 4% of its max HP.
- Running out of health in a bonus level ends the game, as a normal loss does. The save made after clearing level 9 is untouched, so "load game" retries the boss.
- Bonus levels have a 120 s timer. When it runs out the boss flees: the level advances, but no trophy is awarded.
- Bonus levels turn off ordinary stars, the boss-star plates, the golden star, meteors and ordinary star missiles.
- Trophy charges: one per boss win, capped at 3 per power. A win at the cap pays level × 20 coins instead.
- Firing a power from its weapon-bar button:
  - Ordinary stars take 50% of their max HP; the atom bomb does 100%.
  - A boss always takes a fixed 20% of its max HP.
- Daily gift:
  - Granted on a level clear when today's local `YYYY-MM-DD` is later than `lastGiftDate`. If the clock moves backward, no gift.
  - Streak: +1 when the gap is 1 or 2 days (one-day forgiveness); otherwise it resets to 1.
  - The gift waits as `giftReady` until it is opened on a clear summary.
- New meta data lives in the new key `astro-getka.meta.v1` (`lastGiftDate`, `giftStreak`, `giftReady`, `charges`). Missing or broken data falls back to defaults. `SavedGame` and the existing keys are unchanged, so old saves load.
- All new text is Hebrew. Touch and mouse behave the same. Reduced motion means no shake or zoom.
- Bump `CACHE` in `public/sw.js` to `astro-getka-v10`.

**Never:**
- No new libraries, image files or audio files.
- No solar-system map, boss gallery, slingshot skins, trophy shelf or space postman (WON'T/COULD).
- Do not change existing weapon stats, normal-level star generation, or the 60 s timer on normal levels.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| B1 | Enter bonus | Level 10 starts | Only Saturn appears; intro toast and banner; full-width HP bar with name; HUD timer 120 | — |
| B2 | Perfect parry | Jump, then strike at ≥ 98% | Saw flies back; boss −36%; "מושלם!" | — |
| B3 | Bad strike | Strike below 90% | Counts as a hit: health −(10 + 2t); assist lowers the next threshold by 0.04, down to 0.78, and it resets after a success | — |
| B4 | No reaction | Saw reaches the slingshot | Hit, same as B3 | — |
| B5 | Boss defeated | Boss HP 0 | Level clear; +1 trophy charge, or coins at the cap; summary shows the trophy | — |
| B6 | Health 0 in bonus | Health ≤ 0 | Game over; save still at level 10 | — |
| B7 | 120 s pass | Boss alive | "הבוס ברח!"; level advances with no trophy | — |
| G1 | First clear today | `lastGiftDate` < today | 🎁 with 7-day calendar on the summary; tapping opens and applies the reward | — |
| G2 | Second clear today | Same date | No new gift; an unopened gift still shows | — |
| G3 | Clock moved back | today < `lastGiftDate` | No gift | — |
| G4 | Old or broken meta | Key missing or invalid JSON | Defaults are used; the game runs | console.error only |

</frozen-after-approval>

## Code Map

- `src/main.ts`:
  - `SavedGame` (31): unchanged.
  - `Star` (41): add runtime `cosmic: BossId | null`.
  - `Missile` (120): add `look` and `returning`.
  - `makeStar` (353).
  - `startLevel` (388): branch for bonus; skip the `level % 5` plates, golden star and meteors.
  - `hudValues` (471): timer limit 60 or 120.
  - `renderGameScreen` (481): power buttons (`data-power`) and the "קפוץ!" button (`data-action="jump"`).
  - `onPointerDown` (547): astronaut tap, or strike while jumping, takes priority.
  - `hurtStar` (976): boss kill.
  - `drawGame` (1313):
    - Gate missiles at 1355 for bonus levels; add the boss attack loop.
    - Star draw at 1504: `drawPlanet` instead of `drawStar` for cosmic stars, keeping `drawFace`.
    - Missile loop at 1789: boss looks and deflection.
    - Astronaut draw at 1840: jump offset and meter.
    - End checks at 1851: 120 s flee.
  - `finishLevel` (1871): trophy and daily-gift grant.
  - `renderSummary` (1897): gift box, calendar, trophy line.
  - Click handler (1991): `jump`, `power`, `gift`.
- `src/hero.ts`: `Astronaut.draw(ctx, x, y, …)`; pass the jump-raised y. `feel("cheer"|"hurt")`.
- `src/sfx.ts`: `play` switch (168). Add `jump`, `parry`, `perfect`, `bossIntro`, `bossThrow`, `bossBig`, `gift`, `power` to the switch and to `SoundName` in `src/weapons.ts` (21).
- `src/effects.ts`: reuse `explosion`, `firework`, `text`, `sparks`, `addShake`, `shapedDebris`.
- `public/sw.js`: line 1 `CACHE`.
- `README.md`: features section.

## Tasks & Acceptance

**Execution:**
- [x] `src/bosses.ts` (new) -- `BossId`, `BOSSES` data rows (name, colors, small/big looks, pull, power), `POWERS` rows (name, emoji, color, ratio, word, sound), `drawPlanet`, `drawBigAttack` -- each boss is one data row.
- [x] `src/gifts.ts` (new) -- meta load/save with defaults, `localDate()`, `dayGap()`, `grantDailyGift()`, the 7-day `GIFT_DAYS` table, `addCharge()` -- date and meta logic kept out of `main.ts`.
- [x] `src/main.ts` -- wire B1–B7 and G1–G4.
- [x] `src/sfx.ts`, `src/weapons.ts` -- new sound recipes and names.
- [x] `src/style.css` -- jump button (big, pulses when active), power buttons, gift box shake, calendar.
- [x] `public/sw.js` -- `astro-getka-v10`.
- [x] `README.md` -- document bonus bosses, parry, trophies and daily gifts.

**Acceptance Criteria:**
- WHEN a power button is pressed with charges > 0 during play, the system shall apply its damage, decrement and persist the charge, and hide the button at 0.
- WHEN the gift box is opened, the system shall apply the reward, persist the meta and the run save, and show the reward in Hebrew.
- WHILE no big attack is incoming, tapping the astronaut shall not start a jump.

## Implementation Notes

- Assumptions: parry threshold = max(0.78, min(0.94, 0.9 + 0.01t) − assist); the first big attack waits one full interval; gift amounts use the level just cleared; a gift power when every power is at the cap pays level × 20 coins; the gift shows only on clear summaries (an unopened gift waits for the next clear); trophy powers hit every live star (cosmic bosses take 20% of max HP per power).
- A flee (B7) clears the level and can grant the daily gift, but gives no trophy.
- Meta (charges, streak) lives in `astro-getka.meta.v1`; `SavedGame` is unchanged.
- Verified with `npm run build` and a headless Chrome smoke run of B1, B5, G1, G4 (missing and broken JSON), the parry button flow, and a normal level 7 — no page errors.

## Plan Change Log

## Review Triage Log

## Design Notes

**Boss as a Star:**
- `makeStar(0.5, 0.2, hp, "elder")` with `cosmic` set, radius 46, depth chosen so the scale is about 1, slow drift, and no `boss` plates.
- HP = `level × 40 × (1 + 0.1t)`.
- Reusing `Star` keeps weapons, specials and faces working.

**Attack timing:**
- Small shot every `max(1.0, 2.2 − 0.15t)` s, at speed `125 × (1 + 0.08t)`; health −(3..8).
- Big attack every `max(6, 9 − 0.5t)` s, after a 1 s telegraph (boss glows, "!" toast).
- Big attack travel time is `max(1.8, 3 − 0.2t)` s.
- One big attack at a time.

**Meter:**
- Triangle wave 0..1 with period `max(0.7, 1.4/(1 + 0.12t))` s.
- Drawn as a vertical bar beside the astronaut, with the green zone at the top marked from the current threshold.
- Threshold = `min(0.94, 0.9 + 0.01t)` minus the assist.

**Black hole:**
- Main projectiles within 220 px are accelerated toward the boss at 160 px/s².

**Gift days, by `((streak − 1) % 7) + 1`:**
- Day 1: coins `max(30, level×15)`.
- Day 2: `level×25`.
- Day 3: full health, or `level×20` coins at 100.
- Day 4: `level×35`.
- Day 5: a free upgrade of the active shop weapon (rock if a holiday weapon is active).
- Day 6: `level×45`.
- Day 7: mystery box with a random power charge plus `level×60`.
- Days 1–6 also have a 10% chance of a random power charge.

**Example data row:**
```ts
saturn: { name: "שבתאי", body: ["#f3d58a", "#b98a3c"], ring: "#e9c77a", small: "🪨", big: "saw", pull: 0, power: "saturnRing" }
```

## Verification

**Commands:**
- `npm run build` -- expected: exits 0 with no TypeScript errors.

**Manual checks (if no CLI):**
- `npm run preview`.
- Set the `astro-getka.save.v1` level to 10 in DevTools and load the game, then check B1–B7.
- Set the meta `lastGiftDate` to yesterday or to a future date, then check G1–G3. Corrupt the meta to check G4.
- Old save loads; offline reload works.

## Review Triage Log

Lens: quick (iteration 1)

- [patch, high] bossFlees could mark a boss killed in the 120s frame as fled, so the trophy was lost (B5). Fixed: skip fleeing when the boss is dead.
- [patch, medium] Share damage (power 20%, parry 12%/36%, returned shot 4%) was multiplied by the freeze ×1.5. Fixed: share hits ignore freeze.
- [patch, medium] Hebrew gender for the Sun (מגיע/מכין). Fixed: per-boss verb forms.
- [patch, low] README: day 7 falls back to coins when all powers are capped; the rules table now covers bonus levels.
- [false] Returned Saturn rock keeps its emoji: cosmetic, not a spec violation.
