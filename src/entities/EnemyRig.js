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

// ============================================================================ Frost (blender/build_frost_enemies.py)
// Drehungen: x negativ = nach vorn/oben heben (Arme hängen nach unten), z = seitlich abspreizen

// ---------------------------------------------------------------------------- Schneebestie
function yeti(custom) {
  const P = base(custom, ['body', 'head', 'arm_l', 'arm_r', 'leg_l', 'leg_r', 'tier2_ice', 'elite_bones']);
  let crouch = 0;
  return {
    update(dt, e, { walking, windupK }) {
      const t = e.time, st = e.state, m = e.mode;
      const w = walking ? Math.sin(t * 7) : 0;
      let al = -w * 0.45, ar = w * 0.45, zl = 0.08, zr = -0.08, hx = Math.sin(t * 1.5) * 0.05, hy = 0;
      // Brüllen + Brusttrommeln (abwechselnd vor die Brust schlagen, Kopf in den Nacken)
      if (st === 'emerge') {
        const drum = Math.sin(t * 22);
        al = -1.3 - Math.max(0, drum) * 0.4; ar = -1.3 - Math.max(0, -drum) * 0.4;
        zl = -0.55; zr = 0.55; hx = -0.45;
      } else if (st === 'windup' && m === 'throw') {
        al = ar = -2.7 * windupK; zl = -0.15 * windupK; zr = 0.15 * windupK; hx = -0.2 * windupK;
      } else if (st === 'recover' && m === 'throw' && e.stateTimer > e.def.recover * 0.8 - 0.25) {
        al = ar = -0.9;
      } else if (st === 'windup' && m === 'swipe') {
        ar = -2.0 * windupK; zr = -0.5 * windupK; al = 0.3 * windupK;
      } else if (st === 'recover' && m === 'swipe' && e.stateTimer > e.def.recover - 0.25) {
        ar = -0.7; zr = 0.6; al = 0;
      } else if (st === 'windup' && m === 'leap') {
        al = ar = 0.7 * windupK;
      } else if (st === 'action') {
        al = ar = -2.6;
      } else if (st === 'windup' && m === 'call') {
        al = ar = -2.2; zl = 0.6; zr = -0.6; hx = -0.6; hy = Math.sin(t * 9) * 0.15;
      }
      rot(P.arm_l, al, 0, zl); rot(P.arm_r, ar, 0, zr);
      const air = st === 'action';
      rot(P.leg_l, air ? -0.5 : w * 0.5); rot(P.leg_r, air ? 0.3 : -w * 0.5);
      rot(P.head, hx, hy + (st === 'idle' ? Math.sin(t * 0.7) * 0.3 : 0));
      // in die Hocke vor dem Sprung, schweres Wiegen beim Gehen
      crouch = lerp(crouch, st === 'windup' && m === 'leap' ? windupK : 0, Math.min(1, dt * 10));
      const o = custom.object;
      o.position.y = (o.userData.y0 ??= o.position.y) - crouch * 0.3;
      o.rotation.z = walking ? Math.sin(t * 3.5) * 0.05 : 0;
      o.rotation.x = crouch * 0.25 + (st === 'emerge' ? -0.12 : 0);
    },
  };
}

// ---------------------------------------------------------------------------- Frostgeist
function wraith(custom) {
  const P = base(custom, ['head', 'arm_l', 'arm_r', 'tier2_wisps', 'elite_crown', 'elite_shards']);
  return {
    update(dt, e, { windupK }) {
      const t = e.time, st = e.state, m = e.mode;
      // Arme treiben langsam wie Nebel; Krallen vor dem Hieb weit ausgebreitet
      let al = -0.15 + Math.sin(t * 1.3) * 0.15, ar = -0.15 + Math.sin(t * 1.3 + 1.4) * 0.15, zl = 0.25, zr = -0.25, hx = Math.sin(t * 1.1) * 0.06;
      if (st === 'windup' && m === 'claw') { al = ar = -1.8 * windupK; zl = 0.9 * windupK; zr = -0.9 * windupK; }
      else if (st === 'recover' && m === 'claw' && e.stateTimer > e.def.recover - 0.25) { al = ar = -1.2; zl = -0.4; zr = 0.4; }
      else if (m === 'breath' && (st === 'windup' || st === 'action')) {
        const k = st === 'action' ? 1 : windupK;
        hx = -0.35 * k + (st === 'action' ? 0.3 : 0); al = ar = -0.6 * k; zl = 0.7 * k; zr = -0.7 * k;
      } else if (st === 'windup' && m === 'storm') { al = ar = -2.6 * windupK; zl = 0.4; zr = -0.4; hx = -0.4 * windupK; }
      rot(P.arm_l, al, 0, zl); rot(P.arm_r, ar, 0, zr);
      for (const h of [P.head, P.elite_crown]) rot(h, hx, Math.sin(t * 0.6) * 0.25);
      if (P.tier2_wisps) P.tier2_wisps.rotation.y += dt * 0.9;
      if (P.elite_shards) P.elite_shards.rotation.y -= dt * (e.stormT > 0 ? 4 : 1.4);
      // Verschwinden: zu Nebel zusammenschrumpfen; leicht nach vorn geneigt gleiten
      const v = 1 - (e.vanish || 0);
      const f = custom.fit || 1;
      custom.object.scale.set(f * (0.4 + v * 0.6), f * Math.max(0.02, v), f * (0.4 + v * 0.6));
      custom.object.rotation.x = e.state === 'chase' ? 0.12 : 0;
      custom.object.rotation.z = Math.sin(t * 1.7) * 0.05;
    },
  };
}

