<script lang="ts">
  import { resolveSettings } from '@cmw/core';
  import { app, go } from '../wizard.svelte';
  import Icon from '../Icon.svelte';
  import { LogoError, pickFile, type Picked, svgToLogo, traceRaster } from '../logo-import';
  import { saveLogo } from '../logo-store';

  const s = app.settings;
  const theme = $derived(resolveSettings(app.settings).theme);

  let pending = $state<Picked | null>(null);
  let pendingSvg = $state('');
  let busy = $state(false);
  let msg = $state('');
  let tune = $state(false);
  let dragging = $state(false);
  let input: HTMLInputElement;

  /** which logo is on the mat: Boo, the user's, or none */
  const choice = $derived(!app.settings.showLogo ? 'none' : app.settings.logo === 'custom' && app.userLogo ? 'custom' : 'boo');

  function setChoice(v: 'boo' | 'custom' | 'none') {
    if (v === 'custom' && !app.userLogo) return input.click();
    s.showLogo = v !== 'none';
    if (v !== 'none') s.logo = v;
  }

  async function take(file: File | undefined) {
    if (!file) return;
    reset();
    busy = true;
    try {
      pending = await pickFile(file);
      pendingSvg = pending.kind === 'svg' ? pending.svg : await traceRaster(pending.pixels, pending.threshold, pending.invert);
    } catch (err) {
      msg = err instanceof LogoError ? err.message : 'Non riesco a leggere questo file.';
      reset(false);
    } finally {
      busy = false;
    }
  }

  async function retrace() {
    if (pending?.kind !== 'raster') return;
    busy = true;
    try {
      pendingSvg = await traceRaster(pending.pixels, pending.threshold, pending.invert);
      msg = '';
    } catch (err) {
      pendingSvg = '';
      msg = err instanceof LogoError ? err.message : 'Conversione non riuscita.';
    } finally {
      busy = false;
    }
  }

  function reset(clearMsg = true) {
    if (pending?.kind === 'raster') URL.revokeObjectURL(pending.url);
    pending = null;
    pendingSvg = '';
    tune = false;
    if (clearMsg) msg = '';
  }

  async function accept() {
    if (!pending || !pendingSvg) return;
    const name = pending.name;
    const svg = pendingSvg;
    try {
      app.userLogo = await svgToLogo(svg);
      app.userLogoName = name;
      app.userLogoSvg = svg;
      s.logo = 'custom';
      s.showLogo = true;
      await saveLogo({ svg, name }).catch(() => (msg = 'Questo browser non mi lascia salvarlo: alla prossima visita tornerà Boo.'));
    } catch (err) {
      msg = err instanceof LogoError ? err.message : 'Non riesco a usare questo logo.';
    }
    reset(false);
  }

  const maskUrl = (svg: string) => `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`;
  const dataUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
</script>

