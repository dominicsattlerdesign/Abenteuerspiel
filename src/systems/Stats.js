import { STORAGE_KEYS } from './Storage.js';
/**
 * Debug-Statistik: zählt beim Spielen mit, woher Erfahrung und Beute kommen.
 * Einblenden mit F9 (nur mit ?debug in der Adresse). Bleibt nur für die laufende Sitzung
 * (plus localStorage), nicht im Spielstand.
 *
 *   Stats.xp('gegner', 'normal L3', 18)
 *   Stats.item('gegner normal', 'magic')
 *   Stats.chest('wood')
 */
const KEY = STORAGE_KEYS.stats;
const RAR = ['common', 'magic', 'rare', 'legendary'];
const RAR_DE = { common: 'Gewöhnlich', magic: 'Magisch', rare: 'Selten', legendary: 'Legendär' };

function fresh() {
  return { xp: {}, items: {}, chests: {}, kills: {}, gold: {}, t0: Date.now(), levels: [] };
}

export const Stats = {
  d: fresh(),
  el: null,

  load() {
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (s?.xp) this.d = s; } catch { /* leer */ }
  },
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.d)); } catch { /* voll */ } this._render(); },
  reset() { this.d = fresh(); this.save(); },

  /** Erfahrung: Quelle ('gegner' | 'quest' | 'boss' | 'sonstiges'), Unterteilung (z. B. 'normal L3') */
  xp(source, sub, amount) {
    const s = (this.d.xp[source] ??= { total: 0, n: 0, by: {} });
    s.total += amount; s.n++;
    const b = (s.by[sub] ??= { total: 0, n: 0 });
    b.total += amount; b.n++;
    this.save();
  },
  kill(tier, level) {
    const k = `${tier} L${level}`;
    this.d.kills[k] = (this.d.kills[k] || 0) + 1;
  },
  /** Gefundener Gegenstand: Quelle ('gegner normal', 'truhe wood', 'quest', 'boss' …) */
  item(source, rarity) {
    const s = (this.d.items[source] ??= { common: 0, magic: 0, rare: 0, legendary: 0 });
    s[rarity] = (s[rarity] || 0) + 1;
    this.save();
  },
  gold(source, amount) { this.d.gold[source] = (this.d.gold[source] || 0) + amount; },
  chest(type) { this.d.chests[type] = (this.d.chests[type] || 0) + 1; this.save(); },
  levelUp(level) { this.d.levels.push({ level, min: +((Date.now() - this.d.t0) / 60000).toFixed(1) }); this.save(); },

  /** Zusammenfassung als Objekt (auch für Tests aus der Konsole: __game.stats.summary()) */
  summary() {
    const d = this.d;
    const xpTotal = Object.values(d.xp).reduce((a, s) => a + s.total, 0);
    const rar = { common: 0, magic: 0, rare: 0, legendary: 0 };
    for (const s of Object.values(d.items)) for (const r of RAR) rar[r] += s[r] || 0;
    const items = RAR.reduce((a, r) => a + rar[r], 0);
    return { xpTotal, xp: d.xp, items, rarity: rar, itemsBy: d.items,
      chests: d.chests, chestsTotal: Object.values(d.chests).reduce((a, b) => a + b, 0), kills: d.kills, gold: d.gold, levels: d.levels };
  },

  toggle() {
    if (this.el) { this.el.remove(); this.el = null; return; }
    this.el = document.createElement('div');
    this.el.className = 'debug-stats';
    this.el.style.cssText = 'position:fixed;right:8px;top:60px;z-index:99;max-height:80vh;overflow:auto;background:rgba(32,26,20,.9);color:#f1e6cc;font:12px/1.45 sans-serif;padding:8px 12px;border-radius:8px;min-width:260px';
    this.el.addEventListener('click', (e) => { if (e.target.dataset.a === 'reset') this.reset(); });
    document.body.appendChild(this.el);
    this._render();
  },

  _render() {
    if (!this.el) return;
    const s = this.summary();
    const row = (a, b) => `<tr><td>${a}</td><td style="text-align:right;padding-left:10px">${b}</td></tr>`;
    let h = `<b>:stats: Debug-Statistik</b> <button data-a="reset" style="float:right">Zurücksetzen</button>`;
    h += `<div style="margin-top:6px"><b>Erfahrung</b> (gesamt ${s.xpTotal})</div><table>`;
    for (const [src, v] of Object.entries(s.xp)) {
      h += row(`<b>${src}</b> ×${v.n}`, v.total);
      for (const [sub, b] of Object.entries(v.by).sort()) h += row(`&nbsp;&nbsp;${sub} ×${b.n}`, b.total);
    }
    h += `</table><div style="margin-top:6px"><b>Gegenstände</b> (gesamt ${s.items})</div><table>`;
    h += row('Seltenheit', RAR.map((r) => `${RAR_DE[r][0]} ${s.rarity[r]}`).join(' · '));
    for (const [src, v] of Object.entries(s.itemsBy)) h += row(src, RAR.map((r) => v[r] || 0).join(' / '));
    h += `</table><div style="margin-top:6px"><b>Truhen geöffnet</b>: ${s.chestsTotal} `
      + `(${Object.entries(s.chests).map(([k, n]) => `${k} ${n}`).join(', ') || '–'})</div>`;
    if (s.levels.length) h += `<div style="margin-top:6px"><b>Level-Ups</b>: ${s.levels.map((l) => `L${l.level} @${l.min} min`).join(', ')}</div>`;
    this.el.innerHTML = h;
  },
};
