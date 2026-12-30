import { MOBILE } from '../data/touch.js';
import { BRAND } from '../data/brand.js';

/**
 * Handy & Tablet (Teil C6):
 *  - „Zum Starten tippen“: schaltet den Ton frei und holt auf Touch-Geräten Vollbild + Querformat
 *  - Hochformat-Hinweis „Bitte Gerät drehen“ (Spiel pausiert solange)
 *  - App in den Hintergrund (anderer Tab, Anruf, Home-Taste): Pause + Speichern
 *  - Browser-Gesten aus: Zwei-Finger-Zoom (iOS), Doppeltipp-Zoom, Kontextmenü beim langen Drücken
 *  - als App installierbar (PWA): Manifest + Service Worker (nur im fertigen Build)
 * Schalter in src/data/touch.js → MOBILE.
 */
/** PC-Version (Electron, electron/preload.cjs): eigenes Fenster, Beenden, Vollbild über das Programm */
export const DESKTOP = typeof window !== 'undefined' && !!window.kaladronienDesktop?.desktop;
const DESKTOP_FS = { on: true };
if (DESKTOP) window.kaladronienDesktop.fullscreen().then((v) => { DESKTOP_FS.on = v; });
addEventListener?.('resize', () => { if (DESKTOP) window.kaladronienDesktop.fullscreen().then((v) => { DESKTOP_FS.on = v; }); });

export const isTouchDevice = () => matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;

export const Mobile = {
  /** Browser-Gesten abschalten – so früh wie möglich aufrufen */
  blockGestures() {
    const stop = (e) => e.preventDefault();
    // iOS Safari: Zwei-Finger-Zoom trotz user-scalable=no
    for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, stop, { passive: false });
    document.addEventListener('dblclick', stop, { passive: false });
    document.addEventListener('contextmenu', (e) => { if (!e.target.closest?.('input, textarea')) e.preventDefault(); });
    // mehr als ein Finger außerhalb unserer Steuerung: kein Seiten-Zoom
    document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 && !e.target.closest?.('.tree-area, canvas')) e.preventDefault(); },
      { passive: false });
  },

  /**
   * „Zum Starten tippen“ zeigen und auf das erste Tippen/Klicken/Tastendrücken warten.
   * Browser spielen Ton erst nach einer Berührung ab; Vollbild geht auch nur dann.
   */
  tapToStart(root, onStart) {
    // automatische Tests: ohne Zwischenbildschirm (außer ?start=frage)
    if (navigator.webdriver && !/[?&]start=frage/.test(location.search)) { onStart(); return; }
    const touch = isTouchDevice();
    const el = document.createElement('div');
    el.className = 'tap-start';
    el.innerHTML = `<div class="ts-box"><img class="ts-logo" src="${BRAND.logo}" alt="${BRAND.name}">
      <div class="ts-go">${touch ? ':touch_tap: Zum Starten tippen' : ':touch_tap: Zum Starten klicken oder eine Taste drücken'}</div>
      <div class="ts-small">:sound: Mit Ton spielen macht mehr Spaß</div></div>`;
    root.appendChild(el);
    let done = false;
    const go = (e) => {
      if (done) return;
      done = true;
      e?.preventDefault?.(); e?.stopPropagation?.();   // dieser Druck soll im Titelmenü nichts auswählen
      if (touch || e?.pointerType === 'touch') this.enterFullscreen();
      el.classList.add('out');
      setTimeout(() => el.remove(), 400);
      removeEventListener('keydown', go, true);
      onStart();
    };
    el.addEventListener('pointerup', go);
    addEventListener('keydown', go, true);
    // Controller: irgendeine Taste startet auch
    const poll = () => {
      if (done) return;
      for (const p of navigator.getGamepads?.() || []) if (p?.buttons.some((b) => b.pressed)) { go(); return; }
      requestAnimationFrame(poll);
    };
    poll();
  },

  /** Vollbild + Querformat (wo der Browser es erlaubt; iPhone-Safari kann kein Vollbild) */
  enterFullscreen() {
    if (!MOBILE.fullscreenOnStart) return;
    const d = document.documentElement;
    const req = d.requestFullscreen || d.webkitRequestFullscreen;
    if (req && !document.fullscreenElement) {
      try {
        const p = req.call(d, { navigationUI: 'hide' });
        p?.then?.(() => this.lockLandscape()).catch?.(() => {});
      } catch { /* nicht erlaubt */ }
    } else this.lockLandscape();
  },

  lockLandscape() {
    if (MOBILE.lockLandscape) screen.orientation?.lock?.('landscape').catch(() => {});
  },

  get isFullscreen() {
    if (DESKTOP) return DESKTOP_FS.on;
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
  },

  toggleFullscreen() {
    if (DESKTOP) {   // PC-Version (Electron): ganzes Fenster in den Vollbildmodus
      window.kaladronienDesktop.fullscreen(!DESKTOP_FS.on).then((v) => { DESKTOP_FS.on = v; });
      return;
    }
    if (this.isFullscreen) (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)?.catch?.(() => {});
    else this.enterFullscreen();
  },

  /** Hochformat-Hinweis, Hintergrund-Pause und Speichern an das Spiel hängen */
  attach(game) {
    // --- Hochformat ---
    const hint = document.createElement('div');
    hint.className = 'rotate-hint';
    hint.innerHTML = `<div class="rh-phone">:mobile:</div><div class="rh-title">Bitte Gerät drehen</div>
      <div class="rh-text">Das Abenteuer spielt im Querformat.</div>`;
    document.body.appendChild(hint);
    const check = () => {
      const portrait = innerHeight > innerWidth * 1.05;
      const show = MOBILE.rotateHint && portrait && (isTouchDevice() || game.input.mode === 'touch');
      hint.classList.toggle('show', show);
      document.body.dataset.portrait = show ? '1' : '';
      if (show && game.state === 'play') game._openPause();
    };
    addEventListener('resize', check);
    screen.orientation?.addEventListener?.('change', check);
    check();

    // --- Hintergrund: pausieren + speichern ---
    const away = () => {
      if (!MOBILE.pauseInBackground) return;
      game.input.touch?.clear();               // kein „hängender“ Finger nach der Rückkehr
      if (game.player && !game.player.fainted && game.state === 'play') game._openPause();
      if (game.player) game._save(false);
    };
    document.addEventListener('visibilitychange', () => { if (document.hidden) away(); });
    addEventListener('pagehide', away);
  },

  /** Als App installierbar: Service Worker nur im fertigen Build (stört sonst das Neuladen beim Entwickeln) */
  registerServiceWorker() {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    if (!/^https:|^http:\/\/localhost/.test(location.href)) return;
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => { /* z. B. in einem iframe ohne Erlaubnis */ });
  },
};
