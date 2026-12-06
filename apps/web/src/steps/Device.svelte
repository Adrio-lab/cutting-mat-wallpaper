<script lang="ts">
  import { DEVICES, type DeviceId, PHONES } from '@cmw/core';
  import { app, chooseDevice, go, thisScreen } from '../wizard.svelte';
  import Icon from '../Icon.svelte';

  const here = thisScreen().device;
  /** four even choices; "Mobile" turns them into two tall ones, iPhone on the left and Android on the right */
  const big = DEVICES.filter((d) => !PHONES.includes(d.id));
  const phones = DEVICES.filter((d) => PHONES.includes(d.id));

  function pick(id: DeviceId) {
    chooseDevice(id);
    go(1);
  }
</script>

<h1>Per quale dispositivo?</h1>
<div class="devices">
  {#if app.phones}
    {#each phones as d, i (d.id)}
      <button class="device tall" class:on={app.settings.device === d.id} style:--i={i} onclick={() => pick(d.id)}>
        <Icon name={d.id} size={56} />
        <span>{d.name}</span>
        {#if d.id === here}<em>questo</em>{/if}
      </button>
    {/each}
  {:else}
    {#each big as d, i (d.id)}
      <button class="device" class:on={app.settings.device === d.id} style:--i={i} onclick={() => pick(d.id)}>
        <Icon name={d.id} size={44} />
        <span>{d.name}</span>
        {#if d.id === here}<em>questo</em>{/if}
      </button>
    {/each}
    <button class="device" class:on={PHONES.includes(app.settings.device as DeviceId)} style:--i={big.length}
      onclick={() => (app.phones = true)}>
      <Icon name="mobile" size={44} />
      <span>Mobile</span>
      {#if PHONES.includes(here)}<em>questo</em>{/if}
    </button>
  {/if}
</div>

<style>
  .devices { display: grid; grid-template-columns: repeat(2, 1fr); grid-auto-rows: minmax(140px, auto); gap: 12px; }
  .device {
    position: relative; display: grid; justify-items: center; align-content: center; gap: 12px; padding: 28px 12px 24px;
    background: var(--surface-soft); border-radius: 16px; font-size: 18px; font-weight: 480;
    transition: transform 0.25s cubic-bezier(0.2, 0.8, 0.2, 1), background 0.2s, color 0.2s;
    animation: rise 0.5s calc(var(--i) * 60ms) cubic-bezier(0.2, 0.8, 0.2, 1) both;
  }
  .device:hover { transform: translateY(-3px); }
  .device.on { background: var(--ink); color: var(--canvas); }
  /* iPhone and Android: each one takes the two cells of its column */
  .tall { grid-row: span 2; gap: 16px; font-size: 20px; animation: grow 0.55s calc(var(--i) * 80ms) cubic-bezier(0.2, 0.9, 0.3, 1.1) both; }
  em {
    position: absolute; top: 10px; right: 10px; font-style: normal; font-family: var(--mono);
    font-size: 11px; letter-spacing: 0.6px; text-transform: uppercase; padding: 3px 8px; border-radius: 50px;
    background: var(--block-lime); color: var(--ink);
  }
  @keyframes rise { from { opacity: 0; transform: translateY(12px); } }
  /* the card opens downwards, from one cell to two */
  @keyframes grow { from { opacity: 0.4; clip-path: inset(0 0 52% 0 round 16px); } to { clip-path: inset(0 round 16px); } }
  @media (prefers-reduced-motion: reduce) { .device { animation: none; } }
</style>
