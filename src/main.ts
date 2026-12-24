import "@fontsource/varela-round/hebrew-400.css";
import "@fontsource/varela-round/latin-400.css";
import "./style.css";
import { asteroidSprites, EMOJI_SPRITE_SCALE, emojiSprite, glowSprite, pixelRatio, prefersReducedMotion } from "./art";
import { impactStats, splashDamage } from "./blast";
import { Effects, flyCoins } from "./effects";
import { blinkLength, drawFace, moodPriority, themeIdleFor, visibleMoods } from "./faces";
import type { FaceLook, Persona, StarMood, ThemeIdle } from "./faces";
import { Astronaut, drawSlingshot } from "./hero";
import { BOSSES, POWERS, POWER_IDS, ROSTER, drawBigAttack, drawPlanet } from "./bosses";
import type { BigLook, BossId, PowerId } from "./bosses";
import { GIFT_DAYS, addCharge, giftDayIndex, giftHasPower, grantDailyGift, loadMeta, localDate, planGift, randomOpenPower, saveMeta } from "./gifts";
import { activeHoliday } from "./holidays";
import type { HolidayId } from "./holidays";
import { closePreview, openPreview } from "./preview";
import { SpaceField, THEMES, gameBackdrop, spaceBackdrop, themeForLevel } from "./scenery";
import type { Theme } from "./scenery";
import { creak, isMuted, play, setMuted, unlockAudio, vibrate } from "./sfx";
import { BURST_DURATION, createBurst, drawBurst } from "./shatter";
import type { Burst } from "./shatter";
import { HOLIDAY_WEAPONS, WEAPONS, WEAPON_STYLE, getWeapon, isShopWeapon } from "./weapons";
import type { Weapon, WeaponId } from "./weapons";

type Screen = "menu" | "about" | "scores" | "intro" | "game" | "summary";
type RunResult = "clear" | "timeout" | "destroyed";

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
  // Runtime-only status effects and event roles; never saved.
  frozen: number;
  stunned: number;
  wet: number;
  burnTicks: number;
  burnTimer: number;
  burnDamage: number;
  burnShot: number;
  boss: boolean;
  plates: number;
  golden: boolean;
  goldenTimer: number;
  /** Set only on a bonus-level boss planet. */
  cosmic: BossId | null;
}

/** "main" is the fired weapon; the rest are children from specials and never spawn children. */
type ProjectileKind = "main" | "pebble" | "egg" | "mini" | "seed";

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
  kind: ProjectileKind;
  /** Shot id shared by a fired weapon and its children, for combos and accuracy. */
  shot: number;
  age: number;
  specialDone: boolean;
  /** The fired weapon's direct damage; children derive their damage from it. */
  base: number;
  damage: number;
  blast: number;
  peak: number;
  gravity: number;
  bounces: number;
  ignore: Set<Star>;
  target: Star | null;
  returning: boolean;
  popAtEnd: boolean;
  landed: boolean;
  dead: boolean;
  emoji: string;
}

interface Missile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  /** Emoji of a boss's small shot; null for an ordinary star missile. */
  look: string | null;
  /** A deflected boss shot flying back at the boss. */
  returning: boolean;
}

interface BossFight {
  id: BossId;
  tier: number;
  rank: number;
  star: Star;
  smallTimer: number;
  bigTimer: number;
  /** Seconds left of the glow before a big attack launches; 0 when not telegraphing. */
  telegraph: number;
  /** Lowers the parry threshold after failed parries; reset on success. */
  assist: number;
  intro: number;
  fled: boolean;
}

interface BigAttack {
  look: BigLook;
  x: number;
  y: number;
  fromX: number;
  fromY: number;
  age: number;
  travel: number;
  /** Set once parried; the attack then flies back to the boss. */
  returnRatio: number;
}

interface Trophy {
  power: PowerId;
  coins: number;
}

interface GiftResult {
  text: string;
}

interface Track {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  age: number;
  damage: number;
  shot: number;
  touched: Set<Star>;
}

interface Meteor {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  sprite: number;
}

interface Tally {
  earned: number;
  destroyed: number;
  chargeBonus: number;
  goldenBonus: number;
  bonusCoins: number;
}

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
let tracks: Track[] = [];
let meteors: Meteor[] = [];
let meteorStartAt = -1;
let meteorTime = 0;
let meteorSpawn = 0;
let hitstop = 0;
let slowmo = 0;
let zoom = 0;
let nextShot = 0;
let holiday: HolidayId | null = null;
let meta = loadMeta();
let bossFight: BossFight | null = null;
let bigAttack: BigAttack | null = null;
/** Seconds since the astronaut jumped for a parry; null when not jumping. */
let jumpTime: number | null = null;
let jumpHeight = 0;
let jumpButton: HTMLButtonElement | null = null;
let lastTrophy: Trophy | null = null;
let giftResult: GiftResult | null = null;
/** The slingshot rest point of the last drawn frame. */
let frameAnchor = { x: 0, y: 0 };
const shotKills = new Map<number, number>();
const shotsLanded = new Set<number>();
/** Shot id for event damage (meteors, burns from no shot) that never counts for combos or accuracy. */
const EVENT_SHOT = -1;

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

function canUse(id: WeaponId): boolean {
  const weapon = getWeapon(id);
  return weapon.id === id && (weapon.holiday ? weapon.holiday === holiday : owned.includes(id));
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
  closePreview();
  slingshotDrag = null;
  gameCanvas = null;
  gameContext = null;
  gameCanvasBox = null;
  jumpButton = null;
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

function makeStar(x: number, y: number, hp: number, persona: Persona): Star {
  return {
    x,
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
    frozen: 0,
    stunned: 0,
    wet: 0,
    burnTicks: 0,
    burnTimer: 0,
    burnDamage: 0,
    burnShot: EVENT_SHOT,
    boss: false,
    plates: 0,
    golden: false,
    goldenTimer: 0,
    cosmic: null,
  };
}

function bossShotDamage(): number {
  return 3 + Math.floor(Math.random() * 6);
}

function bigAttackInterval(tier: number): number {
  return Math.max(6, 9 - 0.5 * tier);
}

function smallShotInterval(tier: number): number {
  return Math.max(1.0, 2.2 - 0.15 * tier);
}

function stageLimit(): number {
  return bossFight ? 120 : 60;
}

/** Builds the single boss planet of a bonus level (every 3rd level). */
function startBossFight(): void {
  const index = level / 3 - 1;
  const id = ROSTER[index % ROSTER.length];
  const tier = index;
  const boss = makeStar(0.5, 0.2, Math.round(level * 40 * (1 + 0.1 * tier)), "elder");
  boss.cosmic = id;
  boss.radius = 46;
  // depthScale(0.345) is about 1, so the planet draws at its true radius.
  boss.depth = 0.345;
  boss.drift = (Math.random() < 0.5 ? -1 : 1) * 0.02;
  boss.color = BOSSES[id].body[1];
  stars = [boss];
  bossFight = {
    id,
    tier,
    rank: Math.floor(index / ROSTER.length),
    star: boss,
    smallTimer: smallShotInterval(tier),
    bigTimer: bigAttackInterval(tier),
    telegraph: 0,
    assist: 0,
    intro: 2.6,
    fled: false,
  };
}

function startLevel(): void {
  const announcements: string[] = [];
  bossFight = null;
  bigAttack = null;
  jumpTime = null;
  jumpHeight = 0;
  lastTrophy = null;
  giftResult = null;
  if (level % 3 === 0) {
    startBossFight();
    const boss = BOSSES[bossFight!.id];
    announcements.push(`שלב בונוס! ${boss.name} ${boss.verbs.arrives} ${boss.emoji}`);
  } else {
    const count = 5 + Math.floor(Math.random() * 6);
    stars = Array.from({ length: count }, (_, index): Star => {
      const roll = 1 + Math.floor(Math.random() * 10);
      const y = 0.12 + Math.random() * 0.36;
      const persona: Persona = roll <= 3 ? "baby" : roll >= 8 ? "elder" : "normal";
      return makeStar(0.1 + ((index + 0.5) / count) * 0.8, y, level * roll, persona);
    });
    if (count >= 6) {
      const first = Math.floor(Math.random() * (count - 1));
      stars[first].partner = stars[first + 1];
      stars[first + 1].partner = stars[first];
    }
    if (level % 5 === 0) {
      const boss = stars[Math.floor(Math.random() * count)];
      boss.boss = true;
      boss.hp = boss.maxHp = boss.maxHp * 3;
      boss.radius *= 1.6;
      boss.plates = 3;
      announcements.push("כוכב בוס! שברו לו את השריון 🛡️");
    }
    if (level >= 3 && Math.random() < 0.25) {
      const golden = makeStar(0.5, 0.16, level * 2, "normal");
      golden.golden = true;
      golden.goldenTimer = 8;
      golden.radius = 13;
      golden.color = "#ffd34d";
      golden.drift = (Math.random() < 0.5 ? -1 : 1) * 0.3;
      golden.depth = 0.85;
      stars.push(golden);
      announcements.push("כוכב זהב! תפסו אותו מהר ✨");
    }
  }
  meteorStartAt = !bossFight && level >= 3 && Math.random() < 0.2 ? 15 + Math.random() * 20 : -1;
  meteorTime = 0;
  meteors = [];
  tracks = [];
  hitstop = 0;
  slowmo = 0;
  zoom = 0;
  shotKills.clear();
  shotsLanded.clear();
  holiday = activeHoliday();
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
  if (announcements.length) showToast(announcements.join(" · "));
  if (bossFight) play("bossIntro");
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
  // Unknown weapon ids (e.g. from a newer build) are dropped; holiday weapons are never owned.
  owned = Array.isArray(saved.owned) ? saved.owned.filter(isShopWeapon) : [];
  if (!owned.includes("rock")) owned.unshift("rock");
  upgrades = {};
  for (const [id, count] of Object.entries(saved.upgrades ?? {})) {
    if (isShopWeapon(id) && typeof count === "number") upgrades[id] = count;
  }
  activeWeapon = owned.includes(saved.activeWeapon) ? saved.activeWeapon : "rock";
  startLevel();
}

function hudValues(): Record<string, string> {
  return {
    level: String(level),
    score: score.toLocaleString("he-IL"),
    coins: coins.toLocaleString("he-IL"),
    time: `${Math.max(0, Math.ceil(stageLimit() - stageElapsed))}`,
    health: String(health),
  };
}

function muteLabel(): string {
  return `${isMuted() ? "🔇" : "🔊"} צליל`;
}

function renderGameScreen(): void {
  const values = hudValues();
  const alive = stars.filter((star) => star.alive && !star.golden).length;
  if (!canUse(activeWeapon)) activeWeapon = "rock";
  const barWeapons: Weapon[] = [...WEAPONS, ...HOLIDAY_WEAPONS.filter((weapon) => weapon.holiday === holiday)];
  shell(`
    <div class="game-wrap">
      <div class="hud">
        <div class="hud-item hud-level"><span class="hud-icon">🚀</span><small>שלב</small><strong data-hud="level">${values.level}</strong></div>
        <div class="hud-item hud-score"><span class="hud-icon">⭐</span><small>ניקוד</small><strong data-hud="score">${values.score}</strong></div>
        <div class="hud-item hud-coins"><span class="hud-icon">🪙</span><small>מטבעות</small><strong data-hud="coins">${values.coins}</strong></div>
        <div class="hud-item hud-time"><span class="hud-icon">⏱️</span><small>זמן</small><strong data-hud="time">${values.time}</strong></div>
        <div class="hud-item hud-health"><span class="hud-icon">❤️</span><small>חיים</small><strong data-hud="health">${values.health}</strong></div>
      </div>
      <div class="game-canvas-wrap"><canvas id="game-canvas" aria-label="משחק רוגטקת חלל"></canvas>${bossFight ? `<button class="jump-btn" data-action="jump" aria-label="קפיצה ומכה"></button>` : ""}</div>
      <div class="weapon-bar">${POWER_IDS.filter((id) => (meta.charges[id] ?? 0) > 0).map((id) => {
        const power = POWERS[id];
        return `<button class="weapon power" data-power="${id}" style="--power:${power.color}"><span class="emoji">${power.emoji}</span>${power.name}<br>×${meta.charges[id]}</button>`;
      }).join("")}${barWeapons.map((weapon) => {
        const selected = weapon.id === activeWeapon;
        const unlocked = canUse(weapon.id);
        const { direct: damage } = impactStats(weapon, upgrades[weapon.id] ?? 0);
        return `<button class="weapon ${selected ? "active" : ""} ${unlocked ? "" : "locked"} ${weapon.holiday ? "holiday" : ""}" data-weapon="${weapon.id}" ${unlocked ? "" : "disabled"}><span class="emoji">${weapon.emoji}</span>${weapon.name}<br>${unlocked ? `💥 ${damage}${weapon.holiday ? " · חג" : ""}` : "🔒"}</button>`;
      }).join("")}</div>
      <div class="game-footer">
        <p class="hint">${bossFight
          ? "מגיעה מתקפה גדולה? הקישו על האסטרונאוט או על ״קפוץ!״, ואז הקישו שוב כשהמד בירוק למעלה"
          : `מותחים את האבן לאחור ומשחררים כדי לשגר · נגיעה בשמיים מפעילה כוח מיוחד · כוכבים: ${alive}`}</p>
        <button class="mute-btn" data-action="mute" aria-pressed="${isMuted()}">${muteLabel()}</button>
      </div>
    </div>
  `);
  gameCanvas = document.querySelector<HTMLCanvasElement>("#game-canvas");
  gameContext = gameCanvas?.getContext("2d") ?? null;
  gameCanvasBox = document.querySelector<HTMLElement>(".game-canvas-wrap");
  jumpButton = document.querySelector<HTMLButtonElement>(".jump-btn");
  jumpButton?.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    jumpOrStrike();
  });
  if (gameCanvas && gameCanvasBox) {
    gameCanvas.addEventListener("pointerdown", onPointerDown);
    gameCanvas.addEventListener("pointermove", onPointerMove);
    gameCanvas.addEventListener("pointerup", onPointerUp);
    gameCanvas.addEventListener("pointercancel", () => { slingshotDrag = null; });
  }
}

