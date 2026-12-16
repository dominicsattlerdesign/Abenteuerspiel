/**
 * Bewegt die Teile der Blender-Gegner (blender/build_enemies.py, blender/build_shadowwolf.py).
 * Die Modelle haben keine Animations-Clips, sondern benannte Teile (Hut, Beine, Kopf …),
 * die hier je nach Zustand gedreht werden: laufen, ankündigen, angreifen, verschnaufen.
 *
 * Aufruf (src/entities/Enemy.js):  rig = makeRig(def.model, custom)   rig.update(dt, enemy, info)
 *   info = { walking, windupK (0…1 während der Ankündigung), crouch (0…1, nur Wolf) }
 */

const lerp = (a, b, k) => a + (b - a) * k;

function base(custom, names) {
  const P = {};
  for (const n of names) {
    const o = custom.find(n);
    if (o) { P[n] = o; o.userData.r0 = o.rotation.clone(); o.userData.p0 = o.position.clone(); }
  }
  return P;
}
const rot = (o, x = 0, y = 0, z = 0) => {
  if (!o) return;
  const r = o.userData.r0;
  o.rotation.set(r.x + x, r.y + y, r.z + z);
};

// ---------------------------------------------------------------------------- Grummelpilz
function mushroom(custom) {
  const P = base(custom, ['cap', 'arm_l', 'arm_r', 'foot_l', 'foot_r', 'tier2_spores', 'elite_crown']);
  return {
    update(dt, e, { walking, windupK }) {
      const t = e.time, w = walking ? Math.sin(t * 9) : 0;
      // Watschelgang: Füße abwechselnd vor, Arme pendeln gegengleich
      rot(P.foot_l, w * 0.5); rot(P.foot_r, -w * 0.5);
      const swing = e.state === 'windup' ? 0.7 * windupK : e.state === 'recover' && e.stateTimer > e.def.recover - 0.3 ? -1.5 : 0;
      rot(P.arm_l, -w * 0.4 + swing, 0, swing < 0 ? -0.3 : 0);
      rot(P.arm_r, w * 0.4 + swing, 0, swing < 0 ? 0.3 : 0);
      // Hut wippt; beim Ausholen nach hinten, beim Schubsen nach vorn
      const capX = e.state === 'windup' ? -0.25 * windupK : swing < 0 ? 0.2 : Math.sin(t * 2.2) * 0.04;
      for (const c of [P.cap, P.tier2_spores, P.elite_crown]) rot(c, capX, 0, walking ? Math.sin(t * 4.5) * 0.06 : 0);
    },
  };
}

// ---------------------------------------------------------------------------- Spinnchen
function spider(custom) {
  const legs = [];
  for (const s of ['l', 'r']) for (let i = 0; i < 4; i++) legs.push(custom.find(`leg_${s}${i}`));
  legs.forEach((l) => { if (l) l.userData.r0 = l.rotation.clone(); });
  return {
    update(dt, e, { walking, windupK }) {
      const t = e.time;
      legs.forEach((l, i) => {
        if (!l) return;
        const side = i < 4 ? 1 : -1, k = i % 4;
        // Viererschritt: Beine 0/2 links mit 1/3 rechts
        const ph = ((k + (side > 0 ? 0 : 1)) % 2) * Math.PI;
        const step = walking ? Math.sin(t * 16 + ph) : 0;
        const crouch = e.state === 'windup' ? windupK * 0.35 : 0;
        const air = e.state === 'action' ? 0.5 : 0;          // im Sprung Beine anziehen
        rot(l, 0, step * 0.35 * side, (Math.max(0, step) * 0.25 + crouch - air) * side);
      });
    },
  };
}

