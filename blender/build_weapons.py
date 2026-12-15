"""
Waffen und Schilde, mittelalterlich und in gedämpften Farben (ART_STYLE.md, „Gegenstände“).
Jede Stufe hat ihr eigenes Modell; jede Waffe wird einzeln exportiert:

    assets/models/weapons/<modelId>.glb      (modelId wie in src/data/items.js → ITEM_TYPES)

  sword_0 … sword_3     Kurzschwert, Einhandschwert, Langschwert, Runenschwert
  axe_0, mace_1         Bartaxt, Streitkolben
  shield_0 … shield_3   Brett-Rundschild, Leder-Rundschild, Wappenschild, beschlagener Wappenschild
  bow_0 … bow_3         Holzbogen, Eibenlangbogen, Reflexbogen, Elfenbogen;  quiver (Köcher)
  staff_0 … staff_3     Zauberstäbe;  nature_0 … nature_3  Naturstäbe der Druidin

Achsen (wie der Griff-Rahmen der Hand in build_heroes.py): Ursprung = Griffpunkt,
Klinge/Stab entlang +Y, flache Klingenseite ±Z, Schild-Vorderseite +Z, Bogensehne zu −X.
Leuchtende Teile heißen glow… (glowRune, glowGem, glowAmber, glowSeed). Teile, die im Spiel
schweben sollen, liegen als eigenes Objekt „float_…“ im Modell.

Aufruf (bpy-Modul):
    bl/bin/python blender/build_weapons.py [ids|gruppe …] [--render ordner] [--no-export]
    gruppen: swords, shields, bows, staffs, nature, extra, all
"""
import bpy, bmesh, math, os, sys, random
from mathutils import Vector, Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import itemkit as K  # noqa: E402
from itemkit import D, lathe, sweep, circle, box, plate, rivet, ico, gem, leaf, set_mat, faces_of  # noqa: E402

OUT = os.path.join(K.ROOT, 'assets', 'models', 'weapons')
Y = Vector((0, 1, 0))
Z = Vector((0, 0, 1))


# ---------------------------------------------------------------------------
#  Schwert-Bausteine
# ---------------------------------------------------------------------------
def blade(bm, mi, L, w, th, y0=0.0, taper=0.75, tip=0.16, fuller=0.0, ridge=1.15, rings=6):
    """Klinge entlang +Y ab y0. Querschnitt mit Schneiden (±w) und – bei fuller > 0 – einer
    Hohlkehle in der Mitte (bis zu diesem Anteil der Länge), sonst mit Mittelgrat."""
    def section(hw, f):
        # f: 1 = Hohlkehle, 0 = Mittelgrat
        mid = th * (0.42 * f + ridge * (1 - f))
        return [(hw, 0), (hw * 0.5, th), (0, mid), (-hw * 0.5, th), (-hw, 0), (-hw * 0.5, -th), (0, -mid),
                (hw * 0.5, -th)]
    ys, hws = [], []
    body = L * (1 - tip)
    for i in range(rings):
        u = i / (rings - 1)
        ys.append(y0 + body * u)
        hws.append(w * (1 - (1 - taper) * u))
    rs = []
    for y, hw in zip(ys, hws):
        u = (y - y0) / L
        f = 1.0 if fuller and u < fuller else 0.0
        rs.append([bm.verts.new(Vector((x, y, z))) for x, z in section(hw, f)])
    tipv = bm.verts.new(Vector((0, y0 + L, 0)))
    fs = []
    for a, b in zip(rs, rs[1:]):
        for k in range(8):
            fs.append(bm.faces.new((a[k], a[(k + 1) % 8], b[(k + 1) % 8], b[k])))
    for k in range(8):
        fs.append(bm.faces.new((rs[-1][k], rs[-1][(k + 1) % 8], tipv)))
    fs.append(bm.faces.new(list(reversed(rs[0]))))
    set_mat(fs, mi)
    return ys, hws


