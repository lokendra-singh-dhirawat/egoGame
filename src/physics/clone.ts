/**
 * Copies a running simulation, so that the level checker can try several futures from the same moment.
 * Things that never change during play are marked with `share` and are referred to rather than copied.
 */
const shared = new WeakSet<object>();

export function share<T>(value: T): T {
  if (typeof value !== 'object' || value === null || shared.has(value)) return value;
  shared.add(value);
  for (const v of Object.values(value)) share(v);
  return value;
}

export function deepClone<T>(value: T, memo = new Map<object, unknown>()): T {
  if (typeof value !== 'object' || value === null || shared.has(value)) return value;
  const seen = memo.get(value);
  if (seen) return seen as T;
  if (Array.isArray(value)) {
    const out: unknown[] = new Array(value.length);
    memo.set(value, out);
    for (let i = 0; i < value.length; i++) out[i] = deepClone(value[i], memo);
    return out as T;
  }
  if (value instanceof Map) {
    const out = new Map();
    memo.set(value, out);
    for (const [k, v] of value) out.set(deepClone(k, memo), deepClone(v, memo));
    return out as T;
  }
  if (value instanceof Set) {
    const out = new Set();
    memo.set(value, out);
    for (const v of value) out.add(deepClone(v, memo));
    return out as T;
  }
  const out = Object.create(Object.getPrototypeOf(value));
  memo.set(value, out);
  for (const k in value) if (Object.prototype.hasOwnProperty.call(value, k)) out[k] = deepClone((value as Record<string, unknown>)[k], memo);
  return out;
}
