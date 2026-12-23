import { POWER_IDS, isPowerId } from "./bosses";
import type { PowerId } from "./bosses";

const META_KEY = "astro-getka.meta.v1";
export const CHARGE_CAP = 3;

/** Progress kept across runs; separate from the run save so old saves stay untouched. */
export interface Meta {
  lastGiftDate: string;
  giftStreak: number;
  giftReady: boolean;
  charges: Partial<Record<PowerId, number>>;
}

export interface GiftDay {
  emoji: string;
  label: string;
}

/** The 7-day streak calendar, indexed by `giftDayIndex`. */
export const GIFT_DAYS: GiftDay[] = [
  { emoji: "🪙", label: "מטבעות" },
  { emoji: "💰", label: "שק מטבעות" },
  { emoji: "❤️", label: "חיים מלאים" },
  { emoji: "💎", label: "אוצר" },
  { emoji: "⬆️", label: "שדרוג חינם" },
  { emoji: "👑", label: "מטמון" },
  { emoji: "🎁", label: "קופסת הפתעה" },
];

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function defaults(): Meta {
  return { lastGiftDate: "", giftStreak: 0, giftReady: false, charges: {} };
}

export function loadMeta(): Meta {
  const meta = defaults();
  try {
    const raw = localStorage.getItem(META_KEY);
    if (!raw) return meta;
    const parsed = JSON.parse(raw) as Record<string, unknown> | null;
    if (!parsed || typeof parsed !== "object") return meta;
    if (typeof parsed.lastGiftDate === "string" && DATE_PATTERN.test(parsed.lastGiftDate)) meta.lastGiftDate = parsed.lastGiftDate;
    if (typeof parsed.giftStreak === "number" && Number.isFinite(parsed.giftStreak) && parsed.giftStreak > 0) meta.giftStreak = Math.floor(parsed.giftStreak);
    meta.giftReady = parsed.giftReady === true;
    if (parsed.charges && typeof parsed.charges === "object") {
      for (const [id, count] of Object.entries(parsed.charges as Record<string, unknown>)) {
        if (isPowerId(id) && typeof count === "number" && Number.isFinite(count) && count >= 1) meta.charges[id] = Math.min(CHARGE_CAP, Math.floor(count));
      }
    }
  } catch (error) {
    console.error(`Could not read saved game data from ${META_KEY}`, error);
    return defaults();
  }
  return meta;
}

export function saveMeta(meta: Meta): void {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(meta));
  } catch (error) {
    console.error(`Could not save ${META_KEY}`, error);
  }
}

/** Today's local calendar date as YYYY-MM-DD. */
export function localDate(date = new Date()): string {
  const pad = (value: number): string => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Whole calendar days from `from` to `to` (both YYYY-MM-DD). */
export function dayGap(from: string, to: string): number {
  const toUtc = (text: string): number => {
    const [year, month, day] = text.split("-").map(Number);
    return Date.UTC(year, month - 1, day);
  };
  return Math.round((toUtc(to) - toUtc(from)) / 86_400_000);
}

/** Grants today's gift on a level clear; never when the date did not move forward. */
export function grantDailyGift(meta: Meta, today: string): boolean {
  if (meta.lastGiftDate && today <= meta.lastGiftDate) return false;
  const gap = meta.lastGiftDate ? dayGap(meta.lastGiftDate, today) : 0;
  // One-day forgiveness: a gap of 1 or 2 days keeps the streak.
  meta.giftStreak = gap === 1 || gap === 2 ? meta.giftStreak + 1 : 1;
  meta.lastGiftDate = today;
  meta.giftReady = true;
  return true;
}

/** Calendar day 1..7 for a streak. */
export function giftDayIndex(streak: number): number {
  return ((Math.max(1, streak) - 1) % 7) + 1;
}

/** Adds one charge; returns false when the power is already at the cap. */
export function addCharge(meta: Meta, power: PowerId): boolean {
  const count = meta.charges[power] ?? 0;
  if (count >= CHARGE_CAP) return false;
  meta.charges[power] = count + 1;
  return true;
}

/** A random power that still has room, or null when every power is at the cap. */
export function randomOpenPower(meta: Meta): PowerId | null {
  const open = POWER_IDS.filter((id) => (meta.charges[id] ?? 0) < CHARGE_CAP);
  return open.length ? open[Math.floor(Math.random() * open.length)] : null;
}

export type GiftPlan =
  | { kind: "coins"; coins: number }
  | { kind: "heal" }
  | { kind: "upgrade" };

/** The main reward of a calendar day; `level` is the level just cleared. */
export function planGift(day: number, level: number, health: number): GiftPlan {
  switch (day) {
    case 1: return { kind: "coins", coins: Math.max(30, level * 15) };
    case 2: return { kind: "coins", coins: level * 25 };
    case 3: return health < 100 ? { kind: "heal" } : { kind: "coins", coins: level * 20 };
    case 4: return { kind: "coins", coins: level * 35 };
    case 5: return { kind: "upgrade" };
    case 6: return { kind: "coins", coins: level * 45 };
    default: return { kind: "coins", coins: level * 60 };
  }
}

/** Day 7 always adds a power charge; days 1–6 have a 10% chance. */
export function giftHasPower(day: number): boolean {
  return day === 7 || Math.random() < 0.1;
}
