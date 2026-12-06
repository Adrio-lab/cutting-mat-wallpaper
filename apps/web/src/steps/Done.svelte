<script lang="ts">
  import { encodeShare, resolveScreen } from '@cmw/core';
  import { onMount } from 'svelte';
  import { app } from '../wizard.svelte';
  import Icon from '../Icon.svelte';
  import { buildRequest, renderer } from '../renderer';

  let { onready }: { onready: (ready: boolean) => void } = $props();

  let file = $state<File | null>(null);
  let failed = $state(false);
  let copied = $state(false);

  const screen = $derived(resolveScreen(app.settings));
  /** on iPhone and iPad the share sheet is the way to put an image in Photos */
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const canSave = $derived(ios && !!file && !!navigator.canShare?.({ files: [file] }));

  onMount(() => {
    onready(false);
    const started = performance.now();
    buildRequest($state.snapshot(app.settings), app.userLogo)
      .then((req) => renderer.png(req).then((blob) => ({ req, blob })))
      .then(({ req, blob }) => {
        file = new File([blob], `cutting-mat-${req.width}x${req.height}.png`, { type: 'image/png' });
        // let the "landing" read as a moment, even when the render is instant
        setTimeout(() => onready(true), Math.max(0, 350 - (performance.now() - started)));
      })
      .catch(() => (failed = true));
    return () => onready(false);
  });

  function download() {
    if (!file) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  async function saveToPhotos() {
    if (!file) return;
    try {
      await navigator.share({ files: [file] });
    } catch {
      /* the user closed the sheet */
    }
  }

  async function copyLink() {
    const url = location.origin + location.pathname + encodeShare($state.snapshot(app.settings));
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      prompt('Copia questo link', url);
    }
    copied = true;
    setTimeout(() => (copied = false), 2200);
  }

  const word = 'Pronto.';
</script>

{#if failed}
  <h1>Non ci sta</h1>
  <p class="notice">Con questo schermo il tappetino non entra: torna indietro e scegli un'altra misura.</p>
{:else if !file}
  <h1 class="wait">Lo preparo<span class="dots"><i>.</i><i>.</i><i>.</i></span></h1>
{:else}
  <h1 class="kinetic" aria-label={word}>
    {#each word.split('') as ch, i}<span style:--i={i} aria-hidden="true">{ch}</span>{/each}
    <span class="tick" aria-hidden="true"><Icon name="check" size={30} /></span>
  </h1>
  <p class="size" style:--i={8}>{screen.width} × {screen.height}</p>
  <div class="actions">
    {#if canSave}
      <button class="primary big" style:--i={9} onclick={saveToPhotos}><Icon name="download" size={22} />Salva nelle Foto</button>
    {:else}
      <button class="primary big" style:--i={9} onclick={download}><Icon name="download" size={22} />Scarica PNG</button>
    {/if}
    <button class="ghost big" style:--i={10} onclick={copyLink}>
      <Icon name={copied ? 'check' : 'link'} size={22} />{copied ? 'Link copiato' : 'Copia link'}
    </button>
  </div>
{/if}

<style>
  .wait { display: flex; }
  .dots i { font-style: normal; animation: blink 1.2s infinite both; }
  .dots i:nth-child(2) { animation-delay: 0.2s; }
  .dots i:nth-child(3) { animation-delay: 0.4s; }
  @keyframes blink { 0%, 100% { opacity: 0.15; } 40% { opacity: 1; } }

  /* kinetic type: each letter springs up from below its baseline, one after the other */
  .kinetic { display: flex; align-items: center; font-size: 56px; font-weight: 340; letter-spacing: -1.5px; line-height: 1; overflow: hidden; padding-bottom: 6px; }
  .kinetic span { display: inline-block; animation: up 0.7s calc(0.35s + var(--i) * 45ms) cubic-bezier(0.2, 0.9, 0.25, 1.2) both; }
  .tick {
    margin-left: 14px; width: 48px; height: 48px; border-radius: 9999px; background: var(--block-lime);
    display: inline-grid !important; place-items: center;
    animation: spin 0.6s 0.75s cubic-bezier(0.2, 0.9, 0.3, 1.3) both !important;
  }
  .tick :global(path) { stroke-dasharray: 40; stroke-dashoffset: 40; animation: draw 0.45s 1.05s ease-out forwards; }
  .size, .actions > * { animation: rise 0.55s calc(0.35s + var(--i) * 70ms) cubic-bezier(0.2, 0.8, 0.2, 1) both; }
  .size { margin: -8px 0 0; font-family: var(--mono); font-size: 14px; letter-spacing: 0.6px; }
  .actions { display: grid; gap: 10px; }
  .big { display: flex; align-items: center; justify-content: center; gap: 10px; font-size: 18px; min-height: 56px; }
  @keyframes up { from { transform: translateY(110%) rotate(8deg); opacity: 0; } }
  @keyframes spin { from { transform: scale(0) rotate(-120deg); } }
  @keyframes draw { to { stroke-dashoffset: 0; } }
  @keyframes rise { from { opacity: 0; transform: translateY(14px); } }
  @media (prefers-reduced-motion: reduce) {
    .kinetic span, .tick, .size, .actions > *, .dots i { animation: none !important; }
    .tick :global(path) { animation: none; stroke-dashoffset: 0; }
  }
</style>
