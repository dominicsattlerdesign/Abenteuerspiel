import { SKILLS } from '../data/config.js';

/**
 * HUD: Lebens- und Manabalken, Aktionsleiste mit passenden Tastensymbolen,
 * Meldungen, Ohnmachts-Bildschirm, FPS.
 * Die Tastensymbole passen sich automatisch dem erkannten Controller an.
 */
export const BUTTON_LABELS = {
  xbox: {
    attack: ['A', '#3cb44b'], skill1: ['X', '#2f7bff'], skill2: ['Y', '#e0b000'], skill3: ['B', '#e6353b'],
    dodge: ['RB', '#4a4a5a'], potionHealth: ['LB', '#4a4a5a'], potionMana: ['LT', '#4a4a5a'],
    move: ['L', '#4a4a5a'], pause: ['☰', '#4a4a5a'],
  },
  playstation: {
    attack: ['✕', '#5b8cff'], skill1: ['□', '#e86fc4'], skill2: ['△', '#2fbf8f'], skill3: ['○', '#ff5a5a'],
    dodge: ['R1', '#4a4a5a'], potionHealth: ['L1', '#4a4a5a'], potionMana: ['L2', '#4a4a5a'],
    move: ['L', '#4a4a5a'], pause: ['OPT', '#4a4a5a'],
  },
  keyboard: {
    attack: ['Leer', '#4a4a5a'], skill1: ['1', '#4a4a5a'], skill2: ['2', '#4a4a5a'], skill3: ['3', '#4a4a5a'],
    dodge: ['⇧', '#4a4a5a'], potionHealth: ['Q', '#4a4a5a'], potionMana: ['E', '#4a4a5a'],
    move: ['WASD', '#4a4a5a'], pause: ['Esc', '#4a4a5a'],
  },
};
BUTTON_LABELS.generic = BUTTON_LABELS.xbox;

const DEVICE_NAMES = {
  keyboard: '⌨️ Maus & Tastatur', xbox: '🎮 Xbox-Controller',
  playstation: '🎮 PlayStation-Controller', generic: '🎮 Controller',
};

export class Hud {
  constructor(root) {
    this.root = root;
    root.innerHTML = `
      <div class="vignette"></div>
      <div class="hud-device"></div>
      <div class="hud-fps"></div>
      <div class="hud-counter">🍄 <span class="defeated">0</span> besiegt</div>
      <div class="hud-bottom">
        <div class="bar bar-health">
          <div class="bar-icon">❤️</div>
          <div class="bar-track"><div class="bar-lag"></div><div class="bar-fill"></div><div class="bar-text"></div></div>
        </div>
        <div class="hotbar"></div>
        <div class="bar bar-mana">
          <div class="bar-track"><div class="bar-fill"></div><div class="bar-text"></div></div>
          <div class="bar-icon">💧</div>
        </div>
      </div>
      <div class="toast"></div>
      <div class="faint"><div>💫 Du bist ohnmächtig geworden …</div><small>Du wachst gleich am Startpunkt wieder auf.</small></div>`;
    const q = (s) => root.querySelector(s);
    this.el = {
      device: q('.hud-device'), fps: q('.hud-fps'), hotbar: q('.hotbar'),
      hpFill: q('.bar-health .bar-fill'), hpLag: q('.bar-health .bar-lag'), hpText: q('.bar-health .bar-text'),
      mpFill: q('.bar-mana .bar-fill'), mpText: q('.bar-mana .bar-text'),
      hpBar: q('.bar-health'), toast: q('.toast'), faint: q('.faint'), defeated: q('.defeated'),
    };
    this.frames = 0; this.fpsTime = 0; this.toastTime = 0; this.lag = 1;
    this.device = 'keyboard';
  }

  btn(action) {
    const [label, color] = (BUTTON_LABELS[this.device] || BUTTON_LABELS.keyboard)[action];
    return `<span class="btn" style="background:${color}">${label}</span>`;
  }

  setDevice(device) {
    this.device = device;
    this.el.device.textContent = DEVICE_NAMES[device] || DEVICE_NAMES.generic;
    // Aktionsleiste neu aufbauen
    const slot = (action, icon, label, extra = '') =>
      `<div class="slot" data-a="${action}"><div class="slot-icon">${icon}</div>${this.btn(action)}
        <div class="slot-label">${label}</div>${extra}</div>`;
    this.el.hotbar.innerHTML =
      slot('attack', '⚔️', 'Angriff') +
      slot('skill1', '🌀', SKILLS.whirl.name, `<div class="slot-cost">${SKILLS.whirl.manaCost} 💧</div>`) +
      slot('dodge', '💨', 'Rolle') +
      slot('potionHealth', '🧪', 'Leben', '<div class="slot-count" data-c="health"></div>') +
      slot('potionMana', '🫙', 'Mana', '<div class="slot-count" data-c="mana"></div>');
    this.el.potHealth = this.el.hotbar.querySelector('[data-c="health"]');
    this.el.potMana = this.el.hotbar.querySelector('[data-c="mana"]');
    this.el.whirlSlot = this.el.hotbar.querySelector('[data-a="skill1"]');
  }

  /** Kurze Meldung in der Bildschirmmitte */
  toast(text) {
    this.el.toast.textContent = text;
    this.el.toast.classList.add('show');
    this.toastTime = 1.6;
  }

  /** Roter Rand-Blitz, wenn die Figur getroffen wird */
  hurtFlash() {
    this.root.classList.remove('hurt'); void this.root.offsetWidth; this.root.classList.add('hurt');
  }

  update(dt, player, defeated) {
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
    this.el.potHealth.textContent = player.potions.health;
    this.el.potMana.textContent = player.potions.mana;
    this.el.whirlSlot.classList.toggle('disabled', player.mana < SKILLS.whirl.manaCost);
    this.el.faint.classList.toggle('show', player.fainted);
    this.el.defeated.textContent = defeated;

    if (this.toastTime > 0) {
      this.toastTime -= dt;
      if (this.toastTime <= 0) this.el.toast.classList.remove('show');
    }
    this.frames++; this.fpsTime += dt;
    if (this.fpsTime >= 0.5) {
      this.el.fps.textContent = `${Math.round(this.frames / this.fpsTime)} FPS`;
      this.frames = 0; this.fpsTime = 0;
    }
  }
}
