<script lang="ts">
  import { flushSync, onMount } from 'svelte';
  import { grade, hex, oklch, oklchString, parseHex, rgbToOklab, textOn } from './lib/color';
  import { exportAs, FORMATS, names, type Format } from './lib/exporters';
  import { renderSample, SAMPLES } from './lib/samples';
  import type { Request, Response, Swatch } from './lib/quantize.worker';
  import Worker from './lib/quantize.worker?worker';

  type Sort = 'share' | 'light' | 'hue';

  let imgUrl = $state<string | null>(null);
  let aspect = $state(3 / 2);
  let pixels = $state.raw<ImageData | null>(null);
  let swatches = $state<(Swatch & { pinned?: boolean })[]>([]);
  let k = $state(6);
  let sort = $state<Sort>('share');
  let fmt = $state<Format>('CSS');
  let busy = $state(false);
  let ms = $state(0);
  let dragging = $state(false);
  let hovered = $state<number | null>(null);
  let toast = $state('');
  let fromLink = $state(false);
  let fileInput: HTMLInputElement;

  const worker = new Worker();
  let reqId = 0;
  worker.onmessage = (e: MessageEvent<Response>) => {
    if (e.data.id !== reqId) return;
    swatches = e.data.swatches;
    ms = e.data.ms;
    busy = false;
  };

  function analyze() {
    if (!pixels) return;
    busy = true;
    const msg: Request = { id: ++reqId, data: pixels.data, width: pixels.width, height: pixels.height, k };
    worker.postMessage(msg);
  }

  async function loadBitmap(src: ImageBitmap | HTMLCanvasElement, url: string) {
    const max = 420;
    const scale = Math.min(1, max / Math.max(src.width, src.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(src.width * scale));
    c.height = Math.max(1, Math.round(src.height * scale));
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(src, 0, 0, c.width, c.height);
    pixels = g.getImageData(0, 0, c.width, c.height);
    if (imgUrl?.startsWith('blob:')) URL.revokeObjectURL(imgUrl);
    imgUrl = url;
    aspect = src.width / src.height;
    fromLink = false;
    history.replaceState(null, '', location.pathname);
    analyze();
  }

  async function loadFile(file: File | Blob | null | undefined) {
    if (!file || !file.type.startsWith('image/')) {
      flash('That file is not an image');
      return;
    }
    try {
      const bmp = await createImageBitmap(file);
      await loadBitmap(bmp, URL.createObjectURL(file));
    } catch {
      flash('Could not read that image');
    }
  }

  function loadSample(i: number) {
    const c = renderSample(i);
    c.toBlob((b) => b && loadBitmap(c, URL.createObjectURL(b)));
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    dragging = false;
    loadFile(e.dataTransfer?.files[0]);
  }

  function onPaste(e: ClipboardEvent) {
    const item = [...(e.clipboardData?.items ?? [])].find((i) => i.type.startsWith('image/'));
    if (item) loadFile(item.getAsFile());
  }

  let flashTimer: ReturnType<typeof setTimeout>;
  function flash(msg: string) {
    toast = msg;
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => (toast = ''), 1800);
  }

  async function copy(text: string, label = text) {
    try {
      await navigator.clipboard.writeText(text);
      flash(`Copied ${label}`);
    } catch {
      flash('Clipboard is blocked here');
    }
  }

  // View Transitions make re-sorting slide swatches into place.
  function setSort(s: Sort) {
    const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    if (doc.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      doc.startViewTransition(() => flushSync(() => (sort = s)));
    } else sort = s;
  }

  const sorted = $derived.by(() => {
    const list = swatches.map((s, i) => ({ ...s, i }));
    if (sort === 'light') list.sort((a, b) => b.lab[0] - a.lab[0]);
    if (sort === 'hue') list.sort((a, b) => oklch(a.lab).H - oklch(b.lab).H);
    return list;
  });
  const labels = $derived(names(sorted));
  const code = $derived(sorted.length ? exportAs(fmt, sorted) : '');

  // A tiny UI preview built from the palette: darkest = surface, lightest = text, most vivid = accent.
  const preview = $derived.by(() => {
    if (swatches.length < 2) return null;
    const byL = [...swatches].sort((a, b) => a.lab[0] - b.lab[0]);
    const bg = byL[0], fg = byL[byL.length - 1];
    const rest = byL.slice(1, -1);
    const accent = (rest.length ? rest : byL).reduce((a, b) => (oklch(b.lab).C > oklch(a.lab).C ? b : a));
    const muted = rest[Math.floor(rest.length / 2)] ?? fg;
    return { bg: hex(bg.rgb), fg: hex(fg.rgb), accent: hex(accent.rgb), accentText: textOn(accent.rgb).color, muted: hex(muted.rgb) };
  });

  function shareLink() {
    const h = '#c=' + sorted.map((s) => hex(s.rgb).slice(1)).join('-');
    history.replaceState(null, '', h);
    copy(location.href, 'share link');
  }

  function readHash() {
    const m = /c=([0-9a-f-]+)/i.exec(location.hash);
    if (!m) return;
    const cols = m[1].split('-').map(parseHex).filter((c) => c !== null).slice(0, 12);
    if (!cols.length) return;
    swatches = cols.map((rgb) => ({ rgb, lab: rgbToOklab(rgb), share: 1 / cols.length, x: 0, y: 0 }));
    fromLink = true;
  }

  function setK(v: number) {
    k = v;
    analyze();
  }

  onMount(() => {
    readHash();
    if (!fromLink) loadSample(0);
    return () => worker.terminate();
  });
</script>

