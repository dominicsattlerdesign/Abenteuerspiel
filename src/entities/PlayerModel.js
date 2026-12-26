import * as THREE from 'three';
import { familyOfModel } from '../data/items.js';
import { ToonMaterial, addOutline, FACE_PUSH } from '../systems/Materials.js';
import { Models } from '../systems/Models.js';
import { heroPartFilter, heroAnims, heroGear, CLASS_LOOK_DEFAULTS, FACE_PRESETS } from '../data/heroes.js';
import { Gear, gearSocket } from '../systems/Gear.js';
import { npcDef, npcModelKey, npcColors, npcPartFilter, npcAnims, npcFace, npcRegion } from '../data/npcs.js';
import { VILLAGER_ANIMS } from '../data/models.js';

/**
 * Baut die Spielfigur (oder einen Dorfbewohner). Liegt ein Blender-Modell für `modelKey`
 * in /assets/models/ (siehe src/data/models.js), wird es benutzt; sonst die Platzhalter-Figur
 * aus Grundformen – je nach Klasse mit passendem Hut und passender Waffe.
 *
 * @param {object} look  Aussehen aus CLASSES[x].look
 * @param {{skin:number,hair:number,cloth:number}} colors  Hex-Farben
 * @param {object} equip  angelegte Ausrüstung (färbt Helm, Rüstung, Handschuhe, Stiefel, Waffe)
 * @param {string|{hero:string}} [modelKey]  Schlüssel in MODELS (Bewohner) oder { hero: Klasse } für die
 *        Spielfigur aus held_m/held_w.glb (Körperform und Frisur stehen in colors.body / colors.hairStyle)
 * @returns Teile, die Player.js animiert (+ `custom`/`anim`, falls ein Blender-Modell geladen ist)
 */
