import { UiScale } from '../systems/UiScale.js';
import { FOREST } from '../data/forest.js';
import { CLASS_NAMES, CLASS_LOOK_DEFAULTS } from '../data/heroes.js';
import { meetsNeeds } from '../systems/Loadout.js';
import { PLAYER } from '../data/config.js';
import { icon, uiText, setIconText, setUiIconDetail } from './UiIcons.js';
import { Quality } from '../systems/Quality.js';

/** Symbol für „Ausweichen“ (gemalter Icon-Satz) */
const DODGE_ICON = icon('sk_dodge');

/**
 * HUD: Lebens- und Manabalken, Aktionsleiste mit passenden Tastensymbolen,
 * Meldungen, Ohnmachts-Bildschirm, FPS.
 * Die Tastensymbole passen sich automatisch dem erkannten Controller an.
 */
export const BUTTON_LABELS = {
  xbox: {
    attack: ':pad_a:', skill1: ':pad_x:', skill2: ':pad_y:', skill3: ':pad_b:', dodge: ':pad_rb:', potionHealth: ':pad_lb:', potionMana: ':pad_lt:',
    move: ':pad_ls:', pause: ':pad_menu:', tabL: ':pad_lb:', tabR: ':pad_rb:', confirm: ':pad_a:', interact: ':pad_rt:', inventory: ':pad_view:',
    y: ':pad_y:', back: ':pad_b:', nav: ':pad_dpad:', townPortal: ':pad_dpad_down:', map: ':pad_dpad_up:',
  },
  playstation: {
    attack: ':ps_cross:', skill1: ':ps_square:', skill2: ':ps_triangle:', skill3: ':ps_circle:', dodge: ':ps_r1:', potionHealth: ':ps_l1:', potionMana: ':ps_l2:',
    move: ':pad_ls:', pause: ':ps_options:', tabL: ':ps_l1:', tabR: ':ps_r1:', confirm: ':ps_cross:', interact: ':ps_r2:', inventory: ':ps_share:',
    y: ':ps_triangle:', back: ':ps_circle:', nav: ':pad_dpad:', townPortal: ':pad_dpad_down:', map: ':pad_dpad_up:',
  },
  // Tastatur: Tastenkappen mit Beschriftung
  keyboard: {
    attack: 'Leer', skill1: '1', skill2: '2', skill3: '3', dodge: 'Shift', potionHealth: 'Q', potionMana: 'E',
    move: 'WASD', pause: 'Esc', tabL: 'Q', tabR: 'E', confirm: 'Enter', interact: 'F', inventory: 'I', y: 'V', back: 'Esc',
    nav: 'Pfeile', townPortal: 'T', map: 'M', legend: 'L', zoom: 'Q/E',
  },
};
BUTTON_LABELS.generic = BUTTON_LABELS.xbox;
// Touch: Symbole wie auf den Bildschirm-Tasten (src/ui/TouchControls.js)
BUTTON_LABELS.touch = {
  attack: ':swords:', skill1: '1', skill2: '2', skill3: '3', dodge: ':wind:', potionHealth: ':heart:', potionMana: ':mana:',
  move: ':touch_stick:', pause: ':pause:', tabL: ':arr_left:', tabR: ':arr_right:', confirm: ':touch_tap:', interact: ':hand:', inventory: ':backpack:', y: '…',
  back: ':close:', nav: ':touch_tap:', townPortal: ':portal:', map: ':map:', legend: ':info:', zoom: ':pinch:', skilltree: ':skillpoint:', questlog: ':quest:',
};
for (const set of Object.values(BUTTON_LABELS)) {
  set.skilltree ??= 'K'; set.questlog ??= 'J';
  set.legend ??= set.skill1; set.zoom ??= `${set.tabL}${set.tabR}`;
}

