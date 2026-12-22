"""
Gegner der Frostzinnen (Gebiet 3), im Stil der bisherigen Gegner (build_enemies.py, build_desert_enemies.py):
kantig, leuchtende Schlitzaugen ohne Pupillen, bedrohlich, aber kindgerecht (kein Blut, kein Horror).

  schneebestie.glb  Schneebestie – zotteliges Bergwesen mit Hörnern, langen Armen; wirft Schneebrocken,
                    springt mit Bodenstampfen. Elite: Eiskristalle im Fell, Knochenschmuck
  frostgeist.glb    Frostgeist – schwebende Gestalt aus Eisnebel mit Schneeumhang und langen Klauen;
                    Frostatem. Elite: Eiskrone, umkreisende Eissplitter
  frostbaer.glb     Frostbär – massiger Bär mit Eisplatten auf Rücken und Schultern. Elite: dicker Eispanzer
  splitterling.glb  Splitterling – kleiner Eisgolem (wie der Boss: Gletschereis, dunkler Fels, Kern, Runen);
                    rollt sich zur Kugel. Elite: Eisspitzen auf dem Rücken

Benannte Teile bewegt src/entities/EnemyRig.js, Stufen-Teile (tier2_*, elite_*) blendet src/entities/Enemy.js
je Stufe ein. Koordinaten beim Bauen: x rechts, y oben, z vorne (Blickrichtung).
Materialien, deren Name mit „mist“ beginnt, sind halb durchsichtig (Frostgeist).

  python3 blender/build_frost_enemies.py                  → alle vier .glb
  python3 blender/build_frost_enemies.py --render ordner  → je Gegner ein Bild mit allen 3 Stufen (+ Spielfigur)
"""
import sys, os, math, random
import bpy
from mathutils import Vector, Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import itemkit as K
from build_shadowwolf import shard, wisp, rot_x
from build_enemies import maker, slit_eye, tube, finish

D = math.radians
rot_y = lambda a: Matrix.Rotation(a, 3, 'Y')
rot_z = lambda a: Matrix.Rotation(a, 3, 'Z')
UP = Vector((0, 1, 0))
K.COLORS.update({
    # Schneebestie
    'yetiFur': 0xd6dce2, 'yetiFurShade': 0xa2adb9, 'yetiSkin': 0x4c5a6a, 'yetiDark': 0x262d38, 'yetiHorn': 0xb8aa8c,
    'yetiIce': 0xb2d8ee, 'yetiBone': 0xe0d6bc, 'glowYetiEye': 0x38c8ff, 'glowYetiIce': 0x4cc0f8,
    # Frostgeist
    'mistBody': 0x9fcbe8, 'mistDeep': 0x6f9cc4, 'ghostCloak': 0xe6eef4, 'ghostCloakShade': 0xa8bccc,
    'ghostFace': 0x1c2c40, 'ghostClaw': 0x5e7c98, 'glowGhostEye': 0x30c4ff, 'glowGhostCore': 0x6cd2ff,
    # Frostbär
    'bearFur': 0x8c96a2, 'bearFurDark': 0x58626e, 'bearFurLight': 0xc2cad2, 'bearIce': 0xa6d2ea,
    'bearIceDeep': 0x6898c0, 'bearClaw': 0x262a30, 'bearNose': 0x1a1e24, 'glowBearEye': 0x38ccff, 'glowBearCrack': 0x3cbcf4,
    # Splitterling
    'shardIce': 0xa4d2ec, 'shardIceDeep': 0x6a9ec8, 'shardRock': 0x3c414c, 'shardRockLight': 0x5a626e,
    'shardSnow': 0xedf2f6, 'glowShardCore': 0x22a4f0, 'glowShardRune': 0x2ab4f4,
})

_mat0 = K.mat


def _mat(name):
    """Wie itemkit.mat; „mist…“ wird halb durchsichtig (glTF: alphaMode BLEND)"""
    m = _mat0(name)
    if name.startswith('mist') and not m.get('_mist'):
        m['_mist'] = 1
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Alpha'].default_value = 0.55 if name == 'mistBody' else 0.45
        b.inputs['Emission Color'].default_value = K.srgb(K.COLORS[name])
        b.inputs['Emission Strength'].default_value = 0.25
        try:
            m.surface_render_method = 'BLENDED'
        except AttributeError:
            m.blend_method = 'BLEND'
    return m


K.mat = _mat


def out_dir(a):
    return Vector((math.sin(a), 0, math.cos(a)))


def fur(bm, c, d, length, width, mi, droop=0.6):
    """Fellzotte: spitzer Büschel, der nach außen zeigt und nach unten hängt"""
    up = (d.normalized() + Vector((0, -droop, 0))).normalized()
    K.gem(bm, c, width, length, mi, n=4, up=up)


def ellipsoid_points(n, seed, y_min=-1.0, y_max=1.0):
    random.seed(seed)
    pts = []
    for i in range(n):
        y = y_min + (y_max - y_min) * (i + 0.5) / n
        a = i * 2.39996 + random.uniform(-0.2, 0.2)
        r = math.sqrt(max(0, 1 - y * y))
        pts.append(Vector((math.cos(a) * r, y, math.sin(a) * r)))
    return pts


# =====================================================================
#  Schneebestie (etwa 2 m, gebeugt; Arme fast bis zum Boden)
# =====================================================================
YETI = ('yetiFur', 'yetiFurShade', 'yetiSkin', 'yetiDark', 'yetiHorn', 'yetiIce', 'yetiBone', 'glowYetiEye', 'glowYetiIce')
Y_NECK = Vector((0, 1.6, 0.46))
YETI_SCALE = 1.22   # deutlich größer als die Spielfigur


