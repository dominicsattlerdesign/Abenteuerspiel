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
    lathe(bm, [(-0.16, 0.0), (-0.155, 0.017), (0.1, 0.0165), (0.3, 0.015), (0.5, 0.016), (0.52, 0.0)], segs=10,
          mi=M('woodOak'))
    grip_wrap(bm, M('leatherNut'), -0.07, 0.07, 0.0165, bands=5)
    lathe(bm, [(-0.172, 0.0), (-0.168, 0.016), (-0.152, 0.02), (-0.142, 0.0165)], segs=10, mi=M('iron'))  # Stielkappe
    lathe(bm, [(-0.205, 0.004), (-0.17, 0.004)], segs=5, mi=M('leatherChestnut'))              # Schlaufe
    lathe(bm, [(-0.228, 0.0), (-0.22, 0.012), (-0.205, 0.006)], segs=8, mi=M('leatherChestnut'), sz=0.35)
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
    lathe(bm, [(0.38, 0.021), (0.52, 0.021)], segs=10, mi=M('iron'))  # Tülle
    box(bm, Vector((0.004, 0.522, 0)), (0.012, 0.006, 0.006), mi=M('steel'), bevel=0.002)  # Keil oben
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


def scabbard(t):
    """Schwertscheide passend zum Schwert der Stufe t; Ursprung am Mundblech, Klinge geht nach +Y."""
    L, w, leather, metal = [(0.52, 0.042, 'leatherSaddle', 'iron'), (0.69, 0.034, 'leatherChestnut', 'iron'),
                            (0.89, 0.033, 'leatherNut', 'brass'), (0.87, 0.037, 'wine', 'oldGold')][t]

    def make(bm, M):
        sec = [(w * 1.0, 0), (w * 0.7, 0.012), (-w * 0.7, 0.012), (-w * 1.0, 0), (-w * 0.7, -0.012), (w * 0.7, -0.012)]
        us = (0, 0.12, 0.25, 0.38, 0.5, 0.62, 0.74, 0.84, 0.92, 0.97, 1.0)
        pts = [Vector((0, L * u, 0)) for u in us]
        sweep(bm, pts, sec, up=Z, mi=M(leather), scale=[1.0 - 0.28 * u ** 3 - (0.22 if u > 0.99 else 0) for u in us])
        # Naht auf der Rückseite (kleine Stiche)
        for k in range(14):
            y = L * (0.08 + 0.8 * k / 13)
            box(bm, Vector((0, y, -0.0125)), (0.0025, 0.007, 0.0012), mi=M('linen'))
        # Gürtelschlaufen mit kleinen Ringen
        for y in (0.06, 0.2):
            box(bm, Vector((w * 1.15, y, 0)), (0.006, 0.014, 0.016), mi=M('leatherChestnut'), bevel=0.002)
            lathe(bm, [(-0.003, 0.011), (0.003, 0.011)], segs=8, mi=M(metal), center=Vector((w * 1.15 + 0.012, y, 0)),
                  rot=Matrix.Rotation(math.pi / 2, 3, 'Z'))
        sweep(bm, [Vector((0, -0.002, 0)), Vector((0, 0.05, 0))], [(x * 1.12, z * 1.25) for x, z in sec], up=Z,
              mi=M(metal))                                                   # Mundblech
        sweep(bm, [Vector((0, L * 0.86, 0)), Vector((0, L * 1.005, 0))], [(x * 0.82, z * 1.2) for x, z in sec], up=Z,
              mi=M(metal), scale=[1.0, 0.6])                                 # Ortband
        for y in (0.1, 0.22):
            lathe(bm, [(y - 0.012, w * 1.08), (y + 0.012, w * 1.08)], segs=6, mi=M('leatherChestnut'), sz=0.4)
        if t >= 2:
            sweep(bm, [Vector((0, L * 0.45, 0)), Vector((0, L * 0.52, 0))], [(x * 0.98, z * 1.25) for x, z in sec],
                  up=Z, mi=M(metal))
    return make


# ---------------------------------------------------------------------------
#  Schwebende Teile (eigene Objekte „float_…“, im Spiel leicht auf und ab)
# ---------------------------------------------------------------------------
_FLOATS = []


def float_part(name):
    bm = bmesh.new()
    _FLOATS.append((name, bm))
    return bm


def conform(fs, fn):
    """Punkte der Flächen fs um fn(x, y) in +Z verschieben (auf gewölbte Schildflächen legen)."""
    for v in {v for f in fs for v in f.verts}:
        v.co.z += fn(v.co.x, v.co.y)


ZROT = Matrix.Rotation(D(90), 3, 'X')   # Drehkörper-Achse Y → Z (Schilde schauen nach +Z)


# ---------------------------------------------------------------------------
#  Schilde (Vorderseite +Z, Ursprung am Griff auf der Rückseite)
# ---------------------------------------------------------------------------
def shield_back(bm, M, h=0.2, z=0.035, strap='leatherNut'):
    """Rückseite: Querleiste, Ledergriff (am Ursprung) und Armschlaufe."""
    box(bm, Vector((0, 0, z - 0.008)), (0.03, h, 0.008), mi=M('woodWeathered'), bevel=0.003)
    sweep(bm, [Vector((0, -0.05, z - 0.016)), Vector((0, -0.03, -0.004)), Vector((0, 0.03, -0.004)),
               Vector((0, 0.05, z - 0.016))], [(0.016, 0.004), (-0.016, 0.004), (-0.016, -0.004), (0.016, -0.004)],
          up=Vector((1, 0, 0)), mi=M(strap))


