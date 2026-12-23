import { pixelRatio } from "./art";
import { Effects } from "./effects";
import { drawFace } from "./faces";
import type { FaceLook } from "./faces";
import { play } from "./sfx";
import { WEAPON_STYLE } from "./weapons";
import type { Weapon } from "./weapons";

let closeActive: (() => void) | null = null;

export function closePreview(): void {
  closeActive?.();
}

function starPath(ctx: CanvasRenderingContext2D, radius: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? radius : radius * 0.5;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    if (i === 0) ctx.moveTo(Math.cos(angle) * r, Math.sin(angle) * r);
    else ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
  }
  ctx.closePath();
}

/**
 * Shop preview: fires the weapon at a dummy star in a looping demo with its trail, burst and sound.
 * Fully isolated from game state; it never touches coins or saves.
 */
export function openPreview(weapon: Weapon, font: string): void {
  closeActive?.();
  const style = WEAPON_STYLE[weapon.id];
  const overlay = document.createElement("div");
  overlay.className = "preview-overlay";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.innerHTML = `
    <div class="preview-card">
      <h3><span class="shop-icon">${weapon.emoji}</span> ${weapon.name}</h3>
      <canvas class="preview-canvas" aria-label="הדגמת ${weapon.name}"></canvas>
      <p class="preview-word">${style.word}</p>
      <button class="btn btn-primary preview-close" type="button">סגירה</button>
    </div>`;
  document.body.appendChild(overlay);
  const canvas = overlay.querySelector<HTMLCanvasElement>("canvas")!;
  const ctx = canvas.getContext("2d")!;
  const fx = new Effects();
  let raf = 0;
  let last = 0;
  let wait = 0.35;
  let flash = 0;
  let shot: { x: number; y: number; vx: number; vy: number; angle: number } | null = null;

  const close = (): void => {
    cancelAnimationFrame(raf);
    window.removeEventListener("keydown", onKey);
    overlay.remove();
    closeActive = null;
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.key === "Escape") close();
  };
  closeActive = close;
  window.addEventListener("keydown", onKey);
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay || (event.target as HTMLElement).closest(".preview-close")) close();
  });
  overlay.querySelector<HTMLButtonElement>(".preview-close")?.focus({ preventScroll: true });

  const loop = (now: number): void => {
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    const rect = canvas.getBoundingClientRect();
    const dpr = pixelRatio();
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const target = { x: width / 2, y: height * 0.32 };
    const radius = 24;

    if (!shot) {
      wait -= dt;
      if (wait <= 0) {
        const from = { x: width * 0.3, y: height - 16 };
        const dx = target.x - from.x;
        const dy = target.y - from.y;
        const length = Math.hypot(dx, dy) || 1;
        shot = { ...from, vx: (dx / length) * 420, vy: (dy / length) * 420, angle: 0 };
        play(style.launch);
      }
    } else {
      shot.x += shot.vx * dt;
      shot.y += shot.vy * dt;
      shot.angle += dt * (weapon.id === "dreidel" ? 18 : 0);
      fx.trail(shot.x, shot.y, style.trail, style.palette, shot.vx, shot.vy);
      if (Math.hypot(shot.x - target.x, shot.y - target.y) < radius + 10) {
        fx.weaponHit(shot.x, shot.y, weapon.blastRadius, style);
        fx.text(target.x, target.y - radius - 26, style.word, style.palette[0], 24);
        play(style.impact);
        flash = 1;
        shot = null;
        wait = 1.4;
      }
    }

    flash = Math.max(0, flash - dt * 2.5);
    const look: FaceLook = flash > 0 ? (style.special === "freeze" ? "frozen" : style.special === "boomerang" || style.special === "gragger" ? "dizzy" : "hurt") : "neutral";
    ctx.save();
    ctx.translate(target.x, target.y);
    const squash = 1 + flash * 0.2;
    ctx.scale(squash, 2 - squash);
    starPath(ctx, radius);
    ctx.fillStyle = "#ffe185";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#ffffffb8";
    ctx.stroke();
    drawFace(ctx, { radius, look, persona: "normal", themeIdle: null, blink: 0, gazeX: 0, gazeY: shot ? 1 : 0, sweat: false, charge: 0, simple: false });
    ctx.restore();

    if (shot) {
      ctx.save();
      ctx.translate(shot.x, shot.y);
      ctx.rotate(Math.atan2(shot.vy, shot.vx) + shot.angle);
      ctx.font = "26px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(weapon.emoji, 0, 0);
      ctx.restore();
    }
    fx.update(dt);
    fx.draw(ctx, font);
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
}