export function buildCharacter(look, colors, equip = {}, modelKey = null) {
  const mat = (c, extra) => new ToonMaterial({ color: c, flatShading: true, ...extra });
  // Leuchten je nach Seltenheit: Legendäres glüht orange, Seltenes leicht golden
  const glow = (item) => item?.rarity === 'legendary' ? { emissive: 0xff7a00, emissiveIntensity: 0.55 }
    : item?.rarity === 'rare' ? { emissive: 0x806000, emissiveIntensity: 0.3 } : {};
  const itemMat = (item, fallback) => item ? mat(item.tint, glow(item)) : mat(fallback);
  const g = new THREE.Group();
  const body = new THREE.Group();
  const skin = mat(colors.skin), hair = mat(colors.hair), cloth = mat(colors.cloth);
  const leather = mat(0x6b4a2b), metal = mat(0xd5dde8), gold = mat(0xe0b040), wood = mat(0x8a5a32);

  // Körper
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 0.5, 4, 8), cloth);
  torso.position.y = 0.75;
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 10), leather);
  belt.position.y = 0.62;
  body.add(torso, belt);
  // Bei Zauberin/Druidin: Kleid-Saum
  if (look.longHair) {
    const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.55, 10, 1, true), cloth);
    skirt.position.y = 0.42;
    body.add(skirt);
  }

  // Kopf mit großen Kulleraugen
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), skin);
  head.position.y = 1.5;
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), hair);
  hairCap.position.y = 1.56; hairCap.rotation.x = -0.25;
  body.add(head, hairCap);
  if (look.longHair) {
    const back = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.4, 3, 8), hair);
    back.position.set(0, 1.2, -0.18); back.scale.set(1.1, 1, 0.6);
    body.add(back);
  }
  const eyeGeo = new THREE.SphereGeometry(0.075, 8, 6);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1d1d2b });
  const shineGeo = new THREE.SphereGeometry(0.025, 6, 4);
  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const sx of [-0.13, 0.13]) {
    const e = new THREE.Mesh(eyeGeo, eyeMat); e.position.set(sx, 1.52, 0.31);
    const s = new THREE.Mesh(shineGeo, shineMat); s.position.set(sx + 0.03, 1.55, 0.37);
    body.add(e, s);
  }
  // Rosige Wangen
  const blush = new THREE.MeshBasicMaterial({ color: 0xff9aa8, transparent: true, opacity: 0.6 });
  for (const sx of [-0.22, 0.22]) {
    const c = new THREE.Mesh(new THREE.CircleGeometry(0.06, 8), blush);
    c.position.set(sx, 1.43, 0.3); c.rotation.y = sx > 0 ? 0.6 : -0.6;
    body.add(c);
  }

  // Kopfbedeckung je nach Klasse
  if (look.hat === 'helmet') {
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.41, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2.2), itemMat(equip.helm, 0xd5dde8));
    helm.position.y = 1.58; helm.rotation.x = -0.2;
    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.45, 6), mat(0xe04a4a));
    plume.position.set(0, 2.02, -0.05); plume.rotation.x = -0.4;
    body.add(helm, plume);
  } else if (look.hat === 'wizard') {
    const hatMat = equip.helm ? itemMat(equip.helm) : cloth;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.05, 14), hatMat);
    brim.position.y = 1.74;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.8, 10), hatMat);
    cone.position.set(0, 2.12, -0.05); cone.rotation.x = -0.2;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.09), mat(0xffe14d, { emissive: 0x806000 }));
    star.position.set(0, 2.05, 0.22);
    body.add(brim, cone, star);
  } else if (look.hat === 'hood') {
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 8, 0, Math.PI * 2, 0, Math.PI / 1.7), itemMat(equip.helm, 0x3f7a3a));
    hood.position.set(0, 1.55, -0.04); hood.rotation.x = -0.45;
    const feather = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.5, 5), mat(0xff5a5a));
    feather.position.set(0.3, 1.9, -0.1); feather.rotation.z = -0.6;
    body.add(hood, feather);
  } else if (look.hat === 'wreath') {
    const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.06, 6, 16), mat(0x3fae5a));
    if (equip.helm) { // Stirnreif unter dem Blumenkranz
      const circlet = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.035, 5, 18), itemMat(equip.helm));
      circlet.position.y = 1.7; circlet.rotation.x = Math.PI / 2 - 0.2;
      body.add(circlet);
    }
    wreath.position.y = 1.78; wreath.rotation.x = Math.PI / 2 - 0.2;
    body.add(wreath);
    const flowerColors = [0xff7ab8, 0xffe14d, 0xffffff, 0xff9a3d];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 0), mat(flowerColors[i % 4]));
      f.position.set(Math.sin(a) * 0.34, 1.8 + Math.cos(a) * 0.06, Math.cos(a) * 0.34);
      body.add(f);
    }
  }

  // Körperrüstung: Schulterpolster + Brustplatte in der Farbe des Gegenstands
  if (equip.body) {
    const m = itemMat(equip.body);
    for (const sx of [-0.36, 0.36]) {
      const pad = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), m);
      pad.position.set(sx, 1.08, 0); pad.scale.set(1.2, 0.8, 1.2);
      body.add(pad);
    }
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.4, 0.38, 10, 1, true, -1.2, 2.4), m);
    plate.position.y = 0.88; plate.material.side = THREE.DoubleSide;
    body.add(plate);
  }
  // Handschuhe: farbige Hände
  const handMat = itemMat(equip.gloves, colors.skin);
  for (const sx of [-0.44, 0.44]) {
    const hand = new THREE.Mesh(new THREE.SphereGeometry(equip.gloves ? 0.12 : 0.1, 8, 6), handMat);
    hand.position.set(sx, 0.72, 0.08);
    body.add(hand);
  }

  // Waffenarm (rechts)
  const arm = new THREE.Group(); arm.position.set(0.45, 0.9, 0);
  const tip = new THREE.Object3D(); // Punkt, aus dem Geschosse kommen
  const weaponMat = equip.weapon ? itemMat(equip.weapon) : metal;
  if (look.weapon === 'sword') {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.9), weaponMat);
    blade.position.z = 0.55;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.08), gold);
    guard.position.z = 0.1;
    arm.add(blade, guard);
    tip.position.z = 1;
  } else if (look.weapon === 'staff') {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.5, 6), equip.weapon && equip.weapon.tier > 0 ? weaponMat : wood);
    stick.position.set(0, 0.25, 0.15);
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 1),
      new ToonMaterial({ color: look.orb, emissive: look.orb, emissiveIntensity: 0.7 }));
    orb.position.set(0, 1.05, 0.15);
    arm.add(stick, orb);
    tip.position.set(0, 1.05, 0.3);
  } else if (look.weapon === 'bow') {
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.035, 5, 14, Math.PI), equip.weapon && equip.weapon.tier > 0 ? weaponMat : wood);
    bow.rotation.set(0, Math.PI / 2, Math.PI / 2);
    bow.position.z = 0.3;
    const string = new THREE.Mesh(new THREE.BoxGeometry(0.01, 1.1, 0.01), mat(0xffffff));
    string.position.z = 0.3;
    arm.add(bow, string);
    arm.position.set(0.25, 0.95, 0.1);
    tip.position.z = 0.5;
    // Köcher auf dem Rücken
    const quiver = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.6, 6), leather);
    quiver.position.set(-0.15, 1.0, -0.38); quiver.rotation.z = 0.4;
    body.add(quiver);
  }
  arm.add(tip);
  // Legendäre Waffe: kleines Licht, das sie zusätzlich leuchten lässt
  if (equip.weapon?.rarity === 'legendary') {
    const light = new THREE.PointLight(0xff9a2a, 2, 3);
    light.position.copy(tip.position);
    arm.add(light);
  }

  // Schild am linken Arm (Ritter)
  if (look.shield) {
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.07, 10), mat(0x3f6fd0));
    shield.rotation.z = Math.PI / 2;
    shield.position.set(-0.47, 0.85, 0.1);
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), gold);
    boss.position.set(-0.52, 0.85, 0.1);
    body.add(shield, boss);
  }
  body.add(arm);

  // Füße für die Laufanimation
  const footGeo = new THREE.BoxGeometry(0.2, 0.15, 0.3);
  const footMat = itemMat(equip.boots, 0x5a3d24);
  const footL = new THREE.Mesh(footGeo, footMat); footL.position.set(-0.17, 0.08, 0);
  const footR = new THREE.Mesh(footGeo, footMat); footR.position.set(0.17, 0.08, 0);

  // Schwung-Effekt (heller Bogen), nur während des Nahkampf-Angriffs sichtbar
  const swoosh = new THREE.Mesh(
    new THREE.RingGeometry(1.3, 2.0, 20, 1, -1.3, 2.6),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
  swoosh.rotation.x = -Math.PI / 2; swoosh.rotation.z = Math.PI / 2;
  swoosh.position.y = 0.7;
  swoosh.visible = false;   // nur während eines Angriffs sichtbar (Player.js)

  g.add(body, footL, footR, swoosh);
  g.traverse((o) => { if (o.isMesh && o !== swoosh) o.castShadow = true; });

  // Leuchtring unter der Figur, damit Kinder sie immer schnell finden
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.7, 28),
    new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.55, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05;
  g.add(ring);

  // Aura für Stärkungen (Buffs), normalerweise unsichtbar
  const aura = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.95, 28),
    new THREE.MeshBasicMaterial({ color: 0xffd04a, transparent: true, opacity: 0, depthWrite: false }));
  aura.rotation.x = -Math.PI / 2; aura.position.y = 0.06;
  aura.visible = false;   // erst bei einer Stärkung sichtbar (Player.js); Bewohner brauchen sie nie
  g.add(aura);

  const parts = { group: g, body, arm, tip, footL, footR, swoosh, ring, aura, custom: null, anim: null };
  if (modelKey?.hero) useHeroModel(parts, modelKey.hero, look, colors, equip, glow);
  else if (modelKey?.npc) useNpcModel(parts, modelKey.npc);
  else if (modelKey) useCustomModel(parts, modelKey, colors, equip, glow);
  // dunkle Kontur (ART_STYLE.md); push: Hülle bleibt hinter Gesicht und Haaren (keine schwarzen Flecken)
  addOutline(body, { push: FACE_PUSH }); addOutline(footL); addOutline(footR);
  return parts;
}

