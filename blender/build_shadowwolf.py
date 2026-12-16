"""
Schattenwolf – feindliche Schattenkreatur (assets/models/schattenwolf.glb).

Keine normalen Tiere: Wesen aus Schatten, bedrohlich wie Königin Kribbelbein, aber kindgerecht
(kein Blut, nichts Verstörendes).
  • fast schwarzes Fell mit violett-grauem Schimmer; Rücken, Schwanz und Beine lösen sich in Schattenschwaden auf
  • ausgemergelt und kantig: lange dünne Beine, Rippen-Andeutung, gekrümmter Rücken mit stacheligem Kamm
  • lange spitze Schnauze, gefletschte (stilisierte) Zähne, Ohren nach hinten angelegt
  • Augen ohne Pupillen, kalt glimmend (Material glowShadowEye → im Spiel heller je Stufe)
  Klar anders als der Tierfreund der Druidin (hell, rund, Blätter): build_companions.py

Teile (das Spiel bewegt sie, wie beim Waldwolf):
  body  head  tail  leg_fl leg_fr leg_bl leg_br
Stufen-Teile (das Spiel blendet sie je Stufe ein, src/entities/Enemy.js):
  tier2_smoke          Stufe 2: dichterer Schattenrauch
  elite_mane           Rudelführer „Graumähne“: Mähne aus wabernden Schatten
  elite_cracks         Graumähne: glutrot leuchtende Risse im Fell
  elite_eyes           Graumähne: glutrote Augen (liegen über den violetten)

  bl/bin/python blender/build_shadowwolf.py [--render bild.png]   (Bild: alle 3 Stufen + Tierfreund)
"""
import sys, os, math, random
import bpy, bmesh
from mathutils import Vector, Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import itemkit as K

D = math.radians
random.seed(7)
K.COLORS.update({
    'shadowFur': 0x1e1924,    # fast schwarz
    'shadowSheen': 0x3a3248,  # violett-grauer Schimmer an Kanten und Rippen
    'shadowSmoke': 0x2c2536,  # Schattenschwaden
    'shadowWisp': 0x4a3f5e,   # hellere Schwadenspitzen
    'shadowTooth': 0xc8bfd4,  # stilisierte Zähne
    'shadowMane': 0x5c5668,   # graue Schattenmähne
    'glowShadowEye': 0xc9a8ff,  # blassviolett
    'glowEmber': 0xff5a2a,      # glutrot (Graumähne: Augen und Risse)
})
OUT = os.path.join(K.ROOT, 'assets', 'models', 'schattenwolf.glb')
YUP = Matrix.Rotation(D(90), 4, 'X')
MATS = ('shadowFur', 'shadowSheen', 'shadowSmoke', 'shadowWisp', 'shadowTooth', 'shadowMane', 'glowShadowEye', 'glowEmber')


def part(name, build, pivot=(0, 0, 0), offset=Vector()):
    M = K.Mats(*MATS)
    bm = bmesh.new()
    build(bm, M, Vector(pivot))
    bmesh.ops.translate(bm, verts=bm.verts, vec=-Vector(pivot))
    ob = K.new_obj(name, bm, M.names)
    ob.data.transform(YUP)
    ob.location = YUP @ Vector(pivot) + offset
    return ob


def shard(bm, c, r, mi, scale, rot=None):
    """Kantiger Brocken: Ikosaeder ohne Unterteilung, verzerrt und gedreht"""
    fs = K.ico(bm, Vector(), r, mi=mi, sub=1, scale=scale)
    vs = {v for f in fs for v in f.verts}
    m = rot or Matrix.Identity(3)
    for v in vs:
        v.co = m @ v.co + c
    return fs