/** Inhalt einer Tastenanzeige: Controller/Touch als Icon, Tastatur als Tastenkappe mit Text */
export function buttonGlyph(label) {
  const ids = [...String(label).matchAll(/:([a-z][a-z0-9_]*):/g)].map((m) => m[1]);
  if (ids.length) return { cls: 'btn btn-ico', html: ids.map((id) => icon(id)).join('') };
  return { cls: `btn btn-key${String(label).length > 2 ? ' wide' : ''}`, html: String(label) };
}

const DEVICE_NAMES = {
  keyboard: ':keyboard: Maus & Tastatur', xbox: ':gamepad: Xbox-Controller',
  playstation: ':gamepad: PlayStation-Controller', generic: ':gamepad: Controller', touch: ':touch_tap: Touch',
};

export class Hud {
  constructor(root) {
    this.root = root;
    root.innerHTML = `
      <div class="vignette"></div>
      <div class="frost-screen"></div>
      <div class="world-labels"></div>
      <div class="hud-device"></div>
      <div class="hud-fps"></div>
      <div class="hud-player"></div>
      <div class="hud-area"></div>
      <div class="hud-quest"></div>
      <div class="boss-bar"><div class="bb-name"></div><div class="bb-track"><div class="bb-lag"></div><div class="bb-fill"></div>
        <div class="bb-pip" style="left:66%"></div><div class="bb-pip" style="left:33%"></div></div>
        <div class="bb-stun" title="Betäubung"><div class="bb-stun-fill"></div></div></div>
      <div class="hud-progress"><div class="pr-track"></div><div class="pr-dot">:compass:</div></div>
      <div class="hud-counter">:mushroom: <span class="defeated">0</span> besiegt</div>
      <div class="hud-gold">:coin: <span class="gold">0</span></div>
      <div class="hud-bagbtn"></div>
      <div class="prompt"></div>
      <div class="hud-points"></div>
      <div class="xp-bar"><div class="xp-fill"></div><div class="xp-text"></div></div>
      <div class="hud-bottom">
        <div class="bar bar-health">
          <div class="cold-meter" title="Kälte"><span class="cm-icon">:st_frozen:</span><div class="cm-track"><div class="cm-fill"></div></div><span class="cm-name"></span></div>
          <div class="bar-icon">:heart:</div>
          <div class="bar-track"><div class="bar-lag"></div><div class="bar-fill"></div><div class="bar-text"></div></div>
        </div>
        <div class="hotbar"></div>
        <div class="bar bar-mana">
          <div class="bar-track"><div class="bar-fill"></div><div class="bar-text"></div></div>
          <div class="bar-icon">:mana:</div>
        </div>
      </div>
      <div class="toast"></div>
      <div class="banner"><div class="b-big"></div><div class="b-small"></div></div>
      <div class="faint"><div>:st_stun: Du bist ohnmächtig geworden …</div><small>Gleich wachst du am letzten Wegstein wieder auf.</small></div>
      <div class="fade"></div>
      <div class="travel-card"><div class="tc-paper"><div class="tc-icon"></div><div class="tc-name"></div>
        <div class="tc-level"></div><div class="tc-line"></div><div class="tc-tip"></div><div class="tc-dots"><i></i><i></i><i></i></div></div></div>`;
    const q = (s) => root.querySelector(s);
    this.el = {
      device: q('.hud-device'), fps: q('.hud-fps'), hotbar: q('.hotbar'),
      hpFill: q('.bar-health .bar-fill'), hpLag: q('.bar-health .bar-lag'), hpText: q('.bar-health .bar-text'),
      mpFill: q('.bar-mana .bar-fill'), mpText: q('.bar-mana .bar-text'),
      hpBar: q('.bar-health'), player: q('.hud-player'),
      gold: q('.gold'), prompt: q('.prompt'), bagBtn: q('.hud-bagbtn'),
      banner: q('.banner'), xpFill: q('.xp-fill'), xpText: q('.xp-text'), points: q('.hud-points'), toast: q('.toast'), faint: q('.faint'), defeated: q('.defeated'),
      area: q('.hud-area'), boss: q('.boss-bar'), bossName: q('.bb-name'), bossFill: q('.bb-fill'), bossLag: q('.bb-lag'), bossStun: q('.bb-stun-fill'), progress: q('.hud-progress'), prDot: q('.pr-dot'), prTrack: q('.pr-track'), quest: q('.hud-quest'), fade: q('.fade'), labels: q('.world-labels'),
    };
    this.frames = 0; this.fpsTime = 0; this.toastTime = 0; this.lag = 1;
    this.device = 'keyboard';
    this.player = null;
  }

