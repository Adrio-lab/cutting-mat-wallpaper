/** Shared state of the wizard: settings (saved in the browser), the user's logo, the current step. */
import {
  type DeviceId,
  DEFAULT_SETTINGS,
  decodeShare,
  deviceOf,
  guessDevice,
  type LogoImage,
  loadSettings,
  matchScreen,
  type Settings,
} from '@cmw/core';

const STORE = 'cmw-settings';

export const STEPS = ['device', 'screen', 'logo', 'color', 'stickers', 'done'] as const;
export type Step = (typeof STEPS)[number];

function readSaved(): { settings: Settings; shared: boolean } {
  // a share link wins over what this browser had saved
  const shared = decodeShare(location.hash);
  if (shared) {
    history.replaceState(null, '', location.pathname + location.search);
    return { settings: shared, shared: true };
  }
  try {
    const raw = localStorage.getItem(STORE);
    return { settings: loadSettings(raw ? JSON.parse(raw) : null), shared: false };
  } catch {
    return { settings: { ...DEFAULT_SETTINGS }, shared: false };
  }
}

const start = readSaved();

export const app = $state({
  settings: start.settings,
  /** 0..5; a share link opens on the last step, to show the result first */
  step: start.shared ? STEPS.length - 1 : 0,
  /** the landing screen, before the six steps (skipped when a share link is opened) */
  intro: !start.shared,
  /** first step: "Mobile" picked, so iPhone and Android take the place of the four choices */
  phones: false,
  userLogo: null as LogoImage | null,
  userLogoName: '',
  /** the same logo as SVG text, for the small previews */
  userLogoSvg: '',
});

export function save() {
  try {
    localStorage.setItem(STORE, JSON.stringify(app.settings));
  } catch {
    /* private windows may refuse: nothing to do */
  }
}

/** The screen this page is running on, in physical pixels. */
export function thisScreen(): { device: DeviceId; w: number; h: number } {
  const dpr = window.devicePixelRatio || 1;
  return {
    device: guessDevice(navigator.userAgent, navigator.maxTouchPoints),
    w: Math.round(screen.width * dpr),
    h: Math.round(screen.height * dpr),
  };
}

/**
 * Picks a device and pre-selects the most likely model and size:
 * this very screen when it is that kind of device and we know its size, otherwise the most common one.
 * Returns true when the choice comes from this screen.
 */
export function chooseDevice(id: DeviceId): boolean {
  const s = app.settings;
  const here = thisScreen();
  const match = here.device === id ? matchScreen(id, here.w, here.h) : null;
  s.device = id;
  if (match) {
    s.format = match.format;
    s.resolution = match.resolution;
    s.orientation = match.orientation;
    return true;
  }
  const d = deviceOf(id);
  if (here.device === id) {
    // a screen we do not know: offer its exact size
    s.format = 'custom';
    s.customWidth = here.w;
    s.customHeight = here.h;
    return true;
  }
  const first = d.options[0];
  s.format = first.id;
  s.resolution = `${first.sizes[0].w}x${first.sizes[0].h}`;
  s.orientation = 'landscape';
  return false;
}

export const go = (to: number) => {
  app.step = Math.max(0, Math.min(STEPS.length - 1, to));
  window.scrollTo({ top: 0, behavior: 'smooth' });
};
