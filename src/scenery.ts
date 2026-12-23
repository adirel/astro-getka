import { asteroidSprites, createLayer, glowSprite, seededRandom, withAlpha } from "./art";

export interface Theme {
  name: string;
  base: [string, string, string];
  clouds: string[];
  ground: [string, string];
  rim: string;
  sun: [string, string, string];
  ember: string;
}

export const THEMES: Theme[] = [
  { name: "nebula", base: ["#03121b", "#06202e", "#0a1024"], clouds: ["#1fa3a8", "#2b62d9", "#6b3fbf", "#14806f"], ground: ["#5d6b78", "#161b29"], rim: "#7ff3e2", sun: ["#fff6d8", "#ffc061", "#ff7a2a"], ember: "#ffb347" },
  { name: "lava", base: ["#1a0707", "#2a0d0a", "#120614"], clouds: ["#d2461d", "#8f1f3d", "#f08a24", "#5b1a6b"], ground: ["#6a3d33", "#1c0d0e"], rim: "#ff9a5c", sun: ["#fff0c8", "#ff9a3c", "#e0391c"], ember: "#ff7a2e" },
  { name: "ice", base: ["#06142a", "#0b2445", "#081022"], clouds: ["#4fc3ff", "#a6e3ff", "#3b6fe0", "#7c8cff"], ground: ["#9fb6cc", "#22314a"], rim: "#d6f6ff", sun: ["#ffffff", "#bfeaff", "#5aa8ff"], ember: "#bfefff" },
  { name: "candy", base: ["#1a0826", "#2a0b38", "#120a26"], clouds: ["#ff5fb7", "#b45cff", "#ffa6d9", "#5ce1ff"], ground: ["#8a5a9c", "#24122f"], rim: "#ffc4ef", sun: ["#fffbe0", "#ffd36b", "#ff6fb5"], ember: "#ffd36b" },
];

export function themeForLevel(level: number): Theme {
  return THEMES[Math.floor((Math.max(1, level) - 1) / 3) % THEMES.length];
}

