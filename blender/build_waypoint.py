"""
Wegstein (Schnellreise-Punkt): runder Steinkreis mit Torbogen und Runen.

  bl/bin/python blender/build_waypoint.py [--render datei.png] [--no-export]

Ergebnis: assets/models/wegstein.glb
  - waypoint      Sockel, Säulen, Bogen, Menhire (Stein, Moos)
  - Material „rune“ (Runen, Ringe, Kristall): im Spiel dunkel, wenn inaktiv,
    bernsteinfarben leuchtend, wenn aktiviert (Game.js schaltet die Farbe um)
  - crystal       schwebender Kristall im Bogen (dreht sich im Spiel)
Ursprung: Mitte am Boden, Vorderseite (Durchgang) zeigt nach +Z im Spiel.
"""
import sys, os, math, random
import bpy, bmesh
from mathutils import Vector, Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import itemkit as K

D = math.radians
K.COLORS.update({'rune': 0x4a4c58, 'stoneGrey': 0x8f8a84, 'stoneLight': 0xa9a29a})
OUT = os.path.join(K.ROOT, 'assets', 'models', 'wegstein.glb')
YUP = Matrix.Rotation(D(90), 4, 'X')  # gebaut mit Y oben → Blender Z oben
rnd = random.Random(7)


def stone_block(bm, c, size, mi, tilt=0.0, bevel=0.05):
    rot = (Matrix.Rotation(tilt, 3, 'Z') @ Matrix.Rotation(rnd.uniform(-0.12, 0.12), 3, 'Y'))
    K.box(bm, c, size, rot=rot, mi=mi, bevel=bevel)


def rune_glyph(bm, origin, u, v, s, mi, kind):
    """Eine einfache Rune als flache Leiste(n) auf einer Fläche (u: rechts, v: oben)."""
    bars = {
        0: [((0, -1), (0, 1)), ((0, 0.4), (0.55, 1)), ((0, -0.1), (0.55, 0.5))],   # ᚠ-artig
        1: [((0, -1), (0, 1)), ((-0.6, 0.5), (0.6, -0.5))],                       # Stab mit Schräge
        2: [((-0.5, -1), (0, 1)), ((0, 1), (0.5, -1)), ((-0.3, -0.2), (0.3, -0.2))],  # ᚨ-artig
        3: [((0, -1), (0, 1)), ((-0.5, 1), (0.5, 0.3)), ((-0.5, 0.3), (0.5, 1))],   # Stern-Rune
    }[kind % 4]
    w = 0.13
    for (a0, b0), (a1, b1) in bars:
        p0 = Vector((a0, b0)) * s; p1 = Vector((a1, b1)) * s
        d = (p1 - p0).normalized(); n = Vector((-d.y, d.x)) * s * w
        poly = [p0 - n, p1 - n, p1 + n, p0 + n]
        K.plate(bm, [(p.x, p.y) for p in poly], u, v, origin=origin, thick=0.012, mi=mi)


