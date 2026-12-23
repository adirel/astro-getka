import type { SoundName } from "./weapons";

export type BossId = "saturn" | "sun" | "jupiter" | "mars" | "blackHole" | "comet";
export type PowerId = "saturnRing" | "sunRay" | "jupiterStorm" | "marsRain" | "blackHoleBomb" | "atomBomb";
export type BigLook = "saw" | "ray" | "tornado" | "boulder" | "vortex" | "iceComet";

/** Present-tense verbs that agree with the boss name's Hebrew gender. */
export interface BossVerbs {
  arrives: string;
  prepares: string;
}

const MASC: BossVerbs = { arrives: "מגיע", prepares: "מכין" };
const FEM: BossVerbs = { arrives: "מגיעה", prepares: "מכינה" };

export interface Boss {
  name: string;
  verbs: BossVerbs;
  emoji: string;
  /** Light and dark body colors. */
  body: [string, string];
  ring: string | null;
  /** Emoji of the small thrown shot. */
  small: string;
  big: BigLook;
  /** Pull on player shots in px/s² (black hole only). */
  pull: number;
  power: PowerId;
}

export interface Power {
  name: string;
  emoji: string;
  color: string;
  /** Share of an ordinary star's max HP taken; bosses always take a fixed 20%. */
  ratio: number;
  word: string;
  sound: SoundName;
}

export const BOSSES: Record<BossId, Boss> = {
  saturn: { name: "שבתאי", verbs: MASC, emoji: "🪐", body: ["#f3d58a", "#b98a3c"], ring: "#e9c77a", small: "🪨", big: "saw", pull: 0, power: "saturnRing" },
  sun: { name: "השמש", verbs: FEM, emoji: "☀️", body: ["#fff2a0", "#ff8a1f"], ring: null, small: "🔥", big: "ray", pull: 0, power: "sunRay" },
  jupiter: { name: "צדק", verbs: MASC, emoji: "🌪️", body: ["#f1d2b0", "#b06a3e"], ring: null, small: "🧊", big: "tornado", pull: 0, power: "jupiterStorm" },
  mars: { name: "מאדים", verbs: MASC, emoji: "🔴", body: ["#ff9a72", "#b33a1f"], ring: null, small: "🔴", big: "boulder", pull: 0, power: "marsRain" },
  blackHole: { name: "חור שחור", verbs: MASC, emoji: "🕳️", body: ["#7a52b8", "#1a0b33"], ring: "#ffa64d", small: "⚫", big: "vortex", pull: 160, power: "blackHoleBomb" },
  comet: { name: "שביט", verbs: MASC, emoji: "☄️", body: ["#e6fbff", "#6cc4ff"], ring: null, small: "❄️", big: "iceComet", pull: 0, power: "atomBomb" },
};

/** Bonus-level order; it loops with a higher star rank. */
export const ROSTER: BossId[] = ["saturn", "sun", "jupiter", "mars", "blackHole", "comet"];

export const POWERS: Record<PowerId, Power> = {
  saturnRing: { name: "טבעת שבתאי", emoji: "🪐", color: "#e9c77a", ratio: 0.5, word: "ווווש!", sound: "swish" },
  sunRay: { name: "קרן שמש", emoji: "☀️", color: "#ffd35c", ratio: 0.5, word: "צלייה!", sound: "fireWhoosh" },
  jupiterStorm: { name: "סופת צדק", emoji: "🌪️", color: "#c8e6ff", ratio: 0.5, word: "סופה!", sound: "whoosh" },
  marsRain: { name: "גשם סלעים", emoji: "☄️", color: "#ff8a5c", ratio: 0.5, word: "בום־בום!", sound: "doubleBoom" },
  blackHoleBomb: { name: "פצצת חור שחור", emoji: "🕳️", color: "#b48cff", ratio: 0.5, word: "שלורפ!", sound: "thunder" },
  atomBomb: { name: "פצצת אטום", emoji: "☢️", color: "#9dff6a", ratio: 1, word: "קבום!", sound: "boom" },
};

export const POWER_IDS = Object.keys(POWERS) as PowerId[];

export function isPowerId(id: unknown): id is PowerId {
  return typeof id === "string" && id in POWERS;
}

