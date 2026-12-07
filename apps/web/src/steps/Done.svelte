<script lang="ts">
  import { encodeShare, resolveScreen } from '@cmw/core';
  import { onMount } from 'svelte';
  import { app } from '../wizard.svelte';
  import Icon from '../Icon.svelte';
  import { buildRequest, renderer } from '../renderer';
  import { placesOf, stickers } from '../sticker-state.svelte';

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
    const settings = $state.snapshot(app.settings);
    // a share link opens straight here: the stickers kept in this browser may still be loading
    stickers
      .load()
      .then(() => buildRequest(settings, app.userLogo, stickers.onMat(placesOf(settings).all)))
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

  // donations: discreet, at the very bottom
  const BTC_ADDRESS = 'bc1q2exrwr8x0c4e970vveanxsz5rn2vhr8wjwe462';
  const PAYPAL = 'https://www.paypal.me/adrianolopizzo';
  let btcCopied = $state(0); // a new number replays the toast

  /** the card moves (it has a transform), so the toast lives on <body> to sit at the bottom of the screen */
  function portal(node: HTMLElement) {
    document.body.append(node);
    return { destroy: () => node.remove() };
  }

  async function copyBtc() {
    try {
      await navigator.clipboard.writeText(BTC_ADDRESS);
    } catch {
      prompt('Indirizzo BTC', BTC_ADDRESS);
    }
    btcCopied = Date.now();
    setTimeout(() => { if (Date.now() - btcCopied >= 2600) btcCopied = 0; }, 2700);
  }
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
  <div class="donate" style:--i={12}>
    <button class="coin" onclick={copyBtc} aria-label="Copia l'indirizzo Bitcoin per una donazione" title="Dona in Bitcoin">
      <Icon name="btc" size={20} />
    </button>
    <a class="coin" href={PAYPAL} target="_blank" rel="noopener noreferrer" aria-label="Dona con PayPal" title="Dona con PayPal">
      <Icon name="paypal" size={20} />
    </a>
  </div>
  {#key btcCopied}
    {#if btcCopied}
      <div class="toast" role="status" use:portal>
        <Icon name="copy" size={20} />
        <span class="words">{#each 'Indirizzo BTC copiato correttamente'.split(' ') as w, i}<span style:--w={i}>{w}</span>{/each}</span>
      </div>
    {/if}
  {/key}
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

  .donate { display: flex; justify-content: center; gap: 10px; margin-top: 8px; animation: rise 0.55s calc(0.35s + var(--i) * 70ms) cubic-bezier(0.2, 0.8, 0.2, 1) both; }
  .coin {
    width: 40px; height: 40px; padding: 0; display: grid; place-items: center; border-radius: 9999px;
    background: transparent; color: #6b6b67; border: 1px solid var(--hairline); text-decoration: none;
    transition: color 0.2s, background 0.2s, transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .coin:hover { color: var(--ink); background: var(--surface-soft); transform: translateY(-2px); }
  /* "copied": a green pill that springs up from the bottom, the words following one by one */
  .toast {
    position: fixed; left: 50%; bottom: 24px; translate: -50% 0; z-index: 10; display: flex; align-items: center; gap: 10px;
    padding: 14px 22px; border-radius: 9999px; background: #2e9e5b; color: #fff; font-size: 16px; font-weight: 540; white-space: nowrap;
    animation: toast 2.6s cubic-bezier(0.2, 0.9, 0.25, 1.15) both;
  }
  .toast :global(svg) { animation: spin 0.5s 0.1s cubic-bezier(0.2, 0.9, 0.3, 1.3) both; }
  .words { display: flex; gap: 0.3em; }
  .words span { display: inline-block; animation: up 0.5s calc(0.12s + var(--w) * 50ms) cubic-bezier(0.2, 0.9, 0.25, 1.2) both; }
  @keyframes toast {
    0% { opacity: 0; transform: translateY(24px) scale(0.9); }
    14%, 82% { opacity: 1; transform: none; }
    100% { opacity: 0; transform: translateY(12px) scale(0.96); }
  }
  @media (prefers-reduced-motion: reduce) {
    .donate, .toast, .toast :global(svg), .words span { animation: none !important; }
    .kinetic span, .tick, .size, .actions > *, .dots i { animation: none !important; }
    .tick :global(path) { animation: none; stroke-dashoffset: 0; }
  }
</style>