def yeti_body(bm, M, pv):
    F, Fs, S, Dk = M('yetiFur'), M('yetiFurShade'), M('yetiSkin'), M('yetiDark')
    # Rumpf: Buckel, Brust, Bauch (nach vorn gebeugt)
    shard(bm, Vector((0, 1.42, -0.08)), 0.48, F, (1.25, 0.85, 0.95), rot_x(D(-18)))
    shard(bm, Vector((0, 1.18, 0.12)), 0.46, F, (1.15, 1.0, 0.85))
    shard(bm, Vector((0, 0.86, 0.08)), 0.4, Fs, (1.05, 0.9, 0.85))
    # Brust- und Bauchfleck: dunkle, ledrige Haut
    shard(bm, Vector((0, 1.02, 0.4)), 0.24, S, (1.1, 1.5, 0.35))
    # Zotteln rundum (vorn in der Mitte frei für die Brust)
    for p in ellipsoid_points(120, 3, -0.85, 0.95):
        c = Vector((p.x * 0.58, 1.12 + p.y * 0.5, 0.04 + p.z * 0.46))
        if p.z > 0.5 and abs(p.x) < 0.5 and p.y < 0.55:
            continue
        fur(bm, c, Vector((p.x, 0, p.z)), 0.24 + 0.08 * (1 - abs(p.y)), 0.05, F if random.random() < 0.6 else Fs, droop=2.2)
    # Hüftfell, das über die Beine hängt
    for i in range(12):
        a = i / 12 * math.pi * 2
        fur(bm, Vector((math.sin(a) * 0.4, 0.72, 0.06 + math.cos(a) * 0.34)), out_dir(a), 0.3, 0.06, Fs if i % 2 else F, droop=3.0)


def yeti_head(bm, M, pv):
    F, Fs, S, Dk, H, E, B = M('yetiFur'), M('yetiFurShade'), M('yetiSkin'), M('yetiDark'), M('yetiHorn'), M('glowYetiEye'), M('yetiBone')
    shard(bm, pv + Vector((0, 0.1, -0.02)), 0.28, F, (1.05, 0.95, 1.0))
    # Gesicht: dunkle Maske, schwere Brauen, breites Maul mit zwei Hauern
    shard(bm, pv + Vector((0, 0.03, 0.18)), 0.2, S, (1.1, 0.95, 0.6))
    for sx in (-1, 1):
        K.box(bm, pv + Vector((sx * 0.075, 0.13, 0.3)), Vector((0.06, 0.022, 0.035)), rot=rot_z(D(sx * 18)), mi=Dk)
        slit_eye(bm, pv + Vector((sx * 0.075, 0.08, 0.3)), sx, E, r=0.04)
        K.gem(bm, pv + Vector((sx * 0.07, -0.1, 0.29)), 0.02, 0.09, B, n=3, up=Vector((0, 1, 0.15)).normalized())
    K.box(bm, pv + Vector((0, -0.07, 0.3)), Vector((0.08, 0.022, 0.03)), mi=Dk)
    # Hörner: nach außen, oben und hinten geschwungen
    for sx in (-1, 1):
        p = pv + Vector((sx * 0.17, 0.2, 0.06))
        tube(bm, [p, p + Vector((sx * 0.13, 0.08, -0.02)), p + Vector((sx * 0.22, 0.2, -0.12)), p + Vector((sx * 0.2, 0.32, -0.28))],
             [0.06, 0.05, 0.034, 0.01], H, n=6)
    # Zotteln an Kopf und Wangen
    for i in range(16):
        a = -2.3 + i / 15 * 4.6
        d = Vector((math.sin(a), 0.4, math.cos(a) * 0.6 - 0.3))
        if abs(a) < 0.7:
            continue                                                               # Gesicht frei
        fur(bm, pv + Vector((math.sin(a) * 0.25, 0.18 + math.cos(a) * 0.04, -0.04 + math.cos(a) * 0.12)), d, 0.17, 0.045, F if i % 2 else Fs, droop=1.4)


def yeti_arm(sx):
    def b(bm, M, pv):
        F, Fs, S, Dk = M('yetiFur'), M('yetiFurShade'), M('yetiSkin'), M('yetiDark')
        shard(bm, pv + Vector((sx * 0.08, -0.24, 0.04)), 0.21, F, (0.95, 1.6, 0.95))
        shard(bm, pv + Vector((sx * 0.14, -0.68, 0.12)), 0.18, Fs, (0.9, 1.8, 0.9))
        # große Hand: Faust aus Haut mit dunklen Krallen
        h = pv + Vector((sx * 0.16, -1.06, 0.18))
        shard(bm, h, 0.16, S, (1.0, 1.0, 1.15))
        for k in (-1, 0, 1):
            K.gem(bm, h + Vector((k * 0.07, -0.08, 0.1)), 0.025, 0.12, Dk, n=3, up=Vector((k * 0.2, -0.6, 1)).normalized())
        # Fellsäume an den Armen
        for j in range(9):
            t = j / 8
            c = pv + Vector((sx * (0.06 + 0.1 * t), -0.1 - 0.75 * t, 0.06 + 0.1 * t))
            a = j * 2.1
            fur(bm, c + Vector((math.cos(a) * 0.15, 0, math.sin(a) * 0.15)), Vector((math.cos(a), 0, math.sin(a))), 0.22, 0.045, F if j % 2 else Fs, droop=2.4)
    return b