def runes(bm, mi, y0, y1, depth, n=6, size=0.014):
    """Eingravierte Runen in der Hohlkehle (beide Seiten), leuchten warm."""
    rnd = random.Random(7)
    strokes = [  # Striche je Rune: (x0, y0, x1, y1) in Einheiten der Größe
        [(0, -1, 0, 1), (0, 0.2, 0.7, 0.8)], [(0, -1, 0, 1), (0, 1, 0.6, 0.3), (0.6, 0.3, 0, -0.2)],
        [(-0.5, -1, 0.5, 1), (0.5, -1, -0.5, 1)], [(0, -1, 0, 1), (0, 0.4, 0.6, 1), (0, -0.2, 0.6, 0.4)],
        [(-0.5, 1, 0, -1), (0, -1, 0.5, 1)], [(0, -1, 0, 1), (-0.6, 0.3, 0.6, -0.3)],
    ]
    for k in range(n):
        y = y0 + (y1 - y0) * (k + 0.5) / n
        for s in (1, -1):
            for x0, a0, x1, a1 in strokes[(k + rnd.randint(0, 5)) % len(strokes)]:
                p0 = Vector((x0 * size * 0.6, y + a0 * size, 0))
                p1 = Vector((x1 * size * 0.6, y + a1 * size, 0))
                c = (p0 + p1) / 2
                d = p1 - p0
                ang = math.atan2(d.x, d.y)
                box(bm, Vector((c.x, c.y, s * depth)), (0.0018, d.length / 2 + 0.001, 0.0012),
                    rot=Matrix.Rotation(-ang, 3, 'Z'), mi=mi)


def grip_wrap(bm, mi, y0, y1, r, bands=6, mi_core=None, tilt=14):
    """Griff mit schräg gewickelten Leder- oder Drahtbändern."""
    if mi_core is not None:
        lathe(bm, [(y0, r * 0.92), (y1, r * 0.92)], segs=8, mi=mi_core)
    h = (y1 - y0) / bands
    for k in range(bands):
        yc = y0 + h * (k + 0.5)
        rot = Matrix.Rotation(D(tilt), 3, 'X')
        lathe(bm, [(-h * 0.5, r * 0.96), (-h * 0.25, r * 1.08), (h * 0.25, r * 1.08), (h * 0.5, r * 0.96)],
              segs=8, mi=mi, center=Vector((0, yc, 0)), rot=rot)


def wire_wrap(bm, mi, y0, y1, r, n=10):
    for k in range(n):
        yc = y0 + (y1 - y0) * (k + 0.5) / n
        lathe(bm, [(-0.0035, r * 1.0), (0, r * 1.12), (0.0035, r * 1.0)], segs=8, mi=mi,
              center=Vector((0, yc, 0)), rot=Matrix.Rotation(D(10), 3, 'X'))


def straight_guard(bm, mi, y, w, h=0.018, d=0.026, ends=True):
    box(bm, Vector((0, y, 0)), (w, h, d), mi=mi, bevel=0.006)
    if ends:
        for s in (-1, 1):
            box(bm, Vector((s * w, y, 0)), (0.012, h * 1.25, d * 1.15), mi=mi, bevel=0.005)


def curved_guard(bm, mi, y, w, bend=0.03, r=0.011, down=False, scroll=False):
    """Parierstange als Bogen: Enden zur Klinge (+Y) oder zum Griff (down) gebogen."""
    pts = []
    for i in range(9):
        u = i / 8 * 2 - 1
        pts.append(Vector((u * w, y + (bend * u * u) * (-1 if down else 1), 0)))
    sec = [(x * r, z * r * 1.5) for x, z in circle(1, 6)]
    sweep(bm, pts, sec, up=Z, mi=mi, scale=[1.0 if abs(i - 4) < 3 else 0.85 for i in range(9)])
    box(bm, Vector((0, y, 0)), (0.022, 0.016, 0.02), mi=mi, bevel=0.005)  # Mittelstück
    if scroll:
        for s in (-1, 1):
            ico(bm, pts[0 if s < 0 else -1] + Vector((s * 0.004, 0, 0)), r * 1.5, mi=mi)


