import * as THREE from 'three';
import { ToonMaterial, addOutline, FACE_PUSH } from '../systems/Materials.js';
import { OUTLINE } from '../data/palette.js';
import { lerpAngle } from './Player.js';
import { TIERS } from '../data/enemies.js';
import { enemyHealthMult, enemyDamageMult } from '../data/scaling.js';
import { SPAWNS } from '../data/spawns.js';
import { Models, mergePrimitiveGroups } from '../systems/Models.js';
import { Settings } from '../systems/Settings.js';
import { makeRig } from './EnemyRig.js';
import { DESERT_AI } from './desertAI.js';
import { FROST_AI } from './frostAI.js';
import { glowTexture } from '../systems/World.js';
import { STUN_BAR, REACTIONS } from '../data/combat.js';
import { makeDissolvable } from '../systems/Dissolve.js';
import { GROUPS } from '../data/groups.js';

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
    this.position = new THREE.Vector3(x, 0, z);
    this.home = this.position.clone();
    this.scale = T.scale;
    this.radius = def.radius * T.scale;
    this.maxHealth = Math.round(def.health * enemyHealthMult(this.level) * T.health * Settings.difficulty.enemyHealth);
    this.health = this.maxHealth;
    this.damageMult = enemyDamageMult(this.level) * T.damage;
    this.speed = this.baseSpeed = def.speed * T.speed;
    this.aggro = def.aggroRange * SPAWNS.aggroScale; // ab hier bemerkt er die Figur
    this.name = this.tierId === 'elite' && def.eliteName ? def.eliteName : T.name ? `${T.name} ${def.name}` : def.name;
    this.isWolf = def.ai === 'prowl';
    // Schattenwolf: liegt zuerst als Schattenpfütze am Boden und taucht erst auf, wenn er die Figur bemerkt
    this.hidden = this.isWolf;
    this.emergeT = 0;
    this.packBuff = 0;          // > 0: Rudelführer Silberzahn ist in der Nähe (stärker, schneller)
    this.shellT = 0;            // Panzerschnecke: Zeit im Haus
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
    // Betäubungsleiste (src/data/combat.js → STUN_BAR): 0..100, voll = schwer betäubt (brokenT)
    this.stunBar = 0; this.stunHitT = 0; this.brokenT = 0; this.stunCd = 0;
    this.flinchT = 0;                        // leichter Treffer: kurzes Zucken
    this.flyV = new THREE.Vector3();         // weggeschleudert: Flug-/Rollgeschwindigkeit
    this.tumble = 0; this.rolling = 0;       // Überschlag-Winkel, Rollen am Boden
    this.lastHit = new THREE.Vector3(0, 0, 1);   // Richtung des letzten Treffers (für den Fall beim Besiegen)
    this.lastKnock = 1;
    this.events = [];                        // für den EnemyManager: { type: 'shot'|'land', ... }

    this.mesh = this._build();
    this.mesh.position.copy(this.position);
    this.mesh.scale.setScalar(T.scale);
    scene.add(this.mesh);
    // Wüsten- und Frostgegner: eigenes Verhalten (src/entities/desertAI.js, frostAI.js)
    this.ai = DESERT_AI[def.ai] || FROST_AI[def.ai] || null;
    this.ai?.init(this);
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
    const builders = { mushroom: this._mushroom, dandelion: this._dandelion, spider: this._spider };
    const info = (builders[this.def.model] || this._blob).call(this);
    this.top = info.top; // Höhe des Kopfes (für Krone, Sterne, Lebensbalken)
    this.bodyGroup.traverse((o) => { if (o.isMesh && o.material !== SHARED.white && o.material !== SHARED.black && o.material !== SHARED.brow && o.material !== SHARED.glint) o.castShadow = true; });

    // Blender-Modell vorhanden? Dann Platzhalter ausblenden (Animationen wie Hüpfen/Stauchen
    // wirken weiter, weil das Modell im selben bodyGroup hängt)
    const custom = Models.create(this.def.id);
    if (custom) {
      g.traverse((o) => { if (o.isMesh) o.visible = false; });
      // Stufen-Teile: tier2_* ab Stufe 2, elite_* nur Elite (die anderen ganz entfernen: spart Zeichenaufrufe)
      const drop = [];
      custom.object.traverse((o) => {
        const n = (o.name || '').toLowerCase();
        if ((n.startsWith('tier2_') && this.tierId === 'normal') || (n.startsWith('elite_') && this.tierId !== 'elite')) drop.push(o);
      });
      drop.forEach((o) => o.parent?.remove(o));
      // Mehrfarbige Teile zu je einem Mesh verbinden (weniger Draw Calls, Bewegung bleibt)
      mergePrimitiveGroups(custom.object, custom.mats);
      this.bodyGroup.add(custom.object);
      // Leuchtende Augen/Sporen/Kristalle: je Stufe heller
      const glowK = { normal: 0.55, strong: 0.85, elite: 1.15 }[this.tierId] || 0.55;
      this.glowMats = custom.mats.filter((m) => /^glow/i.test(m.name || '') && m.emissive);
      for (const m of this.glowMats) {
        m.emissive.copy(m.color); m.emissiveIntensity = glowK;
        m.userData.glow0 = m.emissiveIntensity;
      }
      this.mats = custom.mats.filter((m) => m.emissive && !this.glowMats.includes(m));
      this.rig = makeRig(this.def.model, custom);
      // Kontur: Leuchtteile (Augen, Sporen, Kristalle) bleiben ohne Rand; dünnere Stufen-Kontur bei den
      // neuen, feingliedrigen Modellen (lange Beine, Stacheln, Schwaden)
      const fine = !!this.rig;
      addOutline(custom.object, { color: this.tier.outline ?? OUTLINE.color, push: FACE_PUSH,
        width: this.tier.outline ? (fine ? 0.032 : 0.06) : OUTLINE.width,
        skip: (m) => /^(glow|mist)/i.test(m.material?.name || '') });   // Nebel (Frostgeist) ohne Rand
      this.custom = custom;
      this.anim = custom.anim;
      this.top = custom.height;
    }

    // Kontur: normal dunkel, starke/Elite-Gegner dick in der Stufenfarbe (blau/gelb)
    if (!custom) addOutline(this.bodyGroup.parent, { color: this.tier.outline ?? OUTLINE.color, width: this.tier.outline ? 0.07 : OUTLINE.width, push: FACE_PUSH });
    // Krone für Elite-Gegner (den Rudelführer erkennt man an Mähne und Glutaugen – keine Krone)
    if (this.tierId === 'elite' && !this.isWolf) {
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

    if (this.isWolf) this._buildShadow(g);

    // Warnring am Boden vorne (Schubser)
    this.warn = new THREE.Mesh(new THREE.RingGeometry(0.2, 1, 24),
      new THREE.MeshBasicMaterial({ color: 0xff7a3a, transparent: true, opacity: 0, depthWrite: false }));
    this.warn.rotation.x = -Math.PI / 2; this.warn.position.y = 0.06;
    this.warn.visible = false;
    g.add(this.warn);
    // Warnstreifen (Rollangriff) – zeigt genau den Weg
    if (this.def.ai === 'charge' || this.def.roll) {
      const R = this.def.charge || this.def.roll;
      const len = R.speed * R.time;
      this.strip = new THREE.Mesh(new THREE.PlaneGeometry(1.3, len),
        new THREE.MeshBasicMaterial({ color: 0xff5a3a, transparent: true, opacity: 0, depthWrite: false }));
      this.strip.rotation.x = -Math.PI / 2;
      this.strip.position.set(0, 0.07, len / 2 / this.scale);
      this.strip.visible = false;
      this.strip.scale.set(1 / this.scale, 1 / this.scale, 1);
      g.add(this.strip);
    }
    // Zielkreis (Sprung) – liegt in der Welt, nicht am Gegner
    if (this.def.ai === 'leap' || this.def.ai === 'prowl' || this.def.ring) {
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
    // Betäubungsleiste darunter (füllt sich durch starke Treffer, goldgelb; voll = schwer betäubt)
    this.stunBg = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.07), new THREE.MeshBasicMaterial({ color: 0x222233, depthTest: false }));
    this.stunBg.position.y = -0.11;
    this.stunFill = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.04).translate(0.47, 0, 0), new THREE.MeshBasicMaterial({ color: 0xf2c84a, depthTest: false }));
    this.stunFill.position.set(-0.47, -0.11, 0.001);
    this.stunBg.renderOrder = 10; this.stunFill.renderOrder = 11;
    this.stunBg.visible = this.stunFill.visible = false;
    this.hpBar.add(this.stunBg, this.stunFill);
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

  /** Platzhalter, falls ein Blender-Modell fehlt (Schnecke, Schattenwolf): ein dunkler Klumpen mit Augen */
  _blob() {
    const c = this.def.colors;
    const m = this._mat(Object.values(c)[0]);
    const body = new THREE.Mesh(GEO.fluff, m);
    body.scale.set(0.42, 0.34, 0.55); body.position.y = 0.36;
    this.bodyGroup.add(body);
    this.outlined.push(body);
    this._face(0.46, 0.42, 0.12, 0.9, true);
    return { top: 0.8 };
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
  takeDamage(amount, fromPos, feel = null, feelId = null) {
    if (this.dead) return;
    // Richtung des Treffers merken (Fall beim Besiegen, Wegschleudern)
    if (fromPos) {
      const ax = this.position.x - fromPos.x, az = this.position.z - fromPos.z, l = Math.hypot(ax, az);
      if (l > 1e-3) this.lastHit.set(ax / l, 0, az / l);
    }
    this.lastKnock = feel?.knock ?? 1;
    if (feel && !feel.stagger) this.flinchT = REACTIONS.flinch.time;   // leichter Treffer: kurzes Zucken
    if (this.ai) { if (this.state === 'idle' || this.hidden) this.ai.wake(this, true); }
    else if (this.hidden) this._emerge();
    if (this.def.shell && !this.inShell && Math.random() < this.def.shell.afterHitChance) this.shellT = this.def.shell.time;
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
      // Finisher/Stampfen: weggeschleudert – fliegt durch die Luft, überschlägt sich, rollt aus, prallt von Wänden ab
      const L = REACTIONS.launch, lk = (L.feels[feelId] || 0) * (L.tiers[this.tierId] || 0);
      if (lk > 0 && !this.ai?.noLaunch) this.launch(away, lk);
    }
    // Ein Treffer bricht einen gerade erst angekündigten Schubser ab (nur bei normalen Nahkämpfern)
    if (this.def.ai === 'melee' && this.tierId === 'normal' && this.state === 'windup' && this.stateTimer > this.def.windup * 0.5) {
      this._setState('recover', 0.4);
    } else if (this.state === 'idle') this._setState('chase', 0);
    if (this.health <= 0) this.dead = true;
  }

  /** Wegschleudern (k = Stärke 0..1): Flug mit Überschlag, Aufprall, Rollen */
  launch(dir, k = 1) {
    const L = REACTIONS.launch, s = 1 / Math.max(0.8, this.scale);
    this.flyV.set(dir.x, 0, dir.z).multiplyScalar(L.speed * k * s);
    this.airV = Math.max(this.airV || 0, L.up * k * s);
    this.airY = Math.max(this.airY || 0, 0.01);
    this.knock.set(0, 0, 0);
    this.facing = Math.atan2(-dir.x, -dir.z);   // schaut zur Figur → überschlägt sich nach hinten
    this.flying = true;
    if (this.state === 'windup' || this.state === 'chase') this._setState('recover', 0.6);
  }

  /** Schwer betäubt? (nimmt mehr Schaden, siehe STUN_BAR.vulnerable) */
  get isBroken() { return this.brokenT > 0; }

  /**
   * Betäubungsleiste füllen. @returns true, wenn sie gerade voll wurde (schwere Betäubung beginnt)
   * fill = Prozent vor Stufen-Faktor
   */
  addStun(fill) {
    if (this.dead || this.brokenT > 0 || this.stunCd > 0) return false;
    this.stunBar = Math.min(100, this.stunBar + fill * (STUN_BAR.tier[this.tierId] ?? 1));
    this.stunHitT = STUN_BAR.decayAfter;
    if (this.stunBar < 100) return false;
    this.stunBar = 0;
    this.brokenT = this.brokenMax = STUN_BAR.time[this.tierId] ?? 2;
    this.applyStun(this.brokenMax / (this.tierId === 'elite' ? 0.5 : 1));   // Elite halbiert in applyStun
    this.flash = 0.35;
    this.hpBar.visible = true;
    return true;
  }

  applySlow(amount, time) { this.slowAmount = amount; this.slowTimer = Math.max(this.slowTimer, time); }
  applyRoot(time) { this.rootTimer = Math.max(this.rootTimer, time); }
  applyStun(time) {
    this.stunTimer = Math.max(this.stunTimer, time * (this.tierId === 'elite' ? 0.5 : 1)); // Elite: halb so lange
    if (this.state === 'windup') this._setState('recover', 0.2); // Angriff abgebrochen
  }

  _setState(s, t) { this.state = s; this.stateTimer = t; }

  /** Panzerschnecke im Haus: nach ihrem Angriff und manchmal nach einem Treffer (weniger Schaden) */
  get inShell() { return !!this.def.shell && (this.state === 'recover' || this.shellT > 0); }

  /** Schattenwolf steigt aus seiner Schattenpfütze (mit verzerrtem Heulen) */
  _emerge() {
    if (!this.hidden) return;
    this.hidden = false;
    this.emergeT = this.emergeMax = 0.9;
    this._setState('emerge', 0.9);
    this.lurkT = 0.6 + Math.random();
    this.circleSide = Math.random() < 0.5 ? 1 : -1;
    this.events.push({ type: 'howl', at: this.position.clone() });
  }

  _rollDamage() {
    const d = this.def.damage;
    const pack = this.packBuff && this.def.pack ? 1 + this.def.pack.damage : 1;   // Rudelführer in der Nähe
    const aura = this.auraBuff ? 1 + GROUPS.aura.damage : 1;                       // Elite-Aura der Gruppe
    return Math.round((d[0] + Math.random() * (d[1] - d[0])) * this.damageMult * pack * aura);
  }

  /**
   * Lenkt die Bewegung zum eigenen Platz in der Gruppe (Winkel slotAngle rund um die Figur).
   * Nahkämpfer laufen erst seitlich um die Figur herum (umzingeln), dann heran.
   * Fernkämpfer wandern im Wunschabstand seitlich, statt still zu stehen.
   */
  _groupSteer(dt, toPlayer, dist, reach, moveDir, moveSpeed) {
    const G = GROUPS, a = Math.atan2(-toPlayer.z, -toPlayer.x);   // eigener Winkel rund um die Figur
    let diff = this.slotAngle - a;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    const side = Math.sign(diff) || 1;
    const tang = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));   // Richtung „Winkel wird größer“
    if (this.def.keepDistance) {
      if (moveSpeed > 0) return null;                               // läuft gerade heran oder weicht zurück
      this.strafeT = (this.strafeT ?? 0) - dt;
      if (this.strafeT <= 0) {
        const [lo, hi] = G.ranged.switchEvery;
        this.strafeT = lo + Math.random() * (hi - lo);
        this.strafeSide = Math.random() < 0.5 ? -1 : 1;
      }
      const dir = tang.multiplyScalar(Math.abs(diff) > 0.15 ? side : this.strafeSide);
      this.strafing = true;
      return { moveDir: dir.normalize(), moveSpeed: this.speed * G.ranged.strafe };
    }
    if (moveSpeed <= 0) return null;
    const ringR = reach * G.surround.ring;
    let want;
    if (Math.abs(diff) > 0.45) {
      // seitlich um die Figur herum zum eigenen Platz (nicht mitten hindurch), knapp außer Reichweite
      const keep = Math.max(ringR + 1.3, Math.min(dist, 3.6));
      want = tang.multiplyScalar(side).addScaledVector(toPlayer, THREE.MathUtils.clamp((dist - keep) * 0.6, -1, 1) / Math.max(0.1, dist));
    } else {
      want = toPlayer.clone().add(new THREE.Vector3(Math.cos(this.slotAngle) * ringR, 0, Math.sin(this.slotAngle) * ringR));
    }
    if (want.lengthSq() < 0.0001) return null;
    want.normalize();
    const dir = moveDir.clone().normalize().lerp(want, G.surround.steer).normalize();
    return { moveDir: dir, moveSpeed: moveSpeed * G.press };
  }

  /** Sichtbare Elite-Aura: Ring um den Elite-Gegner, Leuchten unter gestärkten Gruppenmitgliedern */
  _updateAura(dt) {
    const A = GROUPS.aura, src = this.auraSource && !this.dead && !this.hidden, buffed = this.auraBuff && !this.dead;
    if (!src && !buffed && !this.auraFx) return;
    if (!this.auraFx) {
      const tex = glowTexture();
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 48), new THREE.MeshBasicMaterial({ color: A.color,
        transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2;
      const halo = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40), ring.material.clone());
      halo.rotation.x = -Math.PI / 2;
      const disc = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, color: A.color,
        transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      disc.rotation.x = -Math.PI / 2;
      ring.renderOrder = halo.renderOrder = disc.renderOrder = 2;
      this.scene.add(ring, halo, disc);
      this.auraFx = { ring, halo, disc, k: 0 };
    }
    const F = this.auraFx;
    F.k = THREE.MathUtils.clamp(F.k + ((src || buffed) ? dt : -dt) * 3, 0, 1);
    const p = this.position, pulse = 0.75 + Math.sin(this.time * 4) * 0.25, y = 0.05;
    // Elite: großer Ring (Reichweite der Aura) + helles Leuchten; Mitglied: kleines Leuchten
    F.ring.visible = F.halo.visible = !!src;
    if (src) {
      F.ring.position.set(p.x, y, p.z);
      F.ring.scale.setScalar(A.radius * (0.97 + Math.sin(this.time * 2) * 0.03));
      F.ring.material.opacity = A.ring * F.k * pulse;
      F.halo.position.set(p.x, y + 0.005, p.z);
      F.halo.scale.setScalar(this.radius * 1.7 * (1 + Math.sin(this.time * 5) * 0.06));
      F.halo.material.opacity = A.halo * F.k * pulse;
    }
    F.disc.position.set(p.x, y + 0.01, p.z);
    F.disc.scale.setScalar((src ? 3.2 : 2.4) * this.radius);
    F.disc.material.opacity = (src ? 0.7 : 0.5) * F.k * pulse;
    if (buffed && Math.random() < dt * 6) this.events.push({ type: 'auraMote', at: p.clone() });
    if (F.k <= 0 && !src && !buffed) this._dropAura();
  }

  _dropAura() {
    if (!this.auraFx) return;
    for (const m of [this.auraFx.ring, this.auraFx.halo, this.auraFx.disc]) { this.scene.remove(m); m.geometry.dispose(); m.material.dispose(); }
    this.auraFx = null;
  }

  /** Aggro (z. B. wenn die Gruppe angegriffen wird) */
  alert() {
    if (this.state !== 'idle' || !this._mayEngage()) return;
    if (this.ai) this.ai.wake(this, false);
    else if (this.hidden) this._emerge(); else this._setState('chase', 0);
  }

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
    if (d.pack) this.speed = this.baseSpeed * (1 + (this.packBuff ? d.pack.speed : 0));
    this.shellT = Math.max(0, this.shellT - dt);
    this.crouch = 0;

    // Betäubt: nichts tun, nur Sternchen über dem Kopf (ein Sprung/Rollen läuft aber zu Ende)
    this.stunTimer = Math.max(0, this.stunTimer - dt);
    const dizzy = this.state === 'recover' && (this.def.ai === 'charge' || this.dizzy) && this.stateTimer > 0.3;
    this.stars.visible = (this.stunTimer > 0 && !(this.frozenT > 0)) || dizzy;   // im Eisblock keine Sternchen
    if (this.stars.visible) this.stars.rotation.y += dt * 5;
    if ((this.stunTimer > 0 || this.flying) && this.state !== 'action') {
      this.stateTimer = Math.max(this.stateTimer, 0.1);
    } else if (this.ai) {
      const r = this.ai.update(this, dt, { player, toPlayer, dist, canSee, reach, world });
      moveDir = r.moveDir; moveSpeed = r.moveSpeed; attackDamage = r.damage || 0;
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
        if (this.hidden) moveSpeed = 0;   // Schattenpfütze bleibt liegen
        if (canSee && dist < this.aggro && this._mayEngage()) {
          if (this.hidden) this._emerge(); else this._setState('chase', 0);
        }
        break;

      case 'emerge':
        // Steigt aus der Pfütze, schaut die Figur an
        moveDir = toPlayer.clone().normalize();
        if (this.stateTimer <= 0) this._setState('chase', 0);
        break;

      case 'chase':
        if (!canSee || dist > this.aggro * SPAWNS.leash) { this._setState('idle', 1); break; }
        moveDir = toPlayer.clone().normalize(); moveSpeed = this.speed;
        if (d.ai === 'ranged') {
          // Abstand halten: zu nah -> zurückweichen, passend -> stehen bleiben
          if (dist < d.keepDistance - 1.5) moveDir.negate(), moveSpeed = this.speed * 0.8;
          else if (dist < d.keepDistance + 0.5) moveSpeed = 0;
        }
        if (d.ai === 'prowl') {
          // Schattenwolf: geduckt im Kreis um die Figur schleichen, dann (einer nach dem anderen) anspringen
          const P = d.prowl;
          if (dist > P.circle + 1.4) break;          // erst heranrennen
          const tang = new THREE.Vector3(-toPlayer.z, 0, toPlayer.x).multiplyScalar(this.circleSide / Math.max(0.1, dist));
          moveDir = tang.addScaledVector(toPlayer, (dist - P.circle) * 0.5 / Math.max(0.1, dist)).normalize();
          moveSpeed = this.speed * 0.42;
          this.crouch = 1;
          this.lurkT -= dt;
          if (this.lurkT <= 0 && (!this.manager || this.manager.packFree(this))) this._startWindup(player, toPlayer);
          break;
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
        if (this.def.shell) moveSpeed = 0;   // Schnecke bleibt im Haus
        if (d.ai === 'prowl' && dist < d.prowl.circle) {
          // nach dem Biss zurück in den Schatten-Kreis
          moveDir = toPlayer.clone().normalize().negate(); moveSpeed = this.speed * 0.55; this.crouch = 0.6;
        }
        if (this.stateTimer <= 0) {
          this._setState(canSee && dist < this.aggro * SPAWNS.leash ? 'chase' : 'idle', 0.5);
          if (d.prowl) { this.lurkT = d.prowl.lurk[0] + Math.random() * (d.prowl.lurk[1] - d.prowl.lurk[0]); if (Math.random() < 0.5) this.circleSide *= -1; }
        }
        break;
    }

    // Gruppentaktik (EnemyManager._groupTactics): umzingeln, seitlich ausweichen, nach vorne drängen
    this.strafing = false;
    if (this.slotAngle != null && this.state === 'chase' && this.stunTimer <= 0 && moveDir) {
      const st = this._groupSteer(dt, toPlayer, dist, reach, moveDir, moveSpeed);
      if (st) { moveDir = st.moveDir; moveSpeed = st.moveSpeed; }
    }
    if (this.auraBuff) moveSpeed *= 1 + GROUPS.aura.speed;   // Elite-Aura
    this._updateAura(dt);

    // Zustände: verlangsamt / festgehalten
    this.slowTimer = Math.max(0, this.slowTimer - dt);
    this.rootTimer = Math.max(0, this.rootTimer - dt);
    if (this.slowTimer > 0) moveSpeed *= 1 - this.slowAmount;
    if (this.rootTimer > 0) moveSpeed = 0;
    if (this.shellT > 0) moveSpeed = 0;

    // Bewegung + Rückstoß
    if (moveDir && moveSpeed > 0) this.position.addScaledVector(moveDir, moveSpeed * dt);
    if (moveDir && moveDir.lengthSq() > 0 && this.state !== 'action') {
      // Schattenwolf schaut beim Umkreisen und Zurückweichen die Figur an
      const look = (this.isWolf && (this.crouch > 0 || this.state === 'emerge')) || this.strafing ? toPlayer : moveDir;
      this.facing = lerpAngle(this.facing, Math.atan2(look.x, look.z), Math.min(1, 8 * dt));
    }
    // Rauchspur hinter rennenden Schattenwölfen
    if (this.isWolf && !this.hidden && (moveSpeed > 1.5 || this.state === 'action')) {
      this.smokeAcc = (this.smokeAcc || 0) + dt;
      while (this.smokeAcc > 0.045) {
        this.smokeAcc -= 0.045;
        this.events.push({ type: 'smoke', at: new THREE.Vector3(this.position.x, 0.35 * this.scale + (this.jumpY || 0), this.position.z), big: this.tierId !== 'normal' });
      }
    }
    this.position.addScaledVector(this.knock, dt);
    this.knock.multiplyScalar(Math.exp(-10 * dt));
    if (this.flying) this.position.addScaledVector(this.flyV, dt);
    const preX = this.position.x, preZ = this.position.z;
    world.resolveCollision(this.position, this.radius);
    if (this.flying) this._bounceWall(preX, preZ);

    this._animate(dt, moveSpeed);
    this.mesh.position.copy(this.position);
    if (this.state === 'action' && (d.ai === 'leap' || d.ai === 'prowl')) this.mesh.position.y = this.jumpY;
    if (this.flyY) this.mesh.position.y += this.flyY;   // Geier in der Luft
    // Hochgeschleudert (Bodenstampfen): kurzer Flug, Landung mit Staub
    if (this.airV || this.airY) {
      this.airV = (this.airV || 0) - 24 * dt;
      this.airY = (this.airY || 0) + this.airV * dt;
      if (this.airY <= 0) {
        const L = REACTIONS.launch, v = -this.airV;
        this.airY = 0; this.airV = 0; this.hitSq = 0.3; this.hitPow = 0.8;
        if (this.flying) {
          this.events.push({ type: 'thud', at: this.position.clone(), big: v > 6 });
          if (v > 4) this.airV = v * L.bounce;            // abprallen
          else this.rolling = 1;                          // ausrollen
          this.flyV.multiplyScalar(0.75);
        }
      }
      this.mesh.position.y += this.airY;
    }
    this._updateReactions(dt);
    this.mesh.rotation.y = this.facing;
    // Lebensbalken zur Kamera drehen
    if (this.hpBar.visible) {
      this.hpBar.quaternion.copy(this.mesh.quaternion).invert().multiply(camera.quaternion);
      const f = Math.max(0, this.health / this.maxHealth);
      this.hpFill.scale.x = f; this.hpFill.position.x = -(1 - f) * 0.47;
      // Betäubungsleiste: nur sichtbar, wenn sie sich füllt oder der Gegner schwer betäubt ist
      const sb = this.brokenT > 0 ? this.brokenT / this.brokenMax : this.stunBar / 100;
      this.stunBg.visible = this.stunFill.visible = sb > 0.005;
      this.stunFill.scale.x = Math.max(0.001, sb);
      this.stunFill.material.color.setHex(this.brokenT > 0 ? (Math.sin(this.time * 18) > 0 ? 0xffffff : 0xffd75a) : 0xf2c84a);
    }
    return attackDamage;
  }

  /** Weggeschleudert gegen ein Hindernis/den Rand: abprallen (Geschwindigkeit an der Wand spiegeln) */
  _bounceWall(preX, preZ) {
    const nx = this.position.x - preX, nz = this.position.z - preZ, l = Math.hypot(nx, nz);
    if (l < 1e-4) return;
    const ux = nx / l, uz = nz / l, vn = this.flyV.x * ux + this.flyV.z * uz;
    if (vn >= 0) return;
    const sp = this.flyV.length();
    this.flyV.x -= (1 + REACTIONS.launch.wall) * vn * ux;
    this.flyV.z -= (1 + REACTIONS.launch.wall) * vn * uz;
    if (sp > 2.5) { this.hitSq = 0.3; this.hitPow = 1.2; this.events.push({ type: 'thud', at: this.position.clone(), wall: true, big: sp > 6 }); }
  }

  /**
   * Treffer-Reaktionen über der eigentlichen Animation:
   *   Zucken (leichter Treffer), Überschlag in der Luft, Ausrollen am Boden,
   *   Taumeln bei schwerer Betäubung, Betäubungsleiste leert sich langsam
   */
  _updateReactions(dt) {
    const B = this.bodyGroup, L = REACTIONS.launch;
    // Betäubungsleiste
    this.stunCd = Math.max(0, this.stunCd - dt);
    if (this.brokenT > 0) {
      this.brokenT = Math.max(0, this.brokenT - dt);
      if (this.brokenT === 0) this.stunCd = STUN_BAR.cooldown[this.tierId] ?? 1;
    }
    this.stunHitT = Math.max(0, this.stunHitT - dt);
    if (this.stunHitT === 0 && this.stunBar > 0) this.stunBar = Math.max(0, this.stunBar - STUN_BAR.decay * dt);
    // Zucken: kurz nach hinten weg
    if (this.flinchT > 0) {
      this.flinchT = Math.max(0, this.flinchT - dt);
      const k = this.flinchT / REACTIONS.flinch.time;
      B.rotation.x -= Math.sin(k * Math.PI) * REACTIONS.flinch.angle;
    }
    // Schwer betäubt: schwankt im Kreis, Kopf hängt
    if (this.brokenT > 0) {
      const w = Math.min(1, (this.brokenMax - this.brokenT) * 4, this.brokenT * 3);
      B.rotation.z = Math.sin(this.time * 4.2) * 0.16 * w;
      B.rotation.x += (0.12 + Math.cos(this.time * 4.2) * 0.08) * w;
    } else if (B.rotation.z && !this.flying) B.rotation.z = 0;
    // Weggeschleudert: Überschlag um die eigene Mitte, danach ausrollen und wieder aufstehen
    if (this.flying) {
      const sp = this.flyV.length();
      if (this.airY > 0 || this.airV > 0) this.tumble += L.spin * dt * Math.min(1, sp / 4 + 0.3);
      else if (this.rolling) {
        this.flyV.multiplyScalar(Math.exp(-L.friction * dt));
        this.tumble += (sp * dt / Math.max(0.3, this.top * 0.4)) * L.roll;
        if (sp < 0.6) {
          this.rolling = 0; this.flying = false; this.flyV.set(0, 0, 0);
          // auf die Füße: weiter bis zur nächsten ganzen Drehung, dann aufrichten
          this.standTo = Math.ceil(this.tumble / (Math.PI * 2) - 0.15) * Math.PI * 2;
          this._setState('recover', 0.6);
        }
      }
    } else if (this.standTo !== undefined) {
      this.tumble += Math.min(dt * 7, this.standTo - this.tumble);
      if (this.standTo - this.tumble < 0.01) { this.tumble = 0; this.standTo = undefined; this.hitSq = 0.3; this.hitPow = 1; }
    }
    if (this.tumble) {
      const c = this.top * 0.45, a = -this.tumble;   // um die Körpermitte drehen, nicht um die Füße
      B.rotation.x = a;
      B.position.y += c - c * Math.cos(a);
      B.position.z = -c * Math.sin(a);
    } else if (B.position.z) B.position.z = 0;
  }

  /** Besiegt: fällt mit Wucht in Schlagrichtung, bleibt kurz liegen und löst sich dann von außen nach innen auf */
  startDeath() {
    const D = REACTIONS.death;
    this.hpBar.visible = false; this.stars.visible = false; this.warn.visible = false;
    if (this.targetRing) this.targetRing.visible = this.targetFill.visible = false;
    this.deathT = 0;
    // Fall-Richtung relativ zur Figur: Kopf kippt in Schlagrichtung
    const rel = Math.atan2(this.lastHit.x, this.lastHit.z) - this.facing;
    this.fallAxis = new THREE.Vector3(Math.cos(rel), 0, -Math.sin(rel));   // Achse quer zur Fallrichtung
    this.deathV = this.lastHit.clone().multiplyScalar(D.push * Math.min(1.6, this.lastKnock) / Math.max(0.8, this.scale));
    if (this.flying) this.deathV.addScaledVector(this.flyV, 0.5);
    // Treffer-/Zustandsfarbe zurücksetzen (sonst bleibt das weiße Aufblitzen stehen)
    for (const m of this.mats) if (m.userData.baseEm !== undefined) m.emissive.setHex(m.userData.baseEm);
    this.deathY = this.mesh.position.y - this.position.y;
    this.deathVy = this.flying ? this.airV : 2.2;
    this.fallFrom = this.bodyGroup.quaternion.clone();
    this.bodyGroup.rotation.z = 0;
    this.dissolver = makeDissolvable(this.mesh, this.top * this.scale * 0.75, this.def.dissolveEdge ?? 0xfff0c8);
    this.dissolveKind = REACTIONS.dissolveFx[this.def.id] || 'dust';
  }

  /** @returns {boolean} true, wenn ganz aufgelöst */
  updateDeath(dt, world, fx, shadowFx) {
    const D = REACTIONS.death, t = (this.deathT += dt);
    // Rutschen + kleiner Hüpfer, mit Wänden
    this.deathV.multiplyScalar(Math.exp(-5 * dt));
    this.position.addScaledVector(this.deathV, dt);
    world.resolveCollision(this.position, this.radius * 0.7);
    this.deathVy -= 22 * dt;
    this.deathY = Math.max(0, this.deathY + this.deathVy * dt);
    if (this.deathY === 0 && this.deathVy < 0) {
      if (this.deathVy < -4) { this.deathVy *= -0.25; fx?.dust({ x: this.position.x, z: this.position.z }, 5, { low: true }); }
      else this.deathVy = 0;
    }
    this.mesh.position.set(this.position.x, this.position.y + this.deathY, this.position.z);
    // Umfallen: schnell, mit kleinem Nachfedern
    const f = Math.min(1, t / D.fall), ease = f < 1 ? f * f : 1 + Math.sin(Math.min(1, (t - D.fall) / 0.25) * Math.PI) * 0.06;
    const q = this._dq ||= new THREE.Quaternion();
    q.setFromAxisAngle(this.fallAxis, ease * Math.PI * 0.48);
    this.bodyGroup.quaternion.copy(q);
    const c = this.top * 0.3;
    this.bodyGroup.position.set(0, -Math.sin(ease * Math.PI * 0.48) * c * 0.3, 0);
    if (this.anim) this.anim.update(dt * 0.3);
    // Auflösen von außen nach innen
    const k = Math.max(0, (t - D.fall - D.lie) / D.dissolve);
    const center = this._dc ||= new THREE.Vector3();
    center.set(this.position.x + this.lastHit.x * this.top * this.scale * 0.35, this.mesh.position.y + this.top * this.scale * 0.2, this.position.z + this.lastHit.z * this.top * this.scale * 0.35);
    this.dissolver?.set(Math.min(1, k), center);
    if (k > 0 && k < 1) {
      const at = { x: center.x, y: center.y, z: center.z }, r = this.top * this.scale * 0.5 * (1 - k * 0.6);
      if (this.dissolveKind === 'shadow') shadowFx?.smoke(at, 1, { size: 0.7 * this.scale, spread: r, up: 0.9, life: 0.9, alpha: 0.6 });
      else if (Math.random() < 0.8) fx?.motes(at, this.dissolveKind, 2, r);
    }
    return k >= 1;
  }

  /** Angriff ankündigen – je nach Verhalten unterschiedlich */
  _startWindup(player, toPlayer) {
    const d = this.def;
    this._setState('windup', d.windup);
    this.windupT = d.windup;
    if (d.ai === 'charge') {
      this.lockDir.copy(toPlayer).normalize();
      this.facing = Math.atan2(this.lockDir.x, this.lockDir.z);
    } else if (d.ai === 'leap' || d.ai === 'prowl') {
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
    const windupK0 = this.state === 'windup' ? 1 - Math.max(0, this.stateTimer) / (this.windupT || d.windup) : 0;
    this.rig?.update(dt, this, { walking, windupK: windupK0, crouch: this.crouch });

    let sq = 1;
    const windupK = windupK0;
    this.bodyGroup.position.x = this.state === 'windup' ? Math.sin(this.time * 60) * 0.03 : 0;

    // --- Ankündigungen ---
    if (d.ai === 'melee' && this.state === 'windup') {
      sq = 1 - windupK * 0.25; // zusammenstauchen = "gleich springt er!"
      this.warn.material.opacity = 0.25 + windupK * 0.5;
      this.warn.scale.setScalar(((d.attackRange + 0.4) / this.scale) * (0.3 + windupK * 0.7));
      this.warn.position.set(0, 0.06, d.attackRange * 0.5 / this.scale);
    } else this.warn.material.opacity = Math.max(0, this.warn.material.opacity - dt * 4);
    if (this.ai) sq = this.ai.animate(this, dt, windupK);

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
      if (this.roller && this.state === 'action') { this.roller.rotation.x += dt * 22; this.roller.scale.setScalar(0.85); }
      else if (this.roller) { this.roller.rotation.x *= Math.exp(-dt * 10); this.roller.scale.setScalar(1); }
      this.feet.forEach((f) => { f.visible = this.state !== 'action'; });
    }
    if (d.ai === 'leap' || d.ai === 'prowl') {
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
    if (this.isWolf) this._animShadow(dt);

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

  /**
   * Schattenwolf: Schattenpfütze mit lauernden Augen, Auftauchen aus der Pfütze,
   * Aura des Rudelführers, hellere Augen in der Nähe des Rudelführers
   */
  _animShadow(dt) {
    const S = this.shadow;
    let rise = 0;      // 1 = ganz in der Pfütze versunken
    if (this.hidden) rise = 1;
    else if (this.state === 'emerge') rise = Math.max(0, this.stateTimer / (this.emergeMax || 0.9));
    this.bodyGroup.visible = rise < 0.999;
    this.bodyGroup.position.y -= rise * rise * 1.5;
    if (S) {
      const want = this.hidden ? 0.85 : rise > 0 ? 0.85 * rise + 0.2 : 0;
      S.puddle.material.opacity += (want - S.puddle.material.opacity) * Math.min(1, dt * 6);
      S.puddle.visible = S.puddle.material.opacity > 0.01;
      S.puddle.scale.setScalar(1 + Math.sin(this.time * 2.3) * 0.06);
      // zwei Augen glimmen in der Pfütze und blinzeln ab und zu
      const blink = Math.sin(this.time * 1.3 + this.home.x) > 0.96;
      S.eyes.visible = this.hidden && !blink;
      if (S.aura) {
        S.aura.material.opacity = 0.16 + Math.sin(this.time * 3) * 0.06;
        S.aura.rotation.z += dt * 0.4;
        S.aura.visible = !this.hidden;
      }
    }
    // Rudel-Stärkung: Augen leuchten heller
    const k = this.packBuff ? 1.7 + Math.sin(this.time * 8) * 0.2 : 1;
    for (const m of this.glowMats || []) m.emissiveIntensity = m.userData.glow0 * k;
  }

  /** Schattenpfütze, Augen darin, Aura (Rudelführer) */
  _buildShadow(g) {
    const tex = glowTexture();
    const puddle = new THREE.Mesh(new THREE.CircleGeometry(1.1, 24),
      new THREE.MeshBasicMaterial({ color: 0x0c0912, map: tex, transparent: true, opacity: 0.85, depthWrite: false }));
    puddle.rotation.x = -Math.PI / 2; puddle.position.y = 0.035; puddle.scale.z = 0.8;
    puddle.renderOrder = 1;
    const eyes = new THREE.Group();
    const eyeMat = new THREE.MeshBasicMaterial({ color: this.tierId === 'elite' ? 0xff5a2a : 0xc9a8ff });
    for (const sx of [-0.14, 0.14]) {
      const e = new THREE.Mesh(GEO.pupil, eyeMat);
      e.scale.set(1.3, 0.5, 0.7); e.position.set(sx, 0.07, 0.15); e.rotation.z = -sx * 2;
      eyes.add(e);
    }
    g.add(puddle, eyes);
    const S = { puddle, eyes, eyeMat };
    if (this.tierId === 'elite' && this.def.pack) {
      // Aura: dunkler, wabernder Ring – zeigt, wie weit der Rudelführer ihr Rudel stärkt
      const r = this.def.pack.radius / this.scale;
      S.aura = new THREE.Mesh(new THREE.RingGeometry(r * 0.94, r, 48),
        new THREE.MeshBasicMaterial({ color: 0x6a4a9a, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }));
      S.aura.rotation.x = -Math.PI / 2; S.aura.position.y = 0.04;
      g.add(S.aura);
    }
    this.shadow = S;
  }

  // =====================================================================
  //  Besiegt: Schattenwolf löst sich in Rauch auf (Frostgeist in Eisnebel, def.dissolveColors), die Augen erlöschen zuletzt
  // =====================================================================

  startDissolve() {
    this.dissolveT = 0;
    this.hpBar.visible = false; this.stars.visible = false; this.warn.visible = false;
    if (this.targetRing) this.targetRing.visible = this.targetFill.visible = false;
    if (this.shadow) { this.shadow.eyes.visible = false; if (this.shadow.aura) this.shadow.aura.visible = false; }
    this.bodyGroup.visible = true;
    // Augen (Glühmaterial unter „head“ / „elite_eyes“) bekommen ein eigenes Material, alles andere wird durchsichtig
    this.eyeMats = [];
    this.fadeMats = [];
    const root = this.custom?.object;
    root?.traverse((o) => {
      if (!o.isMesh) return;
      if (o.material?.userData?.isOutline) { o.visible = false; return; }
      let p = o, eye = false;
      while (p && p !== root) { if (/^(head|elite_eyes)/i.test(p.name || '')) eye = true; p = p.parent; }
      const glow = /^glow/i.test(o.material?.name || '');
      if (eye && glow) {
        o.material = o.material.clone();
        o.material.transparent = true;
        this.eyeMats.push(o.material);
      } else {
        o.material.transparent = true;
        if (!this.fadeMats.includes(o.material)) this.fadeMats.push(o.material);
      }
    });
  }

  /** @returns {boolean} true, wenn fertig aufgelöst */
  updateDissolve(dt, fx) {
    const t = (this.dissolveT += dt);
    const body = Math.max(0, 1 - t / 0.9);
    for (const m of this.fadeMats) m.opacity = body;
    const eye = t < 1.15 ? 1 : Math.max(0, 1 - (t - 1.15) / 0.35);
    for (const m of this.eyeMats) { m.opacity = eye; m.emissiveIntensity = (m.userData.glow0 || 1) * (1 + (1 - eye) * 1.5); }
    this.bodyGroup.position.y = -t * 0.12;
    this.bodyGroup.scale.set(1 + t * 0.15, Math.max(0.3, 1 - t * 0.4), 1 + t * 0.15);
    if (this.shadow) {
      this.shadow.puddle.visible = true;
      this.shadow.puddle.material.opacity = Math.min(0.8, t * 2) * (1 - Math.max(0, t - 1.1) / 0.4);
    }
    if (fx && t < 0.95) {
      const s = this.scale;
      fx.smoke({ x: this.position.x + (Math.random() - 0.5) * 0.8 * s, y: 0.3 + Math.random() * 0.8 * s, z: this.position.z + (Math.random() - 0.5) * 0.8 * s },
        2, { size: 1.0 * s, up: 1.2, life: 1.1, alpha: 0.75, color: this.def.dissolveColors?.[Math.random() < 0.3 ? 1 : 0] ?? (Math.random() < 0.3 ? 0x4a3f5e : 0x1e1924) });
    }
    return t > 1.5;
  }

  /** Weit weg: unsichtbar & ohne Berechnung */
  setAsleep(v) {
    if (this.asleep === v) return;
    this.asleep = v;
    this.mesh.visible = !v;
    if (v && this.state !== 'idle') { this._setState('idle', 1); this.position.copy(this.home); }
    if (v && this.isWolf) this.hidden = true;   // Schattenwolf lauert wieder in seiner Pfütze
    this.ai?.sleep?.(this, v);
  }

  dispose() {
    this._dropAura();
    this.scene.remove(this.mesh);
    this.mesh.traverse((o) => { if (o.isMesh && /_merged$/.test(o.name) && !o.userData.isOutlineHull) o.geometry.dispose(); });
    this.ai?.dispose?.(this);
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
    this.eyeMats?.forEach((m) => m.dispose());
    this.dissolver?.dispose();
    this.stunBg.geometry.dispose(); this.stunBg.material.dispose(); this.stunFill.geometry.dispose(); this.stunFill.material.dispose();
    if (this.shadow) {
      this.shadow.puddle.geometry.dispose(); this.shadow.puddle.material.dispose(); this.shadow.eyeMat.dispose();
      if (this.shadow.aura) { this.shadow.aura.geometry.dispose(); this.shadow.aura.material.dispose(); }
    }
  }
}
