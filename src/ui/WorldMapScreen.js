import { MAP_W, MAP_H, INK, drawBase, rng, smoothPath, inkCloud } from './WorldMapArt.js';
import { attachGestures } from './Gestures.js';
import { GEBIETE, WORLD_HOME } from '../data/areas.js';
import { setIconText, drawUiIcon, firstIcon, uiStrip } from './UiIcons.js';

/**
 * Weltkarte des Reichs (Pergament): Sonnental in der Mitte, offene Gebiete farbig,
 * unerforschte unter ziehendem Nebel mit „???“ und Schloss.
 *
 * Öffnen: an der Reisestation im Dorf (A) zum Reisen, im Pausenmenü nur zum Ansehen.
 * Steuerung: linker Stick / Steuerkreuz / Pfeile springen von Gebiet zu Gebiet,
 * LB/RB (Q/E, Mausrad) zoomen, A (Enter, Doppelklick) reist, B (Esc) schließt.
 * Maus: Gebiet anklicken, gezoomt mit gedrückter Taste verschieben.
 */
const ZOOM = { min: 1, max: 2.4, step: 1.25 };
const TOKEN_R = 24;

/** Zeitplan der Freischalt-Animation (Sekunden): Nebel verweht, Schloss springt auf, Lichtring läuft aus */
const REVEAL = { fogStart: 0.6, fogEnd: 2.6, pop: 1.9, end: 3.6 };

