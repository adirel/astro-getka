import "@fontsource/varela-round/hebrew-400.css";
import "@fontsource/varela-round/latin-400.css";
import "./style.css";
import { asteroidSprites, glowSprite, pixelRatio, prefersReducedMotion } from "./art";
import { impactStats, splashDamage } from "./blast";
import { Effects, flyCoins } from "./effects";
import { blinkLength, drawFace, moodPriority, themeIdleFor, visibleMoods } from "./faces";
import type { FaceLook, Persona, StarMood, ThemeIdle } from "./faces";
import { Astronaut, drawSlingshot } from "./hero";
import { SpaceField, THEMES, gameBackdrop, spaceBackdrop, themeForLevel } from "./scenery";
import type { Theme } from "./scenery";
import { BURST_DURATION, createBurst, drawBurst } from "./shatter";
import type { Burst } from "./shatter";

type WeaponId = "rock" | "chicken" | "fridge" | "car" | "arrow" | "arrowPlus" | "patriot" | "flipflop";
type Screen = "menu" | "about" | "scores" | "intro" | "game" | "summary";
type RunResult = "clear" | "timeout" | "destroyed";

interface Weapon {
  id: WeaponId;
  name: string;
  emoji: string;
  damage: number;
  price: number;
  blastRadius: number;
  blastRatio: number;
}

interface ScoreEntry {
  name: string;
  score: number;
  level: number;
  date: number;
}

interface SavedGame {
  name: string;
  level: number;
  score: number;
  coins: number;
  health: number;
  owned: WeaponId[];
  upgrades: Partial<Record<WeaponId, number>>;
  activeWeapon: WeaponId;
}

interface Star {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  radius: number;
  phase: number;
  depth: number;
  drift: number;
  color: string;
  alive: boolean;
  flash: number;
  // Runtime-only personality state; never saved.
  mood: StarMood;
  moodTimer: number;
  lookX: number;
  lookY: number;
  sweat: boolean;
  persona: Persona;
  partner: Star | null;
  blink: number;
  blinkTimer: number;
  nudgeX: number;
  nudgeY: number;
  protecting: Star | null;
  protectTimer: number;
  sheltered: boolean;
}

interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  weapon: WeaponId;
  life: number;
  trail: { x: number; y: number }[];
  grazed: Set<Star>;
}

interface Missile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
}

const WEAPONS: Weapon[] = [
  { id: "rock", name: "אבן", emoji: "🪨", damage: 3, price: 0, blastRadius: 28, blastRatio: .25 },
  { id: "chicken", name: "תרנגול", emoji: "🐓", damage: 10, price: 30, blastRadius: 38, blastRatio: .30 },
  { id: "fridge", name: "מקרר", emoji: "🧊", damage: 20, price: 150, blastRadius: 48, blastRatio: .34 },
  { id: "car", name: "אוטו", emoji: "🚗", damage: 30, price: 400, blastRadius: 58, blastRatio: .38 },
  { id: "arrow", name: "טיל חץ", emoji: "🚀", damage: 100, price: 1500, blastRadius: 70, blastRatio: .40 },
  { id: "arrowPlus", name: "חץ משודרג", emoji: "🛰️", damage: 150, price: 3000, blastRadius: 82, blastRatio: .44 },
  { id: "patriot", name: "פטריוט", emoji: "💥", damage: 200, price: 5000, blastRadius: 94, blastRatio: .48 },
  { id: "flipflop", name: "כפכף", emoji: "🩴", damage: 300, price: 8000, blastRadius: 108, blastRatio: .50 },
];

const COLORS = ["#ff8b89", "#8be3ff", "#d9a1ff", "#ffe185", "#94f0c5", "#ffae6e"];
const STORAGE = { scores: "astro-getka.scores.v1", save: "astro-getka.save.v1" };
const screen = document.querySelector<HTMLElement>("#screen")!;
const backgroundCanvas = document.querySelector<HTMLCanvasElement>("#space")!;
const backgroundContext = backgroundCanvas.getContext("2d")!;
const toastElement = document.querySelector<HTMLElement>("#toast")!;
const CANVAS_FONT = '"Varela Round", system-ui, sans-serif';
const backgroundField = new SpaceField({ rocks: 7, embers: 45, minSize: 18, maxSize: 58, alpha: 0.95, faces: true });
const backgroundEffects = new Effects();
const gameField = new SpaceField({ rocks: 5, embers: 30, minSize: 14, maxSize: 34, alpha: 0.85 });
const effects = new Effects();
const astronaut = new Astronaut();
let toastTimeout = 0;
let currentScreen: Screen = "menu";
let playerName = "";
let level = 1;
let score = 0;
let coins = 0;
let health = 100;
let owned: WeaponId[] = ["rock"];
let upgrades: Partial<Record<WeaponId, number>> = {};
let activeWeapon: WeaponId = "rock";
let stageElapsed = 0;
let stageResult: RunResult = "clear";
let accuracyHits = 0;
let shotsFired = 0;
let damageTaken = false;
let stars: Star[] = [];
let projectiles: Projectile[] = [];
let missiles: Missile[] = [];
let bursts: Burst[] = [];
let clearing = false;
let slingshotDrag: { x: number; y: number } | null = null;
let lastFrame = 0;
let lastMissileAt = 0;
let chargingStar: Star | null = null;
let chargeTimer = 0;
let lastNearMissToastAt = 0;
let pairGlanceTimer = 0;
let lastRenderAt = 0;
let gameCanvas: HTMLCanvasElement | null = null;
let gameContext: CanvasRenderingContext2D | null = null;
let gameCanvasBox: HTMLElement | null = null;
let installPrompt: BeforeInstallPromptEvent | null = null;

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch (error) {
    console.error(`Could not read saved game data from ${key}`, error);
    return fallback;
  }
}

function saveScores(entries: ScoreEntry[]): void {
  localStorage.setItem(STORAGE.scores, JSON.stringify(entries));
}

function getWeapon(id: WeaponId): Weapon {
  return WEAPONS.find((weapon) => weapon.id === id)!;
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]!);
}

function showToast(message: string): void {
  toastElement.textContent = message;
  toastElement.classList.add("show");
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => toastElement.classList.remove("show"), 2300);
}

function button(label: string, action: string, primary = false, disabled = false): string {
  return `<button class="btn ${primary ? "btn-primary" : "btn-secondary"}" data-action="${action}" ${disabled ? "disabled" : ""}>${label}</button>`;
}

function shell(content: string): void {
  screen.innerHTML = `<section class="shell">${content}</section>`;
}