def round_body(bm, mi, r, z0, th, dome=0.0, segs=20):
    prof = [(z0 - th, 0), (z0 - th, r), (z0 + th * 0.4, r * 1.0), (z0 + th, r * 0.94)]
    for k in range(1, 4):
        u = k / 4
        prof.append((z0 + th + dome * (1 - (1 - u) ** 2), r * 0.94 * (1 - u)))
    prof.append((z0 + th + dome, 0))
    lathe(bm, prof, segs=segs, mi=mi, rot=ZROT)


def boss(bm, mi, z, r, h, segs=12, spike=False):
    prof = [(z, r * 1.25), (z + h * 0.15, r * 1.25), (z + h * 0.2, r), (z + h * 0.6, r * 0.82), (z + h * 0.9, r * 0.45)]
    prof.append((z + h * (1.35 if spike else 1.0), 0))
    lathe(bm, prof, segs=segs, mi=mi, rot=ZROT)


def shield_0(bm, M):
    """Rundschild aus Holzbrettern mit Eisenbuckel."""
    r, z = 0.27, 0.045
    n = 6
    w = 2 * r / n
    for k in range(n):
        x0, x1 = -r + k * w + 0.0015, -r + (k + 1) * w - 0.0015
        xs = [x0 + (x1 - x0) * i / 4 for i in range(5)]
        top = [(x, math.sqrt(max(r * r - x * x, 0.0004))) for x in xs]
        poly = [(x, -y) for x, y in top] + [(x, y) for x, y in reversed(top)]
        plate(bm, poly, Vector((1, 0, 0)), Y, origin=Vector((0, 0, z)), thick=0.011,
              mi=M('woodOak' if k % 2 else 'woodWeathered'))
        for y in (-0.13, 0.13):
            if abs((x0 + x1) / 2) < math.sqrt(r * r - y * y) - 0.02:
                rivet(bm, Vector(((x0 + x1) / 2, y, z + 0.011)), Z, r=0.006, mi=M('iron'))
    boss(bm, M('iron'), z + 0.008, 0.06, 0.055)
    for k in range(6):
        a = 2 * math.pi * k / 6
        rivet(bm, Vector((math.cos(a) * 0.068, math.sin(a) * 0.068, z + 0.012)), Z, r=0.006, mi=M('steel'))
    shield_back(bm, M, h=0.24, z=z - 0.011)


def shield_1(bm, M):
    """Rundschild mit Lederbezug und Eisenrand."""
    r, z = 0.28, 0.045
    round_body(bm, M('leatherSaddle'), r, z, 0.012, dome=0.022)
    rim = [(z - 0.016, r * 0.93), (z - 0.016, r * 1.02), (z + 0.006, r * 1.04), (z + 0.018, r * 0.99),
           (z + 0.016, r * 0.91)]
    lathe(bm, rim, segs=20, mi=M('iron'), rot=ZROT)
    # Nähte (feine Ringe) und Kreuzbänder aus dunklem Leder
    for rr in (0.2, 0.12):
        hz = z + 0.012 + 0.022 * (1 - (1 - (1 - rr / (r * 0.94))) ** 2) + 0.001
        lathe(bm, [(hz - 0.002, rr - 0.004), (hz + 0.002, rr), (hz - 0.002, rr + 0.004)], segs=20,
              mi=M('leatherChestnut'), rot=ZROT)
    boss(bm, M('iron'), z + 0.026, 0.055, 0.05, spike=True)
    for k in range(12):
        a = 2 * math.pi * k / 12
        rivet(bm, Vector((math.cos(a) * r * 0.955, math.sin(a) * r * 0.955, z + 0.017)), Z, r=0.006,
              mi=M('steel'))
    shield_back(bm, M, h=0.25, z=z - 0.012)


def heater_outline(w=0.22, top=0.27, side=0.04, tip=-0.34, n=7):
    pts = [(-w, top), (w, top)]
    for i in range(n + 1):           # rechte Seite: gerade, dann Bogen zur Spitze
        u = i / n
        a = u * math.pi / 2
        pts.append((w * math.cos(a), side + (tip - side) * math.sin(a)))
    pts = pts[:-1] + [(0, tip)]
    left = [(-x, y) for x, y in reversed(pts[2:-1])]
    return pts + left


def heater_body(bm, M, mat_front, edge_mat, z=0.045, w=0.22, bulge=0.035, edge_r=0.007):
    out = heater_outline(w)
    fn = lambda x, y: bulge * (1 - min(1.0, (x / (w * 1.05)) ** 2))  # noqa: E731
    rings = []
    for s in (1.0, 0.72, 0.42, 0.14):
        rings.append([bm.verts.new(Vector((x * s, 0.02 + (y - 0.02) * s, z))) for x, y in out])
    c = bm.verts.new(Vector((0, 0.02, z)))
    back = [bm.verts.new(Vector((x, y, z - 0.014))) for x, y in out]
    fs = []
    k = len(out)
    for A, B in zip(rings, rings[1:]):
        for i in range(k):
            fs.append(bm.faces.new((A[i], A[(i + 1) % k], B[(i + 1) % k], B[i])))
    for i in range(k):
        fs.append(bm.faces.new((rings[-1][i], rings[-1][(i + 1) % k], c)))
    side = []
    for i in range(k):
        j = (i + 1) % k
        side.append(bm.faces.new((rings[0][j], rings[0][i], back[i], back[j])))
    bk = bm.faces.new(list(reversed(back)))
    for v in [v for R in rings for v in R] + [c]:
        v.co.z += fn(v.co.x, v.co.y)
    for v in back:
        v.co.z += fn(v.co.x, v.co.y) * 0.8
    set_mat(fs, M(mat_front))
    set_mat(side + [bk], M('woodWalnut'))
    # Randbeschlag rundum
    path = [Vector((x * 1.004, 0.02 + (y - 0.02) * 1.004, z + fn(x, y) * 0.9)) for x, y in out]
    sweep(bm, path + [path[0], path[1]], [(edge_r, 0.012), (-edge_r * 0.4, 0.012), (-edge_r * 0.4, -0.02),
                                          (edge_r, -0.02)], up=Z, mi=M(edge_mat), cap=False)
    return fn, out