function paintNebula(ctx: CanvasRenderingContext2D, width: number, height: number, theme: Theme, seed: number): void {
  const random = seededRandom(seed);
  const base = ctx.createLinearGradient(0, 0, width * 0.35, height);
  base.addColorStop(0, theme.base[0]);
  base.addColorStop(0.55, theme.base[1]);
  base.addColorStop(1, theme.base[2]);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, width, height);

  const span = Math.max(width, height);
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 28; i += 1) {
    // Clouds cluster along a diagonal band so the nebula has a shape instead of uniform haze.
    const t = random();
    const x = width * (t * 1.2 - 0.1) + (random() - 0.5) * width * 0.4;
    const y = height * (0.1 + t * 0.65) + (random() - 0.5) * height * 0.35;
    const r = span * (0.07 + random() * 0.22);
    const color = theme.clouds[i % theme.clouds.length];
    const cloud = ctx.createRadialGradient(x, y, 0, x, y, r);
    cloud.addColorStop(0, withAlpha(color, 0.06 + random() * 0.11));
    cloud.addColorStop(1, withAlpha(color, 0));
    ctx.fillStyle = cloud;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.globalCompositeOperation = "source-over";
  for (let i = 0; i < 9; i += 1) {
    const x = random() * width;
    const y = random() * height;
    const r = span * (0.05 + random() * 0.12);
    const dust = ctx.createRadialGradient(x, y, 0, x, y, r);
    dust.addColorStop(0, `rgba(0,0,0,${0.12 + random() * 0.2})`);
    dust.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = dust;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const count = Math.round((width * height) / 2400);
  for (let i = 0; i < count; i += 1) {
    ctx.fillStyle = `rgba(235,244,255,${0.15 + random() * 0.65})`;
    ctx.beginPath();
    ctx.arc(random() * width, random() * height, 0.3 + random() * 1.05, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 7; i += 1) {
    const x = random() * width;
    const y = random() * height;
    const size = 8 + random() * 12;
    ctx.drawImage(glowSprite("#cfe8ff"), x - size, y - size, size * 2, size * 2);
    ctx.strokeStyle = "rgba(220,238,255,.5)";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x - size * 1.6, y);
    ctx.lineTo(x + size * 1.6, y);
    ctx.moveTo(x, y - size * 1.6);
    ctx.lineTo(x, y + size * 1.6);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = "source-over";
}

function paintSun(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, theme: Theme, seed: number): void {
  const random = seededRandom(seed);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const corona = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 3.4);
  corona.addColorStop(0, withAlpha(theme.sun[1], 0.55));
  corona.addColorStop(0.35, withAlpha(theme.sun[2], 0.2));
  corona.addColorStop(1, withAlpha(theme.sun[2], 0));
  ctx.fillStyle = corona;
  ctx.fillRect(x - r * 3.4, y - r * 3.4, r * 6.8, r * 6.8);
  ctx.globalCompositeOperation = "source-over";
  const disk = ctx.createRadialGradient(x - r * 0.2, y - r * 0.25, r * 0.05, x, y, r);
  disk.addColorStop(0, theme.sun[0]);
  disk.addColorStop(0.55, theme.sun[1]);
  disk.addColorStop(1, theme.sun[2]);
  ctx.fillStyle = disk;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.clip();
  for (let i = 0; i < 160; i += 1) {
    const angle = random() * Math.PI * 2;
    const distance = Math.sqrt(random()) * r;
    ctx.fillStyle = random() < 0.6 ? withAlpha(theme.sun[0], 0.16) : withAlpha(theme.sun[2], 0.18);
    ctx.beginPath();
    ctx.arc(x + Math.cos(angle) * distance, y + Math.sin(angle) * distance, r * (0.02 + random() * 0.06), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = withAlpha(theme.sun[2], 0.18);
  ctx.lineWidth = Math.max(1, r * 0.015);
  for (let i = 0; i < 14; i += 1) {
    const sx = x + (random() - 0.5) * r * 1.6;
    const sy = y + (random() - 0.5) * r * 1.6;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + (random() - 0.5) * r * 0.6, sy + (random() - 0.5) * r * 0.6, sx + (random() - 0.5) * r * 0.8, sy + (random() - 0.5) * r * 0.8);
    ctx.stroke();
  }
  ctx.restore();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  for (let i = 0; i < 5; i += 1) {
    const angle = random() * Math.PI * 2;
    const loop = r * (0.07 + random() * 0.08);
    const cx = x + Math.cos(angle) * r * 0.98;
    const cy = y + Math.sin(angle) * r * 0.98;
    for (const [width, alpha] of [[0.09, 0.12], [0.04, 0.28]]) {
      ctx.strokeStyle = withAlpha(theme.sun[1], alpha);
      ctx.lineWidth = r * width;
      ctx.beginPath();
      ctx.arc(cx, cy, loop, angle - Math.PI * 0.75, angle + Math.PI * 0.75);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function paintPlanet(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, theme: Theme): void {
  const glow = ctx.createRadialGradient(x, y, r * 0.9, x, y, r * 1.6);
  glow.addColorStop(0, withAlpha(theme.rim, 0.25));
  glow.addColorStop(1, withAlpha(theme.rim, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(x - r * 1.6, y - r * 1.6, r * 3.2, r * 3.2);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.38);
  ctx.strokeStyle = withAlpha(theme.rim, 0.45);
  ctx.lineWidth = r * 0.13;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.9, r * 0.42, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
  const body = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
  body.addColorStop(0, theme.clouds[2]);
  body.addColorStop(0.6, theme.clouds[1]);
  body.addColorStop(1, theme.base[2]);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = "#ffffff1a";
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.ellipse(0, i * r * 0.36, r * 1.2, r * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const shade = ctx.createLinearGradient(-r, -r, r, r);
  shade.addColorStop(0.35, "#00000000");
  shade.addColorStop(1, "#000000b8");
  ctx.fillStyle = shade;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.9, r * 0.42, 0, 0, Math.PI);
  ctx.stroke();
  ctx.restore();
}

function paintGround(ctx: CanvasRenderingContext2D, width: number, height: number, top: number, theme: Theme, random: () => number): void {
  const radius = Math.max(width * 1.5, 900);
  const cx = width / 2;
  const cy = top + radius;
  const halo = ctx.createRadialGradient(cx, cy, radius - 2, cx, cy, radius + 46);
  halo.addColorStop(0, withAlpha(theme.rim, 0.42));
  halo.addColorStop(1, withAlpha(theme.rim, 0));
  ctx.fillStyle = halo;
  ctx.fillRect(0, top - 50, width, height - top + 50);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();
  const body = ctx.createLinearGradient(0, top, 0, height);
  body.addColorStop(0, theme.ground[0]);
  body.addColorStop(1, theme.ground[1]);
  ctx.fillStyle = body;
  ctx.fillRect(0, top - 10, width, height - top + 10);
  for (let i = 0; i < 90; i += 1) {
    ctx.fillStyle = random() < 0.5 ? "#00000026" : "#ffffff14";
    ctx.beginPath();
    ctx.ellipse(random() * width, top + random() * (height - top), 1 + random() * 3, 0.6 + random() * 1.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 16; i += 1) {
    const y = top + 8 + (height - top) * random();
    const near = (y - top) / Math.max(1, height - top);
    const r = (6 + random() * 20) * (0.45 + near);
    const x = random() * width;
    ctx.fillStyle = "#00000047";
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffffff2b";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(x, y + 1, r, r * 0.3, 0, Math.PI * 0.1, Math.PI * 0.9);
    ctx.stroke();
  }
  const sides = ctx.createLinearGradient(0, 0, width, 0);
  sides.addColorStop(0, "#00000080");
  sides.addColorStop(0.3, "#00000000");
  sides.addColorStop(0.7, "#00000000");
  sides.addColorStop(1, "#00000080");
  ctx.fillStyle = sides;
  ctx.fillRect(0, top - 10, width, height - top + 10);
  ctx.restore();
  ctx.strokeStyle = withAlpha(theme.rim, 0.75);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, Math.PI, Math.PI * 2);
  ctx.stroke();
}

let gameLayer: HTMLCanvasElement | null = null;
let gameLayerKey = "";

/** Static game scenery, cached until the size or theme changes. `groundTop` is where the planet surface begins. */
export function gameBackdrop(width: number, height: number, dpr: number, groundTop: number, theme: Theme): HTMLCanvasElement {
  const key = `${width}x${height}@${dpr}|${groundTop}|${theme.name}`;
  if (gameLayer && key === gameLayerKey) return gameLayer;
  const { canvas, ctx } = createLayer(width, height, dpr);
  const random = seededRandom(77);
  paintNebula(ctx, width, height, theme, 11);
  const unit = Math.min(width, height);
  paintSun(ctx, width * 0.9, height * 0.05, unit * 0.075, theme, 5);
  paintPlanet(ctx, width * 0.12, height * 0.2, unit * 0.055, theme);
  paintGround(ctx, width, height, groundTop, theme, random);
  const rocks = asteroidSprites();
  for (let i = 0; i < 6; i += 1) {
    const left = i % 2 === 0;
    const size = 26 + random() * 34;
    const x = left ? random() * width * 0.22 : width - random() * width * 0.22;
    const y = height - random() * (height - groundTop) * 0.45 - size * 0.15;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(random() * Math.PI * 2);
    ctx.drawImage(rocks[i % rocks.length], -size / 2, -size / 2, size, size);
    ctx.restore();
  }
  gameLayer = canvas;
  gameLayerKey = key;
  return canvas;
}

export interface SpaceBackdrop {
  canvas: HTMLCanvasElement;
  sun: { x: number; y: number; r: number };
}

let spaceLayer: SpaceBackdrop | null = null;
let spaceLayerKey = "";

export function spaceBackdrop(width: number, height: number, dpr: number, theme: Theme): SpaceBackdrop {
  const key = `${width}x${height}@${dpr}|${theme.name}`;
  if (spaceLayer && key === spaceLayerKey) return spaceLayer;
  const { canvas, ctx } = createLayer(width, height, dpr);
  paintNebula(ctx, width, height, theme, 3);
  const sun = { x: width * (width > height ? 0.84 : 0.8), y: height * 0.12, r: Math.min(width, height) * 0.15 };
  paintSun(ctx, sun.x, sun.y, sun.r, theme, 9);
  spaceLayer = { canvas, sun };
  spaceLayerKey = key;
  return spaceLayer;
}

interface Rock {
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseVx: number;
  baseVy: number;
  angle: number;
  spin: number;
  size: number;
  sprite: HTMLCanvasElement;
  squeeze: number;
}

interface Ember {
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseVx: number;
  baseVy: number;
  length: number;
  phase: number;
}

const SQUEEZE_TIME = 0.4;

function drawRockEyes(ctx: CanvasRenderingContext2D, rock: Rock): void {
  const size = rock.size;
  const gap = size * 0.13;
  const y = -size * 0.04;
  const eye = Math.max(1.5, size * 0.065);
  ctx.save();
  if (rock.squeeze > 0) {
    ctx.strokeStyle = "#17110d";
    ctx.lineWidth = Math.max(1.2, size * 0.035);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * (gap + eye), y - eye);
      ctx.lineTo(side * (gap - eye * 0.6), y);
      ctx.lineTo(side * (gap + eye), y + eye);
      ctx.stroke();
    }
  } else {
    for (const side of [-1, 1]) {
      ctx.fillStyle = "#17110d";
      ctx.beginPath();
      ctx.arc(side * gap, y, eye, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(side * gap - eye * 0.3, y - eye * 0.3, eye * 0.38, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export interface FieldOptions {
  rocks: number;
  embers: number;
  minSize: number;
  maxSize: number;
  alpha: number;
  /** Draws dot eyes on rocks that squeeze shut when struck. */
  faces?: boolean;
}

/** Drifting asteroids and embers that react to pointers, projectiles, and shockwaves. */
export class SpaceField {
  rocks: Rock[] = [];
  embers: Ember[] = [];
  private width = 0;
  private height = 0;

  constructor(private readonly options: FieldOptions) {}

  resize(width: number, height: number): void {
    const first = !this.width;
    this.width = width;
    this.height = height;
    if (!first) return;
    for (let i = 0; i < this.options.rocks; i += 1) this.rocks.push(this.createRock(Math.random() * width, Math.random() * height * 0.8));
    for (let i = 0; i < this.options.embers; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 6 + Math.random() * 18;
      const vx = Math.cos(angle) * speed;
      const vy = Math.sin(angle) * speed;
      this.embers.push({ x: Math.random() * width, y: Math.random() * height, vx, vy, baseVx: vx, baseVy: vy, length: 2 + Math.random() * 6, phase: Math.random() * 10 });
    }
  }

  private createRock(x: number, y: number, size = this.options.minSize + Math.random() * (this.options.maxSize - this.options.minSize)): Rock {
    const sprites = asteroidSprites();
    const vx = (Math.random() - 0.5) * 22;
    const vy = (Math.random() - 0.2) * 12;
    return { x, y, vx, vy, baseVx: vx, baseVy: vy, angle: Math.random() * Math.PI * 2, spin: (Math.random() - 0.5) * 0.7, size, sprite: sprites[Math.floor(Math.random() * sprites.length)], squeeze: 0 };
  }

  update(dt: number): void {
    const { width, height } = this;
    if (!width) return;
    const settle = Math.min(1, dt * 0.7);
    for (const rock of this.rocks) {
      rock.vx += (rock.baseVx - rock.vx) * settle;
      rock.vy += (rock.baseVy - rock.vy) * settle;
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.angle += rock.spin * dt;
      rock.squeeze = Math.max(0, rock.squeeze - dt);
      rock.spin += (Math.sign(rock.spin) * 0.25 - rock.spin) * settle * 0.5;
      const margin = rock.size;
      if (rock.x < -margin) rock.x = width + margin;
      if (rock.x > width + margin) rock.x = -margin;
      if (rock.y < -margin) rock.y = height + margin;
      if (rock.y > height + margin) rock.y = -margin;
    }
    if (this.rocks.length < this.options.rocks && Math.random() < dt * 0.6) {
      const fromLeft = Math.random() < 0.5;
      const rock = this.createRock(fromLeft ? -this.options.maxSize : width + this.options.maxSize, Math.random() * height * 0.7);
      rock.baseVx = rock.vx = Math.abs(rock.vx) * (fromLeft ? 1 : -1) + (fromLeft ? 6 : -6);
      this.rocks.push(rock);
    }
    for (const ember of this.embers) {
      ember.vx += (ember.baseVx - ember.vx) * settle;
      ember.vy += (ember.baseVy - ember.vy) * settle;
      ember.x += ember.vx * dt;
      ember.y += ember.vy * dt;
      ember.phase += dt * 3;
      if (ember.x < -10) ember.x = width + 10;
      if (ember.x > width + 10) ember.x = -10;
      if (ember.y < -10) ember.y = height + 10;
      if (ember.y > height + 10) ember.y = -10;
    }
  }

  draw(ctx: CanvasRenderingContext2D, emberColor: string): void {
    ctx.save();
    ctx.globalAlpha = this.options.alpha;
    for (const rock of this.rocks) {
      ctx.save();
      ctx.translate(rock.x, rock.y);
      ctx.save();
      ctx.rotate(rock.angle);
      ctx.drawImage(rock.sprite, -rock.size / 2, -rock.size / 2, rock.size, rock.size);
      ctx.restore();
      if (this.options.faces) drawRockEyes(ctx, rock);
      ctx.restore();
    }
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = emberColor;
    ctx.lineCap = "round";
    for (const ember of this.embers) {
      const speed = Math.hypot(ember.vx, ember.vy) || 1;
      const stretch = ember.length * (1 + speed / 60);
      ctx.globalAlpha = 0.35 + (Math.sin(ember.phase) + 1) * 0.3;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(ember.x, ember.y);
      ctx.lineTo(ember.x - (ember.vx / speed) * stretch, ember.y - (ember.vy / speed) * stretch);
      ctx.stroke();
    }
    ctx.restore();
  }

  shockwave(x: number, y: number, radius: number, strength: number): void {
    for (const body of [...this.rocks, ...this.embers]) {
      const dx = body.x - x;
      const dy = body.y - y;
      const distance = Math.hypot(dx, dy) || 1;
      if (distance > radius) continue;
      const force = strength * (1 - distance / radius) * ("size" in body ? 40 / body.size : 2.5);
      body.vx += (dx / distance) * force;
      body.vy += (dy / distance) * force;
      if ("spin" in body) body.spin += (Math.random() - 0.5) * force * 0.03;
      if ("squeeze" in body && strength * (1 - distance / radius) >= 40) body.squeeze = SQUEEZE_TIME;
    }
  }

  /** Splits the first rock hit at (x, y); returns where it broke so the caller can add debris. */
  strike(x: number, y: number, radius: number, vx: number, vy: number): { x: number; y: number; size: number } | null {
    const index = this.rocks.findIndex((rock) => Math.hypot(rock.x - x, rock.y - y) < rock.size * 0.42 + radius);
    if (index === -1) return null;
    const [rock] = this.rocks.splice(index, 1);
    const speed = Math.hypot(vx, vy) || 1;
    const nx = vx / speed;
    const ny = vy / speed;
    if (rock.size > this.options.minSize * 1.4 && this.rocks.length < this.options.rocks * 2) {
      for (const side of [-1, 1]) {
        const piece = this.createRock(rock.x - ny * side * rock.size * 0.2, rock.y + nx * side * rock.size * 0.2, rock.size * 0.62);
        piece.vx = rock.vx + (-ny * side * 70 + nx * 35);
        piece.vy = rock.vy + (nx * side * 70 + ny * 35);
        piece.spin = side * (1.5 + Math.random() * 2);
        piece.squeeze = SQUEEZE_TIME;
        this.rocks.push(piece);
      }
    }
    return { x: rock.x, y: rock.y, size: rock.size };
  }
}