<svelte:window onpaste={onPaste} ondragover={(e) => { e.preventDefault(); dragging = true; }} ondrop={onDrop} />

<header>
  <div class="brand">
    <span class="logo" aria-hidden="true"><i></i><i></i><i></i></span>
    <h1>Huecatch</h1>
  </div>
  <p class="tag">Pull a palette out of any photo. Nothing leaves your browser.</p>
</header>

<main>
  <section class="stage">
    <div
      class="drop"
      class:dragging
      role="button"
      tabindex="0"
      aria-label="Choose an image"
      style:aspect-ratio={imgUrl ? aspect : undefined}
      ondragleave={() => (dragging = false)}
      onclick={() => fileInput.click()}
      onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && fileInput.click()}
    >
      {#if imgUrl}
        <img src={imgUrl} alt="Your source" />
        {#each swatches as s, i}
          <span
            class="pin"
            class:hot={hovered === i}
            style:left="{Math.min(97, Math.max(3, s.x * 100))}%"
            style:top="{Math.min(95, Math.max(5, s.y * 100))}%"
            style:background={hex(s.rgb)}
          ></span>
        {/each}
        <span class="hint">Drop, paste or click for another image</span>
      {:else}
        <div class="empty">
          <strong>{fromLink ? 'Shared palette' : 'Drop an image here'}</strong>
          <span>{fromLink ? 'Add your own photo to catch a new one.' : 'or paste it, or click to choose a file'}</span>
        </div>
      {/if}
      {#if dragging}<div class="veil">Release to catch colors</div>{/if}
    </div>
    <input bind:this={fileInput} type="file" accept="image/*" hidden onchange={(e) => loadFile(e.currentTarget.files?.[0])} />

    <div class="samples">
      <span>Try a sample:</span>
      {#each SAMPLES as s, i}
        <button class="chip" onclick={() => loadSample(i)}>{s.name}</button>
      {/each}
    </div>
  </section>

  <section class="side">
    <div class="controls">
      <label class="count">
        <span>Colors <b>{k}</b></span>
        <input
          type="range"
          min="3"
          max="10"
          value={k}
          disabled={!pixels}
          oninput={(e) => setK(+e.currentTarget.value)}
        />
      </label>
      <div class="seg" role="group" aria-label="Sort">
        {#each [['share', 'Dominant'], ['light', 'Light'], ['hue', 'Hue']] as [v, l]}
          <button class:on={sort === v} onclick={() => setSort(v as Sort)}>{l}</button>
        {/each}
      </div>
    </div>

    <div class="strip" class:busy>
      {#each sorted as s, j (s.i)}
        <button
          class="bar"
          style:flex-grow={sort === 'share' ? Math.max(s.share, 0.04) : 1}
          style:background={hex(s.rgb)}
          style:view-transition-name="bar-{s.i}"
          title={hex(s.rgb)}
          aria-label="Copy {hex(s.rgb)}"
          onmouseenter={() => (hovered = s.i)}
          onmouseleave={() => (hovered = null)}
          onclick={() => copy(hex(s.rgb))}
        ></button>
      {/each}
    </div>

    <ul class="list">
      {#each sorted as s, j (s.i)}
        {@const t = textOn(s.rgb)}
        <li
          class:hot={hovered === s.i}
          style:view-transition-name="row-{s.i}"
          onmouseenter={() => (hovered = s.i)}
          onmouseleave={() => (hovered = null)}
        >
          <button class="dot" style:background={hex(s.rgb)} style:color={t.color} onclick={() => copy(hex(s.rgb))} aria-label="Copy {hex(s.rgb)}">Aa</button>
          <div class="meta">
            <span class="name">{labels[j].replace(/-/g, " ")}</span>
            <span class="codes">
              <button onclick={() => copy(hex(s.rgb))}>{hex(s.rgb)}</button>
              <button onclick={() => copy(oklchString(s.lab))}>{oklchString(s.lab)}</button>
            </span>
          </div>
          <div class="nums">
            {#if !fromLink}<span class="share">{(s.share * 100).toFixed(0)}%</span>{/if}
            <span class="badge" class:fail={t.ratio < 3} title="Contrast of {t.color === '#ffffff' ? 'white' : 'dark'} text on this color">
              {t.ratio.toFixed(1)} {grade(t.ratio)}
            </span>
          </div>
        </li>
      {/each}
    </ul>
    {#if ms && !fromLink}<p class="stat">Clustered in OKLab in {ms.toFixed(0)} ms</p>{/if}

    {#if preview}
      <div class="preview" style:background={preview.bg} style:color={preview.fg}>
        <small style:color={preview.muted}>Preview</small>
        <h2>Your palette, as a UI</h2>
        <p>Darkest color as the surface, lightest as text, most vivid as the accent.</p>
        <span class="cta" style:background={preview.accent} style:color={preview.accentText}>Looks good</span>
      </div>
    {/if}

    <div class="export">
      <div class="tabs" role="tablist">
        {#each FORMATS as f}
          <button role="tab" aria-selected={fmt === f} class:on={fmt === f} onclick={() => (fmt = f)}>{f}</button>
        {/each}
      </div>
      <pre><code>{code}</code></pre>
      <div class="actions">
        <button class="primary" disabled={!code} onclick={() => copy(code, fmt)}>Copy {fmt}</button>
        <button disabled={!code} onclick={shareLink}>Copy share link</button>
      </div>
    </div>
  </section>
</main>

<footer>built by <a href="https://eldaly.me" target="_blank" rel="noopener">eldaly.me</a></footer>

{#if toast}<div class="toast" role="status">{toast}</div>{/if}