def oak(bm, mi_crown, mi_trunk, c, s, fn, z):
    """Gemalte Eiche: Stamm mit Wurzeln, runde Krone aus Lappen, zwei Eicheln."""
    plate_on = lambda poly, mi: conform(plate(bm, [(c.x + a * s, c.y + b * s) for a, b in poly],  # noqa: E731
                                              Vector((1, 0, 0)), Y, origin=Vector((0, 0, z)), thick=0.0015, mi=mi),
                                        fn)
    plate_on([(-0.1, -0.55), (-0.32, -0.7), (0.32, -0.7), (0.1, -0.55), (0.09, 0.05), (-0.09, 0.05)], mi_trunk)
    lobes = [(0, 0.38, 0.36), (-0.3, 0.22, 0.28), (0.3, 0.22, 0.28), (-0.2, 0.55, 0.26), (0.2, 0.55, 0.26),
             (0, 0.12, 0.3)]
    for lx, ly, lr in lobes:
        plate_on([(lx + math.cos(a) * lr, ly + math.sin(a) * lr * 0.9) for a in
                  (2 * math.pi * k / 10 for k in range(10))], mi_crown)
    for ax in (-0.38, 0.38):
        plate_on([(ax + math.cos(a) * 0.06, -0.05 + math.sin(a) * 0.08) for a in
                  (2 * math.pi * k / 8 for k in range(8))], mi_trunk)


def shield_2(bm, M):
    """Wappenschild mit gemalter Eiche auf Weinrot, Lederkante."""
    z = 0.045
    fn, out = heater_body(bm, M, 'wine', 'leatherNut')
    oak(bm, M('moss'), M('woodOak'), Vector((0, 0.04)), 0.2, fn, z + 0.0015)
    shield_back(bm, M, h=0.22, z=z - 0.014)


def shield_3(bm, M):
    """Wappenschild mit Metallbeschlägen, Wappen in altem Gold, Nieten."""
    z = 0.045
    fn, out = heater_body(bm, M, 'dove', 'steel', edge_r=0.009)
    oak(bm, M('oldGold'), M('oldGold'), Vector((0, 0.04)), 0.2, fn, z + 0.0015)
    # Eckbeschläge oben und an der Spitze
    for cx, cy in ((-0.2, 0.25), (0.2, 0.25)):
        poly = [(cx - 0.02 * (cx > 0) * 2 + 0.0, cy), (cx + (0.06 if cx < 0 else -0.06), cy), (cx, cy - 0.06)]
        poly = [(cx, cy + 0.012), (cx + (0.07 if cx < 0 else -0.07), cy + 0.012), (cx, cy - 0.07)]
        if cx > 0:
            poly = list(reversed(poly))
        conform(plate(bm, poly, Vector((1, 0, 0)), Y, origin=Vector((0, 0, z + 0.003)), thick=0.003,
                      mi=M('steel')), fn)
        rivet(bm, Vector((cx + (0.018 if cx < 0 else -0.018), cy - 0.005, z + fn(cx, cy) + 0.006)), Z, r=0.006,
              mi=M('oldGold'))
    conform(plate(bm, [(0, -0.345), (0.05, -0.24), (0, -0.27), (-0.05, -0.24)], Vector((1, 0, 0)), Y,
                  origin=Vector((0, 0, z + 0.003)), thick=0.003, mi=M('steel')), fn)
    for x, y in out[::2]:
        q = (x * 0.93, 0.02 + (y - 0.02) * 0.93)
        rivet(bm, Vector((q[0], q[1], z + fn(*q) + 0.003)), Z, r=0.0055, mi=M('oldGold'))
    shield_back(bm, M, h=0.22, z=z - 0.014)


# ---------------------------------------------------------------------------
#  Bögen (Wurfarme entlang Y, Bauch des Bogens zu +X, Sehne zu −X)
# ---------------------------------------------------------------------------
LIMB = [(0.008, 0.0), (0.005, 0.013), (-0.005, 0.013), (-0.008, 0.0), (-0.005, -0.013), (0.005, -0.013)]


def bow_body(bm, mi, half, depth, recurve=0.0, n=15, thick=1.0):
    pts, sc = [], []
    for i in range(n):
        u = i / (n - 1) * 2 - 1
        x = depth * (1 - u * u) - depth
        if recurve and abs(u) > 0.7:
            x += recurve * ((abs(u) - 0.7) / 0.3) ** 2
        pts.append(Vector((x, u * half, 0)))
        sc.append(thick * (1.25 if abs(u) < 0.14 else 1.0 - 0.45 * abs(u)))
    sweep(bm, pts, LIMB, up=Z, mi=mi, scale=sc)
    return pts


def bow_string(bm, mi, a, b, r=0.0022):
    a, b = a + Vector((-0.004, 0, 0)), b + Vector((-0.004, 0, 0))
    sweep(bm, [a, b], circle(r, 4), up=Vector((1, 0, 0)), mi=mi)