def yeti_leg(sx):
    def b(bm, M, pv):
        F, S, Dk = M('yetiFur'), M('yetiSkin'), M('yetiDark')
        shard(bm, pv + Vector((0, -0.16, 0)), 0.21, F, (1.0, 1.25, 1.0))
        f = pv + Vector((0, -0.48, 0.1))
        shard(bm, f, 0.19, S, (1.1, 0.45, 1.55))
        for k in (-1, 0, 1):
            K.gem(bm, f + Vector((k * 0.08, -0.02, 0.26)), 0.03, 0.1, Dk, n=3, up=Vector((0, -0.2, 1)).normalized())
    return b


def yeti_tier2(bm, M, pv):
    """Eiskrusten auf Schultern und Buckel, Eiszapfen im Fell"""
    I, F = M('yetiIce'), M('yetiFurShade')
    random.seed(21)
    for i in range(14):
        a = random.uniform(-2.6, 2.6)
        c = Vector((math.sin(a) * 0.5, 1.45 + random.uniform(-0.1, 0.15), -0.1 + math.cos(a) * 0.25))
        shard(bm, c, random.uniform(0.07, 0.12), I, (1.2, 0.5, 1.0), rot_z(random.uniform(-0.6, 0.6)))
    for i in range(10):
        a = -2.4 + i / 9 * 4.8
        K.gem(bm, Vector((math.sin(a) * 0.52, 1.0, 0.06 + math.cos(a) * 0.4)), 0.025, 0.2, I, n=3, up=Vector((0, -1, 0)))


def yeti_elite(bm, M, pv):
    """Knochenschmuck um den Hals und leuchtende Eiskristalle, die aus dem Rücken wachsen"""
    B, G, I, Dk = M('yetiBone'), M('glowYetiIce'), M('yetiIce'), M('yetiDark')
    for i in range(11):
        a = -1.6 + i / 10 * 3.2
        c = Vector((math.sin(a) * 0.32, 1.52 - math.cos(a) * 0.06, 0.36 + math.cos(a) * 0.14))
        K.ico(bm, c, 0.035, mi=Dk if i % 2 else B, sub=1)
        if i % 2 == 0:
            K.gem(bm, c + Vector((0, -0.03, 0.02)), 0.022, 0.13, B, n=3, up=Vector((0, -1, 0.3)).normalized())
    for i, (x, y, z, s) in enumerate(((0, 1.7, -0.3, 1.0), (0.22, 1.62, -0.3, 0.8), (-0.22, 1.62, -0.3, 0.8),
                                      (0.36, 1.48, -0.24, 0.6), (-0.36, 1.48, -0.24, 0.6), (0.12, 1.4, -0.46, 0.7), (-0.12, 1.4, -0.46, 0.7))):
        d = Vector((x * 1.4, 1, -0.6)).normalized()
        K.gem(bm, Vector((x, y, z)), 0.06 * s, 0.42 * s, G if i % 2 == 0 else I, n=5, up=d)


def build_schneebestie(tier='all', off=Vector(), scale=1.0):
    part = maker(YETI)
    objs = [part('body', yeti_body), part('head', yeti_head, Y_NECK),
            part('arm_l', yeti_arm(1), (0.5, 1.5, 0.08)), part('arm_r', yeti_arm(-1), (-0.5, 1.5, 0.08)),
            part('leg_l', yeti_leg(1), (0.24, 0.56, 0.04)), part('leg_r', yeti_leg(-1), (-0.24, 0.56, 0.04))]
    if tier in ('all', 'strong', 'elite'):
        objs.append(part('tier2_ice', yeti_tier2))
    if tier in ('all', 'elite'):
        objs.append(part('elite_bones', yeti_elite))
    return finish(objs, off, scale * YETI_SCALE)


# =====================================================================
#  Frostgeist (schwebt; Unterkante ~0,3 m über dem Boden, Kopf ~1,9 m)
# =====================================================================
GHOST = ('mistBody', 'mistDeep', 'ghostCloak', 'ghostCloakShade', 'ghostFace', 'ghostClaw', 'glowGhostEye', 'glowGhostCore')
G_HEAD = Vector((0, 1.72, 0.04))


def ghost_body(bm, M, pv):
    Mb, Md, C, Cs, G = M('mistBody'), M('mistDeep'), M('ghostCloak'), M('ghostCloakShade'), M('glowGhostCore')
    # Nebelleib: nach unten spitz auslaufend
    K.lathe(bm, [(0.25, 0.0), (0.45, 0.14), (0.8, 0.26), (1.2, 0.3), (1.5, 0.27), (1.62, 0.18)], segs=10, mi=Mb)
    K.ico(bm, Vector((0, 1.22, 0.08)), 0.12, mi=G, sub=1)                           # schwach leuchtender Kern
    # Schneeumhang über den Schultern, unten zerfetzt
    shard(bm, Vector((0, 1.5, -0.02)), 0.36, C, (1.25, 0.55, 0.95))
    for i in range(14):
        a = math.pi * 0.25 + i / 13 * math.pi * 1.5                                 # vorn offen
        base = Vector((math.sin(a) * 0.34, 1.45, math.cos(a) * 0.28 - 0.02))
        wisp(bm, base, Vector((math.sin(a) * 0.25, -1, math.cos(a) * 0.2)), 0.9 + 0.25 * math.sin(i * 1.7), 0.1,
             C if i % 2 else Cs, curl=0.25 * (1 if i % 2 else -1), n=5)
    # Nebelschwaden, die nach unten wegziehen
    for i in range(6):
        a = i / 6 * math.pi * 2
        wisp(bm, Vector((math.sin(a) * 0.12, 0.42, math.cos(a) * 0.12)), Vector((math.sin(a) * 0.5, -1, math.cos(a) * 0.5 - 0.3)),
             0.45, 0.08, Md if i % 2 else Mb, curl=0.5, n=4)


