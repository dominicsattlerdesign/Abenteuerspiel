import { drawMap } from './MapView.js';

/**
 * Runde Minikarte oben rechts mit Holzrahmen. Norden ist oben, die Figur in der Mitte.
 */
export class Minimap {
  constructor(root) {
    this.el = document.createElement('div');
    this.el.className = 'minimap';
    this.el.innerHTML = '<canvas></canvas><div class="mm-frame"></div><div class="mm-n">N</div><div class="mm-hint"></div>';
    root.appendChild(this.el);
    this.canvas = this.el.querySelector('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.hint = this.el.querySelector('.mm-hint');
    this.size = 0;
    this.t = 0;
  }

  setHint(html) { this.hint.innerHTML = html; }

  show(on) { this.el.style.display = on ? '' : 'none'; }

  /** area: MapData-Gebiet, symbols: siehe MapView, player: {x,z,angle} */
  update(dt, area, symbols, player) {
    this.t -= dt;
    if (this.t > 0 || !area) return;
    this.t = 1 / 20;   // 20× pro Sekunde reicht
    const px = Math.round(this.canvas.clientWidth * Math.min(2, devicePixelRatio || 1));
    if (px && px !== this.size) { this.size = px; this.canvas.width = this.canvas.height = px; }
    const s = this.size || 160;
    const k = s / 160;
    drawMap(this.ctx, area, { cx: player.x, cz: player.z, scale: 2.6 * k, w: s, h: s }, symbols, player,
      { iconSize: 15 * k, playerSize: 7 * k });
  }
}