def nocks(bm, mi, pts, r=0.009):
    for p in (pts[0], pts[-1]):
        lathe(bm, [(-0.018, r * 0.7), (0, r), (0.018, r * 0.6), (0.026, 0)], segs=6, mi=mi, center=p,
              rot=Matrix.Rotation(0 if p.y > 0 else math.pi, 3, 'Z'))


def bow_0(bm, M):
    """Einfacher Holzbogen mit Hanfsehne."""
    pts = bow_body(bm, M('woodOak'), 0.6, 0.1, n=25)
    bow_string(bm, M('hemp'), pts[0], pts[-1])
    nocks(bm, M('woodWalnut'), pts, r=0.008)                      # geschnitzte Enden
    lathe(bm, [(-0.045, 0.0175), (0.045, 0.0175)], segs=10, mi=M('hemp'), sx=0.75)
    for y in (-0.045, -0.015, 0.015, 0.045):                     # Wicklung am Griff
        lathe(bm, [(y - 0.004, 0.019), (y + 0.004, 0.019)], segs=10, mi=M('hemp'), sx=0.75)
    # Pfeilauflage (kleiner Lederkeil) und Mittelwicklung der Sehne
    box(bm, Vector((-0.006, 0.052, 0)), (0.008, 0.006, 0.01), mi=M('leatherNut'), bevel=0.002)
    s0 = pts[0] + Vector((-0.004, 0, 0))
    lathe(bm, [(-0.03, 0.0032), (0.03, 0.0032)], segs=6, mi=M('linen'), center=Vector((s0.x, 0, 0)))


def bow_1(bm, M):
    """Langbogen aus Eibe mit Ledergriff und Hornspitzen."""
    pts = bow_body(bm, M('woodOak'), 0.78, 0.11)
    # Eibe: heller Splint vorne, dunkles Kernholz am Bauch
    sweep(bm, [p + Vector((-0.003, 0, 0)) for p in pts[2:-2]], [(0.004, 0.0), (-0.004, 0.011), (-0.004, -0.011)],
          up=Z, mi=M('woodWalnut'), scale=[1.0 - 0.45 * abs(i / (len(pts) - 1) * 2 - 1) for i in range(2, len(pts) - 2)])
    bow_string(bm, M('linen'), pts[0], pts[-1])
    nocks(bm, M('furLight'), pts)
    grip_wrap(bm, M('leatherNut'), -0.055, 0.055, 0.016, bands=5, tilt=0)
    lathe(bm, [(0.055, 0.019), (0.065, 0.017)], segs=8, mi=M('leatherChestnut'))


def bow_2(bm, M):
    """Reflexbogen aus Horn und Holz mit Bronzebeschlägen."""
    pts = bow_body(bm, M('woodWalnut'), 0.62, 0.09, recurve=0.075, n=17, thick=1.1)
    # Hornbelag am Bauch (dunkel) und Ohren-Spitzen
    sweep(bm, [p + Vector((-0.006, 0, 0)) for p in pts[3:-3]], [(0.004, 0.0), (-0.004, 0.012), (-0.004, -0.012)],
          up=Z, mi=M('furDark'))
    bow_string(bm, M('hemp'), pts[0], pts[-1])
    nocks(bm, M('bronze'), pts, r=0.008)
    grip_wrap(bm, M('leatherChestnut'), -0.05, 0.05, 0.0175, bands=4, tilt=0)
    for y in (-0.06, 0.06, -0.3, 0.3):
        i = min(range(len(pts)), key=lambda k: abs(pts[k].y - y))
        lathe(bm, [(-0.008, 0.017), (0, 0.0195), (0.008, 0.017)], segs=8, mi=M('bronze'),
              center=pts[i], sx=0.7)


def bow_3(bm, M):
    """Geschnitzter Bogen mit Blattornamenten und Edelsteinen."""
    pts = bow_body(bm, M('woodOak'), 0.7, 0.1, recurve=0.05, n=17)
    bow_string(bm, M('linen'), pts[0], pts[-1])
    nocks(bm, M('oldGold'), pts, r=0.008)
    grip_wrap(bm, M('leatherSaddle'), -0.05, 0.05, 0.0175, bands=4, tilt=0)
    for y in (-0.055, 0.055):
        lathe(bm, [(y - 0.006, 0.019), (y + 0.006, 0.019)], segs=8, mi=M('oldGold'))
    # geschnitzte Blätter entlang der Wurfarme (vorne und hinten)
    for i in list(range(3, 7)) + list(range(10, 14)):
        p = pts[i]
        up = (pts[i + 1] - pts[i - 1]).normalized() * (1 if p.y > 0 else -1)
        for s in (1, -1):
            leaf(bm, p + Vector((0.004, 0, s * 0.01)), Vector((0.3, 0, s)).normalized(), up, 0.05, M('moss'))
    for y in (0.0,):
        gem(bm, Vector((0.016, y, 0)), 0.011, 0.016, M('glowGem'), n=6, up=Vector((1, 0, 0)))
    for i in (4, 12):
        gem(bm, pts[i] + Vector((0.009, 0, 0)), 0.008, 0.012, M('gemBlue'), n=5, up=Vector((1, 0, 0)))