// ---------------------------------------------------------------------------- Dornpuste
function plant(custom) {
  const P = base(custom, ['head', 'leaf_l', 'leaf_r', 'leaf_b', 'tier2_thorns', 'elite_bloom']);
  return {
    update(dt, e, { windupK }) {
      const t = e.time;
      // Kopf pendelt, beim Ankündigen nach hinten ziehen und aufblähen, beim Schuss nach vorn schnellen
      const shoot = e.state === 'recover' && e.stateTimer > e.def.recover - 0.2;
      const back = e.state === 'windup' ? -0.45 * windupK : shoot ? 0.35 : 0;
      const s = e.state === 'windup' ? 1 + windupK * 0.25 : 1;
      for (const h of [P.head, P.tier2_thorns, P.elite_bloom]) {
        if (!h) continue;
        rot(h, back + Math.sin(t * 1.6) * 0.08, Math.sin(t * 0.9) * 0.2, Math.sin(t * 1.3) * 0.1);
        h.scale.setScalar(s);
      }
      if (P.elite_bloom) P.elite_bloom.rotation.z += t * 0.6 % (Math.PI * 2);
      rot(P.leaf_l, 0, 0, Math.sin(t * 2.1) * 0.12 - (e.state === 'windup' ? windupK * 0.3 : 0));
      rot(P.leaf_r, 0, 0, -Math.sin(t * 2.3) * 0.12 + (e.state === 'windup' ? windupK * 0.3 : 0));
      rot(P.leaf_b, Math.sin(t * 1.7) * 0.1);
    },
  };
}

// ---------------------------------------------------------------------------- Panzerschnecke
function snail(custom) {
  const P = base(custom, ['shell', 'stalk_l', 'stalk_r', 'tier2_spikes', 'elite_crystals']);
  let hide = 0;
  return {
    update(dt, e, { walking, windupK }) {
      const t = e.time;
      // Im Haus: Augenstiele eingezogen, Haus sinkt auf den Fuß
      hide = lerp(hide, e.inShell ? 1 : 0, Math.min(1, dt * 10));
      for (const [s, sx] of [[P.stalk_l, 1], [P.stalk_r, -1]]) {
        if (!s) continue;
        rot(s, (e.state === 'windup' ? -0.4 * windupK : Math.sin(t * 3 + sx) * 0.12), 0, sx * Math.sin(t * 2.2) * 0.15);
        s.scale.setScalar(1 - hide * 0.92);
      }
      const crawl = walking ? Math.sin(t * 6) * 0.04 : 0;
      for (const s of [P.shell, P.tier2_spikes, P.elite_crystals]) {
        if (!s) continue;
        rot(s, (e.state === 'windup' ? 0.3 * windupK : 0) + crawl, 0, Math.sin(t * 1.5) * 0.03);
        s.position.y = s.userData.p0.y - hide * 0.12;
      }
    },
  };
}

// ---------------------------------------------------------------------------- Schattenwolf
function wolf(custom) {
  const P = base(custom, ['body', 'head', 'tail', 'leg_fl', 'leg_fr', 'leg_bl', 'leg_br', 'tier2_smoke', 'elite_mane', 'elite_cracks', 'elite_eyes']);
  const legs = [P.leg_fl, P.leg_fr, P.leg_bl, P.leg_br];
  let low = 0;
  return {
    update(dt, e, { walking, windupK, crouch = 0 }) {
      const t = e.time;
      // Geduckt: beim Lauern und vor dem Sprung tief am Boden
      low = lerp(low, Math.max(crouch, e.state === 'windup' ? 1 : 0), Math.min(1, dt * 8));
      const run = walking ? Math.sin(t * (crouch > 0.5 ? 9 : 15)) : 0;
      const leap = e.state === 'action';
      legs.forEach((l, i) => {
        const ph = (i === 0 || i === 3) ? 1 : -1;
        rot(l, leap ? (i < 2 ? -0.9 : 0.9) : run * 0.7 * ph - low * (i < 2 ? 0.35 : -0.5));
      });
      const head = leap ? -0.3 : e.state === 'windup' ? 0.25 : Math.sin(t * 1.4) * 0.06;
      for (const h of [P.head, P.elite_eyes]) rot(h, head + low * 0.2, Math.sin(t * 0.8) * 0.15 * (1 - low));
      rot(P.tail, leap ? 0.3 : -0.2 + low * 0.3, Math.sin(t * (walking ? 6 : 1.5)) * 0.35);
      // ganzer Körper tiefer (das Modell steht in custom.object)
      custom.object.position.y = (custom.object.userData.y0 ??= custom.object.position.y) - low * 0.18;
      for (const s of [P.tier2_smoke, P.elite_mane]) rot(s, 0, Math.sin(t * 3) * 0.05, Math.sin(t * 2.4) * 0.04);
    },
  };
}

