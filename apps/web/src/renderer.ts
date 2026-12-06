/**
 * Runs renders in a Web Worker when the browser can (OffscreenCanvas + fonts in workers),
 * otherwise on the main thread. Either way the result is drawn at the exact final size.
 */
import { type Content, logoBox, maskSize, type Reserve, renderMat, solveLayout, type Theme, createLayers } from '@cmw/core';
import type { RenderJob, RenderReply } from './render.worker';

export interface RenderRequest {
  width: number;
  height: number;
  reserve: Reserve;
  theme: Theme;
  content: Content;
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
      const job: RenderJob = { id, mode, width: req.width, height: req.height, reserve: req.reserve, theme: req.theme, content };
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
    renderMat(canvas, { width: req.width, height: req.height, reserve: req.reserve, theme: req.theme, layers: createLayers(req.content) });
    if (mode === 'preview') return createImageBitmap(canvas);
    return new Promise((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed'))), 'image/png'),
    );
  }
}
