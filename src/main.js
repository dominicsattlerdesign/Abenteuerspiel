// Einstiegspunkt: erst Blender-Modelle laden (falls vorhanden), dann Spiel erzeugen und starten
import './systems/Storage.js';   // zuerst: alte Speicherdaten („Funkelwald-Abenteuer“) übernehmen
import { BRAND } from './data/brand.js';
import { Game } from './core/Game.js';
import { Models } from './systems/Models.js';
import { Gear } from './systems/Gear.js';

import { UiScale } from './systems/UiScale.js';
import { Mobile } from './systems/Mobile.js';
import { loadUiIcons, watchUiIcons } from './ui/UiIcons.js';

const hud = document.getElementById('hud');
Mobile.blockGestures();
Mobile.tapToStart(document.body, () => {});   // Ton freischalten, auf Touch-Geräten Vollbild
Mobile.registerServiceWorker();
const uiIcons = loadUiIcons();   // gemalter Icon-Satz (public/icons/ui/icons.svg)
watchUiIcons();                  // Icon-Kürzel (:id:) im Text → Icons
UiScale.apply();   // HUD-Größe passend zum Bildschirm (Handy kleiner)
const loading = document.createElement('div');
loading.className = 'loading-screen';
loading.innerHTML = `<img class="loading-crest" src="${BRAND.crest}" alt=""><div class="loading-name">${BRAND.name}</div>
  <div class="loading-text">Lade Kaladronien …</div>`;
hud.appendChild(loading);

// Schriften vorab laden: Karten und Vorschaubilder malen Text in Canvas und brauchen sie sofort
const fonts = document.fonts ? Promise.all(['500 20px Fredoka', '700 20px Fredoka', '400 20px Alegreya', '700 20px Alegreya']
  .map((f) => document.fonts.load(f))).catch(() => {}) : Promise.resolve();

Promise.all([Models.loadAll((done, total) => {
  loading.querySelector('.loading-text').textContent = `Lade Modelle … ${done}/${total}`;
}), Gear.loadAll(), fonts, uiIcons]).then(([n]) => {
  if (n) console.info(`:puzzle: ${n} Blender-Modell(e) geladen: ${Models.list().join(', ')}`);
  loading.remove();
  const game = new Game(document.getElementById('game'), hud);
  game.start();
  Mobile.attach(game);   // Hochformat-Hinweis, Pause + Speichern im Hintergrund
  window.__game = game; // praktisch zum Debuggen in der Browser-Konsole
  if (/[?&]debug/.test(location.search)) import('three').then((T) => { window.THREE = T; });   // Tests (Raycaster …)
});
