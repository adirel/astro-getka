import { createLayer, pixelRatio } from "./art";

let forkSprite: HTMLCanvasElement | null = null;
let forkRatio = 0;
const FORK_W = 90;
const FORK_H = 104;
const FORK_X = FORK_W / 2;
const FORK_Y = 10;

function paintFork(dpr: number): HTMLCanvasElement {
  const { canvas, ctx } = createLayer(FORK_W, FORK_H, dpr);
  ctx.translate(FORK_X, FORK_Y);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const path = new Path2D();
  path.moveTo(-21, 0);
  path.quadraticCurveTo(-24, 34, 0, 50);
  path.moveTo(21, 0);
  path.quadraticCurveTo(24, 34, 0, 50);
  path.moveTo(0, 48);
  path.lineTo(0, 90);
  ctx.strokeStyle = "#4a2a16";
  ctx.lineWidth = 14;
  ctx.stroke(path);
  const wood = ctx.createLinearGradient(-24, 0, 24, 0);
  wood.addColorStop(0, "#8a5129");
  wood.addColorStop(0.45, "#c98a4b");
  wood.addColorStop(1, "#7a4421");
  ctx.strokeStyle = wood;
  ctx.lineWidth = 10;
  ctx.stroke(path);
  ctx.save();
  ctx.translate(-2, -1);
  ctx.strokeStyle = "#f2c08655";
  ctx.lineWidth = 2.5;
  ctx.stroke(path);
  ctx.restore();
  ctx.strokeStyle = "#5c341a88";
  ctx.lineWidth = 1;
  for (const [x1, y1, x2, y2] of [[-1, 58, 1, 70], [1, 74, -1, 84], [-20, 14, -18, 26], [19, 18, 21, 30], [-12, 40, -6, 45]]) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  for (const x of [-21, 21]) {
    ctx.fillStyle = "#3c2a3a";
    ctx.beginPath();
    ctx.roundRect(x - 7, 4, 14, 11, 4);
    ctx.fill();
    ctx.strokeStyle = "#e8c48b99";
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 2]);
    ctx.beginPath();
    ctx.moveTo(x - 5, 9.5);
    ctx.lineTo(x + 5, 9.5);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.fillStyle = "#3c2a3a";
  ctx.beginPath();
  ctx.roundRect(-8, 66, 16, 14, 4);
  ctx.fill();
  return canvas;
}

function drawBand(ctx: CanvasRenderingContext2D, fromX: number, fromY: number, toX: number, toY: number, width: number): void {
  ctx.strokeStyle = "#8f2318";
  ctx.lineWidth = width + 1.5;
  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  ctx.lineTo(toX, toY);
  ctx.stroke();
  ctx.strokeStyle = "#e0523c";
  ctx.lineWidth = width;
  ctx.stroke();
}

