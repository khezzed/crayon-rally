import * as T from '../vendor/three.module.js';
export { T };

export const pi = Math.PI;
export const tau = 2 * pi;
export const sin = Math.sin;
export const cos = Math.cos;
export const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const sat = x => Math.max(0, Math.min(1, x));
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const step = (a, b, x) => sat((x - a) / (b - a));
export const sm = (a, b, x) => {
  const f = step(a, b, x);
  return f * f * (3 - 2 * f);
};
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));

export function wrapAngle(a) {
  while (a > pi) a -= tau;
  while (a < -pi) a += tau;
  return a;
}

export function noise(n) {
  const x = sin(n * 77.13 + 212.7) * 1785.137;
  return x - Math.floor(x);
}

export function makeRng(seed = 72653) {
  let s = seed | 0;
  return (a = 0, b = 1) => {
    s = (s * 16807) % 2147483647;
    return lerp(a, b, s / 2147483647);
  };
}