# Köcher: je Seltenheit ein eigener Körper; ab „magisch“ zeigt der Köcher seinen Pfeiltyp
# (Federfarbe, Pfeilspitzen, leuchtendes Abzeichen vorne).  Pfeiltyp: fire | frost | spark
QUIVER_TIER = [  # Leder, Kante, Beschläge, Bänder
    dict(body='leatherSaddle', rim='leatherChestnut', metal='bronze', bands=2, studs=0),
    dict(body='leatherNut', rim='leatherChestnut', metal='bronze', bands=2, studs=4),
    dict(body='leatherChestnut', rim='leatherNut', metal='brass', bands=3, studs=6),
    dict(body='wine', rim='leatherChestnut', metal='oldGold', bands=3, studs=8),
]
ARROW_LOOK = {None: ('feather', 'iron'), 'fire': ('featherFire', 'glowEmber'),
              'frost': ('featherFrost', 'glowIce'), 'spark': ('featherSpark', 'glowSpark')}


def emblem(bm, M, kind, at, s):
    """Leuchtendes Abzeichen vorn am Köcher (+Z): Flamme, Eiskristall oder Blitz."""
    if kind == 'fire':
        poly = [(0, -1.0), (0.5, -0.78), (0.68, -0.2), (0.52, 0.32), (0.4, 0.06), (0.24, 0.55), (0.04, 1.0),
                (-0.12, 0.45), (-0.36, 0.66), (-0.62, 0.0), (-0.55, -0.62)]
    elif kind == 'frost':
        poly = []
        for k in range(12):
            a = math.pi / 2 + 2 * math.pi * k / 12
            r = 1.0 if k % 2 == 0 else 0.38
            poly.append((math.cos(a) * r, math.sin(a) * r))
    else:  # spark
        poly = [(0.25, 1.0), (-0.45, 0.05), (-0.02, 0.05), (-0.3, -1.0), (0.5, 0.15), (0.06, 0.15)]
    plate(bm, [(at.x + x * s, at.y + y * s) for x, y in poly], Vector((1, 0, 0)), Y,
          origin=Vector((0, 0, at.z)), thick=0.004, mi=M('glow' + {'fire': 'Ember', 'frost': 'Ice', 'spark': 'Spark'}[kind]))


def quiver_body(bm, M, t, kind):
    """Köcher (Ursprung in der Mitte, Öffnung nach +Y) mit Pfeilen. t = Stufe 0–3."""
    L = QUIVER_TIER[t]
    sz = 0.75
    lathe(bm, [(-0.3, 0), (-0.3, 0.045), (-0.28, 0.05), (0.2, 0.056), (0.22, 0.058)], segs=12,
          mi=M(L['body']), sz=sz)
    lathe(bm, [(0.2, 0.06), (0.235, 0.064)], segs=12, mi=M(L['rim'] if t < 2 else L['metal']), sz=sz)
    lathe(bm, [(-0.31, 0.049), (-0.26, 0.053)], segs=12, mi=M(L['rim'] if t < 1 else L['metal']), sz=sz)
    ys = (-0.1, 0.1) if L['bands'] == 2 else (-0.15, 0.0, 0.12)
    for y in ys:
        lathe(bm, [(y - 0.012, 0.059), (y + 0.012, 0.059)], segs=12, mi=M('leatherNut' if t < 3 else 'leatherChestnut'),
              sz=0.8)
        box(bm, Vector((0.0, y, 0.048)), (0.012, 0.011, 0.004), mi=M(L['metal']), bevel=0.002)  # Schnalle
    for k in range(L['studs']):                                   # Ziernieten am oberen Rand
        a = 2 * math.pi * k / L['studs']
        rivet(bm, Vector((math.cos(a) * 0.061, 0.215, math.sin(a) * 0.061 * sz)),
              Vector((math.cos(a), 0, math.sin(a) * sz)).normalized(), r=0.006, mi=M(L['metal']))
    if t >= 2:                                                    # Metallspitze unten
        lathe(bm, [(-0.33, 0.0), (-0.315, 0.03), (-0.29, 0.05)], segs=12, mi=M(L['metal']), sz=sz)
    if kind:
        # Abzeichen in einem kleinen Metallrahmen vorne
        lathe(bm, [(-0.004, 0.034), (0.004, 0.034)], segs=12, mi=M(L['metal']), center=Vector((0, 0.0, 0.05)),
              rot=Matrix.Rotation(math.pi / 2, 3, 'X'))
        emblem(bm, M, kind, Vector((0, 0.0, 0.055)), 0.026)
    feather, tip = ARROW_LOOK[kind]
    rnd = random.Random(3 + t)
    n = 7 + t
    for k in range(n):
        a = 2 * math.pi * k / n
        base = Vector((math.cos(a) * 0.03, 0.0, math.sin(a) * 0.022))
        tilt = Vector((math.cos(a) * 0.04, 1, math.sin(a) * 0.03)).normalized()
        top = base + tilt * (0.3 + rnd.uniform(-0.02, 0.02))
        lathe(bm, [(0, 0.0035), (0.3, 0.0035)], segs=4, mi=M('woodOak'), center=base,
              rot=Y.rotation_difference(tilt).to_matrix())
        for f in range(3):
            fa = 2 * math.pi * f / 3 + a
            nn = Vector((math.cos(fa), 0, math.sin(fa)))
            leaf(bm, top - tilt * 0.08, nn.cross(tilt).normalized(), tilt, 0.075, M(feather), fold=0.004)
    if kind:
        # Einige Pfeile stecken andersherum: die Spitzen zeigen den Pfeiltyp
        for k in range(3):
            a = 2 * math.pi * (k + 0.5) / 3
            c = Vector((math.cos(a) * 0.022, 0.27, math.sin(a) * 0.016))
            lathe(bm, [(-0.05, 0.0035), (0.0, 0.0035)], segs=4, mi=M('woodOak'), center=c)
            if kind == 'frost':
                gem(bm, c + Vector((0, 0.02, 0)), 0.011, 0.05, M(tip), n=5)
            elif kind == 'fire':
                gem(bm, c + Vector((0, 0.016, 0)), 0.01, 0.036, M('iron'), n=4)
                ico(bm, c + Vector((0, 0.045, 0)), 0.013, mi=M(tip), sub=1, scale=(1, 1.7, 1))   # Flämmchen
            else:
                gem(bm, c + Vector((0, 0.018, 0)), 0.01, 0.04, M('steel'), n=4)
                ico(bm, c + Vector((0, 0.045, 0)), 0.008, mi=M(tip), sub=1, scale=(1, 1, 1))     # Funke


