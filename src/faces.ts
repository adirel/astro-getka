import { withAlpha } from "./art";

export type StarMood = "neutral" | "happy" | "hurt" | "scared" | "charging" | "glance" | "frozen" | "dizzy";
export type Persona = "baby" | "normal" | "elder";
export type ThemeIdle = "shiver" | "sweat" | "giddy" | null;
/** What a face actually shows: a mood, or the theme's idle look. */
export type FaceLook = StarMood | "theme";

const PRIORITY: Record<FaceLook, number> = { frozen: 8, dizzy: 7, hurt: 6, charging: 5, scared: 4, glance: 3, happy: 2, theme: 1, neutral: 0 };
const MAX_COSMETIC_FACES = 3;
const INK = "#1d1233";
const ALWAYS_SHOWN: ReadonlySet<FaceLook> = new Set<FaceLook>(["hurt", "charging", "frozen", "dizzy"]);

export function moodPriority(look: FaceLook): number {
  return PRIORITY[look];
}

export function themeIdleFor(themeName: string): ThemeIdle {
  if (themeName === "ice") return "shiver";
  if (themeName === "lava") return "sweat";
  if (themeName === "candy") return "giddy";
  return null;
}

export function blinkLength(persona: Persona): number {
  return persona === "elder" ? 0.34 : 0.14;
}

/** Hurt, charging, frozen and dizzy always show; other non-neutral looks are capped, highest priority first. */
export function visibleMoods(wanted: FaceLook[]): FaceLook[] {
  const shown: FaceLook[] = wanted.map((look) => (ALWAYS_SHOWN.has(look) ? look : "neutral"));
  wanted
    .map((look, index) => ({ look, index }))
    .filter(({ look }) => look !== "neutral" && !ALWAYS_SHOWN.has(look))
    .sort((a, b) => PRIORITY[b.look] - PRIORITY[a.look])
    .slice(0, MAX_COSMETIC_FACES)
    .forEach(({ look, index }) => { shown[index] = look; });
  return shown;
}

export interface FaceOptions {
  /** On-screen star radius; the face is drawn around the current origin. */
  radius: number;
  look: FaceLook;
  persona: Persona;
  themeIdle: ThemeIdle;
  /** 0 = open, 1 = fully closed. */
  blink: number;
  /** Unit-length gaze direction, or zero for straight ahead. */
  gazeX: number;
  gazeY: number;
  sweat: boolean;
  /** Charge-up progress 0..1. */
  charge: number;
  /** Far stars get a simplified face that stays legible. */
  simple: boolean;
}