function go(next: Screen): void {
  currentScreen = next;
  slingshotDrag = null;
  gameCanvas = null;
  gameContext = null;
  gameCanvasBox = null;
  if (next === "menu") renderMenu();
  if (next === "about") renderAbout();
  if (next === "scores") renderScores();
  if (next === "intro") renderIntro();
  if (next === "game") renderGameScreen();
  if (next === "summary") renderSummary();
}

function renderMenu(): void {
  const saved = readJson<SavedGame | null>(STORAGE.save, null);
  shell(`
    <h1 class="brand">אסטרו<span>-</span><br>גטקה</h1>
    <p class="tagline">הרפתקה קטנה בחלל. שיגרו, פגעו, והצילו את הגלקסיה ✨</p>
    <div class="panel menu-buttons">
      ${button("🚀　מתחילים לשחק", "start", true)}
      ${button("🏆　שיאים", "scores")}
      ${button("💫　אודות", "about")}
      ${button("📡　טעינת משחק", "load", false, !saved)}
      ${installPrompt ? button("⬇️　התקנת המשחק", "install") : ""}
    </div>
    <p class="fineprint">משחק חלל קטן עם לב גדול · שמירה מקומית במכשיר</p>
  `);
}

function renderAbout(): void {
  shell(`
    <button class="back" data-action="menu">→ חזרה לתפריט</button>
    <div class="panel">
      <div style="font-size:3.2rem;margin-bottom:8px">🪐</div>
      <h2>קצת על המשחק</h2>
      <p class="copy">המשחק נוצר על ידי נועם אלפרסי</p>
      ${button("הבנתי!", "menu", true)}
    </div>
  `);
}

function renderScores(): void {
  const entries = readJson<ScoreEntry[]>(STORAGE.scores, []).sort((a, b) => b.score - a.score).slice(0, 3);
  const trophy = (rank: number, entry: ScoreEntry | undefined): string => {
    const color = rank === 1 ? "gold" : rank === 2 ? "silver" : "bronze";
    const fill = rank === 1 ? "#ffd35c" : rank === 2 ? "#dce5f6" : "#df9568";
    return `<div class="trophy"><div class="cup ${color}"><svg viewBox="0 0 100 100" aria-hidden="true"><path fill="${fill}" d="M25 12h50v17h14v13c0 14-9 23-24 25-3 5-7 9-12 11v9h18v9H29v-9h18v-9c-5-2-9-6-12-11-15-2-24-11-24-25V29h14V12Zm-5 24v6c0 7 4 12 11 14a48 48 0 0 1-3-17v-3H20Zm60 0h-8v3a48 48 0 0 1-3 17c7-2 11-7 11-14v-6Z"/><path d="M34 19h32" stroke="#fff9" stroke-width="3" stroke-linecap="round"/></svg><span class="rank">${rank}</span></div><div class="trophy-name">${entry ? escapeHtml(entry.name) : "עוד אין שיא"}</div><div class="trophy-score">${entry ? `${entry.score.toLocaleString("he-IL")} נק׳` : "—"}</div></div>`;
  };
  shell(`
    <button class="back" data-action="menu">→ חזרה לתפריט</button>
    <div class="panel">
      <h2>היכל התהילה</h2>
      ${entries.length ? `<div class="trophies">${trophy(2, entries[1])}${trophy(1, entries[0])}${trophy(3, entries[2])}</div>` : `<div class="empty-scores">עוד אין שיאים. הגלקסיה מחכה לאלוף הראשון! 🌟</div>`}
      ${button("חזרה", "menu", true)}
    </div>
  `);
}

function renderIntro(): void {
  shell(`
    <button class="back" data-action="menu">→ חזרה לתפריט</button>
    <div class="panel">
      <div style="font-size:2.8rem;margin-bottom:4px">🧑‍🚀</div>
      <h2>איך קוראים לאסטרונאוט?</h2>
      <input class="input" id="player-name" maxlength="18" autocomplete="nickname" placeholder="השם שלך" value="${escapeHtml(playerName)}" />
      <p class="copy">מותחים את הרוגטקה ומשחררים כדי לפגוע בכוכבים. כל כוכב שתפוצצו מביא נקודות ומטבעות. יש לכם 60 שניות לכל שלב — אז מוכנים להמריא?</p>
      ${button("קדימה! 🚀", "play", true)}
    </div>
  `);
  document.querySelector<HTMLInputElement>("#player-name")?.focus({ preventScroll: true });
}

function freshRun(name: string): void {
  playerName = name.trim().slice(0, 18) || "אסטרונאוט";
  level = 1;
  score = 0;
  coins = 0;
  health = 100;
  owned = ["rock"];
  upgrades = {};
  activeWeapon = "rock";
  startLevel();
}

function startLevel(): void {
  const count = 5 + Math.floor(Math.random() * 6);
  stars = Array.from({ length: count }, (_, index): Star => {
    const roll = 1 + Math.floor(Math.random() * 10);
    const hp = level * roll;
    const y = 0.12 + Math.random() * 0.36;
    const persona: Persona = roll <= 3 ? "baby" : roll >= 8 ? "elder" : "normal";
    return {
      x: 0.1 + ((index + 0.5) / count) * 0.8,
      y,
      hp,
      maxHp: hp,
      radius: 16 + Math.random() * 7,
      phase: Math.random() * Math.PI * 2,
      depth: Math.max(0, Math.min(1, 1 - y + (Math.random() - 0.5) * 0.12)),
      drift: (Math.random() - 0.5) * 0.025,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      alive: true,
      flash: 0,
      mood: "neutral",
      moodTimer: 0,
      lookX: 0,
      lookY: 0,
      sweat: false,
      persona,
      partner: null,
      blink: 0,
      blinkTimer: 1 + Math.random() * 4,
      nudgeX: 0,
      nudgeY: 0,
      protecting: null,
      protectTimer: 0,
      sheltered: false,
    };
  });
  if (count >= 6) {
    const first = Math.floor(Math.random() * (count - 1));
    stars[first].partner = stars[first + 1];
    stars[first + 1].partner = stars[first];
  }
  chargingStar = null;
  chargeTimer = 0;
  lastNearMissToastAt = 0;
  pairGlanceTimer = 3;
  projectiles = [];
  missiles = [];
  bursts = [];
  effects.clear();
  clearing = false;
  accuracyHits = 0;
  shotsFired = 0;
  damageTaken = false;
  stageElapsed = 0;
  lastMissileAt = performance.now();
  go("game");
}

function loadSavedGame(): void {
  const saved = readJson<SavedGame | null>(STORAGE.save, null);
  if (!saved) {
    showToast("אין משחק שמור עדיין");
    return;
  }
  playerName = saved.name;
  level = saved.level;
  score = saved.score;
  coins = saved.coins;
  health = saved.health;
  owned = saved.owned;
  upgrades = saved.upgrades;
  activeWeapon = owned.includes(saved.activeWeapon) ? saved.activeWeapon : "rock";
  startLevel();
}

