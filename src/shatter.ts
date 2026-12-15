interface Shard {
  edge: [number, number, number, number];
  angle: number;
  speed: number;
  spin: number;
}

export interface Burst {
  x: number;
  y: number;
  age: number;
  radius: number;
  size: number;
  sprite: HTMLCanvasElement;
  shards: Shard[];
}

export const BURST_DURATION = 0.55;
const SPRITE_SIZE = 64;
const sprites = new Map<string, HTMLCanvasElement>();

export function createBurst(x: number, y: number, radius: number, size: number, emoji: string): Burst {
  let sprite = sprites.get(emoji);
  if (!sprite) {
    sprite = document.createElement("canvas");
    sprite.width = sprite.height = SPRITE_SIZE;
    const ctx = sprite.getContext("2d")!;
    ctx.font = "48px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(emoji, SPRITE_SIZE / 2, SPRITE_SIZE / 2);
    sprites.set(emoji, sprite);
  }

  const spread = Math.max(28, radius * 0.65);
  const edges = Array.from({ length: 8 }, (_, i) => {
    const angle = (i + Math.random() * 0.4) * Math.PI / 4;
    const reach = 0.51 / Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle)));
    return { angle, x: Math.cos(angle) * reach, y: Math.sin(angle) * reach };
  });
  const shards = edges.map(({ angle, x, y }, i): Shard => {
    const next = edges[(i + 1) % edges.length];
    return {
      edge: [x, y, next.x, next.y],
      angle: angle + Math.PI / 8,
      speed: spread * (0.6 + Math.random() * 0.6) / BURST_DURATION,
      spin: (Math.random() - 0.5) * 11,
    };
  });
  return { x, y, age: 0, radius, size, sprite, shards };
}

export function drawBurst(ctx: CanvasRenderingContext2D, burst: Burst): void {
  const progress = burst.age / BURST_DURATION;
  const fade = 1 - progress;
  ctx.save();
  ctx.globalAlpha = fade * 0.75;
  ctx.strokeStyle = "#ffcf8a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(burst.x, burst.y, burst.radius * (1 - fade * fade), 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = Math.min(1, fade * 1.8);
  for (const { edge: [x1, y1, x2, y2], angle, speed, spin } of burst.shards) {
    const distance = speed * burst.age;
    const size = burst.size;
    ctx.save();
    ctx.translate(burst.x + Math.cos(angle) * distance, burst.y + Math.sin(angle) * distance);
    ctx.rotate(spin * burst.age);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(x1 * size, y1 * size);
    ctx.lineTo(x2 * size, y2 * size);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(burst.sprite, -size / 2, -size / 2, size, size);
    ctx.restore();
  }
  ctx.restore();
}
