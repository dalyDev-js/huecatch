import { colorName, hex, oklchString, type Lab, type RGB } from './color';

export type Color = { lab: Lab; rgb: RGB; share: number };

export function names(colors: Color[]) {
  const seen = new Map<string, number>();
  return colors.map((c) => {
    const n = colorName(c.lab);
    const k = (seen.get(n) ?? 0) + 1;
    seen.set(n, k);
    return k > 1 ? `${n}-${k}` : n;
  });
}

export const FORMATS = ['CSS', 'Tailwind', 'JSON', 'SVG'] as const;
export type Format = (typeof FORMATS)[number];

export function exportAs(fmt: Format, colors: Color[]) {
  const ns = names(colors);
  switch (fmt) {
    case 'CSS':
      return `:root {\n${colors.map((c, i) => `  --${ns[i]}: ${oklchString(c.lab)}; /* ${hex(c.rgb)} */`).join('\n')}\n}`;
    case 'Tailwind':
      return `@import "tailwindcss";\n\n@theme {\n${colors.map((c, i) => `  --color-${ns[i]}: ${oklchString(c.lab)};`).join('\n')}\n}`;
    case 'JSON':
      return JSON.stringify(
        colors.map((c, i) => ({ name: ns[i], hex: hex(c.rgb), oklch: oklchString(c.lab), share: +c.share.toFixed(3) })),
        null,
        2,
      );
    case 'SVG': {
      const w = 80;
      const rects = colors.map((c, i) => `  <rect x="${i * w}" width="${w}" height="120" fill="${hex(c.rgb)}"/>`).join('\n');
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${colors.length * w}" height="120">\n${rects}\n</svg>`;
    }
  }
}