function hudValues(): Record<string, string> {
  return {
    level: String(level),
    score: score.toLocaleString("he-IL"),
    coins: coins.toLocaleString("he-IL"),
    time: `${Math.max(0, Math.ceil(60 - stageElapsed))}`,
    health: String(health),
  };
}

function renderGameScreen(): void {
  const values = hudValues();
  const alive = stars.filter((star) => star.alive).length;
  shell(`
    <div class="game-wrap">
      <div class="hud">
        <div class="hud-item hud-level"><span class="hud-icon">🚀</span><small>שלב</small><strong data-hud="level">${values.level}</strong></div>
        <div class="hud-item hud-score"><span class="hud-icon">⭐</span><small>ניקוד</small><strong data-hud="score">${values.score}</strong></div>
        <div class="hud-item hud-coins"><span class="hud-icon">🪙</span><small>מטבעות</small><strong data-hud="coins">${values.coins}</strong></div>
        <div class="hud-item hud-time"><span class="hud-icon">⏱️</span><small>זמן</small><strong data-hud="time">${values.time}</strong></div>
        <div class="hud-item hud-health"><span class="hud-icon">❤️</span><small>חיים</small><strong data-hud="health">${values.health}</strong></div>
      </div>
      <div class="game-canvas-wrap"><canvas id="game-canvas" aria-label="משחק רוגטקת חלל"></canvas></div>
      <div class="weapon-bar">${WEAPONS.map((weapon) => {
        const selected = weapon.id === activeWeapon;
        const unlocked = owned.includes(weapon.id);
        const { direct: damage } = impactStats(weapon, upgrades[weapon.id] ?? 0);
        return `<button class="weapon ${selected ? "active" : ""} ${unlocked ? "" : "locked"}" data-weapon="${weapon.id}" ${unlocked ? "" : "disabled"}><span class="emoji">${weapon.emoji}</span>${weapon.name}<br>${unlocked ? `💥 ${damage}` : "🔒"}</button>`;
      }).join("")}</div>
      <p class="hint">מותחים את האבן לאחור ומשחררים כדי לשגר · כוכבים: ${alive}</p>
    </div>
  `);
  gameCanvas = document.querySelector<HTMLCanvasElement>("#game-canvas");
  gameContext = gameCanvas?.getContext("2d") ?? null;
  gameCanvasBox = document.querySelector<HTMLElement>(".game-canvas-wrap");
  if (gameCanvas && gameCanvasBox) {
    gameCanvas.addEventListener("pointerdown", onPointerDown);
    gameCanvas.addEventListener("pointermove", onPointerMove);
    gameCanvas.addEventListener("pointerup", onPointerUp);
    gameCanvas.addEventListener("pointercancel", () => { slingshotDrag = null; });
  }
}

function resizeGameCanvas(): { width: number; height: number } {
  if (!gameCanvas || !gameCanvasBox || !gameContext) return { width: 0, height: 0 };
  const rect = gameCanvasBox.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.max(1, rect.width);
  const height = Math.max(1, rect.height);
  if (gameCanvas.width !== Math.round(width * dpr) || gameCanvas.height !== Math.round(height * dpr)) {
    gameCanvas.width = Math.round(width * dpr);
    gameCanvas.height = Math.round(height * dpr);
  }
  gameContext.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { width, height };
}

function pointerPosition(event: PointerEvent): { x: number; y: number } {
  const rect = gameCanvas!.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

function slingAnchor(): { x: number; y: number } {
  const { width, height } = resizeGameCanvas();
  return { x: width / 2, y: height * 0.79 };
}

function onPointerDown(event: PointerEvent): void {
  if (!gameCanvas || clearing) return;
  const point = pointerPosition(event);
  const anchor = slingAnchor();
  if (point.y > anchor.y - 44 && point.y < anchor.y + 120) {
    slingshotDrag = point;
    gameCanvas.setPointerCapture(event.pointerId);
  }
}

function onPointerMove(event: PointerEvent): void {
  if (slingshotDrag) slingshotDrag = pointerPosition(event);
}

function onPointerUp(event: PointerEvent): void {
  if (!slingshotDrag || !gameCanvas) return;
  const anchor = slingAnchor();
  const point = pointerPosition(event);
  let dx = anchor.x - point.x;
  let dy = anchor.y - point.y;
  const length = Math.hypot(dx, dy);
  slingshotDrag = null;
  if (length < 16) return;
  const power = Math.min(length, 130) * 5.1;
  const normalized = Math.hypot(dx, dy) || 1;
  dx /= normalized;
  dy /= normalized;
  const radius = activeWeapon === "rock" ? 9 : 12;
  projectiles.push({
    x: anchor.x,
    y: anchor.y - 13,
    vx: dx * power,
    vy: dy * power,
    radius,
    weapon: activeWeapon,
    life: 3,
    trail: [],
    grazed: new Set(),
  });
  shotsFired += 1;
}

function depthScale(depth: number): number {
  return 0.64 + (1 - depth) * 0.55;
}

function depthAtY(y: number, height: number): number {
  return Math.max(0, Math.min(1, 1 - y / height));
}

function backgroundTheme(): Theme {
  return currentScreen === "game" || currentScreen === "summary" ? themeForLevel(level) : THEMES[0];
}

function drawBackground(dt: number): void {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const dpr = pixelRatio();
  if (backgroundCanvas.width !== Math.round(width * dpr) || backgroundCanvas.height !== Math.round(height * dpr)) {
    backgroundCanvas.width = Math.round(width * dpr);
    backgroundCanvas.height = Math.round(height * dpr);
  }
  const ctx = backgroundContext;
  const theme = backgroundTheme();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const { canvas, sun } = spaceBackdrop(width, height, dpr, theme);
  ctx.drawImage(canvas, 0, 0, width, height);
  const time = performance.now() / 1000;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const pulse = sun.r * (2.4 + Math.sin(time * 0.9) * 0.15);
  ctx.globalAlpha = 0.28 + Math.sin(time * 1.3) * 0.06;
  ctx.drawImage(glowSprite(theme.sun[1]), sun.x - pulse, sun.y - pulse, pulse * 2, pulse * 2);
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#eef6ff";
  for (let i = 0; i < 40; i += 1) {
    const x = ((i * 127.13 + Math.sin(i * 19.7) * 18) % width + width) % width;
    const y = ((i * 79.31 + Math.cos(i * 7.3) * 14) % height + height) % height;
    ctx.globalAlpha = 0.15 + (Math.sin(time * 1.2 + i) + 1) * 0.35;
    ctx.beginPath();
    ctx.arc(x, y, 0.8 + (i % 4) * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  const rocks = asteroidSprites();
  for (let i = 0; i < 3; i += 1) {
    const x = ((time * (28 + i * 7) + i * 241) % (width + 160)) - 80;
    const y = ((i * 239 + time * 13) % (height * 0.65)) + 30;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.45);
    ctx.globalCompositeOperation = "lighter";
    const trail = ctx.createLinearGradient(-70, 0, 8, 0);
    trail.addColorStop(0, "rgba(255,116,76,0)");
    trail.addColorStop(0.65, "rgba(255,116,76,.3)");
    trail.addColorStop(1, "rgba(255,211,124,.95)");
    ctx.fillStyle = trail;
    ctx.beginPath();
    ctx.ellipse(-28, 0, 44, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
    ctx.rotate(time * (1 + i));
    ctx.drawImage(rocks[i], -8, -8, 16, 16);
    ctx.restore();
  }
  backgroundField.resize(width, height);
  backgroundField.update(dt);
  backgroundField.draw(ctx, theme.ember);
  backgroundEffects.update(dt);
  backgroundEffects.draw(ctx, CANVAS_FONT);
}

const starSprites = new Map<string, HTMLCanvasElement>();

function starSprite(radius: number, color: string, dpr: number): HTMLCanvasElement {
  const key = `${color}|${radius}|${dpr}`;
  const cached = starSprites.get(key);
  if (cached) return cached;
  const extent = radius * 2.4;
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = Math.ceil(extent * 2 * dpr);
  const ctx = sprite.getContext("2d")!;
  ctx.scale(dpr, dpr);
  ctx.translate(extent, extent);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, extent);
  glow.addColorStop(0, `${color}b0`);
  glow.addColorStop(1, `${color}00`);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, extent, 0, Math.PI * 2);
  ctx.fill();
  const shape = new Path2D();
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? radius : radius * 0.5;
    const angle = -Math.PI / 2 + i * Math.PI / 5;
    if (i === 0) shape.moveTo(Math.cos(angle) * r, Math.sin(angle) * r);
    else shape.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
  }
  shape.closePath();
  ctx.fillStyle = color;
  ctx.fill(shape);
  ctx.save();
  ctx.clip(shape);
  const shine = ctx.createRadialGradient(-radius * 0.3, -radius * 0.35, radius * 0.05, -radius * 0.2, -radius * 0.2, radius * 0.95);
  shine.addColorStop(0, "#ffffffd8");
  shine.addColorStop(1, "#ffffff00");
  ctx.fillStyle = shine;
  ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
  const shade = ctx.createLinearGradient(-radius, -radius, radius, radius);
  shade.addColorStop(0.5, "#00000000");
  shade.addColorStop(1, "#00000066");
  ctx.fillStyle = shade;
  ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
  ctx.restore();
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(1.2, radius * 0.08);
  ctx.strokeStyle = "#ffffffb8";
  ctx.stroke(shape);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(-radius * 0.16, -radius * 0.26, radius * 0.11, 0, Math.PI * 2);
  ctx.fill();
  starSprites.set(key, sprite);
  return sprite;
}