def quiver(bm, M):
    """Alter Name (Spielstände/Vorschau): einfacher Lederköcher"""
    quiver_body(bm, M, 0, None)


def _quiver_maker(t, kind):
    return lambda bm, M: quiver_body(bm, M, t, kind)


QUIVER_IDS = ['quiver_0'] + [f'quiver_{t}_{k}' for t in (1, 2, 3) for k in ('fire', 'frost', 'spark')]


# ---------------------------------------------------------------------------
#  Zauberstäbe (Zauberin) und Naturstäbe (Druidin): Schaft entlang Y, Hand bei 0
# ---------------------------------------------------------------------------
def shaft(bm, mi, y0, y1, r, n=10, wobble=0.0, seed=1, knots=0, twist=0.0, sec=None, r_fn=None):
    rnd = random.Random(seed)
    pts, sc = [], []
    for i in range(n):
        u = i / (n - 1)
        pts.append(Vector((wobble * math.sin(u * 7 + seed) + rnd.uniform(-wobble, wobble) * 0.4,
                           y0 + (y1 - y0) * u, wobble * 0.7 * math.cos(u * 5 + seed))))
        sc.append(r_fn(u) if r_fn else 1.0)
    sweep(bm, pts, sec or circle(r, 7), up=Z, mi=mi, scale=sc, twist=twist)
    for k in range(knots):
        i = rnd.randint(1, n - 2)
        d = Vector((rnd.uniform(-1, 1), 0, rnd.uniform(-1, 1))).normalized()
        ico(bm, pts[i] + d * r * 0.8, r * 0.55, mi=mi, sub=1, scale=(1, 1.4, 1))
    return pts


def staff_0(bm, M):
    """Knorriger Holzstab mit eingerollter Spitze."""
    pts = shaft(bm, M('woodWeathered'), -0.72, 0.82, 0.019, n=12, wobble=0.012, seed=2, knots=4,
                r_fn=lambda u: 0.85 + 0.25 * u)
    top = pts[-1]
    curl = [top + Vector((0.035 * math.sin(a), 0.05 * (1 - math.cos(a)) + 0.02 * a, 0))
            for a in (k * 0.45 for k in range(8))]
    sweep(bm, [top] + curl, circle(0.02, 7), up=Z, mi=M('woodWeathered'),
          scale=[1.1] + [1.0 - 0.1 * k for k in range(8)])
    grip_wrap(bm, M('hemp'), -0.06, 0.06, 0.018, bands=3)


def staff_1(bm, M):
    """Stab mit Eisenkappe und Lederband."""
    shaft(bm, M('woodWalnut'), -0.72, 0.86, 0.017, n=6, r_fn=lambda u: 0.9 + 0.15 * u)
    lathe(bm, [(-0.77, 0), (-0.76, 0.012), (-0.72, 0.019), (-0.68, 0.019), (-0.67, 0.016)], segs=8, mi=M('iron'))
    lathe(bm, [(0.82, 0.02), (0.84, 0.027), (0.9, 0.03), (0.94, 0.027), (0.965, 0.017), (0.975, 0)], segs=8,
          mi=M('iron'))
    for k in range(4):
        a = 2 * math.pi * k / 4
        d = Vector((math.cos(a), 0, math.sin(a)))
        sweep(bm, [Vector((0, 0.72, 0)) + d * 0.019, Vector((0, 0.84, 0)) + d * 0.026], [(0.006, 0.002),
              (-0.006, 0.002), (-0.006, -0.002), (0.006, -0.002)], up=d, mi=M('iron'))
        rivet(bm, Vector((0, 0.88, 0)) + d * 0.028, d, r=0.006, mi=M('steel'))
    grip_wrap(bm, M('leatherChestnut'), -0.08, 0.08, 0.0185, bands=5)


def prongs(bm, mi, base, r0, r1, h, n=4, bend=0.012):
    for k in range(n):
        a = 2 * math.pi * k / n + 0.4
        d = Vector((math.cos(a), 0, math.sin(a)))
        sweep(bm, [base + d * r0, base + d * (r1 + bend) + Vector((0, h * 0.6, 0)), base + d * r1 * 0.75 +
                   Vector((0, h, 0))], circle(0.006, 5), up=d, mi=mi, scale=[1.0, 0.85, 0.5])


def staff_2(bm, M):
    """Stab mit gefasstem Kristall (gedämpftes Blau)."""
    shaft(bm, M('woodWalnut'), -0.72, 0.8, 0.017, n=6, wobble=0.003)
    lathe(bm, [(-0.76, 0), (-0.74, 0.016), (-0.7, 0.018)], segs=8, mi=M('bronze'))
    lathe(bm, [(0.76, 0.019), (0.8, 0.025), (0.83, 0.03), (0.85, 0.02)], segs=8, mi=M('bronze'))
    gem(bm, Vector((0, 0.9, 0)), 0.033, 0.16, M('gemBlue'), n=6)
    prongs(bm, M('bronze'), Vector((0, 0.83, 0)), 0.024, 0.036, 0.09)
    grip_wrap(bm, M('leatherNut'), -0.07, 0.07, 0.018, bands=4)
    lathe(bm, [(0.3, 0.019), (0.33, 0.019)], segs=8, mi=M('bronze'))


