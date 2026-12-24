import { fireSprite, glowSprite, prefersReducedMotion, smokeSprite } from "./art";
import type { BurstShape, DebrisShape, TrailKind } from "./weapons";

type ParticleKind = "fire" | "glow" | "smoke" | "spark" | "debris" | "flash" | "shape" | "ring" | "bolt";

const RAINBOW = ["#ff5a7a", "#ffa94d", "#ffe45c", "#6ff29a", "#5ac8ff", "#b07bff"];

interface Particle {
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  delay: number;
  size: number;
  grow: number;
  color: string;
  angle: number;
  spin: number;
  gravity: number;
  shape: DebrisShape;
  /** End point for bolts. */
  tx: number;
  ty: number;
}

interface FloatingText {
  x: number;
  y: number;
  age: number;
  life: number;
  text: string;
  color: string;
  size: number;
}

const MAX_PARTICLES = 420;

export class Effects {
  private particles: Particle[] = [];
  private texts: FloatingText[] = [];
  private shake = 0;

  get busy(): boolean {
    return this.particles.some((particle) => particle.kind === "fire" || particle.kind === "flash");
  }

  /** Particle load, 0 (empty) to 1 (at the cap). */
  get load(): number {
    return Math.min(1, this.particles.length / MAX_PARTICLES);
  }

  /** Spawn count under load: unchanged below 0.6, then shrinks but stays visible. */
  private scaled(n: number): number {
    const load = this.load;
    return load < 0.6 ? n : Math.min(n, Math.max(2, Math.round(n * (1 - load))));
  }

  clear(): void {
    this.particles = [];
    this.texts = [];
    this.shake = 0;
  }

  private add(particle: Partial<Particle> & Pick<Particle, "kind" | "x" | "y" | "life" | "size">): void {
    if (this.particles.length >= MAX_PARTICLES) return;
    this.particles.push({ vx: 0, vy: 0, age: 0, delay: 0, grow: 0, color: "#ffffff", angle: 0, spin: 0, gravity: 0, shape: "pebble", tx: 0, ty: 0, ...particle });
  }

  private ray(x: number, y: number, angle: number, speed: number, color: string, delay = 0, size = 2): void {
    this.add({ kind: "spark", x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, delay, life: 0.35 + Math.random() * 0.25, size, color });
  }

  /** A weapon's own impact: fire burst plus its silhouette and debris. `small` is for child projectiles. */
  weaponHit(x: number, y: number, radius: number, style: { burst: BurstShape; debris: DebrisShape; palette: [string, string] }, small = false): void {
    const size = small ? radius * 0.55 : radius;
    this.explosion(x, y, size);
    this.burst(x, y, size, style.burst, style.palette);
    this.shapedDebris(x, y, small ? 4 : 10, 80 + size, style.debris, style.palette);
  }

  /** One-shot ring-shaped confetti of a star's own color, like a firework. */
  firework(x: number, y: number, radius: number, color: string): void {
    for (let i = 0; i < 14; i += 1) {
      const angle = (i / 14) * Math.PI * 2;
      this.add({ kind: "spark", x, y, vx: Math.cos(angle) * radius * 5, vy: Math.sin(angle) * radius * 5, life: 0.6, size: 2, color, gravity: 60 });
    }
    for (let i = 0; i < 6; i += 1) {
      this.add({ kind: "spark", x: x + (Math.random() - 0.5) * radius * 3, y: y + (Math.random() - 0.5) * radius * 3, delay: 0.25 + Math.random() * 0.3, life: 0.2, size: 1.4, color: "#fff6dc" });
    }
  }

