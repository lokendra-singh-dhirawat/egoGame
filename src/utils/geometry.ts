export interface Pt { x: number; y: number }

export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function pathLength(pts: Pt[]): number {
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += dist(pts[i - 1], pts[i]);
  return total;
}

export function pointInPoly(p: Pt, poly: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

export function distToSegment(p: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 ? clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / len2, 0, 1) : 0;
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

/** Zero when the point is inside the polygon. */
export function distToPoly(p: Pt, poly: Pt[]): number {
  if (pointInPoly(p, poly)) return 0;
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) best = Math.min(best, distToSegment(p, poly[i], poly[(i + 1) % poly.length]));
  return best;
}

export function distToPath(p: Pt, path: Pt[]): number {
  if (path.length === 1) return dist(p, path[0]);
  let best = Infinity;
  for (let i = 1; i < path.length; i++) best = Math.min(best, distToSegment(p, path[i - 1], path[i]));
  return best;
}

/** Points along a polyline, no further than `step` apart. */
export function resample(path: Pt[], step: number): Pt[] {
  if (path.length < 2) return path.slice();
  const out: Pt[] = [path[0]];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const n = Math.max(1, Math.ceil(dist(a, b) / step));
    for (let k = 1; k <= n; k++) out.push({ x: lerp(a.x, b.x, k / n), y: lerp(a.y, b.y, k / n) });
  }
  return out;
}

/** Ramer-Douglas-Peucker simplification. */
export function simplify(path: Pt[], tolerance: number): Pt[] {
  if (path.length < 3) return path.slice();
  let worst = 0, index = 0;
  const a = path[0], b = path[path.length - 1];
  for (let i = 1; i < path.length - 1; i++) {
    const d = distToSegment(path[i], a, b);
    if (d > worst) { worst = d; index = i; }
  }
  if (worst <= tolerance) return [a, b];
  return [...simplify(path.slice(0, index + 1), tolerance).slice(0, -1), ...simplify(path.slice(index), tolerance)];
}

/** Takes the jitter out of a hand-drawn path without moving its ends. */
export function smooth(path: Pt[], passes = 2): Pt[] {
  let cur = path;
  for (let n = 0; n < passes; n++) {
    cur = cur.map((p, i) => {
      if (i === 0 || i === cur.length - 1) return p;
      const l = cur[i - 1], r = cur[i + 1];
      return { x: (l.x + 2 * p.x + r.x) / 4, y: (l.y + 2 * p.y + r.y) / 4 };
    });
  }
  return cur;
}

/** Catmull-Rom curve through control points; two points give a straight line. */
export function curveThrough(ctrl: Pt[], step = 8): Pt[] {
  if (ctrl.length < 3) return resample(ctrl, step);
  const out: Pt[] = [ctrl[0]];
  for (let i = 0; i < ctrl.length - 1; i++) {
    const p1 = ctrl[i], p2 = ctrl[i + 1];
    const p0 = ctrl[i - 1] ?? p1, p3 = ctrl[i + 2] ?? p2;
    const n = Math.max(2, Math.ceil(dist(p1, p2) / step));
    for (let k = 1; k <= n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
      out.push({ x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) });
    }
  }
  return out;
}

export function rectPoly(cx: number, cy: number, w: number, h: number, angle = 0): Pt[] {
  const c = Math.cos(angle), s = Math.sin(angle);
  return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]
    .map(([x, y]) => ({ x: cx + x * c - y * s, y: cy + x * s + y * c }));
}

export interface Box { x1: number; y1: number; x2: number; y2: number }
export function boxOf(pts: Pt[], pad = 0): Box {
  const b = { x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity };
  for (const p of pts) { b.x1 = Math.min(b.x1, p.x); b.y1 = Math.min(b.y1, p.y); b.x2 = Math.max(b.x2, p.x); b.y2 = Math.max(b.y2, p.y); }
  return { x1: b.x1 - pad, y1: b.y1 - pad, x2: b.x2 + pad, y2: b.y2 + pad };
}
export const inBox = (p: Pt, b: Box, pad = 0) => p.x >= b.x1 - pad && p.x <= b.x2 + pad && p.y >= b.y1 - pad && p.y <= b.y2 + pad;
export const boxesMeet = (a: Box, b: Box) => a.x1 <= b.x2 && a.x2 >= b.x1 && a.y1 <= b.y2 && a.y2 >= b.y1;

/** How far along a-b (0 to 1) it first crosses c-d, or Infinity. */
export function crossing(a: Pt, b: Pt, c: Pt, d: Pt): number {
  const rx = b.x - a.x, ry = b.y - a.y, sx = d.x - c.x, sy = d.y - c.y, den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-9) return Infinity;
  const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / den, u = ((c.x - a.x) * ry - (c.y - a.y) * rx) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : Infinity;
}
export const rad = (degrees: number) => (degrees * Math.PI) / 180;