def pommel_round(bm, mi, y, r):
    ico(bm, Vector((0, y, 0)), r, mi=mi, sub=1, scale=(1, 0.85, 1))


def pommel_wheel(bm, mi, y, r, gem_mi=None):
    rot = Matrix.Rotation(D(90), 3, 'X')
    lathe(bm, [(-r * 0.42, r * 0.7), (-r * 0.42, r * 0.92), (-r * 0.28, r), (r * 0.28, r), (r * 0.42, r * 0.92),
               (r * 0.42, r * 0.7)], segs=12, mi=mi, center=Vector((0, y, 0)), rot=rot)
    lathe(bm, [(-r * 0.55, 0), (-r * 0.5, r * 0.7), (r * 0.5, r * 0.7), (r * 0.55, 0)], segs=12, mi=mi,
          center=Vector((0, y, 0)), rot=rot)
    if gem_mi is not None:
        for s in (1, -1):
            gem(bm, Vector((0, y, s * r * 0.55)), r * 0.42, r * 0.4, gem_mi, n=6, up=Vector((0, 0, s)))


# ---------------------------------------------------------------------------
#  Schwerter
# ---------------------------------------------------------------------------
def sword_0(bm, M):
    """Kurzschwert: breite, kurze Eisenklinge, gerade Parierstange, Holzgriff mit Lederwicklung, Rundknauf."""
    blade(bm, M('iron'), 0.5, 0.036, 0.0068, y0=0.065, taper=0.82, tip=0.14, ridge=1.1, rings=6)
    straight_guard(bm, M('iron'), 0.058, 0.078, h=0.012, d=0.018, ends=True)
    lathe(bm, [(-0.062, 0.0125), (-0.05, 0.0145), (0.04, 0.0145), (0.05, 0.0125)], segs=10, mi=M('woodOak'))
    grip_wrap(bm, M('leatherSaddle'), -0.04, 0.035, 0.0145, bands=4, tilt=18)
    pommel_round(bm, M('iron'), -0.078, 0.023)
    lathe(bm, [(-0.1, 0), (-0.103, 0.006), (-0.098, 0.0)], segs=6, mi=M('iron'))  # Nietkopf


def sword_1(bm, M):
    """Einhandschwert: Stahlklinge mit Hohlkehle, leicht geschwungene Parierstange, dunkle Lederwicklung."""
    blade(bm, M('steel'), 0.66, 0.026, 0.0055, y0=0.065, taper=0.7, tip=0.16, fuller=0.7, rings=6)
    curved_guard(bm, M('iron'), 0.058, 0.085, bend=0.018, r=0.008)
    grip_wrap(bm, M('leatherChestnut'), -0.06, 0.045, 0.0135, bands=6, mi_core=M('woodWalnut'))
    lathe(bm, [(-0.062, 0.0), (-0.068, 0.012), (-0.08, 0.019), (-0.095, 0.014), (-0.102, 0)], segs=8,
          mi=M('iron'))  # Birnenknauf


def sword_2(bm, M):
    """Langschwert: lange Klinge, Parierstange und Scheibenknauf aus Messing, Griff mit Drahtwicklung."""
    blade(bm, M('steel'), 0.86, 0.025, 0.0055, y0=0.07, taper=0.6, tip=0.17, fuller=0.62, rings=7)
    box(bm, Vector((0, 0.08, 0)), (0.016, 0.012, 0.007), mi=M('brass'), bevel=0.003)  # Fehlschärfe-Abschluss
    straight_guard(bm, M('brass'), 0.062, 0.105, h=0.011, d=0.016)
    lathe(bm, [(-0.11, 0.013), (0.05, 0.013)], segs=8, mi=M('leatherNut'))
    wire_wrap(bm, M('brass'), -0.1, 0.045, 0.013, n=11)
    pommel_wheel(bm, M('brass'), -0.13, 0.028)


