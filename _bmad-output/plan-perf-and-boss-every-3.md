---
title: 'Smooth heavy shooting and a boss every 3 levels'
type: feature
ticket: ''
created: '2026-12-23'
status: built
baseline_revision: '7e18af3ec4a5fbf8053091465a76c1a94d843523'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context: ['AGENTS.md']
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The game slows down when the player fires many shots in a row, because every projectile adds text drawing, trail glows and particles on each frame. Bonus boss levels come only every 10 levels, and the user wants one every 3.

**Approach:**
- Make the per-frame drawing cost of each shot cheaper and keep the particle load bounded, with no visible change to how the game looks or plays when only a few shots are in the air.
- Move bonus boss levels to every 3rd level. Each boss is still stronger than the one before.

**Success signal:** Firing quickly with several weapons on a throttled CPU keeps frames close to 60 fps, the same effects appear, and level 3 is a boss.

## Boundaries & Constraints

**Always:**
- Use only plain TypeScript and Canvas 2D; add no library.
- Keep the game working offline with touch and mouse.
- Keep old `localStorage` saves loading. The `SavedGame` and meta shapes do not change.
- Bump `CACHE` in `public/sw.js`.
- Keep every effect type (fire, glow, smoke, spark, debris, shape, ring, bolt, text) and each weapon's trail look when the load is light.

**Never:**
- Do not change gameplay numbers other than the boss cadence and the boss index and tier that derive from it.
- Do not lower the device pixel ratio cap (2) or the visual quality when the load is light.
- Do not touch the brainstorm HTML archives in `_bmad-output/`.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| P1 | Rapid fire | 15+ shots in ~5 s, mixed weapons | Smooth frames; projectiles, trails and hits still visible | Particles beyond the budget are dropped, not queued |
| P2 | Light load | 1 shot in flight | Looks identical to before (trail, emoji, explosion) | — |
| P3 | Emoji projectile | Any emoji weapon or boss small shot | Drawn from a cached bitmap, same size and rotation as the text | Cache keyed by emoji; size scales via `drawImage` |
| P4 | Resize mid-game | Window or orientation change | Canvas resizes on the next frame | Size cache invalidated every frame |
| B1 | Level 3, 6, 9… | `level % 3 === 0` | Boss level; the boss order cycles through ROSTER starting at Saturn on level 3 | — |
| B2 | Old save on level 10 | Save from v10 | Level 10 is now a normal level; level 12 is a boss | No migration needed |
| B3 | Boss strength | n-th boss (n from 0) | tier = n, HP = level × 40 × (1 + 0.1·tier); the existing timing caps still apply | — |

</frozen-after-approval>

## Code Map

- `src/main.ts`
  - `resizeGameCanvas` (~647) calls `getBoundingClientRect` each time it runs, and it runs several times per frame: from `slingAnchor`, `drawGame`, and the code around 904 and 1269. Cache the size once per animation frame, then reset the cache in `frame()`.
- `src/main.ts`, projectile loop (~1853–2005)
  - Each frame it draws 12 trail glows and calls `fillText` for the emoji (~1946). It also spawns a trail particle with probability 0.9 (~1922).
- `src/main.ts`, missile drawing (~2089–2094)
  - Draws the boss small-shot emoji with `fillText`.
- `src/main.ts`, `startBossFight` (~462) and `startLevel` (~497): `level / 10 - 1` and `level % 10 === 0`. Update the comment on line 462.
- `src/effects.ts`
  - `MAX_PARTICLES = 420`.
  - `update` makes a new array with `filter` every frame.
  - `trail()` spawns particles with no load check.
  - `explosion` / `weaponHit` spawn about 100 particles per hit.
- `src/art.ts`: sprite caches (`glowSprite`, `fireSprite`). Add the emoji-sprite helper here.
- `src/shatter.ts`: already caches an emoji sprite (48px text on a 64px canvas). It can reuse the new helper.
- `README.md` lines 52, 97 and 121 say "every 10th level" or "tier 0 at level 10".
- `public/sw.js`: `CACHE` is `astro-getka-v10`.

## Tasks & Acceptance

**Execution:**
- [x] `src/art.ts` -- Add `emojiSprite(emoji)`. It renders the emoji once at high resolution (about 96px, DPR-safe) into a cached canvas, and callers draw it with `drawImage`. -- Replaces costly per-frame emoji text rendering.
- [x] `src/shatter.ts` -- Use `emojiSprite` instead of its private cache. -- One cache for all emoji sprites.
- [x] `src/main.ts` -- Projectile and missile emoji: switch from `fillText` to `drawImage(emojiSprite(…))` at the same visual size. Thin the trail glows when 6 or more projectiles are in flight (draw every 2nd point). Scale the trail-particle spawn chance by `effects.load`. -- Cuts the per-projectile cost.
- [x] `src/main.ts` -- Cache the `resizeGameCanvas` result for each frame (reset in `frame()`). -- Removes repeated forced layout.
- [x] `src/effects.ts`
  - Expose `load` (0–1, particle count ÷ MAX).
  - `trail()` skips spawning with a probability that grows with load above 0.5.
  - `explosion` / `sparks` / `burst` / `shapedDebris` scale their counts down above 0.6 load, and never below a visible minimum.
  - `update` compacts the particle array in place instead of filtering into a new one.
  - Rationale: bounds the fill-rate when many hits overlap.