def ghost_head(bm, M, pv):
    C, Cs, F, E = M('ghostCloak'), M('ghostCloakShade'), M('ghostFace'), M('glowGhostEye')
    # Kapuze mit dunklem Gesicht und zwei langen Augenschlitzen
    shard(bm, pv + Vector((0, 0.02, -0.04)), 0.25, C, (1.05, 1.0, 1.1), rot_x(D(-15)))
    K.gem(bm, pv + Vector((0, 0.12, -0.2)), 0.13, 0.34, Cs, n=5, up=Vector((0, -0.2, -1)).normalized())   # Kapuzenzipfel nach hinten
    shard(bm, pv + Vector((0, 0.0, 0.14)), 0.17, F, (1.0, 1.05, 0.5))
    for sx in (-1, 1):
        slit_eye(bm, pv + Vector((sx * 0.07, 0.03, 0.22)), sx, E, r=0.05, tilt=28, scale=(1.5, 0.38, 0.6))


def ghost_arm(sx):
    def b(bm, M, pv):
        Mb, Md, Cl, Cs = M('mistBody'), M('mistDeep'), M('ghostClaw'), M('ghostCloakShade')
        # dünner Nebelarm, der in einen zerfetzten Ärmel übergeht; lange Klauen
        pts = [pv, pv + Vector((sx * 0.2, -0.18, 0.12)), pv + Vector((sx * 0.3, -0.42, 0.28)), pv + Vector((sx * 0.32, -0.6, 0.42))]
        tube(bm, pts, [0.09, 0.075, 0.06, 0.05], Md, n=6)
        wisp(bm, pv + Vector((sx * 0.12, -0.08, 0.05)), Vector((sx * 0.3, -1, -0.2)), 0.5, 0.08, Cs, curl=0.3, n=4)
        h = pts[-1]
        for k in (-1, 0, 1):
            tube(bm, [h, h + Vector((sx * 0.05 + k * 0.05, -0.12, 0.14)), h + Vector((sx * 0.06 + k * 0.08, -0.3, 0.2))],
                 [0.022, 0.016, 0.003], Cl, n=4)
    return b


def ghost_tier2(bm, M, pv):
    """Mehr Nebel: Schwaden umkreisen den Leib (das Spiel dreht sie)"""
    Mb, Md = M('mistBody'), M('mistDeep')
    for i in range(8):
        a = i / 8 * math.pi * 2
        base = Vector((math.sin(a) * 0.42, 0.7 + (i % 3) * 0.28, math.cos(a) * 0.42))
        wisp(bm, base, Vector((math.cos(a), 0.15, -math.sin(a))), 0.55, 0.07, Md if i % 2 else Mb, curl=0.8, n=5)


def ghost_crown(bm, M, pv):
    """Eiskrone (bewegt sich mit dem Kopf)"""
    G, C = M('glowGhostCore'), M('ghostCloak')
    for i in range(7):
        a = -1.25 + i / 6 * 2.5
        h = 0.3 if i == 3 else 0.2 if i in (2, 4) else 0.14
        K.gem(bm, pv + Vector((math.sin(a) * 0.2, 0.26, math.cos(a) * 0.12 - 0.05)), 0.04, h, G, n=4,
              up=Vector((math.sin(a) * 0.3, 1, -0.15)).normalized())


def ghost_shards(bm, M, pv):
    """Eissplitter, die den Geist umkreisen (das Spiel dreht sie)"""
    G = M('glowGhostCore')
    for i in range(6):
        a = i / 6 * math.pi * 2
        K.gem(bm, Vector((math.sin(a) * 0.72, 1.0 + 0.2 * math.sin(a * 2), math.cos(a) * 0.72)), 0.05, 0.22, G, n=4,
              up=Vector((math.cos(a), 0.6, -math.sin(a))).normalized())


def build_frostgeist(tier='all', off=Vector(), scale=1.0):
    part = maker(GHOST)
    objs = [part('body', ghost_body), part('head', ghost_head, G_HEAD),
            part('arm_l', ghost_arm(1), (0.32, 1.46, 0.04)), part('arm_r', ghost_arm(-1), (-0.32, 1.46, 0.04))]
    if tier in ('all', 'strong', 'elite'):
        objs.append(part('tier2_wisps', ghost_tier2))
    if tier in ('all', 'elite'):
        objs += [part('elite_crown', ghost_crown, G_HEAD), part('elite_shards', ghost_shards)]
    return finish(objs, off, scale)


# =====================================================================
#  Frostbär (Schulter ~1,35 m, Länge ~2,2 m)
# =====================================================================
BEAR = ('bearFur', 'bearFurDark', 'bearFurLight', 'bearIce', 'bearIceDeep', 'bearClaw', 'bearNose', 'glowBearEye', 'glowBearCrack')
B_HEAD = Vector((0, 1.12, 0.98))


def ice_plate(bm, c, r, mi, up, scale=(1.0, 0.3, 0.8)):
    """Kantige Eisplatte, flach auf der Oberfläche (up = Flächennormale)"""
    q = UP.rotation_difference(up.normalized()).to_matrix()
    shard(bm, c, r, mi, scale, q)


