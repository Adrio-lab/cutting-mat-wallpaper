<script lang="ts">
  import { type DeviceId, deviceOf, evenSize, matchScreen, MAX_SIDE, MIN_SIDE, resolveScreen } from '@cmw/core';
  import { app, go, thisScreen } from '../wizard.svelte';

  const s = app.settings;
  const device = $derived(deviceOf(app.settings.device));
  const option = $derived(device.options.find((o) => o.id === app.settings.format));
  const screen = $derived(resolveScreen(app.settings));
  const custom = $derived(app.settings.format === 'custom');

  // which choice is "this screen", to mark it
  const here = thisScreen();
  const mine = here.device === s.device ? matchScreen(s.device as DeviceId, here.w, here.h) : null;

  function setOption(id: string) {
    s.format = id;
    if (id === 'custom') return;
    const o = device.options.find((x) => x.id === id)!;
    if (!o.sizes.some((z) => `${z.w}x${z.h}` === s.resolution)) s.resolution = `${o.sizes[0].w}x${o.sizes[0].h}`;
  }

  const sizeText = (w: number, h: number) => `${w} × ${h}`;
</script>

<h1>{device.name}: il tuo schermo</h1>

<label class="field">
  {device.optionName}
  <select value={app.settings.format} onchange={(e) => setOption(e.currentTarget.value)}>
    {#each device.options as o}
      <option value={o.id}>{o.name}{mine?.format === o.id ? ' · questo' : ''}</option>
    {/each}
    {#if device.custom}<option value="custom">Altra misura…</option>{/if}
  </select>
</label>

{#if custom}
  <div class="pair">
    <label class="field">
      Larghezza
      <input type="number" min={MIN_SIDE} max={MAX_SIDE} step="2" value={s.customWidth}
        onchange={(e) => (s.customWidth = evenSize(e.currentTarget.valueAsNumber))} />
    </label>
    <label class="field">
      Altezza
      <input type="number" min={MIN_SIDE} max={MAX_SIDE} step="2" value={s.customHeight}
        onchange={(e) => (s.customHeight = evenSize(e.currentTarget.valueAsNumber))} />
    </label>
  </div>
{:else if option && option.sizes.length > 1}
  <div class="chips" role="radiogroup" aria-label="Risoluzione">
    {#each option.sizes as z}
      {@const v = `${z.w}x${z.h}`}
      <label class="chip" class:on={app.settings.resolution === v}>
        <input type="radio" name="res" value={v} bind:group={s.resolution} />{sizeText(z.w, z.h)}
        {#if mine?.resolution === v}<em>questo</em>{/if}
      </label>
    {/each}
  </div>
{/if}

{#if device.rotatable}
  <div class="seg" role="radiogroup" aria-label="Orientamento">
    <label class:on={app.settings.orientation === 'landscape'}><input type="radio" value="landscape" bind:group={s.orientation} />Orizzontale</label>
    <label class:on={app.settings.orientation === 'portrait'}><input type="radio" value="portrait" bind:group={s.orientation} />Verticale</label>
  </div>
{/if}

<div class="confirm">
  <strong>{sizeText(screen.width, screen.height)}</strong>
  <span>Sono corrette?</span>
</div>
<button class="primary" onclick={() => go(2)}>Sì, continua</button>

<style>
  .chips { display: flex; flex-wrap: wrap; gap: 8px; }
  .chip {
    position: relative; padding: 10px 16px; border-radius: 50px; background: var(--surface-soft);
    font-size: 16px; font-weight: 480; cursor: pointer; display: inline-flex; gap: 8px; align-items: center;
  }
  .chip.on { background: var(--ink); color: var(--canvas); }
  .chip input { position: absolute; opacity: 0; pointer-events: none; }
  .chip:has(input:focus-visible) { outline: 2px solid var(--ink); outline-offset: 2px; }
  em {
    font-style: normal; font-family: var(--mono); font-size: 11px; letter-spacing: 0.6px; text-transform: uppercase;
    padding: 2px 7px; border-radius: 50px; background: var(--block-lime); color: var(--ink);
  }
  .confirm {
    display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 4px 12px;
    padding: 16px 20px; border-radius: 16px; background: var(--block-lilac);
  }
  .confirm strong { font-size: 24px; font-weight: 540; letter-spacing: -0.26px; }
  .confirm span { font-size: 16px; font-weight: 480; }
</style>
