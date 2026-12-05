import { describe, expect, it } from 'vitest';
import { createLayers } from './defaults';
import { type CellRect, solveLayout } from './layout';
import { evenSize, FORMATS, PROFILES, ratioLabel, reserveFor } from './screens';
import { DEFAULT_SETTINGS, resolveSettings } from './settings';
import { gridRect } from './zones';

const sizes = FORMATS.flatMap((f) => f.sizes.map((s) => [f.id, s.w, s.h] as const));
const customs = [[720, 720], [7680, 720], [720, 7680], [1366, 768], [1600, 2560], [7680, 4320]] as const;
const cases = [...sizes, ...customs.map(([w, h]) => ['custom', w, h] as const)];

const apart = (a: CellRect, b: CellRect) =>
  a.col + a.w <= b.col || b.col + b.w <= a.col || a.row + a.h <= b.row || b.row + b.h <= a.row;

describe('every format and profile', () => {
  for (const [id, w, h] of cases) {
    for (const p of PROFILES) {
      it(`${id} ${w}x${h} ${p.id}`, () => {
        const reserve = reserveFor(p.id, w, h, { top: 40, bottom: 80 });
        const l = solveLayout(w, h, reserve);
        // grid rules
        expect(l.cell % 2).toBe(0);
        expect(l.cols % 2).toBe(1);
        expect(l.rows % 2).toBe(1);
        expect(Number.isInteger(l.left) && Number.isInteger(l.top)).toBe(true);
        expect(l.left * 2 + l.cols * l.cell).toBe(w);
        expect(l.top).toBe(l.left + reserve.top);
        // the three approved 16:9 presets keep their hand-tuned margins
        const approved = p.id === 'windows' && id === '16:9';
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

  it('puts the right ratio on the label', () => {
    const label = (format: string, resolution: string) =>
      resolveSettings({ ...DEFAULT_SETTINGS, format, resolution }, 2026).content.label[1];
    expect(label('21:9', '3440x1440')).toBe('21 X 9 ASPECT RATIO - 2026');
    expect(label('16:10', '1920x1200')).toBe('16 X 10 ASPECT RATIO - 2026');
    expect(label('ipad-portrait', '1640x2360')).toBe('IPAD PORTRAIT - 2026');
    expect(label('16:9', 'nonsense')).toBe('16 X 9 ASPECT RATIO - 2026');
  });

  it('falls back to safe values for unknown formats', () => {
    const r = resolveSettings({ ...DEFAULT_SETTINGS, format: 'phone', profile: '???' });
    expect([r.screen.width, r.screen.height, r.screen.reserve.id]).toEqual([2560, 1440, 'windows']);
  });
});
