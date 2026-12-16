import * as THREE from 'three';
import { ToonMaterial, addOutline, FACE_PUSH } from '../systems/Materials.js';
import { OUTLINE } from '../data/palette.js';
import { lerpAngle } from './Player.js';
import { TIERS, LEVEL_SCALING } from '../data/enemies.js';
import { SPAWNS } from '../data/spawns.js';
import { Models } from '../systems/Models.js';
import { Settings } from '../systems/Settings.js';

// Geteilte Geometrien für alle Gegner (spart Speicher)
const GEO = {
  // Grummelpilz
  stem: new THREE.CylinderGeometry(0.32, 0.4, 0.6, 8),
  cap: new THREE.SphereGeometry(0.62, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
  dot: new THREE.CircleGeometry(0.11, 8),
  // Gesicht
  eye: new THREE.SphereGeometry(0.09, 8, 6),
  pupil: new THREE.SphereGeometry(0.05, 6, 4),
  brow: new THREE.BoxGeometry(0.17, 0.04, 0.04),
  foot: new THREE.SphereGeometry(0.13, 6, 4),
  star: new THREE.OctahedronGeometry(0.1),
  // allgemeine Formen
  ball: new THREE.SphereGeometry(1, 12, 9),
  fluff: new THREE.IcosahedronGeometry(1, 1),
  halfBall: new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
  stick: new THREE.CylinderGeometry(1, 1, 1, 6),
  cone: new THREE.ConeGeometry(1, 1, 5),
  leaf: new THREE.ConeGeometry(0.16, 0.7, 4),
  // Krone für Elite-Gegner
  crownBand: new THREE.CylinderGeometry(0.24, 0.22, 0.14, 10, 1, true),
  crownTip: new THREE.ConeGeometry(0.06, 0.16, 4),
  crownGem: new THREE.OctahedronGeometry(0.06),
};
GEO.stick.translate(0, 0.5, 0); // Stäbe wachsen vom Ursprung nach oben

const SHARED = {
  white: new THREE.MeshBasicMaterial({ color: 0xf4efe4 }),
  // Pupillen und Brauen dunkelbraun statt Schwarz (FEHLERBERICHT.md, Punkt 4)
  black: new THREE.MeshBasicMaterial({ color: 0x3a2619 }),
  brow: new THREE.MeshBasicMaterial({ color: 0x4a3222 }),
  glint: new THREE.MeshBasicMaterial({ color: 0xffffff }),
  gold: new ToonMaterial({ color: 0xffd23a, emissive: 0xa06a00, emissiveIntensity: 0.6, flatShading: true }),
  gem: new THREE.MeshBasicMaterial({ color: 0xff4d8a }),
};

/**
 * Ein Gegner. Aussehen (def.model) und Verhalten (def.ai) kommen aus src/data/enemies.js.
 *
 * Ablauf: herumstehen -> Spieler bemerken -> hinlaufen -> Angriff ANKÜNDIGEN
 * (Warnring, Warnstreifen, Zielkreis oder Aufpusten) -> angreifen -> kurz verschnaufen.
 * Jeder Angriff ist vorher gut sichtbar, damit Kinder ausweichen können.
 *
 * Stufen (tier): normal, strong (blau umrandet), elite (gelb umrandet mit Krone).
 */
export class Enemy {
  /**
   * @param opts { level = 1, tier = 'normal' }
   */
  constructor(scene, def, x, z, opts = {}) {
    this.def = def;
    this.weak = def.weak; this.resist = def.resist;   // Element-Schwäche/-Widerstand (elements.js)
    this.scene = scene;
    this.level = opts.level || 1;
    this.tierId = opts.tier || 'normal';
    const T = this.tier = TIERS[this.tierId];
    const lv = this.level - 1;
    this.position = new THREE.Vector3(x, 0, z);
    this.home = this.position.clone();
    this.scale = T.scale;
    this.radius = def.radius * T.scale;
    this.maxHealth = Math.round(def.health * (1 + LEVEL_SCALING.health * lv) * T.health * Settings.difficulty.enemyHealth);
    this.health = this.maxHealth;
    this.damageMult = (1 + LEVEL_SCALING.damage * lv) * T.damage;
    this.speed = def.speed * T.speed;
    this.aggro = def.aggroRange * SPAWNS.aggroScale; // ab hier bemerkt er die Figur
    this.name = T.name ? `${T.name} ${def.name}` : def.name;
    this.state = 'idle';
    this.stateTimer = Math.random() * 2;
    this.facing = Math.random() * Math.PI * 2;
    this.wanderDir = new THREE.Vector3();
    this.knock = new THREE.Vector3();
    this.lockDir = new THREE.Vector3();     // Angriffsrichtung (Rollen) – beim Ankündigen festgelegt
    this.target = new THREE.Vector3();      // Sprungziel – beim Ankündigen festgelegt
    this.start = new THREE.Vector3();
    this.flash = 0;
    this.time = Math.random() * 10;
    this.dead = false;
    this.asleep = false;
    this.slowTimer = 0; this.slowAmount = 0; // Frost: langsamer
    this.rootTimer = 0;                      // Ranken: festgehalten
    this.stunTimer = 0;                      // betäubt/eingeschlafen: keine Bewegung, kein Angriff
    this.events = [];                        // für den EnemyManager: { type: 'shot'|'land', ... }

    this.mesh = this._build();
    this.mesh.position.copy(this.position);
    this.mesh.scale.setScalar(T.scale);
    scene.add(this.mesh);
  }

  // =====================================================================
  //  Aussehen
  // =====================================================================

  _build() {
    const g = new THREE.Group();
    this.bodyGroup = new THREE.Group();
    g.add(this.bodyGroup);
    this.mats = [];   // Materialien, die bei Treffern/Zuständen aufleuchten
    this.outlined = []; // Hauptteile, die bei starken/Elite-Gegnern einen Rand bekommen
    this.feet = [];
    this.legs = [];
    const builders = { mushroom: this._mushroom, beetle: this._beetle, dandelion: this._dandelion, hedgehog: this._hedgehog, spider: this._spider };
    const info = builders[this.def.model].call(this);
    this.top = info.top; // Höhe des Kopfes (für Krone, Sterne, Lebensbalken)
    this.bodyGroup.traverse((o) => { if (o.isMesh && o.material !== SHARED.white && o.material !== SHARED.black && o.material !== SHARED.brow && o.material !== SHARED.glint) o.castShadow = true; });

    // Blender-Modell vorhanden? Dann Platzhalter ausblenden (Animationen wie Hüpfen/Stauchen
    // wirken weiter, weil das Modell im selben bodyGroup hängt)
    const custom = Models.create(this.def.id);
    if (custom) {
      g.traverse((o) => { if (o.isMesh) o.visible = false; });
      this.bodyGroup.add(custom.object);
      this.mats = custom.mats.filter((m) => m.emissive);
      custom.outline(this.tier.outline ?? OUTLINE.color, this.tier.outline ? 0.06 : OUTLINE.width, FACE_PUSH);
      this.custom = custom;
      this.anim = custom.anim;
      this.top = custom.height;
    }

    // Kontur: normal dunkel, starke/Elite-Gegner dick in der Stufenfarbe (blau/gelb)
    if (!custom) addOutline(this.bodyGroup.parent, { color: this.tier.outline ?? OUTLINE.color, width: this.tier.outline ? 0.07 : OUTLINE.width, push: FACE_PUSH });
    // Krone für Elite-Gegner
    if (this.tierId === 'elite') {
      const crown = new THREE.Group();
      crown.add(new THREE.Mesh(GEO.crownBand, SHARED.gold));
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const t = new THREE.Mesh(GEO.crownTip, SHARED.gold);
        t.position.set(Math.cos(a) * 0.22, 0.14, Math.sin(a) * 0.22);
        crown.add(t);
      }
      const gem = new THREE.Mesh(GEO.crownGem, SHARED.gem);
      gem.position.set(0, 0.02, 0.24);
      crown.add(gem);
      crown.position.y = this.top + 0.08;
      crown.rotation.z = 0.15;
      this.bodyGroup.add(crown);
      this.crown = crown;
    }

    // Warnring am Boden vorne (Schubser)
    this.warn = new THREE.Mesh(new THREE.RingGeometry(0.2, 1, 24),
      new THREE.MeshBasicMaterial({ color: 0xff7a3a, transparent: true, opacity: 0, depthWrite: false }));
    this.warn.rotation.x = -Math.PI / 2; this.warn.position.y = 0.06;
    this.warn.visible = false;
    g.add(this.warn);
    // Warnstreifen (Rollangriff) – zeigt genau den Weg
    if (this.def.ai === 'charge') {
      const len = this.def.charge.speed * this.def.charge.time;
      this.strip = new THREE.Mesh(new THREE.PlaneGeometry(1.3, len),
        new THREE.MeshBasicMaterial({ color: 0xff5a3a, transparent: true, opacity: 0, depthWrite: false }));
      this.strip.rotation.x = -Math.PI / 2;
      this.strip.position.set(0, 0.07, len / 2 / this.scale);
      this.strip.visible = false;
      this.strip.scale.set(1 / this.scale, 1 / this.scale, 1);
      g.add(this.strip);
    }
    // Zielkreis (Sprung) – liegt in der Welt, nicht am Gegner
    if (this.def.ai === 'leap') {
      this.targetRing = new THREE.Mesh(new THREE.RingGeometry(0.75, 1, 32),
        new THREE.MeshBasicMaterial({ color: 0xff5a3a, transparent: true, opacity: 0, depthWrite: false }));
      this.targetRing.rotation.x = -Math.PI / 2;
      this.targetFill = new THREE.Mesh(new THREE.CircleGeometry(1, 32),
        new THREE.MeshBasicMaterial({ color: 0xff5a3a, transparent: true, opacity: 0, depthWrite: false }));
      this.targetFill.rotation.x = -Math.PI / 2;
      this.targetRing.visible = this.targetFill.visible = false;
      this.scene.add(this.targetRing, this.targetFill);
    }

    // Kreisende Sternchen bei Betäubung oder Schwindel
    this.stars = new THREE.Group();
    const starMat = new THREE.MeshBasicMaterial({ color: 0xffe14d });
    for (let i = 0; i < 3; i++) {
      const st = new THREE.Mesh(GEO.star, starMat);
      const a = (i / 3) * Math.PI * 2;
      st.position.set(Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4);
      this.stars.add(st);
    }
    this.stars.position.y = this.top + 0.25;
    this.stars.visible = false;
    g.add(this.stars);

    // Lebensbalken über dem Kopf, in der Stufenfarbe (Elite: immer sichtbar)
    this.hpBar = new THREE.Group();
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.13), new THREE.MeshBasicMaterial({ color: 0x222233, depthTest: false }));
    const hpColor = { normal: 0xff4d6d, strong: 0x5ea8ff, elite: 0xffd23a }[this.tierId];
    this.hpFill = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.08), new THREE.MeshBasicMaterial({ color: hpColor, depthTest: false }));
    this.hpFill.position.z = 0.001;
    bg.renderOrder = 10; this.hpFill.renderOrder = 11;
    this.hpBar.add(bg, this.hpFill);
    this.hpBar.position.y = this.top + 0.45;
    this.hpBar.scale.setScalar(1 / this.scale);
    this.hpBar.visible = this.tierId === 'elite';
    g.add(this.hpBar);
    return g;
  }

  _mat(color, extra) {
    const m = new ToonMaterial({ color, flatShading: true, ...extra });
    this.mats.push(m);
    return m;
  }

  /** Zwei große Augen (+ optional grummelige Brauen) */
  _face(y, z, spread = 0.13, size = 1, brows = false) {
    for (const sx of [-spread, spread]) {
      const e = new THREE.Mesh(GEO.eye, SHARED.white); e.position.set(sx, y, z); e.scale.setScalar(size);
      const p = new THREE.Mesh(GEO.pupil, SHARED.black); p.position.set(sx * 0.92, y - 0.01, z + 0.07 * size); p.scale.setScalar(size);
      const gl = new THREE.Mesh(GEO.pupil, SHARED.glint);   // kleiner Glanzpunkt oben am Auge
      gl.position.set(sx * 0.92 + 0.018 * size, y + 0.018 * size, z + 0.1 * size); gl.scale.setScalar(size * 0.32);
      this.bodyGroup.add(e, p, gl);
      if (brows) {
        const b = new THREE.Mesh(GEO.brow, SHARED.brow); b.position.set(sx, y + 0.11 * size, z + 0.06);
        b.rotation.z = sx > 0 ? 0.45 : -0.45;
        this.bodyGroup.add(b);
      }
    }
  }

  _mushroom() {
    const c = this.def.colors;
    const stemM = this._mat(c.stem), capM = this._mat(c.cap);
    const stem = new THREE.Mesh(GEO.stem, stemM); stem.position.y = 0.38;
    const cap = new THREE.Mesh(GEO.cap, capM); cap.position.y = 0.62; cap.scale.set(1, 0.85, 1);
    const dotMat = new ToonMaterial({ color: c.dots, side: THREE.DoubleSide });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3, h = i % 2 ? 0.25 : 0.4;
      const d = new THREE.Mesh(GEO.dot, dotMat);
      const r = Math.cos(h * 1.6) * 0.62;
      d.position.set(Math.sin(a) * r, 0.62 + Math.sin(h * 1.6) * 0.53, Math.cos(a) * r);
      d.lookAt(d.position.x * 2, d.position.y * 1.5 - 0.3, d.position.z * 2);
      this.bodyGroup.add(d);
    }
    this._face(0.46, 0.3, 0.13, 1, true);
    this.bodyGroup.add(stem, cap);
    this.outlined.push(stem, cap);
    for (const sx of [-0.18, 0.18]) {
      const f = new THREE.Mesh(GEO.foot, stemM); f.position.set(sx, 0.08, 0.05);
      f.scale.set(1, 0.6, 1.3);
      this.bodyGroup.parent.add(f); // Füße hüpfen nicht mit dem Körper mit
      this.feet.push(f);
    }
    return { top: 1.15 };
  }

  _beetle() {
    const c = this.def.colors;
    const shellM = this._mat(c.shell, { emissive: c.shell, emissiveIntensity: 0.15 }), bodyM = this._mat(c.body);
    const shell = new THREE.Mesh(GEO.halfBall, shellM);
    shell.scale.set(0.42, 0.36, 0.52); shell.position.y = 0.2;
    const belly = new THREE.Mesh(GEO.ball, bodyM); belly.scale.set(0.38, 0.12, 0.48); belly.position.y = 0.2;
    const head = new THREE.Mesh(GEO.ball, bodyM); head.scale.setScalar(0.2); head.position.set(0, 0.28, 0.5);
    const dotMat = new ToonMaterial({ color: c.dots });
    for (const [x, z] of [[-0.18, 0.1], [0.18, 0.1], [0, -0.2], [-0.15, -0.3], [0.15, -0.3]]) {
      const d = new THREE.Mesh(GEO.ball, dotMat); d.scale.setScalar(0.06); d.position.set(x, 0.5, z);
      this.bodyGroup.add(d);
    }
    // Fühler
    for (const sx of [-0.08, 0.08]) {
      const a = new THREE.Mesh(GEO.stick, bodyM); a.scale.set(0.015, 0.28, 0.015);
      a.position.set(sx, 0.4, 0.6); a.rotation.set(0.7, 0, sx * 4);
      this.bodyGroup.add(a);
    }
    this._face(0.33, 0.64, 0.08, 0.8, true);
    this.bodyGroup.add(shell, belly, head);
    this.outlined.push(shell, head);
    // 6 Beinchen (wackeln beim Laufen)
    for (let i = 0; i < 6; i++) {
      const side = i < 3 ? -1 : 1, k = i % 3;
      const l = new THREE.Mesh(GEO.stick, bodyM); l.scale.set(0.03, 0.32, 0.03);
      l.position.set(side * 0.3, 0.18, 0.2 - k * 0.22); l.rotation.z = side * 2.0;
      this.bodyGroup.add(l); this.legs.push(l);
    }
    return { top: 0.6 };
  }

  _dandelion() {
    const c = this.def.colors;
    const stemM = this._mat(c.stem), headM = this._mat(c.head, { emissive: 0xffffff, emissiveIntensity: 0.15 });
    const stem = new THREE.Mesh(GEO.stick, stemM); stem.scale.set(0.07, 0.95, 0.07);
    for (let i = 0; i < 4; i++) { // Blätter am Boden
      const l = new THREE.Mesh(GEO.leaf, stemM);
      const a = (i / 4) * Math.PI * 2 + 0.4;
      l.position.set(Math.cos(a) * 0.25, 0.12, Math.sin(a) * 0.25);
      l.rotation.set(Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2);
      this.bodyGroup.add(l);
    }
    this.head = new THREE.Group(); this.head.position.y = 1.15;
    const ball = new THREE.Mesh(GEO.fluff, headM); ball.scale.setScalar(0.45);
    const faceM = this._mat(c.face);
    const face = new THREE.Mesh(GEO.ball, faceM); face.scale.set(0.3, 0.3, 0.1); face.position.z = 0.4;
    this.head.add(ball, face);
    for (let i = 0; i < 10; i++) { // Pusteflöckchen
      const f = new THREE.Mesh(GEO.fluff, headM);
      const a = Math.random() * Math.PI * 2, b = Math.random() * Math.PI;
      f.scale.setScalar(0.09);
      f.position.set(Math.sin(b) * Math.cos(a) * 0.5, Math.cos(b) * 0.5, Math.sin(b) * Math.sin(a) * 0.5 - 0.05);
      this.head.add(f);
    }
    this.bodyGroup.add(stem, this.head);
    this.outlined.push(ball, stem);
    // Gesicht auf der Blüte
    const save = this.bodyGroup; this.bodyGroup = this.head;
    this._face(0.02, 0.46, 0.1, 0.85, false);
    this.bodyGroup = save;
    return { top: 1.6 };
  }

  _hedgehog() {
    const c = this.def.colors;
    const bodyM = this._mat(c.body), spikeM = this._mat(c.spikes), noseM = this._mat(c.nose);
    this.roller = new THREE.Group(); this.roller.position.y = 0.5;
    const body = new THREE.Mesh(GEO.ball, bodyM); body.scale.set(0.55, 0.45, 0.62);
    const back = new THREE.Mesh(GEO.halfBall, spikeM); back.scale.set(0.6, 0.55, 0.66); back.rotation.x = -0.35;
    this.roller.add(body, back);
    for (let i = 0; i < 18; i++) { // Stacheln über den Rücken
      const sp = new THREE.Mesh(GEO.cone, spikeM);
      const a = i * 2.39996;   // goldener Winkel: früher wiederholte sich der Winkel alle 6 Stacheln → 3 Stacheln deckungsgleich übereinander
      const b = 0.25 + (i % 6) / 6 * 1.0;
      const dir = new THREE.Vector3(Math.sin(b) * Math.cos(a) * 0.9, Math.cos(b), Math.sin(b) * Math.sin(a) * 0.9 - 0.25).normalize();
      sp.scale.set(0.1, 0.32, 0.1);
      sp.position.copy(dir).multiply(new THREE.Vector3(0.55, 0.5, 0.62));
      sp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      this.roller.add(sp);
    }
    const nose = new THREE.Mesh(GEO.ball, noseM); nose.scale.setScalar(0.08); nose.position.set(0, -0.02, 0.66);
    this.roller.add(nose);
    this.bodyGroup.add(this.roller);
    const save = this.bodyGroup; this.bodyGroup = this.roller;
    this._face(0.1, 0.5, 0.15, 0.9, true);
    this.bodyGroup = save;
    this.outlined.push(body, back);
    for (const [x, z] of [[-0.25, 0.25], [0.25, 0.25], [-0.25, -0.25], [0.25, -0.25]]) {
      const f = new THREE.Mesh(GEO.foot, bodyM); f.position.set(x, 0.08, z); f.scale.set(0.9, 0.6, 1.1);
      this.bodyGroup.add(f); this.feet.push(f);
    }
    return { top: 1.05 };
  }

  _spider() {
    const c = this.def.colors;
    const bodyM = this._mat(c.body), bellyM = this._mat(c.belly);
    const abdomen = new THREE.Mesh(GEO.ball, bodyM); abdomen.scale.set(0.45, 0.4, 0.5); abdomen.position.set(0, 0.65, -0.3);
    const stripe = new THREE.Mesh(GEO.ball, bellyM); stripe.scale.set(0.2, 0.08, 0.3); stripe.position.set(0, 1.02, -0.3);
    const head = new THREE.Mesh(GEO.ball, bodyM); head.scale.set(0.34, 0.3, 0.32); head.position.set(0, 0.6, 0.22);
    this.bodyGroup.add(abdomen, stripe, head);
    this.outlined.push(abdomen, head);
    this._face(0.66, 0.48, 0.12, 1.1, false);
    for (const sx of [-0.06, 0.06]) { // zwei kleine Zusatzaugen
      const e = new THREE.Mesh(GEO.eye, SHARED.white); e.scale.setScalar(0.45); e.position.set(sx, 0.8, 0.46);
      this.bodyGroup.add(e);
    }
    // 8 Beine mit Knick (wippen beim Laufen): 4 je Seite, fächerförmig von vorn nach hinten.
    // Früher zeigten die Vorderbeine nach hinten und die Hinterbeine nach vorn – sie lagen übereinander
    // und man sah nur 6 Beine. Winkel b > 0 = nach vorn (+z).
    const LEG_B = [0.95, 0.32, -0.3, -0.9];
    for (let i = 0; i < 8; i++) {
      const side = i < 4 ? -1 : 1, k = i % 4, b = LEG_B[k];
      const leg = new THREE.Group();
      leg.position.set(side * 0.22, 0.6, 0.3 - k * 0.17);
      leg.rotation.y = side > 0 ? -b : Math.PI + b;
      const up = new THREE.Mesh(GEO.stick, bellyM); up.scale.set(0.035, 0.5, 0.035); up.rotation.z = -1.0;
      const low = new THREE.Mesh(GEO.stick, bodyM); low.scale.set(0.03, 0.62, 0.03);
      low.position.set(0.42, 0.27, 0); low.rotation.z = 2.7;
      leg.add(up, low);
      this.bodyGroup.add(leg); this.legs.push(leg);
    }
    return { top: 1.1 };
  }

  // =====================================================================
  //  Treffer & Zustände
  // =====================================================================

  /** Schaden nehmen. fromPos = von wo der Treffer kam (für den Rückstoß). */
  takeDamage(amount, fromPos, feel = null) {
    if (this.dead) return;
    this.health -= amount;
    this.flash = 0.16;
    this.hitSq = 0.3;      // Quetschen & Federn (Squash & Stretch)
    this.hitPow = Math.min(1.6, feel?.knock ?? 1);   // stärkere Schläge quetschen stärker
    this.hpBar.visible = true;
    const heavyFoe = this.tierId === 'elite' || this.tierId === 'boss';
    if (this.state !== 'action') {
      const away = this.position.clone().sub(fromPos).setY(0);
      if (away.lengthSq() < 1e-4) away.set(Math.sin(this.facing), 0, Math.cos(this.facing)).negate();
      away.normalize();
      this.knock.copy(away).multiplyScalar(7 / this.scale * (feel?.knock ?? 1) * (heavyFoe ? 0.5 : 1));
      // Starke Treffer: Gegner taumelt (kurz kein Angriff, kippt nach hinten weg)
      if (feel?.stagger && !heavyFoe) {
        this.staggerT = this.staggerMax = feel.stagger;
        if (this.state === 'windup' || this.state === 'chase') this._setState('recover', feel.stagger);
      }
      // Bodenstampfen: hochgeschleudert
      if (feel?.launch && !heavyFoe) this.airV = Math.max(this.airV || 0, feel.launch / Math.max(0.8, this.scale));
    }
    // Ein Treffer bricht einen gerade erst angekündigten Schubser ab (nur bei normalen Nahkämpfern)
    if (this.def.ai === 'melee' && this.tierId === 'normal' && this.state === 'windup' && this.stateTimer > this.def.windup * 0.5) {
      this._setState('recover', 0.4);
    } else if (this.state === 'idle') this._setState('chase', 0);
    if (this.health <= 0) this.dead = true;
  }

  applySlow(amount, time) { this.slowAmount = amount; this.slowTimer = Math.max(this.slowTimer, time); }
  applyRoot(time) { this.rootTimer = Math.max(this.rootTimer, time); }
  applyStun(time) {
    this.stunTimer = Math.max(this.stunTimer, time * (this.tierId === 'elite' ? 0.5 : 1)); // Elite: halb so lange
    if (this.state === 'windup') this._setState('recover', 0.2); // Angriff abgebrochen
  }

  _setState(s, t) { this.state = s; this.stateTimer = t; }

  _rollDamage() {
    const d = this.def.damage;
    return Math.round((d[0] + Math.random() * (d[1] - d[0])) * this.damageMult);
  }

  /** Aggro (z. B. wenn die Gruppe angegriffen wird) */
  alert() { if (this.state === 'idle' && this._mayEngage()) this._setState('chase', 0); }

  /** Höchstens SPAWNS.maxAttackers Gegner greifen gleichzeitig an (der Rest wartet) */
  _mayEngage() { return !this.manager || this.manager.requestEngage(); }

  // =====================================================================
  //  Verhalten
  // =====================================================================

  /**
   * @returns {number} Schaden, den der Gegner in diesem Frame am Spieler verursachen will (0 = keiner)
   */
  update(dt, player, world, camera) {
    const d = this.def;
    this.time += dt;
    this.stateTimer -= dt;
    let attackDamage = 0;
    const toPlayer = player.position.clone().sub(this.position).setY(0);
    const dist = toPlayer.length();
    const canSee = !player.fainted;
    let moveSpeed = 0, moveDir = null;
    const reach = d.attackRange + (this.radius - d.radius); // größere Gegner reichen weiter

    // Betäubt: nichts tun, nur Sternchen über dem Kopf (ein Sprung/Rollen läuft aber zu Ende)
    this.stunTimer = Math.max(0, this.stunTimer - dt);
    const dizzy = this.state === 'recover' && this.def.ai === 'charge' && this.stateTimer > 0.3;
    this.stars.visible = (this.stunTimer > 0 && !(this.frozenT > 0)) || dizzy;   // im Eisblock keine Sternchen
    if (this.stars.visible) this.stars.rotation.y += dt * 5;
    if (this.stunTimer > 0 && this.state !== 'action') {
      this.stateTimer = Math.max(this.stateTimer, 0.1);
    } else switch (this.state) {
      case 'idle':
        // Ein bisschen herumschlurfen
        if (this.stateTimer <= 0) {
          this.stateTimer = 1.5 + Math.random() * 2;
          const back = this.home.clone().sub(this.position);
          this.wanderDir.set(Math.random() - 0.5, 0, Math.random() - 0.5).add(back.multiplyScalar(0.15)).normalize();
          if (Math.random() < 0.4) this.wanderDir.set(0, 0, 0);
        }
        moveDir = this.wanderDir; moveSpeed = this.speed * 0.3;
        if (canSee && dist < this.aggro && this._mayEngage()) this._setState('chase', 0);
        break;

      case 'chase':
        if (!canSee || dist > this.aggro * SPAWNS.leash) { this._setState('idle', 1); break; }
        moveDir = toPlayer.clone().normalize(); moveSpeed = this.speed;
        if (d.ai === 'ranged') {
          // Abstand halten: zu nah -> zurückweichen, passend -> stehen bleiben
          if (dist < d.keepDistance - 1.5) moveDir.negate(), moveSpeed = this.speed * 0.8;
          else if (dist < d.keepDistance + 0.5) moveSpeed = 0;
        }
        if (dist < reach) this._startWindup(player, toPlayer);
        break;

      case 'windup':
        moveSpeed = 0;
        if (d.ai === 'charge') moveDir = this.lockDir;
        else moveDir = toPlayer.clone().normalize();
        if (this.stateTimer <= 0) attackDamage = this._releaseAttack(dist, reach, toPlayer);
        break;

      case 'action':
        attackDamage = this._updateAction(dt, player, world);
        break;

      case 'recover':
        if (this.stateTimer <= 0) this._setState(canSee && dist < this.aggro * SPAWNS.leash ? 'chase' : 'idle', 0.5);
        break;
    }

    // Zustände: verlangsamt / festgehalten
    this.slowTimer = Math.max(0, this.slowTimer - dt);
    this.rootTimer = Math.max(0, this.rootTimer - dt);
    if (this.slowTimer > 0) moveSpeed *= 1 - this.slowAmount;
    if (this.rootTimer > 0) moveSpeed = 0;

    // Bewegung + Rückstoß
    if (moveDir && moveSpeed > 0) this.position.addScaledVector(moveDir, moveSpeed * dt);
    if (moveDir && moveDir.lengthSq() > 0 && this.state !== 'action') {
      this.facing = lerpAngle(this.facing, Math.atan2(moveDir.x, moveDir.z), Math.min(1, 8 * dt));
    }
    this.position.addScaledVector(this.knock, dt);
    this.knock.multiplyScalar(Math.exp(-10 * dt));
    world.resolveCollision(this.position, this.radius);

    this._animate(dt, moveSpeed);
    this.mesh.position.copy(this.position);
    if (this.state === 'action' && d.ai === 'leap') this.mesh.position.y = this.jumpY;
    // Hochgeschleudert (Bodenstampfen): kurzer Flug, Landung mit Staub
    if (this.airV || this.airY) {
      this.airV = (this.airV || 0) - 24 * dt;
      this.airY = (this.airY || 0) + this.airV * dt;
      if (this.airY <= 0) { this.airY = 0; this.airV = 0; this.hitSq = 0.3; this.hitPow = 0.8; }
      this.mesh.position.y += this.airY;
    }
    this.mesh.rotation.y = this.facing;
    // Lebensbalken zur Kamera drehen
    if (this.hpBar.visible) {
      this.hpBar.quaternion.copy(this.mesh.quaternion).invert().multiply(camera.quaternion);
      const f = Math.max(0, this.health / this.maxHealth);
      this.hpFill.scale.x = f; this.hpFill.position.x = -(1 - f) * 0.47;
    }
    return attackDamage;
  }

  /** Angriff ankündigen – je nach Verhalten unterschiedlich */
  _startWindup(player, toPlayer) {
    const d = this.def;
    this._setState('windup', d.windup);
    if (d.ai === 'charge') {
      this.lockDir.copy(toPlayer).normalize();
      this.facing = Math.atan2(this.lockDir.x, this.lockDir.z);
    } else if (d.ai === 'leap') {
      this.target.set(player.position.x, 0, player.position.z);
      this.targetRing.position.set(this.target.x, 0.07, this.target.z);
      this.targetFill.position.set(this.target.x, 0.065, this.target.z);
      this.targetRing.scale.setScalar(d.leap.radius);
    }
  }

  /** Ende der Ankündigung: zuschlagen, schießen, losrollen oder abspringen */
  _releaseAttack(dist, reach, toPlayer) {
    const d = this.def;
    if (d.ai === 'melee') {
      this.knock.copy(toPlayer).normalize().multiplyScalar(5); // kleiner Hüpfer nach vorn
      this._setState('recover', d.recover);
      return dist < reach + 0.5 ? this._rollDamage() : 0;    // trifft nur, wenn die Figur noch nah ist
    }
    if (d.ai === 'ranged') {
      const dir = toPlayer.clone().normalize();
      this.events.push({ type: 'shot', from: this.position.clone().setY(1.1 * this.scale), dir, damage: this._rollDamage() });
      this._setState('recover', d.recover);
      return 0;
    }
    if (d.ai === 'charge') {
      this._setState('action', d.charge.time);
      this.hitDone = false;
      return 0;
    }
    // leap
    this.start.copy(this.position);
    this._setState('action', d.leap.time);
    this.jumpY = 0;
    return 0;
  }

  _updateAction(dt, player, world) {
    const d = this.def;
    if (d.ai === 'charge') {
      // Rollen in die festgelegte Richtung; trifft einmal
      this.position.addScaledVector(this.lockDir, d.charge.speed * dt);
      const hitR = this.radius + 0.55;
      let dmg = 0;
      if (!this.hitDone && player.position.distanceTo(this.position) < hitR) { this.hitDone = true; dmg = this._rollDamage(); }
      if (this.stateTimer <= 0) this._setState('recover', d.recover); // danach schwindelig
      return dmg;
    }
    // Sprung: Bogen vom Start zum Ziel, Landung macht Flächenschaden
    const t = 1 - Math.max(0, this.stateTimer) / d.leap.time;
    this.position.lerpVectors(this.start, this.target, t);
    this.jumpY = Math.sin(Math.PI * t) * d.leap.height;
    if (this.stateTimer <= 0) {
      this.jumpY = 0;
      this.position.copy(this.target);
      this.events.push({ type: 'land', at: this.target.clone(), radius: d.leap.radius });
      this._setState('recover', d.recover);
      const pd = Math.hypot(player.position.x - this.target.x, player.position.z - this.target.z);
      return pd < d.leap.radius + 0.3 ? this._rollDamage() : 0;
    }
    return 0;
  }

  // =====================================================================
  //  Animation
  // =====================================================================

  _animate(dt, moveSpeed) {
    const d = this.def;
    const walking = moveSpeed > 0.1;
    if (this.anim) {
      this.anim.play(this.stunTimer > 0 ? 'stunned' : this.state === 'windup' ? 'windup'
        : this.state === 'action' ? 'attack' : walking ? 'walk' : 'idle');
      this.anim.update(dt);
    }
    const wt = this.time * (d.ai === 'melee' && d.speed > 4 ? 18 : 10);
    const bob = walking ? Math.abs(Math.sin(wt)) * 0.12 : Math.sin(this.time * 2) * 0.02;
    this.bodyGroup.position.y = bob;
    if (this.feet.length >= 2) {
      this.feet.forEach((f, i) => { f.position.z = (f.userData.z0 ??= f.position.z) + (walking ? Math.sin(wt + i * Math.PI) * 0.12 : 0); });
    }
    this.legs.forEach((l, i) => {
      l.userData.r0 ??= l.rotation.x;
      l.rotation.x = l.userData.r0 + (walking ? Math.sin(wt + i * 1.7) * 0.4 : 0);
    });
    if (this.crown) this.crown.rotation.y += dt * 0.8;

    let sq = 1;
    const windupK = this.state === 'windup' ? 1 - Math.max(0, this.stateTimer) / d.windup : 0;
    this.bodyGroup.position.x = this.state === 'windup' ? Math.sin(this.time * 60) * 0.03 : 0;

    // --- Ankündigungen ---
    if (d.ai === 'melee' && this.state === 'windup') {
      sq = 1 - windupK * 0.25; // zusammenstauchen = "gleich springt er!"
      this.warn.material.opacity = 0.25 + windupK * 0.5;
      this.warn.scale.setScalar(((d.attackRange + 0.4) / this.scale) * (0.3 + windupK * 0.7));
      this.warn.position.set(0, 0.06, d.attackRange * 0.5 / this.scale);
    } else this.warn.material.opacity = Math.max(0, this.warn.material.opacity - dt * 4);

    if (d.ai === 'ranged') {
      // Aufpusten vor dem Schuss
      const s = this.state === 'windup' ? 1 + windupK * 0.35 : 1;
      this.head.scale.setScalar(s);
      this.head.rotation.z = Math.sin(this.time * 1.5) * 0.1;
    }
    if (d.ai === 'charge') {
      this.strip.material.opacity = this.state === 'windup' ? 0.2 + windupK * 0.4 : Math.max(0, this.strip.material.opacity - dt * 4);
      if (this.state === 'windup') sq = 1 - windupK * 0.2;
      // Beim Rollen: Igel rollt sich zusammen und dreht sich
      if (this.state === 'action') { this.roller.rotation.x += dt * 22; this.roller.scale.setScalar(0.85); }
      else { this.roller.rotation.x *= Math.exp(-dt * 10); this.roller.scale.setScalar(1); }
      this.feet.forEach((f) => { f.visible = this.state !== 'action'; });
    }
    if (d.ai === 'leap') {
      const show = this.state === 'windup' || this.state === 'action';
      const k = this.state === 'windup' ? windupK : 1;
      this.targetRing.material.opacity = show ? 0.4 + k * 0.5 : Math.max(0, this.targetRing.material.opacity - dt * 4);
      this.targetFill.material.opacity = show ? 0.12 + k * 0.18 : Math.max(0, this.targetFill.material.opacity - dt * 3);
      this.targetFill.scale.setScalar(d.leap.radius * (show ? Math.min(1, 0.2 + k * 0.8) : 1));
      if (this.state === 'windup') sq = 1 - windupK * 0.3;
    }
    // Ausgeblendete Hinweise gar nicht erst zeichnen (spart viele Zeichenaufrufe)
    this.warn.visible = this.warn.material.opacity > 0.01;
    if (this.strip) this.strip.visible = this.strip.material.opacity > 0.01;
    if (this.targetRing) {
      this.targetRing.visible = this.targetRing.material.opacity > 0.01;
      this.targetFill.visible = this.targetFill.material.opacity > 0.01;
    }
    // Getroffen: erst platt gedrückt, dann federnd gestreckt (wie Gummi)
    if (this.hitSq > 0) {
      this.hitSq = Math.max(0, this.hitSq - dt);
      const k = this.hitSq / 0.3;
      sq *= 1 - Math.sin((1 - k) * Math.PI * 2.5) * k * 0.28 * (this.hitPow ?? 1);
    }
    // Taumeln: nach hinten kippen und zurückfedern
    if (this.staggerT > 0) {
      this.staggerT = Math.max(0, this.staggerT - dt);
      const k = 1 - this.staggerT / this.staggerMax;
      this.bodyGroup.rotation.x = -Math.sin(Math.min(1, k * 2.2) * Math.PI) * 0.32 * (1 - k * 0.5)
        + Math.sin(k * Math.PI * 3) * 0.06 * (1 - k);
    } else if (this.bodyGroup.rotation.x) this.bodyGroup.rotation.x = 0;
    this.bodyGroup.scale.set(1 + (1 - sq) * 0.6, sq, 1 + (1 - sq) * 0.6);

    // Treffer-Aufleuchten. Färbung: weiß = getroffen, gelb = betäubt, grün = festgehalten, blau = verlangsamt
    this.flash = Math.max(0, this.flash - dt);
    const tint = this._tint ||= new THREE.Color();
    if (this.flash > 0) { const f = Math.min(1, this.flash / 0.08); tint.setRGB(f, f, f * 0.95); } // weißes Aufblitzen
    else if (this.frozenT > 0) tint.setRGB(0.25, 0.42, 0.55);              // eingefroren: eisblau
    else if (this.burnT > 0) tint.setRGB(0.5 + Math.sin(this.time * 18) * 0.12, 0.17, 0.02);   // brennt: orange Glut
    else if (this.stunTimer > 0) tint.setRGB(0.35, 0.3, 0.05);
    else if (this.rootTimer > 0) tint.setRGB(0.05, 0.35, 0.05);
    else if (this.poisonT > 0) tint.setRGB(0.12 + Math.sin(this.time * 6) * 0.05, 0.3, 0.04);   // Gift: grünlich
    else if (this.slowTimer > 0) tint.setRGB(0.1, 0.25, 0.5);
    else tint.setRGB(0, 0, 0);
    for (const m of this.mats) {
      if (m.userData.baseEm === undefined) m.userData.baseEm = m.emissive.getHex();
      if (tint.r + tint.g + tint.b > 0) m.emissive.copy(tint);
      else m.emissive.setHex(m.userData.baseEm);
    }
  }

  /** Weit weg: unsichtbar & ohne Berechnung */
  setAsleep(v) {
    if (this.asleep === v) return;
    this.asleep = v;
    this.mesh.visible = !v;
    if (v && this.state !== 'idle') { this._setState('idle', 1); this.position.copy(this.home); }
  }

  dispose() {
    this.scene.remove(this.mesh);
    this.mats.forEach((m) => m.dispose());
    this.warn.geometry.dispose(); this.warn.material.dispose();
    if (this.strip) { this.strip.geometry.dispose(); this.strip.material.dispose(); }
    if (this.targetRing) {
      this.scene.remove(this.targetRing, this.targetFill);
      this.targetRing.geometry.dispose(); this.targetRing.material.dispose();
      this.targetFill.geometry.dispose(); this.targetFill.material.dispose();
    }
    this.stars.children[0].material.dispose();
    if (this.custom) this.custom.mats.forEach((m) => m.dispose());
  }
}
