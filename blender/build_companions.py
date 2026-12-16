"""
Tierfreund der Druidin: Waldwolf (freundlich-edel, helles Fell, leuchtende Blätter-Markierung).
Er soll sich klar von den feindlichen Wölfen (dunkel, struppig) unterscheiden.

  bl/bin/python blender/build_companions.py [--render datei.png] [--no-export]

Ergebnis: assets/models/waldwolf.glb mit Einzelteilen, die das Spiel bewegt (src/entities/Companion.js):
  body                 Rumpf, Hals, Brustfell, Blätterkranz am Nacken
  head                 Kopf mit Schnauze, Ohren, Augen, Blattzeichen auf der Stirn (Drehpunkt: Nacken)
  tail                 buschiger Schweif (Drehpunkt: Ansatz)
  leg_fl leg_fr leg_bl leg_br   Beine (Drehpunkt: Schulter/Hüfte)
Ursprung: Mitte am Boden, Blick nach +Z im Spiel.
"""
import sys, os, math
import bpy, bmesh
from mathutils import Vector, Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import itemkit as K

D = math.radians
K.COLORS.update({'wolfFur': 0xddd5c4, 'wolfShade': 0xb3a894, 'wolfMuzzle': 0xf0ead8, 'wolfNose': 0x3a302a,
                 'glowLeafAlly': 0xa8d870, 'eyeAlly': 0x3a5a2a})
OUT = os.path.join(K.ROOT, 'assets', 'models', 'waldwolf.glb')
YUP = Matrix.Rotation(D(90), 4, 'X')   # gebaut mit Y oben, Blick nach +Z → Blender Z oben, Blick −Y


def part(name, build, pivot):
    M = K.Mats('wolfFur', 'wolfShade', 'wolfMuzzle', 'wolfNose', 'glowLeafAlly', 'eyeAlly')
    bm = bmesh.new()
    build(bm, M, Vector(pivot))
    # Drehpunkt in den Ursprung des Objekts legen
    bmesh.ops.translate(bm, verts=bm.verts, vec=-Vector(pivot))
    ob = K.new_obj(name, bm, M.names)
    ob.data.transform(YUP)
    ob.location = YUP @ Vector(pivot)
    return ob


def fur_tufts(bm, c, n, r, mi, up=Vector((0, 1, 0)), size=0.09):
    """Kleine spitze Fellbüschel (Kegel) rund um einen Punkt"""
    for i in range(n):
        a = i / n * 2 * math.pi
        d = Vector((math.cos(a), 0.3, math.sin(a))).normalized()
        K.gem(bm, c + d * r, size * 0.45, size * 1.6, mi, n=4, up=(d + up * 0.6).normalized())


def body(bm, M, pv):
    F, S, W, L = M('wolfFur'), M('wolfShade'), M('wolfMuzzle'), M('glowLeafAlly')
    K.ico(bm, Vector((0, 0.72, 0.05)), 0.34, mi=F, sub=2, scale=(0.82, 0.78, 1.55))     # Rumpf
    K.ico(bm, Vector((0, 0.86, -0.05)), 0.26, mi=S, sub=1, scale=(0.75, 0.35, 1.5))     # dunklerer Rücken
    K.ico(bm, Vector((0, 0.82, 0.5)), 0.27, mi=F, sub=2, scale=(0.9, 1.0, 0.9))         # Schultern
    K.ico(bm, Vector((0, 1.0, 0.68)), 0.17, mi=F, sub=1, scale=(0.9, 1.3, 0.9))         # Hals
    K.ico(bm, Vector((0, 0.7, 0.66)), 0.2, mi=W, sub=1, scale=(0.9, 1.2, 0.6))          # Brustfell
    fur_tufts(bm, Vector((0, 0.62, 0.72)), 6, 0.12, W, up=Vector((0, -1, 0.5)), size=0.08)
    # Blätterkranz am Nacken (leuchtet sanft)
    for i in range(9):
        a = -math.pi * 0.85 + i / 8 * math.pi * 1.7
        p = Vector((math.sin(a) * 0.2, 1.08 + math.cos(a) * 0.05, 0.62 + math.cos(a) * 0.12))
        out = Vector((math.sin(a), 0.4, math.cos(a) * 0.5)).normalized()
        K.leaf(bm, p, out, Vector((0, 1, 0)), 0.1, L)
    # Blattmuster an der Flanke
    for sx in (-1, 1):
        for j in range(3):
            p = Vector((sx * 0.27, 0.78 - j * 0.06, 0.15 - j * 0.17))
            K.leaf(bm, p, Vector((sx, 0.2, 0)), Vector((0, 0.4, -1)).normalized(), 0.08, L)


