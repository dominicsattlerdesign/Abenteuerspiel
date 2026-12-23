import { drawMap } from './MapView.js';
import { attachGestures } from './Gestures.js';
import { setIconText } from './UiIcons.js';

/**
 * Große Karte (M / Steuerkreuz oben): Pergament mit Draufsicht, Nebel über Unbekanntem,
 * Symbolen und Legende. Linker Stick/WASD verschiebt, LB/RB (Q/E, Mausrad) zoomt,
 * X (L) blendet die Legende ein/aus, B (Esc/M) schließt.
 *
 * Reise-Modus (am Wegstein mit A geöffnet): rechts die Liste der aktivierten Wegsteine,
 * Steuerkreuz/Pfeile wählen, A reist hin (mit Überblendung).
 */
const LEGEND = [
  [':person:', 'Du', 'player'],
  [':waypoint:', 'Wegstein (leuchtend = aktiv)'],
  [':portal:', 'Portal'],
  [':map:', 'Reisestation (Weltkarte)'],
  [':quest:', 'Neuer Auftrag'],
  [':quest_done:', 'Auftrag abgeben'],
  [':home:', 'Haus / Laden'],
  [':boss:', 'Kribbelbeins Reich'],
  [':target:', 'Auftragsziel'],
];

export class MapScreen {
  constructor(root, input, hud) {
    this.input = input; this.hud = hud;
    this.el = document.createElement('div');
    this.el.className = 'bigmap';
    this.el.style.display = 'none';
    this.el.innerHTML = `
      <div class="bm-sheet">
        <div class="bm-title"></div>
        <div class="bm-body">
          <div class="bm-canvas-wrap"><canvas></canvas><div class="bm-compass">N<br>:arr_up:</div></div>
          <div class="bm-side">
            <div class="bm-travel"></div>
            <div class="bm-legend"></div>
          </div>
        </div>
        <div class="bm-help"></div>
      </div>`;
    root.appendChild(this.el);
    this.canvas = this.el.querySelector('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.titleEl = this.el.querySelector('.bm-title');
    this.travelEl = this.el.querySelector('.bm-travel');
    this.legendEl = this.el.querySelector('.bm-legend');
    this.helpEl = this.el.querySelector('.bm-help');
    this.helpEl.addEventListener('click', (e) => {
      const a = e.target.closest('[data-act]')?.dataset.act;
      if (a === 'legend') { this.legendOn = !this.legendOn; this._renderSide(); }
      if (a === 'close') this.opts?.onClose?.();
    });
    this.legendOn = true;
    this.isOpen = false;
    this.canvas.addEventListener('wheel', (e) => { e.preventDefault(); this._zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY); }, { passive: false });
    // Finger/Maus: ziehen = verschieben, zwei Finger = Zoom
    attachGestures(this.canvas, {
      accept: () => this.isOpen && !!this.view,
      onPan: (dx, dy) => {
        const k = this._ratio() / this.view.scale;
        this.view.cx -= dx * k; this.view.cz -= dy * k;
        this._clamp();
      },
      onPinch: (f, cx, cy) => this._zoom(f, cx, cy),
    });
    // Reiseziele antippen: wählen, nochmal tippen = reisen
    this.travelEl.addEventListener('click', (e) => {
      const d = e.target.closest('[data-dest]');
      if (!d || !this.opts?.travel) return;
      const i = +d.dataset.dest;
      if (i === this.sel) this.input.touch?.tap('confirm');
      else this._pickDest(i);
    });
    this.legendOn = !document.body.dataset.short;   // kurzer Bildschirm: Legende erst auf Wunsch
  }

  /** Canvas-Pixel je Bildschirm-Pixel */
  _ratio() {
    const r = this.canvas.getBoundingClientRect();
    return r.width ? this.canvas.width / r.width : 1;
  }

  _pickDest(i) {
    const t = this.opts.travel;
    this.sel = (i + t.dests.length) % t.dests.length;
    const d = t.dests[this.sel];
    if (d.area !== this.areaId) this._show(d.area, true);
    else { this.view.cx = d.x; this.view.cz = d.z; this._clamp(); }
    this._renderSide();
    this.opts.sound?.('nav');
  }