/**
 * Blender-Modell statt Platzhalter: Platzhalter-Körper ausblenden, Modell in `body` hängen
 * (so wirken Hüpfen, Drehen und Blinken weiter). Die Waffe bleibt die Spiel-Waffe in
 * Gegenstandsfarbe – außer das Modell bringt ein eigenes Objekt „weapon“ mit.
 */
function useCustomModel(parts, key, colors, equip, glow, opts = {}) {
  const custom = Models.create(key, { colors, equip, glow, ...opts });
  if (!custom) return;
  const { body, arm, footL, footR } = parts;
  for (const c of body.children) if (c !== arm) c.visible = false;
  footL.visible = footR.visible = false;
  body.add(custom.object);
  if (custom.find('weapon') || custom.find('socket_')) {
    arm.traverse((o) => { if (o.isMesh || o.isLight) o.visible = false; }); // nur die Schuss-Spitze bleibt
  } else {
    const hand = custom.find('hand_r');
    if (hand) {
      // Waffe an die Hand hängen; Größe gegen die Modell-Skalierung ausgleichen
      hand.add(arm);
      arm.position.set(0, 0, 0);
      arm.scale.setScalar(1 / custom.fit);
    }
  }
  custom.object.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  parts.custom = custom;
  parts.anim = custom.anim;
}

