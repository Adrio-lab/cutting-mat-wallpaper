<script lang="ts">
  import { renderMat } from '@cmw/core';

  const sizes = [
    { label: '1080 (1920×1080)', w: 1920, h: 1080 },
    { label: '2K (2560×1440)', w: 2560, h: 1440 },
    { label: '4K (3840×2160)', w: 3840, h: 2160 },
  ];

  let canvas: HTMLCanvasElement;
  let size = $state(sizes[1]);
  let fontsReady = $state(false);

  // the canvas can only use a font once the browser has loaded it
  $effect(() => {
    Promise.all([
      document.fonts.load('400 92px Newsreader', 'It’s time to show up.'),
      document.fonts.load('400 20px Inter', 'Don’t wait until you feel ready. 0123456789°'),
      document.fonts.load('500 14px Inter', '0123456789'),
    ]).then(() => (fontsReady = true));
  });

  $effect(() => {
    if (!fontsReady) return;
    renderMat(canvas, { width: size.w, height: size.h });
  });

  function download() {
    canvas.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `cutting-mat-${size.w}x${size.h}.png`;
      a.click();
      URL.revokeObjectURL(a.href);
    }, 'image/png');
  }
</script>

<main>
  <header>
    <h1>Cutting Mat Wallpaper</h1>
    <label>
      Risoluzione
      <select bind:value={size}>
        {#each sizes as s}<option value={s}>{s.label}</option>{/each}
      </select>
    </label>
    <button onclick={download}>Scarica PNG</button>
  </header>
  <canvas bind:this={canvas}></canvas>
  <p class="note">L'anteprima è rimpicciolita: le righe sembrano irregolari. Il PNG scaricato è esatto, pixel per pixel.</p>
</main>

<style>
  main { padding: 1rem; display: grid; gap: 1rem; }
  header { display: flex; gap: 1rem; align-items: center; flex-wrap: wrap; }
  h1 { font-size: 1.1rem; margin: 0; }
  canvas { width: 100%; height: auto; max-height: 80vh; object-fit: contain; }
  .note { font-size: 0.8rem; opacity: 0.7; margin: 0; }
</style>
