/**
 * The pixel check from the project notes, automated:
 * download the PNG, check its exact size, then measure the runs of foreground pixels across the grid.
 * Thin lines must be exactly 1 px and major lines exactly 4 px, everywhere, at every format.
 */
import { readFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';
import { PNG } from 'pngjs';
import { type Layout, type Rect, reserveFor, solveLayout } from '@cmw/core';

const CASES: [format: string, resolution: string, profile: string][] = [
  ['16:9', '1920x1080', 'windows'],
  ['16:9', '2560x1440', 'windows'],
  ['16:9', '3840x2160', 'windows'],
  ['16:10', '2880x1800', 'macos'],
  ['21:9', '3440x1440', 'windows'],
  ['32:9', '5120x1440', 'windows'],
  ['3:2', '2256x1504', 'none'],
  ['ipad-portrait', '1640x2360', 'ipad'],
];

async function download(page: Page, format: string, resolution: string, profile: string): Promise<PNG> {
  await page.getByLabel('Formato').selectOption(format);
  await page.getByLabel('Risoluzione').selectOption(resolution);
  await page.getByLabel('Sistema').selectOption(profile);
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Scarica PNG/ }).click()]);
  expect(file.suggestedFilename()).toBe(`cutting-mat-${resolution}.png`);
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

for (const [format, resolution, profile] of CASES) {
  test(`${format} ${resolution} ${profile}: exact size, 1 px and 4 px lines only`, async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    const png = await download(page, format, resolution, profile);
    const [w, h] = resolution.split('x').map(Number);
    expect([png.width, png.height]).toEqual([w, h]);

    const l = solveLayout(w, h, reserveFor(profile, w, h));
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
    for (let c = 1; c < l.cols; c += 3) {
      const x = l.left + c * l.cell + Math.round(l.cell / 4);
      const pts: [number, number][] = [];
      for (let y = l.top; y < l.top + l.rows * l.cell; y++) pts.push([x, y]);
      add(runs(png, l, fg, pts));
    }
    expect([...found.keys()].sort((a, b) => a - b)).toEqual([1, 4]);
    expect(found.get(1)!).toBeGreaterThan(50);
  });
}

test('a share link restores the settings', async ({ page, browser }) => {
  await page.goto('/');
  await page.getByLabel('Formato').selectOption('21:9');
  await page.getByLabel('Risoluzione').selectOption('3440x1440');
  await page.evaluate(() => {
    (window as unknown as { copied: string }).copied = '';
    navigator.clipboard.writeText = async (t: string) => {
      (window as unknown as { copied: string }).copied = t;
    };
  });
  await page.getByRole('button', { name: 'Copia link di condivisione' }).click();
  const link = await page.evaluate(() => (window as unknown as { copied: string }).copied);
  expect(link).toContain('#s=');
  // a fresh browser profile: nothing saved, only the link
  const fresh = await browser.newContext();
  const other = await fresh.newPage();
  await other.goto(link);
  await expect(other.getByRole('button', { name: /Scarica PNG 3440 × 1440/ })).toBeVisible();
  expect(other.url()).not.toContain('#s=');
  await fresh.close();
});