  /**
   * opts: { areaId, areaName(id), getArea(id), symbols(id), player:{x,z,angle,areaId},
   *         travel?: { from, dests:[wp], onPick(wp) }, onClose() }
   */
  open(opts) {
    this.opts = opts;
    this.isOpen = true;
    this.el.style.display = '';
    this.sel = 0;
    const t = opts.travel;
    if (t) {
      const cur = t.dests.findIndex((d) => d.id === t.from);
      this.sel = Math.max(0, cur);
    }
    this._show(t ? t.dests[this.sel].area : opts.areaId, true);
    this._renderSide();
  }

  close() {
    this.isOpen = false;
    this.el.style.display = 'none';
  }

  /** Gebiet anzeigen; center = auf Figur/Auswahl zentrieren */
  _show(areaId, center) {
    this.areaId = areaId;
    this.area = this.opts.getArea(areaId);
    setIconText(this.titleEl, `:map: ${this.opts.areaName(areaId)}`);
    this._resize();
    if (!this.area) return;
    const a = this.area, W = this.canvas.width, H = this.canvas.height;
    const fit = Math.min(W / a.w, H / a.l) * 0.96;
    const t = this.opts.travel;
    if (!this.view || center) {
      // Dorf: ganz zeigen; langer Wald: so, dass die Breite gut passt
      const scale = Math.max(fit, Math.min(W / a.w * 0.9, H / 70));
      this.view = { cx: (a.bounds.minX + a.bounds.maxX) / 2, cz: (a.bounds.minZ + a.bounds.maxZ) / 2, scale, w: W, h: H };
      this.minScale = fit;
      const p = this.opts.player;
      const focus = t ? t.dests[this.sel] : (p.areaId === areaId ? p : null);
      if (focus) { this.view.cx = focus.x; this.view.cz = focus.z; }
    }
    this._clamp();
  }

  _resize() {
    const r = this.canvas.getBoundingClientRect();
    const k = Math.min(2, devicePixelRatio || 1);
    const W = Math.max(200, Math.round(r.width * k)), H = Math.max(200, Math.round(r.height * k));
    if (this.canvas.width !== W || this.canvas.height !== H) {
      this.canvas.width = W; this.canvas.height = H;
      if (this.view) { this.view.w = W; this.view.h = H; }
    }
  }

  /** Zoomen; mit Bildschirmpunkt (Finger/Maus) bleibt dieser Punkt der Karte unter dem Finger */
  _zoom(f, sx, sy) {
    if (!this.view) return;
    const v = this.view, old = v.scale;
    v.scale = Math.max(this.minScale, Math.min(this.minScale * 6, v.scale * f));
    if (sx !== undefined) {
      const r = this.canvas.getBoundingClientRect(), k = this._ratio();
      const px = (sx - r.left) * k - v.w / 2, py = (sy - r.top) * k - v.h / 2;
      v.cx += px / old - px / v.scale; v.cz += py / old - py / v.scale;
    }
    this._clamp();
  }

  /** Nicht zu weit aus dem Gebiet hinausschieben */
  _clamp() {
    const v = this.view, b = this.area?.bounds;
    if (!v || !b) return;
    const hw = v.w / 2 / v.scale, hh = v.h / 2 / v.scale;
    const clampAxis = (c, lo, hi, half) => (hi - lo < half * 2 ? (lo + hi) / 2 : Math.max(lo + half, Math.min(hi - half, c)));
    v.cx = clampAxis(v.cx, b.minX - 4, b.maxX + 4, hw);
    v.cz = clampAxis(v.cz, b.minZ - 4, b.maxZ + 4, hh);
  }