function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string, phase: number, squash: number): void {
  // Rounding keeps the sprite cache small; sub-pixel size differences are not visible.
  const size = Math.round(radius);
  const extent = size * 2.4;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(phase * 0.13);
  ctx.scale(squash, 2 - squash);
  ctx.drawImage(starSprite(size, color, pixelRatio()), -extent, -extent, extent * 2, extent * 2);
  ctx.restore();
}

function starPosition(star: Star, width: number, height: number) {
  return {
    x: star.x * width + Math.sin(star.phase * 1.1) * 5 * depthScale(star.depth),
    y: star.y * height + Math.cos(star.phase * 1.3) * 3 * depthScale(star.depth),
  };
}

const GRAZE_RING = 18;
const CHARGE_TIME = 0.6;
const MISSILE_INTERVAL = 2800;

/** Overwrites a star's mood only with an equal-or-higher-priority one. */
function setMood(star: Star, mood: StarMood, seconds: number, sweat = false, lookX = 0, lookY = 0): void {
  const active: StarMood = star.moodTimer > 0 ? star.mood : "neutral";
  if (moodPriority(mood) < moodPriority(active)) return;
  star.mood = mood;
  star.moodTimer = seconds;
  star.sweat = sweat;
  star.lookX = lookX;
  star.lookY = lookY;
}

function wantedLook(star: Star, idle: ThemeIdle): FaceLook {
  let look: FaceLook = star.moodTimer > 0 ? star.mood : "neutral";
  const consider = (candidate: FaceLook): void => {
    if (moodPriority(candidate) > moodPriority(look)) look = candidate;
  };
  if (star.flash > 0) consider("hurt");
  if (star === chargingStar) consider("charging");
  if (star.hp / star.maxHp < 0.3) consider("scared");
  // Theme idle comes and goes per star, so neighbours take turns instead of all acting at once.
  if (look === "neutral" && idle && Math.sin(star.phase * 0.8) > 0.55) look = "theme";
  return look;
}

function nearMiss(star: Star): void {
  setMood(star, "happy", 0.5);
  const now = performance.now();
  if (now - lastNearMissToastAt > 4000) {
    lastNearMissToastAt = now;
    showToast("כמעט! הכוכב התחמק 😜");
  }
}

function updateProtectors(dt: number, width: number, height: number, anchor: { x: number; y: number }): void {
  for (const ward of stars) {
    if (!ward.alive || ward.sheltered || ward.hp / ward.maxHp >= 0.3) continue;
    ward.sheltered = true;
    const wardPosition = starPosition(ward, width, height);
    const wardSize = ward.radius * depthScale(ward.depth);
    let protector: Star | null = null;
    let closest = width * 0.4;
    for (const star of stars) {
      if (!star.alive || star === ward || star.protecting || star.radius * depthScale(star.depth) <= wardSize) continue;
      const position = starPosition(star, width, height);
      const distance = Math.hypot(position.x - wardPosition.x, position.y - wardPosition.y);
      if (distance < closest) {
        closest = distance;
        protector = star;
      }
    }
    if (protector) {
      protector.protecting = ward;
      protector.protectTimer = 3;
    }
  }
  for (const star of stars) {
    const ward = star.protecting;
    if (!ward) continue;
    star.protectTimer -= dt;
    if (!star.alive || !ward.alive || star.protectTimer <= 0) {
      star.protecting = null;
      continue;
    }
    const wardPosition = starPosition(ward, width, height);
    const dx = anchor.x - wardPosition.x;
    const dy = anchor.y - wardPosition.y;
    const length = Math.hypot(dx, dy) || 1;
    const gap = (ward.radius * depthScale(ward.depth) + star.radius * depthScale(star.depth)) * 1.15;
    const step = Math.min(1, dt * 3);
    star.x += ((wardPosition.x + (dx / length) * gap) / width - star.x) * step;
    star.y += ((wardPosition.y + (dy / length) * gap) / height - star.y) * step;
  }
}