  /** Aktionsleiste an die Klasse der Figur anpassen */
  setPlayer(player) {
    this.player = player;
    this.el.player.innerHTML = `${player.def.icon} ${player.name} <small>· ${CLASS_NAMES[player.classId]?.[player.colors?.body || CLASS_LOOK_DEFAULTS[player.classId]?.body] || player.def.name} · Level ${player.level}</small>`;
    this.setDevice(this.device);
  }

  btn(action) {
    const g = buttonGlyph((BUTTON_LABELS[this.device] || BUTTON_LABELS.keyboard)[action] ?? '?');
    return `<span class="${g.cls}" data-a="${action}">${g.html}</span>`;
  }

  setDevice(device) {
    this.device = device;
    // Alle Tastenhinweise, die schon auf dem Bildschirm stehen (offene Menüs, Hinweise), sofort umschreiben
    const set = BUTTON_LABELS[device] || BUTTON_LABELS.keyboard;
    for (const el of document.querySelectorAll('.btn[data-a]')) {
      const l = set[el.dataset.a];
      if (l != null) { const g = buttonGlyph(l); el.className = g.cls; el.innerHTML = g.html; }
    }
    this.el.device.innerHTML = uiText(DEVICE_NAMES[device] || DEVICE_NAMES.generic);
    this.el.bagBtn.innerHTML = `${this.btn('inventory')} :backpack: Rucksack`;
    if (!this.player) return;
    const def = this.player.def;
    // Standardangriff folgt der Waffe (Schwert = Hieb, Bogen = Pfeil, Stab = Zauber)
    const basicIcon = { knight: ':swords:', sorceress: ':sparkle:', ranger: ':cls_ranger:', druid: ':el_nature:' }[this.player.loadout?.basicClass || this.player.classId];
    const slot = (action, icon, label, extra = '') =>
      `<div class="slot" data-a="${action}"><div class="slot-icon">${icon}</div>${this.btn(action)}
        <div class="slot-label">${label}</div>${extra}</div>`;
    const skillSlot = (i) => {
      const id = this.player.skillSlots[i];
      if (!id) return slot(`skill${i + 1}`, ':lock:', 'frei', '<div class="slot-cd"></div><div class="slot-cdtext"></div>')
        .replace('class="slot"', 'class="slot empty-slot"');
      const s = this.player.skill(id);
      return slot(`skill${i + 1}`, s.icon, s.name,
        `<div class="slot-cost">${this.player.manaCost(s)} :mana:</div><div class="slot-cd"></div><div class="slot-cdtext"></div>`);
    };
    this.el.hotbar.innerHTML =
      slot('attack', basicIcon, 'Angriff') + skillSlot(0) + skillSlot(1) + skillSlot(2) +
      slot('dodge', DODGE_ICON, 'Ausweichen', `<div class="dodge-pips">${'<i><b></b></i>'.repeat(PLAYER.dodge.charges)}</div>`) +
      slot('potionHealth', ':potion_life:', 'Leben', '<div class="slot-count" data-c="health"></div>') +
      slot('potionMana', ':jar:', 'Mana', '<div class="slot-count" data-c="mana"></div>');
    this.el.potHealth = this.el.hotbar.querySelector('[data-c="health"]');
    this.el.potMana = this.el.hotbar.querySelector('[data-c="mana"]');
    this.el.dodgeSlot = this.el.hotbar.querySelector('[data-a="dodge"]');
    this.el.dodgePips = [...this.el.hotbar.querySelectorAll('.dodge-pips b')];
    this.el.skillSlots = [1, 2, 3].map((i) => {
      const el = this.el.hotbar.querySelector(`[data-a="skill${i}"]`);
      return { el, cd: el.querySelector('.slot-cd'), txt: el.querySelector('.slot-cdtext') };
    });
  }