def head(bm, M, pv):
    F, S, W, N, L, E = M('wolfFur'), M('wolfShade'), M('wolfMuzzle'), M('wolfNose'), M('glowLeafAlly'), M('eyeAlly')
    c = Vector((0, 1.2, 0.86))
    K.ico(bm, c, 0.2, mi=F, sub=2, scale=(1.0, 0.9, 1.05))                                  # Schädel
    K.ico(bm, c + Vector((0, -0.06, 0.17)), 0.09, mi=W, sub=1, scale=(0.85, 0.72, 1.6))      # Schnauze
    K.ico(bm, c + Vector((0, -0.03, 0.31)), 0.04, mi=N, sub=1)                              # Nase
    for sx in (-1, 1):
        K.gem(bm, c + Vector((sx * 0.11, 0.17, -0.03)), 0.07, 0.2, S, n=4, up=Vector((sx * 0.3, 1, -0.15)).normalized())   # Ohren
        K.ico(bm, c + Vector((sx * 0.085, 0.04, 0.17)), 0.036, mi=E, sub=1, scale=(1, 0.8, 0.6))   # freundliche Augen
        K.ico(bm, c + Vector((sx * 0.15, -0.05, 0.02)), 0.08, mi=W, sub=1, scale=(0.7, 0.8, 1.0))   # Wangenfell
    K.leaf(bm, c + Vector((0, 0.14, 0.15)), Vector((0, 0.7, 1)).normalized(), Vector((0, 1, -0.3)).normalized(), 0.09, L)  # Stirnblatt


def tail(bm, M, pv):
    F, S, W = M('wolfFur'), M('wolfShade'), M('wolfMuzzle')
    for i in range(4):
        t = i / 3
        K.ico(bm, pv + Vector((0, 0.04 - t * 0.12, -0.12 - t * 0.2)), 0.1 + 0.03 * math.sin(t * math.pi), mi=F if i < 3 else W, sub=1)
    K.gem(bm, pv + Vector((0, -0.1, -0.42)), 0.08, 0.2, W, n=5, up=Vector((0, -0.4, -1)).normalized())


def leg(front):
    def b(bm, M, pv):
        F, S, W = M('wolfFur'), M('wolfShade'), M('wolfMuzzle')
        K.ico(bm, pv + Vector((0, -0.14, 0)), 0.11, mi=F, sub=1, scale=(0.8, 1.9, 0.95))
        lz = 0.02 if front else -0.05
        K.ico(bm, pv + Vector((0, -0.42, lz)), 0.065, mi=F, sub=1, scale=(0.95, 3.4, 0.95))
        K.ico(bm, pv + Vector((0, -0.64, lz + 0.03)), 0.075, mi=W, sub=1, scale=(1, 0.65, 1.45))      # Pfote
    return b


def build():
    objs = [part('body', body, (0, 0, 0)), part('head', head, (0, 1.05, 0.7)), part('tail', tail, (0, 0.85, -0.42))]
    for nm, x, z, fr in (('leg_fl', 0.14, 0.48, True), ('leg_fr', -0.14, 0.48, True), ('leg_bl', 0.15, -0.3, False), ('leg_br', -0.15, -0.3, False)):
        objs.append(part(nm, leg(fr), (x, 0.7, z)))
    return objs


if __name__ == '__main__':
    args = sys.argv[1:]
    K.clear_scene()
    objs = build()
    print('Teile:', [o.name for o in objs], 'Dreiecke:', sum(K.tris(o) for o in objs))
    if '--no-export' not in args:
        K.export_glb(objs, OUT)
        print('→', OUT)
    if '--render' in args:
        path = args[args.index('--render') + 1]
        for o in objs:
            K.add_outline(o, 0.01)
        co = K.stage(res=(900, 620), transparent=True, world=1.0)
        for i, d in enumerate((Vector((-0.8, 1, -0.45)), Vector((-1, 0, -0.15)))):
            K.frame_camera(co, objs, direction=d, margin=1.15)
            K.render(path.replace('.png', f'_{i}.png'), backdrop=0x7a8a6a)
