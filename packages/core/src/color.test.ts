import { describe, expect, it } from 'vitest';
import { contrast, LEVEL_RATIO, parseHex, pickForeground } from './color';
import { DEFAULT_SETTINGS, loadSettings, resolveSettings } from './settings';
import { splitLines } from './text';

describe('pickForeground', () => {
  const bgs = ['#C9540F', '#1D7A55', '#777777', '#000000', '#FFFFFF', '#FFE600', '#0047AB', '#E91E63', '#808080'];
  for (const bg of bgs)
    for (const level of ['graphic', 'AA', 'AAA'] as const)
      it(`${bg} ${level}`, () => {
        const p = pickForeground(bg, level);
        const real = contrast(parseHex(p.color)!, parseHex(bg)!);
        expect(real).toBeCloseTo(p.ratio, 5);
        if (p.reachable) expect(real).toBeGreaterThanOrEqual(LEVEL_RATIO[level]);
      });
  it('AA is always reachable on greys', () => {
    for (let v = 0; v <= 255; v += 5) {
      const h = '#' + v.toString(16).padStart(2, '0').repeat(3);
      expect(pickForeground(h, 'AA').reachable).toBe(true);
    }
  });
});

describe('splitLines', () => {
  it('keeps a short sentence on one line', () => expect(splitLines('Keep going anyway.', 5)).toEqual(['Keep going anyway.']));
  it('keeps explicit breaks', () => expect(splitLines('a b\nc', 5)).toEqual(['a b', 'c']));
  it('balances lines', () => expect(splitLines('one two three four five six', 2, 10)).toEqual(['one two three', 'four five six']));
});

describe('settings', () => {
  it('old or broken saves keep working', () => {
    const s = loadSettings({ background: '#123456', unknownField: 1, unit: 42 });
    expect(s.background).toBe('#123456');
    expect(s.unit).toBe(DEFAULT_SETTINGS.unit);
  });
  it('label follows the format', () => {
    expect(resolveSettings(DEFAULT_SETTINGS, 2560, 1440, 2026).content.label[1]).toBe('16 X 9 ASPECT RATIO - 2026');
  });
});

describe('manual foreground', () => {
  it('uses the hand-picked colour and reports its real contrast', () => {
    const r = resolveSettings({ ...DEFAULT_SETTINGS, foreground: '#F6CDB0' }, 2560, 1440);
    expect(r.theme.foreground).toBe('#F6CDB0');
    expect(r.pick.ratio).toBeCloseTo(3.0, 1);
  });
});