// ============================================================================ Wüste (blender/build_desert_enemies.py)

/** Um die Körpermitte statt um die Füße drehen (Rollen, Sturzflug) */
function spinAboutCenter(custom, ax, hc) {
  const o = custom.object;
  o.userData.y0 ??= o.position.y; o.userData.z0 ??= o.position.z;
  o.rotation.x = ax;
  o.position.y = o.userData.y0 + hc - hc * Math.cos(ax);
  o.position.z = o.userData.z0 - hc * Math.sin(ax);
}

// ---------------------------------------------------------------------------- Lebender Kaktus
function cactus(custom) {
  const P = base(custom, ['face', 'arm_l', 'arm_r', 'tier2_spines', 'elite_bloom']);
  let spin = 0;
  return {
    update(dt, e, { walking, windupK }) {
      const t = e.time, camo = e.camo ?? 0, awake = 1 - camo;
      // getarnt: Gesicht eingezogen, Arme still wie ein echter Kaktus
      if (P.face) { P.face.scale.setScalar(Math.max(0.02, awake)); rot(P.face, 0, 0, Math.sin(t * 1.7) * 0.05 * awake); }
      const hop = walking ? Math.sin(t * 8) : 0;
      const wind = e.state === 'windup' && e.mode !== 'roll' ? windupK : 0;
      const shoot = e.state === 'recover' && e.stateTimer > e.def.recover - 0.25 && !e.dizzy;
      rot(P.arm_l, hop * 0.2 * awake, 0, (Math.sin(t * 1.8) * 0.12 + wind * 0.7 - (shoot ? 0.6 : 0)) * awake);
      rot(P.arm_r, -hop * 0.2 * awake, 0, (-Math.sin(t * 2.1) * 0.12 - wind * 0.7 + (shoot ? 0.6 : 0)) * awake);
      // Blüte (Elite): öffnet sich beim Aufwachen, pulsiert vor dem Schuss
      if (P.elite_bloom) {
        P.elite_bloom.scale.setScalar(0.45 + awake * 0.55 + wind * 0.25);
        P.elite_bloom.rotation.y += dt * (0.4 + wind * 4);
      }
      // Rollangriff: um die Körpermitte kugeln
      if (e.state === 'action' && e.mode === 'roll') spin += dt * 13;
      else spin *= Math.exp(-dt * 12);
      spinAboutCenter(custom, spin, 0.62);
    },
  };
}

// ---------------------------------------------------------------------------- Skorpion
function scorpion(custom) {
  const P = base(custom, ['tail', 'claw_l', 'claw_r']);
  const legs = [];
  for (const sd of ['l', 'r']) for (let i = 0; i < 4; i++) {
    const l = custom.find(`leg_${sd}${i}`);
    if (l) { l.userData.r0 = l.rotation.clone(); legs.push([l, sd === 'l' ? 1 : -1, i]); }
  }
  return {
    update(dt, e, { walking, windupK }) {
      const t = e.time;
      const fast = walking ? (e.state === 'chase' ? 18 : 9) : 0;
      for (const [l, side, k] of legs) {
        const step = fast ? Math.sin(t * fast + (k + (side > 0 ? 0 : 1)) % 2 * Math.PI) : 0;
        rot(l, 0, step * 0.3 * side, Math.max(0, step) * 0.25 * side);
      }
      const claw = e.state === 'windup' && e.mode === 'claw' ? windupK : 0;
      const snap = (e.state === 'recover' && e.stateTimer > e.def.recover - 0.2) || (e.state === 'action' && e.mode === 'grab');
      const pinch = Math.sin(t * 3) * 0.08;
      rot(P.claw_l, -claw * 0.5 + (snap ? 0.25 : 0), claw * 0.35 - (snap ? 0.3 : 0) + pinch);
      rot(P.claw_r, -claw * 0.5 + (snap ? 0.25 : 0), -claw * 0.35 + (snap ? 0.3 : 0) - pinch);
      // Schwanz: wiegt hin und her, holt vor dem Zwicken aus und sticht nach vorn
      const tx = e.state === 'windup' ? -0.25 * windupK : snap ? 0.35 : Math.sin(t * 1.6) * 0.06;
      rot(P.tail, tx, 0, Math.sin(t * 1.1) * 0.12);
      // aus dem Sand gebrochen: kurz hochgereckt
      custom.object.rotation.x = e.state === 'recover' && e.def.burrow && e.stateTimer > e.def.recover ? -0.25 : 0;
    },
  };
}

