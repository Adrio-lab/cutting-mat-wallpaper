<script lang="ts">
  import { DEVICES, type DeviceId } from '@cmw/core';
  import { app, chooseDevice, go, thisScreen } from '../wizard.svelte';
  import Icon from '../Icon.svelte';

  const here = thisScreen().device;

  function pick(id: DeviceId) {
    chooseDevice(id);
    go(1);
  }
</script>

<h1>Per quale dispositivo?</h1>
<div class="devices">
  {#each DEVICES as d, i}
    <button class="device" class:on={app.settings.device === d.id} style:--i={i} onclick={() => pick(d.id)}>
      <Icon name={d.id} size={44} />
      <span>{d.name}</span>
      {#if d.id === here}<em>questo</em>{/if}
    </button>
  {/each}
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
  em {
    position: absolute; top: 10px; right: 10px; font-style: normal; font-family: var(--mono);
    font-size: 11px; letter-spacing: 0.6px; text-transform: uppercase; padding: 3px 8px; border-radius: 50px;
    background: var(--block-lime); color: var(--ink);
  }
  @keyframes rise { from { opacity: 0; transform: translateY(12px); } }
  @media (prefers-reduced-motion: reduce) { .device { animation: none; } }
</style>
