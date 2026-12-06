<script lang="ts">
  import { DEVICES, type DeviceId, PHONES } from '@cmw/core';
  import { app, chooseDevice, go, thisScreen } from '../wizard.svelte';
  import Icon from '../Icon.svelte';

  const here = thisScreen().device;
  /** four even choices: phones sit together under "Mobile" and split in two when picked */
  const big = DEVICES.filter((d) => !PHONES.includes(d.id));
  const phones = DEVICES.filter((d) => PHONES.includes(d.id));
  let split = $state(false);

  function pick(id: DeviceId) {
    chooseDevice(id);
    go(1);
  }
</script>

<h1>Per quale dispositivo?</h1>
<div class="devices">
  {#each big as d, i}
    <button class="device" class:on={app.settings.device === d.id} style:--i={i} onclick={() => pick(d.id)}>
      <Icon name={d.id} size={44} />
      <span>{d.name}</span>
      {#if d.id === here}<em>questo</em>{/if}
    </button>
  {/each}
  {#if split}
    <div class="device split" role="group" aria-label="Mobile">
      {#each phones as d, i}
        <button class="half" class:on={app.settings.device === d.id} style:--j={i} onclick={() => pick(d.id)}>
          <Icon name={d.id} size={26} />
          <span>{d.name}</span>
          {#if d.id === here}<em>questo</em>{/if}
        </button>
      {/each}
    </div>
  {:else}
    <button class="device" class:on={PHONES.includes(app.settings.device as DeviceId)} style:--i={big.length}
      aria-expanded="false" onclick={() => (split = true)}>
      <Icon name="mobile" size={44} />
      <span>Mobile</span>
      {#if PHONES.includes(here)}<em>questo</em>{/if}
    </button>
  {/if}
</div>

<style>
  .devices { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
  .device {
    position: relative; display: grid; justify-items: center; gap: 12px; padding: 28px 12px 24px;
    background: var(--surface-soft); border-radius: 16px; font-size: 18px; font-weight: 480;
    transition: transform 0.25s cubic-bezier(0.2, 0.8, 0.2, 1), background 0.2s, color 0.2s;
    animation: rise 0.5s calc(var(--i) * 60ms) cubic-bezier(0.2, 0.8, 0.2, 1) both;
  }
  .device:hover { transform: translateY(-3px); }
  .device.on { background: var(--ink); color: var(--canvas); }
  /* Mobile, opened: the same card holds two buttons, one above the other */
  .split { padding: 6px; gap: 6px; grid-template-rows: 1fr 1fr; justify-items: stretch; animation: none; }
  .split:hover { transform: none; }
  .half {
    position: relative; display: flex; align-items: center; justify-content: center; gap: 10px;
    border-radius: 12px; background: var(--canvas); font-size: 17px; font-weight: 480; padding: 10px;
    transition: transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1), background 0.2s, color 0.2s;
    animation: pop 0.45s calc(var(--j) * 70ms) cubic-bezier(0.2, 0.9, 0.3, 1.2) both;
  }
  .half:hover { transform: scale(1.02); }
  .half.on { background: var(--ink); color: var(--canvas); }
  .half em { top: 50%; translate: 0 -50%; right: 8px; }
  em {
    position: absolute; top: 10px; right: 10px; font-style: normal; font-family: var(--mono);
    font-size: 11px; letter-spacing: 0.6px; text-transform: uppercase; padding: 3px 8px; border-radius: 50px;
    background: var(--block-lime); color: var(--ink);
  }
  @keyframes rise { from { opacity: 0; transform: translateY(12px); } }
  @keyframes pop { from { opacity: 0; transform: scale(0.85); } }
  @media (prefers-reduced-motion: reduce) { .device, .half { animation: none; } }
</style>