def bear_body(bm, M, pv):
    F, Fd, Fl, I, Id = M('bearFur'), M('bearFurDark'), M('bearFurLight'), M('bearIce'), M('bearIceDeep')
    shard(bm, Vector((0, 1.08, 0.42)), 0.52, F, (1.15, 1.0, 1.0))                   # Schulterbuckel
    shard(bm, Vector((0, 0.98, -0.12)), 0.5, F, (1.1, 0.9, 1.25))                   # Rumpf
    shard(bm, Vector((0, 0.92, -0.62)), 0.42, Fd, (1.05, 0.95, 0.9))                # Hüfte
    shard(bm, Vector((0, 0.72, 0.1)), 0.36, Fl, (1.0, 0.6, 1.8))                    # Bauch
    shard(bm, Vector((0, 1.06, 0.82)), 0.28, F, (1.0, 1.0, 0.9), rot_x(D(-25)))     # Hals
    # Fellkanten an Flanken und Bauch
    for sx in (-1, 1):
        for j in range(6):
            z = 0.55 - j * 0.24
            fur(bm, Vector((sx * 0.5, 0.78, z)), Vector((sx, -0.3, 0)), 0.18, 0.07, Fd if j % 2 else F, droop=1.0)
    # Eisplatten auf Rücken und Schultern
    for (x, y, z, r, nx) in ((0, 1.56, 0.42, 0.2, 0), (0.28, 1.46, 0.4, 0.16, 0.6), (-0.28, 1.46, 0.4, 0.16, -0.6),
                             (0, 1.42, -0.05, 0.2, 0), (0, 1.34, -0.48, 0.17, 0)):
        ice_plate(bm, Vector((x, y, z)), r, I if x == 0 else Id, Vector((nx, 1, 0)))
    # Eiszapfen im Bauchfell
    for j in range(5):
        K.gem(bm, Vector((0.25 * (j % 2 * 2 - 1) * 0.6, 0.5, 0.35 - j * 0.18)), 0.025, 0.14, I, n=3, up=Vector((0, -1, 0)))


def bear_head(bm, M, pv):
    F, Fd, Fl, N, E, I = M('bearFur'), M('bearFurDark'), M('bearFurLight'), M('bearNose'), M('glowBearEye'), M('bearIce')
    shard(bm, pv + Vector((0, 0.04, 0.02)), 0.3, F, (1.05, 0.9, 1.0))
    shard(bm, pv + Vector((0, -0.05, 0.3)), 0.17, Fl, (0.95, 0.75, 1.25))           # Schnauze
    K.ico(bm, pv + Vector((0, 0.0, 0.5)), 0.055, mi=N, sub=1, scale=(1.3, 0.8, 0.8))
    K.box(bm, pv + Vector((0, -0.12, 0.38)), Vector((0.16, 0.03, 0.05)), mi=N)        # Maul
    for sx in (-1, 1):
        slit_eye(bm, pv + Vector((sx * 0.12, 0.12, 0.24)), sx, E, r=0.04)
        K.box(bm, pv + Vector((sx * 0.12, 0.17, 0.23)), Vector((0.1, 0.03, 0.04)), rot=rot_z(D(sx * 20)), mi=Fd)
        shard(bm, pv + Vector((sx * 0.2, 0.28, -0.06)), 0.08, Fd, (1.0, 1.0, 0.55))   # Ohren
    # Eiszapfen am Kinn
    for k in range(4):
        K.gem(bm, pv + Vector((-0.09 + k * 0.06, -0.2, 0.22)), 0.02, 0.12, I, n=3, up=Vector((0, -1, 0)))


def bear_leg(front, sx):
    def b(bm, M, pv):
        F, Fd, C = M('bearFur'), M('bearFurDark'), M('bearClaw')
        shard(bm, pv + Vector((0, -0.18, 0)), 0.22, F if front else Fd, (1.0, 1.5, 1.1))
        shard(bm, pv + Vector((0, -0.55, 0.02)), 0.16, Fd, (1.0, 1.7, 1.0))
        p = pv + Vector((0, -0.78, 0.08))
        shard(bm, p, 0.16, Fd, (1.15, 0.5, 1.4))
        for k in (-1, 0, 1):
            K.gem(bm, p + Vector((k * 0.07, -0.02, 0.2)), 0.025, 0.11, C, n=3, up=Vector((0, -0.4, 1)).normalized())
    return b


def bear_tail(bm, M, pv):
    shard(bm, pv + Vector((0, 0, -0.06)), 0.1, M('bearFurDark'), (1.0, 0.9, 1.2))


def bear_tier2(bm, M, pv):
    """Größere Platten und Eiszapfen entlang des Rückens"""
    I, Id = M('bearIce'), M('bearIceDeep')
    for k in range(7):
        z = 0.6 - k * 0.2
        y = 1.6 - abs(z - 0.2) * 0.25
        K.gem(bm, Vector((0, y, z)), 0.06, 0.26 - abs(k - 3) * 0.03, I if k % 2 else Id, n=4, up=Vector((0, 1, -0.3)).normalized())
    for sx in (-1, 1):
        ice_plate(bm, Vector((sx * 0.46, 1.2, 0.5)), 0.2, Id, Vector((sx, 0.5, 0.1)))
        ice_plate(bm, Vector((sx * 0.45, 1.12, -0.25)), 0.17, I, Vector((sx, 0.6, 0)))


