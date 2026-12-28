// Procedural seamless sheet of crayon pressure marks, built once on startup.
// Red: broad rubbed wax areas
// Green: broken point of a wax crayon
// Blue: paper tooth scratched/skipped through the colour
// Alpha: shorter second cross-pass over the first layer
import { T } from './math.js';

export function waxTexture(size = 512) {
  let state = 41529;
  const next = () => (state = (state * 16807) % 2147483647) / 2147483647;
  const mask = size - 1;
  const scale = size / 1024;
  const areaScale = scale * scale;
  const bytes = new Uint8Array(size * size * 4);

  function strokes(j, num, l, w, skew) {
    const bed = new Float32Array(size * size);
    const count = Math.round(num * areaScale);
    const lenBase = Math.max(4, l * scale);
    const wBase = Math.max(0.9, w * scale);

    for (let k = 0; k < count; k++) {
      let x = next() * size;
      const y = (next() * size) | 0;
      const length = Math.max(3, ((0.4 + next() * 1.2) * lenBase) | 0);
      const width = wBase * (0.37 + 1.05 * next());
      const sign = j === 2 ? 1 : next() > 0.52 ? 1 : -1;
      const slope = (next() - 0.5) * skew;
      const curve = (next() - 0.5) * 0.97 * skew;
      const load = (0.19 + next() * 0.96) * sign;
      let tip = 0.37 + next() * 0.55;

      for (let b = 0; b < length; b++) {
        const u = b / length;
        const t = u * (1 - u) * 4;
        tip = 0.83 * tip + 0.18 * next();
        x += slope + (u - 0.5) * curve + 0.29 * (next() - 0.5);
        const wth = width * (0.38 + 0.31 * t + 0.494 * tip);
        const lo = Math.floor(x - wth);
        const hi = Math.ceil(x + wth);
        const at = ((y + b) & mask) * size;
        const amount = load * (0.31 + 0.96 * tip) * Math.sqrt(Math.max(0, t));

        for (let col = lo; col <= hi; col++) {
          const z = (col - x) / wth;
          const falloff = 1 - z * z;
          if (falloff > 0) bed[at + (col & mask)] += falloff * amount;
        }
      }
    }

    let sum = 0;
    let sq = 0;
    for (let i = 0; i < bed.length; i++) {
      const val = bed[i];
      sum += val;
      sq += val * val;
    }
    const mean = sum / bed.length;
    const dev = Math.sqrt(Math.max(1e-6, sq / bed.length - mean * mean));

    for (let i = 0; i < bed.length; i++) {
      const tone = (bed[i] - mean) / dev;
      const out = j === 2 ? (tone - 0.08) * 0.184 : 0.5 + 0.192 * tone;
      bytes[i * 4 + j] = Math.round(255 * Math.min(1, Math.max(0, out)));
    }
  }

  strokes(0, 6912, 95, 6.78, 0.225);
  strokes(1, 47836, 38, 1.8, 0.314);
  strokes(2, 4933, 24, 1.73, 0.396);
  strokes(3, 80637, 13, 1.5, 0.628);

  const tex = new T.DataTexture(bytes, size, size, T.RGBAFormat);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}
