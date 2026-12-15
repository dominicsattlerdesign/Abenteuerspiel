"""
Schatztruhen (Holz, Silber, Gold) → assets/models/truhe_holz.glb, truhe_silber.glb, truhe_gold.glb

Ersetzt die frühere Truhe aus Code-Kästen (src/entities/Chest.js), die geflackert hat:
dort lagen Zierband, Korpus und Deckelrand millimetergenau aufeinander und die Kontur
blitzte an den hauchdünnen Kanten durch (siehe FEHLERBERICHT.md).
Hier: kräftige, klar abgesetzte Formen – Beschläge stehen 3 cm vor, keine Flächen in derselben Ebene.

  Korpus 1,1 × 0,75 × 0,6 m, gewölbter Deckel als eigenes Teil „lid“
  (Drehpunkt an der hinteren Oberkante; das Spiel klappt ihn um die x-Achse auf).

Aufruf:  python blender/build_chests.py
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from kit import *
from build_village import clear, OUT, export

W, D, H = 1.1, 0.75, 0.6       # Breite (x), Tiefe (y), Höhe Korpus
R = D / 2                      # Deckelradius (Halbzylinder über der ganzen Tiefe)
SEG = 10

LOOKS = {
    'holz':   dict(body='woodOak', lid='wood', skirt='woodDark', metal='iron', lock='brass'),
    'silber': dict(body='woodWalnut', lid='steel', skirt='woodDark', metal='iron', lock='steel'),
    'gold':   dict(body='woodWalnut', lid='gold', skirt='woodDark', metal='gold', lock='gemBlue'),
}


def arc(x, r, y0=-R):
    """Punkte des Deckelbogens bei Breite x (Deckel-Koordinaten: Drehpunkt = hintere Oberkante)"""
    return [(x, y0 + r * math.cos(i / SEG * math.pi), r * math.sin(i / SEG * math.pi)) for i in range(SEG + 1)]


def strap(s, mat, x, width, r0=R, t=0.025):
    """Beschlag über den Deckelbogen aus aufliegenden Platten (berührt den Deckel nur außen)"""
    chord = 2 * (r0 + t) * math.sin(math.pi / (2 * SEG)) + 0.004
    for i in range(SEG):
        a = (i + 0.5) / SEG * math.pi
        rc = r0 + t / 2
        s.box(mat, width, chord, t, x, -R + rc * math.cos(a), rc * math.sin(a), rx=a - math.pi / 2, bev=0)


def chest(kind):
    """Alles liegt außen auf: kein Teil steckt in einem anderen (versteckte Flächen im Inneren
    flackerten bei Kantenglättung durch, siehe FEHLERBERICHT.md)."""
    L = LOOKS[kind]
    b = Builder('truhe_' + kind)
    b.box(L['skirt'], W + 0.06, D + 0.06, 0.1, 0, 0, 0.05, bev=0.025)            # Sockel
    b.box(L['body'], W, D, H - 0.1, 0, 0, 0.1 + (H - 0.1) / 2, bev=0.03)          # Korpus sitzt auf dem Sockel
    hz = 0.1 + (H - 0.14) / 2
    for sx in (-0.33, 0.33):                                                       # Bänder vorne/hinten
        for sy in (-1, 1):
            b.box(L['metal'], 0.11, 0.03, H - 0.14, sx, sy * (D / 2 + 0.015), hz, bev=0.01)
    for sx in (-1, 1):                                                             # Eckwinkel
        for sy in (-1, 1):
            b.box(L['metal'], 0.1, 0.1, H - 0.12, sx * (W / 2 - 0.035), sy * (D / 2 - 0.035), 0.1 + (H - 0.12) / 2, bev=0.015)
    b.box(L['metal'], 0.24, 0.045, 0.2, 0, -D / 2 - 0.0225, H - 0.13, bev=0.012)   # Schlossblech
    b.cyl('ink', 0.025, 0.025, 0.02, 6, 0, -D / 2 - 0.05, H - 0.15, rx=math.pi / 2)   # Schlüsselloch

    def lid(s):
        s.hull(L['lid'], arc(-W / 2, R) + arc(W / 2, R))                           # gewölbter Deckel
        for sx in (-0.33, 0.33):
            strap(s, L['metal'], sx, 0.11)
        s.box(L['lock'], 0.14, 0.04, 0.16, 0, -D - 0.02, 0.03, bev=0.012)         # Riegel vorne
        if kind == 'gold':
            s.ico('gemBlue', 0.07, 0, -R, R + 0.045, sz=0.7, sub=1)
    b.part('lid', lid, 0, D / 2, H)
    return b


if __name__ == '__main__':
    for kind in LOOKS:
        clear()
        root = chest(kind).finish()
        path = os.path.join(OUT, f'truhe_{kind}.glb')
        export(root, path)
        print('exportiert', path)
