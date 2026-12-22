"""
Frostzinnen (Gebiet 3): Pflanzen, Gelände-Teile, Stimmungsorte, Wegpunkt und Tiere.

Ausgabe:
  assets/models/frostzinnen.glb   jedes Teil ein eigenes Objekt (Models.part / Trees / placeLandmarks):
    Pflanzen + Kleinteile (instanziert):
      fz_tanne_1..3      verschneite Tannen (Äste unter der Schneelast gebogen, Schneekappen je Etage)
      fz_tanne_jung      junge Tanne, fz_tanne_tot  abgestorbene Tanne mit Schnee auf den Ästen
      fz_stamm           umgestürzter Stamm mit Schneerücken, fz_stumpf  Baumstumpf mit Schneehaube
      fz_fels_1..3       Felsen mit Schneekappe, fz_busch  Latschenbusch mit Schnee
      fz_wehe            Schneewehe, fz_gras  trockenes Berggras, das aus dem Schnee ragt
      fz_eisbrocken      Eisbrocken, fz_zaun  Kreuzzaun-Feld (3 m), fz_wegkreuz  Wegkreuz mit Schneekappe
      fz_steg            Holzsteg über den Bergbach, fz_eisrand  Eisplatte am Bachufer
    Stimmungsorte (placeLandmarks):
      fz_almhuette       Almhütte: Steinsockel, Blockwände, Schindeldach mit dicker Schneedecke, Eiszapfen,
                         warm leuchtende Fenster (glowWindow), Kamin (fx_smoke), Holzstapel, Bank, Schlitten
      fz_jagdhuette      kleine Jagdhütte im Tannenwald (gleicher Bau, kleiner)
      fz_heustadel       Heustadel aus Latten mit Heu
      fz_wasserfall      Felswand mit zugefrorenem Wasserfall, Eissäulen und Eisbecken
  assets/models/runensaeule.glb   Wegpunkt der Frostzinnen: zwei Runensäulen mit Sturz, Eiskristall „crystal“
                                  schwebt darüber (Runen = Material runeFrost, gleicher Aufbau wie obelisk.glb)
  assets/models/frostlife.glb     Tiere: fz_hase, fz_fuchs (+ _tail, _leg_*), fz_schneehuhn (+ _wing_*),
                                  fz_adler (+ _wing_*), fz_steinbock (+ _head, _leg_*), fz_murmeltier, fz_fisch

Kollision: Empties „col_…“ (Rechteck, Skalierung = halbe Größe). Vorne = Blender −Y (im Spiel +Z).
Aufruf:  python blender/build_frostzinnen.py [vorschau.png]
"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector
from kit import *
from build_village import clear, OUT
from build_forestlife import seg, chain

TAU = math.tau


# --- Helfer ------------------------------------------------------------------------
def snow_cap(b, x, y, z, r, h=0.25, sx=1.0, sy=1.0, mat='snow', sub=1):
    """flache Schneehaube"""
    b.ico(mat, r, x, y, z, sx=sx, sy=sy, sz=h / r, sub=sub)


def rock(b, x, y, z, r, rnd, flat=0.7, mat='rockCold', snow=True):
    sx, sy = rnd.uniform(0.9, 1.3), rnd.uniform(0.8, 1.1)
    b.ico(mat, r, x, y, z, sx=sx, sy=sy, sz=flat, sub=1, rz=rnd.uniform(0, 6))
    if snow:
        snow_cap(b, x + rnd.uniform(-0.1, 0.1) * r, y, z + r * flat * 0.72, r * 0.82, r * 0.28, sx=sx, sy=sy)


def icicles(b, x0, x1, y, z, rnd, n=None, L=(0.25, 0.6)):
    """Reihe Eiszapfen an einer Kante (entlang x)"""
    n = n or max(2, int(abs(x1 - x0) / 0.28))
    for i in range(n):
        x = x0 + (x1 - x0) * (i + rnd.uniform(0.2, 0.8)) / n
        l = rnd.uniform(*L)
        b.cyl('iceLight' if i % 3 else 'ice', 0.045, 0.004, l, 5, x, y, z - l / 2)


# --- Tannen -----------------------------------------------------------------------
def tanne(name, h, tiers, w, seed, lean=0.0):
    """Verschneite Tanne: Etagen aus Kegeln, an den Rändern nach unten gebogen, oben je eine Schneehaube"""
    b = Builder(name)
    rnd = random.Random(seed)
    b.cyl('woodAlpineDark', 0.16 * w, 0.24 * w, h * 0.3, 6, 0, 0, h * 0.15)
    z = h * 0.16
    step = (h * 0.82) / tiers
    for i in range(tiers):
        t = i / max(1, tiers - 1)
        r = w * (1.55 - t * 1.2) * rnd.uniform(0.92, 1.06)
        hh = step * 1.55
        ox, oy = lean * z * 0.08, 0
        mat = 'pineDark' if i % 2 == 0 else 'pine'
        # Etage: Kegel, darunter eine hängende Krempe (Äste unter Schneelast)
        b.cyl(mat, r, r * 0.08, hh, 8, ox, oy, z + hh / 2, rz=i * 0.37, bev=0.02)
        b.cyl('pineDark', r * 1.04, r * 0.86, hh * 0.18, 8, ox, oy, z + hh * 0.03, rz=i * 0.37 + 0.2)
        # Schnee: flache Kappe auf der Oberseite + Klumpen an den Astspitzen
        b.cyl('snow', r * 0.86, r * 0.1, hh * 0.42, 8, ox, oy, z + hh * 0.38, rz=i * 0.37 + 0.2, bev=0.02)
        for k in range(rnd.randint(2, 4)):
            a = rnd.uniform(0, TAU)
            snow_cap(b, ox + math.cos(a) * r * 0.78, oy + math.sin(a) * r * 0.78, z + hh * 0.1, r * 0.22, r * 0.09)
        z += step
    b.cyl('snow', w * 0.22, 0.02, h * 0.12, 6, lean * z * 0.08, 0, z + h * 0.04)   # verschneite Spitze
    return b


def tanne_tot():
    b = Builder('fz_tanne_tot')
    rnd = random.Random(31)
    chain(b, 'woodWeathered', [(0, 0, 0), (0.1, 0.05, 2.5), (0.05, 0.1, 4.8), (0.12, 0.05, 6.0)], 0.24, 0.05, 6)
    for i in range(9):
        zz = 1.4 + i * 0.5
        a = rnd.uniform(0, TAU); L = rnd.uniform(0.5, 1.3) * (1 - i / 12)
        p0 = (0.08, 0.06, zz); p1 = (0.08 + math.cos(a) * L, 0.06 + math.sin(a) * L, zz - 0.15)
        seg(b, 'woodWeathered', p0, p1, 0.04, 0.012, 4)
        snow_cap(b, (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2 + 0.05, L * 0.35, 0.05, sx=1.0, sy=0.35)
    snow_cap(b, 0.12, 0.05, 6.0, 0.12, 0.08)
    for a in range(4):
        ang = a / 4 * TAU
        seg(b, 'woodWeathered', (0, 0, 0.25), (math.cos(ang) * 0.6, math.sin(ang) * 0.6, -0.05), 0.1, 0.03, 4)
    snow_cap(b, 0, 0, 0.05, 0.8, 0.18, mat='snowShade')
    return b


def stamm():
    """Umgestürzter Stamm entlang x mit Schneerücken, Aststummeln und Wurzelteller"""
    b = Builder('fz_stamm')
    rnd = random.Random(33)
    b.cyl('woodAlpine', 0.34, 0.26, 5.0, 8, 0, 0, 0.3, ry=math.pi / 2, bev=0.02)
    b.cyl('woodAlpineDark', 0.32, 0.32, 0.05, 8, 2.52, 0, 0.3, ry=math.pi / 2)       # Schnittfläche
    b.box('snow', 4.6, 0.42, 0.16, 0.1, 0, 0.62, bev=0.07)
    for i in range(5):
        x = -1.8 + i * 0.85 + rnd.uniform(-0.2, 0.2)
        s = rnd.choice((-1, 1))
        seg(b, 'woodWeathered', (x, s * 0.2, 0.4), (x + 0.2, s * 0.75, 0.75), 0.05, 0.02, 4)
    for k in range(8):   # Wurzelteller
        a = k / 8 * TAU
        seg(b, 'woodAlpineDark', (-2.5, 0, 0.35), (-2.65, math.cos(a) * 0.9, 0.35 + math.sin(a) * 0.8), 0.09, 0.03, 4)
    snow_cap(b, -2.6, 0, 1.05, 0.5, 0.12)
    snow_cap(b, 0.4, 0.35, 0.05, 1.6, 0.22, sy=0.4, mat='snowShade')
    return b


def stumpf():
    b = Builder('fz_stumpf')
    b.cyl('woodAlpine', 0.38, 0.32, 0.6, 8, 0, 0, 0.3)
    b.cyl('hay', 0.3, 0.3, 0.02, 8, 0, 0, 0.61)
    snow_cap(b, 0, 0, 0.62, 0.36, 0.14)
    for a in range(4):
        ang = a / 4 * TAU + 0.3
        seg(b, 'woodAlpineDark', (0, 0, 0.12), (math.cos(ang) * 0.55, math.sin(ang) * 0.55, 0.0), 0.1, 0.04, 4)
    return b


def fels(name, seed, s):
    b = Builder(name)
    rnd = random.Random(seed)
    rock(b, 0, 0, 0.35 * s, 0.9 * s, rnd, flat=0.75)
    for _ in range(2):
        rock(b, rnd.uniform(-0.8, 0.8) * s, rnd.uniform(-0.6, 0.6) * s, 0.15 * s, rnd.uniform(0.3, 0.45) * s, rnd, flat=0.6, mat='rockColdDark')
    snow_cap(b, 0, 0, 0.02, 1.2 * s, 0.12 * s, mat='snowShade')
    return b


def busch():
    """Latschenbusch: niedrige, dunkle Polster unter einer Schneedecke"""
    b = Builder('fz_busch')
    rnd = random.Random(35)
    for i in range(6):
        a = rnd.uniform(0, TAU); d = rnd.uniform(0, 0.5)
        r = rnd.uniform(0.3, 0.45)
        x, y = math.cos(a) * d, math.sin(a) * d
        b.ico('pineDark' if i % 2 else 'pine', r, x, y, r * 0.6, sz=0.7, sub=1)
        snow_cap(b, x, y, r * 0.95, r * 0.85, r * 0.25)
    return b


def wehe():
    """Schneewehe: lang gezogener Rücken, steile Leeseite"""
    b = Builder('fz_wehe')
    b.ico('snow', 1.6, 0, 0, 0, sx=1.0, sy=0.55, sz=0.28, sub=2)
    b.ico('snow', 0.9, 0.9, 0.15, 0.05, sx=1.0, sy=0.6, sz=0.3, sub=2)
    b.ico('snowShade', 1.5, -0.2, 0.25, -0.12, sx=1.05, sy=0.5, sz=0.2, sub=1)
    return b


def gras():
    b = Builder('fz_gras')
    rnd = random.Random(37)
    for i in range(10):
        a = rnd.uniform(0, TAU); lean = rnd.uniform(0.1, 0.35)
        L = rnd.uniform(0.25, 0.5)
        x, y = rnd.uniform(-0.15, 0.15), rnd.uniform(-0.15, 0.15)
        seg(b, 'hay' if i % 3 else 'woodWeathered', (x, y, 0), (x + math.cos(a) * L * lean, y + math.sin(a) * L * lean, L), 0.018, 0.004, 3)
    snow_cap(b, 0, 0, 0.0, 0.22, 0.06)
    return b


def eisbrocken():
    b = Builder('fz_eisbrocken')
    rnd = random.Random(39)
    for i in range(4):
        r = rnd.uniform(0.25, 0.55)
        b.ico('ice' if i % 2 else 'iceLight', r, rnd.uniform(-0.5, 0.5), rnd.uniform(-0.4, 0.4), r * 0.5, sz=rnd.uniform(0.8, 1.4), sub=0,
              rz=rnd.uniform(0, 6))
    return b


def zaun():
    """Alpiner Kreuzzaun, ein Feld (3 m entlang x)"""
    b = Builder('fz_zaun')
    rnd = random.Random(41)
    for x in (-1.5, 0.0, 1.5):
        b.box('woodAlpineDark', 0.12, 0.12, 1.2, x, 0, 0.6, bev=0.02)
        snow_cap(b, x, 0, 1.22, 0.1, 0.06)
    for x0 in (-1.5, 0.0):
        for s in (-1, 1):
            p0 = (x0, 0.04 * s, 0.25 if s > 0 else 1.0)
            p1 = (x0 + 1.5, 0.04 * s, 1.0 if s > 0 else 0.25)
            seg(b, 'woodAlpine', p0, p1, 0.045, 0.045, 5)
        b.box('woodAlpine', 1.55, 0.08, 0.08, x0 + 0.75, -0.08, 1.05, bev=0.02)
        b.box('snow', 1.4, 0.12, 0.05, x0 + 0.75, -0.08, 1.11, bev=0.025)
    return b


def wegkreuz():
    b = Builder('fz_wegkreuz')
    b.box('woodAlpineDark', 0.16, 0.16, 2.4, 0, 0, 1.2, bev=0.02)
    b.box('woodAlpineDark', 0.9, 0.14, 0.14, 0, 0, 1.75, bev=0.02)
    for s in (-1, 1):   # kleines Dach
        b.box('shingle', 0.36, 0.7, 0.05, s * 0.16, 0, 2.48, ry=s * 0.6, bev=0.01)
        b.box('snow', 0.34, 0.72, 0.07, s * 0.17, 0, 2.53, ry=s * 0.6, bev=0.03)
    b.box('iron', 0.3, 0.03, 0.3, 0, -0.1, 1.9, bev=0.01)
    rock(b, 0, 0, 0.1, 0.4, random.Random(43), flat=0.4, mat='rockColdDark')
    return b


def steg():
    """Holzsteg über den Bergbach (entlang −Y = im Spiel +z), 5 m lang, 1,7 m breit"""
    b = Builder('fz_steg')
    rnd = random.Random(45)
    for i in range(14):
        y = -2.3 + i * 0.355
        b.box('woodAlpine' if i % 3 else 'woodWeathered', 1.7, 0.32, 0.08, rnd.uniform(-0.04, 0.04), y, 0.0, rz=rnd.uniform(-0.03, 0.03), bev=0.015)
    for x in (-0.7, 0.7):
        b.box('woodAlpineDark', 0.16, 5.0, 0.16, x, 0, -0.12, bev=0.02)
        for y in (-2.2, 0, 2.2):
            b.box('woodAlpineDark', 0.1, 0.1, 0.9, x * 1.15, y, 0.4, bev=0.02)
            snow_cap(b, x * 1.15, y, 0.86, 0.08, 0.05)
        b.box('woodAlpine', 0.08, 4.6, 0.08, x * 1.15, 0, 0.82, bev=0.02)
        b.box('snow', 0.12, 4.4, 0.05, x * 1.15, 0, 0.88, bev=0.02)
        b.box('snow', 0.4, 4.8, 0.04, x * 0.9, 0, 0.05, bev=0.02)   # Schnee an den Rändern der Bretter
    return b


def eisrand():
    """Eisplatte am Bachufer: flache, gebrochene Schollen"""
    b = Builder('fz_eisrand')
    rnd = random.Random(47)
    for i in range(4):
        x = -0.9 + i * 0.6
        b.box('iceLight' if i % 2 else 'ice', rnd.uniform(0.5, 0.7), rnd.uniform(0.4, 0.7), 0.06, x, rnd.uniform(-0.1, 0.1), 0.0,
              rz=rnd.uniform(-0.4, 0.4), bev=0.02)
    return b


# --- Hütten --------------------------------------------------------------------------
def huette(name, W, D, seed, big=True):
    """Blockhütte: Steinsockel, liegende Balken, Satteldach (Giebel nach ±x) mit dicker Schneedecke"""
    b = Builder(name)
    rnd = random.Random(seed)
    H = 2.3 if big else 2.0
    b.box('rockCold', W + 0.3, D + 0.3, 0.5, 0, 0, 0.25, bev=0.06)
    for i in range(int(H / 0.26)):   # Blockwände aus Balken
        z = 0.62 + i * 0.26
        mat = 'woodAlpine' if i % 2 else 'woodAlpineDark'
        b.box(mat, W + (0.25 if i % 2 else 0.05), 0.24, 0.25, 0, -D / 2, z, bev=0.05)
        b.box(mat, W + (0.25 if i % 2 else 0.05), 0.24, 0.25, 0, D / 2, z, bev=0.05)
        b.box(mat, 0.24, D + (0.05 if i % 2 else 0.25), 0.25, -W / 2, 0, z, bev=0.05)
        b.box(mat, 0.24, D + (0.05 if i % 2 else 0.25), 0.25, W / 2, 0, z, bev=0.05)
    zt = 0.5 + H
    # Giebeldreiecke (Holz) an den Schmalseiten (±x)
    rh = D * 0.33
    for sx in (-1, 1):
        b.hull('woodAlpineDark', [(sx * W / 2, -D / 2, zt), (sx * W / 2, D / 2, zt), (sx * W / 2, 0, zt + rh),
                                   (sx * (W / 2 - 0.2), -D / 2, zt), (sx * (W / 2 - 0.2), D / 2, zt), (sx * (W / 2 - 0.2), 0, zt + rh)])
    # Dach: zwei Flächen mit Schindeln, darauf eine dicke, an den Kanten gerundete Schneedecke
    ang = math.atan2(rh, D / 2)
    L = math.hypot(D / 2, rh) + 0.55
    for sy in (-1, 1):
        cy, cz = sy * (D / 4 + 0.22), zt + rh / 2 - 0.16
        b.box('shingle', W + 1.0, L, 0.12, 0, cy, cz, rx=-sy * ang, bev=0.03)
        # Schneedecke lässt unten an der Traufe einen Streifen Schindeln frei
        b.box('snow', W + 0.9, L - 0.55, 0.26, 0, cy - sy * 0.22 * math.cos(ang), cz + 0.19 + 0.22 * math.sin(ang), rx=-sy * ang, bev=0.12)
        # überhängender Schnee an der Traufe
        ey = sy * (D / 2 + 0.72)
        icicles(b, -W / 2 - 0.5, W / 2 + 0.5, ey, zt - 0.3, rnd, L=(0.2, 0.7))
    snow_cap(b, 0, 0, zt + rh + 0.05, 0.45, 0.2, sx=W * 1.1, sy=0.7)
    # Kamin
    cx = W * 0.22
    b.box('rockCold', 0.55, 0.55, rh + 1.3, cx, D * 0.12, zt + (rh + 1.3) / 2 - 0.2, bev=0.04)
    snow_cap(b, cx, D * 0.12, zt + rh + 1.12, 0.36, 0.14)
    b.empty('fx_smoke', cx, D * 0.12, zt + rh + 1.25)
    # Vorderseite (−Y): Tür, Fenster mit warmem Licht und Läden, Bank, Holzstapel, Schlitten
    b.box('woodAlpineDark', 0.95, 0.12, 1.85, -W * 0.18, -D / 2 - 0.1, 0.5 + 0.93, bev=0.03)
    b.box('iron', 0.08, 0.05, 0.08, -W * 0.18 + 0.32, -D / 2 - 0.17, 1.4, bev=0)
    for u in ((W * 0.22,) if not big else (W * 0.18, W * 0.38)):
        b.box('woodAlpineDark', 0.82, 0.12, 0.75, u, -D / 2 - 0.08, 1.55, bev=0.02)
        b.box('glowWindow', 0.62, 0.06, 0.56, u, -D / 2 - 0.13, 1.55, bev=0)
        b.box('woodAlpineDark', 0.05, 0.05, 0.56, u, -D / 2 - 0.17, 1.55, bev=0)
        for s in (-1, 1):
            b.box('roofRed' if big else 'pine', 0.3, 0.06, 0.72, u + s * 0.58, -D / 2 - 0.16, 1.55, bev=0.01)
        b.box('snow', 0.85, 0.22, 0.07, u, -D / 2 - 0.2, 1.16, bev=0.03)
        b.empty('fx_window', u, -D / 2 - 0.4, 1.55)
    for sx in (-1, 1):   # Seitenfenster
        b.box('glowWindow', 0.06, 0.55, 0.5, sx * (W / 2 + 0.14), 0, 1.55, bev=0)
    if big:
        b.box('woodAlpine', 1.4, 0.35, 0.08, W * 0.28, -D / 2 - 0.55, 0.92, bev=0.02)
        for x in (W * 0.28 - 0.6, W * 0.28 + 0.6):
            b.box('woodAlpineDark', 0.08, 0.3, 0.42, x, -D / 2 - 0.55, 0.7, bev=0.01)
        b.box('snow', 1.3, 0.3, 0.05, W * 0.28, -D / 2 - 0.55, 0.98, bev=0.02)
        # Schlitten an der Wand
        b.push(-W / 2 - 0.35, -D * 0.2, 0.55, rz=math.pi / 2)
        for s in (-1, 1):
            b.box('woodAlpineDark', 1.3, 0.05, 0.06, 0, s * 0.22, 0.0, bev=0.01)
            seg(b, 'woodAlpineDark', (0.65, s * 0.22, 0.0), (0.8, s * 0.22, 0.2), 0.03, 0.03, 4)
        b.box('woodAlpine', 1.1, 0.5, 0.05, 0, 0, 0.22, bev=0.01)
        b.pop()
    # Holzstapel an der Seite (+x) mit Schneehaube
    for r_ in range(3):
        for c in range(5 - r_):
            b.cyl('woodAlpine', 0.13, 0.13, 1.0, 6, W / 2 + 0.55, -D / 2 + 0.6 + c * 0.27 + r_ * 0.13, 0.62 + r_ * 0.23, rx=0, ry=0)
    b.push(W / 2 + 0.55, -D / 2 + 1.1, 0)
    for r_ in range(3):
        for c in range(5 - r_):
            b.cyl('woodAlpine', 0.13, 0.13, 0.9, 6, 0, -0.55 + c * 0.27 + r_ * 0.13, 0.62 + r_ * 0.23 - 0.5, ry=math.pi / 2)
            b.cyl('hay', 0.1, 0.1, 0.92, 6, 0, -0.55 + c * 0.27 + r_ * 0.13, 0.62 + r_ * 0.23 - 0.5, ry=math.pi / 2)
    b.box('snow', 1.0, 1.4, 0.12, 0, -0.1, 0.9, bev=0.05)
    b.pop()
    # Schneeverwehungen an den Wänden
    for sx in (-1, 1):
        snow_cap(b, sx * (W / 2 + 0.2), D * 0.25, 0.2, 0.9, 0.35, sy=1.3, mat='snowShade')
    snow_cap(b, 0, D / 2 + 0.25, 0.2, 1.0, 0.4, sx=W * 0.5, mat='snowShade')
    collider(b, 'col_huette', 0, 0, W / 2 + 0.2, D / 2 + 0.2)
    return b


def heustadel():
    """Heustadel: Lattenwände mit Heu dazwischen, tiefes Dach, auf Steinen aufgebockt"""
    b = Builder('fz_heustadel')
    rnd = random.Random(51)
    W, D, H = 3.8, 3.4, 2.6
    for x in (-W / 2, W / 2):
        for y in (-D / 2, D / 2):
            b.box('rockColdDark', 0.45, 0.45, 0.35, x, y, 0.17, bev=0.05)
    b.box('hay', W - 0.2, D - 0.2, H - 0.4, 0, 0, 0.35 + (H - 0.4) / 2, bev=0.1)
    for i in range(11):   # senkrechte Latten mit Lücken (Heu dazwischen sichtbar)
        x = -W / 2 + 0.15 + i * (W - 0.3) / 10
        for y in (-D / 2, D / 2):
            b.box('woodWeathered' if i % 2 else 'woodAlpine', 0.22, 0.08, H, x, y, 0.35 + H / 2, bev=0.01)
    for i in range(9):
        y = -D / 2 + 0.15 + i * (D - 0.3) / 8
        for x in (-W / 2, W / 2):
            b.box('woodWeathered' if i % 2 else 'woodAlpine', 0.08, 0.22, H, x, y, 0.35 + H / 2, bev=0.01)
    zt = 0.35 + H
    rh = 1.1
    ang = math.atan2(rh, D / 2)
    L = math.hypot(D / 2, rh) + 0.5
    for sy in (-1, 1):
        cy, cz = sy * (D / 4 + 0.2), zt + rh / 2 - 0.14
        b.box('shingle', W + 0.8, L, 0.1, 0, cy, cz, rx=-sy * ang, bev=0.02)
        b.box('snow', W + 0.9, L - 0.05, 0.24, 0, cy + sy * 0.02, cz + 0.17, rx=-sy * ang, bev=0.1)
        icicles(b, -W / 2 - 0.4, W / 2 + 0.4, sy * (D / 2 + 0.68), zt - 0.34, rnd, L=(0.15, 0.5))
    for sx in (-1, 1):
        b.hull('woodWeathered', [(sx * W / 2, -D / 2, zt), (sx * W / 2, D / 2, zt), (sx * W / 2, 0, zt + rh)])
    b.box('hay', 0.9, 0.4, 0.5, 1.0, -D / 2 - 0.25, 0.4, bev=0.12)      # herausgefallenes Heu
    snow_cap(b, 1.0, -D / 2 - 0.25, 0.62, 0.42, 0.12)
    snow_cap(b, -0.6, D / 2 + 0.4, 0.15, 1.0, 0.35, sx=1.6, mat='snowShade')
    collider(b, 'col_stadel', 0, 0, W / 2 + 0.15, D / 2 + 0.15)
    return b


def wasserfall():
    """Felswand (entlang x, Rückseite +Y) mit zugefrorenem Wasserfall, Eissäulen und Eisbecken davor"""
    b = Builder('fz_wasserfall')
    rnd = random.Random(53)
    # Felswand aus gestapelten Blöcken
    for i in range(14):
        x = -7 + i * 1.05 + rnd.uniform(-0.2, 0.2)
        if abs(x) < 1.6:
            continue
        h = rnd.uniform(5.0, 7.5) - abs(x) * 0.25
        for k in range(3):
            zz = k * h / 3
            b.box('rockCold' if (i + k) % 2 else 'rockColdDark', rnd.uniform(1.3, 1.8), rnd.uniform(1.6, 2.4), h / 3 + 0.3,
                  x, 1.4 + rnd.uniform(-0.3, 0.3) + k * 0.25, zz + h / 6, rz=rnd.uniform(-0.2, 0.2), bev=0.12)
        snow_cap(b, x, 1.8, h + 0.1, 0.9, 0.3, sy=1.3)
    # Rinne hinter dem Fall
    b.box('rockColdDark', 3.4, 2.0, 7.6, 0, 2.4, 3.8, bev=0.15)
    snow_cap(b, 0, 2.2, 7.7, 1.8, 0.35, sy=1.2)
    # gefrorener Fall: Eissäulen in Schichten, oben schmal, unten breit auslaufend
    for i in range(16):
        x = rnd.uniform(-1.4, 1.4)
        top = rnd.uniform(5.6, 7.4)
        r = rnd.uniform(0.18, 0.38)
        b.cyl('ice' if i % 3 else 'iceLight', r * 0.6, r, top, 7, x, 1.1 + rnd.uniform(-0.2, 0.25), top / 2, bev=0.02)
    for i in range(7):   # Eisvorhang oben
        x = -1.5 + i * 0.5
        b.cyl('iceLight', 0.14, 0.02, rnd.uniform(1.2, 2.4), 6, x, 0.7, 6.4)
    b.ico('ice', 1.6, 0, 0.6, 0.35, sx=1.3, sy=0.8, sz=0.35, sub=1)   # Eisbuckel am Fuß
    # Eisbecken (flach) davor, Eisbrocken, Schnee
    b.cyl('ice', 3.0, 3.1, 0.08, 14, 0, -1.6, 0.04)
    b.cyl('iceDeep', 1.9, 1.9, 0.02, 12, 0.3, -1.8, 0.09)
    for k in range(6):
        a = k / 6 * math.pi + 0.2
        rock(b, math.cos(a) * 3.3, -1.6 - math.sin(a) * 2.6 + 1.3, 0.15, rnd.uniform(0.35, 0.6), rnd, flat=0.55)
    for k in range(3):
        b.ico('iceLight', rnd.uniform(0.25, 0.4), rnd.uniform(-2, 2), -1.2 + rnd.uniform(-0.6, 0.6), 0.2, sz=1.2, sub=0)
    b.empty('fx_ice', 0, 0.6, 3.0)
    collider(b, 'col_wand', 0, 1.8, 7.2, 1.3)
    collider(b, 'col_becken', 0, -1.6, 2.8, 2.2)
    return b


# --- Wegpunkt -------------------------------------------------------------------------
def runensaeule():
    b = Builder('runensaeule')
    rnd = random.Random(57)
    b.cyl('rockColdDark', 1.95, 2.05, 0.2, 12, 0, 0, 0.1, bev=0.03)
    b.cyl('rockCold', 1.55, 1.6, 0.14, 12, 0, 0, 0.27, bev=0.02)
    for k in range(12):
        a = k / 12 * TAU
        b.box('runeFrost', 0.16, 0.06, 0.03, math.cos(a) * 1.75, math.sin(a) * 1.75, 0.21, rz=a, bev=0)
    for sx in (-1.12, 1.12):
        b.box('rockColdDark', 0.86, 0.86, 0.45, sx, 0, 0.55, bev=0.05)
        # achteckige Säule, oben schmaler, mit Kapitell
        b.cyl('rockCold', 0.3, 0.36, 2.5, 8, sx, 0, 2.0, bev=0.02)
        b.box('rockColdLight', 0.72, 0.72, 0.22, sx, 0, 3.32, bev=0.04)
        snow_cap(b, sx, 0, 3.45, 0.38, 0.12)
        for i in range(5):
            z = 1.1 + i * 0.42
            k = (i + (sx > 0)) % 3
            b.box('runeFrost', 0.14 if k else 0.05, 0.03, 0.05 if k else 0.17, sx, -0.33, z, bev=0)
            b.box('runeFrost', 0.03, 0.12, 0.05, sx - math.copysign(0.34, sx), 0, z + 0.1, bev=0)
        b.box('runeFrost', 0.2, 0.03, 0.2, sx, -0.44, 0.55, bev=0)
    # Sturz aus Stein mit Schneerücken (man läuft darunter durch)
    b.box('rockCold', 3.0, 0.6, 0.38, 0, 0, 3.6, bev=0.05)
    b.box('snow', 2.9, 0.55, 0.14, 0, 0, 3.84, bev=0.06)
    for i in range(6):
        b.cyl('iceLight', 0.035, 0.004, rnd.uniform(0.15, 0.4), 5, -1.2 + i * 0.48, -0.3, 3.3)
    b.part('crystal', lambda s: (s.ico('runeFrost', 0.28, 0, 0, 0, sx=0.75, sy=0.75, sz=1.5, sub=0),
                                 s.ico('iceLight', 0.12, 0, 0, -0.32, sz=1.2, sub=0)), 0, 0, 1.75)
    for k in range(5):
        a = k * 1.3
        snow_cap(b, math.cos(a) * 2.15, math.sin(a) * 2.15, 0.05, rnd.uniform(0.5, 0.8), 0.2, mat='snowShade')
    return b


# --- Tiere ------------------------------------------------------------------------------
def hase():
    b = Builder('fz_hase')
    b.ico('furWhite', 0.2, 0, 0.05, 0.2, sx=0.85, sy=1.15, sz=0.9, sub=1)
    b.ico('furWhite', 0.13, 0, -0.17, 0.34, sub=1)
    b.ico('snow', 0.07, 0, 0.28, 0.25, sub=1)
    for sx in (-1, 1):
        b.ico('furWhite', 0.06, sx * 0.05, -0.12, 0.54, sx=0.6, sy=0.4, sz=2.3, sub=1)
        b.ico('ink', 0.025, sx * 0.05, -0.12, 0.7, sx=0.6, sy=0.4, sz=0.8, sub=1)    # schwarze Ohrspitzen
        b.ico('ink', 0.022, sx * 0.08, -0.26, 0.38, sub=1)
        b.ico('furWhite', 0.07, sx * 0.1, 0.1, 0.05, sy=2.0, sz=0.5, sub=1)         # große Hinterpfoten
    b.ico('pink', 0.02, 0, -0.3, 0.33, sub=1)
    return b


def fuchs():
    b = Builder('fz_fuchs')
    b.ico('foxRed', 0.22, 0, 0, 0.42, sx=0.75, sy=1.55, sz=0.75, sub=1)
    b.ico('cream', 0.16, 0, -0.08, 0.34, sx=0.7, sy=1.4, sz=0.6, sub=1)

    def head(s):
        s.ico('foxRed', 0.15, 0, 0, 0, sx=1.0, sy=1.05, sz=0.9, sub=1)
        s.ico('cream', 0.1, 0, -0.04, -0.06, sx=1.1, sy=0.9, sz=0.6, sub=1)
        s.cyl('foxRed', 0.07, 0.025, 0.2, 6, 0, -0.17, -0.03, rx=math.pi / 2)
        s.ico('ink', 0.025, 0, -0.27, -0.03, sub=1)
        for sx in (-1, 1):
            s.cyl('foxRed', 0.06, 0.005, 0.17, 4, sx * 0.08, 0.02, 0.15)
            s.ico('ink', 0.02, sx * 0.07, -0.11, 0.04, sub=1)
    b.part('fz_fuchs_head', head, 0, -0.38, 0.55)

    def tail(s):
        chain(s, 'foxRed', [(0, 0, 0), (0, 0.22, -0.05), (0, 0.42, -0.02)], 0.06, 0.1, 6)
        s.ico('snow', 0.08, 0, 0.5, 0.0, sz=0.9, sub=1)
    b.part('fz_fuchs_tail', tail, 0, 0.32, 0.45)

    def leg(s):
        s.cyl('foxRed', 0.04, 0.03, 0.24, 5, 0, 0, -0.12)
        s.cyl('ink', 0.03, 0.025, 0.14, 5, 0, 0, -0.3)
    for nm, x, y in (('fl', -0.08, -0.22), ('fr', 0.08, -0.22), ('bl', -0.08, 0.2), ('br', 0.08, 0.2)):
        b.part('fz_fuchs_leg_' + nm, leg, x, y, 0.37)
    return b


def schneehuhn():
    b = Builder('fz_schneehuhn')
    b.ico('furWhite', 0.12, 0, 0, 0.13, sx=0.85, sy=1.3, sz=0.85, sub=1)
    b.ico('furWhite', 0.075, 0, -0.13, 0.22, sub=1)
    b.ico('ink', 0.02, 0, -0.2, 0.23, sub=1)
    b.ico('roofRed', 0.022, 0, -0.14, 0.29, sx=1.6, sz=0.5, sub=1)   # roter Augenkamm
    b.box('ink', 0.08, 0.1, 0.02, 0, 0.17, 0.12, rx=-0.3, bev=0)
    for sx, nm in ((-1, 'l'), (1, 'r')):
        def wing(s, sx=sx):
            s.box('furWhite', 0.2, 0.13, 0.02, sx * 0.1, 0, 0, bev=0)
        b.part('fz_schneehuhn_wing_' + nm, wing, sx * 0.07, 0, 0.16)
    return b


def adler():
    b = Builder('fz_adler')
    b.ico('eagle', 0.16, 0, 0, 0, sx=0.85, sy=1.8, sz=0.75, sub=1)
    b.ico('hawk', 0.11, 0, -0.27, 0.05, sub=1)
    b.cyl('gold', 0.04, 0.0, 0.1, 4, 0, -0.38, 0.03, rx=math.pi / 2 + 0.4)
    b.box('eagle', 0.22, 0.26, 0.03, 0, 0.32, 0, bev=0)
    for sx, nm in ((-1, 'l'), (1, 'r')):
        def wing(s, sx=sx):
            s.box('eagle', 0.55, 0.3, 0.03, sx * 0.28, 0, 0, bev=0)
            s.box('hawk', 0.42, 0.2, 0.025, sx * 0.72, 0.04, 0, rz=sx * -0.12, bev=0)
            for k in range(4):   # Schwungfedern
                s.box('furDark', 0.22, 0.05, 0.02, sx * 1.0, -0.05 + k * 0.06, 0, rz=sx * (0.15 - k * 0.12), bev=0)
        b.part('fz_adler_wing_' + nm, wing, sx * 0.1, -0.02, 0.02)
    return b


def steinbock():
    b = Builder('fz_steinbock')
    b.ico('ibex', 0.42, 0, 0, 0.95, sx=0.6, sy=1.2, sz=0.6, sub=1)
    b.ico('cream', 0.3, 0, 0.05, 0.78, sx=0.6, sy=1.3, sz=0.4, sub=1)

    def head(s):
        s.cyl('ibex', 0.13, 0.16, 0.45, 7, 0, -0.08, 0.2, rx=-0.5)
        s.ico('ibex', 0.17, 0, -0.27, 0.48, sx=0.75, sy=1.25, sz=0.8, sub=1)
        s.ico('furDark', 0.06, 0, -0.47, 0.42, sub=1)
        s.ico('furDark', 0.05, 0, -0.38, 0.28, sz=1.6, sub=1)   # Bart
        for sx in (-1, 1):
            # große, nach hinten geschwungene Hörner mit Wülsten
            pts = [(sx * 0.06, -0.24, 0.6), (sx * 0.1, -0.16, 0.86), (sx * 0.14, 0.02, 1.04), (sx * 0.17, 0.26, 1.06), (sx * 0.18, 0.44, 0.88), (sx * 0.17, 0.48, 0.7)]
            chain(s, 'woodWeathered', pts, 0.075, 0.025, 6)
            for t in pts[1:4]:
                s.ico('deadWood', 0.07, *t, sx=1.0, sy=0.5, sz=1.0, sub=1)
            s.ico('ink', 0.03, sx * 0.1, -0.36, 0.53, sub=1)
            s.ico('ibex', 0.06, sx * 0.15, -0.18, 0.6, sx=0.4, sy=0.8, sz=0.4, sub=1)
    b.part('fz_steinbock_head', head, 0, -0.45, 1.1)

    def leg(s):
        s.cyl('ibex', 0.08, 0.05, 0.45, 6, 0, 0, -0.22)
        s.cyl('furDark', 0.05, 0.04, 0.38, 5, 0, 0, -0.62)
        s.ico('ink', 0.05, 0, 0, -0.82, sz=0.6, sub=1)
    for nm, x, y in (('fl', -0.14, -0.38), ('fr', 0.14, -0.38), ('bl', -0.14, 0.36), ('br', 0.14, 0.36)):
        b.part('fz_steinbock_leg_' + nm, leg, x, y, 0.85)
    return b


def murmeltier():
    b = Builder('fz_murmeltier')
    b.ico('marmot', 0.17, 0, 0, 0.22, sx=0.9, sy=0.9, sz=1.35, sub=1)
    b.ico('cream', 0.12, 0, -0.08, 0.2, sx=0.8, sy=0.6, sz=1.2, sub=1)
    b.ico('marmot', 0.12, 0, -0.03, 0.5, sub=1)
    b.ico('cream', 0.06, 0, -0.13, 0.46, sub=1)
    for sx in (-1, 1):
        b.ico('ink', 0.02, sx * 0.05, -0.12, 0.53, sub=1)
        b.ico('marmot', 0.035, sx * 0.08, -0.02, 0.6, sub=1)
        b.ico('marmot', 0.04, sx * 0.08, -0.1, 0.32, sz=1.4, sub=1)   # Vorderpfoten
    b.ico('furDark', 0.05, 0, 0.17, 0.08, sy=1.6, sub=1)
    return b


def fisch():
    b = Builder('fz_fisch')
    b.ico('dove', 0.08, 0, 0, 0, sx=0.5, sy=1.8, sz=0.7, sub=1)
    b.box('dove', 0.02, 0.12, 0.1, 0, 0.15, 0, bev=0)
    return b


FLORA = [
    lambda: tanne('fz_tanne_1', 7.0, 6, 1.0, 61),
    lambda: tanne('fz_tanne_2', 9.0, 7, 0.85, 63, lean=0.15),
    lambda: tanne('fz_tanne_3', 5.2, 5, 1.15, 65),
    lambda: tanne('fz_tanne_jung', 1.9, 3, 0.45, 67),
    tanne_tot, stamm, stumpf,
    lambda: fels('fz_fels_1', 71, 1.0), lambda: fels('fz_fels_2', 73, 1.6), lambda: fels('fz_fels_3', 77, 0.65),
    busch, wehe, gras, eisbrocken, zaun, wegkreuz, steg, eisrand,
]
PLACES = [lambda: huette('fz_almhuette', 6.0, 4.6, 81, True), lambda: huette('fz_jagdhuette', 4.2, 3.6, 83, False),
          heustadel, wasserfall]
LIFE = [hase, fuchs, schneehuhn, adler, steinbock, murmeltier, fisch]


def export(roots, path):
    bpy.ops.object.select_all(action='DESELECT')
    for r in roots:
        for o in [r, *r.children_recursive]:
            o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True)
    print('exportiert', path)


def preview(roots, path, cols=7, dx=7.0, dy=8.0, ortho=50):
    for i, r in enumerate(roots):
        r.location = ((i % cols) * dx, (i // cols) * dy, 0)
    scene = bpy.context.scene
    bpy.ops.mesh.primitive_plane_add(size=300, location=(20, 10, 0))
    bpy.context.active_object.data.materials.append(material('snow'))
    sun = bpy.data.lights.new('sun', 'SUN'); sun.color = (1.0, 0.93, 0.85); sun.energy = 3.5
    so = bpy.data.objects.new('sun', sun); scene.collection.objects.link(so)
    so.rotation_euler = (math.radians(58), 0, math.radians(-40))
    world = bpy.data.worlds.new('w'); scene.world = world; world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (*hex_rgb(0xb8c8dc), 1)
    world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.9
    cx = (cols - 1) * dx / 2; cy = ((len(roots) - 1) // cols) * dy / 2
    cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = ortho
    co = bpy.data.objects.new('cam', cam); scene.collection.objects.link(co)
    co.location = (cx, cy - 34, 32)
    co.rotation_euler = (Vector((cx, cy, 2)) - co.location).to_track_quat('-Z', 'Y').to_euler()
    scene.camera = co
    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x, scene.render.resolution_y = 1800, 1100
    scene.view_settings.view_transform = 'Standard'
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print('Vorschau', path)


if __name__ == '__main__':
    clear()
    roots = [fn().finish() for fn in FLORA + PLACES]
    export(roots, os.path.join(OUT, 'frostzinnen.glb'))
    if len(sys.argv) > 1:
        preview(roots, sys.argv[1].replace('.png', '_orte.png'))
    clear()
    export([runensaeule().finish()], os.path.join(OUT, 'runensaeule.glb'))
    clear()
    life = [fn().finish() for fn in LIFE]
    export(life, os.path.join(OUT, 'frostlife.glb'))
    if len(sys.argv) > 1:
        clear()
        roots = [runensaeule().finish()] + [fn().finish() for fn in LIFE]
        for r in roots[1:]:
            r.scale = (2.5, 2.5, 2.5) if r.name in ('fz_hase', 'fz_schneehuhn', 'fz_murmeltier', 'fz_fisch', 'fz_fuchs') else (1.5, 1.5, 1.5)
        preview(roots, sys.argv[1].replace('.png', '_tiere.png'), cols=4, dx=5.0, dy=5.0, ortho=24)