def bear_elite(bm, M, pv):
    """Dicker Eispanzer (muss erst zerschlagen werden) mit leuchtenden Rissen"""
    I, Id, G = M('bearIce'), M('bearIceDeep'), M('glowBearCrack')
    for (x, y, z, r) in ((0, 1.6, 0.35, 0.42), (0, 1.52, -0.2, 0.44), (0, 1.4, -0.62, 0.34)):
        shard(bm, Vector((x, y, z)), r, I, (1.3, 0.45, 1.0))
    for sx in (-1, 1):
        shard(bm, Vector((sx * 0.5, 1.28, 0.35)), 0.26, Id, (0.5, 1.0, 1.1))
        shard(bm, Vector((sx * 0.48, 1.2, -0.3)), 0.24, Id, (0.5, 0.9, 1.2))
    # leuchtende Risse im Panzer
    random.seed(9)
    for k in range(9):
        p = Vector((random.uniform(-0.3, 0.3), 1.74, random.uniform(-0.45, 0.5)))
        K.box(bm, p, Vector((0.014, 0.012, random.uniform(0.12, 0.24))), rot=rot_y(random.uniform(-1, 1)), mi=G)


def build_frostbaer(tier='all', off=Vector(), scale=1.0):
    part = maker(BEAR)
    objs = [part('body', bear_body), part('head', bear_head, B_HEAD), part('tail', bear_tail, (0, 1.0, -0.98))]
    for nm, x, y, z, fr in (('leg_fl', 0.32, 0.86, 0.48, True), ('leg_fr', -0.32, 0.86, 0.48, True),
                            ('leg_bl', 0.32, 0.84, -0.58, False), ('leg_br', -0.32, 0.84, -0.58, False)):
        objs.append(part(nm, bear_leg(fr, 1 if x > 0 else -1), (x, y, z)))
    if tier in ('all', 'strong', 'elite'):
        objs.append(part('tier2_plates', bear_tier2))
    if tier in ('all', 'elite'):
        objs.append(part('elite_armor', bear_elite))
    return finish(objs, off, scale)


# =====================================================================
#  Splitterling (kleiner Eisgolem, ~0,95 m)
# =====================================================================
SHARD = ('shardIce', 'shardIceDeep', 'shardRock', 'shardRockLight', 'shardSnow', 'glowShardCore', 'glowShardRune')
S_CORE = Vector((0, 0.55, 0.16))


def shardling_body(bm, M, pv):
    I, Id, R, Rl, Sn, G, Ru = (M('shardIce'), M('shardIceDeep'), M('shardRock'), M('shardRockLight'),
                              M('shardSnow'), M('glowShardCore'), M('glowShardRune'))
    # Rumpf: Gletschereis, hinten und seitlich Felsplatten
    shard(bm, Vector((0, 0.56, -0.06)), 0.3, R, (1.15, 1.05, 0.85), rot_z(D(8)))
    shard(bm, Vector((0.06, 0.42, 0.06)), 0.22, Rl, (1.2, 0.7, 0.95), rot_x(D(14)))
    # Eisbrust: drei schräge Brocken, dazwischen der leuchtende Kern
    shard(bm, Vector((-0.09, 0.6, 0.14)), 0.16, I, (0.9, 1.3, 0.8), rot_z(D(-20)))
    shard(bm, Vector((0.1, 0.62, 0.13)), 0.15, Id, (0.9, 1.25, 0.8), rot_z(D(25)))
    shard(bm, Vector((0.0, 0.44, 0.18)), 0.13, I, (1.3, 0.7, 0.8))
    K.ico(bm, S_CORE + Vector((0, 0, 0.06)), 0.085, mi=G, sub=1)                     # leuchtender Kern
    for a in (0.4, 1.9, 3.3, 4.6):
        K.gem(bm, Vector((math.sin(a) * 0.3, 0.5 + 0.1 * math.cos(a * 2), math.cos(a) * 0.22 - 0.08)), 0.05, 0.16, I,
              n=4, up=Vector((math.sin(a), 0.4, math.cos(a))).normalized())
    for sx in (-1, 1):
        shard(bm, Vector((sx * 0.25, 0.62, -0.02)), 0.15, Rl, (0.5, 1.0, 0.9), rot_z(D(sx * 15)))
        # Runen auf den Felsplatten
        K.box(bm, Vector((sx * 0.33, 0.66, -0.02)), Vector((0.012, 0.1, 0.025)), mi=Ru)
        K.box(bm, Vector((sx * 0.33, 0.62, 0.04)), Vector((0.012, 0.025, 0.07)), mi=Ru)
    K.box(bm, Vector((0, 0.66, -0.36)), Vector((0.12, 0.02, 0.012)), mi=Ru)
    K.box(bm, Vector((0, 0.58, -0.36)), Vector((0.02, 0.12, 0.012)), mi=Ru)
    # Kopf: Felsbrocken mit Augenschlitzen, Schneehaube
    shard(bm, Vector((0, 0.92, 0.04)), 0.17, R, (1.15, 0.85, 1.0))
    shard(bm, Vector((0, 1.0, -0.01)), 0.16, Sn, (1.2, 0.35, 1.1), rot_z(D(-6)))
    for sx in (-1, 1):
        slit_eye(bm, Vector((sx * 0.07, 0.93, 0.18)), sx, G, r=0.035)
    # Eissplitter oben auf den Schultern
    for sx in (-1, 1):
        K.gem(bm, Vector((sx * 0.2, 0.8, -0.05)), 0.05, 0.16, Id, n=4, up=Vector((sx * 0.5, 1, -0.3)).normalized())


def shardling_arm(sx):
    def b(bm, M, pv):
        I, R = M('shardIceDeep'), M('shardRock')
        shard(bm, pv + Vector((sx * 0.08, -0.08, 0.02)), 0.1, R, (0.9, 1.2, 0.9))
        h = pv + Vector((sx * 0.12, -0.28, 0.06))
        shard(bm, h, 0.12, I, (1.0, 0.85, 1.0))                                     # Eisfaust mit Zacken
        for a in (0.3, 2.0, 4.0):
            K.gem(bm, h + Vector((math.cos(a) * 0.09, -0.02, math.sin(a) * 0.09)), 0.03, 0.1, I, n=3,
                  up=Vector((math.cos(a), -0.5, math.sin(a))).normalized())
    return b