function resolveImpact(projectile: Projectile, weapon: Weapon, directTarget: Star | undefined, width: number, height: number): void {
  const { direct, radius, peak } = impactStats(weapon, upgrades[weapon.id] ?? 0);
  bursts.push(createBurst(projectile.x, projectile.y, radius, projectile.radius * 2.7, weapon.emoji));
  effects.explosion(projectile.x, projectile.y, radius);
  gameField.shockwave(projectile.x, projectile.y, radius * 2.4, 160);
  const box = gameCanvas?.getBoundingClientRect();
  const coinBadge = document.querySelector<HTMLElement>('[data-hud="coins"]');
  const calm = prefersReducedMotion();
  const hitStars = new Set<Star>();
  const deaths: { x: number; y: number }[] = [];
  let damaged = false;
  let earned = 0;
  let destroyed = 0;
  let chargeKill = false;
  for (const star of stars) {
    if (!star.alive) continue;
    const position = starPosition(star, width, height);
    const distance = Math.hypot(projectile.x - position.x, projectile.y - position.y);
    const damage = star === directTarget ? direct : splashDamage(distance, radius, peak);
    if (!damage) continue;
    damaged = true;
    hitStars.add(star);
    star.hp = Math.max(0, star.hp - damage);
    star.flash = 1;
    const top = position.y - star.radius * depthScale(star.depth) - 16;
    effects.text(position.x, top, `-${damage}`, star === directTarget ? "#ffe07a" : "#ffb3c7", star === directTarget ? 20 : 15);
    if (star.hp === 0) {
      star.alive = false;
      earned += star.maxHp;
      destroyed += 1;
      deaths.push(position);
      if (star === chargingStar) {
        chargeKill = true;
        chargingStar = null;
        lastMissileAt = performance.now();
      }
      effects.explosion(position.x, position.y, star.radius * 2.4, star.color);
      effects.text(position.x, position.y + 10, `+${star.maxHp * 10}`, "#7af2d1", 18);
      if (box) flyCoins(box.left + position.x, box.top + position.y, coinBadge, Math.min(6, Math.max(2, Math.ceil(star.maxHp / 8))));
    }
  }
  for (const star of stars) {
    if (!star.alive) continue;
    const position = starPosition(star, width, height);
    if (star.partner && hitStars.has(star.partner) && !hitStars.has(star)) setMood(star, "hurt", 0.35);
    for (const death of deaths) {
      if (Math.hypot(death.x - position.x, death.y - position.y) < width * 0.3) setMood(star, "glance", 0.8, true, death.x, death.y);
    }
    const dx = position.x - projectile.x;
    const dy = position.y - projectile.y;
    const distance = Math.hypot(dx, dy);
    if (calm || distance >= radius) continue;
    const speed = Math.hypot(projectile.vx, projectile.vy) || 1;
    const [nx, ny] = distance > 1 ? [dx / distance, dy / distance] : [projectile.vx / speed, projectile.vy / speed];
    const push = 170 * (1 - distance / radius);
    star.nudgeX += (nx * push) / width;
    star.nudgeY += (ny * push) / height;
  }
  if (damaged) accuracyHits += 1;
  if (destroyed) {
    const bonus = chargeKill ? level * 2 : 0;
    score += earned * 10;
    coins += earned + bonus;
    astronaut.feel("cheer", 1.3);
    renderHud();
    const message = `${destroyed === 1 ? "כוכב התפוצץ!" : `${destroyed} כוכבים התפוצצו!`} +${earned * 10} נק׳ · +${earned} מטבעות`;
    showToast(bonus ? `עצרת אותו בזמן! +${bonus} מטבעות בונוס · ${message}` : message);
  }
}

