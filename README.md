<div align="center">

# 🚀 Astro-Getka · אסטרו־גטקה

### A tiny space slingshot game with a big galactic mission.
### משחק רוגטקת חלל בעברית — מותחים, משגרים, ומצילים את הגלקסיה ✨

<p>
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white">
  <img alt="Vite" src="https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white">
  <img alt="Canvas 2D" src="https://img.shields.io/badge/Canvas-2D-ff6b8a?style=for-the-badge">
  <img alt="PWA" src="https://img.shields.io/badge/PWA-Offline_ready-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white">
  <img alt="Hebrew RTL" src="https://img.shields.io/badge/UI-Hebrew_RTL-20a889?style=for-the-badge">
  <a href="https://github.com/adirel/astro-getka/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/adirel/astro-getka?style=for-the-badge&color=ffb347"></a>
  <img alt="Free to play" src="https://img.shields.io/badge/Price-Free-2ecc71?style=for-the-badge">
</p>

**A free, mobile-first, installable browser game. No account, no backend — just you and the stars.**

**משחק חינמי בעברית לילדים ולכל המשפחה · עובד בנייד ובמחשב · אפשר להתקין ולשחק גם בלי אינטרנט**

### [▶️ Play now · לשחק עכשיו](https://adirel.github.io/astro-getka/)

<img src="public/screenshot-phone.png" alt="Astro-Getka gameplay: an astronaut and a slingshot on a cratered planet launch a rock at smiling stars, with a 'טראח!' explosion" width="320">

</div>

---

## 🌌 The mission

Pull back the slingshot and launch space objects at the stars before the 60-second timer runs out. Clear a level, earn coins, unlock ridiculous projectiles, and see how far your astronaut can go.

The interface is in Hebrew and laid out right-to-left. The game is built for touch screens, works on desktop too, and can be installed as a Progressive Web App.

**בעברית:** אסטרו-גטקה הוא משחק רוגטקה בחלל. מותחים את הרוגטקה ומשגרים על הכוכבים אבנים, תרנגולים, אבטיחים, מקררים, מכוניות, ברווזי גומי, טילים, כפכפים וברקים. כל נשק נשמע אחרת ומתפוצץ אחרת, ולכל אחד יש כוח מיוחד. מפוצצים את כל הכוכבים לפני שנגמר הזמן, אוספים מטבעות, קונים ומשדרגים נשק, ונלחמים בבוסים, בכוכבי זהב ובמטר מטאורים. בחנוכה, בפורים ובל״ג בעומר מקבלים נשק חג מיוחד: סביבון, רעשן ומדורה.

## 🎮 How to play

1. Choose a name and tap **קדימה!** (“Let’s go!”).
2. Drag the projectile back from the slingshot and release to launch it in a straight line.
3. Hit every star before time runs out. Each star has its own health bar.
4. Spend your coins on permanent projectile unlocks, damage upgrades, and health potions.
5. From level 6 onward, stars fire missiles at your slingshot. Shoot the missiles down—or take the hit.
6. Some weapons have a special power you can trigger early: tap the sky while they're in flight.

### Level rules

| Rule | Value |
| --- | --- |
| Stars per level | Randomly 5–10 (bonus levels: one boss) |
| Star health | Level × a random integer from 1 to 10 (bonus boss: level × 40 × (1 + 0.1 × tier), where tier is 0 at level 10, 1 at level 20, and so on) |
| Time limit | 60 seconds (120 on bonus boss levels) |
| Slingshot health | 100 |
| Star kill reward | 10 points and 1 coin per point of the star's maximum health |
| Clear-time bonus | Remaining seconds × 10 × level |
| Accuracy bonus | Hit ratio × 50 × level |
| No-damage bonus | 100 × level |
| Missile damage | Randomly 1–10 health |

### 🛒 Space shop

Unlocked projectiles stay yours. Upgrade a projectile to increase its damage by 10% per upgrade; upgrade prices rise with each purchase.

On impact, the projectile shatters and damages nearby stars. More expensive projectiles have a wider, stronger blast, and each upgrade increases both damage and blast radius. Splash damage falls with distance; a direct hit takes direct damage only.

