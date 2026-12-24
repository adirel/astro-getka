export function pixelRatio(): number {
  return Math.min(window.devicePixelRatio || 1, 2);
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Deterministic random numbers, so painted scenery looks the same after every resize. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createLayer(width: number, height: number, dpr: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * dpr));
  canvas.height = Math.max(1, Math.round(height * dpr));
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { canvas, ctx };
}

export function withAlpha(hex: string, alpha: number): string {
  return `${hex}${Math.round(Math.max(0, Math.min(1, alpha)) * 255).toString(16).padStart(2, "0")}`;
}

function radialSprite(size: number, stops: [number, string][]): HTMLCanvasElement {
  const { canvas, ctx } = createLayer(size, size, 1);
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}

let fire: HTMLCanvasElement | null = null;
let smoke: HTMLCanvasElement | null = null;
const glows = new Map<string, HTMLCanvasElement>();

export function fireSprite(): HTMLCanvasElement {
  fire ??= radialSprite(96, [[0, "#ffffff"], [0.16, "#fff4b8"], [0.38, "#ffbd45"], [0.66, "#ff5a1fa0"], [1, "#ff240000"]]);
  return fire;
}

export function smokeSprite(): HTMLCanvasElement {
  smoke ??= radialSprite(96, [[0, "#4a4258b0"], [0.6, "#2c263870"], [1, "#1a162200"]]);
  return smoke;
}

export function glowSprite(color: string): HTMLCanvasElement {
  let sprite = glows.get(color);
  if (!sprite) {
    sprite = radialSprite(96, [[0, "#ffffff"], [0.2, withAlpha(color, 0.95)], [0.55, withAlpha(color, 0.35)], [1, withAlpha(color, 0)]]);
    glows.set(color, sprite);
  }
  return sprite;
}

const EMOJI_FONT = 96;
const EMOJI_CANVAS = 128;
/** Multiply an emoji's font px size by this to get the `drawImage` size of its sprite. */
export const EMOJI_SPRITE_SCALE = EMOJI_CANVAS / EMOJI_FONT;
const emojis = new Map<string, HTMLCanvasElement>();

/** An emoji rendered once into a cached canvas, centered like `fillText` with middle/center alignment. */
export function emojiSprite(emoji: string): HTMLCanvasElement {
  let sprite = emojis.get(emoji);
  if (!sprite) {
    sprite = document.createElement("canvas");
    sprite.width = sprite.height = EMOJI_CANVAS;
    const ctx = sprite.getContext("2d")!;
    ctx.font = `${EMOJI_FONT}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(emoji, EMOJI_CANVAS / 2, EMOJI_CANVAS / 2);
    emojis.set(emoji, sprite);
  }
  return sprite;
}

const ASTEROID_SIZE = 128;
let asteroids: HTMLCanvasElement[] | null = null;

export function asteroidSprites(): HTMLCanvasElement[] {
  asteroids ??= Array.from({ length: 6 }, (_, i) => paintAsteroid(seededRandom(1000 + i * 77)));
  return asteroids;
}

function paintAsteroid(random: () => number): HTMLCanvasElement {
  const { canvas, ctx } = createLayer(ASTEROID_SIZE, ASTEROID_SIZE, 1);
  const r = ASTEROID_SIZE * 0.42;
  ctx.translate(ASTEROID_SIZE / 2, ASTEROID_SIZE / 2);
  ctx.beginPath();
  const points = 15;
  for (let i = 0; i < points; i += 1) {
    const angle = (i / points) * Math.PI * 2;
    const reach = r * (0.76 + random() * 0.24);
    const x = Math.cos(angle) * reach;
    const y = Math.sin(angle) * reach * (0.82 + random() * 0.12);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.save();
  ctx.clip();
  const body = ctx.createRadialGradient(-r * 0.35, -r * 0.42, r * 0.08, 0, 0, r * 1.2);
  body.addColorStop(0, "#e2dccf");
  body.addColorStop(0.42, "#958c80");
  body.addColorStop(1, "#2a2521");
  ctx.fillStyle = body;
  ctx.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4);
  for (let i = 0; i < 70; i += 1) {
    ctx.fillStyle = random() < 0.55 ? "#0000002a" : "#ffffff1c";
    ctx.beginPath();
    ctx.arc((random() - 0.5) * 2 * r, (random() - 0.5) * 2 * r, 0.5 + random() * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 6; i += 1) {
    const cx = (random() - 0.5) * r * 1.25;
    const cy = (random() - 0.5) * r * 1.25;
    const cr = r * (0.09 + random() * 0.17);
    ctx.fillStyle = "#00000052";
    ctx.beginPath();
    ctx.ellipse(cx, cy, cr, cr * 0.86, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffffff38";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx + cr * 0.1, cy + cr * 0.1, cr, Math.PI * 0.05, Math.PI * 0.95);
    ctx.stroke();
  }
  const shade = ctx.createLinearGradient(-r, -r, r, r);
  shade.addColorStop(0.42, "#00000000");
  shade.addColorStop(1, "#000000b0");
  ctx.fillStyle = shade;
  ctx.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4);
  ctx.restore();
  ctx.strokeStyle = "#ffffff2a";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  return canvas;
}