/** Spielfigur: Körperform (m/w), Frisur und Klassen-Ausrüstung aus der gemeinsamen Datei */
function useHeroModel(parts, classId, look, colors, equip, glow) {
  const def = CLASS_LOOK_DEFAULTS[classId] || CLASS_LOOK_DEFAULTS.knight;
  const body = colors.body || def.body;
  const hairStyle = colors.hairStyle || def.hairStyle;
  const beard = colors.beard ?? (body === 'm' ? def.beard : null) ?? 'kein';
  useCustomModel(parts, [`hero_${body}`, 'hero_m', 'hero_w'], { ...colors, orb: look.orb }, equip, glow,
    { parts: heroPartFilter(classId, { hairStyle, beard }, equip || {}), anims: heroAnims(classId, equip || {}), detail: true });
  // Gesicht: Form, Sommersprossen, Narbe, Bartschatten
  const anim = parts.custom?.anim;
  if (anim?.face) anim.face.setShape(FACE_PRESETS.find((f) => f.id === colors.face)?.shape || {});
  anim?.detail?.setFace({ freckles: colors.freckles || 0, scar: colors.scar || null, hair: colors.hair,
    stubble: beard === 'stoppel' ? 0.9 : beard === 'voll' || beard === 'kinn' ? 0.45 : beard === 'schnauzer' ? 0.25 : 0 });
  anim?.detail?.setBoot(colors.area || 'village');
  // Waffe, Schild, Köcher und Scheide an die Andockpunkte hängen
  parts.gear = {};
  if (parts.custom) {
    for (const g of heroGear(classId, equip || {})) {
      const sock = parts.custom.find(`socket_${g.socket || gearSocket(g.id)}`);
      const obj = sock && Gear.create(g.id, { legendary: g.legendary });
      if (!obj) continue;
      sock.add(obj);
      obj.userData.hand = sock;
      parts.gear[g.slot === 'extra' ? g.id.split('_')[0] : g.slot] = obj;
    }
  }
  // Legendäre Waffe: Funken um die Waffenhand
  if (parts.custom && equip?.weapon?.rarity === 'legendary') {
    const hand = parts.custom.find(familyOfModel(equip.weapon.modelId) === 'bow' ? 'mixamorigLeftHand' : 'mixamorigRightHand');
    if (hand) hand.add(makeSparkles(look.orb ?? 0xffd25a));
  }
}

