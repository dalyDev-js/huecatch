// Procedural sample "photos", drawn on a canvas so the app ships with no image assets.
type Draw = (g: CanvasRenderingContext2D, w: number, h: number, r: () => number) => void;

function rng(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

function grain(g: CanvasRenderingContext2D, w: number, h: number, r: () => number, amt = 18) {
  const img = g.getImageData(0, 0, w, h);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (r() - 0.5) * amt;
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
}

const ridge = (g: CanvasRenderingContext2D, w: number, h: number, r: () => number, base: number, amp: number, color: string) => {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, h);
  let y = base;
  for (let x = 0; x <= w; x += 8) {
    y += (r() - 0.5) * amp;
    y += (base - y) * 0.04;
    g.lineTo(x, y);
  }
  g.lineTo(w, h);
  g.fill();
};

const sunset: Draw = (g, w, h, r) => {
  const sky = g.createLinearGradient(0, 0, 0, h * 0.7);
  sky.addColorStop(0, '#2b1b4a');
  sky.addColorStop(0.45, '#c2456b');
  sky.addColorStop(0.8, '#f59a5b');
  sky.addColorStop(1, '#ffd38a');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  const sun = g.createRadialGradient(w * 0.62, h * 0.6, 0, w * 0.62, h * 0.6, h * 0.22);
  sun.addColorStop(0, '#fff3c4');
  sun.addColorStop(0.5, '#ffd36e');
  sun.addColorStop(1, 'rgba(255,190,110,0)');
  g.fillStyle = sun;
  g.fillRect(0, 0, w, h);
  ridge(g, w, h, r, h * 0.62, 26, '#7a3058');
  ridge(g, w, h, r, h * 0.72, 22, '#4a1f45');
  ridge(g, w, h, r, h * 0.84, 16, '#22132e');
  grain(g, w, h, r);
};

const lagoon: Draw = (g, w, h, r) => {
  const sky = g.createLinearGradient(0, 0, 0, h * 0.5);
  sky.addColorStop(0, '#7cc6e8');
  sky.addColorStop(1, '#d8f1f6');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h * 0.5);
  const sea = g.createLinearGradient(0, h * 0.45, 0, h);
  sea.addColorStop(0, '#1d8fa8');
  sea.addColorStop(0.5, '#29c1b6');
  sea.addColorStop(1, '#a7e8d4');
  g.fillStyle = sea;
  g.fillRect(0, h * 0.45, w, h);
  g.fillStyle = '#f1dfb4';
  g.beginPath();
  g.ellipse(w * 0.2, h * 1.02, w * 0.55, h * 0.22, 0, 0, Math.PI * 2);
  g.fill();
  for (let i = 0; i < 26; i++) {
    g.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.4})`;
    g.fillRect(r() * w, h * 0.5 + r() * h * 0.35, 20 + r() * 60, 2);
  }
  ridge(g, w, h * 0.47, r, h * 0.4, 14, '#2f6b4f');
  grain(g, w, h, r, 12);
};

const forest: Draw = (g, w, h, r) => {
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#dfe6d2');
  sky.addColorStop(1, '#9fb38d');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  const layers = ['#6f8f6a', '#4d7054', '#2f5040', '#1b3329'];
  layers.forEach((c, li) => {
    g.fillStyle = c;
    const base = h * (0.45 + li * 0.14);
    for (let x = -20; x < w + 20; x += 18 + r() * 22) {
      const th = 60 + r() * 120 + li * 30;
      g.beginPath();
      g.moveTo(x, base - th);
      g.lineTo(x - 16 - li * 4, base + 10);
      g.lineTo(x + 16 + li * 4, base + 10);
      g.fill();
    }
    g.fillRect(0, base, w, h);
  });
  g.fillStyle = '#c9772e';
  for (let i = 0; i < 40; i++) g.fillRect(r() * w, h * 0.9 + r() * h * 0.1, 4, 3);
  grain(g, w, h, r, 14);
};

export const SAMPLES: { name: string; draw: Draw }[] = [
  { name: 'Sunset', draw: sunset },
  { name: 'Lagoon', draw: lagoon },
  { name: 'Forest', draw: forest },
];

export function renderSample(i: number, w = 960, h = 640) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  SAMPLES[i].draw(c.getContext('2d')!, w, h, rng(1234 + i * 99));
  return c;
}