def wisp(bm, base, d, length, width, mi, curl=0.0, n=5):
    """Schattenschwade: gebogene, spitz auslaufende Rauchzunge (eine durchgehende Röhre, 5-eckig)"""
    d = d.normalized()
    side = d.cross(Vector((0, 1, 0)))
    if side.length < 0.1:
        side = d.cross(Vector((1, 0, 0)))
    side.normalize()
    pts, p, dd = [], base.copy(), d
    for i in range(n + 1):
        pts.append(p.copy())
        dd = (dd + side * curl * 0.35).normalized()
        p = p + dd * (length / n)
    rings = []
    for i, c in enumerate(pts):
        t = i / n
        r = width * (1 - t) ** 0.8 * (1 + 0.25 * math.sin(t * 9))
        tan = (pts[min(i + 1, n)] - pts[max(i - 1, 0)]).normalized()
        u = tan.cross(Vector((0, 1, 0)) if abs(tan.y) < 0.9 else Vector((1, 0, 0))).normalized()
        v = tan.cross(u).normalized()
        if r < 1e-4:
            rings.append([bm.verts.new(c)])
        else:
            rings.append([bm.verts.new(c + (u * math.cos(k * 2 * math.pi / 5) + v * math.sin(k * 2 * math.pi / 5)) * r) for k in range(5)])
    fs = []
    for i in range(n):
        A, B = rings[i], rings[i + 1]
        for k in range(5):
            if len(B) == 1:
                fs.append(bm.faces.new((A[k], A[(k + 1) % 5], B[0])))
            else:
                fs.append(bm.faces.new((A[k], A[(k + 1) % 5], B[(k + 1) % 5], B[k])))
    fs.append(bm.faces.new(list(reversed(rings[0]))))
    K.set_mat(fs, mi)
    return fs


def rot_x(a):
    return Matrix.Rotation(a, 3, 'X')


# ---------------------------------------------------------------- Rumpf
def body(bm, M, pv):
    F, S, W, L = M('shadowFur'), M('shadowSheen'), M('shadowSmoke'), M('shadowWisp')
    # Gekrümmter Rücken: drei kantige Brocken im Bogen (Schulter hoch, Hüfte tiefer)
    shard(bm, Vector((0, 1.02, 0.42)), 0.27, F, (0.85, 1.0, 1.2), rot_x(D(-12)))     # Schultern/Brust
    shard(bm, Vector((0, 1.05, 0.05)), 0.24, F, (0.7, 0.8, 1.4), rot_x(D(8)))        # Mitte (schmal: ausgemergelt)
    shard(bm, Vector((0, 0.95, -0.3)), 0.22, F, (0.78, 0.9, 1.1), rot_x(D(18)))      # Hüfte
    shard(bm, Vector((0, 0.86, 0.02)), 0.13, F, (0.6, 0.6, 2.2))                    # eingezogener Bauch
    # Hals nach vorn-oben
    shard(bm, Vector((0, 1.17, 0.66)), 0.15, F, (0.85, 1.5, 0.9), rot_x(D(-40)))
    # Rippen-Andeutung: schmale, schimmernde Leisten an den Flanken
    for sx in (-1, 1):
        for j in range(3):
            z = 0.3 - j * 0.13
            K.box(bm, Vector((sx * 0.175, 0.98, z)), Vector((0.012, 0.13, 0.018)), mi=S)
    # Stacheliger Fellkamm entlang des gekrümmten Rückens
    for i in range(9):
        t = i / 8
        z = 0.62 - t * 1.0
        y = 1.26 + math.sin(t * math.pi) * 0.1 - t * 0.05
        K.gem(bm, Vector((0, y, z)), 0.05, 0.2 + 0.08 * math.sin(t * math.pi), F if i % 2 else S, n=4,
              up=Vector((0, 1, -0.55)).normalized())
    # Schatten lösen sich vom Rücken
    for i in range(4):
        z = 0.3 - i * 0.22
        wisp(bm, Vector((random.uniform(-0.06, 0.06), 1.18, z)), Vector((random.uniform(-0.4, 0.4), 1.0, -0.7)), 0.42, 0.07, W if i % 2 else L, curl=0.6 * (1 if i % 2 else -1))


