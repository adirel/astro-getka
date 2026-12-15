import "./style.css";
import { impactStats, splashDamage } from "./blast";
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
  drift: number;
  color: string;
  alive: boolean;
}

interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  weapon: WeaponId;
  life: number;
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
    <h1 class="brand">ASTRO<span>־</span><br>גטקה</h1>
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
  stars = Array.from({ length: count }, (_, index) => {
    const hp = level * (1 + Math.floor(Math.random() * 10));
    return {
      x: 0.1 + ((index + 0.5) / count) * 0.8,
      y: 0.12 + Math.random() * 0.36,
      hp,
      maxHp: hp,
      radius: 16 + Math.random() * 7,
      phase: Math.random() * Math.PI * 2,
      drift: (Math.random() - 0.5) * 0.025,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      alive: true,
    };
  });
  projectiles = [];
  missiles = [];
  bursts = [];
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

function renderGameScreen(): void {
  const timeLeft = Math.max(0, Math.ceil(60 - stageElapsed));
  const alive = stars.filter((star) => star.alive).length;
  shell(`
    <div class="game-wrap">
      <div class="hud">
        <div class="hud-item">שלב<strong>${level}</strong></div>
        <div class="hud-item">ניקוד<strong>${score.toLocaleString("he-IL")}</strong></div>
        <div class="hud-item">מטבעות<strong>🪙 ${coins.toLocaleString("he-IL")}</strong></div>
        <div class="hud-item">זמן · חיים<strong>${timeLeft}s · ${health}❤️</strong></div>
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
  });
  shotsFired += 1;
}

function drawBackground(): void {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (backgroundCanvas.width !== Math.round(width * dpr) || backgroundCanvas.height !== Math.round(height * dpr)) {
    backgroundCanvas.width = Math.round(width * dpr);
    backgroundCanvas.height = Math.round(height * dpr);
  }
  backgroundContext.setTransform(dpr, 0, 0, dpr, 0, 0);
  backgroundContext.fillStyle = "#080b19";
  backgroundContext.fillRect(0, 0, width, height);
  const time = performance.now() / 1000;
  for (let i = 0; i < 105; i += 1) {
    const x = ((i * 127.13 + Math.sin(i * 19.7) * 18) % width + width) % width;
    const y = ((i * 79.31 + Math.cos(i * 7.3) * 14) % height + height) % height;
    const radius = 0.6 + (i % 5) * 0.22;
    const alpha = 0.3 + (Math.sin(time * 1.2 + i) + 1) * 0.3;
    backgroundContext.fillStyle = `rgba(235,242,255,${alpha})`;
    backgroundContext.beginPath();
    backgroundContext.arc(x, y, radius, 0, Math.PI * 2);
    backgroundContext.fill();
  }
  for (let i = 0; i < 3; i += 1) {
    const x = ((time * (28 + i * 7) + i * 241) % (width + 160)) - 80;
    const y = ((i * 239 + time * 13) % (height * 0.65)) + 30;
    backgroundContext.save();
    backgroundContext.translate(x, y);
    backgroundContext.rotate(-0.45);
    const trail = backgroundContext.createLinearGradient(-55, 0, 12, 0);
    trail.addColorStop(0, "rgba(255,116,76,0)");
    trail.addColorStop(0.65, "rgba(255,116,76,.25)");
    trail.addColorStop(1, "rgba(255,211,124,.95)");
    backgroundContext.fillStyle = trail;
    backgroundContext.beginPath();
    backgroundContext.ellipse(-21, 0, 34, 4, 0, 0, Math.PI * 2);
    backgroundContext.fill();
    backgroundContext.fillStyle = "#a9a5ae";
    backgroundContext.beginPath();
    backgroundContext.arc(0, 0, 5 + (i % 2), 0, Math.PI * 2);
    backgroundContext.fill();
    backgroundContext.restore();
  }
}

function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string, phase: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(phase * 0.13);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, radius * 2.4);
  glow.addColorStop(0, `${color}a8`);
  glow.addColorStop(1, `${color}00`);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? radius : radius * 0.48;
    const angle = -Math.PI / 2 + i * Math.PI / 5;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#fff8d8";
  ctx.beginPath();
  ctx.arc(-radius * 0.15, -radius * 0.18, radius * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function starPosition(star: Star, width: number, height: number) {
  return {
    x: star.x * width + Math.sin(star.phase * 1.1) * 5,
    y: star.y * height + Math.cos(star.phase * 1.3) * 3,
  };
}

function resolveImpact(projectile: Projectile, weapon: Weapon, directTarget: Star | undefined, width: number, height: number): void {
  const { direct, radius, peak } = impactStats(weapon, upgrades[weapon.id] ?? 0);
  bursts.push(createBurst(projectile.x, projectile.y, radius, projectile.radius * 2.7, weapon.emoji));
  let damaged = false;
  let earned = 0;
  let destroyed = 0;
  for (const star of stars) {
    if (!star.alive) continue;
    const position = starPosition(star, width, height);
    const distance = Math.hypot(projectile.x - position.x, projectile.y - position.y);
    const damage = star === directTarget ? direct : splashDamage(distance, radius, peak);
    if (!damage) continue;
    damaged = true;
    star.hp = Math.max(0, star.hp - damage);
    if (star.hp === 0) {
      star.alive = false;
      earned += star.maxHp;
      destroyed += 1;
    }
  }
  if (damaged) accuracyHits += 1;
  if (destroyed) {
    score += earned * 10;
    coins += earned;
    renderHud();
    showToast(`${destroyed === 1 ? "כוכב התפוצץ!" : `${destroyed} כוכבים התפוצצו!`} +${earned * 10} נק׳ · +${earned} מטבעות`);
  }
}

function drawGame(dt: number): void {
  if (!gameCanvas || !gameContext || !gameCanvasBox) return;
  const ctx = gameContext;
  const { width, height } = resizeGameCanvas();
  if (!width || !height) return;
  if (!clearing) stageElapsed += dt;
  const now = performance.now();
  const anchor = { x: width / 2, y: height * 0.79 };

  ctx.clearRect(0, 0, width, height);
  const space = ctx.createLinearGradient(0, 0, 0, height);
  space.addColorStop(0, "#0b1030");
  space.addColorStop(1, "#11162a");
  ctx.fillStyle = space;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 36; i += 1) {
    const x = (i * 91.7) % width;
    const y = (i * 139.3) % height;
    ctx.fillStyle = `rgba(225,235,255,${0.25 + (i % 4) * 0.14})`;
    ctx.beginPath();
    ctx.arc(x, y, i % 8 === 0 ? 1.6 : 0.9, 0, Math.PI * 2);
    ctx.fill();
  }

  stars.forEach((star) => {
    if (!star.alive) return;
    star.phase += dt;
    star.x += star.drift * dt;
    if (star.x < 0.08 || star.x > 0.92) star.drift *= -1;
    const { x, y } = starPosition(star, width, height);
    drawStar(ctx, x, y, star.radius, star.color, star.phase);
    ctx.fillStyle = "#11142a";
    ctx.beginPath();
    ctx.roundRect(x - 25, y + star.radius + 8, 50, 7, 4);
    ctx.fill();
    ctx.fillStyle = star.hp / star.maxHp > 0.5 ? "#80f1cc" : "#ff789c";
    ctx.beginPath();
    ctx.roundRect(x - 24, y + star.radius + 9, 48 * Math.max(0, star.hp / star.maxHp), 5, 3);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "11px Heebo, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`${star.hp} ❤`, x, y - star.radius - 8);
  });

  if (level >= 6 && now - lastMissileAt > 2800 && stars.some((star) => star.alive)) {
    const source = stars.filter((star) => star.alive)[Math.floor(Math.random() * stars.filter((star) => star.alive).length)];
    const sx = source.x * width;
    const sy = source.y * height;
    const dx = anchor.x - sx;
    const dy = anchor.y - sy;
    const length = Math.hypot(dx, dy) || 1;
    missiles.push({ x: sx, y: sy, vx: (dx / length) * 125, vy: (dy / length) * 125, radius: 7 });
    lastMissileAt = now;
  }

  for (let i = projectiles.length - 1; i >= 0; i -= 1) {
    const projectile = projectiles[i];
    projectile.x += projectile.vx * dt;
    projectile.y += projectile.vy * dt;
    projectile.life -= dt;
    const weapon = getWeapon(projectile.weapon);
    ctx.save();
    ctx.translate(projectile.x, projectile.y);
    ctx.rotate(Math.atan2(projectile.vy, projectile.vx));
    ctx.font = `${projectile.radius * 2}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "#ffb552";
    ctx.shadowBlur = 12;
    ctx.fillText(weapon.emoji, 0, 0);
    ctx.restore();
    const directTarget = stars.find((star) => {
      if (!star.alive) return false;
      const { x, y } = starPosition(star, width, height);
      return Math.hypot(projectile.x - x, projectile.y - y) < star.radius + projectile.radius;
    });
    const intercepted = directTarget ? -1 : missiles.findIndex((missile) =>
      Math.hypot(projectile.x - missile.x, projectile.y - missile.y) < projectile.radius + missile.radius + 4,
    );
    const hit = Boolean(directTarget) || intercepted !== -1;
    if (hit) {
      if (intercepted !== -1) {
        missiles.splice(intercepted, 1);
        showToast("יירוט מוצלח! ✨");
      }
      resolveImpact(projectile, weapon, directTarget, width, height);
    }
    if (hit || projectile.life <= 0 || projectile.x < -30 || projectile.x > width + 30 || projectile.y < -30 || projectile.y > height + 30) {
      projectiles.splice(i, 1);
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
    ctx.save();
    ctx.translate(missile.x, missile.y);
    ctx.rotate(Math.atan2(missile.vy, missile.vx));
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
      renderHud();
      showToast(`פגיעה! הרוגטקה איבדה ${damage} חיים`);
    }
  }

  drawSlingshot(ctx, anchor.x, anchor.y, slingshotDrag, activeWeapon);
  bursts = bursts.filter((burst) => {
    burst.age += dt;
    if (burst.age >= BURST_DURATION) return false;
    drawBurst(ctx, burst);
    return true;
  });
  if (clearing) {
    if (!bursts.length) finishLevel("clear");
    return;
  }
  if (health <= 0) {
    finishLevel("destroyed");
    return;
  }
  if (stageElapsed >= 60) finishLevel("timeout");
}

