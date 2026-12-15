export function impactStats(
  weapon: { damage: number; blastRadius: number; blastRatio: number },
  upgrades: number,
) {
  const scaledDamage = weapon.damage * (10 + upgrades) / 10;
  return {
    direct: Math.floor(scaledDamage),
    radius: weapon.blastRadius + upgrades * 3,
    peak: scaledDamage * weapon.blastRatio,
  };
}

export function splashDamage(distance: number, radius: number, peak: number): number {
  if (distance >= radius) return 0;
  return Math.max(1, Math.round(peak * (1 - distance / radius)));
}