/** Draws a boss planet centered at (x, y); `glow` 0..1 lights it up before a big attack. */
export function drawPlanet(ctx: CanvasRenderingContext2D, id: BossId, x: number, y: number, radius: number, phase: number, glow: number): void {
  const boss = BOSSES[id];
  ctx.save();
  ctx.translate(x, y);
  if (glow > 0) {
    const halo = ctx.createRadialGradient(0, 0, radius * 0.8, 0, 0, radius * 2.2);
    halo.addColorStop(0, `rgba(255,90,60,${0.55 * glow})`);
    halo.addColorStop(1, "rgba(255,90,60,0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  if (id === "sun") {
    ctx.save();
    ctx.rotate(phase * 0.4);
    ctx.fillStyle = "#ffb23688";
    for (let i = 0; i < 12; i += 1) {
      const angle = (i * Math.PI * 2) / 12;
      const reach = radius * (1.35 + Math.sin(phase * 3 + i) * 0.08);
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle - 0.16) * radius * 0.9, Math.sin(angle - 0.16) * radius * 0.9);
      ctx.lineTo(Math.cos(angle) * reach, Math.sin(angle) * reach);
      ctx.lineTo(Math.cos(angle + 0.16) * radius * 0.9, Math.sin(angle + 0.16) * radius * 0.9);
      ctx.fill();
    }
    ctx.restore();
  }
  if (id === "comet") {
    const tail = ctx.createLinearGradient(0, 0, radius * 3.2, -radius * 0.8);
    tail.addColorStop(0, "#bfeaffcc");
    tail.addColorStop(1, "#bfeaff00");
    ctx.fillStyle = tail;
    ctx.beginPath();
    ctx.moveTo(0, -radius * 0.9);
    ctx.quadraticCurveTo(radius * 2, -radius * (1.2 + Math.sin(phase * 2) * 0.1), radius * 3.4, -radius * 0.9);
    ctx.quadraticCurveTo(radius * 2, radius * 0.1, 0, radius * 0.9);
    ctx.fill();
  }
  const ringTilt = -0.28;
  if (boss.ring) drawRing(ctx, boss.ring, radius, ringTilt, true, id === "blackHole", phase);
  const body = ctx.createRadialGradient(-radius * 0.35, -radius * 0.4, radius * 0.1, 0, 0, radius);
  body.addColorStop(0, boss.body[0]);
  body.addColorStop(1, boss.body[1]);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.clip();
  if (id === "saturn" || id === "jupiter") {
    const bands = id === "jupiter" ? ["#c98a5c66", "#fff1dc55", "#a8583266", "#fff1dc44"] : ["#d9b06a55", "#fff4cf44"];
    bands.forEach((color, index) => {
      ctx.fillStyle = color;
      const bandY = -radius * 0.6 + index * radius * (1.2 / bands.length) + Math.sin(phase + index) * 2;
      ctx.fillRect(-radius, bandY, radius * 2, radius * 0.16);
    });
    if (id === "jupiter") {
      ctx.fillStyle = "#c2412ecc";
      ctx.beginPath();
      ctx.ellipse(radius * 0.35, radius * 0.45, radius * 0.24, radius * 0.13, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (id === "mars" || id === "comet") {
    ctx.fillStyle = id === "mars" ? "#7a241255" : "#8fc8ee66";
    for (const [cx, cy, r] of [[-0.45, 0.35, 0.16], [0.5, -0.3, 0.12], [0.2, 0.55, 0.1], [-0.15, -0.55, 0.09]]) {
      ctx.beginPath();
      ctx.arc(cx * radius, cy * radius, r * radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (id === "sun") {
    ctx.fillStyle = "#ffffff33";
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      ctx.arc(Math.cos(phase * 0.7 + i * 1.3) * radius * 0.55, Math.sin(phase * 0.5 + i * 2.1) * radius * 0.5, radius * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const shade = ctx.createLinearGradient(-radius, -radius, radius, radius);
  shade.addColorStop(0.45, "#00000000");
  shade.addColorStop(1, "#00000070");
  ctx.fillStyle = shade;
  ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
  ctx.restore();
  if (boss.ring) drawRing(ctx, boss.ring, radius, ringTilt, false, id === "blackHole", phase);
  ctx.restore();
}

function drawRing(ctx: CanvasRenderingContext2D, color: string, radius: number, tilt: number, back: boolean, swirl: boolean, phase: number): void {
  ctx.save();
  ctx.rotate(tilt);
  ctx.lineCap = "round";
  const [from, to] = back ? [Math.PI, Math.PI * 2] : [0, Math.PI];
  for (const [scale, width, alpha] of [[1.75, radius * 0.16, "cc"], [1.45, radius * 0.1, "88"]] as const) {
    ctx.strokeStyle = `${color}${alpha}`;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * scale, radius * scale * 0.3, 0, from, to);
    ctx.stroke();
  }
  if (swirl) {
    ctx.fillStyle = "#fff3d0";
    for (let i = 0; i < 4; i += 1) {
      const angle = phase * 2 + (i * Math.PI) / 2;
      if (Math.sin(angle) < 0 === back) {
        ctx.beginPath();
        ctx.arc(Math.cos(angle) * radius * 1.6, Math.sin(angle) * radius * 0.48, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

/** Draws a boss's big attack at (x, y); `age` drives spin and flicker. */
export function drawBigAttack(ctx: CanvasRenderingContext2D, look: BigLook, x: number, y: number, size: number, age: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = "round";
  if (look === "saw") {
    ctx.rotate(age * 12);
    ctx.fillStyle = "#e9c77a";
    ctx.beginPath();
    for (let i = 0; i < 24; i += 1) {
      const r = i % 2 === 0 ? size : size * 0.78;
      const angle = (i * Math.PI) / 12;
      if (i === 0) ctx.moveTo(Math.cos(angle) * r, Math.sin(angle) * r);
      else ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
    }
    ctx.closePath();
    ctx.arc(0, 0, size * 0.45, 0, Math.PI * 2, true);
    ctx.fill("evenodd");
    ctx.strokeStyle = "#7a5520";
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (look === "ray") {
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 1.4);
    glow.addColorStop(0, "#ffffff");
    glow.addColorStop(0.35, "#ffe15c");
    glow.addColorStop(1, "#ff8a1f00");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, size * 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(age * 6);
    ctx.strokeStyle = "#fff6c0";
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i += 1) {
      const angle = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * size * 0.5, Math.sin(angle) * size * 0.5);
      ctx.lineTo(Math.cos(angle) * size * 1.3, Math.sin(angle) * size * 1.3);
      ctx.stroke();
    }
  } else if (look === "tornado") {
    for (let i = 0; i < 6; i += 1) {
      const w = size * (1.1 - i * 0.15);
      const yy = -size + i * size * 0.38;
      ctx.strokeStyle = i % 2 ? "#cfe6ffcc" : "#8fa9c9cc";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(Math.sin(age * 9 + i) * size * 0.15, yy, w, w * 0.28, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (look === "boulder") {
    ctx.rotate(age * 3);
    const rock = ctx.createRadialGradient(-size * 0.3, -size * 0.3, size * 0.1, 0, 0, size);
    rock.addColorStop(0, "#e07a52");
    rock.addColorStop(1, "#6e2412");
    ctx.fillStyle = rock;
    ctx.beginPath();
    for (let i = 0; i < 9; i += 1) {
      const angle = (i * Math.PI * 2) / 9;
      const r = size * (0.85 + ((i * 37) % 5) * 0.04);
      if (i === 0) ctx.moveTo(Math.cos(angle) * r, Math.sin(angle) * r);
      else ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#4a160b88";
    ctx.beginPath();
    ctx.arc(size * 0.3, size * 0.1, size * 0.2, 0, Math.PI * 2);
    ctx.arc(-size * 0.25, size * 0.35, size * 0.14, 0, Math.PI * 2);
    ctx.fill();
  } else if (look === "vortex") {
    ctx.rotate(-age * 8);
    for (let i = 0; i < 3; i += 1) {
      ctx.strokeStyle = ["#b48cff", "#ffa64d", "#e6d6ff"][i];
      ctx.lineWidth = 4 - i;
      ctx.beginPath();
      for (let s = 0; s <= 40; s += 1) {
        const t = s / 40;
        const angle = t * Math.PI * 3 + (i * Math.PI * 2) / 3;
        const r = size * t;
        if (s === 0) ctx.moveTo(0, 0);
        else ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
      }
      ctx.stroke();
    }
    ctx.fillStyle = "#0b0418";
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.25, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const tail = ctx.createLinearGradient(0, 0, 0, -size * 2.6);
    tail.addColorStop(0, "#bfeaffcc");
    tail.addColorStop(1, "#bfeaff00");
    ctx.fillStyle = tail;
    ctx.beginPath();
    ctx.moveTo(-size * 0.8, 0);
    ctx.lineTo(0, -size * 2.6);
    ctx.lineTo(size * 0.8, 0);
    ctx.fill();
    ctx.rotate(age * 4);
    ctx.fillStyle = "#e6fbff";
    ctx.strokeStyle = "#6cc4ff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const angle = (i * Math.PI) / 3;
      if (i === 0) ctx.moveTo(Math.cos(angle) * size, Math.sin(angle) * size);
      else ctx.lineTo(Math.cos(angle) * size, Math.sin(angle) * size);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
