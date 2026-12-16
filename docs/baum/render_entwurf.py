import json, math
from PIL import Image, ImageDraw, ImageFont
T = json.load(open('tree.json'))
A = T['areas']
W, H = 2700, 2100
S = 52; CX, CY = 1060, 1060
img = Image.new('RGB', (W, H), (30, 26, 34))
d = ImageDraw.Draw(img, 'RGBA')
F = lambda s, b=False: ImageFont.truetype(f"/usr/share/fonts/truetype/dejavu/DejaVuSans{'-Bold' if b else ''}.ttf", s)
hexc = lambda h, a=255: tuple(int(h[i:i+2], 16) for i in (1, 3, 5)) + (a,)
P = lambda n: (CX + n['x'] * S, CY + n['y'] * S)
# Sektoren tönen
for k, a in A.items():
    if 'angle' not in a: continue
    span = 28 if a.get('element') else 34
    col = hexc(a['color'], 34)
    for r in range(int(6.0 * S), int(17.4 * S), 3):
        pass
    d.pieslice([CX - 17.4 * S, CY - 17.4 * S, CX + 17.4 * S, CY + 17.4 * S], a['angle'] - span / 2 + 0.5, a['angle'] + span / 2 - 0.5, fill=col)
d.ellipse([CX - 6.0 * S, CY - 6.0 * S, CX + 6.0 * S, CY + 6.0 * S], fill=(30, 26, 34, 255))
d.ellipse([CX - 5.6 * S, CY - 5.6 * S, CX + 5.6 * S, CY + 5.6 * S], fill=hexc('#d6c08a', 22))
by = {n['id']: n for n in T['nodes']}
for a, b in T['links']:
    p, q = by[a], by[b]
    same = p['area'] == q['area']
    ra, rb = math.hypot(p['x'], p['y']), math.hypot(q['x'], q['y'])
    col = hexc(A[p['area']]['color'], 150) if same else (170, 160, 140, 130)
    # Ringverbindungen als Bogen
    if abs(ra - rb) < 0.3 and ra > 1:
        a1, a2 = math.degrees(math.atan2(p['y'], p['x'])), math.degrees(math.atan2(q['y'], q['x']))
        if (a2 - a1) % 360 > 180: a1, a2 = a2, a1
        r = (ra + rb) / 2 * S
        d.arc([CX - r, CY - r, CX + r, CY + r], a1, a1 + (a2 - a1) % 360, fill=col, width=4)
    else:
        d.line([P(p), P(q)], fill=col, width=4)
SIZE = {'small': 8, 'medium': 13, 'large': 18, 'master': 20}
for n in T['nodes']:
    x, y = P(n); r = SIZE[n['kind']]; c = A[n['area']]['color']
    if n['kind'] == 'master':
        d.regular_polygon((x, y, r + 5), 8, fill=hexc('#f0d890'), outline=(40, 30, 30))
    d.ellipse([x - r, y - r, x + r, y + r], fill=hexc(c), outline=(250, 240, 220) if n['kind'] != 'small' else (40, 34, 40), width=3 if n['kind'] != 'small' else 2)
    if n.get('start'): d.ellipse([x - r - 6, y - r - 6, x + r + 6, y + r + 6], outline=(255, 230, 140), width=4)
    if n.get('unlock') and not n.get('start'): d.ellipse([x - 5, y - 5, x + 5, y + 5], fill=(255, 255, 255))
    if n.get('upgrade'): d.polygon([(x, y - 7), (x - 6, y + 4), (x + 6, y + 4)], fill=(255, 255, 255))
