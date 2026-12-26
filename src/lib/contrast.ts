/** Расчёт контраста по WCAG 2.x для цветов вида #rrggbb. */

function parseHex(hex: string): [number, number, number] {
  const match = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) throw new Error(`Ожидался цвет #rrggbb, получено: ${hex}`);
  const value = parseInt(match[1], 16);
  return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
}

function channelToLinear(channel: number): number {
  const c = channel / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function toHex(channels: number[]): string {
  return `#${channels.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`;
}

/**
 * Цвет, который получится, если положить `color` с прозрачностью `alpha` поверх `base`.
 * Так считаем подложки вида `bg-success/10`.
 */
export function mixHex(color: string, base: string, alpha: number): string {
  const top = parseHex(color);
  const bottom = parseHex(base);
  return toHex(top.map((c, i) => c * alpha + bottom[i] * (1 - alpha)));
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHex(hex).map(channelToLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const [lighter, darker] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (lighter + 0.05) / (darker + 0.05);
}