  /** Gebietsname oben links */
  setArea(name) { setIconText(this.el.area, name ? `:pin: ${name}` : ''); }

  /**
   * Fortschrittsleiste im Funkelwald (0 = Start, 1 = Boss-Arena), null = ausblenden.
   * Zeigt die Zonen als Symbole und einen Punkt für die eigene Position.
   */
  setProgress(t, track = null) {
    const el = this.el.progress;
    el.classList.toggle('show', t !== null);
    if (t === null) return;
    // track: { key, zones, start, end, boss } – andere Gebiete bringen ihre eigenen Zonen mit (Standard: Funkelwald)
    const T = track || { key: 'forest', zones: FOREST.zones, start: 4, end: FOREST.arena.z, boss: ':spider:' };
    if (this._prKey !== T.key) {
      this._prKey = T.key;
      const total = T.start - T.end;
      this.el.prTrack.innerHTML = T.zones.map((z) => {
        const a = (T.start - Math.min(T.start, z.from)) / total, b = Math.min(1, (T.start - z.to) / total);
        return `<div class="pr-zone" style="left:${a * 100}%;width:${(b - a) * 100}%;${z.bar ? `background:${z.bar}` : ''}"><span>${z.icon}</span></div>`;
      }).join('') + `<div class="pr-boss">${T.boss}</div>`;
    }
    this.el.prDot.style.left = `${t * 100}%`;
  }

  /** Große Lebensleiste des Endbosses oben (null = ausblenden) */
  setBoss(boss) {
    this.el.boss.classList.toggle('show', !!boss);
    this.root.classList.toggle('boss-fight', !!boss); // Aufgabe & Fortschritt ausblenden
    if (!boss) return;
    const f = Math.max(0, boss.health / boss.maxHealth);
    this.el.bossFill.style.width = `${f * 100}%`;
    this._bossLag = this._bossLag > f ? Math.max(f, this._bossLag - 0.004) : f;
    this.el.bossLag.style.width = `${this._bossLag * 100}%`;
    const html = `${boss.C?.icon || ":spider:"} ${boss.name} <small>· ${boss.sub || `Phase ${boss.phase}/3`}</small>`;   // sub: z. B. „Kopfgeld“
    if (this._bossHtml !== html) { this._bossHtml = html; this.el.bossName.innerHTML = html; }
    this.el.boss.classList.toggle('roar', boss.invulnerable > 0 && !boss.isBroken);
    // Betäubungsleiste des Bosses: füllt sich langsam; voll = Boss liegt am Boden (Leiste läuft dann ab)
    const sb = boss.isBroken ? boss.brokenT / boss.brokenMax : (boss.stunBar || 0) / 100;
    this.el.bossStun.style.width = `${sb * 100}%`;
    this.el.boss.classList.toggle('broken', !!boss.isBroken);
  }

  /** Aktuelle Aufgabe (Quest) oben rechts */
  setQuest(html) {
    this.el.quest.innerHTML = html || '';
    this.el.quest.classList.toggle('show', !!html);
  }

  /** Schwarze Überblendung beim Reisen (0 = durchsichtig, 1 = schwarz) */
  setFade(v) { this.el.fade.style.opacity = v; }