// ---------------------------------------------------------------------------- Frostbär
function bear(custom) {
  const P = base(custom, ['body', 'head', 'tail', 'leg_fl', 'leg_fr', 'leg_bl', 'leg_br', 'tier2_plates', 'elite_armor']);
  const legs = [P.leg_fl, P.leg_fr, P.leg_bl, P.leg_br];
  let rear = 0, armor = true;
  return {
    update(dt, e, { walking, windupK }) {
      const t = e.time, st = e.state, m = e.mode;
      const charge = st === 'action';
      const run = walking || charge ? Math.sin(t * (charge ? 16 : 8)) : 0;
      // Aufrichten vor dem Bodenschlag, dann mit Wucht nach vorn fallen
      const slamUp = st === 'windup' && m === 'slam' ? Math.min(1, windupK * 1.4) : 0;
      const slamDown = st === 'recover' && m === 'slam' && e.stateTimer > e.def.recover + 0.15;
      rear = lerp(rear, slamUp ? slamUp : slamDown ? -0.15 : 0, Math.min(1, dt * (slamDown ? 25 : 8)));
      legs.forEach((l, i) => {
        const ph = (i === 0 || i === 3) ? 1 : -1;
        let x = run * 0.6 * ph;
        if (i < 2 && rear > 0.05) x = -1.3 * rear + Math.sin(t * 10) * 0.15 * rear;   // Vorderpranken heben
        if (i < 2 && st === 'windup' && m === 'swipe' && i === 0) x = -1.4 * windupK;
        if (i === 0 && st === 'recover' && m === 'swipe' && e.stateTimer > e.def.recover - 0.25) x = 0.6;
        rot(l, x);
      });
      const roarHead = st === 'emerge' || (st === 'windup' && m === 'charge');
      rot(P.head, roarHead ? -0.35 : rear * 0.4 + Math.sin(t * 1.2) * 0.05, Math.sin(t * 0.7) * 0.15 * (walking ? 0.3 : 1));
      rot(P.tail, 0, Math.sin(t * 3) * 0.2);
      // um die Hinterbeine aufrichten (x negativ = Kopf hoch)
      const o = custom.object, hc = 0.6;
      o.userData.y0 ??= o.position.y; o.userData.z0 ??= o.position.z;
      o.rotation.x = -rear * 0.9 + (st === 'windup' && m === 'charge' ? 0.08 * windupK : 0);
      o.position.y = o.userData.y0 + Math.max(0, rear) * 0.35;
      o.position.z = o.userData.z0 - Math.max(0, rear) * hc * 0.5;
      // Eispanzer gebrochen?
      if (armor && P.elite_armor && e.tierId === 'elite' && e.shellUp === false) { armor = false; P.elite_armor.visible = false; }
    },
  };
}

// ---------------------------------------------------------------------------- Splitterling
function shard(custom) {
  const P = base(custom, ['body', 'arm_l', 'arm_r', 'foot_l', 'foot_r', 'tier2_crystals', 'elite_spikes']);
  let spin = 0;
  return {
    update(dt, e, { walking, windupK }) {
      const t = e.time, st = e.state, m = e.mode, curl = e.curl || 0;
      const w = walking ? Math.sin(t * 11) : 0;
      let al = -w * 0.5, ar = w * 0.5;
      if (st === 'windup' && m === 'punch') ar = -1.6 * windupK;
      else if (st === 'recover' && m === 'punch' && e.stateTimer > e.def.recover - 0.22) ar = -1.3;
      // zur Kugel rollen: Arme und Füße eng an den Körper
      rot(P.arm_l, al * (1 - curl) - curl * 1.2, 0, curl * -0.9);
      rot(P.arm_r, ar * (1 - curl) - curl * 1.2, 0, curl * 0.9);
      rot(P.foot_l, w * 0.6 * (1 - curl) + curl * 1.2); rot(P.foot_r, -w * 0.6 * (1 - curl) + curl * 1.2);
      for (const f of [P.foot_l, P.foot_r]) if (f) f.position.y = f.userData.p0.y + curl * 0.18;
      if (st === 'action') spin += dt * 15; else spin *= Math.exp(-dt * 12);
      spinAboutCenter(custom, spin + curl * 0.3, 0.5);
      custom.object.rotation.z = walking && !curl ? Math.sin(t * 5.5) * 0.08 : 0;
      // Kern pulsiert vor dem Rollen
      for (const mat of e.glowMats || []) mat.emissiveIntensity = mat.userData.glow0 * 0.75 * (1 + (st === 'windup' ? windupK * 0.8 : 0) + Math.sin(t * 3) * 0.1);
    },
  };
}

const RIGS = { mushroom, spider, dandelion: plant, snail, wolf, cactus, scorpion, snake, vulture, yeti, wraith, bear, shard };

/** Bewegungs-Steuerung für ein Blender-Modell (oder null, wenn es keine passende gibt) */
export function makeRig(model, custom) {
  return RIGS[model] ? RIGS[model](custom) : null;
}