function drawStarBadge(ctx: CanvasRenderingContext2D, star: Star, x: number, y: number, scale: number): void {
  const barWidth = 50 * scale;
  const barY = y + star.radius * scale + 9;
  const ratio = Math.max(0, star.hp / star.maxHp);
  ctx.fillStyle = "#0d0a1fcc";
  ctx.beginPath();
  ctx.roundRect(x - barWidth / 2 - 1.5, barY - 1.5, barWidth + 3, 8 * scale + 3, 6);
  ctx.fill();
  if (ratio > 0) {
    const fill = ctx.createLinearGradient(0, barY, 0, barY + 8 * scale);
    fill.addColorStop(0, ratio > 0.5 ? "#b8ffe6" : "#ffc0d2");
    fill.addColorStop(1, ratio > 0.5 ? "#3fd6a4" : "#ff4f7f");
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x - barWidth / 2, barY, barWidth * ratio, 8 * scale, 4);
    ctx.fill();
  }
  ctx.font = `${Math.round(12 * scale)}px ${CANVAS_FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#140c24";
  const label = `${star.hp} ❤`;
  const labelY = y - star.radius * scale - 9 * scale;
  ctx.strokeText(label, x, labelY);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(label, x, labelY);
}

function drawGame(dt: number): void {
  if (!gameCanvas || !gameContext || !gameCanvasBox) return;
  const ctx = gameContext;
  const { width, height } = resizeGameCanvas();
  if (!width || !height) return;
  if (!clearing) stageElapsed += dt;
  const now = performance.now();
  const anchor = { x: width / 2, y: height * 0.79 };
  const theme = themeForLevel(level);
  const groundTop = Math.round(Math.min(anchor.y + 66, height - 40));

  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(gameBackdrop(width, height, pixelRatio(), groundTop, theme), 0, 0, width, height);
  const shake = effects.shakeOffset();
  ctx.save();
  ctx.translate(shake.x, shake.y);
  gameField.resize(width, groundTop);
  gameField.update(dt);
  gameField.draw(ctx, theme.ember);

  const calm = prefersReducedMotion();
  const idle = themeIdleFor(theme.name);
  if (chargingStar && !chargingStar.alive) chargingStar = null;
  if (level >= 6 && !clearing && !chargingStar && now - lastMissileAt > MISSILE_INTERVAL - CHARGE_TIME * 1000) {
    const candidates = stars.filter((star) => star.alive);
    if (candidates.length) {
      chargingStar = candidates[Math.floor(Math.random() * candidates.length)];
      chargeTimer = CHARGE_TIME;
    }
  }
  if (chargingStar) {
    chargeTimer -= dt;
    if (chargeTimer <= 0) {
      const { x: sx, y: sy } = starPosition(chargingStar, width, height);
      const dx = anchor.x - sx;
      const dy = anchor.y - sy;
      const length = Math.hypot(dx, dy) || 1;
      missiles.push({ x: sx, y: sy, vx: (dx / length) * 125, vy: (dy / length) * 125, radius: 7 });
      lastMissileAt = now;
      chargingStar = null;
    }
  }

  pairGlanceTimer -= dt;
  if (pairGlanceTimer <= 0) {
    pairGlanceTimer = 4 + Math.random() * 2.5;
    const first = stars.find((star) => star.alive && star.partner?.alive);
    if (first?.partner) {
      const a = starPosition(first, width, height);
      const b = starPosition(first.partner, width, height);
      setMood(first, "glance", 0.8, false, b.x, b.y);
      setMood(first.partner, "glance", 0.8, false, a.x, a.y);
    }
  }
  updateProtectors(dt, width, height, anchor);

  const living = stars.filter((star) => star.alive);
  const shown = visibleMoods(living.map((star) => wantedLook(star, idle)));
  living.forEach((star, index) => {
    star.phase += dt;
    star.flash = Math.max(0, star.flash - dt * 4);
    star.moodTimer = Math.max(0, star.moodTimer - dt);
    if (star.moodTimer === 0) star.mood = "neutral";
    star.blink = Math.max(0, star.blink - dt);
    star.blinkTimer -= dt;
    if (star.blinkTimer <= 0) {
      star.blink = blinkLength(star.persona);
      star.blinkTimer = (star.persona === "elder" ? 3.5 : 2) + Math.random() * 3.5;
    }
    star.x += (star.drift + star.nudgeX) * dt;
    star.y += star.nudgeY * dt;
    const decay = Math.exp(-dt * 8);
    star.nudgeX *= decay;
    star.nudgeY *= decay;
    if (star.x < 0.08) star.drift = Math.abs(star.drift);
    if (star.x > 0.92) star.drift = -Math.abs(star.drift);
    star.x = Math.max(0.04, Math.min(0.96, star.x));
    star.y = Math.max(0.06, Math.min(0.6, star.y));
    const { x, y } = starPosition(star, width, height);
    const scale = depthScale(star.depth);
    const look = shown[index];
    const swell = star === chargingStar ? 1 + 0.1 * Math.min(1, 1 - chargeTimer / CHARGE_TIME) : 1;
    const radius = star.radius * scale * swell;
    let offsetX = 0;
    let offsetY = 0;
    if (!calm) {
      if (look === "happy") offsetY = -Math.sin(Math.PI * Math.min(1, star.moodTimer / 0.5)) * 6 * scale;
      if (look === "scared") offsetX = Math.sin(star.phase * 55) * 1.3 * scale;
      if (look === "theme" && idle === "shiver") offsetX = Math.sin(star.phase * 70) * 0.9 * scale;
      if (look === "theme" && idle === "giddy") offsetY = -Math.abs(Math.sin(star.phase * 7)) * 3 * scale;
    }
    let target: { x: number; y: number } | null = null;
    if (look === "glance") target = { x: star.lookX, y: star.lookY };
    else if (look === "charging") target = anchor;
    else if (slingshotDrag) target = slingshotDrag;
    else {
      let closest = Infinity;
      for (const projectile of projectiles) {
        const distance = Math.hypot(projectile.x - x, projectile.y - y);
        if (distance < closest) {
          closest = distance;
          target = projectile;
        }
      }
    }
    let gazeX = 0;
    let gazeY = 0;
    if (target) {
      const distance = Math.hypot(target.x - x, target.y - y) || 1;
      gazeX = (target.x - x) / distance;
      gazeY = (target.y - y) / distance;
    }
    const squash = 1 + star.flash * 0.22;
    const blinkLen = blinkLength(star.persona);
    ctx.fillStyle = "#0007";
    ctx.beginPath();
    ctx.ellipse(x + 3 * scale, y + star.radius * scale * 0.72, star.radius * scale * 0.9, star.radius * scale * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    drawStar(ctx, x + offsetX, y + offsetY, radius, star.color, star.phase, squash);
    ctx.save();
    ctx.translate(x + offsetX, y + offsetY);
    ctx.scale(squash, 2 - squash);
    drawFace(ctx, {
      radius,
      look,
      persona: star.persona,
      themeIdle: idle,
      blink: star.blink > 0 ? Math.sin(Math.PI * (1 - star.blink / blinkLen)) : 0,
      gazeX,
      gazeY,
      sweat: star.sweat,
      charge: star === chargingStar ? 1 - chargeTimer / CHARGE_TIME : 0,
      simple: radius < 13,
    });
    ctx.restore();
    drawStarBadge(ctx, star, x, y, scale);
  });

  for (let i = projectiles.length - 1; i >= 0; i -= 1) {
    const projectile = projectiles[i];
    projectile.x += projectile.vx * dt;
    projectile.y += projectile.vy * dt;
    projectile.life -= dt;
    projectile.trail.push({ x: projectile.x, y: projectile.y });
    if (projectile.trail.length > 12) projectile.trail.shift();
    const weapon = getWeapon(projectile.weapon);
    const projectileScale = depthScale(depthAtY(projectile.y, height));
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const trailGlow = glowSprite(theme.ember);
    projectile.trail.forEach((point, index) => {
      const t = (index + 1) / projectile.trail.length;
      const size = projectile.radius * projectileScale * (0.5 + t * 1.1);
      ctx.globalAlpha = t * 0.55;
      ctx.drawImage(trailGlow, point.x - size, point.y - size, size * 2, size * 2);
    });
    ctx.restore();
    ctx.save();
    ctx.translate(projectile.x, projectile.y);
    ctx.rotate(Math.atan2(projectile.vy, projectile.vx));
    ctx.font = `${projectile.radius * 2 * projectileScale}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(weapon.emoji, 0, 0);
    ctx.restore();
    const hitRadius = projectile.radius * projectileScale;
    const broken = gameField.strike(projectile.x, projectile.y, hitRadius, projectile.vx, projectile.vy);
    if (broken) {
      effects.debris(broken.x, broken.y, 12, 110);
      effects.sparks(broken.x, broken.y, 8, "#ffd27a", 200);
      effects.addShake(2.5);
    }
    const directTarget = stars.find((star) => {
      if (!star.alive) return false;
      const { x, y } = starPosition(star, width, height);
      return Math.hypot(projectile.x - x, projectile.y - y) < star.radius * depthScale(star.depth) + hitRadius;
    });
    const intercepted = directTarget ? -1 : missiles.findIndex((missile) =>
      Math.hypot(projectile.x - missile.x, projectile.y - missile.y) < hitRadius + missile.radius + 4,
    );
    const hit = Boolean(directTarget) || intercepted !== -1;
    if (hit) {
      if (intercepted !== -1) {
        missiles.splice(intercepted, 1);
        showToast("יירוט מוצלח! ✨");
      }
      resolveImpact(projectile, weapon, directTarget, width, height);
    }
    const outOfPlay = projectile.life <= 0 || projectile.x < -30 || projectile.x > width + 30 || projectile.y < -30 || projectile.y > height + 30;
    if (!hit && !outOfPlay) {
      for (const star of stars) {
        if (!star.alive) continue;
        const { x, y } = starPosition(star, width, height);
        const inside = Math.hypot(projectile.x - x, projectile.y - y) < star.radius * depthScale(star.depth) + GRAZE_RING;
        if (inside) projectile.grazed.add(star);
        else if (projectile.grazed.delete(star)) nearMiss(star);
      }
    }
    if (hit || outOfPlay) {
      projectiles.splice(i, 1);
      if (!hit && !clearing) astronaut.feel("sad", 1.1);
    }
  }

  if (!clearing && stars.every((star) => !star.alive)) {
    clearing = true;
    slingshotDrag = null;
    projectiles = [];
    missiles = [];
  }

  for (let i = missiles.length - 1; i >= 0; i -= 1) {
    const missile = missiles[i];
    missile.x += missile.vx * dt;
    missile.y += missile.vy * dt;
    const missileScale = depthScale(depthAtY(missile.y, height));
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const glow = 16 * missileScale;
    ctx.drawImage(glowSprite("#ff704f"), missile.x - glow, missile.y - glow, glow * 2, glow * 2);
    ctx.restore();
    ctx.save();
    ctx.translate(missile.x, missile.y);
    ctx.rotate(Math.atan2(missile.vy, missile.vx));
    ctx.scale(missileScale, missileScale);
    ctx.fillStyle = "#ff704f";
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-7, -5);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-7, 5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#ffad6e";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-5, 0);
    ctx.lineTo(-14 - Math.random() * 7, 0);
    ctx.stroke();
    ctx.restore();
    if (Math.hypot(missile.x - anchor.x, missile.y - anchor.y) < missile.radius + 13) {
      missiles.splice(i, 1);
      const damage = 1 + Math.floor(Math.random() * 10);
      health = Math.max(0, health - damage);
      damageTaken = true;
      effects.explosion(missile.x, missile.y, 36);
      effects.text(anchor.x, anchor.y - 34, `-${damage} ❤`, "#ff789c", 18);
      effects.addShake(8);
      astronaut.feel("hurt", 0.9);
      renderHud();
      showToast(`פגיעה! הרוגטקה איבדה ${damage} חיים`);
    }
  }

  const heroX = anchor.x - Math.min(96, width * 0.22);
  let lookX = anchor.x;
  let lookY = 0;
  if (slingshotDrag) {
    lookX = anchor.x * 2 - slingshotDrag.x;
    lookY = anchor.y * 2 - slingshotDrag.y;
  } else {
    const target = stars.find((star) => star.alive);
    if (target) ({ x: lookX, y: lookY } = starPosition(target, width, height));
  }
  astronaut.update(dt);
  astronaut.draw(ctx, heroX, groundTop + 16, Boolean(slingshotDrag), lookX, lookY);
  drawSlingshot(ctx, anchor.x, anchor.y, slingshotDrag, getWeapon(activeWeapon).emoji, CANVAS_FONT);
  bursts = bursts.filter((burst) => {
    burst.age += dt;
    if (burst.age >= BURST_DURATION) return false;
    drawBurst(ctx, burst);
    return true;
  });
  effects.update(dt);
  effects.draw(ctx, CANVAS_FONT);
  ctx.restore();

  if (clearing) {
    if (!bursts.length && !effects.busy) finishLevel("clear");
    return;
  }
  if (health <= 0) {
    finishLevel("destroyed");
    return;
  }
  if (stageElapsed >= 60) finishLevel("timeout");
}

