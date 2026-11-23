import { rgbToOklab, oklabToRgb, type Lab, type RGB } from './color';

export type Swatch = { lab: Lab; rgb: RGB; share: number; x: number; y: number };
export type Request = { id: number; data: Uint8ClampedArray; width: number; height: number; k: number };
export type Response = { id: number; swatches: Swatch[]; ms: number };

// Small deterministic PRNG so the same photo gives the same palette.
function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const d2 = (p: Float32Array, i: number, c: Lab) => {
  const a = p[i] - c[0], b = p[i + 1] - c[1], d = p[i + 2] - c[2];
  return a * a + b * b + d * d;
};

self.onmessage = (e: MessageEvent<Request>) => {
  const t0 = performance.now();
  const { id, data, width, height, k } = e.data;
  const total = width * height;
  const step = Math.max(1, Math.floor(total / 60000));

  const pts: number[] = [];
  const pos: number[] = [];
  for (let i = 0; i < total; i += step) {
    const o = i * 4;
    if (data[o + 3] < 128) continue;
    pts.push(...rgbToOklab([data[o], data[o + 1], data[o + 2]]));
    pos.push(i);
  }
  const P = new Float32Array(pts);
  const n = pos.length;
  if (n === 0) return self.postMessage({ id, swatches: [], ms: 0 } satisfies Response);

  const rand = mulberry32(n * 31 + k);
  // k-means++ seeding
  const centers: Lab[] = [];
  const first = Math.floor(rand() * n) * 3;
  centers.push([P[first], P[first + 1], P[first + 2]]);
  const dist = new Float32Array(n).fill(Infinity);
  while (centers.length < k) {
    const c = centers[centers.length - 1];
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const v = d2(P, i * 3, c);
      if (v < dist[i]) dist[i] = v;
      sum += dist[i];
    }
    if (sum === 0) break;
    let r = rand() * sum, pick = 0;
    for (; pick < n - 1; pick++) { r -= dist[pick]; if (r <= 0) break; }
    centers.push([P[pick * 3], P[pick * 3 + 1], P[pick * 3 + 2]]);
  }

  const assign = new Uint8Array(n);
  for (let iter = 0; iter < 24; iter++) {
    const acc = centers.map(() => [0, 0, 0, 0]);
    let moved = 0;
    for (let i = 0; i < n; i++) {
      let best = 0, bd = Infinity;
      for (let c = 0; c < centers.length; c++) {
        const v = d2(P, i * 3, centers[c]);
        if (v < bd) { bd = v; best = c; }
      }
      if (assign[i] !== best) { assign[i] = best; moved++; }
      const a = acc[best];
      a[0] += P[i * 3]; a[1] += P[i * 3 + 1]; a[2] += P[i * 3 + 2]; a[3]++;
    }
    acc.forEach((a, c) => { if (a[3]) centers[c] = [a[0] / a[3], a[1] / a[3], a[2] / a[3]]; });
    if (iter > 2 && moved < n * 0.001) break;
  }

  // Count and find the real pixel nearest each center (used for the pin on the photo).
  const count = new Array(centers.length).fill(0);
  const nearest = centers.map(() => ({ d: Infinity, i: 0 }));
  for (let i = 0; i < n; i++) {
    const c = assign[i];
    count[c]++;
    const v = d2(P, i * 3, centers[c]);
    if (v < nearest[c].d) nearest[c] = { d: v, i };
  }

  const swatches: Swatch[] = centers
    .map((lab, c) => {
      const p = pos[nearest[c].i];
      return {
        lab,
        rgb: oklabToRgb(lab),
        share: count[c] / n,
        x: ((p % width) + 0.5) / width,
        y: (Math.floor(p / width) + 0.5) / height,
      };
    })
    .filter((s) => s.share > 0)
    .sort((a, b) => b.share - a.share);

  self.postMessage({ id, swatches, ms: performance.now() - t0 } satisfies Response);
};
