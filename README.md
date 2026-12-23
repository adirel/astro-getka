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
</p>

**A mobile-first, installable browser game. No account, no backend — just you and the stars.**

</div>

---

## 🌌 The mission

Pull back the slingshot and launch space objects at the stars before the 60-second timer runs out. Clear a level, earn coins, unlock ridiculous projectiles, and see how far your astronaut can go.

The interface is in Hebrew and laid out right-to-left. The game is built for touch screens, works on desktop too, and can be installed as a Progressive Web App.

## 🎮 How to play

1. Choose a name and tap **קדימה!** (“Let’s go!”).
2. Drag the projectile back from the slingshot and release to launch it in a straight line.
3. Hit every star before time runs out. Each star has its own health bar.
4. Spend your coins on permanent projectile unlocks, damage upgrades, and health potions.
5. From level 6 onward, stars fire missiles at your slingshot. Shoot the missiles down—or take the hit.

### Level rules

| Rule | Value |
| --- | --- |
| Stars per level | Randomly 5–10 |
| Star health | Level × a random integer from 1 to 10 |
| Time limit | 60 seconds |
| Slingshot health | 100 |
| Star kill reward | 10 points and 1 coin per point of the star's maximum health |
| Clear-time bonus | Remaining seconds × 10 × level |
| Accuracy bonus | Hit ratio × 50 × level |
| No-damage bonus | 100 × level |
| Missile damage | Randomly 1–10 health |

### 🛒 Space shop

Unlocked projectiles stay yours. Upgrade a projectile to increase its damage by 10% per upgrade; upgrade prices rise with each purchase.

On impact, the projectile shatters and damages nearby stars. More expensive projectiles have a wider, stronger blast, and each upgrade increases both damage and blast radius. Splash damage falls with distance; a direct hit takes direct damage only.

| Projectile | Damage | Price |
| --- | ---: | ---: |
| 🪨 Rock | 3 | Starter item |
| 🐓 Chicken | 10 | 30 coins |
| 🧊 Fridge | 20 | 150 coins |
| 🚗 Car | 30 | 400 coins |
| 🚀 Arrow missile | 100 | 1,500 coins |
| 🛰️ Upgraded arrow | 150 | 3,000 coins |
| 💥 Patriot missile | 200 | 5,000 coins |
| 🩴 Flip-flop | 300 | 8,000 coins |
| 🧪 Health potion | Restores health to 100 | 10 × current level |

## ✨ Features

- Painted, procedurally generated worlds (nebula, lava, ice, candy) that change every three levels, with a glowing sun, ringed planets, and a cratered planet surface.
- Interactive background: drifting rocky asteroids you can push, click, and smash, plus floating embers.
- A cheerful astronaut next to a wooden slingshot who aims, cheers, sulks, and flinches as you play.
- Fiery explosions with smoke, sparks, debris, screen shake, floating damage numbers, and coins that fly into the HUD.
- Candy-style buttons and HUD badges using the rounded Varela Round font (bundled for offline play).
- Canvas-based slingshot gameplay with touch and mouse input.
- Hebrew RTL menus, player name entry, and animated podium for the top three scores.
- Level summaries, a projectile shop, permanent unlocks, damage upgrades, and health potions.
- Missile attacks and player-controlled missile interception from level 6.
- Local high scores and a single completed-level save, stored in the browser.
- Installable PWA with cached game assets for offline play after the first successful load.
- Original SVG app icon and emoji-style illustrated projectile icons.

## 🏷️ Tags

`space-game` · `browser-game` · `slingshot-game` · `typescript` · `vite` · `canvas-2d` · `pwa` · `offline-first` · `mobile-first` · `hebrew` · `rtl`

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

## 💾 Saves and scores

Scores and the latest completed-level checkpoint are kept in the current browser profile. They are **not synced between devices** and are cleared if that browser's site data is removed. Saving is available after completing a level; the main menu's **טעינה** button resumes the saved checkpoint.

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