  /** Weapon-specific explosion silhouette drawn on top of the normal fire burst. */
  burst(x: number, y: number, radius: number, shape: BurstShape, palette: [string, string]): void {
    const [light, main] = palette;
    const speed = 160 + radius * 3;
    // Under load keep fewer rays, spread evenly. Colours follow the kept-ray order so both palette colours survive;
    // at full count `pick(m) === m`, so nothing changes below load 0.6.
    const pick = (m: number, total: number, kept: number) => Math.floor((m * total) / kept);
    this.add({ kind: "glow", x, y, life: 0.35, size: radius * 0.7, grow: 0.6, color: main });
    if (shape === "ring") {
      this.ring(x, y, radius * 1.15, light, 0.45, 4);
      const kept = this.scaled(16);
      for (let m = 0; m < kept; m += 1) this.ray(x, y, (pick(m, 16, kept) / 16) * Math.PI * 2, speed, m % 2 ? light : main);
    } else if (shape === "starburst") {
      const turn = Math.random() * Math.PI;
      // Thin whole spokes and keep every ray length on each kept spoke.
      const spokes = Math.max(2, Math.round(this.scaled(24) / 3));
      for (let m = 0; m < spokes; m += 1) {
        const i = pick(m, 8, spokes);
        for (let j = 0; j < 3; j += 1) this.ray(x, y, turn + (i / 8) * Math.PI * 2, speed * (0.55 + j * 0.3), j === 2 ? light : main, j * 0.02, 2.6);
      }
    } else if (shape === "cross") {
      const turn = Math.random() < 0.5 ? 0 : Math.PI / 4;
      // Keep all four arms; thin the rays along each arm, always keeping the shortest and the longest.
      const perArm = Math.max(2, Math.round(this.scaled(16) / 4));
      for (let i = 0; i < 4; i += 1) {
        for (let m = 0; m < perArm; m += 1) {
          const j = Math.round((m * 3) / (perArm - 1));
          this.ray(x, y, turn + (i / 4) * Math.PI * 2, speed * (0.4 + j * 0.25), j % 2 ? light : main, j * 0.015, 3);
        }
      }
      this.ring(x, y, radius * 0.6, main, 0.3, 3);
    } else {
      const kept = this.scaled(20);
      for (let m = 0; m < kept; m += 1) {
        const i = pick(m, 20, kept);
        this.ray(x, y, i * 0.7, speed * (0.35 + i * 0.04), m % 2 ? light : main, i * 0.012, 2.4);
      }
    }
  }

  /** An expanding shockwave circle. */
  ring(x: number, y: number, radius: number, color: string, life = 0.45, width = 3): void {
    this.add({ kind: "ring", x, y, life, size: radius, grow: width, color });
  }

  /** Jagged electric arc between two points. */
  bolt(x1: number, y1: number, x2: number, y2: number, color: string, life = 0.3): void {
    this.add({ kind: "bolt", x: x1, y: y1, tx: x2, ty: y2, life, size: 2.6, color });
  }