function drawSlingshot(ctx: CanvasRenderingContext2D, x: number, y: number, drag: { x: number; y: number } | null, weaponId: WeaponId): void {
  const pull = drag ?? { x, y: y + 34 };
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#9c6a4e";
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(x - 34, y + 72);
  ctx.quadraticCurveTo(x - 26, y + 34, x - 18, y);
  ctx.moveTo(x + 34, y + 72);
  ctx.quadraticCurveTo(x + 26, y + 34, x + 18, y);
  ctx.stroke();
  ctx.strokeStyle = "#d29a70";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 30, y + 72);
  ctx.lineTo(x - 18, y + 8);
  ctx.moveTo(x + 30, y + 72);
  ctx.lineTo(x + 18, y + 8);
  ctx.stroke();
  ctx.strokeStyle = "#f4d0a4";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 18, y + 8);
  ctx.lineTo(pull.x, pull.y);
  ctx.lineTo(x + 18, y + 8);
  ctx.stroke();
  ctx.fillStyle = "#644c64";
  ctx.beginPath();
  ctx.ellipse(x, y + 76, 52, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = "26px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(getWeapon(weaponId).emoji, pull.x, pull.y);
  if (!drag) {
    ctx.fillStyle = "#ffffff66";
    ctx.font = "12px Heebo, sans-serif";
    ctx.fillText("משכו לכאן", x, y + 112);
  }
}

function renderHud(): void {
  if (currentScreen !== "game") return;
  const hud = document.querySelector(".hud");
  if (!hud) return;
  hud.innerHTML = `
    <div class="hud-item">שלב<strong>${level}</strong></div>
    <div class="hud-item">ניקוד<strong>${score.toLocaleString("he-IL")}</strong></div>
    <div class="hud-item">מטבעות<strong>🪙 ${coins.toLocaleString("he-IL")}</strong></div>
    <div class="hud-item">זמן · חיים<strong>${Math.max(0, Math.ceil(60 - stageElapsed))}s · ${health}❤️</strong></div>
  `;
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
  drawBackground();
  if (currentScreen === "game" && now - lastRenderAt > 180) {
    renderHud();
    lastRenderAt = now;
  }
  if (currentScreen === "game") drawGame(dt);
  requestAnimationFrame(frame);
}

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