function renderHud(): void {
  if (currentScreen !== "game") return;
  for (const [key, value] of Object.entries(hudValues())) {
    const element = document.querySelector<HTMLElement>(`[data-hud="${key}"]`);
    if (element && element.textContent !== value) element.textContent = value;
  }
}

function finishLevel(result: RunResult): void {
  if (currentScreen !== "game") return;
  stageResult = result;
  if (result === "clear") {
    const timeLeft = Math.max(0, Math.floor(60 - stageElapsed));
    const accuracy = shotsFired ? accuracyHits / shotsFired : 0;
    score += timeLeft * 10 * level;
    score += Math.floor(accuracy * 50 * level);
    if (!damageTaken) score += level * 100;
    level += 1;
    const save: SavedGame = { name: playerName, level, score, coins, health, owned, upgrades, activeWeapon };
    localStorage.setItem(STORAGE.save, JSON.stringify(save));
  } else {
    const entries = readJson<ScoreEntry[]>(STORAGE.scores, []);
    entries.push({ name: playerName, score, level, date: Date.now() });
    entries.sort((a, b) => b.score - a.score);
    saveScores(entries.slice(0, 3));
  }
  go("summary");
}

function upgradeCost(id: WeaponId): number {
  const count = upgrades[id] ?? 0;
  return 100 * (count + 1) * (count + 1);
}