/** Slingshot whose rubber thins as it stretches; (x, y) is the rest point between the prong tips. */
export function drawSlingshot(ctx: CanvasRenderingContext2D, x: number, y: number, drag: { x: number; y: number } | null, emoji: string, font: string): void {
  const dpr = pixelRatio();
  if (!forkSprite || forkRatio !== dpr) {
    forkSprite = paintFork(dpr);
    forkRatio = dpr;
  }
  const rest = { x, y: y + 22 };
  const pull = drag ?? rest;
  const stretch = Math.min(1, Math.hypot(pull.x - rest.x, pull.y - rest.y) / 130);
  const band = 5.5 - stretch * 3;

  ctx.save();
  ctx.fillStyle = "#00000059";
  ctx.beginPath();
  ctx.ellipse(x, y + 88, 34, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  if (drag) {
    const dx = x - pull.x;
    const dy = y - pull.y;
    const length = Math.hypot(dx, dy) || 1;
    ctx.fillStyle = "#ffffff";
    for (let i = 1; i <= 9; i += 1) {
      const distance = i * (14 + stretch * 10);
      ctx.globalAlpha = (1 - i / 10) * 0.75 * stretch;
      ctx.beginPath();
      ctx.arc(x + (dx / length) * distance, y + (dy / length) * distance, 2.6 - i * 0.18, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  ctx.lineCap = "round";
  drawBand(ctx, x - 21, y + 8, pull.x, pull.y, band);
  ctx.drawImage(forkSprite, x - FORK_X, y - FORK_Y + 2, FORK_W, FORK_H);

  const angle = Math.atan2(pull.y - y, pull.x - x);
  ctx.save();
  ctx.translate(pull.x, pull.y);
  ctx.rotate(angle + Math.PI / 2);
  ctx.fillStyle = "#5a3a2a";
  ctx.beginPath();
  ctx.ellipse(0, 4, 14, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.font = `26px ${font}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(emoji, pull.x, pull.y);
  drawBand(ctx, x + 21, y + 8, pull.x, pull.y, band);

  if (!drag) {
    ctx.fillStyle = "#ffffffaa";
    ctx.font = `13px ${font}`;
    ctx.fillText("משכו לכאן", x, y + 112);
  }
  ctx.restore();
}

export type Mood = "idle" | "aim" | "cheer" | "sad" | "hurt";

export class Astronaut {
  private mood: Mood = "idle";
  private moodTimer = 0;
  private time = 0;
  private blinkIn = 2.5;

  feel(mood: Exclude<Mood, "idle" | "aim">, seconds: number): void {
    // A hurt reaction is never overridden by a quick sigh from a missed shot.
    if (this.mood === "hurt" && mood === "sad" && this.moodTimer > 0) return;
    this.mood = mood;
    this.moodTimer = seconds;
  }

  update(dt: number): void {
    this.time += dt;
    this.moodTimer -= dt;
    if (this.moodTimer <= 0) this.mood = "idle";
    this.blinkIn -= dt;
    if (this.blinkIn < -0.12) this.blinkIn = 2 + Math.random() * 3;
  }

  /** Draws the astronaut standing with feet at (x, y), looking toward (lookX, lookY). */
  draw(ctx: CanvasRenderingContext2D, x: number, y: number, aiming: boolean, lookX: number, lookY: number): void {
    const mood: Mood = this.mood === "idle" && aiming ? "aim" : this.mood;
    const t = this.time;
    let offsetX = 0;
    let offsetY = -Math.abs(Math.sin(t * 2)) * 1.5;
    let lean = 0;
    if (mood === "cheer") offsetY = -Math.abs(Math.sin(t * 11)) * 11;
    if (mood === "hurt") offsetX = Math.sin(t * 70) * 3;
    if (mood === "sad") {
      lean = 0.08;
      offsetY = 2;
    }

    ctx.save();
    ctx.fillStyle = "#00000059";
    ctx.beginPath();
    ctx.ellipse(x, y + 2, 20 - Math.abs(offsetY) * 0.6, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(x + offsetX, y + offsetY);
    ctx.rotate(lean);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    ctx.fillStyle = "#8d98b3";
    ctx.beginPath();
    ctx.roundRect(-16, -46, 32, 28, 8);
    ctx.fill();

    const suit = ctx.createLinearGradient(-14, 0, 14, 0);
    suit.addColorStop(0, "#ffffff");
    suit.addColorStop(1, "#b9c3dc");
    ctx.strokeStyle = suit;
    ctx.lineWidth = 8;
    const step = mood === "cheer" ? Math.sin(t * 11) * 3 : 0;
    ctx.beginPath();
    ctx.moveTo(-6, -18);
    ctx.lineTo(-7 - step, -4);
    ctx.moveTo(6, -18);
    ctx.lineTo(7 + step, -4);
    ctx.stroke();
    ctx.fillStyle = "#3b4466";
    ctx.beginPath();
    ctx.roundRect(-13 - step, -6, 11, 7, 3);
    ctx.roundRect(2 + step, -6, 11, 7, 3);
    ctx.fill();

    ctx.fillStyle = suit;
    ctx.beginPath();
    ctx.roundRect(-13, -42, 26, 27, 10);
    ctx.fill();
    ctx.fillStyle = "#2a3358";
    ctx.beginPath();
    ctx.roundRect(-7, -35, 14, 9, 3);
    ctx.fill();
    const blinkOn = Math.sin(t * 5) > 0;
    ctx.fillStyle = blinkOn ? "#7af2d1" : "#2f8f7a";
    ctx.beginPath();
    ctx.arc(-3, -30.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = blinkOn ? "#ff9b6b" : "#ffd36b";
    ctx.beginPath();
    ctx.arc(3, -30.5, 1.8, 0, Math.PI * 2);
    ctx.fill();

    const arms: Record<Mood, [number, number, number, number]> = {
      idle: [-19, -22 + Math.sin(t * 2) * 1.5, 19, -22 - Math.sin(t * 2) * 1.5],
      aim: [-18, -24, 24, -46],
      cheer: [-21 - Math.sin(t * 11) * 3, -58, 21 + Math.sin(t * 11) * 3, -58],
      sad: [-14, -15, 14, -15],
      hurt: [-24, -42, 24, -42],
    };
    const [lx, ly, rx, ry] = arms[mood];
    ctx.strokeStyle = suit;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-10, -36);
    ctx.lineTo(lx, ly);
    ctx.moveTo(10, -36);
    ctx.lineTo(rx, ry);
    ctx.stroke();
    ctx.fillStyle = "#ff8a3d";
    ctx.beginPath();
    ctx.arc(lx, ly, 4.2, 0, Math.PI * 2);
    ctx.moveTo(rx + 4.2, ry);
    ctx.arc(rx, ry, 4.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#c8d0e6";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(6, -70);
    ctx.lineTo(9, -80);
    ctx.stroke();
    ctx.fillStyle = Math.sin(t * 4) > 0 ? "#ff5d7a" : "#ffb3c1";
    ctx.beginPath();
    ctx.arc(9, -81, 2.6, 0, Math.PI * 2);
    ctx.fill();

    const helmet = ctx.createRadialGradient(-6, -62, 2, 0, -55, 19);
    helmet.addColorStop(0, "#ffffff");
    helmet.addColorStop(1, "#aeb8d3");
    ctx.fillStyle = helmet;
    ctx.beginPath();
    ctx.arc(0, -55, 17.5, 0, Math.PI * 2);
    ctx.fill();
    const visor = ctx.createLinearGradient(0, -66, 0, -45);
    visor.addColorStop(0, "#22336e");
    visor.addColorStop(1, "#0a1130");
    ctx.fillStyle = visor;
    ctx.beginPath();
    ctx.ellipse(0, -55, 13, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffffff80";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -55, 10, 7.5, 0, Math.PI * 1.1, Math.PI * 1.45);
    ctx.stroke();

    const look = Math.atan2(lookY - (y - 55), lookX - x);
    const ex = Math.cos(look) * 2;
    const ey = Math.sin(look) * 1.5;
    ctx.strokeStyle = "#e9fbff";
    ctx.fillStyle = "#e9fbff";
    ctx.lineWidth = 2;
    if (mood === "cheer") {
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(side * 4.5, -54, 2.6, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      }
    } else if (mood === "hurt") {
      for (const side of [-1, 1]) {
        const cx = side * 4.5;
        ctx.beginPath();
        ctx.moveTo(cx + side * 2.5, -58);
        ctx.lineTo(cx - side * 2.5, -55);
        ctx.lineTo(cx + side * 2.5, -52);
        ctx.stroke();
      }
    } else if (this.blinkIn < 0) {
      ctx.beginPath();
      ctx.moveTo(-7, -55);
      ctx.lineTo(-2, -55);
      ctx.moveTo(2, -55);
      ctx.lineTo(7, -55);
      ctx.stroke();
    } else {
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(side * 4.5 + ex, -55 + ey, 2.1, mood === "sad" ? 1.6 : 2.9, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      if (mood === "sad") {
        ctx.beginPath();
        ctx.moveTo(-7, -60);
        ctx.lineTo(-2, -58.5);
        ctx.moveTo(7, -60);
        ctx.lineTo(2, -58.5);
        ctx.stroke();
        ctx.fillStyle = "#7fd3ff";
        ctx.beginPath();
        ctx.arc(6, -50 + ((t * 18) % 6), 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}
