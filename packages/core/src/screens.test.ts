import { describe, expect, it } from 'vitest';
import { createLayers } from './defaults';
import { DEVICES, guessDevice, matchScreen } from './devices';
import { type CellRect, solveLayout } from './layout';
import { evenSize, FORMATS, PROFILES, ratioLabel, reserveFor } from './screens';
import { DEFAULT_SETTINGS, resolveSettings } from './settings';
import { gridRect } from './zones';

const sizes = FORMATS.flatMap((f) => f.sizes.map((s) => [f.id, s.w, s.h] as const));
const customs = [[720, 720], [7680, 720], [720, 7680], [1366, 768], [1600, 2560], [7680, 4320]] as const;
const cases = [...sizes, ...customs.map(([w, h]) => ['custom', w, h] as const)];
const desktopProfiles = PROFILES.filter((p) => p.id !== 'iphone' && p.id !== 'android');
/** every device model, with the device's own profile (iPads in both orientations) */
const deviceCases = DEVICES.flatMap((d) =>
  d.options.flatMap((o) => o.sizes.flatMap((z) => {
    const list: [string, number, number, string][] = [[`${d.id} ${o.id}`, z.w, z.h, d.profile]];
    if (d.rotatable) list.push([`${d.id} ${o.id} portrait`, z.h, z.w, d.profile]);
    return list;
  })),
);

const apart = (a: CellRect, b: CellRect) =>
  a.col + a.w <= b.col || b.col + b.w <= a.col || a.row + a.h <= b.row || b.row + b.h <= a.row;

describe('every format and profile', () => {
  const all = [
    ...cases.flatMap(([id, w, h]) => desktopProfiles.map((p) => [id, w, h, p.id] as const)),
    ...deviceCases,
  ];
  for (const [id, w, h, profile] of all) {
    {
      const p = { id: profile };
      it(`${id} ${w}x${h} ${p.id}`, () => {
        const reserve = reserveFor(p.id, w, h, { top: 40, bottom: 80 });
        const l = solveLayout(w, h, reserve);
        // grid rules
        expect(l.cell % 2).toBe(0);
        expect(l.cols % 2).toBe(1);
        expect(l.rows % 2).toBe(1);
        expect(Number.isInteger(l.left) && Number.isInteger(l.top)).toBe(true);
        expect([0, 1]).toContain(w - l.cols * l.cell - 2 * l.left); // odd widths: 1 px more on the right
        expect(l.top).toBe(l.left + reserve.top);
        // the three approved 16:9 presets keep their hand-tuned margins
        const approved = p.id === 'windows' && id.includes('16:9');
        if (!approved) expect(l.bottom).toBeGreaterThanOrEqual(reserve.bottom + Math.ceil((14 * l.cell) / 10));
        expect(l.top + l.rows * l.cell + l.bottom).toBe(h);
        // boxes: inside the grid, apart, title centred horizontally, edges on major lines
        const { title, caption, label } = l.boxes;
        for (const b of [title, caption, label]) {
          expect(b.col).toBeGreaterThanOrEqual(0);
          expect(b.row).toBeGreaterThanOrEqual(0);
          expect(b.col + b.w).toBeLessThanOrEqual(l.cols);
          expect(b.row + b.h).toBeLessThanOrEqual(l.rows);
        }
        expect(apart(title, caption) && apart(title, label) && apart(caption, label)).toBe(true);
        expect(title.col * 2 + title.w).toBe(l.cols);
        expect((title.col - l.majorCol) % 5).toBe(0);
        expect((caption.col - l.majorCol) % 5).toBe(0);
        expect(caption.col + caption.w).toBe(l.cols);
        expect(label.row % 5).toBe(0);
        // zones in pixels: whole numbers, inside the frame
        const g = gridRect(l);
        for (const z of createLayers().flatMap((layer) => layer.zones?.(l) ?? [])) {
          const r = z.rect;
          expect([r.x, r.y, r.w, r.h].every(Number.isInteger)).toBe(true);
          expect(r.x >= g.x && r.y >= g.y && r.x + r.w <= g.x + g.w && r.y + r.h <= g.y + g.h).toBe(true);
        }
      });
    }
  }
});

