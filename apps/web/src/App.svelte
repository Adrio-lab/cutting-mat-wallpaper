<script lang="ts">
  import {
    decodeShare,
    DEFAULT_SETTINGS,
    encodeShare,
    evenSize,
    FORMATS,
    loadSettings,
    MAX_SIDE,
    MIN_SIDE,
    PROFILES,
    parseHex,
    resolveSettings,
    type LogoImage,
    type Settings,
  } from '@cmw/core';
  import { onMount, untrack } from 'svelte';
  import { LogoError, pickFile, type Picked, svgToLogo, traceRaster } from './logo-import';
  import { deleteLogo, loadLogo, saveLogo } from './logo-store';
  import { Renderer, type RenderRequest } from './renderer';

  const presets = ['#C9540F', '#1D7A55', '#1F3A5F', '#111111', '#E8E2D6', '#FFE600'];

  const levels = [
    { id: 'graphic', label: 'Grafica 3:1' },
    { id: 'AA', label: 'AA 4,5:1' },
    { id: 'AAA', label: 'AAA 7:1' },
  ] as const;

  const STORE = 'cmw-settings';

  function readSaved(): Settings {
    // a share link wins over what this browser had saved
    const shared = decodeShare(location.hash);
    if (shared) {
      history.replaceState(null, '', location.pathname + location.search);
      return shared;
    }
    try {
      const raw = localStorage.getItem(STORE);
      return loadSettings(raw ? JSON.parse(raw) : null);
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  let canvas: HTMLCanvasElement;
  let settings = $state<Settings>(readSaved());
  let hexInput = $state(untrack(() => settings.background));
  const renderer = new Renderer();
  let downloading = $state(false);
  let shareMsg = $state('');
  let error = $state('');

  const resolved = $derived(resolveSettings(settings));
  const screen = $derived(resolved.screen);
  const format = $derived(FORMATS.find((f) => f.id === settings.format) ?? FORMATS[0]);
  const manualFg = $derived(settings.foreground !== '');

  // --- the user's logo (kept in IndexedDB, never uploaded) ---
  let userLogo = $state<LogoImage | null>(null);
  let userLogoName = $state('');
  let pending = $state<Picked | null>(null);
  let pendingSvg = $state('');
  let logoBusy = $state(false);
  let logoMsg = $state('');
  let fileInput: HTMLInputElement;

  const logoPos = $derived(!settings.showLogo ? 'none' : settings.logoSide);
  function setLogoPos(v: 'right' | 'left' | 'none') {
    settings.showLogo = v !== 'none';
    if (v !== 'none') settings.logoSide = v;
  }

  // a share link pasted into a tab where the app is already open
  onMount(() => {
    const onHash = () => {
      const shared = decodeShare(location.hash);
      if (!shared) return;
      history.replaceState(null, '', location.pathname + location.search);
      settings = shared;
      hexInput = shared.background;
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  });

  onMount(async () => {
    const saved = await loadLogo();
    if (!saved) return;
    try {
      userLogo = await svgToLogo(saved.svg);
      userLogoName = saved.name;
    } catch {
      /* a broken save: ignore it, Boo is used */
    }
  });

  async function onFile(e: Event & { currentTarget: HTMLInputElement }) {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;
    cancelPending();
    logoMsg = '';
    logoBusy = true;
    try {
      pending = await pickFile(file);
      pendingSvg = pending.kind === 'svg' ? pending.svg : await traceRaster(pending.pixels, pending.threshold, pending.invert);
    } catch (err) {
      logoMsg = err instanceof LogoError ? err.message : 'Qualcosa è andato storto con questo file.';
      cancelPending();
    } finally {
      logoBusy = false;
    }
  }

  async function retrace() {
    if (pending?.kind !== 'raster') return;
    logoBusy = true;
    logoMsg = '';
    try {
      pendingSvg = await traceRaster(pending.pixels, pending.threshold, pending.invert);
    } catch (err) {
      pendingSvg = '';
      logoMsg = err instanceof LogoError ? err.message : 'Conversione non riuscita.';
    } finally {
      logoBusy = false;
    }
  }

  function cancelPending() {
    if (pending?.kind === 'raster') URL.revokeObjectURL(pending.url);
    pending = null;
    pendingSvg = '';
  }

  async function acceptLogo() {
    if (!pending || !pendingSvg) return;
    const name = pending.name;
    try {
      userLogo = await svgToLogo(pendingSvg);
      userLogoName = name;
      settings.logo = 'custom';
      if (!settings.showLogo) settings.showLogo = true;
      await saveLogo({ svg: pendingSvg, name }).catch(() => {
        logoMsg = 'Il logo è in uso, ma questo browser non mi lascia salvarlo: alla prossima apertura tornerà Boo.';
      });
    } catch (err) {
      logoMsg = err instanceof LogoError ? err.message : 'Non riesco a usare questo logo.';
    }
    cancelPending();
  }

  async function removeLogo() {
    userLogo = null;
    userLogoName = '';
    settings.logo = 'boo';
    await deleteLogo().catch(() => undefined);
  }

  const maskUrl = (svg: string) => `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`;

  // save every change in this browser (it may fail in private windows: that's fine)
  $effect(() => {
    const json = JSON.stringify(settings);
    try {
      localStorage.setItem(STORE, json);
    } catch {
      /* nothing to do */
    }
  });

  /** Everything a render needs. The fonts are loaded first (the main-thread fallback draws with them). */
  async function request(): Promise<RenderRequest> {
    const r = resolved;
    const logoImage = settings.logo === 'custom' && userLogo ? userLogo : undefined;
    const text = [...r.content.title, ...r.content.caption, ...r.content.label].join(' ');
    await Promise.all([
      document.fonts.load('400 92px Newsreader', r.content.title.join(' ') || 'A'),
      document.fonts.load('400 20px Inter', text + ' 0123456789°'),
      document.fonts.load('500 14px Inter', '0123456789 cm in'),
    ]);
    const { width, height, reserve } = r.screen;
    return { width, height, reserve, theme: r.theme, content: { ...r.content, logoImage } };
  }

  const TOO_SMALL = 'Con questa misura e con queste barre il tappetino non ci sta: riduci lo spazio libero o aumenta la risoluzione.';

  // preview: rendered at full size (in a worker when possible), then shown scaled down
  $effect(() => {
    void resolved;
    void userLogo;
    request()
      .then((req) => renderer.preview(req))
      .then((bitmap) => {
        if (!bitmap) return; // a newer change replaced this one
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        (canvas.getContext('bitmaprenderer') as ImageBitmapRenderingContext).transferFromImageBitmap(bitmap);
        error = '';
      })
      .catch(() => {
        error = TOO_SMALL;
      });
  });

  async function copyShareLink() {
    const url = location.origin + location.pathname + encodeShare(settings);
    try {
      await navigator.clipboard.writeText(url);
      shareMsg = 'Link copiato. Chi lo apre vede le tue impostazioni (il logo personale non è incluso).';
    } catch {
      shareMsg = url;
    }
  }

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

  async function download() {
    downloading = true;
    try {
      const req = await request();
      const blob = await renderer.png(req);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `cutting-mat-${req.width}x${req.height}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch {
      error = TOO_SMALL;
    } finally {
      downloading = false;
    }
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
    </section>

    <section>
      <h2>Logo</h2>
      <div class="seg" role="radiogroup" aria-label="Posizione del logo">
        {#each [['right', 'Destra'], ['left', 'Sinistra'], ['none', 'Nessuno']] as [v, label]}
          <label class:on={logoPos === v}>
            <input type="radio" name="logo-pos" value={v} checked={logoPos === v} onchange={() => setLogoPos(v as 'right' | 'left' | 'none')} />{label}
          </label>
        {/each}
      </div>
      {#if userLogo}
        <div class="seg" role="radiogroup" aria-label="Quale logo">
          <label class:on={settings.logo === 'boo'}><input type="radio" value="boo" bind:group={settings.logo} />Boo</label>
          <label class:on={settings.logo === 'custom'}><input type="radio" value="custom" bind:group={settings.logo} />Il mio logo</label>
        </div>
        <p class="hint">Il tuo logo: <strong>{userLogoName}</strong>. Resta solo in questo browser.</p>
      {/if}
      <input bind:this={fileInput} type="file" hidden
        accept=".svg,.png,.jpg,.jpeg,.webp,.eps,.ai,image/svg+xml,image/png,image/jpeg,image/webp" onchange={onFile} />
      <div class="row">
        <button class="ghost" onclick={() => fileInput.click()} disabled={logoBusy}>
          {userLogo ? 'Carica un altro logo' : 'Carica il tuo logo'}
        </button>
        {#if userLogo}<button class="ghost" onclick={removeLogo}>Elimina</button>{/if}
      </div>
      <p class="hint">Meglio un SVG: resta nitido a ogni risoluzione. PNG e JPG vengono convertiti in vettoriale qui nel browser.</p>
      {#if logoBusy}<p class="hint">Sto preparando il logo…</p>{/if}
      {#if logoMsg}<p class="notice">{logoMsg}</p>{/if}

      {#if pending}
        <div class="review">
          <div class="compare">
            <figure>
              <div class="before">
                {#if pending.kind === 'raster'}<img src={pending.url} alt="Logo originale" />
                {:else}<img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(pending.svg)}`} alt="Logo originale" />{/if}
              </div>
              <figcaption>Prima</figcaption>
            </figure>
            <figure>
              <div class="after" style:background={resolved.theme.background}>
                {#if pendingSvg}
                  <div class="shape" style:background={resolved.theme.foreground}
                    style:mask-image={maskUrl(pendingSvg)} style:-webkit-mask-image={maskUrl(pendingSvg)}></div>
                {/if}
              </div>
              <figcaption>Dopo</figcaption>
            </figure>
          </div>
          {#if pending.kind === 'raster'}
            <label class="field">
              Soglia <small>({pending.threshold})</small>
              <input type="range" min="1" max="255" bind:value={pending.threshold} onchange={retrace} />
            </label>
            <label class="check">
              <input type="checkbox" bind:checked={pending.invert} onchange={retrace} />
              Inverti (scambia forma e sfondo)
            </label>
          {/if}
          <div class="row">
            <button class="primary" onclick={acceptLogo} disabled={!pendingSvg || logoBusy}>Usa questo logo</button>
            <button class="ghost" onclick={cancelPending}>Annulla</button>
          </div>
        </div>
      {/if}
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
      <button class="primary" onclick={download} disabled={!!error || downloading}>
        {downloading ? 'Preparo il PNG…' : `Scarica PNG ${screen.width} × ${screen.height}`}
      </button>
      <button class="ghost" onclick={copyShareLink}>Copia link di condivisione</button>
      {#if shareMsg}<p class="hint share">{shareMsg}</p>{/if}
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
  .notice { font-size: 14px; font-weight: 330; line-height: 1.45; background: var(--block-cream); padding: 12px 14px; border-radius: 8px; margin: 0; }
  .review { display: grid; gap: 12px; padding: 16px; border-radius: 8px; background: var(--surface-soft); }
  .compare { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  figure { margin: 0; display: grid; gap: 6px; }
  figcaption { font-family: var(--mono); font-size: 12px; letter-spacing: 0.6px; text-transform: uppercase; }
  .before, .after { aspect-ratio: 1; border-radius: 8px; display: grid; place-items: center; padding: 12px; box-sizing: border-box; overflow: hidden; }
  .before { background: repeating-conic-gradient(#eee 0 25%, #fff 0 50%) 0 0 / 16px 16px; border: 1px solid var(--hairline); }
  .before img { max-width: 100%; max-height: 100%; }
  .shape { width: 100%; height: 100%; mask-size: contain; mask-repeat: no-repeat; mask-position: center;
    -webkit-mask-size: contain; -webkit-mask-repeat: no-repeat; -webkit-mask-position: center; }
  input[type='range'] { width: 100%; accent-color: var(--ink); }
  .ghost:disabled { opacity: 0.5; cursor: not-allowed; }
  .share { word-break: break-all; }
  .note { font-size: 14px; font-weight: 330; margin: 0; }
  @media (max-width: 800px) {
    .app { grid-template-columns: 1fr; }
    aside { max-height: none; border-right: none; border-bottom: 1px solid var(--hairline); }
    main { padding: 16px; }
  }
</style>