def staff_3(bm, M):
    """Walnussstab mit Goldfassung und schwebendem, sanft leuchtendem Kristall."""
    shaft(bm, M('woodWalnut'), -0.72, 0.8, 0.018, n=8, wobble=0.002, r_fn=lambda u: 0.9 + 0.2 * u)
    lathe(bm, [(-0.78, 0), (-0.76, 0.014), (-0.71, 0.02), (-0.69, 0.017)], segs=8, mi=M('oldGold'))
    for y in (0.15, 0.45):
        lathe(bm, [(y - 0.01, 0.019), (y, 0.023), (y + 0.01, 0.019)], segs=8, mi=M('oldGold'))
    # Goldfassung: offene Gabel, in der der Kristall schwebt
    lathe(bm, [(0.76, 0.02), (0.8, 0.028), (0.83, 0.024)], segs=8, mi=M('oldGold'))
    for s in (1, -1):
        sweep(bm, [Vector((s * 0.015, 0.82, 0)), Vector((s * 0.06, 0.88, 0)), Vector((s * 0.065, 0.96, 0)),
                   Vector((s * 0.04, 1.03, 0))], circle(0.007, 6), up=Z, mi=M('oldGold'), scale=[1, 1, 0.9, 0.6])
        gem(bm, Vector((s * 0.062, 0.92, 0.009)), 0.008, 0.012, M('amber'), n=5, up=Z)
    grip_wrap(bm, M('wine'), -0.07, 0.07, 0.019, bands=4)
    fb = float_part('crystal')
    gem(fb, Vector((0, 0.95, 0)), 0.03, 0.15, M('glowGem'), n=6)


def nature_0(bm, M):
    """Moosiger Wanderstab mit Astgabel."""
    pts = shaft(bm, M('woodWeathered'), -0.72, 0.78, 0.02, n=10, wobble=0.01, seed=5, knots=3)
    top = pts[-1]
    for s, h in ((1, 0.14), (-1, 0.1)):
        sweep(bm, [top, top + Vector((s * 0.035, h * 0.5, 0)), top + Vector((s * 0.05, h, 0.01))], circle(0.014, 6),
              up=Z, mi=M('woodWeathered'), scale=[1, 0.8, 0.3])
    rnd = random.Random(9)
    for k in range(7):
        i = rnd.randint(2, len(pts) - 1)
        d = Vector((rnd.uniform(-1, 1), 0, rnd.uniform(-1, 1))).normalized()
        ico(bm, pts[i] + d * 0.015, 0.016, mi=M('moss'), sub=1, scale=(1.3, 1.8, 1.3))
    grip_wrap(bm, M('hemp'), -0.06, 0.06, 0.0205, bands=3)


def nature_1(bm, M):
    """Stab aus geflochtenen Zweigen, oben zu einer Schlaufe gebunden."""
    for k in range(3):
        ph = 2 * math.pi * k / 3
        pts = []
        for i in range(22):
            u = i / 21
            y = -0.72 + 1.5 * u
            rr = 0.011 + (0.03 * ((u - 0.82) / 0.18) if u > 0.82 else 0)
            a = ph + u * 11
            pts.append(Vector((math.cos(a) * rr, y, math.sin(a) * rr)))
        sweep(bm, pts, circle(0.0105, 5), up=Z, mi=M('woodOak' if k else 'woodWeathered'),
              scale=[0.8 if i == 0 else 1.0 for i in range(22)])
    lathe(bm, [(0.62, 0.022), (0.66, 0.022)], segs=8, mi=M('hemp'))
    for s in (1, -1):
        leaf(bm, Vector((s * 0.02, 0.64, 0.01)), Vector((0, 0, 1)), Vector((s * 0.6, 0.8, 0)).normalized(), 0.07,
             M('moss'))
    grip_wrap(bm, M('leatherNut'), -0.06, 0.06, 0.022, bands=3)


def nature_2(bm, M):
    """Gedrehter Holzstab, dessen Wurzelkrallen einen Bernstein halten."""
    sec = [(0.022 * math.cos(a) * (1.0 if k % 2 else 0.7), 0.022 * math.sin(a) * (1.0 if k % 2 else 0.7))
           for k, a in enumerate(2 * math.pi * k / 8 for k in range(8))]
    shaft(bm, M('woodWalnut'), -0.72, 0.8, 0.02, n=14, wobble=0.004, sec=sec, twist=math.pi * 3,
          r_fn=lambda u: 0.85 + 0.2 * u)
    gem(bm, Vector((0, 0.9, 0)), 0.034, 0.1, M('glowAmber'), n=7)
    for k in range(4):
        a = 2 * math.pi * k / 4 + 0.3
        d = Vector((math.cos(a), 0, math.sin(a)))
        sweep(bm, [Vector((0, 0.78, 0)) + d * 0.012, Vector((0, 0.84, 0)) + d * 0.045, Vector((0, 0.92, 0)) + d * 0.04,
                   Vector((0, 0.97, 0)) + d * 0.012], circle(0.008, 5), up=d, mi=M('woodWalnut'),
              scale=[1.2, 1, 0.8, 0.4])
    grip_wrap(bm, M('leatherChestnut'), -0.06, 0.06, 0.022, bands=4)
    lathe(bm, [(-0.76, 0), (-0.74, 0.015), (-0.7, 0.019)], segs=7, mi=M('bronze'))


