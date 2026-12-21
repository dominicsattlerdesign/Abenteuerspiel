// Einstiegspunkt: erst Blender-Modelle laden (falls vorhanden), dann Spiel erzeugen und starten
import { Game } from './core/Game.js';
import { Models } from './systems/Models.js';
import { Gear } from './systems/Gear.js';

import { UiScale } from './systems/UiScale.js';

const hud = document.getElementById('hud');
UiScale.apply();   // HUD-Größe passend zum Bildschirm (Handy kleiner)
const loading = document.createElement('div');
loading.className = 'loading-screen';
loading.innerHTML = '<div>✨🌲✨</div><div class="loading-text">Lade Funkelwald …</div>';
hud.appendChild(loading);

// Schriften vorab laden: Karten und Vorschaubilder malen Text in Canvas und brauchen sie sofort
const fonts = document.fonts ? Promise.all(['500 20px Fredoka', '700 20px Fredoka', '400 20px Alegreya', '700 20px Alegreya']
  .map((f) => document.fonts.load(f))).catch(() => {}) : Promise.resolve();

Promise.all([Models.loadAll((done, total) => {
  loading.querySelector('.loading-text').textContent = `Lade Modelle … ${done}/${total}`;
}), Gear.loadAll(), fonts]).then(([n]) => {
  if (n) console.info(`🧩 ${n} Blender-Modell(e) geladen: ${Models.list().join(', ')}`);
  loading.remove();
  const game = new Game(document.getElementById('game'), hud);
  game.start();
  window.__game = game; // praktisch zum Debuggen in der Browser-Konsole
});
