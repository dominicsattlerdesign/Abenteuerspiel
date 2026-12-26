import * as THREE from 'three';
import { AREAS } from '../data/areas.js';
import { Models } from '../systems/Models.js';
import { CLASSES, PALETTES } from '../data/classes.js';
import { CLASS_LOOK_DEFAULTS } from '../data/heroes.js';
import { registerArea } from '../systems/AreaLoader.js';
import { ANIMALS } from '../data/animals.js';
import { createAnimal } from '../systems/Animals.js';
import galerie from '../areas/galerie/index.js';

/**
 * TIER-GALERIE (Aufruf: ?galerie=tiere)
 *
 * Alle Umgebungstiere aus src/data/animals.js, mit der Spielfigur als Größenvergleich.
 * Ansichten: Reihe (alle Tiere des Gebiets, in dem das gewählte lebt), Nahaufnahme ¾ von vorne, Seite (für Gangarten).
 * Vögel schweben beim Fliegen/Gleiten in der Luft.
 *
 * Steuerung: ←/→ Tier · ↑/↓ Animation · Q/E (LB/RB) Ansicht · A/Enter Pause · Esc (B) zurück ins Spiel
 * In der Browser-Konsole: __tiere.show('hirsch', 'run', 'seite'), __tiere.freeze(0.3) (Bild bei 30 % der Animation)
 */
export const TIER_ANSICHTEN = ['reihe', 'nah', 'seite', 'kopf'];
const ANSICHT_NAME = { reihe: 'Alle Tiere des Gebiets', nah: 'Nahaufnahme ¾', seite: 'Seite' };
const AIR = ['fly', 'glide', 'takeoff'];   // in der Luft zeigen
const AIR_Y = 1.3;
const GAP = 1.2;      // Abstand zwischen den Tieren (m)

export class AnimalGallery {
  constructor(game) {
    this.game = game;
    this.ids = Object.keys(ANIMALS);
    this.index = 0;
    this.anim = 'idle';
    this.view = 'reihe';
    this.paused = false;
    this.clean = /[?&]clean/.test(location.search);
    this.items = [];
    this.ready = Promise.all(this.ids.map((id) => Models.load(ANIMALS[id].model))).then(() => this._start());
    window.__tiere = this;
  }

  _start() {
    const g = this.game;
    const area = galerie();
    area.scene.name = 'Tier-Galerie';
    AREAS.galerie = { ...area.scene, id: 'galerie' };
    registerArea('galerie', area);
    g.state = 'gallery';
    g.hud.root.style.visibility = 'hidden';
    const dc = CLASSES.knight.defaultColors;
    g.player.setup('knight', { skin: PALETTES.skin[dc.skin], hair: PALETTES.hair[dc.hair], cloth: PALETTES.cloth[dc.cloth],
      ...CLASS_LOOK_DEFAULTS.knight }, 'Maßstab');
    g._buildArea('galerie', { x: 0, z: 0 });
    g.gallery = this;
    // Tiere in einer Reihe (Seite zur Kamera), Spielfigur links
    let x = 0;
    for (const id of this.ids) {
      const c = createAnimal(id);
      if (!c) continue;
      const box = new THREE.Box3().setFromObject(c.object);
      const len = box.max.z - box.min.z, wid = box.max.x - box.min.x;
      g.scene.add(c.object);
      this.items.push({ id, c, len, wid, h: box.max.y, x: 0 });
    }
    // Reihe je Gebiet: Tiere quer (Kopf nach links), Abstand nach Körperlänge
    this.widths = {};
    for (const it of this.items) {
      const area = ANIMALS[it.id].area;
      x = this.widths[area] || 0;
      x += it.len / 2; it.x = x; x += it.len / 2 + GAP;
      this.widths[area] = x;
    }
    this.ui = document.createElement('div');
    this.ui.style.cssText = 'position:fixed;left:16px;top:16px;z-index:50;padding:10px 14px;border-radius:10px;'
      + 'background:rgba(40,32,24,.82);color:#f0e6d2;font:14px/1.45 system-ui,sans-serif;max-width:380px;pointer-events:none';
    this.ui.hidden = this.clean;
    document.body.appendChild(this.ui);
    this.show(this.ids[0], 'idle', 'reihe');
  }

  get item() { return this.items[this.index]; }

