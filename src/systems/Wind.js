import { GUST, PUSHERS } from './Vegetation.js';

const rand = (a, b) => a + Math.random() * (b - a);

/**
 * Gemeinsamer Wind mit Böen (Gras, Pflanzen, Blätter, Sand). Werte: { gustEvery, gustLength, gustStrength }.
 * update() gibt true zurück, wenn gerade eine Böe beginnt (für das Böen-Geräusch).
 */
export class WindGusts {
  constructor(cfg) { this.cfg = cfg; this.v = 1; this.target = 1; this.next = rand(...cfg.gustEvery); this.left = 0; }

  update(dt) {
    const W = this.cfg;
    let started = false;
    this.next -= dt;
    if (this.next <= 0) {
      this.left = rand(...W.gustLength); this.next = this.left + rand(...W.gustEvery);
      this.target = rand(W.gustStrength * 0.7, W.gustStrength);
      started = true;
    }
    if (this.left > 0) { this.left -= dt; if (this.left <= 0) this.target = 1; }
    this.v += (this.target - this.v) * Math.min(1, dt * 0.8);
    GUST.value = this.v;
    return started;
  }
}

/** Gras weicht der Figur und den nächsten Gegnern aus (bis zu 8 „Drücker“; Werte { radius, strength, max }) */
export function updatePushers(game, P) {
  const p = game.player.position, list = [[p.x, p.z]];
  for (const e of game.enemies?.enemies || []) {
    if (e.dead || list.length >= P.max) continue;
    if (Math.abs(e.position.x - p.x) < 20 && Math.abs(e.position.z - p.z) < 20) list.push([e.position.x, e.position.z]);
  }
  PUSHERS.value.forEach((v, i) => {
    const q = list[i];
    if (q) v.set(q[0], q[1], P.radius * (i ? 1.2 : 1), P.strength); else v.set(0, 0, 0, 0);
  });
}

/** Beim Verlassen des Gebiets: Wind beruhigen, Drücker löschen */
export function resetWind() {
  GUST.value = 1;
  for (const v of PUSHERS.value) v.set(0, 0, 0, 0);
}