def sword_3(bm, M):
    """Runenschwert: altes Gold an Parierstange und Knauf, warm leuchtende Runen auf der Klinge."""
    ys, hws = blade(bm, M('steel'), 0.84, 0.029, 0.006, y0=0.07, taper=0.62, tip=0.17, fuller=0.66, rings=7)
    runes(bm, M('glowRune'), 0.12, 0.07 + 0.84 * 0.6, depth=0.006 * 0.42 + 0.0012, n=6)
    curved_guard(bm, M('oldGold'), 0.06, 0.12, bend=0.035, r=0.010, scroll=True)
    # Zunge über der Klinge (Langet) mit Stein
    sweep(bm, [Vector((0, 0.066, 0)), Vector((0, 0.11, 0))], [(0.022, 0.01), (-0.022, 0.01), (-0.008, -0.01),
          (0.008, -0.01)][::-1], up=Z, mi=M('oldGold'), scale=[1.0, 0.3])
    sweep(bm, [Vector((0, 0.066, 0)), Vector((0, 0.11, 0))], [(0.022, -0.01), (-0.022, -0.01), (-0.008, 0.01),
          (0.008, 0.01)], up=Z, mi=M('oldGold'), scale=[1.0, 0.3])
    for s in (1, -1):
        gem(bm, Vector((0, 0.074, s * 0.012)), 0.007, 0.008, M('gemBlue'), n=6, up=Vector((0, 0, s)))
    lathe(bm, [(-0.11, 0.0135), (0.05, 0.0135)], segs=8, mi=M('wine'))
    wire_wrap(bm, M('oldGold'), -0.1, 0.045, 0.0135, n=8)
    pommel_wheel(bm, M('oldGold'), -0.132, 0.03, gem_mi=M('amber'))


def axe_0(bm, M):
    """Bartaxt: Holzstiel, Eisenkopf mit langem Bart, Nieten."""
    lathe(bm, [(-0.16, 0.0), (-0.155, 0.017), (0.5, 0.016), (0.52, 0.0)], segs=7, mi=M('woodOak'))
    grip_wrap(bm, M('leatherNut'), -0.06, 0.06, 0.0165, bands=3)
    # Kopf: Bartaxt-Umriss in der XY-Ebene (Schneide bei −X), zur Schneide hin dünner
    prof = [(0.03, 0.41), (0.03, 0.51), (-0.02, 0.505), (-0.065, 0.495), (-0.11, 0.545), (-0.15, 0.565),
            (-0.162, 0.5), (-0.158, 0.42), (-0.145, 0.35), (-0.128, 0.31), (-0.11, 0.335), (-0.085, 0.39),
            (-0.055, 0.42), (-0.02, 0.418)]
    th = lambda a, b: 0.015 if a > -0.03 else 0.015 * max(0.15, 1 - (-0.03 - a) / 0.14)  # noqa: E731
    plate(bm, prof, Vector((1, 0, 0)), Y, thick_fn=th, mi=M('iron'))
    # geschliffene, helle Schneide
    edge = [(-0.15, 0.565), (-0.162, 0.5), (-0.158, 0.42), (-0.145, 0.35), (-0.128, 0.31)]
    sweep(bm, [Vector((x - 0.002, y, 0)) for x, y in edge], [(0.007, 0.0028), (-0.007, 0.0028),
          (-0.007, -0.0028), (0.007, -0.0028)], up=Z, mi=M('steel'))
    lathe(bm, [(0.38, 0.021), (0.52, 0.021)], segs=7, mi=M('iron'))  # Tülle
    for y in (0.42, 0.48):
        for s in (1, -1):
            rivet(bm, Vector((0.0, y, s * 0.021)), Vector((0, 0, s)), r=0.006, mi=M('steel'))