function sweatDrop(ctx: CanvasRenderingContext2D, r: number, lw: number): void {
  const x = r * 0.42;
  const y = -r * 0.3;
  const s = r * 0.16;
  ctx.beginPath();
  ctx.moveTo(x, y - s * 1.3);
  ctx.quadraticCurveTo(x + s, y, x, y + s * 0.8);
  ctx.quadraticCurveTo(x - s, y, x, y - s * 1.3);
  ctx.fillStyle = "#8fd8ff";
  ctx.fill();
  ctx.lineWidth = lw * 0.6;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

function openEye(ctx: CanvasRenderingContext2D, cx: number, cy: number, er: number, lw: number, o: FaceOptions, pupilRatio: number, squint = 1): void {
  if (o.blink > 0.5) {
    ctx.beginPath();
    ctx.moveTo(cx - er, cy);
    ctx.lineTo(cx + er, cy);
    ctx.stroke();
    return;
  }
  const ry = er * squint * (1 - o.blink);
  if (o.simple) {
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(cx + o.gazeX * er * 0.3, cy + o.gazeY * er * 0.3, er * 0.75, Math.max(0.8, ry * 0.75), 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.ellipse(cx, cy, er, Math.max(0.6, ry), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = lw * 0.7;
  ctx.stroke();
  const pr = er * pupilRatio;
  const reach = er - pr - lw * 0.2;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(cx + o.gazeX * reach, cy + o.gazeY * Math.min(reach, Math.max(0, ry - pr)), pr, 0, Math.PI * 2);
  ctx.fill();
  if (pr > 1.4) {
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(cx + o.gazeX * reach - pr * 0.35, cy + o.gazeY * reach * 0.5 - pr * 0.35, pr * 0.32, 0, Math.PI * 2);
    ctx.fill();
  }
}

function happyEye(ctx: CanvasRenderingContext2D, cx: number, cy: number, er: number): void {
  ctx.beginPath();
  ctx.arc(cx, cy + er * 0.5, er, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
}

/** Five-mark star faces: two eyes, optional brows, and one mouth. */
export function drawFace(ctx: CanvasRenderingContext2D, o: FaceOptions): void {
  const r = o.radius;
  const lw = Math.max(o.simple ? 1.4 : 1.1, r * (o.simple ? 0.11 : 0.085));
  const ex = r * 0.25;
  const ey = r * 0.02;
  const er = r * (o.persona === "baby" ? 0.2 : 0.16);
  const my = r * 0.28;
  const idle = o.look === "theme" ? o.themeIdle : null;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = INK;
  ctx.lineWidth = lw;

  if (o.look === "frozen") {
    // Ice shell over the star, wide still eyes and chattering teeth.
    ctx.fillStyle = withAlpha("#bfeaff", 0.42);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = lw * 0.8;
    ctx.strokeStyle = withAlpha("#ffffff", 0.85);
    ctx.beginPath();
    ctx.arc(-r * 0.2, -r * 0.25, r * 0.55, Math.PI * 1.05, Math.PI * 1.45);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = lw;
    for (const side of [-1, 1]) openEye(ctx, side * ex, ey, er, lw, { ...o, blink: 0, gazeX: 0, gazeY: 0 }, 0.35);
    const w = r * 0.14;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.rect(-w, my - r * 0.05, w * 2, r * 0.1);
    ctx.fill();
    ctx.lineWidth = lw * 0.7;
    ctx.stroke();
    ctx.beginPath();
    for (let i = 1; i < 4; i += 1) {
      ctx.moveTo(-w + (w * 2 * i) / 4, my - r * 0.05);
      ctx.lineTo(-w + (w * 2 * i) / 4, my + r * 0.05);
    }
    ctx.stroke();
  } else if (o.look === "dizzy") {
    ctx.lineWidth = lw * 0.9;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      for (let i = 0; i <= 18; i += 1) {
        const a = i * 0.7 * side;
        const d = (er * 1.1 * i) / 18;
        const px = side * ex + Math.cos(a) * d;
        const py = ey + Math.sin(a) * d;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    const w = r * 0.14;
    ctx.beginPath();
    ctx.moveTo(-w, my);
    ctx.quadraticCurveTo(-w / 2, my - r * 0.07, 0, my);
    ctx.quadraticCurveTo(w / 2, my + r * 0.07, w, my);
    ctx.stroke();
  } else if (o.look === "happy" || idle === "giddy") {
    ctx.lineWidth = lw * 1.2;
    happyEye(ctx, -ex, ey, er);
    happyEye(ctx, ex, ey, er);
    if (idle === "giddy" && !o.simple) {
      ctx.fillStyle = withAlpha("#ff6fb5", 0.65);
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(side * r * 0.36, ey + er * 1.1, er * 0.7, er * 0.4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(0, my - r * 0.04, r * 0.11, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
  } else if (o.look === "hurt") {
    ctx.lineWidth = lw * 1.15;
    for (const side of [-1, 1]) {
      const tip = side * (ex - er * 0.55);
      const back = side * (ex + er * 0.75);
      ctx.beginPath();
      ctx.moveTo(back, ey - er * 0.85);
      ctx.lineTo(tip, ey);
      ctx.lineTo(back, ey + er * 0.85);
      ctx.stroke();
    }
    const w = r * 0.13;
    ctx.beginPath();
    ctx.moveTo(-w, my);
    for (let i = 1; i <= 4; i += 1) ctx.lineTo(-w + (w * 2 * i) / 4, my + (i % 2 ? -r * 0.04 : r * 0.04));
    ctx.stroke();
  } else if (o.look === "charging") {
    for (const side of [-1, 1]) openEye(ctx, side * ex, ey + er * 0.15, er, lw, { ...o, blink: 0 }, 0.6, 0.55);
    ctx.lineWidth = lw * 1.4;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * (ex + er * 1.1), ey - er * 1.45);
      ctx.lineTo(side * (ex - er * 0.9), ey - er * 0.55);
      ctx.stroke();
    }
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(-r * 0.1, my);
    ctx.lineTo(r * 0.1, my);
    ctx.stroke();
    const glow = r * (0.05 + o.charge * 0.04);
    const glowY = ey - er * 0.1;
    ctx.fillStyle = withAlpha("#ff5a3c", 0.35 + o.charge * 0.4);
    ctx.beginPath();
    ctx.arc(0, glowY, glow * 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffe08a";
    ctx.beginPath();
    ctx.arc(0, glowY, glow, 0, Math.PI * 2);
    ctx.fill();
  } else if (o.look === "scared") {
    for (const side of [-1, 1]) openEye(ctx, side * ex, ey, er, lw, o, 0.3);
    if (!o.simple) {
      ctx.lineWidth = lw;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * (ex + er), ey - er * 1.35);
        ctx.lineTo(side * (ex - er * 0.6), ey - er * 1.85);
        ctx.stroke();
      }
    }
    ctx.lineWidth = lw * 0.9;
    ctx.beginPath();
    ctx.arc(0, my + r * 0.02, r * 0.065, 0, Math.PI * 2);
    ctx.stroke();
    sweatDrop(ctx, r, lw);
  } else {
    for (const side of [-1, 1]) openEye(ctx, side * ex, ey, er, lw, o, o.persona === "baby" ? 0.6 : 0.55);
    if (idle === "sweat" && !o.simple) {
      // Heavy lids from the heat.
      ctx.lineWidth = lw;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * ex - er * 1.05, ey - er * 0.25);
        ctx.lineTo(side * ex + er * 1.05, ey - er * 0.25);
        ctx.stroke();
      }
    }
    ctx.lineWidth = lw * 0.9;
    if (idle === "shiver") {
      const w = r * 0.12;
      ctx.beginPath();
      ctx.moveTo(-w, my);
      for (let i = 1; i <= 6; i += 1) ctx.lineTo(-w + (w * 2 * i) / 6, my + (i % 2 ? -r * 0.03 : r * 0.03));
      ctx.stroke();
    } else if (idle === "sweat") {
      ctx.beginPath();
      ctx.ellipse(0, my, r * 0.07, r * 0.05, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (o.look === "glance") {
      ctx.beginPath();
      ctx.moveTo(-r * 0.07, my);
      ctx.lineTo(r * 0.07, my);
      ctx.stroke();
    } else if (!o.simple) {
      ctx.beginPath();
      ctx.arc(0, my - r * 0.1, r * 0.1, Math.PI * 0.2, Math.PI * 0.8);
      ctx.stroke();
    }
    if (idle === "sweat" || (o.look === "glance" && o.sweat)) sweatDrop(ctx, r, lw);
  }

  if (o.persona === "elder" && !o.simple && o.look !== "charging" && o.look !== "scared") {
    // Bushy white brows with a dark outline so they read on any star color.
    for (const [width, color] of [[lw * 2.6, INK], [lw * 1.5, "#f4f1ff"]] as const) {
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * (ex + er * 1.15), ey - er * 1.45);
        ctx.quadraticCurveTo(side * ex, ey - er * 2, side * (ex - er * 1.05), ey - er * 1.5);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}