  /** Tier, Animation und Ansicht wählen */
  show(id = this.item.id, anim = this.anim, view = this.view) {
    this.index = Math.max(0, this.items.findIndex((it) => it.id === id));
    if (!ANIMALS[id]?.anims.includes(anim)) anim = 'idle';
    this.anim = anim; this.view = view;
    const g = this.game, p = g.player, cam = g.rig.camera, area = ANIMALS[this.item.id].area;
    this.width = this.widths[area];
    for (const it of this.items) {
      const vis = view === 'reihe' ? ANIMALS[it.id].area === area : it === this.item;
      it.c.object.visible = vis;
      it.c.object.position.set(view === 'reihe' ? it.x : 0, it === this.item && AIR.includes(anim) ? AIR_Y : 0, 0);
      it.c.object.rotation.y = -Math.PI / 2;          // Kopf nach −X (links im Bild)
      it.c.anim?.play(view === 'reihe' && it !== this.item ? 'idle' : anim, false, true, 0);
    }
    const it = this.item, yo = it.c.object.position.y;
    // Spielfigur zum Größenvergleich links neben der Reihe
    p.position.set(view === 'reihe' ? -0.9 : -it.len / 2 - 1.3, 0, 0.3);
    p.mesh.visible = view !== 'nah';
    p.facing = 0.4; p.mesh.position.copy(p.position); p.mesh.rotation.y = p.facing;
    p.parts.anim?.play('idle');
    cam.near = 0.05; cam.updateProjectionMatrix();
    g.rig.update = () => {};                          // Kamera bleibt, wo die Galerie sie hinstellt
    if (view === 'reihe') {
      const cx = (this.width - 0.9) / 2 - 0.4, w = this.width + 1.8;
      cam.fov = 35; cam.updateProjectionMatrix();
      cam.position.set(cx, 1.6 + w * 0.25, w * 1.25 + 1);
      cam.lookAt(cx, 0.75, 0);
    } else if (view === 'nah') {
      cam.fov = 30; cam.updateProjectionMatrix();
      const d = it.len * 1.5 + 1.4;
      cam.position.set(-d * 0.7, it.h * 0.75 + yo, d * 0.75);
      cam.lookAt(-it.len * 0.12, it.h * 0.52 + yo, 0);
    } else if (view === 'kopf') {
      // Kopf-Nahaufnahme: schräg von vorne auf den Kopfknochen
      let head = null;
      it.c.object.updateMatrixWorld(true);
      it.c.object.traverse((o) => { if (!head && o.isBone && /head/i.test(o.name)) head = o; });
      const h = head ? head.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(0, it.h * 0.8, 0);
      const r = Math.max(0.35, it.h * 0.42);
      cam.fov = 30; cam.updateProjectionMatrix();
      cam.position.set(h.x - r * 1.5, h.y + r * 0.35, h.z + r * 2.2);
      cam.lookAt(h.x - r * 0.1, h.y, h.z);
    } else {
      cam.fov = 35; cam.updateProjectionMatrix();
      const d = Math.max(4.2, it.len * 3.4);
      cam.position.set(-0.5, it.h * 0.55 + yo * 0.6, d);
      cam.lookAt(-0.5, it.h * 0.45 + yo * 0.8, 0);
    }
    g.world.followTarget?.(new THREE.Vector3(0, 0, 0));
    this._label();
  }

  /** Animation bei Anteil t (0..1) anhalten – für Standbilder */
  freeze(t) {
    for (const it of this.items) {
      const a = it.c.anim;
      if (!a) continue;
      const d = a.duration(it === this.item || this.view === 'reihe' ? this.anim : 'idle') || 1;
      a.update(0.5);   // Überblendung abschließen
      a.setTime(d * t);
      a.update(0);
    }
    this.game.player.parts.anim?.update(1);   // Spielfigur in Ruhehaltung (nicht T-Pose)
    this.paused = true;
  }

  _label() {
    const it = this.item, A = ANIMALS[it.id];
    this.ui.innerHTML = `<b style="font-size:17px">${A.name}</b> · ${this.anim}<br>Ansicht: ${ANSICHT_NAME[this.view]}<br>
      <span style="opacity:.7">←/→ Tier · ↑/↓ Animation · Q/E Ansicht · A/Enter Pause · Esc zurück</span>`;
  }

  update(dt) {
    if (!this.items.length) return;
    const I = this.game.input, A = ANIMALS[this.item.id];
    if (I.pressed('left') || I.pressed('right')) {
      const k = (this.index + (I.pressed('right') ? 1 : -1) + this.items.length) % this.items.length;
      this.show(this.items[k].id, this.anim);
    } else if (I.pressed('up') || I.pressed('down')) {
      const k = (A.anims.indexOf(this.anim) + (I.pressed('down') ? 1 : -1) + A.anims.length) % A.anims.length;
      this.show(this.item.id, A.anims[k]);
    } else if (I.pressed('tabL') || I.pressed('tabR')) {
      const k = (TIER_ANSICHTEN.indexOf(this.view) + (I.pressed('tabR') ? 1 : -1) + 3) % 3;
      this.show(this.item.id, this.anim, TIER_ANSICHTEN[k]);
    } else if (I.pressed('back')) {
      location.search = '';
      return;
    }
    if (I.pressed('confirm')) this.paused = !this.paused;
    if (this.paused) return;
    for (const it of this.items) it.c.anim?.update(dt);
    this.game.player.parts.anim?.update(dt);
  }
}