- [x] `src/main.ts` -- Bosses every 3rd level: `level % 3 === 0` and `index = level / 3 - 1`, and update the comment. -- B1–B3.
- [x] `README.md` -- Update the cadence, the tier wording, and the changelog line to say every 3rd level, with tier 0 at level 3. -- Keeps the docs true.
- [x] `public/sw.js` -- Set `CACHE` to `astro-getka-v11`. -- Returning players get the new build.

**Acceptance Criteria:**
- WHEN 20 shots are fired within 5 s under 4× CPU throttling, the system shall keep the median frame time at or below the same run on the baseline build, and at least 30% faster on the busiest second.
- WHEN a single projectile is in flight, the system shall draw the same trail and emoji as before.
- WHILE the particle count is below half of MAX, the system shall spawn effect counts identical to before.

## Implementation Notes

- Stress run: headless Edge, 4× CPU throttle, 420×860 viewport at 2× DPR, level 49, 20 shots with mixed weapons, seeded `Math.random`, 3 rounds. Median frame time went from 66.7 ms (baseline) to 16.7 ms (change). The busiest second's mean frame time went from 115/125/119 ms to 55/92/68 ms (−52%, −27%, −43%). No page errors.
- On the throttled baseline, the 20 synthetic shots took about 30 s, so shot timing differs between the two runs.
- Emoji sprite and `fillText` glyph bounding boxes match within 1 px at 18, 24 and 40 px.
- Boss check: levels 3 (Saturn), 6 (Sun) and 12 (Mars) are bosses; levels 4 and 10 are normal.

## Plan Change Log

## Review Triage Log

## Design Notes

- Emoji sprite: draw `drawImage(sprite, -s/2, -s/2, s, s)`, where `s` is the old font px size multiplied by the sprite's padding ratio, so the glyph lands at the same size as the old `fillText`. Check visually against a baseline screenshot.
- Load scaling lives inside `Effects`, so callers need no changes except the projectile trail chance. Keep one helper, for example `private scaled(n) => load < 0.6 ? n : Math.max(2, Math.round(n * (1 - load)))`.
- The boss cadence uses the plain modulus, so no constant is needed. Keep `tier = index`, so each boss is stronger than the last; the existing `max()` caps keep later tiers fair.

## Verification

**Commands:**
- `npm run build` -- expected: success, no TypeScript errors.
- A headless Edge stress script using `playwright-core` with `channel: 'msedge'`, run as a temp script and then deleted:
  - Set 4× CPU throttle via CDP and start level 1.
  - Fire 20 synthetic pointer drags in 5 s.
  - Record rAF frame times on both the baseline (`git stash` or a worktree at the baseline) and the change.
  - Expected: the acceptance numbers hold, with no page errors.
- Set the save to level 3 and load: a boss banner appears. At level 4: a normal level.

**Manual checks:**
- Rapid-fire every weapon on a phone: smooth, and the trails and explosions are still visible.
- Level 3 boss, level 6 next boss (Sun), level 10 normal.

Lens: quick (iteration 1). Verdicts: medium 0, low 3, false 1, maybe-false 2.

- [low, patch] effects.ts burst(): stride thinning under load drops the light palette colour and the starburst's long rays. Fixed: rays are now kept so that both colours and all lengths survive.
- [maybe-false, defer] AC1: one of three runs had a busiest-second gain of -27% (below 30%), and the baseline fired its shots over ~30 s, not 5 s. The median improved 66.7 -> 16.7 ms. Settle by re-measuring with identical shot timing (inject shots by the clock rather than pointer events).
- [maybe-false, grouped with above] AC1 was measured under unequal load. Same root cause.
- [false] Double trail throttling makes trails invisible: the glow trail (drawImage per trail point) is drawn every frame whatever the particle load, so trails stay visible (P1).
- [low, reject] The resizeGameCanvas cache is stale in between-frame handlers: the cache is keyed by canvas element, so a re-rendered canvas re-measures; a window resize mid-frame gives at most a 1-frame stale size, which is negligible.
- [low, reject] Load re-sampled mid-hit: this only matters when crossing 0.6, which is the intended behaviour under load; a fix adds plumbing.
