/**
 * Stickers, page side: the visitor's images go to our server (/api/stickers), which asks OpenAI for a sheet;
 * the sheet comes back here, is cut into single stickers and kept in this browser.
 */
import { cutSheet } from '@cmw/core';
import { run } from './idb';

export const MAX_IMAGES = 5;
/** images are sent at most this size on the long side: enough for the model, cheaper and faster */
const SEND_MAX = 1024;
const SEND_MAX_BYTES = 3.8 * 1024 * 1024;

export class StickerError extends Error {}

export interface Sticker {
  id: string;
  png: Blob;
  width: number;
  height: number;
}

/** Any image the browser can open → PNG (or WebP if too heavy), at most 1024 px on the long side. */
export async function prepareImage(file: File): Promise<File> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new StickerError(`Non riesco ad aprire "${file.name}": usa una foto PNG, JPG o WebP.`);
  }
  const k = Math.min(1, SEND_MAX / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * k));
  const h = Math.max(1, Math.round(bitmap.height * k));
  const canvas = new OffscreenCanvas(w, h);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  let blob = await canvas.convertToBlob({ type: 'image/png' });
  if (blob.size > SEND_MAX_BYTES) blob = await canvas.convertToBlob({ type: 'image/webp', quality: 0.9 });
  const ext = blob.type === 'image/png' ? 'png' : 'webp';
  return new File([blob], `image-${w}x${h}.${ext}`, { type: blob.type });
}

/** Asks the server for a sheet. Returns the PNG of the whole sheet. */
export async function requestSheet(images: File[], turnstileToken = '', signal?: AbortSignal): Promise<Blob> {
  if (images.length < 1 || images.length > MAX_IMAGES) throw new StickerError(`Carica da 1 a ${MAX_IMAGES} immagini.`);
  const body = new FormData();
  for (const f of images) body.append('image', f, f.name);
  if (turnstileToken) body.append('cf-turnstile-response', turnstileToken);
  let res: Response;
  try {
    res = await fetch('/api/stickers', { method: 'POST', body, signal });
  } catch {
    throw new StickerError('Connessione non riuscita: controlla la rete e riprova.');
  }
  if (!res.ok) {
    const out = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new StickerError(out?.message ?? 'La generazione non è riuscita: riprova tra poco.');
  }
  const out = (await res.json()) as { data?: { b64_json?: string }[] };
  const b64 = out.data?.[0]?.b64_json;
  if (!b64) throw new StickerError('La generazione non è riuscita: riprova tra poco.');
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type: 'image/png' });
}

/** Cuts a sheet into stickers (see cutSheet in the core). */
export async function cutStickers(sheet: Blob): Promise<Sticker[]> {
  const bitmap = await createImageBitmap(sheet);
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const pieces = cutSheet(pixels);
  if (!pieces.length) throw new StickerError('Nel foglio non ho trovato adesivi: riprova.');
  const stamp = Date.now().toString(36);
  return Promise.all(
    pieces.map(async (p, i) => {
      const c = new OffscreenCanvas(p.width, p.height);
      c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(p.data), p.width, p.height), 0, 0);
      return { id: `${stamp}-${i}`, png: await c.convertToBlob({ type: 'image/png' }), width: p.width, height: p.height };
    }),
  );
}

/** The whole path: images → server → sheet → stickers, saved in this browser. */
export async function makeStickers(files: File[], turnstileToken = '', signal?: AbortSignal): Promise<Sticker[]> {
  const images = await Promise.all(files.slice(0, MAX_IMAGES).map(prepareImage));
  const sheet = await requestSheet(images, turnstileToken, signal);
  const stickers = await cutStickers(sheet);
  await saveStickers(stickers);
  return stickers;
}

// ---- kept in this browser (IndexedDB), next to the logo

const KEY = 'stickers';

export const loadStickers = () => run<Sticker[] | undefined>('readonly', (s) => s.get(KEY)).catch(() => undefined);
export const saveStickers = (list: Sticker[]) => run<IDBValidKey>('readwrite', (s) => s.put(list, KEY));
export const deleteStickers = () => run<undefined>('readwrite', (s) => s.delete(KEY));