| Projectile | Damage | Price | Special power |
| --- | ---: | ---: | --- |
| 🪨 Rock | 3 | Starter item | Tap mid-flight to split into bouncing pebbles |
| 🐓 Chicken | 10 | 30 coins | Lays an exploding egg (tap mid-flight to drop it early) |
| 🍉 Watermelon | 8 | 60 coins | Sprays seeds; wet stars conduct lightning |
| 🧊 Fridge | 20 | 150 coins | Freezes stars; hitting a frozen star shatters it for extra damage |
| 🚗 Car | 30 | 400 coins | Leaves burning skid marks that set stars on fire |
| 🦆 Rubber duck | 45 | 600 coins | Bounces from star to star |
| 🚀 Arrow missile | 100 | 1,500 coins | Shockwave that pushes stars away |
| 🛰️ Upgraded arrow | 150 | 3,000 coins | Splits into homing mini-rockets |
| 💥 Patriot missile | 200 | 5,000 coins | Steers toward enemy missiles |
| 🩴 Flip-flop | 300 | 8,000 coins | Stuns stars and flies back for a second hit |
| ⚡ Lightning | 220 | 9,000 coins | Chains between stars, twice as far through wet stars |
| 🧪 Health potion | Restores health to 100 | 10 × current level | — |

### 🕎 Holiday weapons

During the holiday week, a free holiday weapon joins your arsenal. It is never kept after the holiday.

| Holiday | Weapon | Special power |
| --- | --- | --- |
| Hanukkah | 🌀 Dreidel | Lands on נ (freeze), ג (hit every star), ה (double blast) or ש (bonus coins) |
| Purim | 📢 Gragger | Stuns every star on screen |
| Lag BaOmer | 🔥 Bonfire | Sets stars on fire |

### ☄️ Level events

- **Meteor shower** (level 3+, sometimes): meteors rain down and damage stars for free.
- **Boss star** (every 5th level): triple health and three armor plates that drop coins as they break.
- **Golden star** (level 3+, sometimes): zigzags across the sky and pays a big bonus, but escapes after 8 seconds.
- **Bonus boss** (every 10th level): one giant cosmic boss — Saturn, the Sun, Jupiter, Mars, a black hole or a comet — fights back for 120 seconds. Shoot its small shots out of the air to send them back. When it charges a big attack, tap the astronaut (or the **קפוץ!** button) to jump, then tap again when the parry meter is in the green to strike it back; a perfect hit sends back more. Miss and the slingshot takes the hit. If time runs out, the boss flees and the run continues without a trophy.

### 🏆 Trophy powers and daily gifts