def mace_1(bm, M):
    """Streitkolben: Holzstiel mit Eisenbändern, Kopf mit sechs Schlagblättern, Nieten."""
    lathe(bm, [(-0.13, 0.0), (-0.125, 0.017), (0.38, 0.016), (0.4, 0.0)], segs=7, mi=M('woodWalnut'))
    grip_wrap(bm, M('leatherChestnut'), -0.07, 0.07, 0.0165, bands=4)
    lathe(bm, [(-0.14, 0.0), (-0.135, 0.022), (-0.115, 0.022), (-0.105, 0.016)], segs=8, mi=M('iron'))
    lathe(bm, [(0.3, 0.019), (0.33, 0.026), (0.48, 0.026), (0.5, 0.012), (0.51, 0)], segs=8, mi=M('iron'))
    for k in range(6):                              # sechs Schlagblätter
        a = 2 * math.pi * k / 6
        d = Vector((math.cos(a), 0, math.sin(a)))
        plate(bm, [(0.02, 0.32), (0.04, 0.34), (0.056, 0.39), (0.056, 0.45), (0.038, 0.5), (0.02, 0.5)],
              d, Y, thick=0.0045, mi=M('iron'))
    for y in (0.34, 0.46):
        for k in range(6):
            a = 2 * math.pi * (k + 0.5) / 6
            d = Vector((math.cos(a), 0, math.sin(a)))
            rivet(bm, Vector((0, y, 0)) + d * 0.026, d, r=0.006, mi=M('steel'))
    lathe(bm, [(0.08, 0.0175), (0.1, 0.0175)], segs=7, mi=M('iron'))


# ---------------------------------------------------------------------------
#  Register & Ablauf
# ---------------------------------------------------------------------------
MAKERS = {
    'sword_0': sword_0, 'sword_1': sword_1, 'sword_2': sword_2, 'sword_3': sword_3,
    'axe_0': axe_0, 'mace_1': mace_1,
}
GROUPS = {
    'swords': ['sword_0', 'sword_1', 'sword_2', 'sword_3'],
    'extra': ['axe_0', 'mace_1'],
}


def build(wid):
    bm = bmesh.new()
    M = K.Mats()
    MAKERS[wid](bm, M)
    floats = getattr(bm, '_floats', None)  # noqa: F841
    return K.new_obj(wid, bm, M.names)


def resolve(args):
    out = []
    for a in args:
        if a == 'all':
            out += list(MAKERS)
        elif a in GROUPS:
            out += [w for w in GROUPS[a] if w in MAKERS]
        elif a in MAKERS:
            out.append(a)
    return list(dict.fromkeys(out)) or list(MAKERS)


def overview(objs, path, cols=None):
    """Alle Teile nebeneinander, diagonal wie die Icons (Griff unten links)."""
    cols = cols or len(objs)
    gap = 0.42
    for i, ob in enumerate(objs):
        ob.rotation_euler = (D(90), 0, 0)              # +Y (Klinge) zeigt nach oben (Welt +Z)
        ob.rotation_euler.rotate(Matrix.Rotation(D(-40), 3, 'Y').to_euler())
        ob.location = Vector(((i % cols) * gap, 0, -(i // cols) * 1.2))
        K.add_outline(ob, 0.0035)
    bpy.context.view_layer.update()
    co = K.stage(res=(300 * min(cols, len(objs)), 520 * ((len(objs) + cols - 1) // cols)), transparent=True)
    K.frame_camera(co, objs, direction=Vector((0, 1, -0.12)), margin=1.04)
    K.render(path, backdrop=0x3a3440)


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    render_dir = None
    if '--render' in argv:
        render_dir = argv[argv.index('--render') + 1]
        argv = [a for a in argv if a not in ('--render', render_dir)]
    export = '--no-export' not in argv
    ids = resolve([a for a in argv if not a.startswith('--')])
    K.clear_scene()
    objs = []
    for wid in ids:
        ob = build(wid)
        print(f'{wid}: {K.tris(ob)} Dreiecke')
        if export:
            K.export_glb([ob], os.path.join(OUT, wid + '.glb'))
        objs.append(ob)
    if render_dir:
        os.makedirs(render_dir, exist_ok=True)
        overview(objs, os.path.abspath(os.path.join(render_dir, 'waffen.png')))