def nature_3(bm, M):
    """Lebender Stab: kleine Blätter wachsen am Holz, oben ein warm leuchtender Samen."""
    pts = shaft(bm, M('woodOak'), -0.72, 0.8, 0.018, n=12, wobble=0.006, seed=4, r_fn=lambda u: 0.9 + 0.2 * u)
    rnd = random.Random(11)
    for i in range(2, len(pts) - 1):
        for s in (1, -1):
            if rnd.random() < 0.55:
                d = Vector((s, 0, rnd.uniform(-0.6, 0.6))).normalized()
                leaf(bm, pts[i] + d * 0.014, Vector((0, 0, 1)) if abs(d.z) < 0.7 else Vector((1, 0, 0)),
                     (d + Vector((0, 1.2, 0))).normalized(), 0.05 + rnd.uniform(0, 0.02), M('moss'))
    top = pts[-1]
    for k in range(5):            # Blätterkelch um den Samen
        a = 2 * math.pi * k / 5
        d = Vector((math.cos(a), 0, math.sin(a)))
        leaf(bm, top + d * 0.012, d.cross(Y).normalized(), (d * 0.7 + Y).normalized(), 0.085, M('moss'), fold=0.01)
    ico(bm, top + Vector((0, 0.05, 0)), 0.026, mi=M('glowSeed'), sub=2, scale=(1, 1.3, 1))
    grip_wrap(bm, M('hemp'), -0.06, 0.06, 0.02, bands=3)


# ---------------------------------------------------------------------------
#  Register & Ablauf
# ---------------------------------------------------------------------------
MAKERS = {
    'sword_0': sword_0, 'sword_1': sword_1, 'sword_2': sword_2, 'sword_3': sword_3,
    'axe_0': axe_0, 'mace_1': mace_1,
    'shield_0': shield_0, 'shield_1': shield_1, 'shield_2': shield_2, 'shield_3': shield_3,
    'bow_0': bow_0, 'bow_1': bow_1, 'bow_2': bow_2, 'bow_3': bow_3, 'quiver': quiver,
    'quiver_0': quiver, **{q: _quiver_maker(int(q.split('_')[1]), q.split('_')[2]) for q in QUIVER_IDS[1:]},
    'staff_0': staff_0, 'staff_1': staff_1, 'staff_2': staff_2, 'staff_3': staff_3,
    'nature_0': nature_0, 'nature_1': nature_1, 'nature_2': nature_2, 'nature_3': nature_3,
    **{f'scabbard_{t}': scabbard(t) for t in range(4)},
}
GROUPS = {
    'swords': ['sword_0', 'sword_1', 'sword_2', 'sword_3'],
    'extra': ['axe_0', 'mace_1'],
    'scabbards': [f'scabbard_{t}' for t in range(4)],
    'shields': ['shield_0', 'shield_1', 'shield_2', 'shield_3'],
    'bows': ['bow_0', 'bow_1', 'bow_2', 'bow_3', 'quiver'],
    'quivers': QUIVER_IDS,
    'staffs': ['staff_0', 'staff_1', 'staff_2', 'staff_3'],
    'nature': ['nature_0', 'nature_1', 'nature_2', 'nature_3'],
}


def build(wid):
    bm = bmesh.new()
    M = K.Mats()
    _FLOATS.clear()
    MAKERS[wid](bm, M)
    ob = K.new_obj(wid, bm, M.names)
    for name, fb in _FLOATS:
        f = K.new_obj('float_' + name, fb, M.names)
        f.parent = ob
    return ob


def parts(ob):
    return [ob] + list(ob.children)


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


def overview(objs, path, tilt=-40):
    """Alle Teile nebeneinander, diagonal wie die Icons (Griff unten links); Schilde gerade."""
    x = 0.0
    allp = []
    for ob in objs:
        t = 0 if ob.name.startswith('shield') else tilt
        ob.rotation_euler = (D(90), 0, 0)              # +Y (Klinge) zeigt nach oben (Welt +Z)
        ob.rotation_euler.rotate(Matrix.Rotation(D(t), 3, 'Y').to_euler())
        ob.location = Vector()
        bpy.context.view_layer.update()
        ps = [o.matrix_world @ Vector(c) for o in parts(ob) for c in o.bound_box]
        x0, x1 = min(p.x for p in ps), max(p.x for p in ps)
        zc = (min(p.z for p in ps) + max(p.z for p in ps)) / 2
        ob.location = Vector((x - x0, 0, -zc))
        x += (x1 - x0) + 0.08
        for o in parts(ob):
            K.add_outline(o, 0.0035)
        allp += parts(ob)
    bpy.context.view_layer.update()
    ps = [o.matrix_world @ Vector(c) for o in allp for c in o.bound_box]
    w = max(p.x for p in ps) - min(p.x for p in ps)
    h = max(p.z for p in ps) - min(p.z for p in ps)
    res = (min(2400, int(900 * w / h * 1.05)), 900)
    co = K.stage(res=res, transparent=True)
    K.frame_camera(co, allp, direction=Vector((0, 1, -0.12)), margin=1.06)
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
        print(f'{wid}: {sum(K.tris(o) for o in parts(ob))} Dreiecke')
        if export:
            K.export_glb(parts(ob), os.path.join(OUT, wid + '.glb'))
        objs.append(ob)
    if render_dir:
        os.makedirs(render_dir, exist_ok=True)
        name = '_'.join(a for a in argv if not a.startswith('--') and a != render_dir) or 'alle'
        overview(objs, os.path.abspath(os.path.join(render_dir, name + '.png')))