export class WorldMapScreen {
  constructor(root, input, hud) {
    this.input = input; this.hud = hud;
    this.el = document.createElement('div');
    this.el.className = 'worldmap';
    this.el.style.display = 'none';
    this.el.innerHTML = `
      <div class="wm-frame">
        <div class="wm-canvas-wrap"><canvas></canvas></div>
        <div class="wm-side">
          <div class="wm-head"><div class="wm-symbol"></div><div><div class="wm-name"></div><div class="wm-status"></div></div></div>
          <div class="wm-preview"></div>
          <div class="wm-rows"></div>
          <div class="wm-action"></div>
        </div>
      </div>
      <div class="wm-help"></div>`;
    root.appendChild(this.el);
    this.canvas = this.el.querySelector('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.q = (s) => this.el.querySelector(s);
    this.isOpen = false;
    this.zoom = 1; this.center = { x: MAP_W / 2, y: MAP_H / 2 };
    this.time = 0; this.stickT = 0; this.stickHeld = false;
    this.previews = {};
    this._makeSprites();
    this._mouse();
  }

  /**
   * @param o { travel: bool (an der Reisestation), current: Gebiet der Figur,
   *            areas: [{ ...gebiet, open }], info(id) → Infos fürs Seitenfeld,
   *            reveal: [ids] neu freigeschaltet – dort zieht der Nebel mit Animation ab,
   *            onTravel(id), onClose(), sound(name) }
   */
  open(o) {
    this.opts = o;
    this.areas = o.areas;
    this.reveal = o.reveal?.length ? { ids: new Set(o.reveal), t: 0, popped: false } : null;
    const key = this.areas.map((a) => `${a.id}:${a.open ? 1 : 0}`).join();
    if (key !== this.baseKey) {   // Grundbild nur neu zeichnen, wenn sich offene Gebiete ändern
      this.baseKey = key;
      this.base = drawBase(this.areas, WORLD_HOME, 2);
      this.previews = {};
    }
    const start = this.areas.find((a) => a.id === o.current) || this.areas.find((a) => a.open) || this.areas[0];
    this.sel = this.reveal ? o.reveal[0] : start.id;
    this.zoom = 1; this.center = { x: MAP_W / 2, y: MAP_H / 2 };
    if (this.reveal) this.zoom = 1.6;   // Ansicht gleitet zum neuen Gebiet
    this.el.style.display = '';
    this.el.classList.remove('show'); void this.el.offsetWidth; this.el.classList.add('show');
    this.isOpen = true;
    this._resize();
    this._renderSide();
    this._renderHelp();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.el.style.display = 'none';
    this.opts?.onClose?.();
  }

  // ---------------------------------------------------------------------------
  _makeSprites() {
    // Nebelballen: weiches, leicht fleckiges Weiß-Beige
    const f = document.createElement('canvas'); f.width = f.height = 256;
    const g = f.getContext('2d'), R = rng(5);
    for (let i = 0; i < 26; i++) {
      const a = R() * Math.PI * 2, d = R() * 42, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, r = 36 + R() * 44;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(236,226,204,.6)'); gr.addColorStop(0.55, 'rgba(230,218,192,.3)'); gr.addColorStop(1, 'rgba(230,218,192,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    }
    this.fogSprite = f;
    // Wolken (mit Schatten auf dem Papier)
    this.clouds = [];
    const R2 = rng(77);
    for (let i = 0; i < 5; i++) this.clouds.push({ x: R2() * MAP_W, y: 60 + R2() * 520, s: 26 + R2() * 22, v: 5 + R2() * 6 });
  }

  _mouse() {
    const toMap = (e) => {
      const r = this.canvas.getBoundingClientRect(), d = this.canvas.width / r.width;   // Canvas- je Bildschirm-Pixel
      const px = (e.clientX - r.left) * d, py = (e.clientY - r.top) * d;
      return { x: (px - this.view.ox) / this.view.s, y: (py - this.view.oy) / this.view.s };
    };
    // Finger/Maus: antippen = Gebiet wählen (nochmal tippen = reisen), ziehen = verschieben, zwei Finger = Zoom
    this.gest = attachGestures(this.canvas, {
      accept: () => this.isOpen && !!this.view,
      onTap: (e) => {
        const m = toMap(e), hit = this._hit(m.x, m.y);
        if (!hit) return;
        const now = performance.now();
        const again = hit === this.sel && (this.input.mode === 'touch' || now - (this._lastClick || 0) < 450);
        if (again) this._confirm(); else this._select(hit);
        this._lastClick = now;
      },
      onPan: (dx, dy) => {
        if (this.zoom <= 1.01) return;
        const k = this.canvas.width / this.canvas.getBoundingClientRect().width / this.view.s;
        this.center.x -= dx * k; this.center.y -= dy * k; this.follow = false;
      },
      onPinch: (f) => { this._zoomBy(f, true); this.follow = false; },
    });
    this.canvas.addEventListener('wheel', (e) => { e.preventDefault(); this._zoomBy(e.deltaY < 0 ? ZOOM.step : 1 / ZOOM.step); }, { passive: false });
    this.el.addEventListener('click', (e) => { if (e.target.closest('.wm-go')) this._confirm(); if (e.target.closest('.wm-close')) this.close(); });
    window.addEventListener('resize', () => this.isOpen && this._resize());
  }

  _resize() {
    const wrap = this.q('.wm-canvas-wrap'), d = devicePixelRatio || 1;
    this.canvas.width = Math.max(10, wrap.clientWidth * d);
    this.canvas.height = Math.max(10, wrap.clientHeight * d);
  }

  _hit(x, y) {
    let best = null, bd = 44;
    for (const a of this.areas) { const d = Math.hypot(a.position.x - x, a.position.y - y + 6); if (d < bd) { bd = d; best = a.id; } }
    return best;
  }

  _select(id) {
    if (id === this.sel) return;
    this.sel = id; this.follow = true;
    this.opts.sound?.('nav');
    this._renderSide();
    this._renderHelp();
  }

  /** Nächstes Gebiet in Stick-Richtung */
  _step(dx, dy) {
    const cur = this.areas.find((a) => a.id === this.sel);
    const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
    let best = null, bs = Infinity;
    for (const a of this.areas) {
      if (a.id === cur.id) continue;
      const vx = a.position.x - cur.position.x, vy = a.position.y - cur.position.y, d = Math.hypot(vx, vy);
      const along = (vx * dx + vy * dy) / d;
      if (along < 0.3) continue;
      const score = d * (2.2 - along * 1.2);
      if (score < bs) { bs = score; best = a.id; }
    }
    if (best) this._select(best);
  }

  _zoomBy(k, quiet = false) {
    const z = Math.max(ZOOM.min, Math.min(ZOOM.max, this.zoom * k));
    if (z === this.zoom) return;
    this.zoom = z;
    if (quiet) return;   // Zwei-Finger-Zoom: fließend, ohne Klick-Geräusch
    this.follow = true;
    this.opts.sound?.('nav');
  }

  _confirm() {
    const a = this.areas.find((x) => x.id === this.sel);
    if (!a) return;
    if (!a.open) { this.opts.sound?.('error'); this.hud.toast('Dieses Gebiet ist noch unerforscht. :wind:'); return; }
    if (!this.opts.travel) { this.opts.sound?.('error'); this.hud.toast('Reisen kannst du an der Reisestation auf dem Dorfplatz :map:'); return; }
    if (a.id === this.opts.current) { this.hud.toast(`Du bist schon im ${a.name}`); return; }
    const go = this.opts.onTravel;
    this.close();
    go?.(a.id);
  }

  // ---------------------------------------------------------------------------
  //  Seitenfeld
  // ---------------------------------------------------------------------------
  _renderSide() {
    const a0 = this.areas.find((x) => x.id === this.sel);
    const a = this._shownOpen(a0) === a0.open ? a0 : { ...a0, open: false };
    const fresh = this.reveal?.popped && this.reveal.ids.has(a.id);
    const inf = this.opts.info(a.id);
    setIconText(this.q('.wm-symbol'), a.open ? a.symbol : ':lock:');
    this.q('.wm-name').textContent = a.open ? a.name : '???';
    this.q('.wm-status').innerHTML = a.open ? (a.id === this.opts.current ? ':pin: Hier bist du' : fresh ? ':sparkle: Neu entdeckt!' : ':sparkle: Offen') : ':wind: Unerforscht';
    const prev = this.q('.wm-preview');
    prev.innerHTML = '';
    const img = new Image();
    img.src = a.open && inf.preview ? inf.preview : this._fogPreview(a, a.open);
    prev.appendChild(img);
    if (!a.open) {
      this.q('.wm-rows').innerHTML = `<p class="wm-unknown">Dieses Gebiet ist noch unerforscht.</p>
        <div class="wm-row"><span>:swords: Empfohlenes Level</span><b>${a.empfohlenesLevel[0]}–${a.empfohlenesLevel[1]}</b></div>
        ${inf.unlock ? `<p class="wm-hint">:key_item: ${inf.unlock}</p>` : ''}`;
    } else {
      const row = (icon, label, val) => `<div class="wm-row"><span>${icon} ${label}</span><b>${val}</b></div>`;
      const qs = inf.quests || [];
      this.q('.wm-rows').innerHTML =
        row(':swords:', 'Empfohlenes Level', `${a.empfohlenesLevel[0]}–${a.empfohlenesLevel[1]}`) +
        row(':waypoint:', 'Wegsteine entdeckt', `${inf.waypoints[0]} / ${inf.waypoints[1]}`) +
        row(':quest:', 'Offene Aufträge', qs.length || '–') +
        (qs.length ? `<ul class="wm-quests">${qs.map((t) => `<li>${t}</li>`).join('')}</ul>` : '') +
        (inf.rescue ? row(':home:', 'Bewohner zu retten', inf.rescue.length ? inf.rescue.length : 'alle gerettet :confirm:')
          + (inf.rescue.length ? `<ul class="wm-quests">${inf.rescue.map((t) => `<li>${t}</li>`).join('')}</ul>` : '') : '') +
        row(':crown:', 'Boss', inf.boss === null ? '–' : inf.boss ? `${inf.bossName || ''} besiegt :confirm:` : `${inf.bossName || ''} wartet`);
    }
    const act = this.q('.wm-action');
    const b = (x) => this.hud.btn(x);
    if (!a.open) act.innerHTML = '<div class="wm-locked">:lock: Noch nicht bereisbar</div>';
    else if (!this.opts.travel) act.innerHTML = '<div class="wm-locked">:map: Reisen kannst du an der Reisestation auf dem Dorfplatz</div>';
    else if (a.id === this.opts.current) act.innerHTML = '<div class="wm-locked">:pin: Du bist hier</div>';
    else act.innerHTML = `<button class="wm-go">${b('confirm')} Hinreisen</button>`;
  }

  _renderHelp() {
    const b = (x) => this.hud.btn(x);
    this.q('.wm-help').innerHTML = this.input.mode === 'touch'
      ? `<span>:touch_tap: Gebiet antippen${this.opts.travel ? ' · nochmal tippen: reisen' : ''}</span><span>:pinch: Zwei Finger: Zoom</span><span class="wm-close">:close: Schließen</span>`
      : `<span>${b('nav')} Gebiet wählen</span><span>${b('tabL')}${b('tabR')} Zoom</span>
      ${this.opts.travel ? `<span>${b('confirm')} Reisen</span>` : ''}<span class="wm-close">${b('back')} Schließen</span>`;
  }

  /** Vorschau ohne Bild: Kartenausschnitt – unerforscht unter Nebel, offen klar mit Namen */
  _fogPreview(a, clear = false) {
    const key = a.id + (clear ? ':klar' : '');
    if (this.previews[key]) return this.previews[key];
    // Doppelte Auflösung (wie hochauflösende Bildschirme): Name und „???“ bleiben scharf
    const c = document.createElement('canvas'); c.width = 640; c.height = 360;
    const g = c.getContext('2d'), s = 2, w = 220, h = 124;
    g.setTransform(2, 0, 0, 2, 0, 0);
    g.filter = clear ? 'none' : 'sepia(.5) blur(2px)';
    g.drawImage(this.base.canvas, (a.position.x - w / 2) * s, (a.position.y - h / 2) * s, w * s, h * s, 0, 0, 320, 180);
    g.filter = 'none';
    if (clear) {
      g.fillStyle = INK; g.font = 'bold 30px Alegreya, Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(a.name, 160, 150);
      return (this.previews[key] = c.toDataURL());
    }
    g.globalAlpha = 0.85;
    for (let i = 0; i < 5; i++) g.drawImage(this.fogSprite, -60 + i * 70, -40 + (i % 2) * 40, 220, 220);
    g.globalAlpha = 1;
    g.fillStyle = INK; g.font = 'bold 54px Alegreya, Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.globalAlpha = 0.55; g.fillText('???', 160, 92); g.globalAlpha = 1;
    return (this.previews[key] = c.toDataURL());
  }

  // ---------------------------------------------------------------------------
  update(dt) {
    if (!this.isOpen) return;
    this.time += dt;
    const I = this.input;
    const dirs = [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]];
    for (const [a, x, y] of dirs) if (I.pressed(a)) this._step(x, y);
    const mx = I.move.x, my = -I.move.y;
    if (Math.hypot(mx, my) > 0.5) {
      this.stickT -= dt;
      if (this.stickT <= 0) { this._step(mx, my); this.stickT = this.stickHeld ? 0.22 : 0.4; this.stickHeld = true; }
    } else { this.stickT = 0; this.stickHeld = false; }
    if (I.pressed('tabL')) this._zoomBy(1 / ZOOM.step);
    if (I.pressed('tabR')) this._zoomBy(ZOOM.step);
    if (I.pressed('confirm')) this._confirm();
    else if (I.pressed('back') || I.pressed('pause') || I.pressed('map')) this.close();
    if (!this.isOpen) return;
    // Ansicht: gezoomt folgt sie dem gewählten Gebiet
    const a = this.areas.find((x) => x.id === this.sel);
    const tx = this.zoom > 1.01 && this.follow !== false ? a.position.x : this.zoom <= 1.01 ? MAP_W / 2 : this.center.x;
    const ty = this.zoom > 1.01 && this.follow !== false ? a.position.y : this.zoom <= 1.01 ? MAP_H / 2 : this.center.y;
    const k = 1 - Math.exp(-dt * 6);
    this.center.x += (tx - this.center.x) * k; this.center.y += (ty - this.center.y) * k;
    this._viewZoom = (this._viewZoom || 1) + (this.zoom - (this._viewZoom || 1)) * k;
    for (const c of this.clouds) { c.x += c.v * dt; if (c.x > MAP_W + 120) c.x = -120; }
    if (this.reveal) {
      const R = this.reveal;
      R.t += dt;
      if (!R.popped && R.t > REVEAL.pop) { R.popped = true; this.opts.sound?.('unlock'); this._renderSide(); }
      if (R.t > REVEAL.end) this.reveal = null;
    }
    this._draw();
  }

  _draw() {
    const ctx = this.ctx, cw = this.canvas.width, ch = this.canvas.height;
    const fit = Math.min(cw / MAP_W, ch / MAP_H);
    const s = fit * this._viewZoom;
    // Rand der Karte nicht überschreiten
    const halfW = cw / s / 2, halfH = ch / s / 2;
    const cx = halfW * 2 >= MAP_W ? MAP_W / 2 : Math.max(halfW, Math.min(MAP_W - halfW, this.center.x));
    const cy = halfH * 2 >= MAP_H ? MAP_H / 2 : Math.max(halfH, Math.min(MAP_H - halfH, this.center.y));
    this.view = { s, ox: cw / 2 - cx * s, oy: ch / 2 - cy * s };
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#2a1e14'; ctx.fillRect(0, 0, cw, ch);
    ctx.setTransform(s, 0, 0, s, this.view.ox, this.view.oy);
    ctx.drawImage(this.base.canvas, 0, 0, MAP_W, MAP_H);
    const t = this.time, home = WORLD_HOME.position;

    // Reisewege (gestrichelt); der zum gewählten Gebiet leuchtet und „läuft“
    for (const a of this.areas) {
      const sel = a.id === this.sel;
      const pts = this._road(a);
      ctx.save();
      ctx.setLineDash(sel ? [9, 7] : [6, 7]);
      ctx.lineDashOffset = sel ? -t * 18 : 0;
      smoothPath(ctx, pts, false);
      ctx.lineCap = 'round';
      if (sel) { ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255,226,150,.55)'; ctx.stroke(); }
      ctx.lineWidth = sel ? 2.6 : 1.8; ctx.strokeStyle = a.open ? '#6a4a2a' : 'rgba(74,56,38,.55)'; ctx.stroke();
      ctx.restore();
    }

    // Nebel über unerforschten Gebieten (zieht langsam). Neu freigeschaltet: Nebel weht auseinander und verblasst
    for (const a of this.areas) {
      const fade = this._fogLeft(a);
      if (fade <= 0) continue;
      const R = rng(a.id.length * 31 + a.position.x), r = a.umriss, spread = 1 + (1 - fade) * 0.9;
      ctx.globalAlpha = 0.82 * fade;
      for (let i = 0; i < 9; i++) {
        const ph = R() * 6.28, sp = 0.15 + R() * 0.2;
        const x = a.position.x + ((R() - 0.5) * r * 1.3 + Math.cos(t * sp + ph) * r * 0.22) * spread;
        const y = a.position.y + ((R() - 0.5) * r * 0.9 + Math.sin(t * sp * 0.8 + ph) * r * 0.14) * spread;
        const size = r * (1 + R() * 0.6) * (0.8 + 0.2 * spread);
        ctx.drawImage(this.fogSprite, x - size / 2, y - size / 2, size, size);
      }
      ctx.globalAlpha = fade;
      // grober Umriss bleibt erkennbar
      const reg = this.base.regions.find((q) => q.a.id === a.id);
      if (reg) { ctx.save(); ctx.setLineDash([5, 6]); smoothPath(ctx, reg.pts); ctx.lineWidth = 1.3; ctx.strokeStyle = 'rgba(74,56,38,.4)'; ctx.stroke(); ctx.restore(); }
      ctx.globalAlpha = 1;
    }
    // Lichtring und Funken, wenn das Schloss aufspringt
    if (this.reveal && this.reveal.t > REVEAL.pop) {
      const k = (this.reveal.t - REVEAL.pop) / (REVEAL.end - REVEAL.pop);
      for (const id of this.reveal.ids) {
        const a = this.areas.find((q) => q.id === id);
        const { x, y } = a.position;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - k);
        ctx.beginPath(); ctx.arc(x, y, TOKEN_R + 10 + k * 120, 0, Math.PI * 2);
        ctx.lineWidth = 5 * (1 - k) + 1; ctx.strokeStyle = 'rgba(255,214,110,1)'; ctx.stroke();
        for (let i = 0; i < 14; i++) {
          const an = i * 2.4 + 0.3, d = TOKEN_R + 8 + k * (60 + (i % 4) * 22);
          const sx = x + Math.cos(an) * d, sy = y + Math.sin(an) * d * 0.8 - k * 20;
          ctx.fillStyle = i % 2 ? '#ffe9a8' : '#ffc94a';
          ctx.beginPath(); ctx.arc(sx, sy, 3.2 * (1 - k) + 0.8, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
    }

    // Wolken mit Schatten
    for (const c of this.clouds) {
      inkCloud(ctx, c.x + 14, c.y + 26, c.s, 'rgba(74,56,38,.09)', 1, false);
    }
    ctx.save(); ctx.lineWidth = 0;
    for (const c of this.clouds) inkCloud(ctx, c.x, c.y, c.s, 'rgba(246,238,220,.88)', 0.9);
    ctx.restore();

    // Dorf Sonnental: goldener, sanft pulsierender Kreis + Schild
    const pulse = 1 + Math.sin(t * 2.2) * 0.06;
    ctx.beginPath(); ctx.arc(home.x, home.y, 44 * pulse, 0, Math.PI * 2);
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(190,140,50,.8)'; ctx.stroke();
    ctx.beginPath(); ctx.arc(home.x, home.y, 49 * pulse, 0, Math.PI * 2);
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(190,140,50,.5)'; ctx.stroke();
    this._label(ctx, home.x, home.y + 62, ':home: Sonnental', true, true);
    if (this.opts.current === 'village') this._pin(ctx, home.x + 30, home.y - 40);

    // Gebiets-Plaketten (die gewählte hebt sich an)
    const order = [...this.areas].sort((p, q) => (p.id === this.sel) - (q.id === this.sel));
    for (const a0 of order) {
      const a = this._shownOpen(a0) === a0.open ? a0 : { ...a0, open: false };
      const sel = a.id === this.sel;
      const lift = sel ? 7 + Math.sin(t * 3) * 2 : 0, k = sel ? 1.14 : 1;
      const { x, y } = a.position, r = TOKEN_R * k;
      ctx.beginPath(); ctx.ellipse(x, y + r * 0.9, r * 0.9, r * 0.28, 0, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(60,40,20,${sel ? 0.28 : 0.2})`; ctx.fill();
      const ty = y - lift;
      if (sel) {
        const gl = ctx.createRadialGradient(x, ty, r * 0.6, x, ty, r * 2);
        gl.addColorStop(0, 'rgba(255,220,140,.55)'); gl.addColorStop(1, 'rgba(255,220,140,0)');
        ctx.fillStyle = gl; ctx.fillRect(x - r * 2, ty - r * 2, r * 4, r * 4);
      }
      ctx.beginPath(); ctx.arc(x, ty, r, 0, Math.PI * 2);
      ctx.fillStyle = a.open ? '#f2e4c0' : '#d8ccb0'; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = a.open ? '#a07a36' : '#6e6252'; ctx.stroke();
      ctx.beginPath(); ctx.arc(x, ty, r - 5, 0, Math.PI * 2); ctx.lineWidth = 1; ctx.strokeStyle = INK; ctx.stroke();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (a.open) drawUiIcon(ctx, firstIcon(a.symbol) || 'map', x, ty, r * 1.4);
      else {
        ctx.fillStyle = INK; ctx.font = `bold ${r * 1.05}px Alegreya, Georgia, serif`; ctx.fillText('?', x, ty + 2);
        drawUiIcon(ctx, 'lock', x + r * 0.72, ty + r * 0.62, r * 0.8);
      }
      this._label(ctx, x, ty + r + 17, a.open ? a.name : '???', sel, a.open);
      if (a.empfohlenesLevel) this._levelTag(ctx, x, ty + r + 17 + (sel ? 21 : 19), a.empfohlenesLevel, a.open);
      if (this.opts.current === a.id) this._pin(ctx, x + r * 0.9, ty - r * 0.9);
    }
  }

  /** Wie viel Nebel liegt noch über dem Gebiet? 1 = ganz, 0 = keiner (Freischalt-Animation) */
  _fogLeft(a) {
    if (!a.open) return 1;
    if (!this.reveal?.ids.has(a.id)) return 0;
    const k = Math.min(1, Math.max(0, (this.reveal.t - REVEAL.fogStart) / (REVEAL.fogEnd - REVEAL.fogStart)));
    return 1 - k * k * (3 - 2 * k);
  }

  /** Gilt das Gebiet in der Zeichnung schon als offen? (Schloss springt erst während der Animation auf) */
  _shownOpen(a) { return a.open && !(this.reveal?.ids.has(a.id) && !this.reveal.popped); }

  /** Weg vom Dorf zum Gebiet (leicht geschwungen) */
  _road(a) {
    const h = WORLD_HOME.position, p = a.position;
    const dx = p.x - h.x, dy = p.y - h.y, len = Math.hypot(dx, dy);
    const sx = h.x + (dx / len) * 46, sy = h.y + (dy / len) * 46;
    const ex = p.x - (dx / len) * (TOKEN_R + 6), ey = p.y - (dy / len) * (TOKEN_R + 6);
    const bend = ((a.id.charCodeAt(0) % 2) ? 1 : -1) * len * 0.12;
    const mx = (sx + ex) / 2 - (dy / len) * bend, my = (sy + ey) / 2 + (dx / len) * bend;
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const u = i / 12, v = 1 - u;
      pts.push([v * v * sx + 2 * v * u * mx + u * u * ex, v * v * sy + 2 * v * u * my + u * u * ey]);
    }
    return pts;
  }

  _label(ctx, x, y, label, strong, open) {
    const ic = firstIcon(label), text = uiStrip(label), isz = strong ? 18 : 16;
    ctx.font = `${strong ? 'bold ' : ''}${strong ? 17 : 15}px Alegreya, Georgia, serif`;
    const w = ctx.measureText(text).width + 16 + (ic ? isz + 4 : 0), h = strong ? 24 : 21;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x - w / 2, y - h / 2, w, h, 5) : ctx.rect(x - w / 2, y - h / 2, w, h);
    ctx.fillStyle = open ? 'rgba(244,232,204,.92)' : 'rgba(220,210,190,.85)'; ctx.fill();
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(74,56,38,.7)'; ctx.stroke();
    ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (ic) drawUiIcon(ctx, ic, x - w / 2 + 8 + isz / 2, y, isz);
    ctx.fillText(text, x + (ic ? (isz + 4) / 2 : 0), y + 1);
  }

  /** Kleines Schild unter dem Namen: empfohlenes Level des Gebiets */
  _levelTag(ctx, x, y, [from, to], open) {
    const text = `Level ${from}–${to}`;
    ctx.font = '13px Alegreya, Georgia, serif';
    const w = ctx.measureText(text).width + 28, h = 17;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x - w / 2, y - h / 2, w, h, 4) : ctx.rect(x - w / 2, y - h / 2, w, h);
    ctx.fillStyle = open ? 'rgba(120,70,40,.85)' : 'rgba(96,86,74,.75)'; ctx.fill();
    ctx.fillStyle = '#f6ead0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    drawUiIcon(ctx, 'swords', x - w / 2 + 11, y, 13);
    ctx.fillText(text, x + 8, y + 1);
  }

  /** „Du bist hier“-Nadel */
  _pin(ctx, x, y) {
    const b = Math.sin(this.time * 4) * 2;
    ctx.beginPath(); ctx.moveTo(x, y + 12 + b); ctx.lineTo(x - 7, y + b); ctx.arc(x, y - 2 + b, 7.5, Math.PI * 0.85, Math.PI * 0.15); ctx.closePath();
    ctx.fillStyle = '#a8483a'; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y - 2 + b, 2.6, 0, Math.PI * 2); ctx.fillStyle = '#f2e4c0'; ctx.fill();
  }
}

/** Liste für die Karte: alle Gebiete aus areas.js mit „open“ */
export function worldAreas(isOpen) {
  return GEBIETE.map((g) => ({ ...g, open: isOpen(g.id) }));
}
