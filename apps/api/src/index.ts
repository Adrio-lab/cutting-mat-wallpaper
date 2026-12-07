/**
 * Server side of the site (Cloudflare Worker). The page and its files are served as static assets;
 * this only answers POST /api/stickers: it adds the secret OpenAI key, asks for a sticker sheet
 * made from the visitor's images, and hands the answer back untouched (the page decodes it).
 */
import { STICKER_PROMPT } from './prompt';
import { QuotaCounter, type QuotaLimits, type QuotaStorage, today, visitorId } from './quota';

export interface Env {
  OPENAI_API_KEY?: string;
  /** optional: Cloudflare Turnstile secret; when set, every request must carry a valid token */
  TURNSTILE_SECRET?: string;
  /** optional overrides */
  OPENAI_IMAGE_MODEL?: string;
  OPENAI_IMAGE_QUALITY?: string;
  DAILY_LIMIT_PER_VISITOR?: string;
  DAILY_LIMIT_TOTAL?: string;
  STICKER_QUOTA: DurableObjectNamespaceLike;
}

/** The little of the Durable Object API used here (no extra type package needed). */
export interface DurableObjectNamespaceLike {
  idFromName(name: string): unknown;
  get(id: unknown): { fetch(input: string, init?: RequestInit): Promise<Response> };
}

export const MAX_IMAGES = 5;
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const TYPES = ['image/png', 'image/jpeg', 'image/webp'];
export const DEFAULT_MODEL = 'gpt-image-2.5-sunburst'; // supports transparent backgrounds
const OPENAI_EDITS = 'https://api.openai.com/v1/images/edits';
const TURNSTILE_VERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/** Errors the page shows to the visitor, in Italian. */
const MESSAGES = {
  method: 'Usa una richiesta POST.',
  form: 'Invia le immagini come modulo.',
  count: `Carica da 1 a ${MAX_IMAGES} immagini.`,
  type: 'Le immagini devono essere PNG, JPG o WebP.',
  size: 'Ogni immagine deve pesare al massimo 4 MB.',
  human: 'Verifica non riuscita: ricarica la pagina e riprova.',
  visitor: 'Hai già creato gli adesivi di oggi: riprova domani.',
  total: 'Per oggi gli adesivi sono finiti: riprova domani.',
  config: 'Gli adesivi non sono ancora attivi.',
  openai: 'La generazione non è riuscita: riprova tra poco.',
} as const;

type Code = keyof typeof MESSAGES;

const json = (status: number, error: Code) =>
  new Response(JSON.stringify({ error, message: MESSAGES[error] }), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

const limits = (env: Env): QuotaLimits => ({
  perVisitor: Number(env.DAILY_LIMIT_PER_VISITOR) || 3,
  total: Number(env.DAILY_LIMIT_TOTAL) || 20,
});

async function quota(env: Env, action: 'take' | 'give-back', day: string, visitor: string): Promise<{ ok: boolean; reason?: Code }> {
  const stub = env.STICKER_QUOTA.get(env.STICKER_QUOTA.idFromName('global'));
  const res = await stub.fetch(`https://quota/${action}`, {
    method: 'POST',
    body: JSON.stringify({ day, visitor, limits: limits(env) }),
  });
  return res.json();
}

async function human(env: Env, token: string, ip: string): Promise<boolean> {
  if (!env.TURNSTILE_SECRET) return true;
  if (!token) return false;
  const body = new FormData();
  body.append('secret', env.TURNSTILE_SECRET);
  body.append('response', token);
  if (ip) body.append('remoteip', ip);
  const res = await fetch(TURNSTILE_VERIFY, { method: 'POST', body });
  const out = (await res.json()) as { success?: boolean };
  return out.success === true;
}

export async function handleStickers(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') return json(405, 'method');
  if (!env.OPENAI_API_KEY) return json(503, 'config');
  // refuse oversized bodies before reading them
  if (Number(request.headers.get('content-length')) > MAX_IMAGES * MAX_IMAGE_BYTES + 64 * 1024) return json(413, 'size');
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json(400, 'form');
  }
  const images = form.getAll('image').filter((v): v is File => typeof v !== 'string');
  if (images.length < 1 || images.length > MAX_IMAGES) return json(400, 'count');
  if (images.some((f) => !TYPES.includes(f.type))) return json(400, 'type');
  if (images.some((f) => f.size > MAX_IMAGE_BYTES)) return json(400, 'size');

  const ip = request.headers.get('cf-connecting-ip') ?? '';
  const token = form.get('cf-turnstile-response');
  if (!(await human(env, typeof token === 'string' ? token : '', ip))) return json(403, 'human');

  const day = today();
  const visitor = await visitorId(day, ip);
  const q = await quota(env, 'take', day, visitor);
  if (!q.ok) return json(429, q.reason === 'total' ? 'total' : 'visitor');

  const body = new FormData();
  body.append('model', env.OPENAI_IMAGE_MODEL || DEFAULT_MODEL);
  body.append('prompt', STICKER_PROMPT);
  body.append('size', '1024x1024');
  body.append('quality', env.OPENAI_IMAGE_QUALITY || 'medium');
  body.append('background', 'transparent');
  body.append('output_format', 'png');
  body.append('n', '1');
  for (const f of images) body.append('image[]', f, f.name || 'image');

  let res: Response;
  try {
    res = await fetch(OPENAI_EDITS, { method: 'POST', headers: { authorization: `Bearer ${env.OPENAI_API_KEY}` }, body });
  } catch {
    await quota(env, 'give-back', day, visitor);
    return json(502, 'openai');
  }
  if (!res.ok) {
    // keep the detail in the Worker log, never show it (or the key) to the visitor
    console.error('openai', res.status, (await res.text()).slice(0, 500));
    await quota(env, 'give-back', day, visitor);
    return json(502, 'openai');
  }
  // passed through as it is: parsing a few MB of base64 here would cost CPU time the free plan does not have
  return new Response(res.body, { status: 200, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/api/stickers') return handleStickers(request, env);
    return new Response('Not found', { status: 404 });
  },
};

/** The Durable Object holding today's counts (one instance for the whole site). */
export class StickerQuota {
  private counter: QuotaCounter;

  constructor(state: { storage: QuotaStorage }) {
    this.counter = new QuotaCounter(state.storage);
  }

  async fetch(request: Request): Promise<Response> {
    const { day, visitor, limits } = (await request.json()) as { day: string; visitor: string; limits: QuotaLimits };
    if (new URL(request.url).pathname === '/give-back') {
      await this.counter.giveBack(day, visitor);
      return Response.json({ ok: true });
    }
    return Response.json(await this.counter.take(day, visitor, limits));
  }
}
