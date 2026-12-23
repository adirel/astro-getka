import type { HolidayId } from "./holidays";

export type ShopWeaponId =
  | "rock" | "chicken" | "watermelon" | "fridge" | "car" | "duck"
  | "arrow" | "arrowPlus" | "patriot" | "flipflop" | "lightning";
export type HolidayWeaponId = "dreidel" | "gragger" | "bonfire";
export type WeaponId = ShopWeaponId | HolidayWeaponId;

export interface Weapon {
  id: WeaponId;
  name: string;
  emoji: string;
  damage: number;
  price: number;
  blastRadius: number;
  blastRatio: number;
  /** Holiday weapons are free during their window and never owned or saved. */
  holiday?: HolidayId;
}

export type SoundName =
  | "tok" | "crumble" | "squawk" | "bawk" | "hum" | "crack" | "rev" | "crash"
  | "whoosh" | "boom" | "beeps" | "ping" | "siren" | "doubleBoom" | "swish" | "shlak"
  | "plop" | "splat" | "squeak" | "squeakPop" | "zap" | "thunder" | "spin" | "ding"
  | "rattle" | "rattleBlast" | "crackle" | "fireWhoosh"
  | "creak" | "kill" | "combo" | "shatter" | "intercept" | "plate" | "coin" | "meteor"
  | "golden" | "clear" | "miss" | "toggle"
  | "jump" | "parry" | "perfect" | "bossIntro" | "bossThrow" | "bossBig" | "gift" | "power";
export type TrailKind = "dust" | "feathers" | "frost" | "exhaust" | "smoke" | "sparkle" | "rainbow" | "seeds" | "bubbles" | "electric" | "embers" | "confetti";
export type BurstShape = "ring" | "starburst" | "cross" | "spiral";
export type DebrisShape = "pebble" | "feather" | "cube" | "bolt" | "seed";
export type SpecialId =
  | "pebbles" | "egg" | "freeze" | "skid" | "shockwave" | "homing" | "intercept" | "boomerang"
  | "seeds" | "bounce" | "chain" | "dreidel" | "gragger" | "bonfire";

export interface WeaponStyle {
  launch: SoundName;
  impact: SoundName;
  trail: TrailKind;
  burst: BurstShape;
  debris: DebrisShape;
  /** Hebrew comic-book sound word shown on impact. */
  word: string;
  palette: [string, string];
  tier: 1 | 2 | 3 | 4;
  special: SpecialId;
  /** A tap during flight can trigger this special early. */
  tap?: boolean;
}

/** Shop weapons, cheapest first. The original eight keep their stats. */
export const WEAPONS: Weapon[] = [
  { id: "rock", name: "אבן", emoji: "🪨", damage: 3, price: 0, blastRadius: 28, blastRatio: .25 },
  { id: "chicken", name: "תרנגול", emoji: "🐓", damage: 10, price: 30, blastRadius: 38, blastRatio: .30 },
  { id: "watermelon", name: "אבטיח", emoji: "🍉", damage: 8, price: 60, blastRadius: 42, blastRatio: .30 },
  { id: "fridge", name: "מקרר", emoji: "🧊", damage: 20, price: 150, blastRadius: 48, blastRatio: .34 },
  { id: "car", name: "אוטו", emoji: "🚗", damage: 30, price: 400, blastRadius: 58, blastRatio: .38 },
  { id: "duck", name: "ברווז גומי", emoji: "🦆", damage: 45, price: 600, blastRadius: 50, blastRatio: .36 },
  { id: "arrow", name: "טיל חץ", emoji: "🚀", damage: 100, price: 1500, blastRadius: 70, blastRatio: .40 },
  { id: "arrowPlus", name: "חץ משודרג", emoji: "🛰️", damage: 150, price: 3000, blastRadius: 82, blastRatio: .44 },
  { id: "patriot", name: "פטריוט", emoji: "💥", damage: 200, price: 5000, blastRadius: 94, blastRatio: .48 },
  { id: "flipflop", name: "כפכף", emoji: "🩴", damage: 300, price: 8000, blastRadius: 108, blastRatio: .50 },
  { id: "lightning", name: "ברק", emoji: "⚡", damage: 220, price: 9000, blastRadius: 90, blastRatio: .46 },
];

