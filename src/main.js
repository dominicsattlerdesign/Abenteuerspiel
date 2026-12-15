// Einstiegspunkt: erst Blender-Modelle laden (falls vorhanden), dann Spiel erzeugen und starten
import { Game } from './core/Game.js';
import { Models } from './systems/Models.js';
import { Gear } from './systems/Gear.js';

const hud = document.getElementById('hud');
const loading = document.createElement('div');
loading.className = 'loading-screen';
loading.innerHTML = '<div>✨🌲✨</div><div class="loading-text">Lade Funkelwald …</div>';
hud.appendChild(loading);

Promise.all([Models.loadAll((done, total) => {
  loading.querySelector('.loading-text').textContent = `Lade Modelle … ${done}/${total}`;
}), Gear.loadAll()]).then(([n]) => {
  if (n) console.info(`🧩 ${n} Blender-Modell(e) geladen: ${Models.list().join(', ')}`);
  loading.remove();
  const game = new Game(document.getElementById('game'), hud);
  game.start();
  window.__game = game; // praktisch zum Debuggen in der Browser-Konsole
});