  _renderSide() {
    const t = this.opts.travel, btn = (a) => this.hud.btn(a);
    const kb = this.hud.device === 'keyboard' || this.hud.device === 'touch';
    if (t) {
      this.travelEl.style.display = '';
      this.travelEl.innerHTML = `<div class="bm-h">:portal: Wohin reisen?</div>` + t.dests.map((d, i) =>
        `<div class="bm-dest ${i === this.sel ? 'sel' : ''} ${d.id === t.from ? 'here' : ''}" data-dest="${i}">${d.icon} ${d.name}${
          d.id === t.from ? ' <small>(hier)</small>' : ''}</div>`).join('') +
        `<div class="bm-small">${this.input.mode === 'touch' ? ':touch_tap: antippen · nochmal tippen: reisen' : `${btn('nav')} wählen · ${btn('confirm')} reisen`}</div>`;
    } else {
      this.travelEl.style.display = 'none';
    }
    this.legendEl.style.display = this.legendOn ? '' : 'none';
    this.el.querySelector('.bm-side').style.display = t || this.legendOn ? '' : 'none';   // leere Seite: Karte breiter
    this.legendEl.innerHTML = `<div class="bm-h">Legende</div>` + LEGEND.map(([i, l, k]) =>
      `<div class="bm-leg">${k === 'player' ? '<span class="bm-arrow">:arr_up:</span>' : `<span class="bm-sym">${i}</span>`} ${l}</div>`).join('');
    this.helpEl.innerHTML = this.input.mode === 'touch'
      ? `:touch_tap: Wischen: verschieben · :pinch: Zwei Finger: Zoom · <span class="bm-tapbtn" data-act="legend">:info: Legende</span> · <span class="bm-tapbtn" data-act="close">:close: schließen</span>`
      : `${btn('move')} verschieben · ${kb ? btn('zoom') : `${btn('tabL')}${btn('tabR')}`} zoomen · ${
      btn(kb ? 'legend' : 'skill1')} Legende · ${btn('back')} schließen`;
  }

  update(dt) {
    if (!this.isOpen) return;
    const inp = this.input, t = this.opts.travel;
    if (inp.pressed('back') || (!t && inp.pressed('map'))) { this.opts.onClose?.(); return; }
    if (inp.pressed('legend') || inp.pressed('skill1')) { this.legendOn = !this.legendOn; this._renderSide(); }
    if (inp.pressed('tabR')) this._zoom(1.3);
    if (inp.pressed('tabL')) this._zoom(1 / 1.3);
    if (t) {
      const step = (inp.pressed('down') || inp.pressed('right') ? 1 : 0) - (inp.pressed('up') || inp.pressed('left') ? 1 : 0);
      if (step) this._pickDest(this.sel + step);
      if (inp.pressed('confirm')) {
        const d = t.dests[this.sel];
        if (d.id !== t.from) { t.onPick(d); return; }
        this.opts.sound?.('nope');
      }
    }
    // Verschieben (Stick/WASD)
    const mv = inp.move;
    if (this.view && (mv.x || mv.y)) {
      const speed = 420 * dt / this.view.scale * (devicePixelRatio || 1);
      this.view.cx += mv.x * speed; this.view.cz -= mv.y * speed;
      this._clamp();
    }
    this._draw();
  }

  _draw() {
    this._resize();
    const ctx = this.ctx;
    if (!this.area) {
      ctx.fillStyle = '#e6d3ab'; ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.fillStyle = '#5a3d22'; ctx.font = '28px Alegreya, Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText('Dieses Gebiet hast du noch nicht erkundet.', this.canvas.width / 2, this.canvas.height / 2);
      return;
    }
    const k = this._ratio();   // Symbole immer gleich groß auf dem Bildschirm
    const syms = this.opts.symbols(this.areaId).map((s) => {
      const t = this.opts.travel;
      return t && s.wpId === t.dests[this.sel]?.id ? { ...s, highlight: true } : s;
    });
    const p = this.opts.player;
    drawMap(ctx, this.area, this.view, syms, p.areaId === this.areaId ? p : null,
      { iconSize: 22 * k, playerSize: 11 * k, labels: this.view.scale / k > 2.2 });
  }
}
