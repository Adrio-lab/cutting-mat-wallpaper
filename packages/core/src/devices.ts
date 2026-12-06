/**
 * Devices the user can pick first: each has its own list of models (or aspect ratios for PCs)
 * and its system profile (which part of the screen is covered by bars, docks or the clock).
 * Sizes are physical pixels, the ones a wallpaper must have.
 */
import { FORMATS, type Resolution } from './screens';

export type DeviceId = 'mac' | 'windows' | 'ipad' | 'iphone';

export interface ScreenOption {
  id: string;
  name: string;
  /** first size = the most common one */
  sizes: Resolution[];
  /** what the vertical label says before " - <year>" ('' = computed from the size) */
  label: string;
}

export interface Device {
  id: DeviceId;
  name: string;
  /** profile id (see PROFILES) */
  profile: string;
  /** what the option list is called */
  optionName: string;
  options: ScreenOption[];
  /** iPad: landscape or portrait */
  rotatable: boolean;
  /** offers a "custom size" option */
  custom: boolean;
}

const one = (id: string, name: string, w: number, h: number): ScreenOption => ({
  id, name, sizes: [{ w, h }], label: name.toUpperCase(),
});

const ratios: ScreenOption[] = FORMATS.filter((f) => f.sizes.length && !f.id.startsWith('ipad')).map((f) => ({
  id: f.id, name: f.id, sizes: f.sizes, label: f.ratio,
}));

export const DEVICES: Device[] = [
  {
    id: 'mac', name: 'Mac', profile: 'macos', optionName: 'Modello', rotatable: false, custom: true,
    options: [
      one('mba13', 'MacBook Air 13', 2560, 1664),
      one('mba15', 'MacBook Air 15', 2880, 1864),
      one('mbp14', 'MacBook Pro 14', 3024, 1964),
      one('mbp16', 'MacBook Pro 16', 3456, 2234),
      one('imac24', 'iMac 24', 4480, 2520),
      one('studio', 'Studio Display', 5120, 2880),
      one('xdr', 'Pro Display XDR', 6016, 3384),
      {
        id: 'external', name: 'Monitor esterno', label: '',
        sizes: [{ w: 2560, h: 1440 }, { w: 3840, h: 2160 }, { w: 1920, h: 1080 }, { w: 3440, h: 1440 }, { w: 5120, h: 2880 }],
      },
    ],
  },
  { id: 'windows', name: 'Windows', profile: 'windows', optionName: 'Formato', rotatable: false, custom: true, options: ratios },
  {
    id: 'ipad', name: 'iPad', profile: 'ipad', optionName: 'Modello', rotatable: true, custom: false,
    options: [
      one('ipad', 'iPad', 2360, 1640),
      one('ipad-mini', 'iPad mini', 2266, 1488),
      one('ipad-air11', 'iPad Air 11', 2360, 1640),
      one('ipad-air13', 'iPad Air 13', 2732, 2048),
      one('ipad-pro11', 'iPad Pro 11', 2420, 1668),
      one('ipad-pro13', 'iPad Pro 13', 2752, 2064),
    ],
  },
  {
    id: 'iphone', name: 'iPhone', profile: 'iphone', optionName: 'Modello', rotatable: false, custom: false,
    options: [
      one('iphone-17', 'iPhone 16 Pro · 17 · 17 Pro', 1206, 2622),
      one('iphone-17-max', 'iPhone 16 Pro Max · 17 Pro Max', 1320, 2868),
      one('iphone-air', 'iPhone Air', 1260, 2736),
      one('iphone-16', 'iPhone 14 Pro · 15 · 15 Pro · 16', 1179, 2556),
      one('iphone-16-plus', 'iPhone 14 Pro Max · 15 Plus · 15 Pro Max · 16 Plus', 1290, 2796),
      one('iphone-14', 'iPhone 12 · 13 · 14 · 16e', 1170, 2532),
      one('iphone-mini', 'iPhone 12 mini · 13 mini', 1080, 2340),
    ],
  },
];

/** Shorter label for the mat: "IPHONE 16 PRO" rather than the whole list of models. */
for (const o of DEVICES.find((d) => d.id === 'iphone')!.options) o.label = 'IPHONE';

export const deviceOf = (id: string): Device => DEVICES.find((d) => d.id === id) ?? DEVICES[1];

/** Guesses the device from the browser's user agent. */
export function guessDevice(ua: string, touchPoints = 0): DeviceId {
  if (/iPhone|iPod/.test(ua)) return 'iphone';
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1)) return 'ipad';
  if (/Macintosh|Mac OS X/.test(ua)) return 'mac';
  return 'windows';
}

export interface ScreenChoice { format: string; resolution: string; orientation: 'landscape' | 'portrait' }

/**
 * Finds the option and size that match a physical screen size, for the suggestion
 * ("your screen looks like…"). Either orientation counts. Returns null when nothing matches.
 */
export function matchScreen(device: DeviceId, w: number, h: number): ScreenChoice | null {
  const d = deviceOf(device);
  for (const o of d.options) {
    for (const z of o.sizes) {
      if (z.w === w && z.h === h) return { format: o.id, resolution: `${z.w}x${z.h}`, orientation: w >= h ? 'landscape' : 'portrait' };
      if (z.w === h && z.h === w) return { format: o.id, resolution: `${z.w}x${z.h}`, orientation: w >= h ? 'landscape' : 'portrait' };
    }
  }
  return null;
}