  /** Weapon debris: pebbles, feathers, ice cubes, bolts or seeds. */
  shapedDebris(x: number, y: number, count: number, spread: number, shape: DebrisShape, palette: [string, string]): void {
    const floaty = shape === "feather";
    count = this.scaled(count);
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const velocity = spread * (0.4 + Math.random()) * (floaty ? 0.7 : 1);
      this.add({
        kind: "shape",
        shape,
        x,
        y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity - (floaty ? 20 : 40),
        gravity: floaty ? 28 : 260,
        life: (floaty ? 1.3 : 0.7) + Math.random() * 0.5,
        size: (shape === "cube" ? 4 : shape === "feather" ? 6 : 3) + Math.random() * 2.5,
        color: Math.random() < 0.5 ? palette[0] : palette[1],
        angle: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * (floaty ? 4 : 12),
      });
    }
  }

  /** One trail puff behind a flying weapon. */
  trail(x: number, y: number, kind: TrailKind, palette: [string, string], vx: number, vy: number): void {
    const load = this.load;
    if (load > 0.5 && Math.random() < (load - 0.5) * 1.6) return;
    const [light, main] = palette;
    const jitter = (amount: number) => (Math.random() - 0.5) * amount;
    switch (kind) {
      case "dust":
        this.add({ kind: "smoke", x, y, vx: jitter(20), vy: jitter(20), life: 0.35, size: 3 + Math.random() * 2, grow: 1 });
        break;
      case "feathers":
        if (Math.random() < 0.45) this.add({ kind: "shape", shape: "feather", x, y, vx: jitter(50) - vx * 0.05, vy: jitter(30), gravity: 30, life: 0.9, size: 5, color: Math.random() < 0.6 ? light : main, angle: Math.random() * 3, spin: jitter(6) });
        break;
      case "frost":
        this.add({ kind: "glow", x: x + jitter(6), y: y + jitter(6), life: 0.45, size: 5, grow: 0.8, color: main });
        if (Math.random() < 0.3) this.add({ kind: "spark", x, y, vx: jitter(60), vy: jitter(60), life: 0.3, size: 1.2, color: light });
        break;
      case "exhaust":
        this.add({ kind: "smoke", x, y, vx: -vx * 0.08 + jitter(16), vy: -vy * 0.08 + jitter(16), life: 0.6, size: 4.5, grow: 1.4 });
        if (Math.random() < 0.5) this.add({ kind: "fire", x, y, vx: -vx * 0.1, vy: -vy * 0.1, life: 0.2, size: 5, grow: 0.3 });
        break;
      case "smoke":
        this.add({ kind: "smoke", x, y, vx: jitter(12), vy: -10 + jitter(10), life: 1, size: 6, grow: 1.6 });
        if (Math.random() < 0.6) this.add({ kind: "fire", x, y, vx: -vx * 0.1, vy: -vy * 0.1, life: 0.18, size: 6, grow: 0.2 });
        break;
      case "sparkle":
        this.add({ kind: "spark", x, y, vx: jitter(120), vy: jitter(120), life: 0.35, size: 1.6, color: Math.random() < 0.5 ? light : main });
        break;
      case "rainbow":
        this.add({ kind: "glow", x, y, life: 0.5, size: 5, grow: 0.4, color: RAINBOW[Math.floor(performance.now() / 60) % RAINBOW.length] });
        break;
      case "seeds":
        if (Math.random() < 0.4) this.add({ kind: "shape", shape: "seed", x, y, vx: jitter(40), vy: jitter(20), gravity: 220, life: 0.6, size: 2.6, color: "#2a1a14", angle: Math.random() * 3, spin: jitter(10) });
        this.add({ kind: "glow", x, y, life: 0.3, size: 4, color: light });
        break;
      case "bubbles":
        if (Math.random() < 0.5) this.add({ kind: "ring", x: x + jitter(8), y: y + jitter(8), vy: -20, life: 0.5, size: 3 + Math.random() * 3, grow: 1.2, color: light });
        break;
      case "electric":
        this.add({ kind: "spark", x, y, vx: jitter(260), vy: jitter(260), life: 0.15, size: 1.4, color: Math.random() < 0.5 ? light : main });
        if (Math.random() < 0.25) this.bolt(x, y, x + jitter(40), y + jitter(40), main, 0.1);
        break;
      case "embers":
        this.add({ kind: "fire", x: x + jitter(5), y: y + jitter(5), vx: jitter(30), vy: -20 + jitter(20), life: 0.35, size: 4, grow: 0.4 });
        break;
      case "confetti":
        if (Math.random() < 0.6) this.add({ kind: "shape", shape: "cube", x, y, vx: jitter(80), vy: jitter(40), gravity: 90, life: 0.8, size: 3, color: RAINBOW[Math.floor(Math.random() * RAINBOW.length)], angle: Math.random() * 3, spin: jitter(14) });
        break;
    }
  }

  /** Chain of fire puffs with sparks and smoke; `tint` adds a colored glow (e.g. a star's color). */
  explosion(x: number, y: number, radius: number, tint?: string): void {
    const puffs = this.scaled(Math.max(6, Math.min(22, Math.round(radius / 5))));
    const sparkCount = this.scaled(Math.max(8, Math.min(36, Math.round(radius / 3))));
    this.add({ kind: "flash", x, y, life: 0.22, size: radius * 0.9 });
    for (let i = 0; i < puffs; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const distance = Math.random() ** 1.5 * radius * 0.55;
      const speed = 20 + Math.random() * 70;
      this.add({
        kind: tint && i % 3 === 0 ? "glow" : "fire",
        color: tint ?? "#ffffff",
        x: x + Math.cos(angle) * distance,
        y: y + Math.sin(angle) * distance,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        delay: (distance / Math.max(1, radius)) * 0.22 + Math.random() * 0.05,
        life: 0.4 + Math.random() * 0.4,
        size: radius * (0.22 + Math.random() * 0.25) + 6,
        grow: 1.4,
      });
    }
    for (let i = 0; i < puffs / 2; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      this.add({
        kind: "smoke",
        x: x + Math.cos(angle) * radius * 0.3,
        y: y + Math.sin(angle) * radius * 0.3,
        vx: Math.cos(angle) * 18,
        vy: -12 - Math.random() * 14,
        delay: 0.12 + Math.random() * 0.2,
        life: 0.9 + Math.random() * 0.6,
        size: radius * 0.35 + 8,
        grow: 1.2,
      });
    }
    this.sparks(x, y, sparkCount, tint ?? "#ffd27a", 180 + radius * 2.2, false);
    this.addShake(Math.min(9, radius / 10));
  }

  sparks(x: number, y: number, count: number, color: string, speed: number, scale = true): void {
    if (scale) count = this.scaled(count);
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const velocity = speed * (0.4 + Math.random() * 0.8);
      this.add({ kind: "spark", x, y, vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity, life: 0.3 + Math.random() * 0.45, size: 1.4 + Math.random() * 1.4, color });
    }
  }

  debris(x: number, y: number, count: number, spread: number): void {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const velocity = spread * (0.4 + Math.random());
      this.add({
        kind: "debris",
        x,
        y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        life: 0.6 + Math.random() * 0.5,
        size: 1.5 + Math.random() * 3,
        color: Math.random() < 0.5 ? "#a49b8f" : "#6e665d",
        angle: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 12,
      });
    }
  }

  text(x: number, y: number, text: string, color: string, size = 16): void {
    this.texts.push({ x, y, age: 0, life: 0.9, text, color, size });
  }

  addShake(amount: number): void {
    if (prefersReducedMotion()) return;
    this.shake = Math.min(12, Math.max(this.shake, amount));
  }

  shakeOffset(): { x: number; y: number } {
    if (this.shake < 0.2) return { x: 0, y: 0 };
    return { x: (Math.random() - 0.5) * this.shake * 2, y: (Math.random() - 0.5) * this.shake * 2 };
  }

  update(dt: number): void {
    this.shake = Math.max(0, this.shake - dt * 30);
    const particles = this.particles;
    let kept = 0;
    for (let i = 0; i < particles.length; i += 1) {
      const particle = particles[i];
      if (particle.delay > 0) {
        particle.delay -= dt;
        particles[kept++] = particle;
        continue;
      }
      particle.age += dt;
      if (particle.age >= particle.life) continue;
      const drag = particle.kind === "spark" ? 3.2 : particle.kind === "debris" ? 1.2 : particle.kind === "shape" ? (particle.shape === "feather" ? 2.6 : 0.8) : 2;
      particle.vx -= particle.vx * Math.min(1, drag * dt);
      particle.vy -= particle.vy * Math.min(1, drag * dt);
      particle.vy += particle.gravity * dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.angle += particle.spin * dt;
      particles[kept++] = particle;
    }
    particles.length = kept;
    this.texts = this.texts.filter((text) => {
      text.age += dt;
      text.y -= dt * 38;
      return text.age < text.life;
    });
  }

  draw(ctx: CanvasRenderingContext2D, font: string): void {
    ctx.save();
    for (const particle of this.particles) {
      if (particle.delay > 0 || particle.kind !== "smoke") continue;
      const t = particle.age / particle.life;
      const size = particle.size * (1 + particle.grow * t);
      ctx.globalAlpha = (1 - t) * 0.8;
      ctx.drawImage(smokeSprite(), particle.x - size, particle.y - size, size * 2, size * 2);
    }
    for (const particle of this.particles) {
      if (particle.delay > 0 || particle.kind !== "debris") continue;
      ctx.globalAlpha = 1 - particle.age / particle.life;
      ctx.fillStyle = particle.color;
      ctx.save();
      ctx.translate(particle.x, particle.y);
      ctx.rotate(particle.angle);
      ctx.fillRect(-particle.size / 2, -particle.size / 2, particle.size, particle.size * 0.7);
      ctx.restore();
    }
    for (const particle of this.particles) {
      if (particle.delay > 0 || particle.kind !== "shape") continue;
      ctx.globalAlpha = Math.min(1, (1 - particle.age / particle.life) * 1.6);
      drawShape(ctx, particle);
    }
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    for (const particle of this.particles) {
      if (particle.delay > 0 || particle.kind === "smoke" || particle.kind === "debris" || particle.kind === "shape") continue;
      const t = particle.age / particle.life;
      if (particle.kind === "ring") {
        ctx.globalAlpha = (1 - t) * 0.9;
        ctx.strokeStyle = particle.color;
        ctx.lineWidth = particle.grow * (1 - t * 0.6);
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, Math.max(0.5, particle.size * (0.25 + 0.75 * Math.sqrt(t))), 0, Math.PI * 2);
        ctx.stroke();
        continue;
      }
      if (particle.kind === "bolt") {
        ctx.globalAlpha = 1 - t;
        drawBolt(ctx, particle.x, particle.y, particle.tx, particle.ty, particle.color, particle.size);
        continue;
      }
      if (particle.kind === "spark") {
        ctx.globalAlpha = 1 - t;
        ctx.strokeStyle = particle.color;
        ctx.lineWidth = particle.size * (1 - t * 0.6);
        ctx.beginPath();
        ctx.moveTo(particle.x, particle.y);
        ctx.lineTo(particle.x - particle.vx * 0.045, particle.y - particle.vy * 0.045);
        ctx.stroke();
        continue;
      }
      const size = particle.size * (1 + particle.grow * t);
      ctx.globalAlpha = particle.kind === "flash" ? (1 - t) ** 2 : (1 - t) ** 1.3;
      const sprite = particle.kind === "fire" ? fireSprite() : glowSprite(particle.kind === "flash" ? "#fff6dc" : particle.color);
      ctx.drawImage(sprite, particle.x - size, particle.y - size, size * 2, size * 2);
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    for (const text of this.texts) {
      const t = text.age / text.life;
      const pop = t < 0.15 ? 0.6 + (t / 0.15) * 0.6 : 1.2 - Math.min(0.2, (t - 0.15) * 0.5);
      ctx.globalAlpha = t > 0.65 ? 1 - (t - 0.65) / 0.35 : 1;
      ctx.font = `${Math.round(text.size * pop)}px ${font}`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#140c24";
      ctx.strokeText(text.text, text.x, text.y);
      ctx.fillStyle = text.color;
      ctx.fillText(text.text, text.x, text.y);
    }
    ctx.restore();
  }
}