def head(bm, M, pv):
    F, S, T, E = M('shadowFur'), M('shadowSheen'), M('shadowTooth'), M('glowShadowEye')
    c = Vector((0, 1.32, 0.86))
    shard(bm, c, 0.17, F, (0.9, 0.8, 1.15), rot_x(D(-8)))                            # Schädel, flach und kantig
    # Lange, spitze Schnauze (Ober- und Unterkiefer, leicht geöffnet)
    K.gem(bm, c + Vector((0, 0.0, 0.2)), 0.085, 0.5, F, n=4, up=Vector((0, -0.12, 1)).normalized())
    K.gem(bm, c + Vector((0, -0.09, 0.16)), 0.06, 0.38, S, n=4, up=Vector((0, -0.35, 1)).normalized())
    # Gefletschte Zähne (stilisiert: kleine helle Dreiecke)
    for sx in (-1, 1):
        for j in range(3):
            K.gem(bm, c + Vector((sx * 0.045, -0.055, 0.2 + j * 0.07)), 0.014, 0.07, T, n=3, up=Vector((0, -1, 0.2)).normalized())
        # Ohren nach hinten angelegt
        K.gem(bm, c + Vector((sx * 0.1, 0.12, -0.08)), 0.05, 0.26, S, n=3, up=Vector((sx * 0.25, 0.35, -1)).normalized())
        # Augen: schmale, schräge Leuchtschlitze ohne Pupille
        e = K.ico(bm, Vector(), 0.04, mi=E, sub=1, scale=(1.3, 0.45, 0.8))
        vs = {v for f in e for v in f.verts}
        m = Matrix.Rotation(D(sx * -22), 3, 'Z')
        for v in vs:
            v.co = m @ v.co + c + Vector((sx * 0.085, 0.06, 0.13))
    # kantige Wangen-Zotteln
    for sx in (-1, 1):
        K.gem(bm, c + Vector((sx * 0.13, -0.06, -0.02)), 0.05, 0.18, F, n=4, up=Vector((sx, -0.4, -0.6)).normalized())


def tail(bm, M, pv):
    F, W, L = M('shadowFur'), M('shadowSmoke'), M('shadowWisp')
    K.gem(bm, pv + Vector((0, -0.05, -0.12)), 0.08, 0.32, F, n=4, up=Vector((0, -0.4, -1)).normalized())
    # Schwanz geht in Schattenschwaden über
    wisp(bm, pv + Vector((0, -0.12, -0.25)), Vector((0, -0.25, -1)), 0.6, 0.08, W, curl=0.5, n=4)
    wisp(bm, pv + Vector((0.03, -0.1, -0.3)), Vector((0.3, 0.1, -1)), 0.4, 0.05, L, curl=-0.6)


def leg(front):
    def b(bm, M, pv):
        F, S, W, T = M('shadowFur'), M('shadowSheen'), M('shadowSmoke'), M('shadowTooth')
        # lang und dünn, kantig; Hinterbeine mit Sprunggelenk nach hinten
        kz = 0.05 if front else -0.1
        shard(bm, pv + Vector((0, -0.2, kz * 0.3)), 0.09, F, (0.7, 2.6, 0.9))
        shard(bm, pv + Vector((0, -0.6, kz)), 0.05, F, (0.8, 7.2, 0.8))
        # Pfote spitz mit Krallen
        p = pv + Vector((0, -0.92, kz + 0.04))
        shard(bm, p, 0.06, S, (1.0, 0.55, 1.5))
        for sx in (-1, 0, 1):
            K.gem(bm, p + Vector((sx * 0.035, -0.02, 0.08)), 0.012, 0.07, T, n=3, up=Vector((0, -0.3, 1)).normalized())
        # Schatten lösen sich vom Bein
        wisp(bm, pv + Vector((0, -0.5, kz - 0.03)), Vector((0, -0.75, -0.6)), 0.3, 0.045, W, curl=0.5)
        wisp(bm, pv + Vector((0, -0.8, kz)), Vector((0, -0.5, -0.8)), 0.22, 0.04, W, curl=-0.6)
    return b


# ---------------------------------------------------------------- Stufen-Teile
def tier2_smoke(bm, M, pv):
    W, L = M('shadowSmoke'), M('shadowWisp')
    for i in range(10):
        a = i / 10 * math.pi * 2
        base = Vector((math.cos(a) * 0.18, 1.0 + random.uniform(-0.1, 0.15), 0.05 + math.sin(a) * 0.45))
        wisp(bm, base, Vector((math.cos(a) * 0.8, 0.7, math.sin(a) * 0.4 - 0.5)), 0.42, 0.07, W if i % 2 else L, curl=0.5)


