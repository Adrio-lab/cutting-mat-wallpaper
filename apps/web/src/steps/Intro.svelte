<script lang="ts">
  /** Landing screen: the logo, a slow river of made-up mats, one button. */
  import { pickForeground } from '@cmw/core';
  import BooLogo from '../BooLogo.svelte';

  let { oncreate }: { oncreate: () => void } = $props();

  const palette = ['#C9540F', '#1F3A5F', '#E94B6A', '#1D7A55', '#FFE600', '#7A2E8C', '#3E7CB1', '#111111', '#E8E2D6', '#2F9C95'];

  /** Each mat: its colour, its line colour (same rule as the real mats: 3:1), a tilt and a little variety. */
  const mats = palette.map((bg, i) => ({
    bg,
    fg: pickForeground(bg, 'graphic').color,
    tilt: [-7, 4, -3, 8, -5, 2, 6, -8, 3, -2][i],
    lift: [6, -10, 14, -4, 0, 10, -12, 4, -6, 12][i],
    diag: i % 3 !== 1,
    arc: i % 2 === 0,
    wide: i % 4 !== 3,
    // mixed corners: big round ones and a few tighter ones
    radius: ['44px 44px 44px 14px', '36px', '14px 48px 48px 48px', '48px 14px 48px 48px', '40px', '44px 44px 14px 44px',
      '30px 48px', '48px 48px 48px 18px', '38px', '16px 44px 44px 44px'][i],
  }));
  // twice, so the strip can loop without a seam
  const strip = [...mats, ...mats];
</script>

<section class="intro">
  <div class="brand"><BooLogo width={200} /></div>

  <div class="river" aria-hidden="true">
    <div class="track">
      {#each strip as m, i}
        <div class="mat" class:wide={m.wide} style:--bg={m.bg} style:--tilt={`${m.tilt}deg`} style:--lift={`${m.lift}px`} style:--d={`${(i % mats.length) * -0.7}s`} style:--r={m.radius}>
          <svg viewBox={m.wide ? '0 0 160 100' : '0 0 120 100'} preserveAspectRatio="none">
            <rect width="100%" height="100%" fill={m.bg} />
            <g stroke={m.fg} fill="none" stroke-width="1.4">
              <rect x="14" y="14" width={m.wide ? 132 : 92} height="68" rx="2" />
              <path d={m.wide ? 'M47 14v68M80 14v68M113 14v68M14 48h132' : 'M45 14v68M76 14v68M14 48h92'} />
              {#if m.diag}<path d={m.wide ? 'M14 82L100 14' : 'M14 82L70 14'} stroke-dasharray="3 3" />{/if}
              {#if m.arc}<path d="M14 52a30 30 0 0 1 30 30" stroke-dasharray="2 3" />{/if}
            </g>
          </svg>
        </div>
      {/each}
    </div>
  </div>

  <h1>Crea il tuo Cutting Mat</h1>
  <button class="next create" onclick={oncreate}>Crea</button>
</section>

<style>
  .intro {
    min-height: 100vh; min-height: 100dvh; box-sizing: border-box; display: grid;
    grid-template-rows: 1fr auto auto auto; grid-template-columns: minmax(0, 1fr); justify-items: center; gap: 28px; padding: 24px 0 20px; overflow: hidden;
  }
  /* the logo sits a little above the centre of its space */
  .brand { align-self: center; margin-top: -6vh; animation: in 0.9s 0.05s cubic-bezier(0.2, 0.8, 0.2, 1) both; }

  .river { width: 100%; padding: 36px 0; overflow-x: clip; overflow-y: visible; animation: fade 1.2s 0.25s ease both; }
  .track { display: flex; width: max-content; animation: flow 60s linear infinite; }
  .mat {
    position: relative; width: 150px; aspect-ratio: 1.2; margin-left: -18px; flex: none;
    transform: translateY(var(--lift)) rotate(var(--tilt));
  }
  .mat.wide { width: 190px; aspect-ratio: 1.6; }
  /* the glow: the mat's own colour, blurred, barely there, breathing */
  .mat::before {
    content: ''; position: absolute; inset: 8%; border-radius: var(--r); background: var(--bg);
    filter: blur(26px); opacity: 0.22; z-index: -1;
    animation: breathe 5s var(--d) ease-in-out infinite;
  }
  .mat svg { display: block; width: 100%; height: 100%; border-radius: var(--r); overflow: hidden; }

  h1 { text-align: center; padding: 0 24px; animation: in 0.8s 0.4s cubic-bezier(0.2, 0.8, 0.2, 1) both; }
  /* same width as "Continua" inside the step card, so every next button is the same button */
  .create { width: calc(min(100% - 32px, 460px) - 2 * clamp(20px, 5vw, 28px)); animation: in 0.8s 0.55s cubic-bezier(0.2, 0.8, 0.2, 1) both; }

  @keyframes flow { to { transform: translateX(-50%); } }
  @keyframes breathe { 0%, 100% { opacity: 0.14; transform: scale(0.94); } 50% { opacity: 0.32; transform: scale(1.04); } }
  @keyframes in { from { opacity: 0; transform: translateY(16px); } }
  @keyframes fade { from { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) {
    .track, .mat::before, .brand, .river, h1, .create { animation: none; }
  }
</style>