export const HOLIDAY_WEAPONS: Weapon[] = [
  { id: "dreidel", name: "סביבון", emoji: "🌀", damage: 25, price: 0, blastRadius: 55, blastRatio: .35, holiday: "hanukkah" },
  { id: "gragger", name: "רעשן", emoji: "📢", damage: 25, price: 0, blastRadius: 55, blastRatio: .35, holiday: "purim" },
  { id: "bonfire", name: "מדורה", emoji: "🔥", damage: 25, price: 0, blastRadius: 55, blastRatio: .35, holiday: "lagbaomer" },
];

export const WEAPON_STYLE: Record<WeaponId, WeaponStyle> = {
  rock: { launch: "tok", impact: "crumble", trail: "dust", burst: "cross", debris: "pebble", word: "טראח!", palette: ["#d8cbb8", "#8a7d6c"], tier: 1, special: "pebbles", tap: true },
  chicken: { launch: "squawk", impact: "bawk", trail: "feathers", burst: "starburst", debris: "feather", word: "קוקוריקו!", palette: ["#fff4d6", "#ff5a3c"], tier: 1, special: "egg", tap: true },
  watermelon: { launch: "plop", impact: "splat", trail: "seeds", burst: "spiral", debris: "seed", word: "שפריץ!", palette: ["#ff5d73", "#5fd068"], tier: 1, special: "seeds", tap: true },
  fridge: { launch: "hum", impact: "crack", trail: "frost", burst: "ring", debris: "cube", word: "קרררח!", palette: ["#dff7ff", "#5ac8ff"], tier: 2, special: "freeze" },
  car: { launch: "rev", impact: "crash", trail: "exhaust", burst: "cross", debris: "bolt", word: "טראח!", palette: ["#ffd25a", "#ff4b3e"], tier: 2, special: "skid" },
  duck: { launch: "squeak", impact: "squeakPop", trail: "bubbles", burst: "ring", debris: "feather", word: "גע־גע!", palette: ["#fff07a", "#ff9b2f"], tier: 2, special: "bounce" },
  arrow: { launch: "whoosh", impact: "boom", trail: "smoke", burst: "starburst", debris: "bolt", word: "בום!", palette: ["#ffe2a8", "#ff6a2a"], tier: 3, special: "shockwave" },
  arrowPlus: { launch: "beeps", impact: "ping", trail: "sparkle", burst: "spiral", debris: "bolt", word: "פיו!", palette: ["#c6f2ff", "#9a7bff"], tier: 3, special: "homing", tap: true },
  patriot: { launch: "siren", impact: "doubleBoom", trail: "exhaust", burst: "ring", debris: "bolt", word: "בום־בום!", palette: ["#fff2c4", "#ff3d5a"], tier: 4, special: "intercept" },
  flipflop: { launch: "swish", impact: "shlak", trail: "rainbow", burst: "starburst", debris: "cube", word: "שלאק!", palette: ["#ff6cae", "#4fd2ff"], tier: 4, special: "boomerang" },
  lightning: { launch: "zap", impact: "thunder", trail: "electric", burst: "cross", debris: "bolt", word: "זזזאפ!", palette: ["#f6f9ff", "#7ab8ff"], tier: 4, special: "chain" },
  dreidel: { launch: "spin", impact: "ding", trail: "confetti", burst: "spiral", debris: "cube", word: "נס גדול!", palette: ["#7ab8ff", "#ffd35c"], tier: 2, special: "dreidel" },
  gragger: { launch: "rattle", impact: "rattleBlast", trail: "confetti", burst: "ring", debris: "cube", word: "רעש־רעש!", palette: ["#ff6cae", "#ffd35c"], tier: 2, special: "gragger" },
  bonfire: { launch: "crackle", impact: "fireWhoosh", trail: "embers", burst: "starburst", debris: "seed", word: "אש!", palette: ["#ffd27a", "#ff5a1f"], tier: 2, special: "bonfire" },
};

const SHOP_IDS = new Set<string>(WEAPONS.map((weapon) => weapon.id));

export function isShopWeapon(id: unknown): id is ShopWeaponId {
  return typeof id === "string" && SHOP_IDS.has(id);
}

export function getWeapon(id: WeaponId): Weapon {
  return WEAPONS.find((weapon) => weapon.id === id) ?? HOLIDAY_WEAPONS.find((weapon) => weapon.id === id) ?? WEAPONS[0];
}
