import { TOUCH } from '../data/touch.js';

/**
 * Wischen, Zwei-Finger-Zoom und Antippen für Karten und den Fertigkeitsbaum.
 * Funktioniert mit Finger, Stift und Maus (Pointer Events). Das Element sollte `touch-action: none` haben.
 *
 *   const g = attachGestures(el, {
 *     onPan(dx, dy),                 // in Bildschirm-Pixeln seit dem letzten Aufruf
 *     onPinch(factor, cx, cy),       // Zoomfaktor seit dem letzten Aufruf, Mittelpunkt in Bildschirm-Pixeln
 *     onTap(ev, { double }),         // kurz angetippt (double = zweites Tippen kurz nach dem ersten)
 *     accept(ev),                    // optional: false = diesen Druck ignorieren
 *   });
 *   g.moved  → true, solange/kurz nachdem gewischt wurde (Klicks danach ignorieren)
 */
export function attachGestures(el, { onPan, onPinch, onTap, accept } = {}) {
  const G = TOUCH.gestures;
  const pts = new Map();          // pointerId -> { x, y }
  const state = { moved: false, dist: 0, last: null, lastTap: 0, startT: 0, travel: 0 };

  const center = () => {
    const a = [...pts.values()];
    return { x: a.reduce((s, p) => s + p.x, 0) / a.length, y: a.reduce((s, p) => s + p.y, 0) / a.length };
  };
  const spread = () => {
    const [a, b] = [...pts.values()];
    return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };

  el.addEventListener('pointerdown', (e) => {
    if (accept && !accept(e)) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 1) { state.moved = false; state.travel = 0; state.startT = performance.now(); }
    state.last = center(); state.dist = spread();
  });
  el.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    p.x = e.clientX; p.y = e.clientY;
    const c = center();
    const dx = c.x - state.last.x, dy = c.y - state.last.y;
    state.travel += Math.abs(dx) + Math.abs(dy);
    if (!state.moved && (state.travel > G.tapSlop || pts.size > 1)) {
      state.moved = true;
      for (const id of pts.keys()) try { el.setPointerCapture(id); } catch { /* Zeiger schon weg */ }
    }
    if (state.moved && (dx || dy)) onPan?.(dx, dy);
    if (pts.size > 1) {
      const d = spread();
      if (state.dist > 0 && d > 0) {
        const f = d / state.dist;
        if (Math.abs(f - 1) > 0.002) onPinch?.(f, c.x, c.y);
      }
      state.dist = d;
    }
    state.last = c;
  });
  const up = (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (pts.size) { state.last = center(); state.dist = spread(); return; }
    const now = performance.now();
    if (!state.moved && e.type === 'pointerup' && now - state.startT < G.tapMaxMs) {
      const double = now - state.lastTap < G.doubleTapMs;
      state.lastTap = double ? 0 : now;
      onTap?.(e, { double });
    }
    // gleich folgende click-Ereignisse sollen nach einem Wisch nichts auslösen
    if (state.moved) setTimeout(() => { state.moved = false; }, 0);
  };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  return state;
}
