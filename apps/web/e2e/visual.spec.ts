/**
 * The pixel check from the project notes, automated:
 * download the PNG, check its exact size, then measure the runs of foreground pixels across the grid.
 * Thin lines must be exactly 1 px and major lines exactly 4 px, everywhere, at every format.
 */
import { readFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';
import { PNG } from 'pngjs';
import { DEFAULT_SETTINGS, encodeShare, freeSlots, type Layout, type Rect, resolveSettings, type Settings, slotKey, slotPx, solveLayout } from '@cmw/core';

/** [device, model or ratio, resolution, orientation] */
const CASES: [string, string, string, 'landscape' | 'portrait'][] = [
  ['windows', '16:9', '1920x1080', 'landscape'],
  ['windows', '16:9', '2560x1440', 'landscape'],
  ['windows', '16:9', '3840x2160', 'landscape'],
  ['windows', '21:9', '3440x1440', 'landscape'],
  ['windows', '32:9', '5120x1440', 'landscape'],
  ['mac', 'mbp14', '3024x1964', 'landscape'],
  ['mac', 'external', '3440x1440', 'landscape'],
  ['ipad', 'ipad-pro13', '2752x2064', 'portrait'],
  ['iphone', 'iphone-16', '1179x2556', 'portrait'],
  ['android', 'pixel-pro', '1280x2856', 'portrait'],
];

const settingsFor = ([device, format, resolution, orientation]: (typeof CASES)[number]): Settings =>
  ({ ...DEFAULT_SETTINGS, device, format, resolution, orientation });

/** A share link opens the app on the last step; from there, download the PNG. */
async function download(page: Page, s: Settings): Promise<PNG> {
  await page.goto('/' + encodeShare(s));
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Scarica PNG/ }).click()]);
  const { width, height } = resolveSettings(s).screen;
  expect(file.suggestedFilename()).toBe(`cutting-mat-${width}x${height}.png`);
  return PNG.sync.read(readFileSync(await file.path()));
}

/** Pixels where something other than the grid is drawn: angle lines, arcs, the boxes, the frame. */
function busy(l: Layout, x: number, y: number): boolean {
  const ox = l.left;
  const oy = l.top + l.rows * l.cell;
  const dx = x - ox;
  const dy = oy - y;
  const near = 6;
  for (const a of [15, 30, 45, 60, 75]) {
    const r = (a * Math.PI) / 180;
    if (Math.abs(dx * Math.sin(r) - dy * Math.cos(r)) < near + 4) return true;
  }
  const dist = Math.hypot(dx, dy);
  for (const c of [3, 5, 8, 11, 17, 24]) if (Math.abs(dist - c * l.cell) < near) return true;
  if (dist < 330 * (l.cell / 50)) return true; // angle labels
  const boxes = Object.values(l.boxes).map((b): Rect => ({
    x: l.left + b.col * l.cell, y: l.top + (l.rows - b.row - b.h) * l.cell, w: b.w * l.cell, h: b.h * l.cell,
  }));
  if (boxes.some((b) => x > b.x - near && x < b.x + b.w + near && y > b.y - near && y < b.y + b.h + near)) return true;
  const g = { x: l.left, y: l.top, w: l.cols * l.cell, h: l.rows * l.cell };
  return x < g.x + near || x > g.x + g.w - near || y < g.y + near || y > g.y + g.h - near;
}

/**
 * Lengths of foreground runs along a line. Busy pixels split the line into clean stretches;
 * runs cut by the end of a stretch are not counted, since their length is unknown.
 */
