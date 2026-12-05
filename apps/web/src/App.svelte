<script lang="ts">
  import {
    createLayers,
    DEFAULT_SETTINGS,
    evenSize,
    FORMATS,
    loadSettings,
    MAX_SIDE,
    MIN_SIDE,
    PROFILES,
    parseHex,
    renderMat,
    resolveSettings,
    type Settings,
  } from '@cmw/core';

  const presets = ['#C9540F', '#1D7A55', '#1F3A5F', '#111111', '#E8E2D6', '#FFE600'];

  const levels = [
    { id: 'graphic', label: 'Grafica 3:1' },
    { id: 'AA', label: 'AA 4,5:1' },
    { id: 'AAA', label: 'AAA 7:1' },
  ] as const;

  const STORE = 'cmw-settings';

  function readSaved(): Settings {
    try {
      const raw = localStorage.getItem(STORE);
      return loadSettings(raw ? JSON.parse(raw) : null);
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  let canvas: HTMLCanvasElement;
  let settings = $state<Settings>(readSaved());
  let hexInput = $state(readSaved().background);
  let error = $state('');

  const resolved = $derived(resolveSettings(settings));
  const screen = $derived(resolved.screen);
  const format = $derived(FORMATS.find((f) => f.id === settings.format) ?? FORMATS[0]);
  const manualFg = $derived(settings.foreground !== '');

  // save every change in this browser (it may fail in private windows: that's fine)
  $effect(() => {
    const json = JSON.stringify(settings);
    try {
      localStorage.setItem(STORE, json);
    } catch {
      /* nothing to do */
    }
  });

  // draw: wait for the fonts needed by the current text, then render
  let job = 0;
  $effect(() => {
    const r = resolved;
    const { width: w, height: h, reserve } = r.screen;
    const id = ++job;
    const text = [...r.content.title, ...r.content.caption, ...r.content.label].join(' ');
    Promise.all([
      document.fonts.load('400 92px Newsreader', r.content.title.join(' ') || 'A'),
      document.fonts.load('400 20px Inter', text + ' 0123456789°'),
      document.fonts.load('500 14px Inter', '0123456789 cm in'),
    ]).then(() => {
      if (id !== job) return; // a newer change already started
      try {
        renderMat(canvas, { width: w, height: h, reserve, theme: r.theme, layers: createLayers(r.content) });
        error = '';
      } catch {
        error = 'Con questa misura e con queste barre il tappetino non ci sta: riduci lo spazio libero o aumenta la risoluzione.';
      }
    });
  });

  function setBackground(hex: string) {
    const ok = parseHex(hex);
    if (!ok) return;
    settings.background = hex.startsWith('#') ? hex.toUpperCase() : '#' + hex.toUpperCase();
    hexInput = settings.background;
  }

  function toggleManual(on: boolean) {
    settings.foreground = on ? resolved.theme.foreground : '';
  }

  function setFormat(id: string) {
    settings.format = id;
    const f = FORMATS.find((x) => x.id === id);
    if (f && f.sizes.length && !f.sizes.some((z) => `${z.w}x${z.h}` === settings.resolution)) {
      settings.resolution = `${f.sizes[0].w}x${f.sizes[0].h}`;
    }
  }

  function reset() {
    settings = { ...DEFAULT_SETTINGS };
    hexInput = settings.background;
  }

  function download() {
    canvas.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `cutting-mat-${screen.width}x${screen.height}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }, 'image/png');
  }

  const ratioText = $derived(resolved.pick.ratio.toFixed(2).replace('.', ',') + ':1');
  const levelText = $derived(
    resolved.pick.reached === 'none' ? 'insufficiente' : resolved.pick.reached === 'graphic' ? 'solo grafica e testo grande' : resolved.pick.reached,
  );
</script>

<div class="app">
  <aside>
    <h1>Cutting Mat Wallpaper</h1>

    <section>
      <h2>Colore</h2>
      <div class="row">
        <input type="color" value={settings.background} oninput={(e) => setBackground(e.currentTarget.value)} aria-label="Colore del tappetino" />
        <input
          class="hex"
          type="text"
          bind:value={hexInput}
          onchange={() => (parseHex(hexInput) ? setBackground(hexInput) : (hexInput = settings.background))}
          aria-label="Codice esadecimale"
          spellcheck="false"
        />
      </div>
      <div class="swatches">
        {#each presets as p}
          <button class="swatch" style:background={p} title={p} aria-label={`Usa ${p}`} onclick={() => setBackground(p)}></button>
        {/each}
      </div>

      <label class="field">
        Contrasto minimo
        <select bind:value={settings.level} disabled={manualFg}>
          {#each levels as l}<option value={l.id}>{l.label}</option>{/each}
        </select>
      </label>

      <label class="check">
        <input type="checkbox" checked={manualFg} onchange={(e) => toggleManual(e.currentTarget.checked)} />
        Scegli a mano il colore secondario
      </label>
      {#if manualFg}
        <div class="row">
          <input type="color" bind:value={settings.foreground} aria-label="Colore secondario" />
          <code>{settings.foreground.toUpperCase()}</code>
        </div>
      {/if}

      <div class="badge" class:warn={resolved.pick.reached !== 'AA' && resolved.pick.reached !== 'AAA'}>
        <span class="dot" style:background={resolved.theme.foreground} style:outline-color={resolved.theme.background}></span>
        Contrasto {ratioText} · {levelText}
      </div>
      {#if !manualFg && !resolved.pick.reachable}
        <p class="hint">Con questo sfondo il livello scelto non è raggiungibile: uso il massimo possibile.</p>
      {/if}
    </section>

    <section>
      <h2>Testi</h2>
      <label class="field">
        Titolo <small>(massimo 3 righe)</small>
        <textarea rows="3" bind:value={settings.title}></textarea>
      </label>
      <label class="field">
        Didascalia <small>(vai a capo tu, o lascio fare a me: massimo 5 righe)</small>
        <textarea rows="5" bind:value={settings.caption}></textarea>
      </label>
      <label class="field">
        Etichetta in alto a sinistra
        <input type="text" bind:value={settings.labelTitle} />
      </label>
      <label class="check">
        <input type="checkbox" bind:checked={settings.showLogo} />
        Mostra il logo
      </label>
    </section>

    <section>
      <h2>Misure</h2>
      <div class="seg" role="radiogroup" aria-label="Unità">
        <label class:on={settings.unit === 'cm'}><input type="radio" value="cm" bind:group={settings.unit} />cm</label>
        <label class:on={settings.unit === 'in'}><input type="radio" value="in" bind:group={settings.unit} />inch</label>
      </div>
    </section>

    <section>
      <h2>Schermo</h2>
      <label class="field">
        Formato
        <select value={settings.format} onchange={(e) => setFormat(e.currentTarget.value)}>
          {#each FORMATS as f}<option value={f.id}>{f.name}</option>{/each}
        </select>
      </label>
      {#if format.id === 'custom'}
        <div class="pair">
          <label class="field">
            Larghezza <small>px</small>
            <input type="number" min={MIN_SIDE} max={MAX_SIDE} step="2" value={settings.customWidth}
              onchange={(e) => (settings.customWidth = evenSize(e.currentTarget.valueAsNumber))} />
          </label>
          <label class="field">
            Altezza <small>px</small>
            <input type="number" min={MIN_SIDE} max={MAX_SIDE} step="2" value={settings.customHeight}
              onchange={(e) => (settings.customHeight = evenSize(e.currentTarget.valueAsNumber))} />
          </label>
        </div>
        <p class="hint">Valori pari, da {MIN_SIDE} a {MAX_SIDE} px.</p>
      {:else}
        <label class="field">
          Risoluzione
          <select bind:value={settings.resolution}>
            {#each format.sizes as z}<option value={`${z.w}x${z.h}`}>{z.w} × {z.h}</option>{/each}
          </select>
        </label>
      {/if}
      <label class="field">
        Sistema <small>(lascia libere le barre e il dock)</small>
        <select bind:value={settings.profile}>
          {#each PROFILES as p}<option value={p.id}>{p.name}</option>{/each}
        </select>
      </label>
      {#if settings.profile === 'custom'}
        <div class="pair">
          <label class="field">
            Libero sopra <small>px</small>
            <input type="number" min="0" step="1" bind:value={settings.reserveTop} />
          </label>
          <label class="field">
            Libero sotto <small>px</small>
            <input type="number" min="0" step="1" bind:value={settings.reserveBottom} />
          </label>
        </div>
      {/if}
    </section>

    <section>
      <h2>Scarica</h2>
      <button class="primary" onclick={download} disabled={!!error}>Scarica PNG {screen.width} × {screen.height}</button>
      <button class="ghost" onclick={reset}>Ripristina i valori iniziali</button>
    </section>
  </aside>

  <main>
    {#if error}<p class="error">{error}</p>{/if}
    <canvas bind:this={canvas} class:stale={!!error}></canvas>
    <p class="note">L'anteprima è rimpicciolita, quindi le righe sottili possono sembrare irregolari. Il PNG scaricato è esatto pixel per pixel.</p>
  </main>
</div>

<style>
  .app { display: grid; grid-template-columns: 360px 1fr; min-height: 100vh; }
  aside {
    background: var(--canvas); border-right: 1px solid var(--hairline); padding: 24px;
    overflow-y: auto; max-height: 100vh; box-sizing: border-box;
  }
  main { padding: 32px; display: grid; align-content: start; gap: 16px; background: var(--surface-soft); }
  h1 { font-size: 26px; font-weight: 540; line-height: 1.35; letter-spacing: -0.26px; margin: 0 0 24px; }
  h2 {
    font-family: var(--mono); font-size: 12px; font-weight: 400; line-height: 1; letter-spacing: 0.6px;
    text-transform: uppercase; margin: 0 0 4px;
  }
  section { padding: 24px 0; border-top: 1px solid var(--hairline); display: grid; gap: 12px; }
  .row { display: flex; gap: 8px; align-items: center; }
  .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .field { display: grid; gap: 6px; font-size: 16px; font-weight: 480; line-height: 1.45; letter-spacing: -0.14px; }
  .field small { font-size: 13px; font-weight: 330; letter-spacing: 0; }
  .check { display: flex; gap: 10px; align-items: center; font-size: 16px; font-weight: 330; letter-spacing: -0.14px; }
  .check input { width: 18px; height: 18px; margin: 0; accent-color: var(--ink); }
  input[type='text'], input[type='number'], textarea, select {
    background: var(--canvas); color: var(--ink); border: 1px solid var(--hairline); border-radius: 8px;
    padding: 12px 14px; font: inherit; font-size: 16px; font-weight: 330; letter-spacing: -0.14px;
    width: 100%; box-sizing: border-box;
  }
  select { appearance: none; padding-right: 36px; cursor: pointer;
    background: var(--canvas) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8'%3E%3Cpath d='M1 1l5 5 5-5' fill='none' stroke='%23000' stroke-width='1.5'/%3E%3C/svg%3E") no-repeat right 14px center;
  }
  select:disabled { background-color: var(--surface-soft); cursor: not-allowed; }
  input:focus-visible, textarea:focus-visible, select:focus-visible, button:focus-visible, .seg label:has(input:focus-visible) {
    outline: 2px solid var(--ink); outline-offset: 2px;
  }
  textarea { resize: vertical; line-height: 1.45; }
  input[type='color'] {
    width: 48px; height: 48px; border: 1px solid var(--hairline); border-radius: 8px; background: var(--canvas);
    padding: 4px; cursor: pointer; flex: none;
  }
  .hex { font-family: var(--mono) !important; text-transform: uppercase; }
  .swatches { display: flex; gap: 8px; }
  .swatch { width: 32px; height: 32px; border-radius: 9999px; border: 1px solid var(--hairline); cursor: pointer; padding: 0; }
  .badge {
    display: flex; gap: 10px; align-items: center; font-size: 14px; font-weight: 480; line-height: 1.4;
    padding: 12px 14px; border-radius: 8px; background: var(--block-mint);
  }
  .badge.warn { background: var(--block-cream); }
  .dot { width: 16px; height: 16px; border-radius: 9999px; outline: 3px solid; flex: none; }
  .hint { font-size: 14px; font-weight: 330; line-height: 1.45; margin: 0; }
  code { font-family: var(--mono); font-size: 14px; }
  .seg { display: inline-flex; gap: 4px; padding: 4px; border-radius: 50px; background: var(--surface-soft); width: fit-content; }
  .seg label { padding: 8px 18px; border-radius: 50px; font-size: 16px; font-weight: 480; cursor: pointer; }
  .seg label.on { background: var(--ink); color: var(--canvas); }
  .seg input { position: absolute; opacity: 0; pointer-events: none; }
  button { font: inherit; font-size: 16px; font-weight: 480; line-height: 1.4; letter-spacing: -0.1px; border-radius: 50px; cursor: pointer; border: none; }
  button:active:not(:disabled) { transform: scale(0.98); }
  .primary { background: var(--ink); color: var(--canvas); padding: 12px 20px; min-height: 48px; }
  .ghost { background: var(--surface-soft); color: var(--ink); padding: 12px 20px; min-height: 48px; }
  .primary:disabled { opacity: 0.35; cursor: not-allowed; }
  canvas { width: 100%; height: auto; border-radius: 8px; box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06); }
  canvas.stale { opacity: 0.4; }
  .error { font-size: 16px; font-weight: 330; background: var(--block-coral); padding: 16px 24px; border-radius: 8px; margin: 0; }
  .note { font-size: 14px; font-weight: 330; margin: 0; }
  @media (max-width: 800px) {
    .app { grid-template-columns: 1fr; }
    aside { max-height: none; border-right: none; border-bottom: 1px solid var(--hairline); }
    main { padding: 16px; }
  }
</style>