/** Jagged lightning line; re-jagged every frame so it flickers. */
export function drawBolt(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, color: string, width: number): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.hypot(dx, dy) || 1;
  const nx = -dy / length;
  const ny = dx / length;
  const steps = Math.max(3, Math.round(length / 14));
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  for (let i = 1; i < steps; i += 1) {
    const offset = (Math.random() - 0.5) * Math.min(18, length * 0.18);
    ctx.lineTo(x1 + (dx * i) / steps + nx * offset, y1 + (dy * i) / steps + ny * offset);
  }
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = width * 2.4;
  ctx.stroke();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = width;
  ctx.stroke();
}

function drawShape(ctx: CanvasRenderingContext2D, particle: Particle): void {
  const s = particle.size;
  ctx.save();
  ctx.translate(particle.x, particle.y);
  ctx.rotate(particle.angle);
  ctx.fillStyle = particle.color;
  ctx.strokeStyle = "#1d1233aa";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  if (particle.shape === "pebble") {
    ctx.moveTo(-s * 0.6, -s * 0.2);
    ctx.lineTo(-s * 0.1, -s * 0.6);
    ctx.lineTo(s * 0.6, -s * 0.3);
    ctx.lineTo(s * 0.5, s * 0.4);
    ctx.lineTo(-s * 0.3, s * 0.5);
    ctx.closePath();
    ctx.fill();
  } else if (particle.shape === "feather") {
    ctx.ellipse(0, 0, s, s * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-s * 1.2, 0);
    ctx.lineTo(s * 0.9, 0);
    ctx.stroke();
  } else if (particle.shape === "cube") {
    ctx.rect(-s / 2, -s / 2, s, s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ffffff88";
    ctx.fillRect(-s / 2 + 1, -s / 2 + 1, s * 0.35, s * 0.35);
  } else if (particle.shape === "bolt") {
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * s * 0.6, Math.sin(a) * s * 0.6);
      else ctx.lineTo(Math.cos(a) * s * 0.6, Math.sin(a) * s * 0.6);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#1d1233";
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.22, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = "#2a1a14";
    ctx.ellipse(0, 0, s * 0.45, s * 0.75, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Sends coin icons from a screen point to a DOM target (the HUD coin badge), which bumps on arrival. */
export function flyCoins(fromX: number, fromY: number, target: HTMLElement | null, count: number): void {
  if (!target || prefersReducedMotion() || typeof document.body.animate !== "function") return;
  const rect = target.getBoundingClientRect();
  const dx = rect.left + rect.width / 2 - fromX;
  const dy = rect.top + rect.height / 2 - fromY;
  for (let i = 0; i < count; i += 1) {
    const coin = document.createElement("span");
    coin.className = "fly-coin";
    coin.textContent = "🪙";
    coin.style.left = `${fromX}px`;
    coin.style.top = `${fromY}px`;
    document.body.appendChild(coin);
    const animation = coin.animate([
      { transform: "translate(-50%, -50%) scale(.5)", opacity: 0 },
      { transform: `translate(-50%, -50%) translate(${(Math.random() - 0.5) * 70}px, ${-25 - Math.random() * 45}px) scale(1.15)`, opacity: 1, offset: 0.3 },
      { transform: `translate(-50%, -50%) translate(${dx}px, ${dy}px) scale(.7)`, opacity: 0.9 },
    ], { duration: 720 + i * 50, delay: i * 55, easing: "cubic-bezier(.55,0,.35,1)", fill: "both" });
    animation.onfinish = () => {
      coin.remove();
      target.classList.remove("bump");
      void target.offsetWidth;
      target.classList.add("bump");
    };
  }
}