function runs(png: PNG, l: Layout, fg: number, pts: [number, number][]): Map<number, number> {
  const out = new Map<number, number>();
  const isFg = ([x, y]: [number, number]) => {
    const i = (y * png.width + x) * 4;
    return ((png.data[i] << 16) | (png.data[i + 1] << 8) | png.data[i + 2]) === fg;
  };
  let stretch: boolean[] = [];
  const flush = () => {
    let k = 0;
    while (k < stretch.length) {
      if (!stretch[k]) { k++; continue; }
      const start = k;
      while (k < stretch.length && stretch[k]) k++;
      if (start > 0 && k < stretch.length) out.set(k - start, (out.get(k - start) ?? 0) + 1);
    }
    stretch = [];
  };
  for (const p of pts) {
    if (busy(l, p[0], p[1])) flush();
    else stretch.push(isFg(p));
  }
  flush();
  return out;
}

for (const c of CASES) {
  test(`${c.join(' ')}: exact size, 1 px and 4 px lines only`, async ({ page }) => {
    const s = settingsFor(c);
    const png = await download(page, s);
    const { width: w, height: h, reserve } = resolveSettings(s).screen;
    expect([png.width, png.height]).toEqual([w, h]);

    const l = solveLayout(w, h, reserve);
    const i = (l.top * png.width + l.left) * 4; // the frame corner is always foreground
    const fg = (png.data[i] << 16) | (png.data[i + 1] << 8) | png.data[i + 2];

    const found = new Map<number, number>();
    const add = (m: Map<number, number>) => m.forEach((v, k) => found.set(k, (found.get(k) ?? 0) + v));
    // rows a quarter cell below a grid line (no horizontal line, no dot), all across the grid
    for (let r = 1; r < l.rows; r += 3) {
      const y = l.top + r * l.cell + Math.round(l.cell / 4);
      const pts: [number, number][] = [];
      for (let x = l.left; x < l.left + l.cols * l.cell; x++) pts.push([x, y]);
      add(runs(png, l, fg, pts));
    }
    for (let k = 1; k < l.cols; k += 3) {
      const x = l.left + k * l.cell + Math.round(l.cell / 4);
      const pts: [number, number][] = [];
      for (let y = l.top; y < l.top + l.rows * l.cell; y++) pts.push([x, y]);
      add(runs(png, l, fg, pts));
    }
    expect([...found.keys()].sort((a, b) => a - b)).toEqual([1, 4]);
    expect(found.get(1)!).toBeGreaterThan(50);
  });
}

