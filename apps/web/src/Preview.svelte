<script lang="ts">
  /** The mat, always visible at the top. Rendered at full size (in a worker when possible), shown scaled. */
  import { app } from './wizard.svelte';
  import { buildRequest, renderer } from './renderer';
  import { resolveSettings, slotPx, solveLayout, stickerSlots } from '@cmw/core';
  import { stickers } from './sticker-state.svelte';
  import { startDrag } from './drag';

  /** slots: the stickers step, where the places for stickers are shown and can be dropped on */
  let { celebrate = false, slots = false }: { celebrate?: boolean; slots?: boolean } = $props();

  /** the sticker places, in % of the mat */
  const places = $derived.by(() => {
    const { width, height, reserve } = resolveSettings(app.settings).screen;
    try {
      const l = solveLayout(width, height, reserve);
      return stickerSlots(l).map((s) => {
        const r = slotPx(l, s);
        return { x: (r.x / width) * 100, y: (r.y / height) * 100, w: (r.w / width) * 100, h: (r.h / height) * 100, tilt: s.tilt };
      });
    } catch {
      return [];
    }
  });

  $effect(() => {
    if (stickers.landed === null) return;
    const t = setTimeout(() => (stickers.landed = null), 600);
    return () => clearTimeout(t);
  });

  let canvas: HTMLCanvasElement;
  let error = $state(false);
  let ratio = $state(16 / 9);

  $effect(() => {
    const settings = $state.snapshot(app.settings);
    const logo = app.userLogo;
    const onMat = stickers.onMat(places.length);
    buildRequest(settings, logo, onMat)
      .then((req) => renderer.preview(req))
      .then((bitmap) => {
        if (!bitmap) return; // replaced by a newer change
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        ratio = bitmap.width / bitmap.height;
        (canvas.getContext('bitmaprenderer') as ImageBitmapRenderingContext).transferFromImageBitmap(bitmap);
        error = false;
      })
      .catch(() => (error = true));
  });
</script>

<div class="stage">
  <div class="frame" class:celebrate style:--ratio={ratio}>
    <canvas bind:this={canvas} class:stale={error} aria-label="Anteprima del tappetino"></canvas>
    {#if celebrate}<span class="sweep" aria-hidden="true"></span>{/if}
    {#if slots && stickers.list.length}
      <div class="places" class:active={stickers.dragging !== null}>
        {#each places as p, i}
          {@const id = stickers.placed[i]}
          {@const sticker = id ? stickers.list.find((s) => s.id === id) : undefined}
          <div class="place" data-slot={i} class:full={!!sticker} class:over={stickers.over === i}
            class:landed={stickers.landed === i} class:lifted={stickers.dragging?.from === i}
            style:left="{p.x}%" style:top="{p.y}%" style:width="{p.w}%" style:height="{p.h}%" style:--i={i}>
            {#if sticker}
              <button class="grab" aria-label="Sposta o stacca questo adesivo"
                onpointerdown={(e) => startDrag(e, sticker.id, stickers.url(sticker), i, () => {})}></button>
            {/if}
          </div>
        {/each}
      </div>
    {/if}
  </div>
  {#if error}<p class="error">Su questo schermo il tappetino non ci sta.</p>{/if}
</div>

<style>
  .stage { display: grid; justify-items: center; gap: 12px; padding: 0 24px; }
  .frame {
    position: relative; aspect-ratio: var(--ratio);
    height: min(38vh, calc(min(100vw - 48px, 880px) / var(--ratio)));
    border-radius: 10px; overflow: hidden; box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06);
  }
  canvas { display: block; width: 100%; height: 100%; }
  canvas.stale { opacity: 0.35; }
  .error { margin: 0; font-size: 15px; font-weight: 480; }

  /* sticker places: dashed squares on the mat; while dragging they light up, the one under the finger grows */
  .places { position: absolute; inset: 0; }
  .place {
    position: absolute; box-sizing: border-box; border-radius: 12%;
    outline: 2px dashed rgba(255, 255, 255, 0.85); outline-offset: -4%;
    box-shadow: inset 0 0 0 999px rgba(0, 0, 0, 0.06);
    transition: transform 0.25s cubic-bezier(0.3, 1.4, 0.5, 1), box-shadow 0.2s, outline-color 0.2s;
    animation: hint 1.4s calc(var(--i) * 90ms) ease-in-out 2 both;
  }
  .place.full { outline-color: transparent; box-shadow: none; animation: none; }
  .active .place:not(.full), .active .place.lifted { outline-color: #fff; box-shadow: inset 0 0 0 999px rgba(255, 255, 255, 0.22); animation: breathe 0.9s ease-in-out infinite; }
  .active .place.full:not(.lifted) { outline: 2px solid rgba(255, 255, 255, 0.7); }
  .place.over { transform: scale(1.12); box-shadow: inset 0 0 0 999px rgba(255, 255, 255, 0.4) !important; animation: none !important; }
  .place.landed { animation: stick 0.5s cubic-bezier(0.3, 1.5, 0.5, 1); }
  .grab { position: absolute; inset: 0; width: 100%; height: 100%; background: none; padding: 0; border-radius: inherit; cursor: grab; touch-action: none; }
  .grab:active { cursor: grabbing; }
  @keyframes hint { 50% { transform: scale(1.08); box-shadow: inset 0 0 0 999px rgba(255, 255, 255, 0.3); } }
  @keyframes breathe { 50% { transform: scale(1.05); } }
  @keyframes stick { 0% { transform: scale(1.25); } 60% { transform: scale(0.94); } 100% { transform: none; } }
  @media (prefers-reduced-motion: reduce) { .place, .place.landed, .active .place:not(.full) { animation: none; } }

  /* final screen: the mat lands, then a light line scans it once */
  .celebrate { animation: land 0.9s cubic-bezier(0.2, 0.9, 0.25, 1.15) both; }
  .sweep {
    position: absolute; top: 0; bottom: 0; left: 0; width: 3px; background: var(--canvas);
    animation: sweep 1.1s 0.45s cubic-bezier(0.6, 0, 0.3, 1) both;
  }
  @keyframes land {
    0% { transform: translateY(18px) scale(0.92) rotate(-1.2deg); }
    60% { transform: translateY(-4px) scale(1.015) rotate(0.2deg); }
    100% { transform: none; }
  }
  @keyframes sweep {
    from { left: 0; opacity: 1; }
    85% { opacity: 1; }
    to { left: 100%; opacity: 0; }
  }
  @media (prefers-reduced-motion: reduce) {
    .celebrate, .sweep { animation: none; }
    .sweep { display: none; }
  }
</style>
