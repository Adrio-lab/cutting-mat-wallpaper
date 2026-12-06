<script lang="ts">
  /** The mat, always visible at the top. Rendered at full size (in a worker when possible), shown scaled. */
  import { app } from './wizard.svelte';
  import { buildRequest, renderer } from './renderer';

  let { celebrate = false }: { celebrate?: boolean } = $props();

  let canvas: HTMLCanvasElement;
  let error = $state(false);
  let ratio = $state(16 / 9);

  $effect(() => {
    const settings = $state.snapshot(app.settings);
    const logo = app.userLogo;
    buildRequest(settings, logo)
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