describe('screen helpers', () => {
  it('makes custom sizes even and within limits', () => {
    expect(evenSize(1921)).toBe(1920);
    expect(evenSize(10)).toBe(720);
    expect(evenSize(99999)).toBe(7680);
    expect(evenSize(Number.NaN)).toBe(720);
  });

  it('writes a readable ratio or the pixel size', () => {
    expect(ratioLabel(1920, 1080)).toBe('16 X 9 ASPECT RATIO');
    expect(ratioLabel(1366, 768)).toBe('1366 X 768 PX');
  });

  it('puts the right ratio or model on the label', () => {
    const label = (device: string, format: string, resolution = '') =>
      resolveSettings({ ...DEFAULT_SETTINGS, device, format, resolution }, 2026).content.label[1];
    expect(label('windows', '21:9', '3440x1440')).toBe('21 X 9 ASPECT RATIO - 2026');
    expect(label('windows', '16:10', '1920x1200')).toBe('16 X 10 ASPECT RATIO - 2026');
    expect(label('windows', '16:9', 'nonsense')).toBe('16 X 9 ASPECT RATIO - 2026');
    expect(label('mac', 'mbp14')).toBe('MACBOOK PRO 14 - 2026');
    expect(label('mac', 'external', '3440x1440')).toBe('21 X 9 ASPECT RATIO - 2026');
    expect(label('iphone', 'iphone-16')).toBe('IPHONE - 2026');
  });

  it('uses the device: its sizes, its profile, the iPad orientation', () => {
    const screen = (s: Partial<typeof DEFAULT_SETTINGS>) => resolveSettings({ ...DEFAULT_SETTINGS, ...s }).screen;
    const mac = screen({ device: 'mac', format: 'mbp16' });
    expect([mac.width, mac.height, mac.reserve.id]).toEqual([3456, 2234, 'macos']);
    const ipad = screen({ device: 'ipad', format: 'ipad-pro13', orientation: 'portrait' });
    expect([ipad.width, ipad.height]).toEqual([2064, 2752]);
    const phone = screen({ device: 'iphone', format: 'iphone-16' });
    expect([phone.width, phone.height, phone.reserve.id]).toEqual([1179, 2556, 'iphone']);
    // every device takes a custom size; phones keep odd widths, the rest are made even
    const odd = screen({ device: 'iphone', format: 'custom', customWidth: 1179, customHeight: 2556 });
    expect([odd.width, odd.height, odd.ratio]).toEqual([1179, 2556, 'IPHONE']);
    expect(screen({ device: 'ipad', format: 'custom', customWidth: 1640, customHeight: 2360, orientation: 'landscape' }).width).toBe(1640);
    const android = screen({ device: 'android', format: 'pixel-pro' });
    expect([android.width, android.height, android.reserve.id, android.ratio]).toEqual([1280, 2856, 'android', 'ANDROID']);
    expect(screen({ device: 'mac', format: 'custom', customWidth: 3001 }).width).toBe(3000);
  });

  it('recognises the screen it runs on', () => {
    expect(guessDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)')).toBe('iphone');
    expect(guessDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe('ipad');
    expect(guessDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0)).toBe('mac');
    expect(guessDevice('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe('windows');
    expect(guessDevice('Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36')).toBe('android');
    expect(matchScreen('android', 1080, 2340)?.format).toBe('galaxy-s');
    expect(matchScreen('mac', 3024, 1964)).toEqual({ format: 'mbp14', resolution: '3024x1964', orientation: 'landscape' });
    expect(matchScreen('ipad', 1640, 2360)?.orientation).toBe('portrait');
    expect(matchScreen('windows', 2560, 1440)?.format).toBe('16:9');
    expect(matchScreen('windows', 1366, 768)).toBeNull();
  });

  it('falls back to safe values for unknown formats', () => {
    const r = resolveSettings({ ...DEFAULT_SETTINGS, format: 'phone', profile: '???' });
    expect([r.screen.width, r.screen.height, r.screen.reserve.id]).toEqual([2560, 1440, 'windows']);
  });
});