# Beschriftung: Startknoten, große Knoten, Element-Knoten mit Namen
for n in T['nodes']:
    if n['kind'] in ('small',) or not n.get('name'): continue
    if n['kind'] == 'medium' and not A[n['area']].get('element'): continue
    x, y = P(n)
    f = F(19 if n.get('start') or n['id'] == 'heart' else 15, bool(n.get('start') or n['kind'] == 'master' or n['id'] == 'heart'))
    t = n['name']
    tw = d.textlength(t, font=f)
    oy = SIZE[n['kind']] + 6
    d.rounded_rectangle([x - tw / 2 - 4, y + oy - 2, x + tw / 2 + 4, y + oy + f.size + 3], 5, fill=(20, 16, 24, 200))
    d.text((x - tw / 2, y + oy), t, font=f, fill=(255, 246, 225))
# Bereichsnamen außen
for k, a in A.items():
    if 'angle' not in a: continue
    r = 18.4 * S
    x, y = CX + math.cos(math.radians(a['angle'])) * r, CY + math.sin(math.radians(a['angle'])) * r
    if a['angle'] in (0, 180): x, y = CX + math.cos(math.radians(a['angle'])) * 15.6 * S, CY - 2.6 * S
    t = a['name'].upper(); f = F(34 if not a.get('element') else 28, True)
    tw = d.textlength(t, font=f)
    d.text((x - tw / 2, y - f.size / 2), t, font=f, fill=hexc(a['color']))
# Titel + Legende
d.text((W - 580, 40), 'Fertigkeitsbaum – Entwurf', font=F(34, True), fill=(255, 240, 210))
d.text((W - 580, 96), f"{len(T['nodes'])} Knoten · Ringe und Speichen", font=F(22), fill=(220, 210, 190))
LX, LY = W - 560, 220
d.rounded_rectangle([LX - 20, LY - 20, W - 30, LY + 640], 16, fill=(20, 16, 24, 220), outline=(120, 100, 80))
d.text((LX, LY), 'Legende', font=F(26, True), fill=(255, 240, 210)); LY += 50
items = [('small', 'Klein: kleiner Wert', None), ('medium', 'Mittel: Fähigkeit oder', 'Verbesserung, Element-Tor'), ('large', 'Groß: starke Fähigkeit,', 'Element-Herz'), ('master', 'Meister: ganz außen', None)]
for k, t1, t2 in items:
    r = SIZE[k]; x, y = LX + 22, LY + 16
    if k == 'master': d.regular_polygon((x, y, r + 5), 8, fill=hexc('#f0d890'))
    d.ellipse([x - r, y - r, x + r, y + r], fill=(200, 190, 170), outline=(250, 240, 220), width=3)
    d.text((LX + 60, LY), t1, font=F(19), fill=(235, 225, 205))
    if t2: d.text((LX + 60, LY + 23), t2, font=F(19), fill=(235, 225, 205))
    LY += 62
x, y = LX + 22, LY + 16
d.ellipse([x - 24, y - 24, x + 24, y + 24], outline=(255, 230, 140), width=4); d.ellipse([x - 18, y - 18, x + 18, y + 18], fill=(200, 190, 170))
d.text((LX + 60, LY + 4), 'Startknoten der Klasse', font=F(19), fill=(235, 225, 205)); LY += 62
d.ellipse([LX + 17, LY + 11, LX + 27, LY + 21], fill=(255, 255, 255)); d.text((LX + 60, LY + 4), '● = schaltet Fähigkeit frei', font=F(19), fill=(235, 225, 205)); LY += 40
d.polygon([(LX + 22, LY + 8), (LX + 16, LY + 20), (LX + 28, LY + 20)], fill=(255, 255, 255)); d.text((LX + 60, LY + 4), '▲ = verbessert Fähigkeit', font=F(19), fill=(235, 225, 205)); LY += 56
for t in ['Wege (1 Punkt je Knoten):', '· Nachbarklasse: 6 Punkte', '· Gegenüber: 12 Punkte', '· Element-Herz: 8 Punkte', '· Elementar-Herz: 6 Punkte']:
    d.text((LX, LY), t, font=F(19, t.endswith(':')), fill=(235, 225, 205)); LY += 28
img.save('../baum_entwurf.png')