def shardling_foot(sx):
    def b(bm, M, pv):
        shard(bm, pv + Vector((0, -0.1, 0.04)), 0.12, M('shardRock'), (1.0, 0.8, 1.25))
    return b


def shardling_tier2(bm, M, pv):
    """Kristallbüschel auf Rücken und Schultern"""
    I, Id = M('shardIce'), M('shardIceDeep')
    random.seed(31)
    for k in range(9):
        a = random.uniform(-1.4, 1.4)
        c = Vector((math.sin(a) * 0.25, 0.7 + random.uniform(-0.12, 0.12), -0.22))
        K.gem(bm, c, 0.04, random.uniform(0.14, 0.24), I if k % 2 else Id, n=4, up=Vector((math.sin(a), 0.7, -0.8)).normalized())


def shardling_elite(bm, M, pv):
    """Große, leuchtende Eisspitzen auf dem Rücken"""
    G, I = M('glowShardCore'), M('shardIce')
    for k, (x, y, s) in enumerate(((0, 0.8, 1.0), (0.18, 0.72, 0.8), (-0.18, 0.72, 0.8), (0.1, 0.52, 0.7), (-0.1, 0.52, 0.7))):
        K.gem(bm, Vector((x, y, -0.24)), 0.07 * s, 0.45 * s, G if k == 0 else I, n=5, up=Vector((x * 1.5, 0.75, -0.7)).normalized())


def build_splitterling(tier='all', off=Vector(), scale=1.0):
    part = maker(SHARD)
    objs = [part('body', shardling_body),
            part('arm_l', shardling_arm(1), (0.3, 0.66, 0.02)), part('arm_r', shardling_arm(-1), (-0.3, 0.66, 0.02)),
            part('foot_l', shardling_foot(1), (0.14, 0.24, 0.0)), part('foot_r', shardling_foot(-1), (-0.14, 0.24, 0.0))]
    if tier in ('all', 'strong', 'elite'):
        objs.append(part('tier2_crystals', shardling_tier2))
    if tier in ('all', 'elite'):
        objs.append(part('elite_spikes', shardling_elite))
    return finish(objs, off, scale)


# =====================================================================
# =====================================================================
#  Weißfang (Kopfgeld am Bergposten): riesige, alte Schneebestie mit Narben,
#  abgebrochenem rechten Horn und Eiskeule in der rechten Hand. Immer mit Eiskruste und Knochenschmuck.
# =====================================================================
K.COLORS.update({'yetiScar': 0x8e9aa8, 'clubWood': 0x5a4636})
WF = YETI + ('yetiScar', 'clubWood')


def wf_head(bm, M, pv):
    """Kopf der Schneebestie, aber das rechte Horn ist abgebrochen (kurzer Stumpf mit gezackter Bruchkante)
    und über dem linken Auge laufen drei helle Narben durchs Fell."""
    F, Fs, S, Dk, H, E, B = M('yetiFur'), M('yetiFurShade'), M('yetiSkin'), M('yetiDark'), M('yetiHorn'), M('glowYetiEye'), M('yetiBone')
    Sc = M('yetiScar')
    shard(bm, pv + Vector((0, 0.1, -0.02)), 0.28, F, (1.05, 0.95, 1.0))
    shard(bm, pv + Vector((0, 0.03, 0.18)), 0.2, S, (1.1, 0.95, 0.6))
    for sx in (-1, 1):
        K.box(bm, pv + Vector((sx * 0.075, 0.13, 0.3)), Vector((0.06, 0.022, 0.035)), rot=rot_z(D(sx * 18)), mi=Dk)
        slit_eye(bm, pv + Vector((sx * 0.075, 0.08, 0.3)), sx, E, r=0.04)
        K.gem(bm, pv + Vector((sx * 0.07, -0.1, 0.29)), 0.02, 0.09, B, n=3, up=Vector((0, 1, 0.15)).normalized())
    K.box(bm, pv + Vector((0, -0.07, 0.3)), Vector((0.08, 0.022, 0.03)), mi=Dk)
    # linkes Horn ganz, rechtes Horn abgebrochen
    p = pv + Vector((0.17, 0.2, 0.06))
    tube(bm, [p, p + Vector((0.13, 0.08, -0.02)), p + Vector((0.22, 0.2, -0.12)), p + Vector((0.2, 0.32, -0.28))],
         [0.06, 0.05, 0.034, 0.01], H, n=6)
    p = pv + Vector((-0.17, 0.2, 0.06))
    tube(bm, [p, p + Vector((-0.09, 0.05, -0.01)), p + Vector((-0.14, 0.1, -0.04))], [0.06, 0.054, 0.048], H, n=6)
    for k in range(3):                                                            # Bruchkante: Zacken
        a = k * 2.1
        K.gem(bm, p + Vector((-0.14, 0.1, -0.04)) + Vector((math.cos(a) * 0.025, 0, math.sin(a) * 0.025)), 0.018, 0.05, H, n=3,
              up=Vector((-0.5, 0.6, 0)).normalized())
    # drei Narben schräg über dem linken Auge (helle, kahle Streifen)
    for k in range(3):
        K.box(bm, pv + Vector((0.07 + k * 0.035, 0.12 + k * 0.012, 0.305)), Vector((0.012, 0.075, 0.012)), rot=rot_z(D(-28)), mi=Sc)
    for i in range(16):
        a = -2.3 + i / 15 * 4.6
        d = Vector((math.sin(a), 0.4, math.cos(a) * 0.6 - 0.3))
        if abs(a) < 0.7:
            continue
        fur(bm, pv + Vector((math.sin(a) * 0.25, 0.18 + math.cos(a) * 0.04, -0.04 + math.cos(a) * 0.12)), d, 0.17, 0.045, F if i % 2 else Fs, droop=1.4)


