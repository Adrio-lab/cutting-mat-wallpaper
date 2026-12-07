/**
 * Runs renders in a Web Worker when the browser can (OffscreenCanvas + fonts in workers),
 * otherwise on the main thread. Either way the result is drawn at the exact final size.
 */
import { type Content, logoBox, type PlacedSticker, maskSize, type Reserve, renderMat, solveLayout, type Theme, createLayers } from '@cmw/core';
import type { RenderJob, RenderReply } from './render.worker';
import { type LogoImage, resolveSettings, type Settings } from '@cmw/core';

export interface RenderRequest {
  width: number;
  height: number;
  reserve: Reserve;
  theme: Theme;
  content: Content;
  /** the visitor's stickers on their slots (PNG files, decoded where the drawing happens) */
  stickers?: StickerOnMat[];
}

export interface StickerOnMat {
  slot: string;
  png: Blob;
  width: number;
  height: number;
}

/** Decodes the stickers into images the canvas can draw. */
export async function decodeStickers(list: StickerOnMat[] = []): Promise<PlacedSticker[]> {
  return Promise.all(
    list.map(async (s) => ({ slot: s.slot, image: { source: await createImageBitmap(s.png), width: s.width, height: s.height } })),
  );
}

type Waiter = { resolve: (v: ImageBitmap | Blob) => void; reject: (e: Error) => void };

export class Renderer {
  private worker: Worker | null = null;
  private ready: Promise<boolean>;
  private waiting = new Map<number, Waiter>();
  private nextId = 1;
  private busy = false;
  private queued: { req: RenderRequest; resolve: (b: ImageBitmap | null) => void; reject: (e: Error) => void } | null = null;

  constructor() {
    this.ready = this.start();
  }

  /** true when renders happen in the worker (used by the tests and the UI note) */
  async usesWorker(): Promise<boolean> {
    return this.ready;
  }

  private start(): Promise<boolean> {
    if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return Promise.resolve(false);
    try {
      const w = new Worker(new URL('./render.worker.ts', import.meta.url), { type: 'module' });
      return new Promise<boolean>((resolve) => {
        const timer = setTimeout(() => resolve(false), 8000);
        w.onmessage = (e: MessageEvent<RenderReply>) => {
          const m = e.data;
          if ('ready' in m) {
            clearTimeout(timer);
            if (m.ready) this.worker = w;
            else w.terminate();
            resolve(m.ready);
            return;
          }
          const waiter = this.waiting.get(m.id);
          if (!waiter) return;
          this.waiting.delete(m.id);
          if (m.ok) waiter.resolve((m.bitmap ?? m.blob)!);
          else waiter.reject(new Error(m.error));
        };
        w.onerror = () => {
          clearTimeout(timer);
          w.terminate();
          this.worker = null;
          for (const waiter of this.waiting.values()) waiter.reject(new Error('worker failed'));
          this.waiting.clear();
          resolve(false);
        };
      });
    } catch {
      return Promise.resolve(false);
    }
  }

  /**
   * Preview render. While one is running, only the latest request waits: older ones resolve with null,
   * so typing never builds up a queue of 5K renders.
   */
  preview(req: RenderRequest): Promise<ImageBitmap | null> {
    return new Promise((resolve, reject) => {
      if (this.busy) {
        this.queued?.resolve(null);
        this.queued = { req, resolve, reject };
        return;
      }
      this.runPreview(req, resolve, reject);
    });
  }

  private runPreview(req: RenderRequest, resolve: (b: ImageBitmap | null) => void, reject: (e: Error) => void) {
    this.busy = true;
    this.render(req, 'preview')
      .then((b) => resolve(b as ImageBitmap), reject)
      .finally(() => {
        this.busy = false;
        const next = this.queued;
        this.queued = null;
        if (next) this.runPreview(next.req, next.resolve, next.reject);
      });
  }

  /** The PNG to download, at the exact size. */
  async png(req: RenderRequest): Promise<Blob> {
    return (await this.render(req, 'png')) as Blob;
  }

  private async render(req: RenderRequest, mode: 'preview' | 'png'): Promise<ImageBitmap | Blob> {
    if (await this.ready) {
      const id = this.nextId++;
      const { logoImage, ...content } = req.content;
      const job: RenderJob = { id, mode, width: req.width, height: req.height, reserve: req.reserve, theme: req.theme, content, stickers: req.stickers };
      if (logoImage) {
        // the worker cannot decode SVG: rasterise the logo here, at exactly the size it will be drawn
        const l = solveLayout(req.width, req.height, req.reserve);
        const box = logoBox(l, req.content.logo, logoImage);
        if (box) {
          const s = maskSize(logoImage.aspect, box.h);
          const c = new OffscreenCanvas(s.w, s.h);
          const ctx = c.getContext('2d')!;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(logoImage.source, 0, 0, s.w, s.h);
          job.logo = { bitmap: c.transferToImageBitmap(), aspect: logoImage.aspect };
        }
      }
      return new Promise((resolve, reject) => {
        this.waiting.set(id, { resolve, reject });
        this.worker!.postMessage(job, job.logo ? [job.logo.bitmap] : []);
      });
    }
    return this.renderHere(req, mode);
  }

  private async renderHere(req: RenderRequest, mode: 'preview' | 'png'): Promise<ImageBitmap | Blob> {
    const canvas = document.createElement('canvas');
    const stickers = await decodeStickers(req.stickers);
    renderMat(canvas, { width: req.width, height: req.height, reserve: req.reserve, theme: req.theme, layers: createLayers({ ...req.content, stickers }) });
    if (mode === 'preview') return createImageBitmap(canvas);
    return new Promise((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed'))), 'image/png'),
    );
  }
}

/** Everything a render needs. The fonts are loaded first: the main-thread fallback draws with them. */
export async function buildRequest(settings: Settings, userLogo: LogoImage | null, stickers: StickerOnMat[] = []): Promise<RenderRequest> {
  const r = resolveSettings(settings);
  const logoImage = settings.logo === 'custom' && userLogo ? userLogo : undefined;
  const text = [...r.content.title, ...r.content.caption, ...r.content.label].join(' ');
  await Promise.all([
    document.fonts.load('400 92px Newsreader', r.content.title.join(' ') || 'A'),
    document.fonts.load('400 20px Inter', text + ' 0123456789°'),
    document.fonts.load('500 14px Inter', '0123456789 cm in'),
  ]);
  const { width, height, reserve } = r.screen;
  return { width, height, reserve, theme: r.theme, content: { ...r.content, logoImage }, stickers };
}

export const renderer = new Renderer();
