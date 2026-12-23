import * as THREE from 'three';
import { TOUCH } from '../data/touch.js';
import { Settings } from '../systems/Settings.js';
import { uiText, uiStrip, setIconText } from './UiIcons.js';

const SKILLS = ['skill1', 'skill2', 'skill3'];

/**
 * Touch-Steuerung (Handy, Tablet) – nur sichtbar, wenn Touch das aktive Gerät ist (body[data-input="touch"]).
 *
 *  - links: schwebender Stick, erscheint dort, wo der Daumen aufsetzt (weiter ziehen = schneller laufen)
 *  - rechts: große Angriffstaste (halten = weiter angreifen), 3 Fähigkeiten im Bogen, Ausweichen, 2 Tränke
 *  - Fähigkeiten: kurz tippen = automatisch auf den nächsten Gegner; halten und ziehen = Richtung am Boden,
 *    loslassen löst aus, zurück auf die Taste ziehen bricht ab
 *  - Kontext-Taste (Sprechen, Öffnen, Aufheben …) erscheint nur, wenn es etwas zu tun gibt
 *  - oben: Pause, Karte, Aufträge, Fertigkeiten, Rucksack
 *  - Layout-Editor: Tasten verschieben, Größe, Deckkraft, Linkshänder (Werte: src/data/touch.js)
 *
 * Die Tasten melden nur Aktionen an die Touch-Quelle (src/core/input/Touch.js); das Spiel liest sie wie Controller-Tasten.
 */
export class TouchControls {
  constructor(root, game) {
    this.game = game;
    this.input = game.input;
    this.src = game.input.touch;
    this.el = document.createElement('div');
    this.el.className = 'touch-ui';
    // neben (nicht in) #hud: das HUD wird auf kleinen Bildschirmen verkleinert, die Tasten behalten ihre echte Größe
    root.insertAdjacentElement('afterend', this.el);
    this.btns = {};
    this.stick = { id: null };
    this.editing = null;
    this._build();
    addEventListener('resize', () => this._place());
    // Tasten-Hinweise in Menüs sind bei Touch selbst Knöpfe (z. B. „:close: Zurück“, „Lernen“)
    document.addEventListener('click', (e) => {
      if (this.input.mode !== 'touch') return;
      const chip = e.target.closest('.inv-hint > span, .tree-legend > span, .tf-key, .menu-tabs > .btn');
      const a = chip?.querySelector('.btn[data-a]')?.dataset.a || (chip?.matches('.btn') && chip.dataset.a);
      if (a && a !== 'nav' && a !== 'move') { this.src.tap(a); e.stopPropagation(); }
    }, true);
  }

  // ------------------------------------------------------------------ Aufbau

  /** Platz einer Taste: Standard aus src/data/touch.js + eigene Änderung aus dem Editor */
  layoutOf(id) {
    const d = id === 'stick' ? { r: TOUCH.stick.rest.l, b: TOUCH.stick.rest.b, size: TOUCH.stick.radius * 2 } : TOUCH.buttons[id];
    const o = Settings.get('touchLayout')?.[id] || {};
    const k = TouchControls.screenScale();
    return { r: o.r ?? Math.round(d.r * k), b: o.b ?? Math.round(d.b * k), size: Math.round(d.size * k * (o.s ?? 1)), s: o.s ?? 1 };
  }

  /** Tablets bekommen größere Tasten (src/data/touch.js → bigScreen) */
  static screenScale() {
    const B = TOUCH.bigScreen;
    return Math.min(innerWidth, innerHeight) >= B.minSide ? B.scale : 1;
  }

