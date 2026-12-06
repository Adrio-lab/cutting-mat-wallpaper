<script lang="ts">
  import { parseHex, resolveSettings } from '@cmw/core';
  import { app, go } from '../wizard.svelte';
  import Icon from '../Icon.svelte';

  const s = app.settings;
  const resolved = $derived(resolveSettings(app.settings));
  const presets = ['#C9540F', '#1D7A55', '#1F3A5F', '#111111', '#7A2E8C', '#E8E2D6', '#FFE600', '#E94B6A'];
  const isPreset = $derived(presets.includes(app.settings.background.toUpperCase()));
  let showFg = $state(app.settings.foreground !== '');
  let showText = $state(false);

  function setBackground(hex: string) {
    if (!parseHex(hex)) return;
    s.background = (hex.startsWith('#') ? hex : '#' + hex).toUpperCase();
  }

  function toggleFg() {
    showFg = !showFg;
    s.foreground = showFg ? resolved.theme.foreground : '';
  }

  const ratioText = $derived(resolved.pick.ratio.toFixed(1).replace('.', ',') + ':1');
  const low = $derived(resolved.pick.ratio < 3);
</script>

<h1>Il colore</h1>
<div class="swatches">
  {#each presets as p, i}
    <button class="swatch" class:on={app.settings.background.toUpperCase() === p} style:background={p} style:--i={i}
      aria-label={`Colore ${p}`} onclick={() => setBackground(p)}></button>
  {/each}
  <label class="swatch pick" class:on={!isPreset} style:background={isPreset ? undefined : app.settings.background} aria-label="Altro colore">
    {#if isPreset}<Icon name="plus" size={20} />{/if}
    <input type="color" value={app.settings.background} oninput={(e) => setBackground(e.currentTarget.value)} />
  </label>
</div>

<div class="pair-card" class:low>
  <span class="dot" style:background={resolved.theme.foreground} style:outline-color={resolved.theme.background}></span>
  <span class="what">{showFg ? 'Secondario scelto da te' : 'Secondario automatico'}</span>
  <span class="ratio">{ratioText}</span>
</div>
{#if showFg}
  <div class="row">
    <input type="color" bind:value={s.foreground} aria-label="Colore secondario" />
    {#if low}<span class="warn">Contrasto sotto 3:1</span>{/if}
  </div>
{/if}

<div class="links">
  <button class="text" onclick={toggleFg}>{showFg ? 'Torna all’automatico' : 'Scegli tu il secondario'}</button>
  <button class="text" onclick={() => (showText = !showText)}>{showText ? 'Chiudi i testi' : 'Modifica i testi'}</button>
</div>

{#if showText}
  <div class="texts">
    <label class="field">Titolo<textarea rows="2" bind:value={s.title}></textarea></label>
    <label class="field">Didascalia<textarea rows="4" bind:value={s.caption}></textarea></label>
    <label class="field">Etichetta<input type="text" bind:value={s.labelTitle} /></label>
    <div class="seg" role="radiogroup" aria-label="Unità">
      <label class:on={app.settings.unit === 'cm'}><input type="radio" value="cm" bind:group={s.unit} />cm</label>
      <label class:on={app.settings.unit === 'in'}><input type="radio" value="in" bind:group={s.unit} />inch</label>
    </div>
  </div>
{/if}

<button class="primary" onclick={() => go(4)}>Continua</button>

<style>
  .swatches { display: grid; grid-template-columns: repeat(9, 1fr); gap: 8px; }
  .swatch {
    aspect-ratio: 1; border-radius: 9999px; border: 1px solid var(--hairline); padding: 0; cursor: pointer;
    position: relative; display: grid; place-items: center; transition: transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1);
    animation: rise 0.45s calc(var(--i, 8) * 40ms) cubic-bezier(0.2, 0.8, 0.2, 1) both;
  }
  .swatch:hover { transform: scale(1.08); }
  .swatch.on { outline: 2px solid var(--ink); outline-offset: 3px; }
  .pick { background: var(--surface-soft); }
  .pick input { position: absolute; inset: 0; opacity: 0; cursor: pointer; width: 100%; height: 100%; }
  .pair-card {
    display: flex; align-items: center; gap: 12px; padding: 14px 18px; border-radius: 16px; background: var(--block-mint);
  }
  .pair-card.low { background: var(--block-coral); }
  .dot { width: 22px; height: 22px; border-radius: 9999px; outline: 4px solid; flex: none; }
  .what { flex: 1; font-size: 16px; font-weight: 480; }
  .ratio { font-family: var(--mono); font-size: 14px; }
  .warn { font-size: 15px; font-weight: 480; }
  .links { display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
  .texts { display: grid; gap: 12px; animation: rise 0.35s cubic-bezier(0.2, 0.8, 0.2, 1) both; }
  @keyframes rise { from { opacity: 0; transform: translateY(8px); } }
  @media (prefers-reduced-motion: reduce) { .swatch, .texts { animation: none; } }
</style>
