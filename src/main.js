// Einstiegspunkt: Spiel erzeugen und starten
import { Game } from './core/Game.js';

const game = new Game(document.getElementById('game'), document.getElementById('hud'));
game.start();
window.__game = game; // praktisch zum Debuggen in der Browser-Konsole