  _build() {
    const T = TOUCH;
    this.el.innerHTML = `
      <div class="tc-zone tc-zone-stick"></div>
      <div class="tc-zone tc-zone-world"></div>
      <div class="tc-stick"><div class="tc-knob"></div></div>
      ${Object.entries(T.buttons).map(([id, b]) => `<div class="tc-btn tc-${id}${b.kind === 'skill' ? ' tc-skill' : ''}" data-id="${id}">
          <div class="tc-cd"></div><span class="tc-icon">${b.icon || ''}</span><span class="tc-sub"></span></div>`).join('')}
      <div class="tc-top">${T.top.items.map((t) => `<div class="tc-tbtn" data-top="${t.action}" title="${uiStrip(t.label)}">${uiText(t.icon)}</div>`).join('')}</div>
      <div class="tc-editbar"></div>`;
    const q = (s) => this.el.querySelector(s);
    this.stickEl = q('.tc-stick'); this.knobEl = q('.tc-knob');
    this.zoneStick = q('.tc-zone-stick'); this.zoneWorld = q('.tc-zone-world');
    this.editBar = q('.tc-editbar');
    for (const el of this.el.querySelectorAll('.tc-btn')) {
      const id = el.dataset.id;
      this.btns[id] = { el, cd: el.querySelector('.tc-cd'), icon: el.querySelector('.tc-icon'), sub: el.querySelector('.tc-sub'), def: TOUCH.buttons[id] };
      el.addEventListener('pointerdown', (e) => this._btnDown(e, id));
      el.addEventListener('pointermove', (e) => this._btnMove(e, id));
      el.addEventListener('pointerup', (e) => this._btnUp(e, id, false));
      el.addEventListener('pointercancel', (e) => this._btnUp(e, id, true));
    }
    for (const el of this.el.querySelectorAll('.tc-tbtn')) {
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (this.editing) return;
        el.classList.add('down'); setTimeout(() => el.classList.remove('down'), 150);
        this.src.tap(el.dataset.top);
      });
    }
    this.zoneStick.addEventListener('pointerdown', (e) => this._stickDown(e));
    this.zoneStick.addEventListener('pointermove', (e) => this._stickMove(e));
    this.zoneStick.addEventListener('pointerup', (e) => this._stickUp(e));
    this.zoneStick.addEventListener('pointercancel', (e) => this._stickUp(e));
    // Beute direkt antippen (rechte Bildschirmhälfte außerhalb der Tasten)
    this.zoneWorld.addEventListener('pointerdown', (e) => { this._worldTap = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
    this.zoneWorld.addEventListener('pointerup', (e) => {
      const t = this._worldTap; this._worldTap = null;
      if (t && t.id === e.pointerId && Math.hypot(e.clientX - t.x, e.clientY - t.y) < 14) this.game.touchTapWorld?.(e.clientX, e.clientY);
    });
    this._place();
  }

  /** Tasten an ihre Plätze setzen (rechts unten, bei Linkshänder gespiegelt) */
  _place() {
    const lefty = !!Settings.get('touchLefty');
    this.el.classList.toggle('lefty', lefty);
    document.body.dataset.lefty = lefty ? '1' : '';   // HUD spiegeln (Balken auf die Stick-Seite)
    this.el.style.setProperty('--tc-opacity', Settings.get('touchOpacity') ?? 0.85);
    for (const [id, b] of Object.entries(this.btns)) {
      const L = this.layoutOf(id), st = b.el.style;
      st.width = st.height = `${L.size}px`;
      st.bottom = `calc(${L.b - L.size / 2}px + var(--safe-b, 0px))`;
      st.left = st.right = '';
      if (lefty) st.left = `calc(${L.r - L.size / 2}px + var(--safe-l, 0px))`;
      else st.right = `calc(${L.r - L.size / 2}px + var(--safe-r, 0px))`;
      st.fontSize = `${Math.round(L.size * (id === 'attack' ? 0.42 : 0.44))}px`;
    }
    this._restStick();
  }

  _restStick() {
    const L = this.layoutOf('stick'), R = TOUCH.stick.radius * TouchControls.screenScale(), lefty = !!Settings.get('touchLefty');
    const x = lefty ? innerWidth - L.r : L.r, y = innerHeight - L.b;
    this._stickAt(x, y);
    this.stickEl.classList.remove('active');
    this.knobEl.style.transform = 'translate(-50%, -50%)';
    this.stickEl.style.width = this.stickEl.style.height = `${R * 2 * L.s}px`;
  }

  _stickAt(x, y) { this.stickEl.style.left = `${x}px`; this.stickEl.style.top = `${y}px`; this.stick.cx = x; this.stick.cy = y; }

  // ------------------------------------------------------------------ Stick

  _stickDown(e) {
    if (this.editing || this.stick.id !== null) return;
    if (e.clientY < innerHeight * TOUCH.stick.topLimit) return;
    e.preventDefault();
    this.zoneStick.setPointerCapture(e.pointerId);
    const R = TOUCH.stick.radius * TouchControls.screenScale() * this.layoutOf('stick').s;
    // Ring ganz auf den Bildschirm holen
    const x = Math.max(R + 6, Math.min(innerWidth - R - 6, e.clientX)), y = Math.max(R + 6, Math.min(innerHeight - R - 6, e.clientY));
    this.stick.id = e.pointerId;
    this.stick.R = R;
    this._stickAt(x, y);
    this.stickEl.classList.add('active');
    this._stickMove(e);
  }

  _stickMove(e) {
    if (e.pointerId !== this.stick.id) return;
    const S = this.stick, dx = e.clientX - S.cx, dy = e.clientY - S.cy, len = Math.hypot(dx, dy);
    const k = Math.min(1, len / S.R);
    this.knobEl.style.transform = `translate(calc(-50% + ${len ? (dx / len) * k * S.R : 0}px), calc(-50% + ${len ? (dy / len) * k * S.R : 0}px))`;
    const dz = TOUCH.stick.deadzone, v = k < dz ? 0 : (k - dz) / (1 - dz);
    this.src.setMove(len ? (dx / len) * v : 0, len ? (-dy / len) * v : 0);
  }

  _stickUp(e) {
    if (e.pointerId !== this.stick.id) return;
    this.stick.id = null;
    this.src.setMove(0, 0);
    this._restStick();
  }

  // ------------------------------------------------------------------ Tasten

  _btnDown(e, id) {
    e.preventDefault();
    const b = this.btns[id];
    if (this.editing) { this._editDown(e, id); return; }
    b.el.setPointerCapture(e.pointerId);
    b.el.classList.add('down');
    b.pid = e.pointerId;
    if (b.def.kind === 'skill') {
      const r = b.el.getBoundingClientRect();
      b.drag = { x: r.left + r.width / 2, y: r.top + r.height / 2, aiming: false, cancel: false };
      return;   // Fähigkeiten lösen beim Loslassen aus (vorher kann man noch zielen)
    }
    this.src.setHeld(id, true);
    this.src.tap(id);   // auch ganz kurzes Tippen zählt
    this.input.rumble(0.25, 25);
  }

  _btnMove(e, id) {
    const b = this.btns[id];
    if (this.editing) { this._editMove(e, id); return; }
    if (!b.drag || e.pointerId !== b.pid) return;
    const d = b.drag, dx = e.clientX - d.x, dy = e.clientY - d.y, len = Math.hypot(dx, dy);
    if (!d.aiming && len > TOUCH.aim.dragStart) d.aiming = true;
    if (!d.aiming) return;
    d.cancel = len < b.el.offsetWidth * TOUCH.aim.cancelRadius;
    // Bildschirm → Welt: oben = -Z, rechts = +X (Kamera schaut von Süden)
    if (len > 0.01) d.dir = { x: dx / len, z: dy / len };
    b.el.classList.toggle('cancel', d.cancel);
    this._showAim(d.cancel ? null : d.dir);
  }

  _btnUp(e, id, cancelled) {
    const b = this.btns[id];
    if (this.editing) { this._editUp(e, id); return; }
    if (e.pointerId !== b.pid) return;
    b.pid = null;
    b.el.classList.remove('down', 'cancel');
    if (b.def.kind === 'skill') {
      const d = b.drag; b.drag = null;
      this._showAim(null);
      if (cancelled || !d || d.cancel) return;
      if (d.aiming && d.dir) this.src.aimAndTap(id, d.dir);
      else this.src.tap(id);
      this.input.rumble(0.35, 35);
      return;
    }
    this.src.setHeld(id, false);
  }

  /** Zielanzeige am Boden: flacher Pfeil von der Figur in die gezogene Richtung */
  _showAim(dir) {
    const g = this.game, p = g.player;
    if (!this.aimMesh) {
      const len = TOUCH.aim.lineLength, shape = new THREE.Shape();
      shape.moveTo(-0.18, 0.4); shape.lineTo(0.18, 0.4); shape.lineTo(0.18, len - 0.8); shape.lineTo(0.55, len - 0.8);
      shape.lineTo(0, len); shape.lineTo(-0.55, len - 0.8); shape.lineTo(-0.18, len - 0.8); shape.closePath();
      const geo = new THREE.ShapeGeometry(shape); geo.rotateX(Math.PI / 2);
      this.aimMesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.6, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false }));
      this.aimMesh.renderOrder = 50;   // über dem Boden, auch auf Hügeln sichtbar
      g.scene.add(this.aimMesh);
    }
    this.aimMesh.visible = !!dir;
    if (!dir) return;
    this.aimMesh.position.set(p.position.x, p.position.y + 0.12, p.position.z);
    this.aimMesh.rotation.y = Math.atan2(dir.x, dir.z);
  }

  // ------------------------------------------------------------------ jeden Frame

  /** Abklingzeiten, Mana, Symbole und Kontext-Taste aktualisieren */
  update(player) {
    if (document.body.dataset.input !== 'touch' && !this.editing) return;
    const B = this.btns, h = this.game.hud;
    const basicIcon = { knight: ':swords:', sorceress: ':sparkle:', ranger: ':cls_ranger:', druid: ':el_nature:' }[player.loadout?.basicClass || player.classId] || ':swords:';
    setIconText(B.attack.icon, basicIcon);
    SKILLS.forEach((a, i) => {
      const id = player.skillSlots[i], b = B[a];
      const s = id && player.skill(id);
      const icon = s ? s.icon : ':lock:';
      setIconText(b.icon, icon);
      const cd = s ? player.cooldown(id) : 0, f = s ? Math.min(1, cd / s.cooldown) : 0;
      b.cd.style.background = f > 0 ? `conic-gradient(#000a ${f * 360}deg, transparent 0)` : '';
      const cost = s ? player.manaCost(s) : 0;
      const sub = s ? (cd > 0 ? `${Math.ceil(cd)}` : `${cost}:mana:`) : '';
      setIconText(b.sub, sub);
      b.el.classList.toggle('nomana', !!s && player.mana < cost);
      b.el.classList.toggle('empty', !s);
      b.el.classList.toggle('cooling', cd > 0);
    });
    B.potionHealth.sub.textContent = player.potions.health;
    B.potionMana.sub.textContent = player.potions.mana;
    B.potionHealth.el.classList.toggle('empty', !player.potions.health);
    B.potionMana.el.classList.toggle('empty', !player.potions.mana);
    B.dodge.sub.textContent = '•'.repeat(player.dodgeCharges);
    B.dodge.el.classList.toggle('empty', player.dodgeCharges <= 0);
    // Kontext-Taste: nur wenn gerade ein Hinweis steht (Sprechen, Öffnen, Aufheben …)
    const pr = this.editing ? 'Sprechen' : (h._prompt ? h.el.prompt.textContent : '');
    const icon = pr ? TOUCH.interactIcons.find(([re]) => re.test(pr))[1] : '';
    B.interact.el.classList.toggle('show', !!pr);
    setIconText(B.interact.icon, icon);
    if (this.aimMesh?.visible) this.aimMesh.position.set(player.position.x, player.position.y + 0.12, player.position.z);
  }

  /** Alle gehaltenen Tasten loslassen (z. B. wenn ein Menü aufgeht) */
  release() {
    for (const b of Object.values(this.btns)) { b.pid = null; b.drag = null; b.el.classList.remove('down', 'cancel'); }
    this.stick.id = null;
    this.src.clear();
    this._showAim(null);
    this._restStick();
  }

  // ------------------------------------------------------------------ Layout-Editor

  /** Editor öffnen: Tasten ziehen, antippen und Größe ändern, Deckkraft, Linkshänder, Zurücksetzen */
  edit(onDone) {
    this.release();
    this.editing = { onDone, sel: 'attack' };
    this.el.classList.add('editing');
    this.stickEl.dataset.id = 'stick';
    this.stickEl.classList.add('tc-btn-like');
    if (!this._stickEdit) {
      this._stickEdit = true;
      this.stickEl.addEventListener('pointerdown', (e) => this.editing && this._editDown(e, 'stick'));
      this.stickEl.addEventListener('pointermove', (e) => this.editing && this._editMove(e, 'stick'));
      this.stickEl.addEventListener('pointerup', (e) => this.editing && this._editUp(e, 'stick'));
    }
    this._renderEditBar();
    this.update(this.game.player);
  }

  _renderEditBar() {
    const E = this.editing, op = Settings.get('touchOpacity') ?? 0.85;
    const names = { attack: 'Angriff', skill1: 'Fähigkeit 1', skill2: 'Fähigkeit 2', skill3: 'Fähigkeit 3', dodge: 'Ausweichen',
      potionHealth: 'Lebenstrank', potionMana: 'Manatrank', interact: 'Aktion', stick: 'Lauf-Stick' };
    this.editBar.innerHTML = `<div class="te-row"><span class="te-title">:mobile: Anpassen:</span> <b>${names[E.sel]}</b>
        <button data-te="smaller">− kleiner</button><button data-te="bigger">+ größer</button></div>
      <div class="te-row"><button data-te="opacity">Deckkraft ${Math.round(op * 100)} %</button>
        <button data-te="lefty">:hand: Linkshänder: ${Settings.get('touchLefty') ? 'an' : 'aus'}</button>
        <button data-te="reset">:refresh: Standard</button><button data-te="done" class="te-done">:confirm: Fertig</button></div>
      <div class="te-hint">Tasten mit dem Finger verschieben. Antippen wählt eine Taste für die Größe.</div>`;
    for (const b of this.editBar.querySelectorAll('button')) b.onclick = () => this._editCmd(b.dataset.te);
    for (const [id, b] of Object.entries(this.btns)) b.el.classList.toggle('sel', id === E.sel);
    this.stickEl.classList.toggle('sel', E.sel === 'stick');
  }

  _saveOverride(id, patch) {
    const all = { ...(Settings.get('touchLayout') || {}) };
    all[id] = { ...(all[id] || {}), ...patch };
    Settings.set('touchLayout', all);
  }

  _editCmd(cmd) {
    const E = this.editing;
    if (cmd === 'smaller' || cmd === 'bigger') {
      const L = this.layoutOf(E.sel);
      const base = L.size / L.s;   // ohne eigene Vergrößerung
      const minS = TOUCH.minSize / base;
      const s = Math.max(minS, Math.min(TOUCH.maxScale, L.s * (cmd === 'bigger' ? 1.1 : 1 / 1.1)));
      this._saveOverride(E.sel, { s: +s.toFixed(3) });
    } else if (cmd === 'opacity') {
      const steps = TOUCH.opacitySteps, cur = Settings.get('touchOpacity') ?? 0.85;
      const i = steps.findIndex((v) => v > cur + 0.001);
      Settings.set('touchOpacity', steps[i < 0 ? 0 : i]);
    } else if (cmd === 'lefty') Settings.set('touchLefty', !Settings.get('touchLefty'));
    else if (cmd === 'reset') { Settings.set('touchLayout', {}); Settings.set('touchOpacity', 0.85); Settings.set('touchLefty', false); }
    else if (cmd === 'done') {
      const done = E.onDone;
      this.editing = null;
      this.el.classList.remove('editing');
      this.stickEl.classList.remove('sel', 'tc-btn-like');
      for (const b of Object.values(this.btns)) b.el.classList.remove('sel');
      this._place();
      done?.();
      return;
    }
    this._place();
    this._renderEditBar();
  }

  _editDown(e, id) {
    e.preventDefault(); e.stopPropagation();
    const el = id === 'stick' ? this.stickEl : this.btns[id].el;
    el.setPointerCapture(e.pointerId);
    this.editing.sel = id;
    this.editing.drag = { id, pid: e.pointerId, x: e.clientX, y: e.clientY, L: this.layoutOf(id) };
    this._renderEditBar();
  }

  _editMove(e, id) {
    const d = this.editing?.drag;
    if (!d || d.id !== id || d.pid !== e.pointerId) return;
    const lefty = !!Settings.get('touchLefty'), half = d.L.size / 2;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    // r zählt vom Daumen-Rand (rechts, bei Linkshänder links); Stick (l) vom anderen Rand
    const towardEdge = (id === 'stick') !== lefty ? dx : -dx;
    const r = Math.max(half, Math.min(innerWidth - half, d.L.r + towardEdge));
    const b = Math.max(half, Math.min(innerHeight - half, d.L.b - dy));
    this._saveOverride(id, { r: Math.round(r), b: Math.round(b) });
    this._place();
  }

  _editUp(e, id) {
    const d = this.editing?.drag;
    if (d && d.id === id) this.editing.drag = null;
  }
}