def elite_mane(bm, M, pv):
    G, W = M('shadowMane'), M('shadowWisp')
    # Mähne aus wabernden Schatten um Hals und Schultern
    for i in range(16):
        a = -math.pi * 0.95 + i / 15 * math.pi * 1.9
        base = Vector((math.sin(a) * 0.2, 1.18 + math.cos(a) * 0.08, 0.6 + math.cos(a) * 0.1))
        out = Vector((math.sin(a) * 1.0, 0.7 + math.cos(a) * 0.3, -0.6)).normalized()
        wisp(bm, base, out, 0.5 + 0.15 * math.cos(a), 0.08, G if i % 3 else W, curl=0.6 * (1 if i % 2 else -1))


def elite_cracks(bm, M, pv):
    R = M('glowEmber')
    # leuchtende Risse: schmale Zickzack-Linien auf Flanken und Schultern
    for sx in (-1, 1):
        for (z0, y0) in ((0.42, 1.08), (0.05, 1.05), (-0.28, 0.98)):
            p = Vector((sx * 0.2, y0, z0))
            for k in range(3):
                q = p + Vector((sx * 0.01, random.uniform(-0.08, 0.08), -0.08))
                mid = (p + q) / 2
                d = (q - p)
                K.box(bm, mid, Vector((0.01, 0.01 + abs(d.y) * 0.35, abs(d.z) * 0.5 + 0.012)), mi=R)
                p = q


def elite_eyes(bm, M, pv):
    R = M('glowEmber')
    c = Vector((0, 1.32, 0.86))
    for sx in (-1, 1):
        e = K.ico(bm, Vector(), 0.046, mi=R, sub=1, scale=(1.35, 0.5, 0.85))
        vs = {v for f in e for v in f.verts}
        m = Matrix.Rotation(D(sx * -22), 3, 'Z')
        for v in vs:
            v.co = m @ v.co + c + Vector((sx * 0.087, 0.062, 0.135))


def build(offset=Vector(), tier='all', scale=1.0):
    objs = [part('body', body), part('head', head, (0, 1.2, 0.68)), part('tail', tail, (0, 1.0, -0.42))]
    for nm, x, z, fr in (('leg_fl', 0.13, 0.45, True), ('leg_fr', -0.13, 0.45, True), ('leg_bl', 0.14, -0.32, False), ('leg_br', -0.14, -0.32, False)):
        objs.append(part(nm, leg(fr), (x, 0.98, z)))
    if tier in ('all', 'strong', 'elite'):
        objs.append(part('tier2_smoke', tier2_smoke))
    if tier in ('all', 'elite'):
        objs += [part('elite_mane', elite_mane), part('elite_cracks', elite_cracks), part('elite_eyes', elite_eyes, (0, 1.2, 0.68))]
    for o in objs:
        o.location = o.location * scale + offset
        o.scale = (scale, scale, scale)
    return objs


if __name__ == '__main__':
    args = sys.argv[1:]
    K.clear_scene()
    if '--render' not in args:
        objs = build()
        print('Teile:', [o.name for o in objs], 'Dreiecke:', sum(K.tris(o) for o in objs))
        K.export_glb(objs, OUT)
        print('→', OUT)
    else:
        import build_companions as BC
        path = args[args.index('--render') + 1]
        allo = []
        # Stufe 1, Stufe 2, Graumähne (Elite), daneben der Tierfreund der Druidin
        for i, (tier, sc) in enumerate((('normal', 1.0), ('strong', 1.18), ('elite', 1.5))):
            allo += build(Vector((i * 3.0 - 4.5, i * 0.6, 0)), tier, sc)
        comp = BC.build()
        for o in comp:
            o.location += Vector((4.6, 1.6, 0))
        allo += comp
        for o in allo:
            K.add_outline(o, 0.012)
        bpy.context.view_layer.update()
        co = K.stage(res=(1800, 760), transparent=True, world=1.0)
        K.frame_camera(co, allo, direction=Vector((-0.85, 1, -0.45)), margin=1.08)
        K.render(path, backdrop=0x8a9478)