def wf_body(bm, M, pv):
    """Rumpf wie die Schneebestie, dazu lange helle Narben quer über Brust und Schulter"""
    yeti_body(bm, M, pv)
    Sc = M('yetiScar')
    for k in range(3):
        K.box(bm, Vector((0.05 + k * 0.07, 1.16 + k * 0.05, 0.47 - k * 0.01)), Vector((0.016, 0.2, 0.02)), rot=rot_z(D(-40)), mi=Sc)
    for k in range(2):
        K.box(bm, Vector((-0.38 - k * 0.05, 1.42 + k * 0.05, 0.22)), Vector((0.016, 0.16, 0.02)), rot=rot_z(D(30)), mi=Sc)


def wf_arm_club(bm, M, pv):
    """Rechter Arm der Schneebestie mit einer Eiskeule: Holzgriff, oben ein dicker, zackiger Eisbrocken"""
    yeti_arm(-1)(bm, M, pv)
    W, I, G = M('clubWood'), M('yetiIce'), M('glowYetiIce')
    h = pv + Vector((-0.16, -1.06, 0.18))
    a, e = h + Vector((0, 0.08, -0.08)), h + Vector((-0.02, -0.12, 0.72))
    tube(bm, [a, (a + e) / 2, e], [0.045, 0.05, 0.06], W, n=6)
    c = e + Vector((0, -0.02, 0.2))
    shard(bm, c, 0.24, I, (1.0, 0.95, 1.5))
    for k in range(7):
        t = k / 7 * math.pi * 2
        d = Vector((math.cos(t), math.sin(t) * 0.8, 0.4)).normalized()
        K.gem(bm, c + d * 0.17, 0.05, 0.22, I if k % 2 else G, n=4, up=d)
    K.gem(bm, c + Vector((0, 0, 0.3)), 0.06, 0.25, I, n=4, up=Vector((0, 0, 1)))


def build_weissfang(tier='elite', off=Vector(), scale=1.0):
    part = maker(WF)
    objs = [part('body', wf_body), part('head', wf_head, Y_NECK),
            part('arm_l', yeti_arm(1), (0.5, 1.5, 0.08)), part('arm_r', wf_arm_club, (-0.5, 1.5, 0.08)),
            part('leg_l', yeti_leg(1), (0.24, 0.56, 0.04)), part('leg_r', yeti_leg(-1), (-0.24, 0.56, 0.04)),
            part('tier2_ice', yeti_tier2), part('elite_bones', yeti_elite)]
    return finish(objs, off, scale * YETI_SCALE)


BUILDERS = {'schneebestie': build_schneebestie, 'frostgeist': build_frostgeist, 'frostbaer': build_frostbaer,
            'splitterling': build_splitterling, 'weissfang': build_weissfang}
# Größe je Stufe wie im Spiel (src/data/enemies.js, TIERS); Abstand der Stufen im Bild
SPACING = {'weissfang': 3.6, 'schneebestie': 3.3, 'frostgeist': 2.2, 'frostbaer': 3.2, 'splitterling': 1.6}


def hero(off):
    """Spielfigur als Größenvergleich (held_m.glb)"""
    path = os.path.join(K.ROOT, 'assets', 'models', 'held_m.glb')
    if not os.path.exists(path):
        return []
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    for o in new:
        if o.parent is None:
            o.location = Vector((off.x, -off.z, off.y))
    keep = ('body_', 'base_', 'armor_body_linen', 'brows', 'eyes', 'lashes')
    meshes = []
    for o in new:
        if o.type != 'MESH':
            continue
        n = o.data.name
        if n.startswith(keep) or n == 'hair':
            meshes.append(o)
        else:
            o.hide_render = True
    return meshes


if __name__ == '__main__':
    args = sys.argv[1:]
    only = [a for a in args if a in BUILDERS] or list(BUILDERS)
    if '--render' in args:
        folder = args[args.index('--render') + 1]
        os.makedirs(folder, exist_ok=True)
        for key in only:
            K.clear_scene()
            allo, sp = [], SPACING[key]
            for i, (tier, sc) in enumerate((('normal', 1.0), ('strong', 1.15), ('elite', 1.4))):
                allo += BUILDERS[key](tier, Vector((i * sp - sp * 0.5, 0, 0)), sc)
            for o in allo:
                K.add_outline(o, 0.012)
            hm = hero(Vector((-sp * 1.25, 0, 0)))
            bpy.context.view_layer.update()
            co = K.stage(res=(1600, 620), transparent=True, world=1.0)
            K.frame_camera(co, allo + hm, direction=Vector((-0.55, 1, -0.42)), margin=1.08)
            K.render(os.path.join(folder, f'{key}.png'), backdrop=0xb8c6d2)
    else:
        for key in only:
            K.clear_scene()
            objs = BUILDERS[key]()
            out = os.path.join(K.ROOT, 'assets', 'models', f'{key}.glb')
            print(key, 'Teile:', [o.name for o in objs], 'Dreiecke:', sum(K.tris(o) for o in objs))
            K.export_glb(objs, out)
            print('→', out)
