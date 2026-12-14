import * as THREE from 'three';
import { Input } from './Input.js';
import { CameraRig } from './CameraRig.js';
import { World } from '../systems/World.js';
import { Player } from '../entities/Player.js';
import { EnemyManager } from '../systems/EnemyManager.js';
import { Effects } from '../systems/Effects.js';
import { Projectiles } from '../systems/Projectiles.js';
import { Companions } from '../entities/Companion.js';
import { executeSkill } from '../systems/Skills.js';
import { Hud } from '../ui/Hud.js';
import { CharacterCreation } from '../ui/CharacterCreation.js';
import { InventoryScreen } from '../ui/InventoryScreen.js';
import { SkillTreeScreen } from '../ui/SkillTreeScreen.js';
import { SkillObjects } from '../systems/SkillObjects.js';
import { Audio } from '../systems/Audio.js';
import { LEVELS } from '../data/progression.js';
import { Loot } from '../systems/Loot.js';
import { RARITIES } from '../data/items.js';
import { FAINT } from '../data/config.js';

/**
 * Hauptklasse: Renderer, Szene, Spielschleife.
 * Zustände: 'create' (Charaktererstellung) -> 'play'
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
    this.projectiles = new Projectiles(this.scene, this);
    this.companions = new Companions(this.scene, this);
    this.skillObjects = new SkillObjects(this.scene, this);
    this.audio = new Audio();
    this.loot = new Loot(this.scene, this, hudRoot);
    this.enemies.onDefeat = (e) => this._enemyDefeated(e);
    const closeMenu = () => { this.state = 'play'; this.hud.root.classList.remove('hidden-hud'); };
    this.inventoryScreen = new InventoryScreen(hudRoot, this.input, this.hud, {
      onChange: () => this._equipmentChanged(),
      onDrop: (item) => this.loot.dropItem(item, this.player.position),
      onClose: closeMenu,
      onTab: () => this._openMenu('skills'),
    });
    this.skillTreeScreen = new SkillTreeScreen(hudRoot, this.input, this.hud, {
      onChange: () => this._equipmentChanged(),
      onClose: closeMenu,
      onTab: () => this._openMenu('inventory'),
      sound: (n) => this.audio.play(n),
    });
    this.input.onDeviceChange = (d) => { this.hud.setDevice(d); this._updateCreationHint(); };

    this.clock = new THREE.Clock();
    this.time = 0;
    this.faintTimer = 0;
    this.shake = 0;

    this._startCreation(hudRoot);

    addEventListener('resize', () => {
      this.rig.resize();
      this.renderer.setSize(innerWidth, innerHeight);
    });
  }

  _startCreation(hudRoot) {
    this.state = 'create';
    this.hud.root.classList.add('hidden-hud');
    this.creation = new CharacterCreation(hudRoot, this.input, {
      onChange: (c) => this.player.setup(c.classId, c.colors, c.name),
      onDone: (c) => {
        this.player.setup(c.classId, c.colors, c.name);
        this.creation = null;
        this.state = 'play';
        this.hud.root.classList.remove('hidden-hud');
        this.hud.setPlayer(this.player);
        this.rig.snapTo(this.player.position);
        this.effects.puff(this.player.position, [0xffe14d, 0xffffff, 0xff9ad0]);
        this.hud.toast(`Willkommen im Funkelwald, ${this.player.name}! ✨`);
      },
    });
    this.hud.setDevice(this.input.device);
    this._updateCreationHint();
  }

  _updateCreationHint() {
    if (!this.creation) return;
    const h = this.hud;
    this.creation.setHint(`<span>${h.btn('nav')} Auswählen</span><span>${h.btn('confirm')} Bestätigen</span>
      <span>${h.btn('back')} Löschen</span>`);
  }

  start() {
    this.renderer.setAnimationLoop(() => this.tick());
  }

  tick() {
    const dt = Math.min(this.clock.getDelta(), 0.05); // große Sprünge (Tab-Wechsel) abfangen
    this.time += dt;
    this.input.update();
    if (this.state === 'create') this._tickCreation(dt);
    else if (this.state === 'inventory') this.inventoryScreen.update(dt); // Spiel pausiert
    else if (this.state === 'skills') this.skillTreeScreen.update(dt);
    else this._tickPlay(dt);
    this.world.update(dt, this.time);
    this.effects.update(dt);
    this.renderer.render(this.scene, this.rig.camera);
  }

  /** Vorschau: Kamera nah an der Figur, Figur dreht sich langsam */
  _tickCreation(dt) {
    this.creation.update(dt);
    const p = this.player;
    p.mesh.rotation.y = Math.sin(this.time * 0.6) * 0.6;
    p.parts.body.position.y = Math.abs(Math.sin(this.time * 2)) * 0.05;
    const cam = this.rig.camera;
    // Figur rechts im Bild, links ist Platz für das Menü
    cam.position.set(p.position.x - 1.9, 2.3, p.position.z + 6.4);
    cam.lookAt(p.position.x - 2.3, 0.75, p.position.z);
    this.world.followTarget(p.position);
    this.hud.update(dt, p, 0);
  }

  _tickPlay(dt) {
    const p = this.player;

    // Menüs öffnen (Spiel pausiert währenddessen). Mit Skillpunkten öffnet
    // Select direkt den Skilltree, sonst das Inventar. LB/RB wechselt den Reiter.
    if (!p.fainted && (this.input.pressed('inventory') || this.input.pressed('skilltree'))) {
      const tree = this.input.pressed('skilltree') || p.skillPoints > 0;
      this._openMenu(tree ? 'skills' : 'inventory');
      return;
    }

    // Auto-Zielerkennung: nächster Gegner in Reichweite der Klasse
    const target = this.enemies.nearest(p.position, p.stats.autoTargetRange);
    p.update(dt, this.input, target, this.world);

    // Angriffe/Fähigkeiten wirken lassen
    this.enemies.hits = 0;
    for (const cast of p.pendingCasts) executeSkill(this, cast.def);
    p.pendingCasts.length = 0;
    this._handlePlayerEvents();

    this.projectiles.update(dt);
    this.companions.update(dt);
    this.skillObjects.update(dt, this.time);
    this.enemies.update(dt, p, this.rig.camera, (dmg) => {
      const taken = p.takeDamage(dmg);
      if (taken > 0) {
        this.audio.play('hurt');
        this.effects.number(p.position, `-${taken}`, 'hurt');
        this.hud.hurtFlash();
        this.input.rumble(0.8, 200);
        this.shake = 0.25;
      }
    });
    if (this.enemies.hits > 0) { this.input.rumble(0.35, 90); this.shake = Math.max(this.shake, 0.08); this.audio.play('hit'); }

    // Beute: aufsammeln, Truhen, Hinweis „RT Aufheben“
    this.loot.update(dt, this.time, this.rig.camera);
    this._updateInteraction();

    this._updateFaint(dt);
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
    this.hud.update(dt, p, this.enemies.defeated);
  }

  _openMenu(which) {
    this.inventoryScreen.isOpen && (this.inventoryScreen.el.style.display = 'none', this.inventoryScreen.isOpen = false);
    this.skillTreeScreen.isOpen && (this.skillTreeScreen.el.style.display = 'none', this.skillTreeScreen.isOpen = false);
    this.state = which;
    this.hud.root.classList.add('hidden-hud');
    this.hud.setPrompt(null);
    if (which === 'inventory') this.inventoryScreen.open(this.player);
    else this.skillTreeScreen.open(this.player);
    this.audio.play('click');
  }

  /** Gegner besiegt: Beute, Erfahrung, vielleicht Level-Up */
  _enemyDefeated(e) {
    this.audio.play('poof');
    this.loot.enemyDrop(e.position, e.level);
    const p = this.player;
    const xp = Math.round(e.def.xp * (1 + LEVELS.enemyXpPerLevel * (e.level - 1)));
    this.effects.number(e.position, `+${xp} XP`, 'xp');
    const ups = p.gainXp(xp);
    if (ups > 0) this._levelUp();
  }

  _levelUp() {
    const p = this.player;
    this.effects.levelUp(p.position);
    this.audio.play('levelUp');
    this.input.rumble(0.6, 400);
    this.hud.showBanner(`⭐ Level ${p.level}! ⭐`,
      `+1 Skillpunkt – drücke ${this.hud.btn('inventory')} für den Skilltree`, 3.2);
    this.hud.setPlayer(p);
  }

  _updateInteraction() {
    const f = this.loot.focus, h = this.hud;
    if (!f || this.player.fainted) { h.setPrompt(null); return; }
    if (f.type === 'chest') h.setPrompt(`${h.btn('interact')} Öffnen: ${f.chest.def.name}`);
    else {
      const it = f.drop.item;
      h.setPrompt(`${h.btn('interact')} Aufheben: <span style="color:${RARITIES[it.rarity].color}">${it.name}</span>`);
    }
    if (this.input.pressed('interact')) {
      const res = this.loot.interact();
      if (res?.msg) h.toast(res.msg);
      if (res?.msg && !res.full) this.audio.play('chest');
      if (res?.item) {
        this.audio.play('pickup');
        this.effects.number(this.player.position, `+ ${res.item.name}`, 'info');
        if (res.item.rarity === 'legendary') { h.toast('Legendär! 🌟'); this.input.rumble(0.6, 300); }
      }
    }
  }

  /** Ausrüstung geändert: Werte neu berechnen, Modell & HUD aktualisieren */
  _equipmentChanged() {
    this.player.recalcStats();
    this.player.refreshModel();
    this.hud.setPlayer(this.player);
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
    if (this.faintTimer === 0) { this.input.rumble(1, 400); this.companions.clear(); this.skillObjects.clear(); }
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
