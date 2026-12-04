import type { LngLat } from '../../model/document';

/** Screen rectangle in label-layer pixels: x, y, width, height. */
export type Rect = readonly [number, number, number, number];

/** Greedy collision set (handoff §6.4): earlier items win, later ones hide if they would overlap. */
export class ReservedSpace {
  private readonly rects: Rect[] = [];

  reserve(rect: Rect) {
    this.rects.push(rect);
  }

  hits([x, y, w, h]: Rect) {
    return this.rects.some(([a, b, c, d]) => x < a + c && x + w > a && y < b + d && y + h > b);
  }
}

/**
 * Point at fraction `t` of a path's length. Distances use a local equirectangular approximation,
 * accurate enough to anchor a label on a street a few hundred metres long.
 */
export function pointAlong(path: readonly LngLat[], t: number): LngLat | null {
  if (path.length === 0) return null;
  if (path.length === 1) return path[0]!;
  const scale = Math.cos((path[0]![1] * Math.PI) / 180);
  const lengths: number[] = [];
  let total = 0;
  for (let i = 1; i < path.length; i += 1) {
    const [x0, y0] = path[i - 1]!;
    const [x1, y1] = path[i]!;
    const length = Math.hypot((x1 - x0) * scale, y1 - y0);
    lengths.push(length);
    total += length;
  }
  let remaining = Math.min(1, Math.max(0, t)) * total;
  for (let i = 0; i < lengths.length; i += 1) {
    const length = lengths[i]!;
    if (remaining <= length || i === lengths.length - 1) {
      const f = length === 0 ? 0 : Math.min(1, remaining / length);
      const [x0, y0] = path[i]!;
      const [x1, y1] = path[i + 1]!;
      return [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f];
    }
    remaining -= length;
  }
  return path.at(-1)!;
}

/** Display format for flows: thousands separators, at most one decimal, true minus sign. */
export function formatFlow(value: number) {
  const magnitude = Math.abs(value) < 1e-9 ? 0 : Math.abs(value);
  const text = magnitude.toLocaleString('en-US', { maximumFractionDigits: 1 });
  return value < 0 && magnitude > 0 ? `−${text}` : text;
}

/** Real, well-known places near MG Road, Bengaluru, at their real coordinates. Names only. */
export const BENGALURU_DISTRICTS: readonly { name: string; at: LngLat }[] = [
  { name: 'CUBBON PARK', at: [77.5952, 12.9763] },
  { name: 'MG ROAD', at: [77.6070, 12.9752] },
  { name: 'BRIGADE ROAD', at: [77.6065, 12.9705] },
  { name: 'ULSOOR', at: [77.6195, 12.9810] },
];
