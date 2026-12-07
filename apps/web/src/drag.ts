/**
 * Dragging stickers with the mouse or a finger (Pointer Events). A copy of the sticker follows the pointer;
 * the drop target is whatever [data-slot] or [data-tray] element is under it.
 * A press that does not move is a click.
 */
import { stickers } from './sticker-state.svelte';

const THRESHOLD = 6;
/** how far from a slot (px) a drop still lands in it */
const REACH = 28;

export function startDrag(e: PointerEvent, id: string, src: string, from: number | null, onClick: () => void) {
  if (e.button !== 0) return;
  const el = e.currentTarget as HTMLElement;
  const box = el.getBoundingClientRect();
  const x0 = e.clientX;
  const y0 = e.clientY;
  let ghost: HTMLImageElement | null = null;
  el.setPointerCapture?.(e.pointerId);

  const targetAt = (x: number, y: number): number | 'tray' | null => {
    const hit = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-slot], [data-tray]');
    if (hit) return hit.dataset.slot !== undefined ? Number(hit.dataset.slot) : 'tray';
    // on a phone the slots are small: the nearest one within a fingertip still counts
    let best: number | null = null;
    let bestD = REACH;
    for (const el of document.querySelectorAll<HTMLElement>('[data-slot]')) {
      const r = el.getBoundingClientRect();
      const d = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
      if (d < bestD) {
        bestD = d;
        best = Number(el.dataset.slot);
      }
    }
    return best;
  };

  const move = (ev: PointerEvent) => {
    if (!ghost) {
      if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < THRESHOLD) return;
      ghost = document.createElement('img');
      ghost.src = src;
      ghost.className = 'drag-ghost';
      ghost.style.width = `${box.width}px`;
      ghost.style.height = `${box.height}px`;
      document.body.append(ghost);
      stickers.dragging = { id, from };
    }
    ghost.style.transform = `translate(${ev.clientX - x0 + box.left}px, ${ev.clientY - y0 + box.top}px) rotate(-4deg) scale(1.12)`;
    stickers.over = targetAt(ev.clientX, ev.clientY);
    ev.preventDefault();
  };

  const end = (ev: PointerEvent) => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', end);
    window.removeEventListener('pointercancel', end);
    if (!ghost) {
      if (ev.type === 'pointerup') onClick();
      return;
    }
    const over = ev.type === 'pointerup' ? targetAt(ev.clientX, ev.clientY) : null;
    const g = ghost;
    let to: DOMRect | null = null;
    if (typeof over === 'number') {
      to = document.querySelector(`[data-slot="${over}"]`)?.getBoundingClientRect() ?? null;
      stickers.place(id, over);
    } else if (from !== null) {
      stickers.remove(id); // dragged off the mat: back among the others
      to = document.querySelector(`[data-tray-item="${id}"]`)?.getBoundingClientRect() ?? null;
    } else {
      to = box; // nowhere useful: it flies back
    }
    stickers.dragging = null;
    stickers.over = null;
    // the copy lands where the sticker now is, then disappears
    if (to) {
      const k = typeof over === 'number' ? 0.86 : 1;
      const w = to.width * k;
      const h = to.height * k;
      g.style.transition = 'transform 0.28s cubic-bezier(0.3, 1.3, 0.5, 1), width 0.28s, height 0.28s, opacity 0.2s 0.2s';
      g.style.width = `${w}px`;
      g.style.height = `${h}px`;
      g.style.transform = `translate(${to.left + (to.width - w) / 2}px, ${to.top + (to.height - h) / 2}px)`;
      g.style.opacity = '0';
      setTimeout(() => g.remove(), 450);
    } else g.remove();
  };

  window.addEventListener('pointermove', move, { passive: false });
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
}