  /** Ladebild beim Reisen (Pergament mit Gebietsname und Tipp) */
  showTravelCard({ name, icon, tip, level }) {
    const c = this.root.querySelector('.travel-card');
    setIconText(c.querySelector('.tc-icon'), icon || ':map:');
    c.querySelector('.tc-name').textContent = name || '';
    c.querySelector('.tc-level').textContent = level ? `Empfohlen: Level ${level[0]}–${level[1]}` : '';
    c.querySelector('.tc-tip').innerHTML = tip ? `:hint: ${tip}` : '';
    c.classList.add('show');
  }
  hideTravelCard() { this.root.querySelector('.travel-card').classList.remove('show'); }

  /**
   * Namensschilder über Bewohnern & Portalen.
   * @param list [{ pos: Vector3, height, html }]
   */
  setWorldLabels(list) {
    this.el.labels.innerHTML = '';
    this.worldLabels = list.map((l) => {
      const el = document.createElement('div');
      el.className = 'world-label';
      el.style.display = 'none'; // erst sichtbar, wenn die Position berechnet ist
      el.innerHTML = l.html;
      this.el.labels.appendChild(el);
      return { ...l, el };
    });
  }

  updateWorldLabels(camera, playerPos) {
    if (!this.worldLabels) return;
    const v = this._v || (this._v = camera.position.clone());
    for (const l of this.worldLabels) {
      v.set(l.pos.x, l.height, l.pos.z).project(camera);
      const far = Math.hypot(l.pos.x - playerPos.x, l.pos.z - playerPos.z) > 22;
      if (far || v.z > 1) { l.el.style.display = 'none'; continue; }
      l.el.style.display = '';
      l.el.style.transform = `translate(${UiScale.ndcX(v.x)}px, ${UiScale.ndcY(v.y)}px) translate(-50%, -100%)`;
    }
  }

  /** Kurze Meldung in der Bildschirmmitte */
  toast(text) {
    setIconText(this.el.toast, text);
    this.el.toast.classList.add('show');
    this.toastTime = 1.6;
  }

  /** Hinweis über der Aktionsleiste, z. B. „RT Aufheben: Eisenhelm“ */
  setPrompt(html) {
    if (this._prompt === html) return;
    this._prompt = html;
    this.el.prompt.innerHTML = html || '';
    this.el.prompt.classList.toggle('show', !!html);
  }

  /** Großes Banner in der Bildschirmmitte (Level-Up, neue Fähigkeit) */
  showBanner(big, small, seconds = 2.5) {
    const b = this.el.banner;
    b.querySelector('.b-big').innerHTML = big;
    b.querySelector('.b-small').innerHTML = small;
    b.classList.add('show');
    clearTimeout(this._bannerT);
    this._bannerT = setTimeout(() => b.classList.remove('show'), seconds * 1000);
  }

  /** Roter Rand-Blitz, wenn die Figur getroffen wird */
  /**
   * Kälteanzeige der Frostzinnen (Cold.js): v 0–1, warming = an einer Wärmequelle, name = Kältestufe.
   * v = null blendet sie aus (andere Gebiete).
   */
  setCold(v, warming = false, name = '') {
    const el = this._cold ||= {
      box: this.root.querySelector('.cold-meter'), fill: this.root.querySelector('.cm-fill'),
      name: this.root.querySelector('.cm-name'), icon: this.root.querySelector('.cm-icon'),
      screen: this.root.querySelector('.frost-screen'),
    };
    const show = v != null && (v > 0.005 || warming);
    el.box.classList.toggle('show', show);
    el.box.classList.toggle('warm', !!warming && v > 0.005);
    el.box.classList.toggle('full', v >= 0.999);
    el.screen.style.opacity = v == null ? 0 : (v * v * 0.75).toFixed(3);
    if (!show) return;
    el.fill.style.width = `${(v * 100).toFixed(1)}%`;
    const icon = warming && v > 0.005 ? ':el_fire:' : ':st_frozen:';
    setIconText(el.icon, icon);
    if (el.name.textContent !== name) el.name.textContent = name;
  }

  hurtFlash() {
    this.root.classList.remove('hurt'); void this.root.offsetWidth; this.root.classList.add('hurt');
  }

