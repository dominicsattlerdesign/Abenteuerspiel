"""
Frostzinnen (Gebiet 3), zweiter Teil: die Orte von Pass, Gletscher, Bergsee und Gipfel plus Kleinzeug.

Ausgabe: assets/models/frostorte.glb  (jedes Teil ein eigenes Objekt)
  Stimmungsorte (placeLandmarks, src/data/frostzinnen.js → FROST_LANDMARKS):
    fz_bergposten      Bergposten: Steinmauer mit Tor (Westen), Wachhaus, Wachturm mit Fahne, Feuerschale im Hof,
                       Laternen, Stand von Gunnar (Felle, Teekessel); fx_npc_hedda / fx_npc_gunnar = Plätze der Leute
    fz_seilbahn        alte Seilbahnstation: Bühne mit Dach, Seilrad, Gondel, Seile hinaus zum Berg (−X)
    fz_haengebruecke   Hängebrücke (9 m entlang −Y, Brett-Ebene auf Höhe 0, hängt in der Mitte 0,35 m durch)
    fz_stollen         Bergwerksstollen: Felswand, Holzrahmen, dunkle Öffnung, Schienen, Lore mit Erz und Eiskristallen
    fz_eishoehle       Eishöhle: Eis- und Felshügel mit Bogen-Öffnung, Eiszapfen, leuchtende Kristalle, Runenstein-Sockel
    fz_kristallhoehle  große Höhle mit violett-blauen Kristallen (Linus’ Fundort)
    fz_eisfischer      Eisfischer-Lager: Zelt aus Fell, Feuerschale, Eislöcher mit Hockern und Angeln, Fischgestell
    fz_tor             zugefrorenes Tempeltor: zwei Runenpfeiler, Bogen, Eiswand (Teil „icewall“, öffnet sich in Schritt 7),
                       3 Runenstein-Fassungen (fx_socket_1..3)
    fz_tempel          Gletschertempel um die Boss-Arena (Radius 15 frei): Rückfassade mit Portal + Eiswand („eiswand“),
                       gebrochene Säulen im Ring, Treppe im Süden, Gebetsfahnen, Eis auf dem dunklen Stein
  Kleinzeug (instanziert, FrostDetail):
    fz_mauer           Trockenmauer (3 m) mit Schneerücken, fz_steinmann  Steinmann,
    fz_gebetsfahnen    zwei Masten mit Fahnenleine (6 m), fz_eiszacke  Eiszacken (Séracs),
    fz_kristall        leuchtende Eiskristall-Gruppe, fz_eisblock  großer blauer Eisblock,
    fz_laterne         Laterne am Pfahl (fx_fire), fz_feuerschale  Feuerschale (fx_fire), fz_lore  Lore auf Schienenstück,
    fz_wegweiser       Wegweiser mit Schnee, fz_fass_eis  vereistes Fass

Kollision: Empties „col_…“ (Rechteck, Skalierung = halbe Größe). Vorne = Blender −Y (im Spiel +Z).
Aufruf:  python blender/build_frostorte.py [vorschau.png]
"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from kit import *
from build_village import clear, OUT
from build_forestlife import seg, chain
from build_frostzinnen import snow_cap, rock, icicles, export, preview

TAU = math.tau


def flame_bowl(b, x, y, z=0.0, s=1.0, name='fx_fire'):
    """Feuerschale aus Eisen auf drei Beinen, mit Glut (glowEmber) und Feuer-Markierung"""
    for k in range(3):
        a = k / 3 * TAU
        seg(b, 'iron', (x + math.cos(a) * 0.42 * s, y + math.sin(a) * 0.42 * s, z), (x + math.cos(a) * 0.2 * s, y + math.sin(a) * 0.2 * s, z + 0.7 * s), 0.04 * s, 0.035 * s, 5)
    b.cyl('iron', 0.28 * s, 0.5 * s, 0.26 * s, 10, x, y, z + 0.82 * s, bev=0.02)
    b.cyl('glowEmber', 0.42 * s, 0.42 * s, 0.05 * s, 10, x, y, z + 0.93 * s)
    for k in range(4):
        a = k * 1.7
        b.cyl('woodAlpineDark', 0.05 * s, 0.05 * s, 0.6 * s, 5, x + math.cos(a) * 0.12 * s, y + math.sin(a) * 0.12 * s, z + 1.0 * s, rx=0.9, rz=a)
    b.empty(name, x, y, z + 1.15 * s)


def lantern_post(b, x, y, h=1.9, name='fx_lamp'):
    b.cyl('woodAlpineDark', 0.07, 0.08, h, 6, x, y, h / 2)
    b.box('woodAlpineDark', 0.5, 0.06, 0.06, x + 0.22, y, h - 0.05, bev=0.01)
    b.box('iron', 0.2, 0.2, 0.05, x + 0.42, y, h - 0.2, bev=0.01)
    b.box('glowWindow', 0.16, 0.16, 0.22, x + 0.42, y, h - 0.35, bev=0.01)
    b.cyl('iron', 0.0, 0.15, 0.12, 4, x + 0.42, y, h - 0.17, rz=math.pi / 4)
    snow_cap(b, x + 0.42, y, h - 0.1, 0.12, 0.05)
    b.empty(name, x + 0.42, y, h - 0.35)


def stone_wall(b, x0, y0, x1, y1, h, rnd, th=0.7, mat='rockCold'):
    """Trockenmauer aus Bruchsteinen zwischen zwei Punkten, mit Schneerücken"""
    L = math.hypot(x1 - x0, y1 - y0)
    a = math.atan2(y1 - y0, x1 - x0)
    n = max(2, int(L / 0.62))
    rows = max(1, int(h / 0.36))
    for r_ in range(rows):
        off = (r_ % 2) * 0.5
        for i in range(n):
            t = (i + off + 0.5) / n
            if t > 1:
                continue
            x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            b.box(mat if (i + r_) % 3 else 'rockColdDark', L / n * rnd.uniform(0.88, 1.0), th * rnd.uniform(0.85, 1.0), 0.36 * rnd.uniform(0.85, 1.05),
                  x, y, 0.18 + r_ * 0.36, rz=a + rnd.uniform(-0.06, 0.06), bev=0.06)
    b.box('snow', L, th * 0.95, 0.16, (x0 + x1) / 2, (y0 + y1) / 2, rows * 0.36 + 0.04, rz=a, bev=0.07)


def tiled_roof(b, W, D, zt, rh, over=0.5, snowy=True, mat='shingle'):
    """Satteldach (First entlang x) mit Schneedecke"""
    ang = math.atan2(rh, D / 2)
    L = math.hypot(D / 2, rh) + over
    for sy in (-1, 1):
        cy, cz = sy * (D / 4 + over * 0.4), zt + rh / 2 - 0.14
        b.box(mat, W + 0.8, L, 0.12, 0, cy, cz, rx=-sy * ang, bev=0.03)
        if snowy:
            b.box('snow', W + 0.7, L - 0.45, 0.24, 0, cy - sy * 0.2 * math.cos(ang), cz + 0.18 + 0.2 * math.sin(ang), rx=-sy * ang, bev=0.1)
    if snowy:
        snow_cap(b, 0, 0, zt + rh + 0.03, 0.4, 0.18, sx=W * 1.1, sy=0.7)


def flag(b, x, y, z, mat, w=0.3, h=0.4, rz=0.0):
    b.box(mat, w, 0.02, h, x, y, z - h / 2, rz=rz, bev=0)


# --- Bergposten ----------------------------------------------------------------------
def bergposten():
    """Wehrhafter Bergposten (Ø ≈ 20 m). Tor nach Westen (−X), dort führt der Nebenweg vom Hauptweg her."""
    b = Builder('fz_bergposten')
    rnd = random.Random(101)
    R = 9.0
    # Ringmauer aus 10 Stücken, Lücke im Westen für das Tor
    n = 12
    for i in range(n):
        a0, a1 = i / n * TAU, (i + 1) / n * TAU
        mid = (a0 + a1) / 2
        if abs(math.atan2(math.sin(mid), math.cos(mid)) - math.pi) < 0.3 or abs(math.atan2(math.sin(mid), math.cos(mid)) + math.pi) < 0.3:
            continue
        x0, y0, x1, y1 = math.cos(a0) * R, math.sin(a0) * R, math.cos(a1) * R, math.sin(a1) * R
        stone_wall(b, x0, y0, x1, y1, 1.9, rnd, th=0.8)
        collider(b, f'col_mauer_{i}', (x0 + x1) / 2, (y0 + y1) / 2, 1.0, 1.0)
        collider(b, f'col_mauer_{i}b', x0 * 0.75 + x1 * 0.25, y0 * 0.75 + y1 * 0.25, 1.0, 1.0)
        collider(b, f'col_mauer_{i}c', x0 * 0.25 + x1 * 0.75, y0 * 0.25 + y1 * 0.75, 1.0, 1.0)
    # Torbogen (Holz) im Westen
    for sy in (-1, 1):
        b.box('rockColdDark', 1.0, 1.0, 3.0, -R, sy * 1.85, 1.5, bev=0.08)
        snow_cap(b, -R, sy * 1.85, 3.05, 0.6, 0.18)
        b.box('woodAlpineDark', 0.25, 0.25, 0.2, -R + 0.55, sy * 1.85, 2.5, bev=0.02)
    b.box('woodAlpineDark', 0.4, 4.6, 0.4, -R, 0, 3.2, bev=0.04)
    b.box('snow', 0.5, 4.5, 0.12, -R, 0, 3.46, bev=0.05)
    b.box('woodAlpine', 0.1, 2.0, 0.6, -R - 0.25, 0, 2.6, bev=0.02)          # Schild über dem Tor
    b.box('runeFrost', 0.05, 1.2, 0.12, -R - 0.32, 0, 2.62, bev=0)
    b.push(-R - 0.25, 0, 0, rz=math.pi / 2)
    icicles(b, -1.9, 1.9, 0, 3.0, rnd, L=(0.15, 0.45))
    b.pop()
    # Wachhaus im Osten (zweistöckig: Steinsockel, Holz oben)
    b.push(4.2, 0.6, 0)
    W, D = 5.4, 4.2
    b.box('rockCold', W + 0.3, D + 0.3, 2.2, 0, 0, 1.1, bev=0.08)
    for i in range(6):
        z = 2.35 + i * 0.26
        mat = 'woodAlpine' if i % 2 else 'woodAlpineDark'
        for sy in (-1, 1):
            b.box(mat, W + (0.25 if i % 2 else 0.05), 0.24, 0.25, 0, sy * D / 2, z, bev=0.05)
        for sx in (-1, 1):
            b.box(mat, 0.24, D + (0.05 if i % 2 else 0.25), 0.25, sx * W / 2, 0, z, bev=0.05)
    zt = 2.2 + 6 * 0.26
    rh = 1.5
    for sx in (-1, 1):
        b.hull('woodAlpineDark', [(sx * W / 2, -D / 2, zt), (sx * W / 2, D / 2, zt), (sx * W / 2, 0, zt + rh),
                                   (sx * (W / 2 - 0.2), -D / 2, zt), (sx * (W / 2 - 0.2), D / 2, zt), (sx * (W / 2 - 0.2), 0, zt + rh)])
    tiled_roof(b, W, D, zt, rh)
    icicles(b, -W / 2 - 0.4, W / 2 + 0.4, -(D / 2 + 0.65), zt - 0.3, rnd, L=(0.2, 0.6))
    # Tür und Fenster zur Hofseite (−X)
    b.box('woodAlpineDark', 0.12, 1.0, 1.9, -W / 2 - 0.16, 0.4, 0.95, bev=0.03)
    b.box('iron', 0.05, 0.1, 0.1, -W / 2 - 0.24, 0.75, 0.95, bev=0)
    for (u, z) in ((-1.3, 1.4), (1.3, 3.0), (-1.0, 3.0)):
        b.box('woodAlpineDark', 0.12, 0.8, 0.7, -W / 2 - 0.12, u, z, bev=0.02)
        b.box('glowWindow', 0.06, 0.6, 0.5, -W / 2 - 0.17, u, z, bev=0)
        b.empty('fx_window', -W / 2 - 0.5, u, z)
    for u in (-1.2, 1.2):   # Fenster nach Süden (zur Kamera)
        b.box('woodAlpineDark', 0.8, 0.12, 0.7, u, -D / 2 - 0.12, 3.0, bev=0.02)
        b.box('glowWindow', 0.6, 0.06, 0.5, u, -D / 2 - 0.17, 3.0, bev=0)
        b.empty('fx_window', u, -D / 2 - 0.5, 3.0)
    b.box('rockCold', 0.6, 0.6, 2.5, W * 0.25, D * 0.2, zt + 1.0, bev=0.04)
    snow_cap(b, W * 0.25, D * 0.2, zt + 2.28, 0.36, 0.14)
    b.empty('fx_smoke', W * 0.25, D * 0.2, zt + 2.4)
    collider(b, 'col_wachhaus', 0, 0, W / 2 + 0.2, D / 2 + 0.2)
    b.pop()
    # Wachturm im Nordwesten
    tx, ty = -4.6, 5.0
    for sx in (-1, 1):
        for sy in (-1, 1):
            seg(b, 'woodAlpineDark', (tx + sx * 1.0, ty + sy * 1.0, 0), (tx + sx * 0.75, ty + sy * 0.75, 5.0), 0.12, 0.1, 6)
    for z in (1.6, 3.2):
        for sx in (-1, 1):
            seg(b, 'woodAlpine', (tx + sx * 0.92, ty - 0.92, z - 0.8), (tx + sx * 0.82, ty + 0.85, z + 0.6), 0.05, 0.05, 5)
    b.box('woodAlpine', 2.3, 2.3, 0.16, tx, ty, 5.0, bev=0.03)
    for sx in (-1, 1):
        b.box('woodAlpineDark', 0.1, 2.3, 0.8, tx + sx * 1.1, ty, 5.45, bev=0.02)
        b.box('woodAlpineDark', 2.3, 0.1, 0.8, tx, ty + sx * 1.1, 5.45, bev=0.02)
    b.hull('shingle', [(tx - 1.5, ty - 1.5, 6.3), (tx + 1.5, ty - 1.5, 6.3), (tx + 1.5, ty + 1.5, 6.3), (tx - 1.5, ty + 1.5, 6.3), (tx, ty, 7.6)])
    b.hull('snow', [(tx - 1.35, ty - 1.35, 6.5), (tx + 1.35, ty - 1.35, 6.5), (tx + 1.35, ty + 1.35, 6.5), (tx - 1.35, ty + 1.35, 6.5), (tx, ty, 7.7)])
    for sx in (-1, 1):
        for sy in (-1, 1):
            b.cyl('woodAlpineDark', 0.06, 0.06, 1.0, 5, tx + sx * 1.05, ty + sy * 1.05, 5.8)
    b.cyl('woodAlpineDark', 0.04, 0.04, 1.6, 5, tx, ty, 8.3)
    b.box('roofBlue', 0.8, 0.03, 0.5, tx + 0.42, ty, 8.75, bev=0)     # Fahne des Postens
    b.box('runeFrost', 0.3, 0.04, 0.1, tx + 0.45, ty, 8.75, bev=0)
    collider(b, 'col_turm', tx, ty, 1.2, 1.2)
    # Hof: Feuerschale, Bänke, Laternen, Brennholz
    flame_bowl(b, -1.4, -1.6, 0.0, 1.2)
    for k, (bx, by, a) in enumerate(((-3.3, -1.4, 0.2), (-1.1, -4.0, 1.5), (0.6, -1.0, -0.6))):
        b.push(bx, by, 0, rz=a)
        b.box('woodAlpine', 1.6, 0.4, 0.1, 0, 0, 0.45, bev=0.02)
        for x in (-0.6, 0.6):
            b.box('woodAlpineDark', 0.12, 0.35, 0.42, x, 0, 0.21, bev=0.01)
        b.box('snow', 1.4, 0.32, 0.05, 0, 0.0, 0.52, bev=0.02)
        b.pop()
    lantern_post(b, -R + 1.0, 2.6)
    lantern_post(b, -R + 1.0, -2.6)
    # Stand von Gunnar (Süden): Tisch mit Fellen, Teekessel, Vordach
    gx, gy = 0.8, -6.0
    for sx in (-1, 1):
        b.cyl('woodAlpineDark', 0.07, 0.08, 2.3, 6, gx + sx * 1.4, gy - 0.6, 1.15)
        b.cyl('woodAlpineDark', 0.07, 0.08, 2.6, 6, gx + sx * 1.4, gy + 0.6, 1.3)
    b.box('roofRed', 3.4, 1.8, 0.08, gx, gy, 2.48, rx=-0.16, bev=0.02)
    b.box('snow', 3.3, 1.7, 0.14, gx, gy, 2.6, rx=-0.16, bev=0.06)
    b.box('woodAlpine', 2.6, 0.8, 0.1, gx, gy - 0.2, 0.9, bev=0.02)
    b.box('woodAlpineDark', 2.5, 0.7, 0.8, gx, gy - 0.15, 0.45, bev=0.02)
    for k, m in enumerate(('furWhite', 'foxRed', 'furLight', 'furDark')):
        b.box(m, 0.55, 0.62, 0.08, gx - 0.95 + k * 0.62, gy - 0.2, 0.99 + (k % 2) * 0.03, rz=rnd.uniform(-0.3, 0.3), bev=0.03)
    b.cyl('iron', 0.2, 0.17, 0.26, 8, gx + 1.6, gy - 0.6, 0.6)
    b.cyl('glowEmber', 0.16, 0.16, 0.04, 8, gx + 1.6, gy - 0.6, 0.32)
    b.empty('fx_smoke_tee', gx + 1.6, gy - 0.6, 0.85)
    b.empty('fx_npc_gunnar', gx, gy + 0.5, 0)
    b.empty('fx_npc_hedda', -2.6, 0.6, 0)
    collider(b, 'col_stand', gx, gy, 1.5, 0.6)
    # Vorräte: Kisten, Fässer, Brennholz
    for k in range(3):
        crate(b, 6.0 + k * 0.1, -3.6 + k * 0.75, 0, 0.62, rz=rnd.uniform(-0.3, 0.3))
        snow_cap(b, 6.0 + k * 0.1, -3.6 + k * 0.75, 0.66, 0.3, 0.08)
    barrel(b, 5.0, -5.0, 0, 0.9)
    snow_cap(b, 5.0, -5.0, 0.95, 0.32, 0.1)
    collider(b, 'col_vorrat', 5.8, -3.4, 1.1, 1.6)
    for k in range(5):
        a = k * 1.25 + 0.4
        snow_cap(b, math.cos(a) * (R - 1.0), math.sin(a) * (R - 1.0), 0.05, rnd.uniform(0.7, 1.1), 0.3, mat='snowShade')
    return b


# --- Seilbahn -------------------------------------------------------------------------
def seilbahn():
    """Alte Seilbahnstation: Holzbühne mit Dach und Seilrad; die Seile laufen nach −X den Berg hinauf"""
    b = Builder('fz_seilbahn')
    rnd = random.Random(103)
    # Steinsockel und Bühne
    b.box('rockCold', 5.0, 3.8, 1.0, 0, 0, 0.5, bev=0.08)
    b.box('woodAlpine', 5.2, 4.0, 0.14, 0, 0, 1.07, bev=0.03)
    for k in range(4):   # Treppe zur Bühne (+X, zum Weg)
        b.box('woodAlpineDark', 0.45, 1.4, 0.2, 2.8 + k * 0.42, -0.6, 0.95 - k * 0.25, bev=0.02)
    # Pfosten + Dach
    for sx in (-2.2, 2.2):
        for sy in (-1.7, 1.7):
            b.cyl('woodAlpineDark', 0.12, 0.13, 3.2, 6, sx, sy, 2.7)
    tiled_roof(b, 4.8, 3.8, 4.3, 1.2, over=0.45)
    icicles(b, -2.8, 2.8, -2.4, 4.0, rnd, L=(0.2, 0.55))
    # Seilrad (liegend) und Antrieb
    b.cyl('iron', 1.3, 1.3, 0.16, 16, -1.0, 0, 3.6, bev=0.02)
    b.cyl('woodAlpineDark', 1.05, 1.05, 0.18, 16, -1.0, 0, 3.6)
    b.cyl('iron', 0.18, 0.18, 0.9, 8, -1.0, 0, 3.2)
    b.box('iron', 0.9, 0.7, 0.9, 1.1, 0.6, 1.6, bev=0.04)
    b.cyl('iron', 0.35, 0.35, 0.12, 10, 1.1, 0.24, 1.9, rx=math.pi / 2)
    # Seile: vom Rad schräg hinauf nach −X (aus dem Spielfeld zum Berg)
    for sy in (-1.25, 1.25):
        seg(b, 'iron', (-1.0, sy, 3.6), (-24.0, sy * 1.1, 13.0), 0.03, 0.03, 4)
    # Mast draußen
    for sy in (-1, 1):
        seg(b, 'woodAlpineDark', (-11.0, sy * 1.6, 0), (-11.0, sy * 1.3, 8.2), 0.16, 0.12, 6)
    b.box('woodAlpineDark', 0.3, 3.4, 0.3, -11.0, 0, 8.2, bev=0.03)
    snow_cap(b, -11.0, 0, 8.4, 0.3, 0.1, sy=5)
    # Gondel an der Station
    b.push(-0.4, -1.25, 0)
    seg(b, 'iron', (0, 0, 3.6), (0, 0, 2.6), 0.04, 0.04, 5)
    b.box('roofRed', 1.4, 1.0, 1.1, 0, 0, 1.95, bev=0.08)
    b.box('glowWindow', 1.0, 1.02, 0.35, 0, 0, 2.1, bev=0)
    b.box('snow', 1.3, 0.9, 0.1, 0, 0, 2.55, bev=0.04)
    b.pop()
    # Gondel unterwegs im Seil
    b.push(-17.0, 1.35, 0)
    seg(b, 'iron', (0, 0, 10.6), (0, 0, 9.7), 0.04, 0.04, 5)
    b.box('roofRed', 1.3, 0.9, 1.0, 0, 0, 9.1, bev=0.08)
    b.box('snow', 1.2, 0.8, 0.1, 0, 0, 9.65, bev=0.04)
    b.pop()
    b.box('snow', 4.8, 3.6, 0.06, 0.2, 0.3, 1.16, bev=0.03)
    lantern_post(b, 2.4, -2.4)
    collider(b, 'col_station', 0, 0, 2.6, 2.0)
    return b


# --- Hängebrücke ------------------------------------------------------------------------
BRIDGE_L, BRIDGE_SAG = 10.0, 0.35


def haengebruecke():
    """Hängebrücke entlang −Y (im Spiel +z). Brett-Ebene an den Enden auf Höhe 0, in der Mitte −0,35 m."""
    b = Builder('fz_haengebruecke')
    rnd = random.Random(105)
    L, sag = BRIDGE_L, BRIDGE_SAG
    deck = lambda y: -sag * (1 - (2 * y / L) ** 2)
    n = 24
    for i in range(n):
        y = -L / 2 + (i + 0.5) * L / n
        b.box('woodWeathered' if i % 3 else 'woodAlpine', 1.6, L / n * 0.82, 0.08, rnd.uniform(-0.03, 0.03), y, deck(y) - 0.04,
              rz=rnd.uniform(-0.03, 0.03), rx=math.atan(4 * sag * 2 * y / L ** 2 * 1.0), bev=0.012)
        if i % 4 == 1:
            b.box('snow', 0.5, L / n * 0.6, 0.04, rnd.uniform(-0.5, 0.5), y, deck(y) + 0.01, bev=0.015)
    # Tragseile unten und Handläufe (Seil-Kette), senkrechte Hänger
    for sx in (-0.85, 0.85):
        pts = [(sx, -L / 2 + k * L / 10, deck(-L / 2 + k * L / 10) - 0.1) for k in range(11)]
        chain(b, 'hemp', pts, 0.035, 0.035, 4, knots=False)
        hand = lambda y: 1.05 - sag * 0.6 * (1 - (2 * y / L) ** 2)
        pts = [(sx * 1.05, -L / 2 + k * L / 10, hand(-L / 2 + k * L / 10)) for k in range(11)]
        chain(b, 'hemp', pts, 0.04, 0.04, 4, knots=False)
        for k in range(1, 10):
            y = -L / 2 + k * L / 10
            seg(b, 'hemp', (sx, y, deck(y) - 0.08), (sx * 1.05, y, hand(y)), 0.018, 0.018, 3)
    # Pfosten an beiden Enden mit Schneehauben
    for sy in (-1, 1):
        for sx in (-1, 1):
            b.cyl('woodAlpineDark', 0.13, 0.15, 1.9, 6, sx * 1.05, sy * (L / 2 + 0.2), 0.55)
            snow_cap(b, sx * 1.05, sy * (L / 2 + 0.2), 1.52, 0.17, 0.08)
            rock(b, sx * 1.35, sy * (L / 2 + 0.35), 0.1, 0.35, rnd, flat=0.6)
        b.box('woodAlpine', 2.2, 0.3, 0.12, 0, sy * (L / 2 + 0.2), -0.02, bev=0.02)
    return b


# --- Stollen ----------------------------------------------------------------------------
def lore(b, x, y, z=0.0, rz=0.0, full=True):
    b.push(x, y, z, rz=rz)
    for sx in (-0.42, 0.42):
        for sy in (-0.42, 0.42):
            b.cyl('iron', 0.16, 0.16, 0.08, 8, sx * 1.0, sy, 0.16, rx=math.pi / 2)
    b.hull('woodAlpineDark', [(-0.7, -0.45, 0.25), (0.7, -0.45, 0.25), (0.7, 0.45, 0.25), (-0.7, 0.45, 0.25),
                               (-0.85, -0.55, 0.95), (0.85, -0.55, 0.95), (0.85, 0.55, 0.95), (-0.85, 0.55, 0.95)])
    for z_ in (0.42, 0.82):
        b.box('iron', 1.75, 1.15, 0.06, 0, 0, z_, bev=0.01)
    if full:
        for k in range(6):
            b.ico('rockColdDark' if k % 2 else 'rockCold', 0.22, -0.4 + (k % 3) * 0.4, -0.18 + (k // 3) * 0.36, 1.0, sub=0)
        b.ico('glowCrystalIce', 0.14, 0.1, 0.05, 1.18, sz=1.8, sub=0)
        snow_cap(b, 0, 0, 1.12, 0.6, 0.1, sy=0.8)
    b.pop()


def rails(b, x0, y0, x1, y1):
    L = math.hypot(x1 - x0, y1 - y0)
    a = math.atan2(y1 - y0, x1 - x0)
    n = max(2, int(L / 0.6))
    for i in range(n):
        t = (i + 0.5) / n
        b.box('woodAlpineDark', 0.18, 1.3, 0.08, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 0.04, rz=a, bev=0.01)
    for s in (-0.42, 0.42):
        ox, oy = -math.sin(a) * s, math.cos(a) * s
        b.box('iron', L, 0.06, 0.08, (x0 + x1) / 2 + ox, (y0 + y1) / 2 + oy, 0.12, rz=a, bev=0)


def stollen():
    """Bergwerksstollen in einer Felswand (Wand entlang x, hinten +Y), Öffnung nach −Y"""
    b = Builder('fz_stollen')
    rnd = random.Random(107)
    for i in range(12):
        x = -6.5 + i * 1.18 + rnd.uniform(-0.2, 0.2)
        h = rnd.uniform(3.8, 5.5) - abs(x) * 0.15
        if abs(x) < 1.5:
            h = 5.2
        for k in range(3):
            b.box('rockCold' if (i + k) % 2 else 'rockColdDark', rnd.uniform(1.3, 1.7), rnd.uniform(1.8, 2.6), h / 3 + 0.3,
                  x, 1.2 + rnd.uniform(-0.3, 0.3) + k * 0.2, k * h / 3 + h / 6, rz=rnd.uniform(-0.2, 0.2), bev=0.12)
        snow_cap(b, x, 1.6, h + 0.1, 0.9, 0.32, sy=1.4)
    # dunkle Öffnung und Holzrahmen
    b.box('night', 2.0, 0.2, 2.5, 0, -0.05, 1.25, bev=0)
    for sx in (-1.15, 1.15):
        b.box('woodAlpineDark', 0.28, 0.32, 2.7, sx, -0.25, 1.35, bev=0.03)
    b.box('woodAlpineDark', 2.8, 0.36, 0.32, 0, -0.25, 2.8, bev=0.03)
    b.box('snow', 2.7, 0.4, 0.12, 0, -0.28, 3.0, bev=0.05)
    icicles(b, -1.3, 1.3, -0.45, 2.62, rnd, L=(0.15, 0.45))
    b.box('woodAlpine', 1.2, 0.08, 0.4, 0, -0.48, 3.3, bev=0.02)          # Schild
    b.box('iron', 0.5, 0.04, 0.12, 0, -0.53, 3.3, bev=0)
    rails(b, 0, 0.0, 0, -4.6)
    lore(b, 0.0, -2.6, 0.0, rz=math.pi / 2)
    lantern_post(b, 1.8, -0.9, h=2.2)
    # Erzhaufen, Werkzeug, Kisten
    for k in range(5):
        b.ico('rockColdDark', rnd.uniform(0.25, 0.4), -2.0 + rnd.uniform(-0.6, 0.6), -1.2 + rnd.uniform(-0.5, 0.4), 0.15, sz=0.7, sub=0)
    b.ico('glowCrystalIce', 0.18, -2.1, -1.1, 0.4, sz=1.7, sub=0)
    seg(b, 'woodAlpine', (-2.9, -0.6, 0.0), (-2.6, -0.4, 1.3), 0.03, 0.03, 4)   # Spitzhacke
    b.box('iron', 0.6, 0.06, 0.08, -2.6, -0.4, 1.3, rz=0.3, bev=0)
    crate(b, 2.6, -1.6, 0, 0.6, rz=0.3)
    snow_cap(b, 2.6, -1.6, 0.64, 0.32, 0.08)
    collider(b, 'col_wand', 0, 1.4, 6.8, 1.4)
    collider(b, 'col_lore', 0, -2.6, 0.55, 0.9)
    return b


# --- Höhlen -----------------------------------------------------------------------------
def crystal_cluster(b, x, y, z, s, rnd, mat='glowCrystalIce', n=5):
    for k in range(n):
        a, t = rnd.uniform(0, TAU), rnd.uniform(0.15, 0.6)
        l = s * rnd.uniform(0.6, 1.3)
        seg(b, mat, (x, y, z), (x + math.cos(a) * math.sin(t) * l, y + math.sin(a) * math.sin(t) * l, z + math.cos(t) * l), 0.11 * s, 0.01, 6)


def cave(name, R, H, seed, crystal_mat='glowCrystalIce', big=False):
    """Höhlenhügel aus Fels und Eis mit Bogen-Öffnung nach −Y"""
    b = Builder(name)
    rnd = random.Random(seed)
    # Hügel: Ring aus Fels/Eisbrocken, hinten höher; vorne eine Öffnung
    for k in range(18):
        a = k / 18 * TAU
        if abs(math.sin(a) + 1) < 0.25:          # Öffnung bei −Y
            continue
        r = R * rnd.uniform(0.75, 0.95)
        x, y = math.cos(a) * r, math.sin(a) * r
        h = H * (0.6 + 0.4 * (math.sin(a) * 0.5 + 0.5)) * rnd.uniform(0.85, 1.1)
        b.ico('rockCold' if k % 3 else 'ice', R * 0.42, x, y, h * 0.4, sx=1.0, sy=1.0, sz=h / (R * 0.42) * 0.6, sub=1, rz=rnd.uniform(0, 6))
    b.ico('rockColdDark', R * 0.8, 0, R * 0.2, H * 0.45, sx=1.0, sy=0.9, sz=H / R * 0.75, sub=1)
    b.ico('ice', R * 0.62, -R * 0.2, R * 0.1, H * 0.62, sx=1.1, sy=0.9, sz=H / R * 0.6, sub=1)
    snow_cap(b, 0, R * 0.25, H * 1.05, R * 0.62, H * 0.22, sy=0.9)
    snow_cap(b, -R * 0.55, R * 0.4, H * 0.75, R * 0.35, H * 0.15)
    # Bogen + dunkle Öffnung
    oy = -R * 0.72
    b.box('night', 2.4, 0.4, 2.4, 0, oy + 0.35, 1.2, bev=0)
    b.ico('holeWater', 1.3, 0, oy + 0.5, 1.2, sx=1.0, sy=0.4, sz=1.0, sub=1)
    for k in range(9):
        a = math.pi * k / 8
        b.ico('ice' if k % 2 else 'iceLight', 0.55, math.cos(a) * 1.55, oy, 0.15 + math.sin(a) * 2.4, sz=1.0, sub=1)
    icicles(b, -1.4, 1.4, oy - 0.1, 2.3, rnd, L=(0.25, 0.8))
    # leuchtende Kristalle am Eingang
    crystal_cluster(b, -1.9, oy - 0.2, 0.0, 1.0 if not big else 1.6, rnd, crystal_mat)
    crystal_cluster(b, 1.8, oy + 0.2, 0.0, 0.8 if not big else 1.3, rnd, crystal_mat)
    if big:
        crystal_cluster(b, -R * 0.6, -R * 0.2, H * 0.6, 1.4, rnd, crystal_mat, n=6)
        crystal_cluster(b, R * 0.5, R * 0.1, H * 0.7, 1.8, rnd, crystal_mat, n=7)
        crystal_cluster(b, 0.3, oy - 1.2, 0.0, 0.7, rnd, crystal_mat, n=4)
    b.empty('fx_ice', 0, oy + 0.6, 1.2)
    b.empty('fx_spot', 0, oy - 1.6, 0)          # Platz vor dem Eingang (Runenstein, Rettung)
    for k in range(4):
        a = -math.pi / 2 + rnd.uniform(-0.9, 0.9)
        b.ico('iceLight', rnd.uniform(0.2, 0.4), math.cos(a) * (R * 0.9 + 1), math.sin(a) * (R * 0.9 + 1), 0.15, sz=1.3, sub=0)
    collider(b, 'col_huegel', 0, R * 0.25, R * 0.9, R * 0.75)
    collider(b, 'col_l', -R * 0.62, -R * 0.45, R * 0.35, R * 0.35)
    collider(b, 'col_r', R * 0.62, -R * 0.45, R * 0.35, R * 0.35)
    return b


def eishoehle():
    b = cave('fz_eishoehle', 5.0, 4.2, 109)
    # Runenstein-Sockel neben dem Eingang (der Stein selbst kommt mit der Quest, Schritt 7)
    b.cyl('templeStone', 0.45, 0.55, 0.5, 6, 2.6, -4.9, 0.25, bev=0.03)
    b.box('glowRuneFrost', 0.5, 0.04, 0.06, 2.6, -5.45, 0.3, bev=0)
    b.empty('fx_runestone', 2.6, -4.9, 0.55)
    return b


def kristallhoehle():
    return cave('fz_kristallhoehle', 6.0, 5.2, 111, crystal_mat='glowCrystalDeep', big=True)


# --- Eisfischer ---------------------------------------------------------------------------
def eisfischer():
    """Eisfischer-Lager: Zelt am Ufer (+X), Eislöcher auf dem See (−X)"""
    b = Builder('fz_eisfischer')
    rnd = random.Random(113)
    # Zelt (Fell über Stangen), offen nach −Y
    tx = 2.6
    for sx in (-1, 1):
        seg(b, 'woodAlpineDark', (tx + sx * 1.3, 1.2, 0), (tx, 1.0, 2.4), 0.05, 0.05, 5)
        seg(b, 'woodAlpineDark', (tx + sx * 1.3, -0.9, 0), (tx, -0.8, 2.4), 0.05, 0.05, 5)
    for sx in (-1, 1):
        b.hull('furLight' if sx < 0 else 'furDark', [(tx + sx * 1.35, 1.25, 0.02), (tx + sx * 1.35, -0.95, 0.02), (tx, -0.85, 2.35), (tx, 1.05, 2.35),
                                                    (tx + sx * 1.22, 1.25, 0.02), (tx + sx * 1.22, -0.95, 0.02)])
    b.hull('snow', [(tx - 1.0, -0.6, 1.0), (tx - 0.1, -0.6, 2.35), (tx - 0.1, 1.0, 2.35), (tx - 1.0, 1.0, 1.0), (tx - 0.6, 0.2, 1.75)])
    b.box('woodAlpine', 1.2, 0.8, 0.12, tx, 0.3, 0.06, bev=0.02)
    flame_bowl(b, tx - 0.2, -2.2, 0.0, 0.8)
    # Fischgestell
    for sx in (-0.7, 0.7):
        b.cyl('woodAlpineDark', 0.04, 0.05, 1.6, 5, tx + 2.0 + sx, -0.4, 0.8)
    b.cyl('woodAlpine', 0.03, 0.03, 1.6, 5, tx + 2.0, -0.4, 1.5, ry=math.pi / 2)
    for k in range(4):
        b.ico('iceDeep', 0.08, tx + 1.5 + k * 0.32, -0.4, 1.3, sx=0.6, sy=0.4, sz=2.2, sub=0)
    # Eislöcher mit Hocker und Angel
    for k, (hx, hy) in enumerate(((-2.4, -1.4), (-3.8, 1.2), (-1.3, 2.0))):
        b.cyl('iceLight', 0.62, 0.66, 0.06, 12, hx, hy, 0.03)
        b.cyl('holeWater', 0.45, 0.45, 0.04, 12, hx, hy, 0.05)
        for j in range(4):
            a = j * 1.6 + k
            b.ico('iceLight', 0.12, hx + math.cos(a) * 0.68, hy + math.sin(a) * 0.68, 0.06, sz=0.8, sub=0)
        sx, sy = hx + 0.75, hy - 0.4
        b.cyl('woodAlpine', 0.2, 0.2, 0.08, 8, sx, sy, 0.42)
        for j in range(3):
            a = j / 3 * TAU
            seg(b, 'woodAlpineDark', (sx + math.cos(a) * 0.15, sy + math.sin(a) * 0.15, 0), (sx, sy, 0.4), 0.02, 0.02, 4)
        seg(b, 'woodAlpineDark', (sx - 0.1, sy, 0.45), (hx, hy, 0.95), 0.015, 0.01, 4)
        seg(b, 'hemp', (hx, hy, 0.95), (hx, hy, 0.05), 0.004, 0.004, 3)
        b.cyl('woodWeathered', 0.25, 0.22, 0.3, 8, hx - 0.6, hy + 0.5, 0.15)    # Eimer
    # Schlitten
    b.push(tx + 0.6, 2.4, 0, rz=0.3)
    for s in (-1, 1):
        b.box('woodAlpineDark', 1.4, 0.05, 0.06, 0, s * 0.25, 0.05, bev=0.01)
    b.box('woodAlpine', 1.2, 0.55, 0.05, 0, 0, 0.26, bev=0.01)
    crate(b, 0, 0, 0.3, 0.45)
    b.pop()
    b.empty('fx_spot', -0.4, -0.2, 0)
    collider(b, 'col_zelt', tx, 0.15, 1.4, 1.2)
    return b


# --- Tempeltor ------------------------------------------------------------------------------
def runen_pfeiler(b, x, y, h, rnd, w=1.2):
    b.box('templeDark', w + 0.4, w + 0.4, 0.5, x, y, 0.25, bev=0.05)
    b.box('templeStone', w, w, h, x, y, 0.5 + h / 2, bev=0.06)
    b.box('templeDark', w + 0.3, w + 0.3, 0.4, x, y, 0.5 + h + 0.2, bev=0.05)
    for i in range(int(h / 0.6)):
        z = 1.0 + i * 0.6
        k = (i + int(x)) % 3
        b.box('glowRuneFrost', 0.32 if k else 0.08, 0.04, 0.08 if k else 0.36, x, y - w / 2 - 0.01, z, bev=0)
    snow_cap(b, x, y, 0.5 + h + 0.45, w * 0.55, 0.2)
    # Eis kriecht den Pfeiler hinauf
    b.ico('ice', w * 0.55, x + w * 0.3, y - 0.2, h * 0.3, sx=0.8, sy=0.9, sz=h / w * 0.55, sub=1)


def tor():
    b = Builder('fz_tor')
    rnd = random.Random(115)
    runen_pfeiler(b, -2.6, 0, 4.6, rnd)
    runen_pfeiler(b, 2.6, 0, 4.6, rnd)
    b.box('templeStone', 7.0, 1.3, 1.0, 0, 0, 6.0, bev=0.08)
    b.box('templeDark', 7.4, 1.5, 0.3, 0, 0, 6.6, bev=0.05)
    b.box('snow', 7.2, 1.4, 0.24, 0, 0, 6.85, bev=0.08)
    b.box('glowRuneFrost', 1.6, 0.04, 0.3, 0, -0.66, 6.0, bev=0)
    icicles(b, -3.4, 3.4, -0.75, 5.45, rnd, L=(0.3, 1.0))
    # Eiswand im Tor (eigenes Teil: verschwindet, wenn die 3 Runensteine eingesetzt sind)
    def wall(s):
        s.box('ice', 4.0, 0.6, 5.0, 0, 0, 2.6, bev=0.15)
        for k in range(8):
            s.ico('iceLight' if k % 2 else 'ice', rnd.uniform(0.4, 0.8), rnd.uniform(-1.6, 1.6), -0.3, rnd.uniform(0.5, 4.5), sy=0.5, sub=0)
        s.box('iceDeep', 3.2, 0.62, 3.8, 0, 0.02, 2.4, bev=0.1)
    b.part('icewall', wall, 0, 0, 0)
    # drei Fassungen für die Runensteine vor dem Tor
    for k, x in enumerate((-2.2, 0, 2.2)):
        b.cyl('templeDark', 0.42, 0.5, 0.7, 6, x, -2.4, 0.35, bev=0.03)
        b.cyl('night', 0.24, 0.24, 0.04, 6, x, -2.4, 0.71)
        b.empty(f'fx_socket_{k + 1}', x, -2.4, 0.75)
    collider(b, 'col_l', -2.6, 0, 0.9, 0.9)
    collider(b, 'col_r', 2.6, 0, 0.9, 0.9)
    collider(b, 'col_eis', 0, 0, 1.9, 0.5)
    return b


# --- Gletschertempel ------------------------------------------------------------------------
def tempel():
    """Gletschertempel um die Arena (Radius 15 bleibt frei). Eingang im Süden (−Y), Portal im Norden (+Y)."""
    b = Builder('fz_tempel')
    rnd = random.Random(117)
    R = 15.0
    # Rand der Arena: niedrige Stufe aus Tempelstein mit Runen, Lücke im Süden
    n = 36
    for i in range(n):
        a = (i + 0.5) / n * TAU
        if math.sin(a) < -0.93:
            continue
        x, y = math.cos(a) * (R + 0.6), math.sin(a) * (R + 0.6)
        b.box('templeStone' if i % 2 else 'templeDark', 2.7, 1.2, 0.45, x, y, 0.22, rz=a + math.pi / 2, bev=0.05)
        if i % 3 == 0:
            b.box('glowRuneFrost', 0.5, 0.04, 0.08, math.cos(a) * (R - 0.02), math.sin(a) * (R - 0.02), 0.25, rz=a + math.pi / 2, bev=0)
    # Bodenkreis (Runenring) – flache Platten auf dem Plateau
    for i in range(24):
        a = i / 24 * TAU
        b.box('templeDark', 1.2, 0.25, 0.03, math.cos(a) * 6.0, math.sin(a) * 6.0, 0.015, rz=a + math.pi / 2, bev=0)
    b.cyl('templeDark', 1.6, 1.6, 0.03, 12, 0, 0, 0.015)
    for k in range(8):
        a = k / 8 * TAU
        b.box('glowRuneFrost', 0.32, 0.06, 0.02, math.cos(a) * 1.15, math.sin(a) * 1.15, 0.035, rz=a + math.pi / 2, bev=0)
    # gebrochene Säulen im Ring außen (zwischen 17 und 19 m)
    for i in range(12):
        a = (i + 0.5) / 12 * TAU
        if math.sin(a) < -0.8:
            continue
        r = R + 2.4
        x, y = math.cos(a) * r, math.sin(a) * r
        h = rnd.uniform(2.5, 6.5) if math.sin(a) < 0.6 else rnd.uniform(6.0, 8.0)
        b.cyl('templeDark', 1.0, 1.1, 0.5, 8, x, y, 0.25, bev=0.03)
        b.cyl('templeStone', 0.7, 0.78, h, 8, x, y, 0.5 + h / 2, bev=0.02)
        b.hull('templeStone', [(x - 0.7, y - 0.4, 0.5 + h), (x + 0.7, y + 0.2, 0.5 + h + rnd.uniform(-0.6, 0.6)), (x, y + 0.7, 0.5 + h - 0.4), (x + 0.3, y - 0.6, 0.5 + h + 0.3)])
        b.box('glowRuneFrost', 0.08, 0.04, h * 0.5, x - math.cos(a) * 0.76, y - math.sin(a) * 0.76, 0.5 + h * 0.45, rz=a + math.pi / 2, bev=0)
        snow_cap(b, x, y, 0.5 + h + 0.15, 0.6, 0.2)
        if rnd.random() < 0.6:
            b.ico('ice', 0.9, x + 0.4, y - 0.3, h * 0.25, sz=h * 0.3, sub=1)
            icicles(b, x - 0.6, x + 0.6, y - 0.75, 0.5 + h - 0.1, rnd, n=4, L=(0.2, 0.6))
        if math.sin(a) < 0.6 and rnd.random() < 0.6:   # Trümmer am Boden
            for k in range(3):
                b.cyl('templeStone', 0.6, 0.6, rnd.uniform(0.6, 1.2), 8, x + rnd.uniform(-2, 2), y + rnd.uniform(-1.5, 1.5) - math.sin(a) * 0.5, 0.6,
                      rx=math.pi / 2, rz=rnd.uniform(0, 3))
        collider(b, f'col_saeule_{i}', x, y, 0.9, 0.9)
    # Rückfassade im Norden: Stufenbau mit großem Portal (hier kommt der Eiswächter heraus)
    fy = R + 4.5
    for k, (w, h) in enumerate(((26, 4.0), (20, 8.0), (13, 12.0))):
        b.box('templeStone' if k % 2 else 'templeDark', w, 4.0, h, 0, fy + 1.5 + k * 1.2, h / 2, bev=0.12)
        b.box('snow', w + 0.2, 3.6, 0.3, 0, fy + 1.5 + k * 1.2, h + 0.1, bev=0.12)
        icicles(b, -w / 2 + 0.6, w / 2 - 0.6, fy - 0.55 + k * 1.2, h - 0.1, rnd, n=int(w * 1.2), L=(0.3, 1.3))
    b.box('night', 6.4, 0.4, 8.0, 0, fy - 0.6, 4.0, bev=0)
    for sx in (-1, 1):
        b.box('templeStone', 1.4, 1.4, 9.5, sx * 4.0, fy - 0.8, 4.75, bev=0.08)
        for i in range(7):
            b.box('glowRuneFrost', 0.4, 0.04, 0.1, sx * 4.0, fy - 1.52, 1.2 + i * 1.15, bev=0)
    b.box('templeDark', 9.6, 1.6, 1.4, 0, fy - 0.8, 9.9, bev=0.08)
    b.ico('glowCrystalIce', 0.8, 0, fy - 1.5, 9.9, sx=0.8, sz=1.4, sub=0)       # Herzkristall-Symbol über dem Portal
    def wall(s):    # Eiswand im Portal: bricht im Intro (Schritt 6)
        s.box('ice', 6.6, 0.8, 8.2, 0, 0, 4.1, bev=0.2)
        for k in range(10):
            s.ico('iceLight' if k % 2 else 'ice', rnd.uniform(0.5, 1.0), rnd.uniform(-2.8, 2.8), -0.4, rnd.uniform(0.6, 7.4), sy=0.5, sub=0)
        s.box('iceDeep', 5.0, 0.82, 6.0, 0, 0.02, 3.6, bev=0.1)
    b.part('eiswand', wall, 0, fy - 0.6, 0)
    b.empty('fx_portal', 0, fy - 1.0, 0)
    # Eis überzieht die Fassade
    for k in range(7):
        x = rnd.uniform(-12, 12)
        if abs(x) < 5:
            continue
        b.ico('ice', rnd.uniform(1.2, 2.2), x, fy - 0.3, rnd.uniform(0.5, 3.0), sz=rnd.uniform(1.0, 2.0), sub=1)
    # Treppe im Süden (Eingang)
    for k in range(5):
        y = -R - 0.8 - k * 0.8
        b.box('templeStone' if k % 2 else 'templeDark', 7.0 - k * 0.3, 0.8, 0.12, 0, y, 0.06, bev=0.02)
        b.box('snow', 6.0 - k * 0.3, 0.5, 0.04, rnd.uniform(-0.4, 0.4), y, 0.13, bev=0.02)
    for sx in (-1, 1):
        runen_pfeiler(b, sx * 4.2, -R - 2.2, 3.0, rnd, w=1.0)
        collider(b, f'col_tp_{sx}', sx * 4.2, -R - 2.2, 0.8, 0.8)
    # Gebetsfahnen von den Eingangspfeilern zu den nächsten Säulen
    cols = ('clothRed', 'clothTeal', 'clothSun', 'linen', 'roofBlue')
    for sx in (-1, 1):
        x0, y0, z0 = sx * 4.2, -R - 2.2, 4.0
        a = -math.pi / 2 + sx * 0.75
        x1, y1, z1 = math.cos(a) * (R + 2.4), math.sin(a) * (R + 2.4), 4.5
        pts = []
        for k in range(9):
            t = k / 8
            pts.append((x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t - math.sin(t * math.pi) * 0.9))
        chain(b, 'hemp', pts, 0.02, 0.02, 3, knots=False)
        for k in range(1, 16):
            t = k / 16
            x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            z = z0 + (z1 - z0) * t - math.sin(t * math.pi) * 0.9
            flag(b, x, y, z, cols[k % 5], rz=math.atan2(y1 - y0, x1 - x0))
    # Feuerschalen-Plätze (Schritt 6 stellt dort die 4 Feuerschalen der Arena auf)
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        b.empty(f'fx_bowl_{k + 1}', math.cos(a) * 10.5, math.sin(a) * 10.5, 0)
    # Wände links/rechts der Fassade als Hindernis, Fassade selbst
    collider(b, 'col_fassade', 0, fy + 2.5, 13.0, 3.5)
    return b


# --- Kleinzeug -------------------------------------------------------------------------------
def mauer():
    b = Builder('fz_mauer')
    stone_wall(b, -1.5, 0, 1.5, 0, 1.1, random.Random(121), th=0.6)
    return b


def steinmann():
    b = Builder('fz_steinmann')
    rnd = random.Random(123)
    z = 0
    for k in range(6):
        r = 0.42 - k * 0.055
        b.ico('rockCold' if k % 2 else 'rockColdLight', r, rnd.uniform(-0.04, 0.04), rnd.uniform(-0.04, 0.04), z + r * 0.45, sz=0.5, sub=1, rz=rnd.uniform(0, 3))
        z += r * 0.85
    snow_cap(b, 0, 0, z + 0.02, 0.16, 0.08)
    snow_cap(b, 0.1, -0.1, 0.05, 0.5, 0.15, mat='snowShade')
    return b


def gebetsfahnen():
    """zwei Masten mit Fahnenleine entlang x (6 m)"""
    b = Builder('fz_gebetsfahnen')
    rnd = random.Random(125)
    cols = ('clothRed', 'clothTeal', 'clothSun', 'linen', 'roofBlue')
    for sx in (-3, 3):
        b.cyl('woodAlpineDark', 0.06, 0.08, 3.4, 5, sx, 0, 1.7)
        snow_cap(b, sx, 0, 3.42, 0.1, 0.05)
        b.ico('rockCold', 0.35, sx, 0, 0.1, sz=0.5, sub=0)
    pts = [(-3 + k * 0.75, 0, 3.2 - math.sin(k / 8 * math.pi) * 0.7) for k in range(9)]
    chain(b, 'hemp', pts, 0.015, 0.015, 3, knots=False)
    for k in range(1, 14):
        t = k / 14
        flag(b, -3 + 6 * t, 0, 3.2 - math.sin(t * math.pi) * 0.7, cols[k % 5], w=0.3, h=0.38)
    return b


def eiszacke():
    b = Builder('fz_eiszacke')
    rnd = random.Random(127)
    for k in range(5):
        a = k * 1.3
        h = rnd.uniform(1.6, 3.2)
        r = rnd.uniform(0.45, 0.7)
        x, y = math.cos(a) * 0.6, math.sin(a) * 0.5
        seg(b, 'ice' if k % 2 else 'iceLight', (x, y, -0.2), (x + rnd.uniform(-0.4, 0.4), y + rnd.uniform(-0.3, 0.3), h), r, 0.05, 5)
    snow_cap(b, 0, 0, 0.1, 1.2, 0.3, mat='snow')
    return b


def kristall():
    b = Builder('fz_kristall')
    rnd = random.Random(129)
    b.ico('rockColdDark', 0.45, 0, 0, 0.1, sz=0.5, sub=1)
    crystal_cluster(b, 0, 0, 0.1, 1.0, rnd, 'glowCrystalIce', n=6)
    snow_cap(b, 0.25, 0.1, 0.12, 0.4, 0.12)
    return b


def eisblock():
    b = Builder('fz_eisblock')
    rnd = random.Random(131)
    b.box('ice', 1.8, 1.5, 1.6, 0, 0, 0.75, rz=0.2, bev=0.18)
    b.box('iceDeep', 1.2, 1.52, 1.0, 0.1, 0, 0.7, rz=0.2, bev=0.12)
    b.ico('iceLight', 0.5, 0.7, -0.5, 1.4, sz=0.6, sub=0)
    snow_cap(b, -0.2, 0.1, 1.55, 0.8, 0.2, sx=1.1)
    return b


def laterne():
    b = Builder('fz_laterne')
    lantern_post(b, 0, 0)
    snow_cap(b, 0, 0, 0.05, 0.35, 0.12, mat='snowShade')
    return b


def feuerschale():
    b = Builder('fz_feuerschale')
    flame_bowl(b, 0, 0, 0, 1.0)
    for k in range(6):
        a = k / 6 * TAU
        b.ico('rockCold', 0.18, math.cos(a) * 0.75, math.sin(a) * 0.75, 0.05, sz=0.6, sub=0)
    return b


def lore_teil():
    b = Builder('fz_lore')
    rails(b, -2.0, 0, 2.0, 0)
    lore(b, 0.3, 0, 0, full=True)
    return b


def wegweiser():
    b = Builder('fz_wegweiser')
    b.cyl('woodAlpineDark', 0.07, 0.08, 2.2, 6, 0, 0, 1.1)
    for k, (a, z) in enumerate(((0.3, 1.9), (2.8, 1.55))):
        b.push(0, 0, z, rz=a)
        b.hull('woodAlpine', [(0, -0.05, -0.14), (0, -0.05, 0.14), (0.9, -0.05, 0.14), (1.1, -0.05, 0), (0.9, -0.05, -0.14),
                              (0, 0.05, -0.14), (0, 0.05, 0.14), (0.9, 0.05, 0.14), (1.1, 0.05, 0), (0.9, 0.05, -0.14)])
        b.box('snow', 0.9, 0.1, 0.05, 0.45, 0, 0.17, bev=0.02)
        b.pop()
    snow_cap(b, 0, 0, 2.22, 0.1, 0.06)
    return b


PLACES = [bergposten, seilbahn, haengebruecke, stollen, eishoehle, kristallhoehle, eisfischer, tor, tempel]
SMALL = [mauer, steinmann, gebetsfahnen, eiszacke, kristall, eisblock, laterne, feuerschale, lore_teil, wegweiser]


if __name__ == '__main__':
    clear()
    roots = [fn().finish() for fn in PLACES + SMALL]
    export(roots, os.path.join(OUT, 'frostorte.glb'))
    if len(sys.argv) > 1:
        clear()
        roots = [fn().finish() for fn in PLACES[:8]]
        preview(roots, sys.argv[1].replace('.png', '_orte.png'), cols=4, dx=24.0, dy=24.0, ortho=110)
        clear()
        roots = [tempel().finish()]
        preview(roots, sys.argv[1].replace('.png', '_tempel.png'), cols=1, dx=1, dy=1, ortho=58)
        clear()
        roots = [fn().finish() for fn in SMALL]
        preview(roots, sys.argv[1].replace('.png', '_klein.png'), cols=5, dx=7.0, dy=7.0, ortho=40)