def build():
    M = K.Mats('stoneGrey', 'stoneLight', 'stoneDark', 'moss', 'rune')
    S, L, DK, MO, R = (M(n) for n in ('stoneGrey', 'stoneLight', 'stoneDark', 'moss', 'rune'))
    bm = bmesh.new()

    # Sockel: zwei Stufen, achteckig
    K.lathe(bm, [(0, 2.05), (0.05, 2.05), (0.08, 1.95), (0.08, 0)], segs=12, mi=DK, phase=0.13)
    K.lathe(bm, [(0.07, 1.55), (0.11, 1.55), (0.14, 1.48), (0.14, 0)], segs=12, mi=S, phase=0.4)
    # Runenring im Boden + Mittelkreis
    ring_r = 1.15
    for k in range(16):
        a0, a1 = 2 * math.pi * k / 16 + 0.04, 2 * math.pi * (k + 1) / 16 - 0.04
        if k % 2:
            continue
        pts = [(math.cos(a) * r, math.sin(a) * r) for r, a in ((ring_r - 0.07, a0), (ring_r - 0.07, a1),
                                                                (ring_r + 0.07, a1), (ring_r + 0.07, a0))]
        K.plate(bm, pts, Vector((1, 0, 0)), Vector((0, 0, -1)), origin=Vector((0, 0.15, 0)), thick=0.012, mi=R)
    K.lathe(bm, [(0.13, 0.42), (0.16, 0.42), (0.17, 0.36), (0.17, 0)], segs=10, mi=R)

    # Säulen links/rechts: drei gestapelte, leicht versetzte Blöcke
    for sx in (-1, 1):
        x = sx * 1.12
        y = 0.14
        for i, (hw, hh) in enumerate(((0.34, 0.42), (0.3, 0.46), (0.27, 0.4))):
            stone_block(bm, Vector((x + rnd.uniform(-0.03, 0.03), y + hh, 0)), (hw, hh, hw * 0.9),
                        L if i == 1 else S, tilt=rnd.uniform(-0.05, 0.05))
            # Rune vorne auf dem mittleren Block
            if i == 1:
                rune_glyph(bm, Vector((x, y + hh, hw * 0.9 + 0.01)), Vector((1, 0, 0)), Vector((0, 1, 0)),
                           0.17, R, 0 if sx < 0 else 2)
            y += hh * 2 - 0.02
        # Moos am Fuß
        K.ico(bm, Vector((x + sx * 0.2, 0.18, 0.22)), 0.18, mi=MO, sub=1, scale=(1.4, 0.35, 1))
    top = y
    # Bogen: Sturz aus drei Steinen + Schlussstein mit Rune
    for sx in (-1, 1):
        stone_block(bm, Vector((sx * 0.85, top + 0.2, 0)), (0.62, 0.2, 0.3), S, tilt=sx * 0.12)
    K.box(bm, Vector((0, top + 0.32, 0)), (0.26, 0.27, 0.32), mi=L, bevel=0.05)
    rune_glyph(bm, Vector((0, top + 0.32, 0.335)), Vector((1, 0, 0)), Vector((0, 1, 0)), 0.15, R, 3)
    K.ico(bm, Vector((0.55, top + 0.42, 0.05)), 0.2, mi=MO, sub=1, scale=(1.6, 0.35, 1.0))
    K.ico(bm, Vector((-0.9, top + 0.36, -0.05)), 0.16, mi=MO, sub=1, scale=(1.4, 0.3, 0.9))

    # Vier kleine Menhire am Rand (hinten und seitlich), je mit Runenpunkt
    for ang, h in ((D(140), 0.95), (D(40), 0.8), (D(220), 0.7), (D(320), 0.85)):
        c = Vector((math.cos(ang) * 1.72, 0, -math.sin(ang) * 1.72))
        K.lathe(bm, [(0.1, 0.26), (h * 0.6, 0.22), (h, 0.12), (h + 0.12, 0)], segs=6, mi=S, center=c,
                phase=rnd.uniform(0, 1))
        out = Vector((c.x, 0, c.z)).normalized()
        K.gem(bm, c + out * 0.23 + Vector((0, h * 0.55, 0)), 0.06, 0.12, R, n=4, up=out)
    ob = K.new_obj('waypoint', bm, M.names)
    ob.data.transform(YUP)

    # Schwebender Kristall (eigenes Objekt, dreht sich im Spiel)
    M2 = K.Mats('rune')
    bc = bmesh.new()
    K.gem(bc, Vector((0, 0, 0)), 0.22, 0.75, 0, n=6)
    cr = K.new_obj('crystal', bc, M2.names)
    cr.data.transform(YUP)
    cr.location = (0, 0, 1.4)
    return [ob, cr]


if __name__ == '__main__':
    args = sys.argv[1:]
    K.clear_scene()
    objs = build()
    print('Dreiecke:', sum(K.tris(o) for o in objs))
    if '--no-export' not in args:
        K.export_glb(objs, OUT)
        print('→', OUT)
    if '--render' in args:
        path = args[args.index('--render') + 1]
        # einmal dunkel, einmal leuchtend nebeneinander
        import bpy
        for o in objs:
            K.add_outline(o, 0.02)
        co = K.stage(res=(1100, 620), transparent=True, world=1.0)
        lit = [o.copy() for o in objs]
        for o in lit:
            o.data = o.data.copy()
            bpy.context.scene.collection.objects.link(o)
            o.location.x += 5
            o.data.materials[o.data.materials.find('rune')] = K.mat('glowRune')
        bpy.context.view_layer.update()
        K.frame_camera(co, objs + lit, direction=Vector((0.35, 1, -0.55)), margin=1.08)
        K.render(path, backdrop=0x7a8a6a)
