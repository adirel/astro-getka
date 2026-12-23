---
title: 'Expressive stars: faces, moods, and reactions'
type: feature
ticket: ''
created: '2026-12-23'
status: built
baseline_revision: 'c9a7c5b64acf17b5cb65cb1b730022568e2413aa'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - AGENTS.md
  - _bmad-output/brainstorm-expressive-stars/ideas.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Stars are faceless targets, so they have no personality and give the player nothing to read.

**Approach:** Give every star a procedurally drawn face plus a short-lived mood (hurt, charging, scared, happy, glance, neutral) driven by existing events, then layer the agreed brainstorm tiers (MUST + SHOULD + COULD) on that mood system. Moods are runtime-only.

**Success signal:** On a phone, a player can tell at a glance which star just dodged, which is hurt, which is scared, and which is about to fire, and the game still builds, plays offline, and loads old saves.

## Boundaries & Constraints

**Always:**
- Draw faces and accessories in Canvas code; no image files or libraries.
- Mood, persona, pair, nudge, and charge state live only on runtime `Star`; never add fields to `SavedGame` or change `STORAGE` keys.
- All new player-facing text is Hebrew.
- Touch and mouse behave identically (only pointer events).
- Under `prefersReducedMotion()`, skip hop, tremble, shiver, and nudge motion; faces still change.
- Charging and hurt faces always show; other non-neutral faces are capped at 3 stars at once (highest priority wins: hurt > charging > scared > glance > happy > theme idle).

**Never:**
- Saved personalities across levels, healer/queen archetypes, rhythm firing, shields, or shared damage between pairs (WON'T tier).
- Changing weapon stats, star HP formula, timer, or missile damage.
- A new `CACHE` bump: `astro-getka-v6` is uncommitted and unreleased, so it already covers this release.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| R1 | Near miss | Projectile enters a star's graze ring (radius + 18px) then leaves it without hitting that star | Happy arcs + hop for 0.5s; Hebrew toast at most once per 4s | Projectile removed while inside ring: no reaction |
| R2 | Hit | Direct or splash damage | Hurt chevrons while `flash` > 0; linked partner flinches (hurt face, no damage); stars within blast radius nudged outward | Dead star: no face |
| R3 | Low HP | `hp / maxHp < 0.3` | Scared face + tremble; a bigger nearby star moves between it and the slingshot for up to 3s | No bigger star alive: no protector |
| R4 | Charge-up | Level ≥ 6, missile due | Chosen star shows angry face and swells for 0.6s, then fires from its current position | Star dies while charging: no missile, `+level*2` bonus coins and Hebrew toast; timer resets |
| R5 | Neighbour pops | Star destroyed | Alive stars within 30% of canvas width glance at the explosion with a sweat drop for 0.8s | Last star: nothing to glance |
| R6 | Old save | `astro-getka.save.v1` from before the change | Loads and plays normally | — |

</frozen-after-approval>

## Code Map

- `src/main.ts` -- `Star` interface (~45) add runtime fields; `startLevel` (~268) assigns persona, pairs, resets moods; `drawStar`/`starPosition` (~544-561) unchanged; `resolveImpact` (~565) sets hurt, partner flinch, nudge, glance on death, charge-kill bonus; `drawGame` star loop (~653) updates mood timers and calls `drawFace`; missile block (~669) becomes charge-then-fire; projectile loop (~688) adds graze tracking; `Projectile` gains `grazed: Set<Star>`.
- `src/faces.ts` (new) -- `StarMood`, `Persona` types, `drawFace(ctx, …)` (five-mark faces, depth-scaled line width, white eyes with dark outline), `visibleMoods(stars)` applying priority + cap.
- `src/scenery.ts` -- `FieldOptions`/`SpaceField` (~313): optional `faces` flag draws two dot eyes on rocks, squeezed for 0.4s after `strike`/`shockwave` hits; enable for `backgroundField` in `main.ts` only.
- `src/art.ts` -- reuse `prefersReducedMotion`, `withAlpha`.
- `src/hero.ts` -- reference only: `Astronaut.feel` timer pattern to mirror; do not change.
- `src/effects.ts` -- reuse `effects.text`, `flyCoins`; do not change.

## Tasks & Acceptance

**Execution:**
- [x] `src/faces.ts` -- create face drawing (neutral with blinks, happy, hurt, scared + sweat, angry/charging brows, glance pupils, sleepy dots for far stars), persona looks (baby: bigger eyes; elder: bushy brows, slow blink), theme idle (ice shiver, lava sweat, candy giddy bounce), and `visibleMoods` cap -- one home for all face art.
- [x] `src/main.ts` -- extend `Star`/`Projectile`; assign persona from `maxHp / level` (≤3 baby, ≥8 elder) and one adjacent pair when ≥6 stars; implement R1–R5; pupils track the drag point while aiming, else the nearest projectile, else forward; protector movement; nudge velocity decaying over ~0.4s; Hebrew toasts: near miss `כמעט! הכוכב התחמק 😜`, charge kill `עצרת אותו בזמן! +{n} מטבעות` -- gameplay wiring.
- [x] `src/scenery.ts` -- `faces` option on `SpaceField` -- menu personality.

**Acceptance Criteria:**
- WHEN the game screen shows living stars, each star shall display eyes that blink and follow the slingshot drag point while aiming.
- WHEN more than three stars qualify for a cosmetic mood, the system shall show at most three non-neutral faces, excluding hurt and charging.
- WHEN stars are far (small depth scale), the system shall draw a simplified face that stays legible.
- WHEN the main menu is shown, background rocks shall have eyes that squeeze when struck.

## Implementation Notes

## Plan Change Log

## Review Triage Log

Quick lens: no findings.

## Design Notes

Mood is a single `{ mood, timer, lookX, lookY }` per star, overwritten only by an equal-or-higher-priority event, decaying to neutral — the same pattern as `Astronaut.feel`. Charging replaces the instant random missile: `chargingStar` + `chargeTimer` in `main.ts`; firing uses the star's live `starPosition`, fixing the current spawn from the un-bobbed base position. Pair partner glances at its partner every few seconds so players learn the link.

## Verification

**Commands:**
- `npm run build` -- expected: exits 0 with no TypeScript errors.

**Manual checks (if no CLI):**
- Production preview on phone and desktop: R1–R5 visible, level 6+ charge readable, menu rocks have eyes, offline reload still works, an old save still loads.
