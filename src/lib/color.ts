export type RGB = [number, number, number];
export type Lab = [number, number, number];

const toLinear = (c: number) => {
  c /= 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const fromLinear = (c: number) => {
  const v = c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
  return Math.round(Math.min(1, Math.max(0, v)) * 255);
};

export function rgbToOklab([r, g, b]: RGB): Lab {
  const lr = toLinear(r), lg = toLinear(g), lb = toLinear(b);
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export function oklabToRgb([L, a, b]: Lab): RGB {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    fromLinear(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    fromLinear(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    fromLinear(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

export function oklch(lab: Lab) {
  const [L, a, b] = lab;
  const C = Math.hypot(a, b);
  let H = (Math.atan2(b, a) * 180) / Math.PI;
  if (H < 0) H += 360;
  return { L, C, H };
}

export const oklchString = (lab: Lab) => {
  const { L, C, H } = oklch(lab);
  return `oklch(${(L * 100).toFixed(1)}% ${C.toFixed(3)} ${C < 0.002 ? 0 : H.toFixed(1)})`;
};

export const hex = ([r, g, b]: RGB) =>
  '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');

export function parseHex(h: string): RGB | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(h.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function luminance([r, g, b]: RGB) {
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function contrast(a: RGB, b: RGB) {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Best text color (white or near-black) for a background, plus its WCAG ratio. */
export function textOn(bg: RGB) {
  const white: RGB = [255, 255, 255], ink: RGB = [17, 17, 17];
  const cw = contrast(bg, white), ci = contrast(bg, ink);
  return cw >= ci ? { color: '#ffffff', ratio: cw } : { color: '#111111', ratio: ci };
}

export const grade = (r: number) => (r >= 7 ? 'AAA' : r >= 4.5 ? 'AA' : r >= 3 ? 'AA large' : 'Fail');

const HUES: [number, string][] = [
  [20, 'rose'], [45, 'coral'], [70, 'amber'], [100, 'gold'], [125, 'lime'],
  [160, 'green'], [190, 'teal'], [225, 'cyan'], [255, 'sky'], [280, 'blue'],
  [305, 'indigo'], [330, 'violet'], [355, 'pink'], [361, 'rose'],
];

/** A short human-ish name, used for export variable names. */
export function colorName(lab: Lab) {
  const { L, C, H } = oklch(lab);
  const tone = L > 0.85 ? 'pale' : L > 0.7 ? 'light' : L < 0.3 ? 'deep' : L < 0.45 ? 'dark' : '';
  if (C < 0.03) {
    if (L > 0.93) return 'white';
    if (L < 0.2) return 'black';
    return (tone ? tone + '-' : '') + (C < 0.015 ? 'gray' : 'stone');
  }
  const hue = HUES.find(([max]) => H < max)![1];
  return (tone ? tone + '-' : '') + hue;
}