// ---------------------------------------------------------------------------- Schlange
function snake(custom) {
  const P = base(custom, ['head', 'tail']);
  return {
    update(dt, e, { windupK }) {
      const t = e.time;
      // Kopf pendelt bedrohlich; vor dem Spucken weit zurück, dann nach vorn schnellen
      const back = e.state === 'windup' ? -0.55 * windupK : e.state === 'recover' && e.stateTimer > e.def.recover - 0.2 ? 0.35 : 0;
      rot(P.head, back + Math.sin(t * 2.2) * 0.06, Math.sin(t * 1.3) * 0.3 * (1 - windupK), Math.sin(t * 1.7) * 0.08);
      if (P.head) P.head.scale.setScalar(1 + windupK * 0.15);
      // Rassel am Schwanz
      const rattle = e.state === 'windup' || e.state === 'emerge' ? 40 : 14;
      rot(P.tail, 0, 0, Math.sin(t * rattle) * (e.state === 'windup' ? 0.35 : 0.12));
    },
  };
}

// ---------------------------------------------------------------------------- Geier
function vulture(custom) {
  const P = base(custom, ['head', 'wing_l', 'wing_r', 'elite_crest']);
  let fold = 1, pitch = 0, bank = 0;
  return {
    update(dt, e, { walking }) {
      const t = e.time;
      const air = (e.flyY || 0) > 0.25 || e.state === 'emerge';
      fold += ((air ? 0 : 1) - fold) * Math.min(1, dt * 6);
      const dive = e.state === 'action';
      // Flügelschlag: beim Abheben kräftig, beim Kreisen gleiten mit gelegentlichen Schlägen
      const flapSpeed = e.state === 'emerge' ? 14 : 5;
      const glide = e.state === 'chase' ? 0.35 + Math.max(0, Math.sin(t * 0.7)) * 0.65 : 1;
      const flap = Math.sin(t * flapSpeed) * 0.55 * glide * (1 - fold);
      const tuck = dive ? 1 : 0;
      for (const [w, sd] of [[P.wing_l, 1], [P.wing_r, -1]]) {
        rot(w, 0, sd * (fold * 1.25 + tuck * 0.9), sd * (flap - fold * 0.45 + tuck * 0.35));
      }
      // Kopf nickt; am Boden pickt er im Sand
      const peck = !air && e.state === 'idle' && Math.sin(t * 1.3) > 0.8 ? 0.6 : 0;
      for (const h of [P.head, P.elite_crest]) rot(h, peck + Math.sin(t * 2.4) * 0.08, Math.sin(t * 0.9) * 0.25);
      // Körper: im Sturzflug Schnabel voran, beim Kreisen in die Kurve legen
      pitch += ((dive ? 0.9 : e.state === 'windup' ? 0.25 : 0) - pitch) * Math.min(1, dt * 8);
      bank += ((e.state === 'chase' ? -0.3 * (e.circleSide || 1) : 0) - bank) * Math.min(1, dt * 3);
      spinAboutCenter(custom, pitch, 0.6);
      custom.object.rotation.z = bank;
    },
  };
}

const RIGS = { mushroom, spider, dandelion: plant, snail, wolf, cactus, scorpion, snake, vulture };

/** Bewegungs-Steuerung für ein Blender-Modell (oder null, wenn es keine passende gibt) */
export function makeRig(model, custom) {
  return RIGS[model] ? RIGS[model](custom) : null;
}
