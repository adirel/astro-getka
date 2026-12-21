import { fireSprite, glowSprite, prefersReducedMotion, smokeSprite } from "./art";

type ParticleKind = "fire" | "glow" | "smoke" | "spark" | "debris" | "flash";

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

  clear(): void {
    this.particles = [];
    this.texts = [];
    this.shake = 0;
  }

  private add(particle: Partial<Particle> & Pick<Particle, "kind" | "x" | "y" | "life" | "size">): void {
    if (this.particles.length >= MAX_PARTICLES) return;
    this.particles.push({ vx: 0, vy: 0, age: 0, delay: 0, grow: 0, color: "#ffffff", angle: 0, spin: 0, ...particle });
  }

  /** Chain of fire puffs with sparks and smoke; `tint` adds a colored glow (e.g. a star's color). */
  explosion(x: number, y: number, radius: number, tint?: string): void {
    const puffs = Math.max(6, Math.min(22, Math.round(radius / 5)));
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
    this.sparks(x, y, Math.max(8, Math.min(36, Math.round(radius / 3))), tint ?? "#ffd27a", 180 + radius * 2.2);
    this.addShake(Math.min(9, radius / 10));
  }

  sparks(x: number, y: number, count: number, color: string, speed: number): void {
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
    this.particles = this.particles.filter((particle) => {
      if (particle.delay > 0) {
        particle.delay -= dt;
        return true;
      }
      particle.age += dt;
      if (particle.age >= particle.life) return false;
      const drag = particle.kind === "spark" ? 3.2 : particle.kind === "debris" ? 1.2 : 2;
      particle.vx -= particle.vx * Math.min(1, drag * dt);
      particle.vy -= particle.vy * Math.min(1, drag * dt);
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.angle += particle.spin * dt;
      return true;
    });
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
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    for (const particle of this.particles) {
      if (particle.delay > 0 || particle.kind === "smoke" || particle.kind === "debris") continue;
      const t = particle.age / particle.life;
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
