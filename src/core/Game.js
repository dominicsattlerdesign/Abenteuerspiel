import * as THREE from 'three';
import { Input } from './Input.js';
import { CameraRig } from './CameraRig.js';
import { World } from '../systems/World.js';
import { Player } from '../entities/Player.js';
import { EnemyManager } from '../systems/EnemyManager.js';
import { Effects } from '../systems/Effects.js';
import { Hud } from '../ui/Hud.js';
import { PLAYER, FAINT } from '../data/config.js';

/**
 * Hauptklasse: Renderer, Szene, Spielschleife.
 * Spätere Phasen hängen hier weitere Systeme ein (Loot, Dorf …).
 */
export class Game {
  constructor(container, hudRoot) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    // Pixeldichte begrenzen -> stabile 60 FPS auch auf Laptops mit hochauflösendem Display
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // Filmischer Farbverlauf: satte Farben, weichere Lichter
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.rig = new CameraRig();
    this.input = new Input(this.renderer.domElement);
    this.world = new World(this.scene);
    this.player = new Player(this.scene);
    this.hud = new Hud(hudRoot);
    this.effects = new Effects(this.scene, this.rig.camera, hudRoot);
    this.enemies = new EnemyManager(this.scene, this.world, this.effects);
    this.hud.setDevice(this.input.device);
    this.input.onDeviceChange = (d) => this.hud.setDevice(d);

    this.rig.snapTo(this.player.position);
    this.clock = new THREE.Clock();
    this.time = 0;
    this.faintTimer = 0;
    this.shake = 0;

    addEventListener('resize', () => {
      this.rig.resize();
      this.renderer.setSize(innerWidth, innerHeight);
    });
  }

  start() {
    this.renderer.setAnimationLoop(() => this.tick());
  }

  tick() {
    const dt = Math.min(this.clock.getDelta(), 0.05); // große Sprünge (Tab-Wechsel) abfangen
    this.time += dt;
    const p = this.player;
    this.input.update();

    // Auto-Zielerkennung: nächster Gegner in Reichweite
    const target = this.enemies.nearest(p.position, PLAYER.autoTargetRange);
    p.update(dt, this.input, target, this.world);

    // Treffer der Figur an die Gegner weitergeben
    for (const hit of p.pendingHits) {
      const n = this.enemies.applyHit(p, hit);
      if (n > 0) { this.input.rumble(0.35, 90); this.shake = Math.max(this.shake, 0.08); }
    }
    p.pendingHits.length = 0;
    this._handlePlayerEvents();

    this.enemies.update(dt, p, this.rig.camera, (dmg) => {
      const taken = p.takeDamage(dmg);
      if (taken > 0) {
        this.effects.number(p.position, `-${taken}`, 'hurt');
        this.hud.hurtFlash();
        this.input.rumble(0.8, 200);
        this.shake = 0.25;
      }
    });

    this._updateFaint(dt);
    this.world.update(dt, this.time);
    this.world.followTarget(p.position);
    this.world.updateFading(dt, p.position);
    this.rig.update(dt, p.position);
    // Kleines Kamerawackeln bei Treffern
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt);
      const s = this.shake * 0.6;
      this.rig.camera.position.x += (Math.random() - 0.5) * s;
      this.rig.camera.position.y += (Math.random() - 0.5) * s;
    }
    this.effects.update(dt);
    this.hud.update(dt, p, this.enemies.defeated);
    this.renderer.render(this.scene, this.rig.camera);
  }

  _handlePlayerEvents() {
    const p = this.player;
    for (const ev of p.events) {
      if (ev.type === 'drink') {
        const heal = ev.kind === 'health';
        this.effects.sparkleUp(p.position, heal ? 0x7dff8a : 0x6fb8ff);
        this.effects.number(p.position, `+${ev.amount}`, heal ? 'heal' : 'mana');
      } else if (ev.type === 'noMana') this.hud.toast('Nicht genug Mana! 💧');
      else if (ev.type === 'noPotion') this.hud.toast(ev.kind === 'health' ? 'Keine Lebenstränke mehr!' : 'Keine Manatränke mehr!');
      else if (ev.type === 'full') this.hud.toast(ev.kind === 'health' ? 'Leben ist schon voll ❤️' : 'Mana ist schon voll 💧');
    }
    p.events.length = 0;
  }

  /** Bei 0 Leben: kurz ohnmächtig umkippen, dann am Startpunkt aufwachen */
  _updateFaint(dt) {
    const p = this.player;
    if (!p.fainted) { this.faintTimer = 0; return; }
    if (this.faintTimer === 0) this.input.rumble(1, 400);
    this.faintTimer += dt;
    p.mesh.rotation.z = Math.min(Math.PI / 2, this.faintTimer * 4); // umkippen
    if (this.faintTimer >= FAINT.duration) {
      p.wakeUp();
      this.rig.snapTo(p.position);
      this.effects.sparkleUp(p.position, 0xfff3b0);
      this.hud.toast('Ausgeschlafen! Weiter geht’s ✨');
    }
  }
}
