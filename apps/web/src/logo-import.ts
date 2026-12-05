/**
 * Reading the user's logo, entirely in the browser (no server).
 * SVG: used as it is, recoloured with the secondary colour.
 * PNG/JPG/WebP: background from transparency, shape from brightness, then vectorised (imagetracerjs).
 */
import { buildMask, cropMask, guessInvert, histogram, type LogoImage, maskToRgba, otsu, type Pixels } from '@cmw/core';

/** Raster logos are scaled down to this many pixels on the long side before tracing: plenty for a mat logo. */
const TRACE_MAX = 640;
const MAX_BYTES = 10 * 1024 * 1024;

export type Picked =
  | { kind: 'svg'; svg: string; name: string }
  | { kind: 'raster'; pixels: Pixels; url: string; name: string; threshold: number; invert: boolean };

export class LogoError extends Error {}

const isEps = (f: File) => /\.(e?ps|ai)$/i.test(f.name) || f.type === 'application/postscript';

export async function pickFile(file: File): Promise<Picked> {
  if (isEps(file)) {
    throw new LogoError('I browser non sanno leggere EPS o AI. Esporta il logo in SVG (o PNG) dal tuo programma di grafica e caricalo di nuovo.');
  }
  if (file.size > MAX_BYTES) throw new LogoError('Il file è troppo grande (massimo 10 MB).');
  if (file.type === 'image/svg+xml' || /\.svg$/i.test(file.name)) {
    const svg = normaliseSvg(await file.text());
    await svgToLogo(svg); // fails here if the browser cannot draw it
    return { kind: 'svg', svg, name: file.name };
  }
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
    throw new LogoError('Formato non supportato: carica un SVG (consigliato), PNG o JPG.');
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const k = Math.min(1, TRACE_MAX / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * k));
    const h = Math.max(1, Math.round(img.naturalHeight * k));
    const c = new OffscreenCanvas(w, h).getContext('2d')!;
    c.drawImage(img, 0, 0, w, h);
    const pixels = c.getImageData(0, 0, w, h);
    const threshold = otsu(histogram(pixels));
    return { kind: 'raster', pixels, url, name: file.name, threshold, invert: guessInvert(pixels, threshold) };
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e instanceof LogoError ? e : new LogoError('Non riesco ad aprire questa immagine.');
  }
}

/** Mask + vectorisation. Returns a clean SVG with one black shape. */
export async function traceRaster(p: Pixels, threshold: number, invert: boolean): Promise<string> {
  const crop = cropMask(buildMask(p, threshold, invert), p.width, p.height);
  if (!crop.mask.some(Boolean)) throw new LogoError('Con questa soglia il logo è vuoto: sposta la soglia o prova "Inverti".');
  const { default: tracer } = await import('imagetracerjs');
  const raw: string = tracer.imagedataToSVG(
    { width: crop.width, height: crop.height, data: maskToRgba(crop.mask) },
    {
      ltres: 0.5, qtres: 0.5, pathomit: 8, rightangleenhance: true, linefilter: false,
      colorsampling: 0, numberofcolors: 2, colorquantcycles: 1, blurradius: 0,
      pal: [{ r: 0, g: 0, b: 0, a: 255 }, { r: 255, g: 255, b: 255, a: 255 }],
      strokewidth: 0, roundcoords: 2, viewbox: true, desc: false, scale: 1,
    },
  );
  const doc = new DOMParser().parseFromString(raw, 'image/svg+xml');
  const paths = [...doc.querySelectorAll('path')]
    .filter((el) => /rgb\(0,\s*0,\s*0\)/.test(el.getAttribute('fill') ?? ''))
    .map((el) => el.getAttribute('d'))
    .filter(Boolean);
  if (!paths.length) throw new LogoError('La conversione non ha prodotto nessuna forma.');
  const { width: w, height: h } = crop;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><path fill="#000" d="${paths.join(' ')}"/></svg>`;
}

/**
 * Makes sure the SVG has a size in pixels, so every browser knows its proportions.
 * It is only parsed as data, never put into the page.
 */
export function normaliseSvg(text: string): string {
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
  const svg = doc.documentElement;
  if (svg.nodeName !== 'svg' || doc.querySelector('parsererror')) throw new LogoError('Questo SVG non è valido.');
  const num = (v: string | null) => (v && /^[\d.]+(px)?$/.test(v.trim()) ? parseFloat(v) : NaN);
  const vb = (svg.getAttribute('viewBox') ?? '').split(/[\s,]+/).map(Number);
  let w = num(svg.getAttribute('width'));
  let h = num(svg.getAttribute('height'));
  if (vb.length === 4 && vb[2] > 0 && vb[3] > 0) {
    if (!(w > 0 && h > 0)) {
      w = 1000 * (vb[2] / vb[3]);
      h = 1000;
    }
  } else if (w > 0 && h > 0) {
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  } else {
    throw new LogoError('Questo SVG non ha dimensioni (manca il viewBox).');
  }
  svg.setAttribute('width', String(w));
  svg.setAttribute('height', String(h));
  return new XMLSerializer().serializeToString(svg);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new LogoError('Non riesco ad aprire questa immagine.'));
    img.src = src;
  });
}

/** Decodes the SVG into something the canvas can draw at any size. */
export async function svgToLogo(svg: string): Promise<LogoImage> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  // the URL is kept alive: some browsers re-read it when the SVG is drawn at a new size
  const img = await loadImage(url);
  await img.decode().catch(() => undefined);
  if (!img.naturalWidth || !img.naturalHeight) throw new LogoError('Questo SVG non ha dimensioni.');
  return { source: img, aspect: img.naturalWidth / img.naturalHeight };
}