function renderSummary(): void {
  const cleared = stageResult === "clear";
  const completedLevel = cleared ? level - 1 : level;
  const elapsed = Math.min(60, Math.floor(stageElapsed));
  const resultTitle = cleared ? "איזה יופי! שלב הושלם 🎉" : stageResult === "timeout" ? "הזמן נגמר! ⏱️" : "הרוגטקה נשברה 💥";
  const shop = WEAPONS.map((weapon) => {
    const unlocked = owned.includes(weapon.id);
    const upgradeCount = upgrades[weapon.id] ?? 0;
    const { direct, radius, peak } = impactStats(weapon, upgradeCount);
    const cost = upgradeCost(weapon.id);
    const upgradeButton = unlocked
      ? `<button class="buy" data-action="upgrade" data-id="${weapon.id}" ${coins < cost ? "disabled" : ""}>שדרוג ${cost}🪙</button>`
      : `<button class="buy" data-action="buy" data-id="${weapon.id}" ${coins < weapon.price ? "disabled" : ""}>${weapon.price}🪙</button>`;
    return `<div class="shop-item"><span class="shop-icon">${weapon.emoji}</span><span class="shop-desc">${weapon.name}<small>נזק ${direct}${unlocked ? ` · שדרוגים ${upgradeCount}` : ""}<br>נזק היקפי עד ${Math.round(peak)} · רדיוס ${radius}</small></span>${weapon.id === "rock" ? `<button class="buy" data-action="upgrade" data-id="rock" ${coins < cost ? "disabled" : ""}>${cost}🪙</button>` : upgradeButton}</div>`;
  }).join("");

  shell(`
    <div class="panel">
      <div class="summary-title">${resultTitle}</div>
      <p class="copy">אסטרונאוט ${escapeHtml(playerName)} · שלב ${completedLevel} · ${elapsed} שניות</p>
      <div class="summary-grid">
        <div class="summary-stat">ניקוד<strong>${score.toLocaleString("he-IL")}</strong></div>
        <div class="summary-stat">ארנק<strong>🪙 ${coins.toLocaleString("he-IL")}</strong></div>
        <div class="summary-stat">חיים<strong>❤️ ${health}/100</strong></div>
        <div class="summary-stat">דיוק<strong>${shotsFired ? Math.round((accuracyHits / shotsFired) * 100) : 0}%</strong></div>
      </div>
      <div class="shop">
        <h3>🛍️ חנות החלל</h3>
        <div class="shop-list">
          ${shop}
          <div class="shop-item"><span class="shop-icon">🧪</span><span class="shop-desc">שיקוי חיים<small>ממלא ל-100 · עולה ${completedLevel * 10} מטבעות</small></span><button class="buy" data-action="potion" ${coins < completedLevel * 10 || health >= 100 ? "disabled" : ""}>${completedLevel * 10}🪙</button></div>
        </div>
      </div>
      <div class="row-actions">
        ${cleared ? button("💾 שמירת שלב", "save", false) : button("🏠 לתפריט", "menu", false)}
        ${cleared ? button("לשלב הבא! 🚀", "next", true) : button("אישור", "menu", true)}
      </div>
      ${cleared ? `<p class="fineprint">המשחק נשמר אוטומטית בסוף שלב ${completedLevel}</p>` : ""}
    </div>
  `);
}

function purchaseWeapon(id: WeaponId): void {
  const weapon = getWeapon(id);
  if (owned.includes(id)) {
    showToast("הפריט כבר נפתח");
    return;
  }
  if (coins < weapon.price) {
    showToast("אין מספיק מטבעות");
    return;
  }
  coins -= weapon.price;
  owned.push(id);
  activeWeapon = id;
  renderSummary();
}

function buyUpgrade(id: WeaponId): void {
  const cost = upgradeCost(id);
  if (coins < cost) {
    showToast("אין מספיק מטבעות לשדרוג");
    return;
  }
  coins -= cost;
  upgrades[id] = (upgrades[id] ?? 0) + 1;
  renderSummary();
}

function buyPotion(): void {
  const price = (stageResult === "clear" ? level - 1 : level) * 10;
  if (coins < price || health >= 100) return;
  coins -= price;
  health = 100;
  renderSummary();
  showToast("מלאנו את הרוגטקה! ❤️");
}

function saveProgress(): void {
  const saved = readJson<SavedGame | null>(STORAGE.save, null);
  if (!saved) {
    showToast("השמירה מתבצעת אחרי שלב שהושלם");
    return;
  }
  saved.coins = coins;
  saved.health = health;
  saved.owned = owned;
  saved.upgrades = upgrades;
  saved.activeWeapon = activeWeapon;
  saved.score = score;
  localStorage.setItem(STORAGE.save, JSON.stringify(saved));
  showToast("ההתקדמות נשמרה במכשיר 💾");
}

screen.addEventListener("click", (event) => {
  const target = event.target as HTMLElement;
  const actionButton = target.closest<HTMLButtonElement>("[data-action]");
  const weaponButton = target.closest<HTMLButtonElement>("[data-weapon]");
  if (weaponButton && owned.includes(weaponButton.dataset.weapon as WeaponId)) {
    activeWeapon = weaponButton.dataset.weapon as WeaponId;
    renderGameScreen();
    return;
  }
  if (!actionButton) return;
  const action = actionButton.dataset.action;
  if (action === "menu") go("menu");
  else if (action === "about") go("about");
  else if (action === "scores") go("scores");
  else if (action === "start") go("intro");
  else if (action === "load") loadSavedGame();
  else if (action === "play") {
    const input = document.querySelector<HTMLInputElement>("#player-name");
    freshRun(input?.value ?? playerName);
  } else if (action === "next") startLevel();
  else if (action === "buy") purchaseWeapon(actionButton.dataset.id as WeaponId);
  else if (action === "upgrade") buyUpgrade(actionButton.dataset.id as WeaponId);
  else if (action === "potion") buyPotion();
  else if (action === "save") saveProgress();
  else if (action === "install" && installPrompt) {
    void installPrompt.prompt().then(() => installPrompt?.userChoice).then((choice) => {
      if (choice?.outcome === "accepted") showToast("המשחק הותקן בהצלחה!");
      installPrompt = null;
      renderMenu();
    }).catch((error: unknown) => {
      console.error("Could not prompt to install the PWA", error);
    });
  }
});

screen.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && (event.target as HTMLElement).id === "player-name") {
    freshRun((event.target as HTMLInputElement).value);
  }
});

function frame(now: number): void {
  const dt = lastFrame ? Math.min((now - lastFrame) / 1000, 0.05) : 0;
  lastFrame = now;
  drawBackground(dt);
  if (currentScreen === "game" && now - lastRenderAt > 180) {
    renderHud();
    lastRenderAt = now;
  }
  if (currentScreen === "game") drawGame(dt);
  requestAnimationFrame(frame);
}

const INTERACTIVE_UI = "button, input, a, label, select, textarea, #game-canvas, .hud, .weapon-bar";

window.addEventListener("pointermove", (event) => {
  if (event.pointerType === "mouse") backgroundField.shockwave(event.clientX, event.clientY, 110, 10);
}, { passive: true });

window.addEventListener("pointerdown", (event) => {
  if ((event.target as Element | null)?.closest(INTERACTIVE_UI)) return;
  const broken = backgroundField.strike(event.clientX, event.clientY, 26, 0, 0);
  if (broken) {
    backgroundEffects.explosion(broken.x, broken.y, broken.size * 0.9);
    backgroundEffects.debris(broken.x, broken.y, 14, 140);
  } else {
    backgroundField.shockwave(event.clientX, event.clientY, 170, 240);
    backgroundEffects.sparks(event.clientX, event.clientY, 10, "#ffd27a", 160);
  }
}, { passive: true });

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event as BeforeInstallPromptEvent;
  if (currentScreen === "menu") renderMenu();
});

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch((error: unknown) => {
      console.error("Service worker registration failed", error);
    });
  });
}

renderMenu();
requestAnimationFrame(frame);
