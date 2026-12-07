/// <reference lib="webworker" />
/**
 * Draws the mat off the main thread (OffscreenCanvas), so 4K/5K renders never freeze the interface.
 * Fonts are the same self-hosted files the page uses, loaded into the worker.
 */
import { type Content, createLayers, type Reserve, renderMat, type Theme } from '@cmw/core';
import interLatin400 from '@fontsource/inter/files/inter-latin-400-normal.woff2?url';
import interLatinExt400 from '@fontsource/inter/files/inter-latin-ext-400-normal.woff2?url';
import interLatin500 from '@fontsource/inter/files/inter-latin-500-normal.woff2?url';
import interLatinExt500 from '@fontsource/inter/files/inter-latin-ext-500-normal.woff2?url';
import newsLatin400 from '@fontsource/newsreader/files/newsreader-latin-400-normal.woff2?url';
import newsLatinExt400 from '@fontsource/newsreader/files/newsreader-latin-ext-400-normal.woff2?url';

export interface RenderJob {
  id: number;
  mode: 'preview' | 'png';
  width: number;
  height: number;
  reserve: Reserve;
  theme: Theme;
  content: Omit<Content, 'logoImage'>;
  /** the user's logo, already rasterised at its final size on the main thread */
  logo?: { bitmap: ImageBitmap; aspect: number };
  /** the stickers on their slots, as PNG files */
  stickers?: { slot: string; png: Blob; width: number; height: number }[];
}

export type RenderReply =
  | { id: number; ok: true; bitmap?: ImageBitmap; blob?: Blob }
  | { id: number; ok: false; error: string }
  | { ready: boolean };

const LATIN = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
const LATIN_EXT = 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF';

const scope = self as unknown as DedicatedWorkerGlobalScope & { fonts?: FontFaceSet };

async function loadFonts(): Promise<boolean> {
  if (!scope.fonts || typeof OffscreenCanvas === 'undefined') return false;
  const faces: [string, string, string, string][] = [
    ['Inter', '400', interLatin400, LATIN],
    ['Inter', '400', interLatinExt400, LATIN_EXT],
    ['Inter', '500', interLatin500, LATIN],
    ['Inter', '500', interLatinExt500, LATIN_EXT],
    ['Newsreader', '400', newsLatin400, LATIN],
    ['Newsreader', '400', newsLatinExt400, LATIN_EXT],
  ];
  try {
    await Promise.all(
      faces.map(async ([family, weight, url, range]) => {
        const f = new FontFace(family, `url(${url})`, { weight, unicodeRange: range });
        scope.fonts!.add(await f.load());
      }),
    );
    return true;
  } catch {
    return false;
  }
}

const ready = loadFonts();
ready.then((ok) => scope.postMessage({ ready: ok } satisfies RenderReply));

scope.onmessage = async (e: MessageEvent<RenderJob>) => {
  const job = e.data;
  await ready;
  try {
    const canvas = new OffscreenCanvas(job.width, job.height);
    const logoImage = job.logo ? { source: job.logo.bitmap, aspect: job.logo.aspect } : undefined;
    const stickers = await Promise.all(
      (job.stickers ?? []).map(async (s) => ({ slot: s.slot, image: { source: await createImageBitmap(s.png), width: s.width, height: s.height } })),
    );
    renderMat(canvas, {
      width: job.width,
      height: job.height,
      reserve: job.reserve,
      theme: job.theme,
      layers: createLayers({ ...job.content, logoImage, stickers }),
    });
    job.logo?.bitmap.close();
    for (const s of stickers) (s.image.source as ImageBitmap).close();
    if (job.mode === 'png') {
      const blob = await canvas.convertToBlob({ type: 'image/png' });
      scope.postMessage({ id: job.id, ok: true, blob } satisfies RenderReply);
    } else {
      const bitmap = canvas.transferToImageBitmap();
      scope.postMessage({ id: job.id, ok: true, bitmap } satisfies RenderReply, [bitmap]);
    }
  } catch (err) {
    scope.postMessage({ id: job.id, ok: false, error: String(err) } satisfies RenderReply);
  }
};