// Measuring the box forces layout, so it is measured once per animation frame.
let canvasSizeCache: { canvas: HTMLCanvasElement; width: number; height: number } | null = null;

function resizeGameCanvas(): { width: number; height: number } {
  if (!gameCanvas || !gameCanvasBox || !gameContext) return { width: 0, height: 0 };
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (canvasSizeCache?.canvas === gameCanvas) {
    gameContext.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { width: canvasSizeCache.width, height: canvasSizeCache.height };
  }
  const rect = gameCanvasBox.getBoundingClientRect();
  const width = Math.max(1, rect.width);
  const height = Math.max(1, rect.height);
  if (gameCanvas.width !== Math.round(width * dpr) || gameCanvas.height !== Math.round(height * dpr)) {
    gameCanvas.width = Math.round(width * dpr);
    gameCanvas.height = Math.round(height * dpr);
  }
  gameContext.setTransform(dpr, 0, 0, dpr, 0, 0);
  canvasSizeCache = { canvas: gameCanvas, width, height };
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

function groundTopFor(anchorY: number, height: number): number {
  return Math.round(Math.min(anchorY + 66, height - 40));
}

function heroXFor(anchorX: number, width: number): number {
  return anchorX - Math.min(96, width * 0.22);
}

/** The astronaut's feet, raised while he jumps. */
function heroFeet(): { x: number; y: number } {
  const { width, height } = resizeGameCanvas();
  const anchor = { x: width / 2, y: height * 0.79 };
  return { x: heroXFor(anchor.x, width), y: groundTopFor(anchor.y, height) + 16 - jumpHeight };
}

function attackIncoming(): boolean {
  return Boolean(bigAttack && !bigAttack.returnRatio && !clearing && currentScreen === "game");
}

function parryThreshold(): number {
  if (!bossFight) return 0.9;
  return Math.max(0.78, Math.min(0.94, 0.9 + 0.01 * bossFight.tier) - bossFight.assist);
}

/** Triangle wave 0..1..0 that starts at the bottom when the astronaut jumps. */
function meterValue(): number {
  if (jumpTime === null || !bossFight) return 0;
  const period = Math.max(0.7, 1.4 / (1 + 0.12 * bossFight.tier));
  const phase = (jumpTime / period) % 1;
  return phase < 0.5 ? phase * 2 : 2 - phase * 2;
}

function startJump(): void {
  jumpTime = 0;
  slingshotDrag = null;
  play("jump");
  vibrate(10);
}

function jumpOrStrike(): void {
  if (!attackIncoming()) return;
  if (jumpTime === null) startJump();
  else strike();
}

function hurtPlayer(damage: number, x: number, y: number, message: string): void {
  health = Math.max(0, health - damage);
  damageTaken = true;
  effects.explosion(x, y, 36);
  effects.text(frameAnchor.x, frameAnchor.y - 34, `-${damage} ❤`, "#ff789c", 18);
  effects.addShake(8);
  astronaut.feel("hurt", 0.9);
  renderHud();
  showToast(message);
}

/** A missed or unanswered big attack: it hits, and the next parry gets a little easier. */
function bigAttackHits(): void {
  if (!bossFight || !bigAttack) return;
  const damage = 10 + 2 * bossFight.tier;
  bossFight.assist += 0.04;
  const { x, y } = bigAttack;
  bigAttack = null;
  jumpTime = null;
  hurtPlayer(damage, x, y, `אאוץ'! המתקפה פגעה, ${damage} חיים`);
}

function strike(): void {
  if (!bossFight || !bigAttack) return;
  const value = meterValue();
  jumpTime = null;
  if (value < parryThreshold()) {
    effects.text(bigAttack.x, bigAttack.y - 34, "פספוס!", "#ff9cb8", 22);
    bigAttackHits();
    return;
  }
  const perfect = value >= 0.98;
  bigAttack.returnRatio = perfect ? 0.36 : 0.12;
  bigAttack.fromX = bigAttack.x;
  bigAttack.fromY = bigAttack.y;
  bigAttack.age = 0;
  bossFight.assist = 0;
  astronaut.feel("cheer", 1.1);
  play(perfect ? "perfect" : "parry");
  vibrate(perfect ? 40 : 20);
  effects.sparks(bigAttack.x, bigAttack.y, perfect ? 26 : 14, perfect ? "#ffd35c" : "#9fe8ff", 260);
  effects.text(bigAttack.x, bigAttack.y - 40, perfect ? "מושלם!" : "הדיפה!", perfect ? "#ffd35c" : "#9fe8ff", perfect ? 30 : 22);
  if (perfect) effects.addShake(6);
}

function onPointerDown(event: PointerEvent): void {
  if (!gameCanvas || clearing) return;
  const point = pointerPosition(event);
  if (attackIncoming()) {
    // While jumping, a tap anywhere strikes; otherwise only the astronaut starts a jump.
    if (jumpTime !== null) {
      strike();
      return;
    }
    const feet = heroFeet();
    if (Math.abs(point.x - feet.x) < 40 && point.y > feet.y - 100 && point.y < feet.y + 16) {
      startJump();
      return;
    }
  }
  const anchor = slingAnchor();
  if (point.y > anchor.y - 44 && point.y < anchor.y + 120) {
    slingshotDrag = point;
    gameCanvas.setPointerCapture(event.pointerId);
  } else {
    const pending = projectiles.find((projectile) =>
      projectile.kind === "main" && !projectile.dead && !projectile.specialDone && WEAPON_STYLE[projectile.weapon].tap,
    );
    if (pending) tapSpecial(pending);
  }
}

function onPointerMove(event: PointerEvent): void {
  if (!slingshotDrag) return;
  slingshotDrag = pointerPosition(event);
  const anchor = slingAnchor();
  creak(Math.min(130, Math.hypot(anchor.x - slingshotDrag.x, anchor.y - slingshotDrag.y)) / 130);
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
  const weapon = getWeapon(activeWeapon);
  const { direct, radius: blast, peak } = impactStats(weapon, upgrades[weapon.id] ?? 0);
  projectiles.push({
    x: anchor.x,
    y: anchor.y - 13,
    vx: dx * power,
    vy: dy * power,
    radius: activeWeapon === "rock" ? 9 : 12,
    weapon: activeWeapon,
    life: 3,
    trail: [],
    grazed: new Set(),
    kind: "main",
    shot: nextShot++,
    age: 0,
    specialDone: false,
    base: direct,
    damage: direct,
    blast,
    peak,
    gravity: 0,
    bounces: activeWeapon === "duck" ? 4 : 0,
    ignore: new Set(),
    target: null,
    returning: false,
    popAtEnd: false,
    landed: false,
    dead: false,
    emoji: weapon.emoji,
  });
  shotsFired += 1;
  play(WEAPON_STYLE[activeWeapon].launch);
  vibrate(8);
}

/** Spawns a child projectile; children inherit the shot id and never trigger specials. */
function spawnChild(parent: Projectile, kind: ProjectileKind, x: number, y: number, vx: number, vy: number, share: number, extra: Partial<Projectile> = {}): void {
  const damage = Math.max(1, Math.round(parent.base * share));
  projectiles.push({
    x,
    y,
    vx,
    vy,
    radius: 6,
    weapon: parent.weapon,
    life: 2.2,
    trail: [],
    grazed: new Set(),
    kind,
    shot: parent.shot,
    age: 0,
    specialDone: true,
    base: parent.base,
    damage,
    blast: Math.max(16, parent.blast * 0.45),
    peak: damage * 0.35,
    gravity: 0,
    bounces: 0,
    ignore: new Set(parent.ignore),
    target: null,
    returning: false,
    popAtEnd: false,
    landed: false,
    dead: false,
    emoji: parent.emoji,
    ...extra,
  });
}

function splitPebbles(parent: Projectile, midair: boolean): void {
  const heading = Math.atan2(parent.vy, parent.vx);
  const speed = Math.hypot(parent.vx, parent.vy) * 0.85;
  for (const spread of [-1, 0, 1]) {
    const angle = midair ? heading + spread * 0.28 : -Math.PI / 2 + spread * 0.75;
    const velocity = midair ? speed : 300;
    spawnChild(parent, "pebble", parent.x, parent.y, Math.cos(angle) * velocity, Math.sin(angle) * velocity, 0.3, { gravity: midair ? 120 : 320, bounces: 1, life: 2.2, radius: 5 });
  }
  effects.shapedDebris(parent.x, parent.y, 6, 90, "pebble", WEAPON_STYLE.rock.palette);
}

function layEgg(parent: Projectile, midair: boolean): void {
  spawnChild(parent, "egg", parent.x, parent.y + 6, midair ? parent.vx * 0.25 : 0, 60, 0.4, { gravity: 420, popAtEnd: true, life: 0.6, emoji: "🥚", radius: 7 });
  play("bawk", { pitch: 1.3, volume: 0.6 });
}

function scatterSeeds(parent: Projectile, midair: boolean): void {
  for (let i = 0; i < 6; i += 1) {
    const angle = -Math.PI / 2 + (i / 5 - 0.5) * 2.2;
    const speed = 170 + Math.random() * 110;
    const vx = Math.cos(angle) * speed + (midair ? parent.vx * 0.35 : 0);
    const vy = Math.sin(angle) * speed + (midair ? parent.vy * 0.35 : 0);
    spawnChild(parent, "seed", parent.x, parent.y, vx, vy, 0.25, { gravity: 380, life: 2.5, radius: 4, emoji: "" });
  }
}

function launchMinis(parent: Projectile): void {
  const { width, height } = resizeGameCanvas();
  const targets = stars
    .filter((star) => star.alive && !parent.ignore.has(star))
    .map((star) => {
      const position = starPosition(star, width, height);
      return { star, distance: Math.hypot(position.x - parent.x, position.y - parent.y) };
    })
    .sort((a, b) => a.distance - b.distance)
    .map(({ star }) => star);
  const heading = Math.atan2(parent.vy, parent.vx);
  [-0.55, 0, 0.55].forEach((spread, index) => {
    const angle = heading + spread;
    spawnChild(parent, "mini", parent.x, parent.y, Math.cos(angle) * 360, Math.sin(angle) * 360, 0.4, {
      target: targets.length ? targets[index % targets.length] : null,
      life: 2.5,
      radius: 6,
      emoji: "🚀",
    });
  });
  effects.sparks(parent.x, parent.y, 12, WEAPON_STYLE.arrowPlus.palette[0], 220);
  play("beeps", { pitch: 1.5, volume: 0.7 });
}

/** W6: a tap during flight fires the special of the earliest pending projectile early. */
function tapSpecial(projectile: Projectile): void {
  projectile.specialDone = true;
  const style = WEAPON_STYLE[projectile.weapon];
  if (style.special === "pebbles") {
    splitPebbles(projectile, true);
    projectile.dead = true;
    play("crumble", { pitch: 1.4, volume: 0.6 });
  } else if (style.special === "egg") {
    layEgg(projectile, true);
  } else if (style.special === "seeds") {
    scatterSeeds(projectile, true);
    effects.burst(projectile.x, projectile.y, 30, style.burst, style.palette);
    projectile.dead = true;
    play("splat", { pitch: 1.2, volume: 0.7 });
  } else if (style.special === "homing") {
    launchMinis(projectile);
    projectile.dead = true;
  }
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
  if (star.stunned > 0) consider("dizzy");
  if (star.frozen > 0) consider("frozen");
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
    if (!ward.alive || ward.golden || ward.sheltered || ward.hp / ward.maxHp >= 0.3) continue;
    ward.sheltered = true;
    const wardPosition = starPosition(ward, width, height);
    const wardSize = ward.radius * depthScale(ward.depth);
    let protector: Star | null = null;
    let closest = width * 0.4;
    for (const star of stars) {
      if (!star.alive || star === ward || star.golden || star.frozen > 0 || star.protecting || star.radius * depthScale(star.depth) <= wardSize) continue;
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
    if (star.frozen > 0) continue;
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

function newTally(): Tally {
  return { earned: 0, destroyed: 0, chargeBonus: 0, goldenBonus: 0, bonusCoins: 0 };
}

function flyCoinsFrom(position: { x: number; y: number }, count: number): void {
  const box = gameCanvas?.getBoundingClientRect();
  if (box) flyCoins(box.left + position.x, box.top + position.y, document.querySelector<HTMLElement>('[data-hud="coins"]'), count);
}

/** Impact feel scaled by weapon power tier: vibration always, motion only without reduced-motion. */
function juice(tier: number): void {
  vibrate(tier >= 3 ? tier * 15 : tier * 8);
  if (prefersReducedMotion()) return;
  effects.addShake(tier * 2.4);
  zoom = Math.max(zoom, tier * 0.012);
  if (tier >= 3) hitstop = Math.max(hitstop, tier * 0.03);
}

function ignite(star: Star, source: Projectile): void {
  star.burnTicks = 3;
  star.burnTimer = 0.5;
  star.burnDamage = Math.max(1, Math.round(source.base * 0.1));
  star.burnShot = source.shot;
}

/** Applies damage with element combos, boss plates, kill rewards, kill notes and combo callouts. */
function hurtStar(star: Star, amount: number, shot: number, tally: Tally, position: { x: number; y: number }, direct = false, fixed = false): void {
  if (!star.alive) return;
  let damage = Math.max(1, Math.round(amount));
  const top = position.y - star.radius * depthScale(star.depth) - 16;
  // Share-of-max-HP hits (powers, parries, returned shots) stay exact, so they skip the frozen bonus.
  if (star.frozen > 0 && !fixed) {
    damage = Math.round(damage * 1.5);
    star.frozen = 0;
    play("shatter");
    effects.shapedDebris(position.x, position.y, 8, 120, "cube", WEAPON_STYLE.fridge.palette);
    effects.text(position.x, top - 18, "ניפוץ!", "#bfeaff", 18);
  }
  star.hp = Math.max(0, star.hp - damage);
  star.flash = 1;
  if (shot >= 0 && !shotsLanded.has(shot)) {
    shotsLanded.add(shot);
    accuracyHits += 1;
  }
  effects.text(position.x, top, `-${damage}`, direct ? "#ffe07a" : "#ffb3c7", direct ? 20 : 15);
  while (star.boss && star.plates > 0 && star.hp <= star.maxHp * star.plates * 0.25) {
    star.plates -= 1;
    const reward = level * 3;
    tally.bonusCoins += reward;
    play("plate");
    effects.shapedDebris(position.x, position.y, 8, 150, "bolt", ["#c9d3e6", "#7d8aa6"]);
    effects.text(position.x + 26, top + 6, `+${reward}🪙`, "#ffd26b", 16);
    flyCoinsFrom(position, 2);
  }
  if (star.hp > 0) return;
  star.alive = false;
  tally.earned += star.maxHp;
  tally.destroyed += 1;
  if (star === chargingStar) {
    tally.chargeBonus += level * 2;
    chargingStar = null;
    lastMissileAt = performance.now();
  }
  if (star.golden) {
    tally.goldenBonus += level * 5;
    play("golden");
  }
  effects.explosion(position.x, position.y, star.radius * 2.4, star.color);
  effects.firework(position.x, position.y, star.radius, star.color);
  effects.text(position.x, position.y + 10, `+${star.maxHp * 10}`, "#7af2d1", 18);
  flyCoinsFrom(position, Math.min(6, Math.max(2, Math.ceil(star.maxHp / 8))));
  const kills = shot >= 0 ? (shotKills.get(shot) ?? 0) + 1 : 1;
  if (shot >= 0) shotKills.set(shot, kills);
  play("kill", { step: kills - 1 });
  if (kills >= 2) {
    effects.text(position.x, position.y - 36, `קומבו x${kills}!`, "#ffd35c", 24);
    play("combo");
  }
  if (!clearing && !star.golden && !prefersReducedMotion() && stars.every((other) => !other.alive || other.golden)) slowmo = 0.8;
}

function settleTally(tally: Tally): void {
  const bonus = tally.chargeBonus + tally.goldenBonus;
  if (!tally.destroyed && !tally.bonusCoins) return;
  score += tally.earned * 10;
  coins += tally.earned + bonus + tally.bonusCoins;
  renderHud();
  if (!tally.destroyed) return;
  astronaut.feel("cheer", 1.3);
  const message = `${tally.destroyed === 1 ? "כוכב התפוצץ!" : `${tally.destroyed} כוכבים התפוצצו!`} +${tally.earned * 10} נק׳ · +${tally.earned} מטבעות`;
  if (tally.goldenBonus) showToast(`כוכב זהב! +${tally.goldenBonus} מטבעות בונוס · ${message}`);
  else showToast(tally.chargeBonus ? `עצרת אותו בזמן! +${tally.chargeBonus} מטבעות בונוס · ${message}` : message);
}

function firePower(id: PowerId): void {
  const charges = meta.charges[id] ?? 0;
  if (currentScreen !== "game" || clearing || charges <= 0) return;
  const { width, height } = resizeGameCanvas();
  const power = POWERS[id];
  if (charges > 1) meta.charges[id] = charges - 1;
  else delete meta.charges[id];
  saveMeta(meta);
  const tally = newTally();
  for (const star of stars) {
    if (!star.alive) continue;
    const position = starPosition(star, width, height);
    // Bosses always take a fixed share so a trophy never one-shots them.
    const damage = star.cosmic ? star.maxHp * 0.2 : star.maxHp * power.ratio;
    effects.explosion(position.x, position.y, star.radius * 1.8, power.color);
    hurtStar(star, damage, EVENT_SHOT, tally, position, true, true);
  }
  effects.ring(width / 2, height * 0.35, width * 0.7, power.color, 0.8, 8);
  effects.text(width / 2, height * 0.3, `${power.emoji} ${power.word}`, power.color, 34);
  play("power");
  play(power.sound);
  juice(4);
  settleTally(tally);
  renderGameScreen();
}

function chainLightning(projectile: Projectile, directTarget: Star | undefined, tally: Tally, width: number, height: number): void {
  const color = WEAPON_STYLE.lightning.palette[1];
  const struck = new Set<Star>(directTarget ? [directTarget] : []);
  // Element combo: wet stars conduct, doubling the chain.
  let limit = directTarget && directTarget.wet > 0 ? 8 : 4;
  let origin = directTarget ? starPosition(directTarget, width, height) : { x: projectile.x, y: projectile.y };
  for (let link = 0; link < limit; link += 1) {
    let next: Star | null = null;
    let nextPosition = origin;
    let best = 160;
    for (const star of stars) {
      if (!star.alive || struck.has(star)) continue;
      const position = starPosition(star, width, height);
      const distance = Math.hypot(position.x - origin.x, position.y - origin.y);
      if (distance < best) {
        best = distance;
        next = star;
        nextPosition = position;
      }
    }
    if (!next) break;
    struck.add(next);
    if (next.wet > 0) limit = 8;
    effects.bolt(origin.x, origin.y, nextPosition.x, nextPosition.y, color, 0.35);
    play("zap", { pitch: 1 + link * 0.08, volume: 0.45 });
    hurtStar(next, projectile.base * 0.7, projectile.shot, tally, nextPosition);
    origin = nextPosition;
  }
  if (limit === 8) effects.text(projectile.x, projectile.y - 56, "שרשרת כפולה!", "#9fd0ff", 20);
}

function freezeAround(x: number, y: number, radius: number, width: number, height: number): void {
  const seconds = themeForLevel(level).name === "ice" ? 2.5 : 1.5;
  for (const star of stars) {
    if (!star.alive) continue;
    const position = starPosition(star, width, height);
    if (Math.hypot(position.x - x, position.y - y) < radius) star.frozen = seconds;
  }
  effects.ring(x, y, radius, "#bfeaff", 0.6, 5);
}

function spinDreidel(projectile: Projectile, tally: Tally, width: number, height: number): void {
  const faces = [
    { letter: "נ", label: "נס — הקפאה!" },
    { letter: "ג", label: "גימל — כולם!" },
    { letter: "ה", label: "הא — פיצוץ כפול!" },
    { letter: "ש", label: "שין — מטבעות!" },
  ];
  const face = faces[Math.floor(Math.random() * faces.length)];
  effects.text(projectile.x, projectile.y - 58, `${face.letter} · ${face.label}`, "#ffd35c", 24);
  if (face.letter === "נ") freezeAround(projectile.x, projectile.y, projectile.blast * 1.5, width, height);
  if (face.letter === "ג" || face.letter === "ה") {
    const reach = projectile.blast * 2;
    if (face.letter === "ה") effects.weaponHit(projectile.x, projectile.y, reach, WEAPON_STYLE.dreidel);
    for (const star of stars) {
      if (!star.alive) continue;
      const position = starPosition(star, width, height);
      const damage = face.letter === "ג"
        ? projectile.base * 0.5
        : splashDamage(Math.hypot(position.x - projectile.x, position.y - projectile.y), reach, projectile.peak);
      if (damage) hurtStar(star, damage, projectile.shot, tally, position);
    }
  }
  if (face.letter === "ש") {
    tally.bonusCoins += level * 2;
    play("coin");
    flyCoinsFrom(projectile, 3);
  }
}

/** The once-per-shot signature special of a fired weapon (W5). */
function runSpecial(projectile: Projectile, directTarget: Star | undefined, tally: Tally, width: number, height: number): void {
  const style = WEAPON_STYLE[projectile.weapon];
  if (directTarget) projectile.ignore.add(directTarget);
  switch (style.special) {
    case "pebbles":
      splitPebbles(projectile, false);
      break;
    case "egg":
      effects.shapedDebris(projectile.x, projectile.y, 12, 110, "feather", style.palette);
      layEgg(projectile, false);
      break;
    case "freeze":
      freezeAround(projectile.x, projectile.y, projectile.blast, width, height);
      break;
    case "skid": {
      const direction = projectile.vx >= 0 ? 1 : -1;
      const x2 = Math.max(10, Math.min(width - 10, projectile.x + direction * 120));
      tracks.push({ x1: projectile.x, y1: projectile.y, x2, y2: projectile.y + 12, age: 0, damage: Math.max(1, Math.round(projectile.base * 0.1)), shot: projectile.shot, touched: new Set() });
      play("rev", { pitch: 1.7, volume: 0.5 });
      break;
    }
    case "shockwave":
      effects.ring(projectile.x, projectile.y, projectile.blast * 1.8, style.palette[0], 0.6, 6);
      for (let i = 0; i < 8; i += 1) effects.trail(projectile.x + (Math.random() - 0.5) * 10, projectile.y - i * 12, "smoke", style.palette, 0, 0);
      break;
    case "homing":
      launchMinis(projectile);
      break;
    case "seeds":
      scatterSeeds(projectile, false);
      break;
    case "chain":
      chainLightning(projectile, directTarget, tally, width, height);
      break;
    case "dreidel":
      spinDreidel(projectile, tally, width, height);
      break;
    case "gragger":
      for (const star of stars) if (star.alive) star.stunned = 1.5;
      effects.ring(projectile.x, projectile.y, width * 0.7, style.palette[0], 0.8, 8);
      effects.ring(projectile.x, projectile.y, width * 0.45, style.palette[1], 0.6, 5);
      break;
    default:
      break;
  }
}

function resolveImpact(projectile: Projectile, directTarget: Star | undefined, width: number, height: number): void {
  const weapon = getWeapon(projectile.weapon);
  const style = WEAPON_STYLE[projectile.weapon];
  const child = projectile.kind !== "main";
  const radius = projectile.blast;
  projectile.landed = true;
  if (!child) bursts.push(createBurst(projectile.x, projectile.y, radius, projectile.radius * 2.7, weapon.emoji));
  effects.weaponHit(projectile.x, projectile.y, radius, style, child);
  gameField.shockwave(projectile.x, projectile.y, radius * 2.4, 160);
  play(style.impact, child ? { pitch: 1.35, volume: 0.45 } : {});
  if (child) vibrate(5);
  else {
    effects.text(projectile.x, projectile.y - radius * 0.6 - 10, style.word, style.palette[0], 24 + style.tier * 3);
    juice(style.tier);
  }
  const calm = prefersReducedMotion();
  const tally = newTally();
  const hitStars = new Set<Star>();
  const deaths: { x: number; y: number }[] = [];
  for (const star of stars) {
    if (!star.alive) continue;
    const position = starPosition(star, width, height);
    const distance = Math.hypot(projectile.x - position.x, projectile.y - position.y);
    const damage = star === directTarget ? projectile.damage : splashDamage(distance, radius, projectile.peak);
    if (!damage) continue;
    hitStars.add(star);
    hurtStar(star, damage, projectile.shot, tally, position, star === directTarget);
    if (!star.alive) {
      deaths.push(position);
      continue;
    }
    if (style.special === "boomerang") star.stunned = 2;
    if (style.special === "seeds") star.wet = 4;
    if (style.special === "bonfire") ignite(star, projectile);
  }
  if (!child && !projectile.specialDone) {
    projectile.specialDone = true;
    runSpecial(projectile, directTarget, tally, width, height);
  }
  const strong = !child && style.special === "shockwave";
  const reach = strong ? radius * 1.5 : radius;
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
    if (calm || distance >= reach || star.frozen > 0) continue;
    const speed = Math.hypot(projectile.vx, projectile.vy) || 1;
    const [nx, ny] = distance > 1 ? [dx / distance, dy / distance] : [projectile.vx / speed, projectile.vy / speed];
    const push = (strong ? 340 : 170) * (1 - distance / reach);
    star.nudgeX += (nx * push) / width;
    star.nudgeY += (ny * push) / height;
  }
  settleTally(tally);
}

/** Resolves a contact hit, then lets the duck bounce on or the flip-flop boomerang back. */
function landHit(projectile: Projectile, directTarget: Star | undefined, width: number, height: number, anchor: { x: number; y: number }): void {
  resolveImpact(projectile, directTarget, width, height);
  projectile.dead = true;
  if (projectile.kind !== "main" || !directTarget) return;
  const special = WEAPON_STYLE[projectile.weapon].special;
  if (special === "bounce" && projectile.bounces > 0) {
    projectile.ignore.add(directTarget);
    const from = starPosition(directTarget, width, height);
    let next: { x: number; y: number } | null = null;
    let best = Infinity;
    for (const star of stars) {
      if (!star.alive || projectile.ignore.has(star)) continue;
      const position = starPosition(star, width, height);
      const distance = Math.hypot(position.x - from.x, position.y - from.y);
      if (distance < best) {
        best = distance;
        next = position;
      }
    }
    if (!next) return;
    const dx = next.x - projectile.x;
    const dy = next.y - projectile.y;
    const length = Math.hypot(dx, dy) || 1;
    projectile.vx = (dx / length) * 470;
    projectile.vy = (dy / length) * 470;
    projectile.damage = Math.max(1, Math.round(projectile.base * 0.6));
    projectile.peak = projectile.damage * 0.36;
    projectile.bounces -= 1;
    projectile.life = 2;
    projectile.dead = false;
    play("squeak", { pitch: 1 + (4 - projectile.bounces) * 0.12 });
  } else if (special === "boomerang" && !projectile.returning) {
    projectile.returning = true;
    projectile.ignore.add(directTarget);
    projectile.damage = Math.max(1, Math.round(projectile.base * 0.5));
    projectile.peak *= 0.5;
    projectile.life = 3;
    const dx = anchor.x - projectile.x;
    const dy = anchor.y - projectile.y;
    const length = Math.hypot(dx, dy) || 1;
    projectile.vx = (dx / length) * 520;
    projectile.vy = (dy / length) * 520;
    projectile.dead = false;
    play("swish", { pitch: 0.8 });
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

function segmentDistance(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSq = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lengthSq));
  return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
}

function steer(projectile: Projectile, x: number, y: number, speed: number, rate: number): void {
  const dx = x - projectile.x;
  const dy = y - projectile.y;
  const length = Math.hypot(dx, dy) || 1;
  const blend = Math.min(1, rate);
  projectile.vx += ((dx / length) * speed - projectile.vx) * blend;
  projectile.vy += ((dy / length) * speed - projectile.vy) * blend;
}

function drawGame(dt: number): void {
  if (!gameCanvas || !gameContext || !gameCanvasBox) return;
  const ctx = gameContext;
  const { width, height } = resizeGameCanvas();
  if (!width || !height) return;
  const calm = prefersReducedMotion();
  if (calm) {
    hitstop = 0;
    slowmo = 0;
    zoom = 0;
  }
  // Hitstop freezes and slow motion slows the game clock; timers below run on real time.
  const timeScale = hitstop > 0 ? 0 : slowmo > 0 ? 0.3 : 1;
  hitstop = Math.max(0, hitstop - dt);
  slowmo = Math.max(0, slowmo - dt);
  zoom *= Math.exp(-dt * 9);
  dt *= timeScale;
  if (!clearing) stageElapsed += dt;
  const now = performance.now();
  const anchor = { x: width / 2, y: height * 0.79 };
  frameAnchor = anchor;
  const theme = themeForLevel(level);
  const groundTop = groundTopFor(anchor.y, height);

  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(gameBackdrop(width, height, pixelRatio(), groundTop, theme), 0, 0, width, height);
  const shake = effects.shakeOffset();
  ctx.save();
  ctx.translate(shake.x, shake.y);
  if (zoom > 0.001) {
    const cx = width / 2;
    const cy = height * 0.4;
    ctx.translate(cx, cy);
    ctx.scale(1 + zoom, 1 + zoom);
    ctx.translate(-cx, -cy);
  }
  gameField.resize(width, groundTop);
  gameField.update(dt);
  gameField.draw(ctx, theme.ember);

  const idle = themeIdleFor(theme.name);
  if (chargingStar && (!chargingStar.alive || chargingStar.frozen > 0 || chargingStar.stunned > 0)) chargingStar = null;
  if (!bossFight && level >= 6 && !clearing && !chargingStar && now - lastMissileAt > MISSILE_INTERVAL - CHARGE_TIME * 1000) {
    // Frozen, stunned and golden stars never fire; another star is picked instead.
    const candidates = stars.filter((star) => star.alive && !star.golden && star.frozen <= 0 && star.stunned <= 0);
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
      missiles.push({ x: sx, y: sy, vx: (dx / length) * 125, vy: (dy / length) * 125, radius: 7, look: null, returning: false });
      lastMissileAt = now;
      chargingStar = null;
    }
  }

  if (meteorStartAt >= 0 && !clearing && stageElapsed >= meteorStartAt) {
    meteorStartAt = -1;
    meteorTime = 6;
    meteorSpawn = 0;
    showToast("מטר מטאורים! ☄️");
    play("meteor");
  }
  if (meteorTime > 0 && !clearing) {
    meteorTime -= dt;
    meteorSpawn -= dt;
    if (meteorSpawn <= 0) {
      meteorSpawn = 0.4;
      meteors.push({ x: width * (0.05 + Math.random() * 0.9), y: -20, vx: (Math.random() - 0.5) * 90, vy: 240 + Math.random() * 80, size: 12 + Math.random() * 8, sprite: Math.floor(Math.random() * 3) });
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
    const still = star.frozen > 0;
    star.frozen = Math.max(0, star.frozen - dt);
    star.stunned = Math.max(0, star.stunned - dt);
    star.wet = Math.max(0, star.wet - dt);
    if (!still) star.phase += dt;
    star.flash = Math.max(0, star.flash - dt * 4);
    star.moodTimer = Math.max(0, star.moodTimer - dt);
    if (star.moodTimer === 0) star.mood = "neutral";
    star.blink = Math.max(0, star.blink - dt);
    star.blinkTimer -= dt;
    if (star.blinkTimer <= 0) {
      star.blink = blinkLength(star.persona);
      star.blinkTimer = (star.persona === "elder" ? 3.5 : 2) + Math.random() * 3.5;
    }
    if (star.golden) {
      star.goldenTimer -= dt;
      if (star.goldenTimer <= 0 && !clearing) {
        star.alive = false;
        const position = starPosition(star, width, height);
        effects.sparks(position.x, position.y, 18, "#ffd34d", 220);
        showToast("כוכב הזהב ברח! 💨");
        return;
      }
      if (!still) star.y = 0.16 + Math.sin(star.phase * 2.6) * 0.07;
    }
    if (!still) {
      star.x += (star.drift + star.nudgeX) * dt;
      star.y += star.nudgeY * dt;
    }
    const decay = Math.exp(-dt * 8);
    star.nudgeX *= decay;
    star.nudgeY *= decay;
    const edge = star.cosmic ? 0.2 : 0.08;
    if (star.x < edge) star.drift = Math.abs(star.drift);
    if (star.x > 1 - edge) star.drift = -Math.abs(star.drift);
    star.x = Math.max(0.04, Math.min(0.96, star.x));
    star.y = Math.max(0.06, Math.min(0.6, star.y));
    const { x, y } = starPosition(star, width, height);
    if (star.burnTicks > 0) {
      star.burnTimer -= dt;
      if (Math.random() < dt * 18) effects.trail(x + (Math.random() - 0.5) * star.radius, y, "embers", WEAPON_STYLE.bonfire.palette, 0, 0);
      if (star.burnTimer <= 0) {
        star.burnTimer = 0.5;
        star.burnTicks -= 1;
        const tally = newTally();
        // Element combo: burning stars take more damage on the lava theme.
        hurtStar(star, star.burnDamage * (theme.name === "lava" ? 1.5 : 1), star.burnShot, tally, { x, y });
        settleTally(tally);
        if (!star.alive) return;
      }
    }
    if (star.wet > 0 && Math.random() < dt * 5) effects.trail(x, y + star.radius * 0.4, "bubbles", ["#9fdcff", "#4aa8ff"], 0, 0);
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
      if (look === "dizzy") offsetX = Math.sin(now / 90) * 1.6 * scale;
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
    if (star.golden) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const glow = radius * (3 + Math.sin(now / 120) * 0.4);
      ctx.drawImage(glowSprite("#ffd34d"), x - glow, y - glow, glow * 2, glow * 2);
      ctx.restore();
    }
    const telegraph = star.cosmic && bossFight ? (bossFight.telegraph > 0 ? 1 - bossFight.telegraph : 0) : 0;
    if (star.cosmic) drawPlanet(ctx, star.cosmic, x + offsetX, y + offsetY, radius * squash, star.phase, telegraph > 0 ? 0.6 + Math.sin(now / 70) * 0.4 : star.flash * 0.6);
    else drawStar(ctx, x + offsetX, y + offsetY, radius, star.color, star.phase, squash);
    if (star.boss) {
      ctx.save();
      ctx.lineCap = "round";
      for (let plate = 0; plate < star.plates; plate += 1) {
        const start = star.phase * 0.4 + (plate * Math.PI * 2) / 3;
        for (const [width2, color] of [[radius * 0.34, "#3b4257"], [radius * 0.22, "#b8c3da"]] as const) {
          ctx.lineWidth = width2;
          ctx.strokeStyle = color;
          ctx.beginPath();
          ctx.arc(x + offsetX, y + offsetY, radius * 1.08, start, start + 1.1);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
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
      charge: star === chargingStar ? 1 - chargeTimer / CHARGE_TIME : telegraph,
      simple: radius < 13,
    });
    ctx.restore();
    if (star.stunned > 0) {
      ctx.save();
      ctx.font = `${Math.round(10 * scale)}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#ffe185";
      for (let i = 0; i < 3; i += 1) {
        const angle = now / 260 + (i * Math.PI * 2) / 3;
        ctx.fillText("✦", x + Math.cos(angle) * radius * 0.9, y - radius * 1.05 + Math.sin(angle) * radius * 0.25);
      }
      ctx.restore();
    }
    if (!star.cosmic) drawStarBadge(ctx, star, x, y, scale);
  });

  tracks = tracks.filter((track) => {
    track.age += dt;
    if (track.age >= 2) return false;
    const grow = Math.min(1, track.age / 0.35);
    const hx = track.x1 + (track.x2 - track.x1) * grow;
    const hy = track.y1 + (track.y2 - track.y1) * grow;
    ctx.save();
    ctx.globalAlpha = Math.min(1, (2 - track.age) / 0.5) * 0.7;
    ctx.strokeStyle = "#2a1a1a";
    ctx.lineCap = "round";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(track.x1, track.y1);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.restore();
    if (Math.random() < 0.8) {
      const t = Math.random() * grow;
      effects.trail(track.x1 + (track.x2 - track.x1) * t, track.y1 + (track.y2 - track.y1) * t, "embers", WEAPON_STYLE.car.palette, 0, 0);
    }
    if (grow < 1) {
      ctx.save();
      ctx.translate(hx, hy);
      ctx.scale(track.x2 < track.x1 ? 1 : -1, 1);
      ctx.font = "22px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(WEAPONS.find((weapon) => weapon.id === "car")!.emoji, 0, 0);
      ctx.restore();
    }
    for (const star of stars) {
      if (!star.alive || track.touched.has(star)) continue;
      const position = starPosition(star, width, height);
      if (segmentDistance(position.x, position.y, track.x1, track.y1, hx, hy) < star.radius * depthScale(star.depth) + 8) {
        track.touched.add(star);
        star.burnTicks = 3;
        star.burnTimer = 0.5;
        star.burnDamage = track.damage;
        star.burnShot = track.shot;
        effects.text(position.x, position.y - star.radius - 22, "🔥", "#ffb347", 18);
      }
    }
    return true;
  });

  const inFlight = projectiles.reduce((count, projectile) => count + (projectile.dead ? 0 : 1), 0);
  const trailStride = inFlight >= 6 ? 2 : 1;
  const trailChance = effects.load > 0.5 ? 1 - (effects.load - 0.5) * 1.4 : 1;
  for (const projectile of [...projectiles]) {
    if (projectile.dead) continue;
    const style = WEAPON_STYLE[projectile.weapon];
    projectile.age += dt;
    projectile.life -= dt;
    if (projectile.kind === "mini") {
      if (!projectile.target?.alive) projectile.target = stars.find((star) => star.alive && !projectile.ignore.has(star)) ?? stars.find((star) => star.alive) ?? null;
      if (projectile.target) {
        const position = starPosition(projectile.target, width, height);
        steer(projectile, position.x, position.y, 420, dt * 5);
      }
    }
    if (projectile.weapon === "patriot" && projectile.kind === "main") {
      let nearest: Missile | null = null;
      let best = 90;
      for (const missile of missiles) {
        if (missile.returning) continue;
        const distance = Math.hypot(missile.x - projectile.x, missile.y - projectile.y);
        if (distance < best) {
          best = distance;
          nearest = missile;
        }
      }
      if (nearest) steer(projectile, nearest.x, nearest.y, Math.hypot(projectile.vx, projectile.vy), dt * 7);
    }
    if (projectile.returning) steer(projectile, anchor.x, anchor.y, 520, dt * 4);
    const pullingBoss = bossFight && BOSSES[bossFight.id].pull > 0 && bossFight.star.alive ? bossFight.star : null;
    if (pullingBoss && projectile.kind === "main") {
      const center = starPosition(pullingBoss, width, height);
      const dx = center.x - projectile.x;
      const dy = center.y - projectile.y;
      const distance = Math.hypot(dx, dy) || 1;
      if (distance < 220) {
        const pull = BOSSES[bossFight!.id].pull * dt;
        projectile.vx += (dx / distance) * pull;
        projectile.vy += (dy / distance) * pull;
      }
    }
    projectile.vy += projectile.gravity * dt;
    projectile.x += projectile.vx * dt;
    projectile.y += projectile.vy * dt;
    if (projectile.kind === "pebble" && projectile.bounces > 0) {
      let bounced = false;
      if (projectile.x < 6 || projectile.x > width - 6) {
        projectile.vx *= -0.8;
        projectile.x = Math.max(6, Math.min(width - 6, projectile.x));
        bounced = true;
      } else if (projectile.y < 6) {
        projectile.vy = Math.abs(projectile.vy) * 0.8;
        bounced = true;
      } else if (projectile.y > groundTop) {
        projectile.vy = -Math.abs(projectile.vy) * 0.7;
        projectile.y = groundTop;
        bounced = true;
      }
      if (bounced) {
        projectile.bounces -= 1;
        play("tok", { pitch: 1.6, volume: 0.4 });
      }
    }
    if (projectile.kind === "main" && !projectile.specialDone && style.special === "homing" && projectile.age >= 0.4) {
      projectile.specialDone = true;
      launchMinis(projectile);
      projectile.dead = true;
      continue;
    }
    projectile.trail.push({ x: projectile.x, y: projectile.y });
    if (projectile.trail.length > 12) projectile.trail.shift();
    if (dt > 0 && Math.random() < (projectile.kind === "main" ? 0.9 : 0.35) * trailChance) effects.trail(projectile.x, projectile.y, style.trail, style.palette, projectile.vx, projectile.vy);
    const projectileScale = depthScale(depthAtY(projectile.y, height));
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const trailGlow = glowSprite(style.palette[1]);
    const trailLength = projectile.trail.length;
    // Count from the head so the brightest point is always drawn when thinning.
    for (let index = trailLength - 1; index >= 0; index -= trailStride) {
      const point = projectile.trail[index];
      const t = (index + 1) / trailLength;
      const size = projectile.radius * projectileScale * (0.5 + t * 1.1);
      ctx.globalAlpha = t * 0.45;
      ctx.drawImage(trailGlow, point.x - size, point.y - size, size * 2, size * 2);
    }
    ctx.restore();
    ctx.save();
    ctx.translate(projectile.x, projectile.y);
    ctx.rotate(Math.atan2(projectile.vy, projectile.vx) + (projectile.weapon === "dreidel" ? projectile.age * 18 : 0));
    if (projectile.kind === "seed") {
      ctx.fillStyle = "#2a1a14";
      ctx.strokeStyle = "#ffffffaa";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(0, 0, projectile.radius, projectile.radius * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      const size = projectile.radius * 2 * projectileScale * EMOJI_SPRITE_SCALE;
      ctx.drawImage(emojiSprite(projectile.emoji), -size / 2, -size / 2, size, size);
    }
    ctx.restore();
    const hitRadius = projectile.radius * projectileScale;
    const broken = gameField.strike(projectile.x, projectile.y, hitRadius, projectile.vx, projectile.vy);
    if (broken) {
      effects.debris(broken.x, broken.y, 12, 110);
      effects.sparks(broken.x, broken.y, 8, "#ffd27a", 200);
      effects.addShake(2.5);
    }
    const directTarget = stars.find((star) => {
      if (!star.alive || projectile.ignore.has(star)) return false;
      const { x, y } = starPosition(star, width, height);
      return Math.hypot(projectile.x - x, projectile.y - y) < star.radius * depthScale(star.depth) + hitRadius;
    });
    const intercepted = directTarget ? -1 : missiles.findIndex((missile) =>
      !missile.returning && Math.hypot(projectile.x - missile.x, projectile.y - missile.y) < hitRadius + missile.radius + 4,
    );
    const hit = Boolean(directTarget) || intercepted !== -1;
    if (intercepted !== -1 && missiles[intercepted].look && bossFight?.star.alive) {
      // A boss's small shot is knocked back at the boss instead of destroyed.
      const missile = missiles[intercepted];
      missile.returning = true;
      play("parry", { pitch: 1.3, volume: 0.6 });
      effects.text(missile.x, missile.y - 20, "בחזרה!", "#9fe8ff", 20);
    } else if (intercepted !== -1) {
      const [missile] = missiles.splice(intercepted, 1);
      play("intercept");
      effects.text(missile.x, missile.y - 20, "יירוט!", "#9fe8ff", 22);
      showToast("יירוט מוצלח! ✨");
    }
    if (hit) landHit(projectile, directTarget, width, height, anchor);
    else if (projectile.popAtEnd && (projectile.life <= 0 || projectile.y > groundTop)) {
      resolveImpact(projectile, undefined, width, height);
      projectile.dead = true;
    }
    if (projectile.returning && !projectile.dead && Math.hypot(projectile.x - anchor.x, projectile.y - anchor.y) < 30) projectile.dead = true;
    const outOfPlay = projectile.life <= 0 || projectile.x < -30 || projectile.x > width + 30 || projectile.y < -30 || projectile.y > height + 30
      || (projectile.gravity > 0 && projectile.y > groundTop + 6);
    if (!hit && !outOfPlay && !projectile.dead && projectile.kind === "main") {
      for (const star of stars) {
        if (!star.alive) continue;
        const { x, y } = starPosition(star, width, height);
        const inside = Math.hypot(projectile.x - x, projectile.y - y) < star.radius * depthScale(star.depth) + GRAZE_RING;
        if (inside) projectile.grazed.add(star);
        else if (projectile.grazed.delete(star)) nearMiss(star);
      }
    }
    if (!projectile.dead && outOfPlay) {
      projectile.dead = true;
      if (projectile.kind === "main" && !projectile.landed && !clearing) {
        astronaut.feel("sad", 1.1);
        play("miss");
      }
    }
  }
  projectiles = projectiles.filter((projectile) => !projectile.dead);

  const rocks = asteroidSprites();
  meteors = meteors.filter((meteor) => {
    meteor.x += meteor.vx * dt;
    meteor.y += meteor.vy * dt;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const glow = meteor.size * 1.6;
    ctx.globalAlpha = 0.7;
    ctx.drawImage(glowSprite("#ff8a4c"), meteor.x - glow, meteor.y - glow * 1.6, glow * 2, glow * 2.4);
    ctx.restore();
    ctx.save();
    ctx.translate(meteor.x, meteor.y);
    ctx.rotate(now / 300);
    ctx.drawImage(rocks[meteor.sprite % rocks.length], -meteor.size / 2, -meteor.size / 2, meteor.size, meteor.size);
    ctx.restore();
    if (dt > 0 && Math.random() < 0.6) effects.trail(meteor.x, meteor.y, "embers", ["#ffd27a", "#ff5a1f"], meteor.vx, meteor.vy);
    const struck = stars.find((star) => {
      if (!star.alive) return false;
      const position = starPosition(star, width, height);
      return Math.hypot(position.x - meteor.x, position.y - meteor.y) < star.radius * depthScale(star.depth) + meteor.size * 0.5;
    });
    if (struck) {
      const position = starPosition(struck, width, height);
      effects.explosion(meteor.x, meteor.y, 26);
      play("meteor", { pitch: 1.3, volume: 0.6 });
      const tally = newTally();
      hurtStar(struck, level * 2, EVENT_SHOT, tally, position);
      settleTally(tally);
      return false;
    }
    if (meteor.y > groundTop) {
      effects.debris(meteor.x, groundTop, 8, 80);
      return false;
    }
    return true;
  });

  if (!clearing && stars.every((star) => !star.alive || star.golden)) {
    clearing = true;
    slingshotDrag = null;
    projectiles = [];
    missiles = [];
    bigAttack = null;
    jumpTime = null;
    meteors = [];
    tracks = [];
    meteorTime = 0;
    for (const star of stars) {
      if (!star.alive) continue;
      // A golden star never blocks the level; it flies away.
      star.alive = false;
      const position = starPosition(star, width, height);
      effects.sparks(position.x, position.y, 18, "#ffd34d", 220);
    }
    play("clear");
  }

  for (let i = missiles.length - 1; i >= 0; i -= 1) {
    const missile = missiles[i];
    const boss = bossFight?.star;
    if (missile.returning) {
      if (!boss?.alive) {
        missiles.splice(i, 1);
        continue;
      }
      const target = starPosition(boss, width, height);
      const dx = target.x - missile.x;
      const dy = target.y - missile.y;
      const distance = Math.hypot(dx, dy) || 1;
      missile.vx = (dx / distance) * 420;
      missile.vy = (dy / distance) * 420;
    }
    missile.x += missile.vx * dt;
    missile.y += missile.vy * dt;
    const missileScale = depthScale(depthAtY(missile.y, height));
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const glow = 16 * missileScale;
    ctx.drawImage(glowSprite(missile.returning ? "#7af2d1" : "#ff704f"), missile.x - glow, missile.y - glow, glow * 2, glow * 2);
    ctx.restore();
    ctx.save();
    ctx.translate(missile.x, missile.y);
    if (missile.look) {
      ctx.rotate(now / 160);
      const size = Math.round(20 * missileScale) * EMOJI_SPRITE_SCALE;
      ctx.drawImage(emojiSprite(missile.look), -size / 2, -size / 2, size, size);
      ctx.restore();
    } else {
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
    }
    if (missile.returning && boss) {
      const position = starPosition(boss, width, height);
      if (Math.hypot(missile.x - position.x, missile.y - position.y) < boss.radius * depthScale(boss.depth) + missile.radius) {
        missiles.splice(i, 1);
        const tally = newTally();
        effects.explosion(missile.x, missile.y, 28);
        play("crumble", { pitch: 0.8 });
        hurtStar(boss, boss.maxHp * 0.04, EVENT_SHOT, tally, position, true, true);
        settleTally(tally);
      }
    } else if (Math.hypot(missile.x - anchor.x, missile.y - anchor.y) < missile.radius + 13) {
      missiles.splice(i, 1);
      const damage = missile.look ? bossShotDamage() : 1 + Math.floor(Math.random() * 10);
      hurtPlayer(damage, missile.x, missile.y, `פגיעה! הרוגטקה איבדה ${damage} חיים`);
    }
  }

  if (bossFight && !clearing) updateBossFight(dt, width, height, anchor);
  if (bigAttack) {
    const scale = depthScale(depthAtY(bigAttack.y, height));
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const glow = 40 * scale;
    ctx.drawImage(glowSprite(bigAttack.returnRatio ? "#7af2d1" : "#ff5a3c"), bigAttack.x - glow, bigAttack.y - glow, glow * 2, glow * 2);
    ctx.restore();
    drawBigAttack(ctx, bigAttack.look, bigAttack.x, bigAttack.y, 22 * scale, now / 1000);
  }

  const heroX = heroXFor(anchor.x, width);
  jumpHeight += ((jumpTime !== null ? 38 : 0) - jumpHeight) * Math.min(1, (dt || 0.016) * 14);
  if (jumpTime !== null) jumpTime += dt;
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
  const feetY = groundTop + 16 - jumpHeight;
  if (attackIncoming() && jumpTime === null) {
    // Pulsing ring marks the astronaut as the parry tap target.
    ctx.save();
    ctx.strokeStyle = "#7af2d1";
    ctx.globalAlpha = 0.5 + Math.sin(now / 110) * 0.35;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(heroX, feetY - 42, 30 + Math.sin(now / 110) * 3, 50, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  astronaut.draw(ctx, heroX, feetY, Boolean(slingshotDrag), bigAttack ? bigAttack.x : lookX, bigAttack ? bigAttack.y : lookY);
  if (jumpTime !== null) drawParryMeter(ctx, heroX - 40, feetY - 6);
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
  if (bossFight) drawBossOverlay(ctx, width);
  jumpButton?.classList.toggle("active", attackIncoming());
  jumpButton?.classList.toggle("striking", jumpTime !== null);

  if (clearing) {
    if (!bursts.length && !effects.busy && slowmo <= 0) finishLevel("clear");
    return;
  }
  if (health <= 0) {
    finishLevel("destroyed");
    return;
  }
  if (stageElapsed >= stageLimit()) {
    if (bossFight) bossFlees(width, height);
    else finishLevel("timeout");
  }
}

/** The 120 s bonus timer ran out: the boss escapes, the level still advances, no trophy. */
function bossFlees(width: number, height: number): void {
  // A boss killed on the last frame counts as a win, not a flee.
  if (!bossFight || bossFight.fled || !bossFight.star.alive) return;
  bossFight.fled = true;
  const boss = bossFight.star;
  boss.alive = false;
  const position = starPosition(boss, width, height);
  effects.sparks(position.x, position.y, 30, BOSSES[bossFight.id].body[0], 260);
  showToast("הבוס ברח! 💨");
}

function updateBossFight(dt: number, width: number, height: number, anchor: { x: number; y: number }): void {
  const fight = bossFight!;
  const boss = fight.star;
  fight.intro = Math.max(0, fight.intro - dt);
  if (!boss.alive) return;
  const origin = starPosition(boss, width, height);
  fight.smallTimer -= dt;
  if (fight.smallTimer <= 0) {
    fight.smallTimer = smallShotInterval(fight.tier);
    const speed = 125 * (1 + 0.08 * fight.tier);
    const spread = (Math.random() - 0.5) * 0.25;
    const angle = Math.atan2(anchor.y - origin.y, anchor.x - origin.x) + spread;
    missiles.push({ x: origin.x, y: origin.y + boss.radius * 0.6, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, radius: 9, look: BOSSES[fight.id].small, returning: false });
    play("bossThrow");
  }
  if (bigAttack) {
    bigAttack.age += dt;
    if (bigAttack.returnRatio) {
      const p = Math.min(1, bigAttack.age / 0.45);
      bigAttack.x = bigAttack.fromX + (origin.x - bigAttack.fromX) * p;
      bigAttack.y = bigAttack.fromY + (origin.y - bigAttack.fromY) * p;
      if (p >= 1) {
        const ratio = bigAttack.returnRatio;
        bigAttack = null;
        const tally = newTally();
        effects.explosion(origin.x, origin.y, boss.radius * 1.4, "#ffd35c");
        play(ratio > 0.2 ? "doubleBoom" : "boom");
        juice(ratio > 0.2 ? 4 : 3);
        hurtStar(boss, boss.maxHp * ratio, EVENT_SHOT, tally, origin, true, true);
        settleTally(tally);
      }
      return;
    }
    const p = Math.min(1, bigAttack.age / bigAttack.travel);
    bigAttack.x = bigAttack.fromX + (anchor.x - bigAttack.fromX) * p;
    bigAttack.y = bigAttack.fromY + (anchor.y - bigAttack.fromY) * p;
    if (p >= 1) bigAttackHits();
    return;
  }
  if (fight.telegraph > 0) {
    fight.telegraph -= dt;
    setMood(boss, "charging", 0.2);
    if (fight.telegraph <= 0) {
      fight.telegraph = 0;
      bigAttack = {
        look: BOSSES[fight.id].big,
        x: origin.x,
        y: origin.y,
        fromX: origin.x,
        fromY: origin.y,
        age: 0,
        travel: Math.max(1.8, 3 - 0.2 * fight.tier),
        returnRatio: 0,
      };
      play("bossBig");
    }
    return;
  }
  fight.bigTimer -= dt;
  if (fight.bigTimer <= 0) {
    fight.bigTimer = bigAttackInterval(fight.tier);
    fight.telegraph = 1;
    showToast(`${BOSSES[fight.id].name} ${BOSSES[fight.id].verbs.prepares} מתקפה גדולה! ⚠️`);
  }
}

function drawParryMeter(ctx: CanvasRenderingContext2D, x: number, bottom: number): void {
  const height = 96;
  const width = 16;
  const top = bottom - height;
  const threshold = parryThreshold();
  const value = meterValue();
  ctx.save();
  ctx.fillStyle = "#0d0a1fd0";
  ctx.strokeStyle = "#ffffffcc";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - width / 2, top, width, height, 7);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#3fd6a4";
  ctx.fillRect(x - width / 2 + 2, top + 2, width - 4, (1 - threshold) * (height - 4));
  ctx.fillStyle = "#ffd35c";
  ctx.fillRect(x - width / 2 + 2, top + 2, width - 4, 0.02 * (height - 4));
  const markerY = bottom - 2 - value * (height - 4);
  ctx.fillStyle = value >= threshold ? "#b8ffe6" : "#ff789c";
  ctx.beginPath();
  ctx.moveTo(x - width / 2 - 8, markerY - 6);
  ctx.lineTo(x - width / 2 - 1, markerY);
  ctx.lineTo(x - width / 2 - 8, markerY + 6);
  ctx.fill();
  ctx.fillRect(x - width / 2, markerY - 2, width, 4);
  ctx.restore();
}

/** Full-width boss HP bar with its Hebrew name, plus the bonus-level intro banner. */
function drawBossOverlay(ctx: CanvasRenderingContext2D, width: number): void {
  const fight = bossFight!;
  const boss = fight.star;
  const bossInfo = BOSSES[fight.id];
  const ratio = Math.max(0, boss.hp / boss.maxHp);
  const barX = 12;
  const barY = 12;
  const barWidth = width - 24;
  ctx.save();
  ctx.fillStyle = "#0d0a1fcc";
  ctx.beginPath();
  ctx.roundRect(barX - 2, barY - 2, barWidth + 4, 22, 10);
  ctx.fill();
  if (ratio > 0) {
    const fill = ctx.createLinearGradient(barX, 0, barX + barWidth, 0);
    fill.addColorStop(0, "#ff4f7f");
    fill.addColorStop(1, "#ffd35c");
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(barX + barWidth * (1 - ratio), barY, barWidth * ratio, 18, 8);
    ctx.fill();
  }
  ctx.font = `14px ${CANVAS_FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#140c24";
  ctx.direction = "rtl";
  const label = `${bossInfo.emoji} ${bossInfo.name}${fight.rank ? ` ${"⭐".repeat(fight.rank)}` : ""} · ${boss.hp} ❤`;
  ctx.strokeText(label, width / 2, barY + 9);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(label, width / 2, barY + 9);
  if (fight.intro > 0) {
    const alpha = Math.min(1, fight.intro / 0.5, (2.6 - fight.intro) / 0.3 + 0.001);
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.font = `30px ${CANVAS_FONT}`;
    ctx.lineWidth = 6;
    ctx.strokeText("שלב בונוס!", width / 2, 78);
    ctx.fillStyle = "#ffd35c";
    ctx.fillText("שלב בונוס!", width / 2, 78);
    ctx.font = `22px ${CANVAS_FONT}`;
    ctx.strokeText(`${bossInfo.name} ${bossInfo.emoji}`, width / 2, 112);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(`${bossInfo.name} ${bossInfo.emoji}`, width / 2, 112);
  }
  ctx.restore();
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
    const timeLeft = Math.max(0, Math.floor(stageLimit() - stageElapsed));
    const accuracy = shotsFired ? accuracyHits / shotsFired : 0;
    score += timeLeft * 10 * level;
    score += Math.floor(accuracy * 50 * level);
    if (!damageTaken) score += level * 100;
    if (bossFight && !bossFight.fled) {
      const power = BOSSES[bossFight.id].power;
      // At the charge cap a win pays coins instead.
      const bonus = addCharge(meta, power) ? 0 : level * 20;
      coins += bonus;
      lastTrophy = { power, coins: bonus };
    }
    grantDailyGift(meta, localDate());
    saveMeta(meta);
    level += 1;
    persistRun();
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

/** Writes the run checkpoint (the level after the last clear) with the current wallet and arsenal. */
function persistRun(): void {
  const save: SavedGame = { name: playerName, level, score, coins, health, owned, upgrades, activeWeapon };
  localStorage.setItem(STORAGE.save, JSON.stringify(save));
}

function trophyHtml(): string {
  if (!lastTrophy) return "";
  const power = POWERS[lastTrophy.power];
  const detail = lastTrophy.coins
    ? `המלאי מלא, אז קיבלתם ${lastTrophy.coins} מטבעות במקום 🪙`
    : `קיבלתם ${power.emoji} ${power.name} · יש לכם ${meta.charges[lastTrophy.power] ?? 0}`;
  return `<div class="trophy-win">🏆 ${detail}</div>`;
}

function giftHtml(): string {
  if (!meta.giftReady && !giftResult) return "";
  const today = giftDayIndex(meta.giftStreak);
  const calendar = GIFT_DAYS.map((day, index) => {
    const number = index + 1;
    const state = number < today || (number === today && giftResult) ? "done" : number === today ? "today" : "";
    return `<div class="gift-day ${state}"><small>יום ${number}</small><span>${number < today || (number === today && giftResult) ? "✅" : day.emoji}</span><small>${day.label}</small></div>`;
  }).join("");
  const top = giftResult
    ? `<div class="gift-reward">🎉 ${escapeHtml(giftResult.text)}</div>`
    : `<button class="gift-box" data-action="gift" aria-label="פתיחת המתנה היומית">🎁</button><div class="gift-call">מתנה יומית! הקישו לפתיחה</div>`;
  return `<div class="gift">${top}<div class="gift-streak">🔥 רצף: ${meta.giftStreak} ${meta.giftStreak === 1 ? "יום" : "ימים"}</div><div class="gift-calendar">${calendar}</div></div>`;
}

function openGift(): void {
  if (!meta.giftReady || stageResult !== "clear" || currentScreen !== "summary") return;
  const day = giftDayIndex(meta.giftStreak);
  const clearedLevel = level - 1;
  const plan = planGift(day, clearedLevel, health);
  const parts: string[] = [];
  if (plan.kind === "coins") {
    coins += plan.coins;
    parts.push(`${plan.coins} מטבעות 🪙`);
  } else if (plan.kind === "heal") {
    health = 100;
    parts.push("חיים מלאים ❤️");
  } else {
    // Holiday weapons are never upgraded; the rock gets the gift instead.
    const id: WeaponId = isShopWeapon(activeWeapon) ? activeWeapon : "rock";
    upgrades[id] = (upgrades[id] ?? 0) + 1;
    parts.push(`שדרוג חינם ל${getWeapon(id).name} ⬆️`);
  }
  if (giftHasPower(day)) {
    const power = randomOpenPower(meta);
    if (power && addCharge(meta, power)) parts.push(`${POWERS[power].emoji} ${POWERS[power].name}`);
    else {
      const bonus = clearedLevel * 20;
      coins += bonus;
      parts.push(`${bonus} מטבעות בונוס 🪙`);
    }
  }
  meta.giftReady = false;
  saveMeta(meta);
  persistRun();
  giftResult = { text: parts.join(" + ") };
  play("gift");
  vibrate(30);
  renderSummary();
  showToast(`🎁 קיבלתם: ${giftResult.text}`);
}

function renderSummary(): void {
  const cleared = stageResult === "clear";
  const completedLevel = cleared ? level - 1 : level;
  const elapsed = Math.min(stageLimit(), Math.floor(stageElapsed));
  const bossTitle = bossFight ? (bossFight.fled ? "הבוס ברח! 💨 ממשיכים הלאה" : `ניצחתם את ${BOSSES[bossFight.id].name}! 🏆`) : "";
  const resultTitle = cleared ? bossTitle || "איזה יופי! שלב הושלם 🎉" : stageResult === "timeout" ? "הזמן נגמר! ⏱️" : "הרוגטקה נשברה 💥";
  const shop = WEAPONS.map((weapon) => {
    const unlocked = owned.includes(weapon.id);
    const upgradeCount = upgrades[weapon.id] ?? 0;
    const { direct, radius, peak } = impactStats(weapon, upgradeCount);
    const cost = upgradeCost(weapon.id);
    const upgradeButton = unlocked
      ? `<button class="buy" data-action="upgrade" data-id="${weapon.id}" ${coins < cost ? "disabled" : ""}>שדרוג ${cost}🪙</button>`
      : `<button class="buy" data-action="buy" data-id="${weapon.id}" ${coins < weapon.price ? "disabled" : ""}>${weapon.price}🪙</button>`;
    return `<div class="shop-item"><span class="shop-icon">${weapon.emoji}</span><span class="shop-desc">${weapon.name}<small>נזק ${direct}${unlocked ? ` · שדרוגים ${upgradeCount}` : ""}<br>נזק היקפי עד ${Math.round(peak)} · רדיוס ${radius}</small></span><span class="shop-actions"><button class="buy preview-btn" data-action="preview" data-id="${weapon.id}" aria-label="הדגמה של ${weapon.name}">הדגמה</button>${weapon.id === "rock" ? `<button class="buy" data-action="upgrade" data-id="rock" ${coins < cost ? "disabled" : ""}>${cost}🪙</button>` : upgradeButton}</span></div>`;
  }).join("");

  shell(`
    <div class="panel">
      <div class="summary-title">${resultTitle}</div>
      <p class="copy">אסטרונאוט ${escapeHtml(playerName)} · שלב ${completedLevel} · ${elapsed} שניות</p>
      ${cleared ? trophyHtml() + giftHtml() : ""}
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
  const powerButton = target.closest<HTMLButtonElement>("[data-power]");
  if (powerButton) {
    const id = powerButton.dataset.power;
    if (POWER_IDS.includes(id as PowerId)) firePower(id as PowerId);
    return;
  }
  if (weaponButton && canUse(weaponButton.dataset.weapon as WeaponId)) {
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
  else if (action === "preview") openPreview(getWeapon(actionButton.dataset.id as WeaponId), CANVAS_FONT);
  else if (action === "mute") {
    setMuted(!isMuted());
    actionButton.textContent = muteLabel();
    actionButton.setAttribute("aria-pressed", String(isMuted()));
    if (!isMuted()) play("toggle");
  }
  else if (action === "save") saveProgress();
  // Pointer presses are handled on pointerdown for timing; a click with detail 0 is a keyboard press.
  else if (action === "jump" && (event as MouseEvent).detail === 0) jumpOrStrike();
  else if (action === "gift") openGift();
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
  canvasSizeCache = null;
  drawBackground(dt);
  if (currentScreen === "game" && now - lastRenderAt > 180) {
    renderHud();
    lastRenderAt = now;
  }
  if (currentScreen === "game") drawGame(dt);
  requestAnimationFrame(frame);
}

const INTERACTIVE_UI = "button, input, a, label, select, textarea, #game-canvas, .hud, .weapon-bar, .preview-overlay";

// Browsers only allow audio to start after a user gesture.
window.addEventListener("pointerdown", unlockAudio, { capture: true, passive: true });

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
    navigator.serviceWorker.register("./sw.js").catch((error: unknown) => {
      console.error("Service worker registration failed", error);
    });
  });
}

renderMenu();
requestAnimationFrame(frame);