- Beating a bonus boss gives a trophy power charge (Saturn's ring, sun ray, Jupiter storm, Mars rain, black-hole bomb or atom bomb). Each power holds up to 3 charges; a win at the cap pays level × 20 coins instead. Tap a power button during any level to use it.
- The first level you clear each day shows a gift box on the summary screen. Returning on consecutive days builds a 7-day streak calendar with growing gifts (coins, a full heal, a free upgrade, and more); missing two or more days restarts the streak. Day 7 always includes a power charge, and other days sometimes do; if every power is already at the cap, that charge becomes level × 20 coins.

## ✨ Features

- Every weapon has its own sound, trail, explosion shape, comic-style Hebrew sound word, and special power.
- Bigger weapons hit harder on screen too: screen shake, a zoom punch, a brief freeze on impact, and slow motion on the final kill (all off when the device asks for reduced motion).
- Synthesized sound effects with a mute button, plus vibration on supported phones.
- Shop previews that show each weapon in action before you buy it.
- Expressive stars with faces and moods: they blink, glance, get scared, protect each other, and react to near misses.
- Combos, element interactions (freeze + shatter, wet + lightning, fire on the lava world), bosses, golden stars, and meteor showers.
- Painted, procedurally generated worlds (nebula, lava, ice, candy) that change every three levels, with a glowing sun, ringed planets, and a cratered planet surface.
- Interactive background: drifting rocky asteroids you can push, click, and smash, plus floating embers.
- A cheerful astronaut next to a wooden slingshot who aims, cheers, sulks, and flinches as you play.
- Fiery explosions with smoke, sparks, debris, floating damage numbers, and coins that fly into the HUD.
- Candy-style buttons and HUD badges using the rounded Varela Round font (bundled for offline play).
- Canvas-based slingshot gameplay with touch and mouse input.
- Hebrew RTL menus, player name entry, and animated podium for the top three scores.
- Level summaries, a projectile shop, permanent unlocks, damage upgrades, and health potions.
- Missile attacks and player-controlled missile interception from level 6.
- Bonus boss levels every 10 levels with a jump-and-parry timing meter, trophy power charges, and a daily gift with a 7-day streak calendar.
- Local high scores and a single completed-level save, stored in the browser.
- Installable PWA with cached game assets for offline play after the first successful load.
- Original SVG app icon and emoji-style illustrated projectile icons.

## 🏷️ Tags

`space-game` · `browser-game` · `html5-game` · `web-game` · `slingshot-game` · `arcade-game` · `casual-game` · `physics-game` · `kids-game` · `family-game` · `free-game` · `typescript` · `vite` · `canvas-2d` · `game-development` · `web-audio` · `pwa` · `progressive-web-app` · `offline-first` · `mobile-first` · `touch` · `no-dependencies` · `hebrew` · `rtl` · `israel` · `jewish-holidays` · `bmad-method`

### 🔎 Search terms

**English:** Hebrew space game, free slingshot game, browser game for kids, offline HTML5 game, installable PWA game, Angry Birds–style space shooter, Hanukkah game, Purim game, Lag BaOmer game.

**עברית:** משחק חלל בעברית, משחק רוגטקה, משחקים לילדים בחינם, משחק אונליין בעברית, משחק בלי אינטרנט, משחק לנייד, משחק חנוכה, משחק פורים, משחק ל״ג בעומר, אסטרו גטקה, אסטרוגטקה.

## 🧰 Built with

- **TypeScript** for game and interface logic.
- **Vite** for local development and production builds.
- **HTML Canvas 2D** for the animated space scene and gameplay.
- **CSS** for the responsive interface and rotating trophy presentation.
- **Web App Manifest + Service Worker** for installation and offline asset caching.
- **localStorage** for on-device scores and saved progress.

No server, account system, cloud database, or runtime framework is required.

## 🚀 Run it locally

Requirements: Node.js and npm.

```bash
git clone https://github.com/adirel/astro-getka.git
cd astro-getka
npm install
npm run dev
```

Vite prints a local URL in the terminal. Open it in your browser to play.

### Production build

```bash
npm run build
npm run preview
```

The production output is generated in `dist/`. To test the installable/offline PWA behavior, use the production preview over `localhost` or HTTPS; service workers are disabled during Vite development.

### Deployment

Every push to `main` builds the game and publishes it to GitHub Pages at https://adirel.github.io/astro-getka/ (see `.github/workflows/deploy-pages.yml`). The build uses relative paths, so the same `dist/` also works at the root of any static host.

## 💾 Saves and scores

Scores and the latest completed-level checkpoint are kept in the current browser profile. They are **not synced between devices** and are cleared if that browser's site data is removed. Saving is available after completing a level; the main menu's **טעינה** button resumes the saved checkpoint. Trophy power charges and the daily-gift streak are stored separately and carry over between runs.

## 🤖 Developing with BMad

This project uses the [BMad Method](https://github.com/bmad-code-org/BMAD-METHOD) AI agent skills for planning and building features. The skills are installed in `.agents/skills/`, their configuration and scripts are in `_bmad/`, and every brainstorm and plan they produce is saved in `_bmad-output/`. Project rules for AI agents (Hebrew RTL text, offline play, save compatibility, the service worker cache bump, asking before commits) are in [`AGENTS.md`](AGENTS.md).

Run the skills from an AI coding agent that supports them, such as GitHub Copilot. The `uv` Python tool must be installed.

### Typical feature flow

1. **Brainstorm**: `/bmad-brainstorming <idea>` runs an ideation session and saves the ideas to `_bmad-output/brainstorm-<topic>/`.
2. **Build**: `/bmad-build Use our brainstorming results` writes a plan (`_bmad-output/plan-<topic>.md`) and waits for your approval. It then implements the plan, reviews the code, runs `npm run build`, and gives you a checklist of things to test by playing. It asks before committing.
3. **Play-test** using that checklist. There is no automated test suite.

### Other useful commands

| Command | What it does |
| --- | --- |
| `/bmad status` | Shows the installation status and suggests a next step |
| `/bmad setup` | Installs or updates BMad in the project |
| `/bmad-project-context` | Creates or refreshes the agent rules in `AGENTS.md` |
| `/bmad-review` | Reviews a diff, pull request or document |
| `/bmad-walkthrough` | Guides you through a commit or file |
| `/bmad-party-mode` | Discusses an idea with several BMad agent personas |

Past runs are good examples: see `_bmad-output/brainstorm-expressive-stars/` with `plan-expressive-stars.md`, and `_bmad-output/brainstorm-weapon-action/` with `plan-weapon-action.md`.

---

<div align="center">

**Made for curious astronauts and brave thumbs.** 🌠

</div>
