<script lang="ts">
  import { decodeShare } from '@cmw/core';
  import { onMount } from 'svelte';
  import { app, go, save, STEPS } from './wizard.svelte';
  import Icon from './Icon.svelte';
  import { svgToLogo } from './logo-import';
  import { loadLogo } from './logo-store';
  import Preview from './Preview.svelte';
  import Color from './steps/Color.svelte';
  import Device from './steps/Device.svelte';
  import Done from './steps/Done.svelte';
  import Intro from './steps/Intro.svelte';
  import Logo from './steps/Logo.svelte';
  import Screen from './steps/Screen.svelte';
  import Stickers from './steps/Stickers.svelte';
  import { stickers } from './sticker-state.svelte';

  /** back: from iPhone/Android to the four choices, from the first step to the landing screen, else one step */
  function back() {
    if (app.step > 0) go(app.step - 1);
    else if (app.phones) app.phones = false;
    else app.intro = true;
  }

  let ready = $state(false);

  // every change is kept in this browser
  $effect(() => {
    void JSON.stringify(app.settings);
    save();
  });

  onMount(() => {
    stickers.load();
    loadLogo().then(async (saved) => {
      if (!saved) return;
      try {
        app.userLogo = await svgToLogo(saved.svg);
        app.userLogoName = saved.name;
        app.userLogoSvg = saved.svg;
      } catch {
        /* a broken save: Boo is used */
      }
    });
    // a share link pasted into a tab where the app is already open
    const onHash = () => {
      const shared = decodeShare(location.hash);
      if (!shared) return;
      history.replaceState(null, '', location.pathname + location.search);
      app.settings = shared;
      app.intro = false;
      go(STEPS.length - 1);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  });
</script>

{#if app.intro}
  <Intro oncreate={() => { app.intro = false; go(0); }} />
{:else}
<header>
  <button class="back" onclick={back} aria-label="Indietro">
    <Icon name="back" size={22} />
  </button>
  <div class="progress" style:--n={STEPS.length} role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={app.step + 1}>
    {#each STEPS as _, i}<span class:done={i <= app.step}></span>{/each}
  </div>
  <span class="spacer"></span>
</header>

<Preview celebrate={app.step === STEPS.length - 1 && ready} slots={app.step === 4} />

<main>
  {#key app.step}
    <div class="card">
      {#if app.step === 0}<Device />
      {:else if app.step === 1}<Screen />
      {:else if app.step === 2}<Logo />
      {:else if app.step === 3}<Color />
      {:else if app.step === 4}<Stickers />
      {:else}<Done onready={(r) => (ready = r)} />{/if}
    </div>
  {/key}
</main>
{/if}

<style>
  header { display: grid; grid-template-columns: 44px 1fr 44px; align-items: center; gap: 16px; padding: 16px 24px; max-width: 880px; margin: 0 auto; }
  .back {
    width: 44px; height: 44px; border-radius: 9999px; background: var(--surface-soft); color: var(--ink);
    display: grid; place-items: center; padding: 0; transition: opacity 0.2s, transform 0.2s;
  }
  .back:hover { transform: translateX(-2px); }
  .progress { display: grid; grid-template-columns: repeat(var(--n), 1fr); gap: 6px; }
  .progress span { height: 4px; border-radius: 50px; background: var(--hairline); position: relative; overflow: hidden; }
  .progress span::after {
    content: ''; position: absolute; inset: 0; background: var(--ink); transform: scaleX(0); transform-origin: left;
    transition: transform 0.5s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .progress span.done::after { transform: scaleX(1); }
  main { display: grid; justify-items: center; padding: 24px 16px 48px; }
  .card {
    width: min(100%, 460px); box-sizing: border-box; background: var(--canvas); border-radius: 24px; padding: clamp(20px, 5vw, 28px);
    display: grid; gap: 16px; box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06);
    animation: enter 0.45s cubic-bezier(0.2, 0.8, 0.2, 1) both;
  }
  @keyframes enter { from { opacity: 0; transform: translateY(16px); } }
  @media (prefers-reduced-motion: reduce) { .card { animation: none; } }
</style>