<input bind:this={input} type="file" hidden
  accept=".svg,.png,.jpg,.jpeg,.webp,.eps,.ai,image/svg+xml,image/png,image/jpeg,image/webp"
  onchange={(e) => { take(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }} />

{#if pending}
  <h1>Va bene così?</h1>
  <div class="compare">
    <div class="tile before">
      <img src={pending.kind === 'raster' ? pending.url : dataUrl(pending.svg)} alt="Il logo caricato" />
    </div>
    <div class="arrow" aria-hidden="true">→</div>
    <div class="tile" style:background={theme.background}>
      {#if pendingSvg}
        <div class="shape" style:background={theme.foreground} style:mask-image={maskUrl(pendingSvg)}
          style:-webkit-mask-image={maskUrl(pendingSvg)}></div>
      {/if}
    </div>
  </div>
  {#if pending.kind === 'raster'}
    {#if tune}
      <label class="field">
        Soglia
        <input type="range" min="1" max="255" bind:value={pending.threshold} onchange={retrace} />
      </label>
      <label class="check"><input type="checkbox" bind:checked={pending.invert} onchange={retrace} />Inverti</label>
    {:else}
      <button class="text" onclick={() => (tune = true)}>Regola</button>
    {/if}
  {/if}
  {#if msg}<p class="notice">{msg}</p>{/if}
  <div class="row">
    <button class="ghost grow" onclick={() => input.click()} disabled={busy}>Ricarica</button>
    <button class="primary grow" onclick={accept} disabled={!pendingSvg || busy}>Va bene</button>
  </div>
{:else}
  <h1>Il tuo logo</h1>
  <button class="drop" class:dragging disabled={busy}
    onclick={() => input.click()}
    ondragover={(e) => { e.preventDefault(); dragging = true; }}
    ondragleave={() => (dragging = false)}
    ondrop={(e) => { e.preventDefault(); dragging = false; take(e.dataTransfer?.files[0]); }}>
    {#if app.userLogo && choice === 'custom'}
      <span class="mine" style:background={theme.background}>
        <span class="shape" style:background={theme.foreground} style:mask-image={maskUrl(app.userLogoSvg)}
          style:-webkit-mask-image={maskUrl(app.userLogoSvg)}></span>
      </span>
      <span>Cambia logo</span>
    {:else}
      <span class="plus"><Icon name={busy ? 'check' : 'plus'} size={28} /></span>
      <span>{busy ? 'Un attimo…' : 'Carica il tuo logo'}</span>
      <small>SVG, PNG o JPG</small>
    {/if}
  </button>
  {#if msg}<p class="notice">{msg}</p>{/if}

  <div class="seg wide" role="radiogroup" aria-label="Logo">
    <label class:on={choice === 'boo'}><input type="radio" name="logo" checked={choice === 'boo'} onchange={() => setChoice('boo')} />Boo</label>
    {#if app.userLogo}
      <label class:on={choice === 'custom'}><input type="radio" name="logo" checked={choice === 'custom'} onchange={() => setChoice('custom')} />Il mio</label>
    {/if}
    <label class:on={choice === 'none'}><input type="radio" name="logo" checked={choice === 'none'} onchange={() => setChoice('none')} />Nessuno</label>
  </div>
  {#if choice !== 'none'}
    <div class="seg wide" role="radiogroup" aria-label="Posizione">
      <label class:on={app.settings.logoSide === 'left'}><input type="radio" value="left" bind:group={s.logoSide} />A sinistra</label>
      <label class:on={app.settings.logoSide === 'right'}><input type="radio" value="right" bind:group={s.logoSide} />A destra</label>
    </div>
  {/if}
  <button class="primary" onclick={() => go(3)}>Continua</button>
{/if}

<style>
  .drop {
    display: grid; justify-items: center; gap: 10px; padding: 32px 16px; border-radius: 16px;
    background: var(--surface-soft); border: 2px dashed var(--hairline); font-size: 18px; font-weight: 480;
    transition: border-color 0.2s, transform 0.2s;
  }
  .drop:hover, .drop.dragging { border-color: var(--ink); }
  .drop.dragging { transform: scale(1.01); }
  .drop small { font-size: 14px; font-weight: 330; }
  .plus {
    width: 56px; height: 56px; border-radius: 9999px; background: var(--ink); color: var(--canvas);
    display: grid; place-items: center;
  }
  .mine { width: 72px; height: 72px; border-radius: 12px; display: grid; place-items: center; padding: 10px; box-sizing: border-box; }
  .compare { display: grid; grid-template-columns: 1fr auto 1fr; gap: 12px; align-items: center; }
  .arrow { font-size: 22px; }
  .tile { aspect-ratio: 1; border-radius: 16px; display: grid; place-items: center; padding: 16px; box-sizing: border-box; overflow: hidden; }
  .before { background: repeating-conic-gradient(#eee 0 25%, #fff 0 50%) 0 0 / 16px 16px; border: 1px solid var(--hairline); }
  .before img { max-width: 100%; max-height: 100%; }
  .shape { width: 100%; height: 100%; mask-size: contain; mask-repeat: no-repeat; mask-position: center;
    -webkit-mask-size: contain; -webkit-mask-repeat: no-repeat; -webkit-mask-position: center;
    animation: pop 0.45s cubic-bezier(0.2, 0.9, 0.3, 1.2) both; }
  .grow { flex: 1; }
  @keyframes pop { from { transform: scale(0.85); opacity: 0; } }
</style>
