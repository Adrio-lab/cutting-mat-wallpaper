<script lang="ts">
  import {
    createLayers,
    DEFAULT_SETTINGS,
    loadSettings,
    parseHex,
    renderMat,
    resolveSettings,
    type Settings,
  } from '@cmw/core';

  const sizes = [
    { label: '1080 (1920×1080)', w: 1920, h: 1080 },
    { label: '2K (2560×1440)', w: 2560, h: 1440 },
    { label: '4K (3840×2160)', w: 3840, h: 2160 },
  ];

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
  let size = $state(sizes[1]);
  let hexInput = $state(readSaved().background);

  const resolved = $derived(resolveSettings(settings, size.w, size.h));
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
    const w = size.w;
    const h = size.h;
    const id = ++job;
    const text = [...r.content.title, ...r.content.caption, ...r.content.label].join(' ');
    Promise.all([
      document.fonts.load('400 92px Newsreader', r.content.title.join(' ') || 'A'),
      document.fonts.load('400 20px Inter', text + ' 0123456789°'),
      document.fonts.load('500 14px Inter', '0123456789 cm in'),
    ]).then(() => {
      if (id !== job) return; // a newer change already started
      renderMat(canvas, { width: w, height: h, theme: r.theme, layers: createLayers(r.content) });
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

  function reset() {
    settings = { ...DEFAULT_SETTINGS };
    hexInput = settings.background;
  }

  function download() {
    canvas.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `cutting-mat-${size.w}x${size.h}.png`;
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
      <h2>Scarica</h2>
      <label class="field">
        Risoluzione
        <select bind:value={size}>
          {#each sizes as s}<option value={s}>{s.label}</option>{/each}
        </select>
      </label>
      <button class="primary" onclick={download}>Scarica PNG</button>
      <button class="ghost" onclick={reset}>Ripristina i valori iniziali</button>
    </section>
  </aside>

  <main>
    <canvas bind:this={canvas}></canvas>
    <p class="note">L'anteprima è rimpicciolita, quindi le righe sottili possono sembrare irregolari. Il PNG scaricato è esatto pixel per pixel.</p>
  </main>
</div>

<style>
  .app { display: grid; grid-template-columns: 340px 1fr; min-height: 100vh; }
  aside { background: #181818; border-right: 1px solid #2a2a2a; padding: 20px; overflow-y: auto; max-height: 100vh; box-sizing: border-box; }
  main { padding: 24px; display: grid; align-content: start; gap: 12px; }
  h1 { font-size: 15px; font-weight: 600; margin: 0 0 16px; letter-spacing: 0.02em; }
  h2 { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #8a8a8a; margin: 0 0 10px; font-weight: 500; }
  section { padding: 16px 0; border-top: 1px solid #262626; display: grid; gap: 10px; }
  .row { display: flex; gap: 8px; align-items: center; }
  .field { display: grid; gap: 6px; font-size: 13px; }
  .field small { color: #888; font-weight: 400; }
  .check { display: flex; gap: 8px; align-items: center; font-size: 13px; }
  input[type='text'], textarea, select {
    background: #0f0f0f; color: #eee; border: 1px solid #333; border-radius: 6px; padding: 8px 10px; font: inherit; font-size: 13px;
  }
  textarea { resize: vertical; line-height: 1.4; }
  input[type='color'] { width: 40px; height: 34px; border: 1px solid #333; border-radius: 6px; background: none; padding: 2px; cursor: pointer; }
  .hex { width: 100px; font-family: ui-monospace, monospace; text-transform: uppercase; }
  .swatches { display: flex; gap: 6px; }
  .swatch { width: 26px; height: 26px; border-radius: 50%; border: 1px solid #444; cursor: pointer; padding: 0; }
  .badge { display: flex; gap: 8px; align-items: center; font-size: 12px; padding: 8px 10px; border-radius: 6px; background: #13241a; color: #9fe0b5; }
  .badge.warn { background: #2a2110; color: #f0c977; }
  .dot { width: 14px; height: 14px; border-radius: 50%; outline: 3px solid; flex: none; }
  .hint { font-size: 12px; color: #aaa; margin: 0; }
  .seg { display: inline-flex; border: 1px solid #333; border-radius: 6px; overflow: hidden; width: fit-content; }
  .seg label { padding: 6px 14px; font-size: 13px; cursor: pointer; }
  .seg label.on { background: #eee; color: #111; }
  .seg input { position: absolute; opacity: 0; pointer-events: none; }
  button { font: inherit; font-size: 13px; border-radius: 6px; padding: 9px 12px; cursor: pointer; }
  .primary { background: #eee; color: #111; border: none; font-weight: 600; }
  .ghost { background: none; color: #aaa; border: 1px solid #333; }
  canvas { width: 100%; height: auto; border-radius: 4px; box-shadow: 0 0 0 1px #2a2a2a; }
  .note { font-size: 12px; color: #888; margin: 0; }
  @media (max-width: 800px) {
    .app { grid-template-columns: 1fr; }
    aside { max-height: none; border-right: none; border-bottom: 1px solid #2a2a2a; }
    main { padding: 16px; }
  }
</style>