test('the wizard walks from device to download', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByRole('img', { name: 'BooStudio' })).toBeVisible();
  await page.getByRole('button', { name: 'Crea', exact: true }).click();
  await page.getByRole('button', { name: /Mac/ }).click();
  await page.getByLabel('Modello').selectOption('mbp16');
  await expect(page.getByText('3456 × 2234')).toBeVisible();
  await page.getByRole('button', { name: 'Continua' }).click();
  await expect(page.getByRole('heading', { name: 'Il tuo logo' })).toBeVisible();
  await page.getByRole('button', { name: 'Continua' }).click();
  await expect(page.getByRole('heading', { name: 'Il colore' })).toBeVisible();
  await page.getByRole('button', { name: 'Colore #1D7A55' }).click();
  await page.getByRole('button', { name: 'Continua' }).click();
  // the stickers can be skipped
  await expect(page.getByRole('heading', { name: 'Vuoi aggiungere adesivi?' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Crea gli adesivi' })).toBeDisabled();
  await page.getByRole('button', { name: 'Salta' }).click();
  await expect(page.getByRole('button', { name: /Scarica PNG/ })).toBeVisible();
  // back goes one step back
  await page.getByRole('button', { name: 'Indietro' }).click();
  await expect(page.getByRole('heading', { name: 'Vuoi aggiungere adesivi?' })).toBeVisible();
  await page.getByRole('button', { name: 'Indietro' }).click();
  await expect(page.getByRole('heading', { name: 'Il colore' })).toBeVisible();
  // and from the first step, back to the landing screen
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Indietro' }).click();
  await expect(page.getByRole('heading', { name: 'Per quale dispositivo?' })).toBeVisible();
  await page.getByRole('button', { name: 'Indietro' }).click();
  await expect(page.getByRole('heading', { name: 'Crea il tuo Cutting Mat' })).toBeVisible();
});

test('a share link restores the settings', async ({ page, browser }) => {
  await page.goto('/' + encodeShare({ ...DEFAULT_SETTINGS, device: 'windows', format: '21:9', resolution: '3440x1440' }));
  await page.evaluate(() => {
    (window as unknown as { copied: string }).copied = '';
    navigator.clipboard.writeText = async (t: string) => {
      (window as unknown as { copied: string }).copied = t;
    };
  });
  await page.getByRole('button', { name: /Copia link/ }).click();
  const link = await page.evaluate(() => (window as unknown as { copied: string }).copied);
  expect(link).toContain('#s=');
  // a fresh browser profile: nothing saved, only the link
  const fresh = await browser.newContext();
  const other = await fresh.newPage();
  await other.goto(link);
  await expect(other.getByText('3440 × 1440')).toBeVisible();
  expect(other.url()).not.toContain('#s=');
  await fresh.close();
});

/** 9 stickers, each a coloured square with a white border, saved in this browser as the app saves them. */
const STICKER_COLORS = [0xe53935, 0x43a047, 0x1e88e5, 0xfdd835, 0x8e24aa, 0x00acc1, 0xf06292, 0x6d4c41, 0x212121];

async function seedStickers(page: Page, places: string[]) {
  await page.goto('/');
  await page.evaluate(
    async ({ colors, places }) => {
      const list = await Promise.all(
        colors.map(async (c, i) => {
          const canvas = new OffscreenCanvas(300, 300);
          const ctx = canvas.getContext('2d')!;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, 300, 300);
          ctx.fillStyle = '#' + c.toString(16).padStart(6, '0');
          ctx.fillRect(30, 30, 240, 240);
          return { id: `t-${i}`, png: await canvas.convertToBlob({ type: 'image/png' }), width: 300, height: 300 };
        }),
      );
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const req = indexedDB.open('cmw', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('files');
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      const tx = db.transaction('files', 'readwrite');
      tx.objectStore('files').put(list, 'stickers');
      tx.objectStore('files').put(Object.fromEntries(places.map((p, i) => [p, `t-${i}`])), 'sticker-places');
      await new Promise((resolve) => (tx.oncomplete = resolve));
      db.close();
    },
    { colors: STICKER_COLORS, places },
  );
  // leave the page: the share link must open a fresh app that reads what was just saved
  await page.goto('about:blank');
}

test('stickers land on their places in the PNG, and nothing else of the mat changes', async ({ page }) => {
  const s = settingsFor(['windows', '16:9', '2560x1440', 'landscape']);
  const plain = await download(page, s);
  const { width, height, reserve } = resolveSettings(s).screen;
  const l = solveLayout(width, height, reserve);
  const slots = freeSlots(l).slice(0, 9);
  await seedStickers(page, slots.map(slotKey));
  const png = await download(page, s);
  expect([png.width, png.height]).toEqual([width, height]);

  const rects = slots.map((sl) => slotPx(l, sl));
  const inside = (x: number, y: number) => rects.findIndex((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  const changed = new Array(rects.length).fill(0);
  let outside = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (png.data[i] === plain.data[i] && png.data[i + 1] === plain.data[i + 1] && png.data[i + 2] === plain.data[i + 2]) continue;
      const k = inside(x, y);
      if (k < 0) outside++;
      else changed[k]++;
    }
  }
  // the rest of the mat is untouched, pixel for pixel
  expect(outside).toBe(0);
  rects.forEach((r, k) => {
    // each sticker covers a good part of its place, in its own colour at the centre
    expect(changed[k]).toBeGreaterThan(r.w * r.h * 0.5);
    const i = (Math.round(r.y + r.h / 2) * width + Math.round(r.x + r.w / 2)) * 4;
    expect((png.data[i] << 16) | (png.data[i + 1] << 8) | png.data[i + 2]).toBe(STICKER_COLORS[k]);
  });
});
