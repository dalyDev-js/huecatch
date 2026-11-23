# Huecatch

Pull a color palette out of any photo, right in your browser.

- Drop, paste, or pick an image (or try a built-in sample)
- k-means++ clustering in the **OKLab** color space, running in a **Web Worker**
- Each color shown in HEX and **OKLCH**, with its share of the image and a pin where it lives in the photo
- WCAG contrast badge for the best text color on each swatch
- Live UI preview built from the palette
- Export as CSS variables, a **Tailwind v4** `@theme` block, JSON, or SVG
- Shareable palette links (`#c=hex-hex-...`)
- Sorting animated with the **View Transitions API**

Nothing is uploaded: the image never leaves the page.

Built with Svelte 5 (runes) and Vite. Day 4 of Everyday App.

```bash
npm install
npm run dev
```