// Wegstecken und Sichtbarkeit der Waffen: src/systems/GearManager.js (Ausrüstungs-Manager)

/** Dorfbewohner: Körperform, Kleidung, Frisur, Bart und Werkzeug aus src/data/npcs.json */
function useNpcModel(parts, id) {
  if (!npcDef(id)) return;
  useCustomModel(parts, npcModelKey(id), npcColors(id), {}, null,
    { parts: npcPartFilter(id), anims: npcAnims(id, VILLAGER_ANIMS), detail: true });
  // Gesicht: Form, Falten, Altersflecken, Ruß … (npcs.json „face“)
  const anim = parts.custom?.anim, f = npcFace(id);
  if (f.shape) anim?.face?.setShape(FACE_PRESETS.find((x) => x.id === f.shape)?.shape || {});
  anim?.detail?.setFace(f);
  anim?.detail?.setRegion(npcRegion(id));
}

let sparkTex = null;
/** Kleine, langsam aufsteigende Leuchtfunken (Kind eines Knochens, bewegt sich mit) */
function makeSparkles(color, n = 18, r = 0.3) {
  if (!sparkTex) {
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
    sparkTex = new THREE.CanvasTexture(c);
  }
  const base = [], pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * r;
    base.push({ x: Math.cos(a) * d, y: (Math.random() - 0.3) * r * 2.2, z: Math.sin(a) * d, p: Math.random() });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color, size: 0.11, map: sparkTex, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.onBeforeRender = () => {
    const t = performance.now() / 1000;
    for (let i = 0; i < n; i++) {
      const b = base[i], k = (t * 0.4 + b.p) % 1;
      pos[i * 3] = b.x * (1 - k * 0.4); pos[i * 3 + 1] = b.y + k * 0.25; pos[i * 3 + 2] = b.z * (1 - k * 0.4);
    }
    geo.attributes.position.needsUpdate = true;
    mat.opacity = 0.55 + 0.35 * Math.sin(t * 6);
  };
  return pts;
}

/** Gibt Geometrien/Materialien eines Modells frei (z. B. beim Klassenwechsel in der Vorschau) */
export function disposeObject(obj) {
  obj.traverse((o) => {
    if (o.geometry && !o.userData.sharedGeometry) o.geometry.dispose(); // Blender-Geometrie wird geteilt
    if (o.material) [].concat(o.material).forEach((m) => { if (!m.userData.isOutline) m.dispose(); }); // Kontur-Material ist geteilt
  });
}

/**
 * Werkzeug in die rechte Hand geben (Hammer, Besen, Krug …).
 * `build(g)` baut das Werkzeug um den Griffpunkt (0,0,0): +Z = nach vorne, +Y = nach oben.
 * Blender-Figur: hängt am Knochen „hand_R“ und bewegt sich mit den Animationen.
 * Platzhalter-Figur: hängt am schwingenden Arm.
 * Muss direkt nach buildCharacter aufgerufen werden (Figur noch im Ursprung, ungedreht).
 */
export function attachTool(parts, build) {
  const g = new THREE.Group();
  build(g);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  addOutline(g);
  const hand = parts.custom?.find('hand_r');
  if (hand) {
    parts.group.updateMatrixWorld(true);
    hand.getWorldPosition(g.position);
    parts.group.worldToLocal(g.position);
    parts.group.add(g);
    hand.attach(g);           // Weltlage bleibt, ab jetzt folgt es der Hand
  } else {
    g.position.set(0, -0.18, 0.1);
    parts.arm.add(g);
  }
  return g;
}