  /** Debug-Zeile (Draw Calls usw.) neben der FPS-Anzeige; null = aus */
  setDebug(text) { this.debugText = text; }

  update(dt, player, defeated) {
    // Pinselstruktur der Icons nur mit Nachbearbeitung (schwache Grafikstufen: glatte Icons, weniger Rechenlast)
    const fine = !!Quality.g.post;
    if (fine !== this._icoFine) { this._icoFine = fine; setUiIconDetail(fine); }
    const hp = player.health / player.maxHealth;
    const mp = player.mana / player.maxMana;
    this.el.hpFill.style.width = `${hp * 100}%`;
    // Weißer "Nachzieh"-Balken zeigt, wie viel gerade verloren ging
    this.lag = this.lag > hp ? Math.max(hp, this.lag - dt * 0.6) : hp;
    this.el.hpLag.style.width = `${this.lag * 100}%`;
    this.el.hpText.textContent = `${Math.ceil(player.health)} / ${player.maxHealth}`;
    this.el.mpFill.style.width = `${mp * 100}%`;
    this.el.mpText.textContent = `${Math.floor(player.mana)} / ${player.maxMana}`;
    this.el.hpBar.classList.toggle('low', hp < 0.3);
    if (this.el.skillSlots) {
      this.el.potHealth.textContent = player.potions.health;
      this.el.potMana.textContent = player.potions.mana;
      // Ausweich-Ladungen: volle Kugeln, die nächste füllt sich sichtbar
      this.el.dodgePips.forEach((b, i) => {
        const f = i < player.dodgeCharges ? 1 : i === player.dodgeCharges ? player.dodgeCharge : 0;
        b.style.height = `${Math.round(f * 100)}%`;
        b.parentElement.classList.toggle('full', f >= 1);
      });
      this.el.dodgeSlot.classList.toggle('disabled', player.dodgeCharges <= 0);
      // Fähigkeiten: ausgegraut ohne Mana, Abklingzeit als dunkler Balken + Sekunden
      player.skillSlots.forEach((id, i) => {
        if (!id) return;
        const s = player.skill(id), ui = this.el.skillSlots[i], cd = player.cooldown(id);
        const noWeapon = !meetsNeeds(s.needs, player.inventory.equipment);   // falsche Waffe: rot durchgestrichen
        ui.el.classList.toggle('disabled', player.mana < player.manaCost(s) || noWeapon);
        ui.el.classList.toggle('noweapon', noWeapon);
        ui.cd.style.height = `${Math.min(1, cd / s.cooldown) * 100}%`;
        ui.txt.textContent = cd > 0 ? Math.ceil(cd) : '';
      });
    }
    this.el.faint.classList.toggle('show', player.fainted);
    this.el.defeated.textContent = defeated;
    this.el.gold.textContent = player.inventory.gold;
    // Erfahrung
    this.el.xpFill.style.width = `${Math.min(1, player.xp / player.xpNeeded) * 100}%`;
    this.el.xpText.textContent = `Level ${player.level} · ${Math.floor(player.xp)} / ${player.xpNeeded} XP`;
    const pts = player.skillPoints;
    const ptsHtml = pts > 0 ? `:skillpoint: ${pts} Skillpunkt${pts > 1 ? 'e' : ''}! ${this.btn('inventory')} öffnen` : '';
    if (this._pts !== ptsHtml) { this._pts = ptsHtml; this.el.points.innerHTML = ptsHtml; this.el.points.classList.toggle('show', pts > 0); }

    if (this.toastTime > 0) {
      this.toastTime -= dt;
      if (this.toastTime <= 0) this.el.toast.classList.remove('show');
    }
    this.frames++; this.fpsTime += dt;
    if (this.fpsTime >= 0.5) {
      this.el.fps.textContent = `${Math.round(this.frames / this.fpsTime)} FPS${this.debugText ? ' · ' + this.debugText : ''}`;
      this.frames = 0; this.fpsTime = 0;
    }
  }
}
