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

const RIGS = { mushroom, spider, dandelion: plant, snail, wolf };

/** Bewegungs-Steuerung für ein Blender-Modell (oder null, wenn es keine passende gibt) */
export function makeRig(model, custom) {
  return RIGS[model] ? RIGS[model](custom) : null;
}
