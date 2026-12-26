"""
Tier-Baukasten für alle Umgebungstiere außer Reh/Hirsch (die stehen in build_animals.py).

Datengesteuert: jedes Tier ist ein Bauplan (SPEC) mit
  • J: Gelenke in der Seitenansicht (y, z) bzw. (y, z, dx) – dx schiebt Beingelenke seitlich (Eidechse)
  • shapes(S): Körperformen (Metaball-Ellipsoide und -Kapseln, weich verschmolzen)
  • paint: Regeln Material ← (Flächenmitte, Normale), erste passende gewinnt
  • Ohren, Augen (mit Iris, Pupille, Glanzpunkt), Nase, Krallen, Hörner, Fell-Karten
  • Familie: Skelett und Animationen (Raubtier, Hase, Nager, Eidechse, Huftier, Vogel)

Gelenkdrehungen der Animationen sind in WELTACHSEN angegeben (Grad):
  rx > 0: Knochen nickt nach unten / Bein schwingt nach hinten · rz > 0: dreht nach links · ry: rollen
Vorne = −Y, oben = +Z, links = +X, Boden z = 0. Maße in Metern (echte Tiergrößen).
"""
import math, random
import bpy, bmesh
from mathutils import Vector, Matrix, Quaternion, Euler
from mathutils.kdtree import KDTree
import build_animals as BA

D = math.radians
LOD = BA.LOD
FPS = BA.FPS

# ---------------------------------------------------------------------------
#  Farben (gedämpft, ART_STYLE.md)
# ---------------------------------------------------------------------------
BA.COLORS.update({
    # Fuchs
    'furFox': 0xb0643a, 'furFoxBack': 0x8f4d2c, 'furFoxLight': 0xe6dccb, 'furFoxSock': 0x3b2b23, 'furFoxTip': 0xf0ebe0,
    # Wolf (Tierfreund der Druidin: grau mit Moosblättern)
    'furWolf': 0x8a8478, 'furWolfBack': 0x5f5a52, 'furWolfLight': 0xd6d0c2, 'furWolfDark': 0x46423c, 'glowLeaf': 0x8fbf5e,
    'leafWolf': 0x5d7f3c,
    # Katze (getigert)
    'furCat': 0x9a8670, 'furCatStripe': 0x5e4f40, 'furCatLight': 0xe4dccd, 'nosePink': 0xc98e86,
    # Hasen
    'furRabbit': 0x8e7a62, 'furRabbitBack': 0x6f5f4c, 'furRabbitLight': 0xe0d6c4, 'furRabbitTail': 0xf2eee6,
    'furJack': 0xb49a74, 'furJackBack': 0x8c7656, 'furJackLight': 0xece2cd, 'furJackTail': 0xf2ede2, 'furJackTip': 0x2e2620,
    'furSnow': 0xeae9e4, 'furSnowBack': 0xdcdcd8, 'furSnowLight': 0xf6f5f1, 'furSnowTail': 0xf7f6f2, 'furSnowTip': 0x2a2622,
    # Nager
    'furSquirrel': 0xa0532f, 'furSquirrelBack': 0x80411f, 'furSquirrelLight': 0xeadfcc,
    'furMarmot': 0x8a7458, 'furMarmotBack': 0x6a5640, 'furMarmotLight': 0xb8a284, 'furMarmotDark': 0x4a3c2e,
    'furPrairie': 0xc29e6e, 'furPrairieBack': 0xa5845a, 'furPrairieLight': 0xe6d6b8, 'furPrairieDark': 0x5a4634,
    # Eidechse
    'skinLizard': 0x9c8a5a, 'skinLizardBack': 0x6f6240, 'skinLizardSpot': 0x4c4230, 'skinLizardLight': 0xd9cba0,
    'skinLizardStripe': 0xc7b47c, 'furRabbitTip': 0x2e2620, 'furSquirrelDark': 0x5a2e18,
    # Steinbock
    'furIbex': 0x8d7c64, 'furIbexBack': 0x6c5d4a, 'furIbexLight': 0xc9bba2, 'furIbexDark': 0x4a3f33, 'horn': 0x7c6a52,
    'hornRidge': 0x9a8668,
    # Hof- und Weidetiere (Dorf Sonnental): Kuh, Pferd, Hund, Gans
    'furCow': 0xe6dccb, 'furCowPatch': 0x7a5236, 'furCowLight': 0xf1eadf, 'furCowBack': 0xd9cdb8, 'furCowDark': 0x5c3e2a,
    'cowNose': 0xcf9f92, 'udder': 0xd9a69a, 'hornCow': 0xe2d6bc,
    'furHorse': 0x8a5a38, 'furHorseBack': 0x744a2e, 'furHorseLight': 0xeee6d6, 'furHorseDark': 0x3a2a20, 'mane': 0x33261d,
    'furDog': 0xa77a4c, 'furDogBack': 0x7d5634, 'furDogLight': 0xeee4d2, 'furDogSock': 0xf0e8d8, 'furDogTip': 0xf2ecdf,
    'featherGoose': 0xece9e1, 'featherGooseBack': 0xdcd8cf, 'featherGooseLight': 0xf6f4ef, 'featherGooseDark': 0xb9b4aa,
    'featherGooseWing': 0xd6d1c6, 'featherGooseTail': 0xcfc9bd, 'beakGoose': 0xe39a3c, 'legGoose': 0xe39a3c,
    # gemeinsam
    'earInner': 0xa8826e, 'claw': 0x2c2420, 'pawPad': 0x3a2e2a, 'teeth': 0xe8e0cc, 'tongue': 0xb76c66,
    'irisAmber': 0xc9902e, 'irisGreen': 0x9aa648, 'irisYellow': 0xe0b836, 'irisOrange': 0xe08a2a, 'irisBrown': 0x6b4426,
    'irisRed': 0xb8452e,
    # Vögel
    'featherSong': 0x8a6a4e, 'featherSongBack': 0x6e533c, 'featherSongBreast': 0xc9784a, 'featherSongLight': 0xe4d8c4,
    'featherSongDark': 0x3e3028, 'featherSongWing': 0x5c4634,
    'featherOwl': 0x8c7458, 'featherOwlBack': 0x6a5640, 'featherOwlLight': 0xd8c8aa, 'featherOwlDisc': 0xcdb895,
    'featherOwlDark': 0x3e3226, 'featherOwlWing': 0x76604a,
    'featherFalcon': 0x8a5e3e, 'featherFalconBack': 0x6a6a6e, 'featherFalconLight': 0xe8dcc6, 'featherFalconDark': 0x2f2a28,
    'featherFalconWing': 0x5a5a5e,
    'featherEagle': 0x5a4230, 'featherEagleBack': 0x4a3626, 'featherEagleHead': 0xc9a878, 'featherEagleDark': 0x2e231c,
    'featherEagleWing': 0x3e2e22, 'featherEagleLight': 0xd8c098,
    'featherPtarmigan': 0xf0efea, 'featherPtarmiganBack': 0xe2e0da, 'featherPtarmiganDark': 0x2e2a26,
    'featherPtarmiganWing': 0xf4f3ee, 'featherPtarmiganLight': 0xf7f6f2,
    'featherHen': 0xa8683c, 'featherHenBack': 0x8a5230, 'featherHenLight': 0xd8a878, 'featherHenDark': 0x4a2e1e,
    'featherHenWing': 0x8e5832, 'featherHenTail': 0x3c3a3a, 'comb': 0xb8453a,
    'beak': 0xd8a848, 'beakDark': 0x3a3430, 'beakHook': 0x4a4440, 'cere': 0xe0b840, 'birdLeg': 0xd0a040,
    'birdLegGrey': 0x8a8078, 'talon': 0x262220, 'featherOwlTail': 0x76604a, 'featherHenTail2': 0x3c3a3a,
    'featherFalconTail': 0x5a5a5e, 'featherPtarmiganTail': 0x2e2a26, 'featherSongTail': 0x5c4634, 'featherEagleTail': 0x3e2e22,
    'featherHenDisc': 0, 'featherSongHead': 0x6e533c,
})
mat = BA.mat


# ---------------------------------------------------------------------------
#  Grundlagen
# ---------------------------------------------------------------------------
def jp(S, n, side=0, dx=0.0):
    """Gelenk n als Punkt; Beingelenke mit side = ±1 auf x = ±(leg_x + dx)"""
    j = S['J'][n]
    ox = j[2] if len(j) > 2 else 0.0
    x = side * (S['leg_x'] + ox + dx) if side else 0.0
    return Vector((x, j[0], j[1]))


class Shp(list):
    """Körperformen für Metaballs"""
    def ell(self, c, a, rot=(0, 0, 0)):
        self.append(('ell', Vector(c), tuple(a), rot))
        return self

    def cap(self, p0, p1, r):
        p0, p1 = Vector(p0), Vector(p1)
        if (p1 - p0).length < 1e-5:
            return self.ell(p0, (r, r, r))
        self.append(('cap', p0, p1, r))
        return self

    def tube(self, pts, radii, step=0.55, squash=(1.0, 1.0)):
        """Glatte Röhre: überlappende Kugeln entlang der Linie (Schwanz, Hals). squash = (Breite, Höhe)"""
        pts = [Vector(p) for p in pts]
        for i in range(len(pts) - 1):
            a, b = pts[i], pts[i + 1]
            ra, rb = radii[i], radii[i + 1]
            L = (b - a).length
            n = max(1, int(L / (min(ra, rb) * step)))
            for k in range(n + (1 if i == len(pts) - 2 else 0)):
                u = k / n
                r = (ra + (rb - ra) * u) * 0.87
                self.ell(a.lerp(b, u), (r * squash[0], r, r * squash[1]))
        return self

    def chain(self, pts, radii):
        for i in range(len(pts) - 1):
            self.cap(pts[i], pts[i + 1], (radii[i] + radii[i + 1]) / 2)
        return self


def meta_mesh(name, shapes, res, tris, smooth=2):
    mb = bpy.data.metaballs.new(name + '_mb')
    mb.resolution = res
    mb.render_resolution = res
    mb.threshold = 0.6
    ob = bpy.data.objects.new('mb_' + name, mb)
    bpy.context.scene.collection.objects.link(ob)
    K = BA.MB_K
    for e in shapes:
        el = mb.elements.new()
        el.stiffness = 2.0
        if e[0] == 'ell':
            _, c, a, rot = e
            r = max(a) / K
            el.type = 'ELLIPSOID'
            el.radius = r
            el.co = c
            el.size_x, el.size_y, el.size_z = (a[0] / (r * K), a[1] / (r * K), a[2] / (r * K))
            el.rotation = Euler(rot).to_quaternion()
        else:
            _, p0, p1, R = e
            d = p1 - p0
            el.type = 'CAPSULE'
            el.radius = R / K
            el.co = (p0 + p1) / 2
            el.size_x = d.length / 2
            el.rotation = Vector((1, 0, 0)).rotation_difference(d.normalized())
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    bpy.data.objects.remove(ob)
    body = bpy.data.objects.new('body_' + name, me)
    bpy.context.scene.collection.objects.link(body)
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = body
    body.select_set(True)
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=res * 0.05)
    bm.to_mesh(me); bm.free()
    tri = sum(len(p.vertices) - 2 for p in me.polygons)
    if tri > tris:
        dec = body.modifiers.new('dec', 'DECIMATE')
        dec.ratio = tris / tri
        bpy.ops.object.modifier_apply(modifier='dec')
    if smooth:
        sm = body.modifiers.new('sm', 'SMOOTH')
        sm.factor, sm.iterations = 0.4, smooth
        bpy.ops.object.modifier_apply(modifier='sm')
    bpy.ops.object.shade_smooth()
    return body


SOFT = ('fur', 'feather', 'skin', 'mane')   # Fell/Gefieder/Haut: weiche Vertex-Farben; alles andere (Nase, Huf …) bleibt Material


def paint(ob, base, rules, blur=0):
    """Farbzonen nach Regeln. Fell, Gefieder, Haut: je Punkt bewertet, als Vertex-Farbe auf weißem Material
    (furPaint) und über Nachbarn weich verwischt – keine treppigen Grenzen entlang der Dreiecke mehr.
    Andere Materialien (Nase, Hufe, Krallen, Euter …) bleiben harte Flächen-Materialien."""
    soft = lambda m: m.startswith(SOFT)
    pick = lambda c, n: next((mm for mm, pred in rules if pred(c, n)), base)
    me = ob.data
    hard = list(dict.fromkeys(m for m, _ in rules if not soft(m)))
    names = ['furPaint'] + hard + ([base] if not soft(base) else [])
    for n in names:
        me.materials.append(mat(n))
    idx = {n: i for i, n in enumerate(names)}
    for f in me.polygons:
        m = pick(f.center, f.normal)
        f.material_index = 0 if soft(m) else idx[m]
    col = lambda m: Vector(BA.srgb(BA.COLORS.get(m, 0xff00ff))[:3])
    cache = {}
    def fc(m):
        if not soft(m):
            m = base
        if m not in cache:
            cache[m] = col(m)
        return cache[m]
    # Farbe je Fläche (wie bisher nach Flächenmitte), je Punkt der Mittelwert der anliegenden Flächen
    # (nach Fläche gewichtet): schmale Abzeichen (Blesse, Streifen) bleiben, Kanten laufen weich aus
    acc = [Vector() for _ in me.vertices]
    wsum = [0.0] * len(me.vertices)
    for f in me.polygons:
        c = fc(pick(f.center, f.normal))
        for i in f.vertices:
            acc[i] += c * f.area
            wsum[i] += f.area
    cols = [a / w if w > 0 else fc(base).copy() for a, w in zip(acc, wsum)]
    nb = [[] for _ in me.vertices]
    for e in me.edges:
        i, j = e.vertices
        nb[i].append(j); nb[j].append(i)
    for _ in range(blur):
        cols = [c.lerp(sum((cols[j] for j in nb[i]), Vector()) / len(nb[i]), 0.5) if nb[i] else c
                for i, c in enumerate(cols)]
    att = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for i, c in enumerate(cols):
        att.data[i].color = (c.x, c.y, c.z, 1.0)
    me.color_attributes.active_color = att
    me.color_attributes.render_color_index = me.color_attributes.active_color_index


def bm_obj(name, bm, mats, smooth=True):
    ob = BA.new_obj(name, bm, mats)
    for p in ob.data.polygons:
        p.use_smooth = smooth
    return ob


def ell_dir(bm, c, r, d, seg=(10, 7), mi=0):
    """Ellipsoid mit lokaler z-Achse in Richtung d"""
    rot = Vector((0, 0, 1)).rotation_difference(Vector(d).normalized()).to_matrix()
    return BA.ellipsoid(bm, Vector(c), r, rot, seg, mi)


def cone(bm, p0, p1, r0, r1=0.0, seg=6, mi=0):
    """Kegel/Röhrenstück von p0 nach p1"""
    d = p1 - p0
    res = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=True, segments=seg, radius1=r0, radius2=max(r1, 1e-5), depth=d.length)
    rot = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix()
    for v in res['verts']:
        v.co = (p0 + p1) / 2 + rot @ v.co
    for f in {f for v in res['verts'] for f in v.link_faces}:
        f.material_index = mi
    return res['verts']


# ---------------------------------------------------------------------------
#  Anbauteile
# ---------------------------------------------------------------------------
def ear(S, side):
    E = S['ear']
    bm = bmesh.new()
    L, W, cup, shape = E['L'], E['w'], E.get('cup', 0.3), E.get('shape', 'leaf')
    rows, cols = (7, 6) if not LOD else (5, 4)
    grid = []
    for i in range(rows + 1):
        t = i / rows
        if shape == 'tri':
            w = W * (1 - t) ** 0.85 * min(1, 0.55 + t * 3) + W * 0.04
        elif shape == 'round':
            w = W * math.sqrt(max(0, math.sin(math.pi * (0.15 + 0.85 * t)))) + W * 0.05
        else:  # leaf
            w = W * math.sin(min(1, t * 1.05) * math.pi) ** 0.6 + W * 0.08
        row = []
        for j in range(cols + 1):
            u = j / cols * 2 - 1
            c = cup * W * (1 - u * u) * math.sin(t * math.pi * 0.9 + 0.1)
            row.append(bm.verts.new((u * w, -c, t * L)))
        grid.append(row)
    for i in range(rows):
        for j in range(cols):
            bm.faces.new((grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]))
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=E.get('thick', L * 0.06))
    tip_mat = E.get('tip')
    for f in bm.faces:
        inner = f.normal.y < -0.3
        f.material_index = 1 if inner else 0
        if tip_mat and f.calc_center_median().z > L * E.get('tip_from', 0.8):
            f.material_index = 2
    base = ear_base(S, side)
    rx, ry, rz = E['rot']
    rot = Euler((D(rx), D(side * ry), D(side * rz))).to_matrix()
    for v in bm.verts:
        v.co = base + rot @ v.co
    mats = [E.get('mat', S['fur']), E.get('inner', 'earInner')] + ([tip_mat] if tip_mat else [])
    return bm_obj(f'ear_{"L" if side > 0 else "R"}', bm, mats)


def ear_base(S, side):
    b = S['ear']['base']
    return jp(S, 'skull') + Vector((side * b[0], b[1], b[2]))


def eyes(S):
    E = S['eye']
    bm = bmesh.new()
    mats = ['pupil', 'eye_glint']
    iris = E.get('iris')
    if iris:
        mats.append(iris)
    seg = (12, 8) if not LOD else (8, 6)
    for side in (1, -1):
        c = jp(S, 'skull') + Vector((side * E['off'][0], E['off'][1], E['off'][2]))
        d = Vector((side * E['dir'][0], E['dir'][1], E['dir'][2])).normalized()
        r = E['r']
        if iris:
            ell_dir(bm, c, (r, r, r * E.get('flat', 0.85)), d, seg, mi=2)
            pr = E.get('pupil', (0.45, 0.45))
            ell_dir(bm, c + d * r * 0.62, (r * pr[0], r * pr[1], r * 0.4), d, seg, mi=0)
        else:
            ell_dir(bm, c, (r, r, r * E.get('flat', 0.85)), d, seg, mi=0)
        up = Vector((0, 0, 1))
        g = c + d * r * 0.82 + (up - d * d.dot(up)).normalized() * r * 0.38 + Vector((0, -r * 0.15, 0))
        BA.ellipsoid(bm, g, (r * 0.13, r * 0.13, r * 0.13), seg=(6, 4), mi=1)
        if E.get('lid'):
            # Lid (Fellfarbe) oben: halbe Schale über dem Auge
            ell_dir(bm, c + up * r * 0.25 + d * r * 0.05, (r * 1.08, r * 1.08, r * 0.55), up, seg=(10, 4), mi=0)
    ob = bm_obj('eyes', bm, mats)
    return ob


def nose(S):
    N = S.get('nose')
    if not N:
        return None
    bm = bmesh.new()
    c = jp(S, 'snout') + Vector(N['off'])
    BA.ellipsoid(bm, c, N['r'], seg=(10, 6) if not LOD else (6, 4), mi=0)
    for sx in (1, -1):   # Nasenlöcher (dunkler)
        BA.ellipsoid(bm, c + Vector((sx * N['r'][0] * 0.45, -N['r'][1] * 0.75, -N['r'][2] * 0.15)),
                     (N['r'][0] * 0.22, N['r'][1] * 0.18, N['r'][2] * 0.25), seg=(6, 4), mi=1)
    return bm_obj('nose', bm, [N.get('mat', 'nose'), 'pupil'])


def claws(S, length, r, n=4, spread=None, which=('f', 'h'), down=0.4):
    """Krallen an allen Pfoten (kleine dunkle Kegel)"""
    bm = bmesh.new()
    spread = spread or S['leg_x'] * 0.35
    out = []
    for side in (1, -1):
        for lg in which:
            toe = jp(S, f'{lg}toe', side)
            for k in range(n):
                u = (k / (n - 1) - 0.5) * 2 if n > 1 else 0
                p0 = toe + Vector((u * spread, -r * 0.5, r * 1.6))
                p1 = p0 + Vector((u * spread * 0.3, -length, -length * down))
                cone(bm, p0, p1, r, 0, 5, 0)
            out.append((side, lg))
    return bm_obj('claws', bm, ['claw'])


def fur_cards(S, fields, name='fur'):
    """Fell-Karten: Strähnen entlang einer Linie (Hals, Rücken, Schwanz). Gewichte vom Körper.
    field: path (Punkte), r (Radius je Punkt), n, len (min, max), ang (min, max; 0 = oben, ±π = unten),
           back (Neigung nach hinten), droop (nach unten), w (Breite), mat"""
    rnd = random.Random(hash(S['name']) & 0xffff)
    bm = bmesh.new()
    mats = []
    for F in fields:
        mi = len(mats)
        mats.append(F['mat'])
        pts = [Vector(p) for p in F['path']]
        rr = F['r']
        n = max(3, int(F['n'] * (0.5 if LOD else 1)))
        segL = [(pts[i + 1] - pts[i]).length for i in range(len(pts) - 1)]
        tot = sum(segL)
        for _ in range(n):
            s = rnd.random() * tot
            i = 0
            while i < len(segL) - 1 and s > segL[i]:
                s -= segL[i]; i += 1
            u = s / max(segL[i], 1e-6)
            ax = pts[i].lerp(pts[i + 1], u)
            tg = (pts[i + 1] - pts[i]).normalized()
            r = rr[i] + (rr[i + 1] - rr[i]) * u
            up = Vector((0, 0, 1)) - tg * tg.z
            up = up.normalized() if up.length > 1e-4 else Vector((1, 0, 0))
            sd = tg.cross(up).normalized()
            ang = rnd.uniform(*F['ang'])
            out = up * math.cos(ang) + sd * math.sin(ang)
            root = ax + out * r * F.get('sink', 0.85)
            L = rnd.uniform(*F['len'])
            dirv = (out * F.get('out', 0.5) + tg * F.get('back', 0.8) + Vector((0, 0, -F.get('droop', 0.3)))).normalized()
            w = F['w'] * rnd.uniform(0.75, 1.25)
            side = dirv.cross(out).normalized()
            if side.length < 0.5:
                side = sd
            mid = root + dirv * L * 0.5 + out * L * F.get('curl', 0.08)
            vs = [root - side * w, root + side * w, mid + side * w * 0.7, mid - side * w * 0.7, root + dirv * L + out * L * F.get('curl', 0.08) * 1.4]
            a, b, c, d, e = [bm.verts.new(v) for v in vs]
            for face in ((a, b, c, d), (d, c, e)):
                f = bm.faces.new(face); f.material_index = mi
            # Rückseite (doppelseitig)
            a2, b2, c2, d2, e2 = [bm.verts.new(v + out * 0.0005) for v in vs]
            for face in ((d2, c2, b2, a2), (e2, c2, d2)):
                f = bm.faces.new(face); f.material_index = mi
    ob = bm_obj(name, bm, mats, smooth=False)
    return ob


def tail_tufts(path, radii):
    return path, radii


# ---------------------------------------------------------------------------
#  Skelett (Vierbeiner) und Bindung
# ---------------------------------------------------------------------------
def quad_bones(S):
    P = lambda n, s=0: jp(S, n, s)
    L = (P('snout') - P('pelvis')).length
    B = {'root': (Vector((0, 0.2 * L, 0)), Vector((0, -0.2 * L, 0)), None),
         'pelvis': (P('pelvis'), P('mid'), 'root'),
         'spine': (P('mid'), P('chest'), 'pelvis'),
         'chest': (P('chest'), P('neck0'), 'spine'),
         'neck1': (P('neck0'), P('neck1'), 'chest'),
         'neck2': (P('neck1'), P('head'), 'neck1'),
         'head': (P('head'), P('snout'), 'neck2')}
    if 'jaw' in S['J']:
        B['jaw'] = (P('jaw'), P('chin'), 'head')
    par = 'pelvis'
    tl = S.get('tail', [])
    for i in range(len(tl) - 1):
        B[f'tail{i + 1}'] = (P(tl[i]), P(tl[i + 1]), par)
        par = f'tail{i + 1}'
    if S.get('ear'):
        eu = S['ear'].get('bone_dir', (0.3, 0.0, 1.0))
        for s_, sx in (('L', 1), ('R', -1)):
            b = ear_base(S, sx)
            B[f'ear.{s_}'] = (b, b + Vector((sx * eu[0], eu[1], eu[2])).normalized() * S['ear']['L'] * 0.6, 'head')
    for s_, sx in (('L', 1), ('R', -1)):
        sh = P('shoulder', sx)
        top = Vector((sx * S['leg_x'] * 0.5, sh.y + S.get('scap_dy', 0.02), P('chest').z))
        B[f'scap.{s_}'] = (top, sh, 'chest')
        B[f'arm.{s_}'] = (sh, P('elbow', sx), f'scap.{s_}')
        B[f'farm.{s_}'] = (P('elbow', sx), P('carpus', sx), f'arm.{s_}')
        B[f'fcan.{s_}'] = (P('carpus', sx), P('ffet', sx), f'farm.{s_}')
        B[f'fhoof.{s_}'] = (P('ffet', sx), P('ftoe', sx), f'fcan.{s_}')
        B[f'thigh.{s_}'] = (P('hip', sx), P('stifle', sx), 'pelvis')
        B[f'shin.{s_}'] = (P('stifle', sx), P('hock', sx), f'thigh.{s_}')
        B[f'hcan.{s_}'] = (P('hock', sx), P('hfet', sx), f'shin.{s_}')
        B[f'hhoof.{s_}'] = (P('hfet', sx), P('htoe', sx), f'hcan.{s_}')
    B.update(S.get('bones_extra', lambda S: {})(S))
    return B


def make_rig(name, B):
    arm = bpy.data.armatures.new(name + '_rig')
    rig = bpy.data.objects.new('rig_' + name, arm)
    bpy.context.scene.collection.objects.link(rig)
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    for n, (h, t, par) in B.items():
        eb = arm.edit_bones.new(n)
        eb.head, eb.tail = h, t
        y = (t - h).normalized()
        eb.align_roll(Vector((1, 0, 0)).cross(y) if abs(y.x) < 0.9 else Vector((0, 0, 1)))
    for n, (h, t, par) in B.items():
        if par:
            eb = arm.edit_bones[n]
            eb.parent = arm.edit_bones[par]
            eb.use_connect = False
        if n in ('root',) or n.startswith('ctl'):
            arm.edit_bones[n].use_deform = False
    bpy.ops.object.mode_set(mode='OBJECT')
    for pb in rig.pose.bones:
        pb.rotation_mode = 'QUATERNION'
    return rig


def fill_unweighted(ob):
    """Punkte ohne Gewicht (Bone Heat fehlgeschlagen): vom nächsten gewichteten Punkt übernehmen"""
    me = ob.data
    good = [v for v in me.vertices if v.groups]
    bad = [v for v in me.vertices if not v.groups]
    if not bad or not good:
        return len(bad)
    kd = KDTree(len(good))
    for i, v in enumerate(good):
        kd.insert(v.co, i)
    kd.balance()
    for v in bad:
        _, i, _ = kd.find(v.co)
        for g in good[i].groups:
            ob.vertex_groups[g.group].add([v.index], g.weight, 'REPLACE')
    return len(bad)


def transfer_weights(src, ob, k=4):
    """Gewichte vom Körper auf ein Anbauteil (Fell-Karten): je Punkt aus den nächsten Körperpunkten"""
    me = src.data
    kd = KDTree(len(me.vertices))
    for v in me.vertices:
        kd.insert(v.co, v.index)
    kd.balance()
    names = {g.index: g.name for g in src.vertex_groups}
    for n in names.values():
        if n not in ob.vertex_groups:
            ob.vertex_groups.new(name=n)
    for v in ob.data.vertices:
        acc = {}
        for co, idx, d in kd.find_n(v.co, k):
            wt = 1 / (d + 1e-4)
            for g in me.vertices[idx].groups:
                acc[g.group] = acc.get(g.group, 0) + g.weight * wt
        tot = sum(acc.values()) or 1
        for gi, val in acc.items():
            if val / tot > 0.02:
                ob.vertex_groups[names[gi]].add([v.index], val / tot, 'REPLACE')


def bind(rig, body, rigid, auto=()):
    bpy.ops.object.select_all(action='DESELECT')
    body.select_set(True)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    nb = fill_unweighted(body)
    if nb:
        print('  ohne Gewicht (aufgefüllt):', nb)
    for ob, bone in rigid:
        vg = ob.vertex_groups.new(name=bone)
        vg.add([v.index for v in ob.data.vertices], 1.0, 'REPLACE')
        ob.parent = rig
        ob.modifiers.new('arm', 'ARMATURE').object = rig
    for ob in auto:
        transfer_weights(body, ob)
        ob.parent = rig
        ob.modifiers.new('arm', 'ARMATURE').object = rig


# ---------------------------------------------------------------------------
#  Animation (Weltachsen)
# ---------------------------------------------------------------------------
def key(rig, frame, pose, S):
    rest = S['_rest']
    for pb in rig.pose.bones:
        q = pose.get('Q:' + pb.name)
        if q is not None:
            pb.rotation_quaternion = q
        else:
            r = pose.get(pb.name, (0, 0, 0))
            qw = Euler((D(r[0]), D(r[1]), D(r[2])), 'XYZ').to_quaternion()
            M = rest[pb.name]
            pb.rotation_quaternion = M.inverted() @ qw @ M
        pb.keyframe_insert('rotation_quaternion', frame=frame)
    for b in S.get('scale_bones', ()):
        pb = rig.pose.bones[b]
        s = pose.get('S:' + b, S.get('scale_default', {}).get(b, 1.0))
        pb.scale = (s, s, s)
        pb.keyframe_insert('scale', frame=frame)
    root = rig.pose.bones['root']
    l = Vector(pose.get('loc', (0, 0, 0)))
    root.location = rest['root'].inverted() @ l
    root.keyframe_insert('location', frame=frame)


def action(rig, S, name, frames):
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig.animation_data_create()
    rig.animation_data.action = act
    for f, pose in frames:
        key(rig, f, pose, S)
    tr = rig.animation_data.nla_tracks.new()
    tr.name = name
    tr.strips.new(name, int(frames[0][0]), act)
    rig.animation_data.action = None


cycle, legs = BA.cycle, BA.legs


def add(*ps):
    out = {}
    for p in ps:
        for k, v in p.items():
            if k.startswith(('Q:', 'S:')):
                out[k] = v
                continue
            o = out.get(k, (0, 0, 0))
            out[k] = tuple(a + b for a, b in zip(o, v))
    return out


def set_pose(rig, S, pose):
    rest = S['_rest']
    for pb in rig.pose.bones:
        q = pose.get('Q:' + pb.name)
        if q is not None:
            pb.rotation_quaternion = q
            continue
        r = pose.get(pb.name, (0, 0, 0))
        qw = Euler((D(r[0]), D(r[1]), D(r[2])), 'XYZ').to_quaternion()
        pb.rotation_quaternion = rest[pb.name].inverted() @ qw @ rest[pb.name]
        pb.scale = (1, 1, 1)
    rig.pose.bones['root'].location = rest['root'].inverted() @ Vector(pose.get('loc', (0, 0, 0)))


def solve(rig, S, pose, ik=(), track=()):
    """Füße setzen: Körper nach `pose` (Weltachsen), dann
       ik:    [(Knochen, Kettenlänge, Zielpunkt des Knochen-Endes)] – z. B. ('fcan.L', 3, Pfotenpunkt)
       track: [(Knochen, Punkt)] – Knochen zeigt auf den Punkt (z. B. Zehen nach vorne flach)
       Ergebnis: pose + 'Q:'-Drehungen aller betroffenen Knochen (fest, Ruhehaltung der Beine)"""
    ad = rig.animation_data
    muted = []
    if ad:
        for t in ad.nla_tracks:
            if not t.mute:
                t.mute = True; muted.append(t)
    set_pose(rig, S, pose)
    made, cons = [], []
    for bone, n, pt in ik:
        e = bpy.data.objects.new('ikt', None); bpy.context.scene.collection.objects.link(e); e.location = pt; made.append(e)
        c = rig.pose.bones[bone].constraints.new('IK'); c.target = e; c.chain_count = n; c.use_tail = True; c.iterations = 200
        cons.append((bone, c))
    for bone, pt in track:
        e = bpy.data.objects.new('trk', None); bpy.context.scene.collection.objects.link(e); e.location = pt; made.append(e)
        c = rig.pose.bones[bone].constraints.new('DAMPED_TRACK'); c.target = e; c.track_axis = 'TRACK_Y'
        cons.append((bone, c))
    bpy.context.view_layer.update()
    names = set()
    for bone, n, _ in ik:
        b = rig.pose.bones[bone]
        for _ in range(n):
            names.add(b.name); b = b.parent
    names |= {b for b, _ in track}
    out = dict(pose)
    mats = {}
    for pb in rig.pose.bones:
        if pb.name in names:
            mats[pb.name] = rig.convert_space(pose_bone=pb, matrix=pb.matrix, from_space='POSE', to_space='LOCAL')
    for bone, c in cons:
        rig.pose.bones[bone].constraints.remove(c)
    for e in made:
        bpy.data.objects.remove(e)
    for n, m in mats.items():
        out['Q:' + n] = m.to_quaternion()
    set_pose(rig, S, {})
    for t in muted:
        t.mute = False
    bpy.context.view_layer.update()
    return out


def ground_legs(rig, S, pose, front=None, hind=None, hind_flat=False, front_flat=False):
    """Pfoten auf den Boden: front/hind = {'L': Punkt, 'R': Punkt} für das Ende von fcan/hcan
       (Fessel/Ferse); ohne Angabe: Ruhepunkte. hind_flat: Mittelfuß liegt flach (Sitzen), Ferse am Boden."""
    ik, tr = [], []
    for s_, sx in (('L', 1), ('R', -1)):
        if front is not False:
            pt = (front or {}).get(s_, jp(S, 'ffet', sx))
            if front_flat:
                ik.append((f'farm.{s_}', 2, pt))
                tr.append((f'fcan.{s_}', pt + Vector((0, -0.6 * (jp(S, 'ffet').y - jp(S, 'carpus').y + 0.05), 0))))
            else:
                ik.append((f'fcan.{s_}', 3, pt))
                tr.append((f'fhoof.{s_}', pt + (jp(S, 'ftoe', sx) - jp(S, 'ffet', sx))))
        if hind is not False:
            pt = (hind or {}).get(s_, jp(S, 'hfet', sx))
            if hind_flat:
                L = (jp(S, 'hfet') - jp(S, 'hock')).length
                ik.append((f'shin.{s_}', 2, pt))
                tr.append((f'hcan.{s_}', pt + Vector((0, -L, 0.004))))
                tr.append((f'hhoof.{s_}', pt + Vector((0, -L * 1.6, 0.0))))
            else:
                ik.append((f'hcan.{s_}', 3, pt))
                tr.append((f'hhoof.{s_}', pt + (jp(S, 'htoe', sx) - jp(S, 'hfet', sx))))
    return solve(rig, S, pose, ik, tr)
s_, c_, PI = math.sin, math.cos, math.pi


def ears(l, r, rz=0, ry=0):
    return {'ear.L': (l, ry, rz), 'ear.R': (r, -ry, -rz)}


def tail_pose(S, rx, rz=0.0, falloff=1.0):
    n = len(S.get('tail', [])) - 1
    return {f'tail{i + 1}': (rx * falloff ** i, 0, rz * falloff ** i) for i in range(n)}


def sym(d):
    """Pose für beide Seiten: 'arm' → arm.L / arm.R (rz und ry gespiegelt)"""
    out = {}
    for k, v in d.items():
        if k.endswith('*'):
            b = k[:-1]
            out[b + '.L'] = v
            out[b + '.R'] = (v[0], -v[1], -v[2])
        else:
            out[k] = v
    return out


# ---------------------------------------------------------------------------
#  Familien-Animationen: Vierbeiner (Raubtier, Huftier)
# ---------------------------------------------------------------------------
def quad_anims(rig, S):
    A = S['anim']
    h = S['h']
    tl = A.get('tail_rest', 0)
    def breathe(t, amt=1.0):
        b = s_(t * 2 * PI)
        return {'spine': (0.8 * b * amt, 0, 0), 'chest': (-0.8 * b * amt, 0, 0), 'neck1': (0.8 * b * amt, 0, 0),
                'loc': (0, 0, 0.004 * h * b * amt)}

    def idle(t):
        e = 18 * max(0, s_(t * 2 * PI * 2 + 1)) ** 8
        sw = A.get('tail_sway', 6)
        return add(breathe(t), ears(-4 + e, -4, 6), tail_pose(S, tl, sw * s_(t * 2 * PI), 1.2),
                   {'head': (-2, 0, 3 * s_(t * 2 * PI))})
    action(rig, S, 'Idle', cycle(75, idle, 15))
    look = [(0, {}), (12, {'neck1': (-5, 0, 12), 'neck2': (-4, 0, 16), 'head': (-4, 0, 12), **ears(-20, 10, 15)}),
            (30, {'neck1': (-5, 0, 14), 'neck2': (-4, 0, 18), 'head': (-4, 0, 14), **ears(-25, 15, 20)}),
            (42, {'neck1': (-5, 0, -12), 'neck2': (-4, 0, -16), 'head': (-4, 0, -12), **ears(10, -20, 15)}),
            (60, {'neck1': (-5, 0, -14), 'neck2': (-4, 0, -18), 'head': (-4, 0, -14), **ears(15, -25, 20)}), (75, {})]
    action(rig, S, 'IdleLook', [(f, add(idle(f / 75 % 1), p)) for f, p in look])
    shift = [(0, {}), (8, {**ears(25, -15, 30), **tail_pose(S, tl - 10, 25)}), (14, {**ears(-10, 20, 30), **tail_pose(S, tl - 10, -25)}),
             (20, {**ears(25, -15, 30), **tail_pose(S, tl - 10, 25)}), (34, {'loc': (0.02 * h, 0, 0), 'pelvis': (0, 0, 2)}),
             (44, {'loc': (0.02 * h, 0, 0), 'pelvis': (0, 0, 2)}), (60, {})]
    action(rig, S, 'IdleShift', [(f, add(idle(f / 75 % 1), p)) for f, p in shift])

    # Schnuppern/Grasen: Kopf zum Boden
    gn = A.get('graze_neck', (50, 30, 15))
    def graze(t):
        chew = s_(t * 2 * PI * 6)
        return add(breathe(t, 0.6), {'chest': (6, 0, 0), 'neck1': (gn[0], 0, 4), 'neck2': (gn[1], 0, 3), 'head': (gn[2] + 3 * chew, 0, 3)},
                   sym({'arm*': (-6, 0, 0), 'farm*': (-4, 0, 0)}),
                   ears(10 + 15 * max(0, s_(t * 2 * PI * 2)) ** 6, 10, 12), tail_pose(S, tl, 8 * s_(t * 2 * PI * 2), 1.2))
    action(rig, S, 'Graze', cycle(75, graze, 15))

    # Erschrecken
    alert_pose = {'neck1': (-14, 0, 0), 'neck2': (-12, 0, 0), 'head': (-6, 0, 0), **ears(-30, -30, -8),
                  **tail_pose(S, tl + A.get('tail_alert', -20), 0), 'loc': (0, 0.02 * h, 0.01 * h)}
    alert = [(0, {}), (5, alert_pose), (12, add(alert_pose, {'neck1': (0, 0, 6)})), (22, add(alert_pose, {'neck1': (0, 0, -6)})),
             (30, alert_pose)]
    action(rig, S, 'Alert', alert)

    def gait(offs, duty, swing, lift, bob, pitch, neck, tail):
        def f(t):
            p = legs(offs, duty, swing, lift, t)
            b = s_(t * 2 * PI * 2)
            g = s_(t * 2 * PI)
            p.update(add(p, {'loc': (0, 0, bob * h * b), 'pelvis': (pitch * g, 0, 1.5 * g), 'chest': (-pitch * 0.5 * g, 0, -1.5 * g),
                             'neck1': (neck[0] + neck[1] * b, 0, 0), 'head': (neck[2] - neck[1] * 0.5 * b, 0, 0)},
                         tail_pose(S, tl + tail, 6 * g, 1.2), ears(-8, -8, 6)))
            return p
        return f
    W = A.get('walk', (18, 40)); T = A.get('trot', (24, 55))
    action(rig, S, 'Walk', cycle(A.get('walk_n', 28), gait({'hL': 0, 'fL': 0.25, 'hR': 0.5, 'fR': 0.75}, 0.65, W[0], W[1], 0.012, 1.2, (6, 3, -3), 0), 16))
    action(rig, S, 'Trot', cycle(A.get('trot_n', 16), gait({'fL': 0, 'hR': 0, 'fR': 0.5, 'hL': 0.5}, 0.45, T[0], T[1], 0.03, 1.5, (2, 4, -2), -10), 12))

    R = A.get('run', (38, 70))
    def gallop(t):
        p = legs({'hL': 0.0, 'hR': 0.08, 'fL': 0.42, 'fR': 0.52}, 0.32, R[0], R[1], t)
        g = s_(t * 2 * PI)
        fl = A.get('flex', 9)
        p.update(add(p, {'loc': (0, 0, 0.09 * h * max(0, s_(t * 2 * PI + 0.6)) - 0.02 * h),
                         'pelvis': (-fl * g, 0, 0), 'spine': (fl * 0.9 * g, 0, 0), 'chest': (fl * 0.45 * g, 0, 0),
                         'neck1': (-6 + 7 * g, 0, 0), 'head': (2 - 5 * g, 0, 0)},
                     tail_pose(S, tl + A.get('tail_run', -15), 0, 1.0), ears(-30, -30, 0)))
        return p
    action(rig, S, 'Run', cycle(A.get('run_n', 12), gallop, 12))

    jh = A.get('jump_h', 0.45) * h
    jump = [(0, {}),
            (6, add({'loc': (0, 0, -0.08 * h), 'pelvis': (8, 0, 0), 'neck1': (10, 0, 0)},
                    sym({'thigh*': (-20, 0, 0), 'shin*': (25, 0, 0), 'hcan*': (-25, 0, 0)}))),
            (12, add({'loc': (0, -0.2 * h, jh), 'pelvis': (-10, 0, 0), 'neck1': (-4, 0, 0)}, tail_pose(S, tl - 30, 0),
                     sym({'thigh*': (40, 0, 0), 'hcan*': (20, 0, 0), 'arm*': (-45, 0, 0), 'farm*': (-20, 0, 0), 'fcan*': (100, 0, 0)}),
                     ears(-30, -30, 0))),
            (18, add({'loc': (0, -0.4 * h, jh * 0.9), 'pelvis': (6, 0, 0)}, tail_pose(S, tl - 20, 0),
                     sym({'thigh*': (30, 0, 0), 'shin*': (30, 0, 0), 'hcan*': (-40, 0, 0), 'arm*': (-20, 0, 0), 'fcan*': (40, 0, 0)}))),
            (24, add({'loc': (0, -0.5 * h, -0.05 * h), 'neck1': (10, 0, 0), 'pelvis': (6, 0, 0)},
                     sym({'arm*': (10, 0, 0), 'thigh*': (-10, 0, 0), 'shin*': (25, 0, 0)}))),
            (30, {})]
    action(rig, S, 'Jump', jump)

    for extra in A.get('extra', ()):
        extra(rig, S)


# Raubtiere: Sitzen, Liegen/Schlafen, Mäuselsprung
def pose_sit(S):
    A = S['anim'].get('sit', {})
    return add({'loc': (0, A.get('dy', 0.1) * S['h'], A.get('dz', -0.3) * S['h']), 'pelvis': (-A.get('tilt', 40), 0, 0),
                'spine': (6, 0, 0), 'chest': (8, 0, 0), 'neck1': (14, 0, 0), 'neck2': (6, 0, 0), 'head': (12, 0, 0)},
               sym({'thigh*': (-A.get('thigh', 55), 0, 0), 'shin*': (A.get('shin', 120), 0, 0), 'hcan*': (-A.get('hcan', 60), 0, 0),
                    'hhoof*': (A.get('hhoof', 30), 0, 0),
                    'arm*': (A.get('arm', 32), 0, 0), 'farm*': (A.get('farm', 8), 0, 0), 'fcan*': (-A.get('fcan', 6), 0, 0)}),
               tail_pose(S, S['anim'].get('sit_tail', 20), 15, 1.0))


def anim_sit(rig, S):
    A = S['anim'].get('sit', {})
    h = S['h']
    body = {'loc': (0, A.get('dy', 0.1) * h, A.get('dz', -0.3) * h), 'pelvis': (-A.get('tilt', 40), 0, 0),
            'spine': (4, 0, 0), 'chest': (6, 0, 0), 'neck1': (A.get('neck', 10), 0, 0), 'neck2': (6, 0, 0), 'head': (A.get('head', 12), 0, 0)}
    body.update(tail_pose(S, S['anim'].get('sit_tail', 20), 15, 1.0))
    # Ferse am Boden unter der Hüfte, Vorderpfoten etwas weiter hinten als im Stand
    hip = jp(S, 'hip')
    hy = hip.y + A.get('heel_dy', 0.0) * h
    hind = {s: Vector((sx * S['leg_x'] * 1.1, hy, 0.012 * h / 0.38)) for s, sx in (('L', 1), ('R', -1))}
    front = {s: jp(S, 'ffet', sx) + Vector((0, A.get('paw_dy', 0.05) * h, 0)) for s, sx in (('L', 1), ('R', -1))}
    P = ground_legs(rig, S, body, front, hind, hind_flat=True)
    def f(t):
        b = s_(t * 2 * PI)
        return add(P, {'chest': (0.8 * b, 0, 0), 'neck1': (0.8 * b, 0, 2 * s_(t * 2 * PI * 0.5))},
                   ears(-4 + 14 * max(0, s_(t * 2 * PI * 2 + 1)) ** 8, -4, 6))
    action(rig, S, 'Sit', cycle(75, f, 15))


def pose_lie(S, curl=0.0):
    A = S['anim'].get('lie', {})
    h = S['h']
    p = add({'loc': (0, 0, -A.get('dz', 0.62) * h), 'neck1': (A.get('neck', 20), 0, 25 * curl), 'neck2': (8, 0, 25 * curl),
             'head': (A.get('head', 18), 0, 20 * curl), 'pelvis': (0, 0, 12 * curl), 'spine': (0, 0, -18 * curl), 'chest': (0, 0, -18 * curl)},
            sym({'arm*': (-A.get('arm', 70), 0, 0), 'farm*': (A.get('farm', 15), 0, 0), 'fcan*': (A.get('fcan', 55), 0, 0),
                 'fhoof*': (A.get('fhoof', 10), 0, 0),
                 'thigh*': (-A.get('thigh', 70), 0, 0), 'shin*': (A.get('shin', 120), 0, 0), 'hcan*': (-A.get('hcan', 55), 0, 0),
                 'hhoof*': (A.get('hhoof', 20), 0, 0)}),
            tail_pose(S, A.get('tail', 15), 35 * curl, 1.1))
    return p


def lie_solved(rig, S, curl):
    A = S['anim'].get('lie', {})
    h = S['h']
    body = {'loc': (0, 0, -A.get('dz', 0.62) * h), 'neck1': (A.get('neck', 20), 0, 25 * curl), 'neck2': (8, 0, 25 * curl),
            'head': (A.get('head', 18), 0, 20 * curl), 'pelvis': (0, 0, 12 * curl), 'spine': (0, 0, -18 * curl), 'chest': (0, 0, -18 * curl)}
    body.update(tail_pose(S, A.get('tail', 15), 35 * curl, 1.1))
    gz = 0.012 * h / 0.38
    # Vorderläufe nach vorne gestreckt (Pfoten vor der Brust), Hinterläufe seitlich untergeschlagen
    sh = jp(S, 'shoulder')
    fl = (jp(S, 'shoulder') - jp(S, 'carpus')).length
    front = {s: Vector((sx * S['leg_x'] * 0.9 + (-0.4 if sx > 0 else 0.2) * curl * S['leg_x'], sh.y - fl * 0.55, gz)) for s, sx in (('L', 1), ('R', -1))}
    hip = jp(S, 'hip')
    hind = {s: Vector((sx * S['leg_x'] * (1.6 if sx > 0 else 1.2), hip.y - (jp(S, 'hip').z - jp(S, 'hock').z) * 0.6, gz)) for s, sx in (('L', 1), ('R', -1))}
    return ground_legs(rig, S, body, front, hind, hind_flat=True, front_flat=True)


def anim_sleep(rig, S):
    P = lie_solved(rig, S, S['anim'].get('curl', 1.0))
    def f(t):
        b = s_(t * 2 * PI)
        return add(P, {'spine': (1.5 * b, 0, 0), 'chest': (-1.5 * b, 0, 0), 'loc': (0, 0, 0.006 * S['h'] * b)},
                   tail_pose(S, 0, 4 * s_(t * 2 * PI * 0.5 + 1), 1.4), ears(-10 + 12 * max(0, s_(t * 2 * PI * 0.5)) ** 12, -10, 10))
    action(rig, S, 'Sleep', cycle(100, f, 10))
    L0 = lie_solved(rig, S, 0.0)
    def g(t):
        b = s_(t * 2 * PI)
        return add(L0, {'neck1': (-20, 0, 0), 'head': (-10, 0, 3 * s_(t * 2 * PI))},
                   {'spine': (1.0 * b, 0, 0), 'chest': (-1.0 * b, 0, 0)}, ears(-6, -6, 6))
    action(rig, S, 'Lie', cycle(75, g, 15))


def anim_pounce(rig, S):
    """Mäuselsprung (Fuchs): hoch und mit der Nase voran in den Schnee/das Gras"""
    h = S['h']
    crouch = add({'loc': (0, 0.05 * h, -0.15 * h), 'neck1': (25, 0, 0), 'head': (25, 0, 0), **ears(-35, -35, -10)},
                 sym({'thigh*': (-25, 0, 0), 'shin*': (35, 0, 0), 'hcan*': (-25, 0, 0), 'arm*': (-10, 0, 0), 'farm*': (15, 0, 0)}))
    up = add({'loc': (0, -0.4 * h, 0.85 * h), 'pelvis': (-35, 0, 0), 'neck1': (-10, 0, 0)}, tail_pose(S, -40, 0),
             sym({'thigh*': (45, 0, 0), 'hcan*': (30, 0, 0), 'arm*': (-60, 0, 0), 'fcan*': (90, 0, 0)}))
    dive = add({'loc': (0, -0.9 * h, 0.35 * h), 'pelvis': (45, 0, 0), 'neck1': (25, 0, 0), 'head': (20, 0, 0)}, tail_pose(S, -10, 0),
               sym({'arm*': (-55, 0, 0), 'farm*': (-15, 0, 0), 'thigh*': (40, 0, 0), 'shin*': (10, 0, 0)}))
    land = add({'loc': (0, -1.1 * h, -0.05 * h), 'pelvis': (12, 0, 0), 'neck1': (45, 0, 0), 'head': (20, 0, 0)},
               sym({'arm*': (15, 0, 0), 'farm*': (10, 0, 0)}))
    action(rig, S, 'Pounce', [(0, {}), (10, crouch), (16, crouch), (22, up), (28, dive), (32, land), (44, land), (54, {})])


def anim_bite(rig, S):
    """Zuschnappen (Tierfreund im Kampf)"""
    h = S['h']
    jaw_open = {'jaw': (-30, 0, 0)} if 'jaw' in S['J'] else {}
    a = add({'loc': (0, 0.04 * h, -0.03 * h), 'neck1': (-10, 0, 0), 'head': (-12, 0, 0), **ears(-30, -30, -8)},
            sym({'thigh*': (-12, 0, 0), 'shin*': (18, 0, 0)}), jaw_open)
    b = add({'loc': (0, -0.25 * h, 0.04 * h), 'neck1': (10, 0, 0), 'head': (8, 0, 0), 'pelvis': (-6, 0, 0), **ears(-35, -35, -8)},
            sym({'arm*': (-25, 0, 0), 'fcan*': (25, 0, 0), 'thigh*': (20, 0, 0)}))
    action(rig, S, 'Bite', [(0, {}), (5, a), (9, b), (13, b), (20, {})])


# ---------------------------------------------------------------------------
#  Hasen: Hoppeln, Rennen (Sprünge), Männchen machen, Fressen
# ---------------------------------------------------------------------------
def hare_anims(rig, S):
    h = S['h']
    A = S['anim']
    def breathe(t, amt=1.0):
        b = s_(t * 2 * PI * 1.6)
        return {'spine': (1.2 * b * amt, 0, 0), 'chest': (-1.2 * b * amt, 0, 0), 'loc': (0, 0, 0.006 * h * b * amt)}

    def nose_tw(t):
        return {'head': (2 * s_(t * 2 * PI * 8), 0, 0)}
    def idle(t):
        e = 20 * max(0, s_(t * 2 * PI * 2 + 1)) ** 8
        return add(breathe(t), nose_tw(t), ears(-4 + e, -4, 4))
    action(rig, S, 'Idle', cycle(60, idle, 20))
    look = [(0, {}), (10, {'neck1': (-6, 0, 18), 'head': (-4, 0, 14), **ears(-15, 15, 25)}), (26, {'neck1': (-6, 0, 18), 'head': (-4, 0, 16), **ears(-20, 15, 25)}),
            (34, {'neck1': (-6, 0, -18), 'head': (-4, 0, -14), **ears(15, -15, 25)}), (50, {'neck1': (-6, 0, -18), 'head': (-4, 0, -16)}), (60, {})]
    action(rig, S, 'IdleLook', [(f, add(idle(f / 60 % 1), p)) for f, p in look])
    # Ohren putzen / kratzen → als Variante: Ohren drehen und kurz zucken
    shift = [(0, {}), (6, ears(30, 30, 30)), (10, ears(-20, -20, 0)), (16, ears(30, -10, 30)), (30, {})]
    action(rig, S, 'IdleShift', [(f, add(idle(f / 60 % 1), p)) for f, p in shift])

    def eat(t):
        ch = s_(t * 2 * PI * 7)
        return add(breathe(t, 0.6), {'neck1': (25, 0, 0), 'neck2': (14, 0, 0), 'head': (18 + 4 * ch, 0, 0)},
                   sym({'arm*': (-10, 0, 0)}), ears(10, 10, 10))
    action(rig, S, 'Graze', cycle(50, eat, 10))

    # Männchen: auf den Hinterbeinen, Vorderpfoten hängen, Ohren hoch
    up = add({'loc': (0, 0.25 * h, A.get('up_z', 0.55) * h), 'pelvis': (-A.get('up_tilt', 60), 0, 0), 'spine': (-6, 0, 0), 'chest': (-4, 0, 0),
              'neck1': (40, 0, 0), 'neck2': (20, 0, 0), 'head': (8, 0, 0), **ears(-25, -25, -5)},
             sym({'thigh*': (-15, 0, 0), 'shin*': (65, 0, 0), 'hcan*': (-12, 0, 0), 'hhoof*': (0, 0, 0),
                  'arm*': (55, 0, 0), 'farm*': (25, 0, 0), 'fcan*': (40, 0, 0)}))
    heel = {s_: jp(S, 'hock', sx) for s_, sx in (('L', 1), ('R', -1))}
    up = ground_legs(rig, S, up, front=False, hind=heel, hind_flat=True)
    action(rig, S, 'Alert', [(0, {}), (6, up), (14, add(up, {'neck1': (0, 0, 15)})), (24, add(up, {'neck1': (0, 0, -15)})), (32, up)])
    action(rig, S, 'Sit', cycle(60, lambda t: add(up, breathe(t), nose_tw(t)), 10))

    def hop(n, dist, height, name, ear_back):
        def f(t):
            u = t
            # Absprung mit den Hinterbeinen, Landung auf den Vorderbeinen
            air = max(0, s_(u * 2 * PI))
            ext = s_(u * 2 * PI + 0.4)
            p = {'loc': (0, 0, height * h * air), 'pelvis': (-12 * ext, 0, 0), 'spine': (10 * ext, 0, 0), 'chest': (6 * ext, 0, 0),
                 'neck1': (-6 * ext, 0, 0), **ears(ear_back, ear_back, 0)}
            p.update(sym({'thigh*': (30 * ext + 10, 0, 0), 'shin*': (-25 * ext, 0, 0), 'hcan*': (35 * max(0, ext), 0, 0),
                          'hhoof*': (40 * max(0, ext), 0, 0),
                          'arm*': (-35 * ext, 0, 0), 'farm*': (-10 * ext, 0, 0), 'fcan*': (30 * max(0, -ext), 0, 0)}))
            return p
        action(rig, S, name, cycle(n, f, 12))
    hop(16, 0.3, A.get('hop_h', 0.18), 'Hop', -10)
    hop(10, 0.8, A.get('run_h', 0.3), 'Run', -45)
    # Gehen = langsames Hoppeln
    hop(22, 0.2, 0.1, 'Walk', -5)
    jump = [(0, {}), (5, add({'loc': (0, 0, -0.1 * h)}, sym({'thigh*': (-20, 0, 0), 'shin*': (30, 0, 0)}))),
            (10, add({'loc': (0, -0.4 * h, 0.9 * h), 'pelvis': (-20, 0, 0), **ears(-50, -50, 0)},
                     sym({'thigh*': (55, 0, 0), 'hcan*': (40, 0, 0), 'hhoof*': (40, 0, 0), 'arm*': (-50, 0, 0)}))),
            (16, add({'loc': (0, -0.8 * h, 0.5 * h), 'pelvis': (10, 0, 0)}, sym({'arm*': (-30, 0, 0), 'thigh*': (30, 0, 0)}))),
            (20, add({'loc': (0, -1.0 * h, 0)}, sym({'arm*': (10, 0, 0)}))), (26, {})]
    action(rig, S, 'Jump', jump)


# ---------------------------------------------------------------------------
#  Nager: Männchen (Ausschau), Fressen mit den Pfoten, Laufen in Sprüngen, Pfiff
# ---------------------------------------------------------------------------
def rodent_anims(rig, S):
    h = S['h']
    A = S['anim']
    tl = A.get('tail_rest', 0)
    def breathe(t, amt=1.0):
        b = s_(t * 2 * PI * 1.5)
        return {'spine': (1.2 * b * amt, 0, 0), 'chest': (-1.2 * b * amt, 0, 0), 'loc': (0, 0, 0.006 * h * b * amt)}
    def idle(t):
        return add(breathe(t), {'head': (3 * s_(t * 2 * PI * 6), 0, 4 * s_(t * 2 * PI))}, tail_pose(S, tl, 8 * s_(t * 2 * PI * 2), 1.1))
    action(rig, S, 'Idle', cycle(60, idle, 20))
    look = [(0, {}), (8, {'neck1': (-8, 0, 25), 'head': (-6, 0, 15)}), (22, {'neck1': (-8, 0, 25), 'head': (-6, 0, 18)}),
            (28, {'neck1': (-8, 0, -25), 'head': (-6, 0, -15)}), (44, {'neck1': (-8, 0, -25), 'head': (-6, 0, -18)}), (52, {})]
    action(rig, S, 'IdleLook', [(f, add(idle(f / 60 % 1), p)) for f, p in look])
    flick = [(0, {}), (4, tail_pose(S, tl - 25, 20)), (8, tail_pose(S, tl + 10, -20)), (12, tail_pose(S, tl - 25, 20)), (20, {})]
    action(rig, S, 'IdleShift', [(f, add(idle(f / 60 % 1), p)) for f, p in flick])
    up = add({'loc': (0, A.get('up_dy', 0.3) * h, A.get('up_z', 0.6) * h), 'pelvis': (-A.get('up_tilt', 70), 0, 0), 'spine': (-8, 0, 0),
              'chest': (-6, 0, 0), 'neck1': (45, 0, 0), 'neck2': (18, 0, 0), 'head': (10, 0, 0)},
             sym({'thigh*': (-30, 0, 0), 'shin*': (80, 0, 0), 'hcan*': (-35, 0, 0), 'hhoof*': (-10, 0, 0),
                  'arm*': (A.get('up_arm', 70), 0, 0), 'farm*': (A.get('up_farm', 60), 0, 0), 'fcan*': (A.get('up_fcan', 60), 0, 0)}),
             tail_pose(S, A.get('up_tail', 30), 0, 1.0))
    heel = {s_: jp(S, 'hock', sx) + Vector((0, 0, -jp(S, 'hock').z + 0.004)) for s_, sx in (('L', 1), ('R', -1))}
    up = ground_legs(rig, S, up, front=False, hind=heel, hind_flat=True)
    action(rig, S, 'Alert', [(0, {}), (5, up), (12, add(up, {'neck1': (0, 0, 20)})), (20, add(up, {'neck1': (0, 0, -20)})), (28, up)])
    action(rig, S, 'Sit', cycle(60, lambda t: add(up, breathe(t), {'neck1': (0, 0, 10 * s_(t * 2 * PI))}), 12))
    # Fressen: aufrecht, Pfoten zum Maul, kauen
    def eat(t):
        ch = s_(t * 2 * PI * 8)
        return add(up, breathe(t, 0.5), {'neck1': (8, 0, 0), 'head': (12 + 4 * ch, 0, 0)},
                   sym({'arm*': (25, 0, -8), 'farm*': (35 + 4 * ch, 0, 0), 'fcan*': (20, 0, 0)}))
    action(rig, S, 'Graze', cycle(40, eat, 10))
    # Pfiff (Murmeltier/Präriehund): aufrecht, Kopf hoch, Maul auf
    whistle = [(0, up), (4, add(up, {'neck1': (-15, 0, 0), 'head': (-25, 0, 0), 'pelvis': (-6, 0, 0)}, {'jaw': (-25, 0, 0)} if 'jaw' in S['J'] else {})),
               (8, up), (12, add(up, {'neck1': (-15, 0, 0), 'head': (-25, 0, 0)}, {'jaw': (-25, 0, 0)} if 'jaw' in S['J'] else {})), (20, up)]
    action(rig, S, 'Call', whistle)

    def bound(n, height, name, swing):
        def f(t):
            air = max(0, s_(t * 2 * PI))
            ext = s_(t * 2 * PI + 0.5)
            p = {'loc': (0, 0, height * h * air), 'pelvis': (-14 * ext, 0, 0), 'spine': (14 * ext, 0, 0), 'chest': (6 * ext, 0, 0),
                 'neck1': (-6 * ext, 0, 0)}
            p.update(sym({'thigh*': (swing * ext + 5, 0, 0), 'shin*': (-swing * 0.6 * ext, 0, 0), 'hcan*': (swing * 0.6 * max(0, ext), 0, 0),
                          'arm*': (-swing * 0.8 * ext, 0, 0), 'farm*': (-swing * 0.3 * ext, 0, 0), 'fcan*': (swing * 0.7 * max(0, -ext), 0, 0)}))
            p.update(tail_pose(S, tl + A.get('tail_run', -10) + 10 * ext, 0, 1.0))
            return p
        action(rig, S, name, cycle(n, f, 12))
    bound(9, 0.22, 'Run', 35)
    def walk(t):
        p = legs({'hL': 0, 'fL': 0.25, 'hR': 0.5, 'fR': 0.75}, 0.6, 22, 40, t)
        p.update(add(p, {'loc': (0, 0, 0.015 * h * s_(t * 4 * PI))}, tail_pose(S, tl, 6 * s_(t * 2 * PI), 1.2)))
        return p
    action(rig, S, 'Walk', cycle(14, walk, 14))
    # Klettern (Eichhörnchen am Stamm): wie Laufen, nur Beine weit gespreizt (die Drehung macht das Spiel)
    def climb(t):
        ext = s_(t * 2 * PI)
        p = sym({'thigh*': (35 * ext, 0, -20), 'shin*': (-20 * ext, 0, 0), 'arm*': (-40 * ext, 0, 25), 'farm*': (-20 * ext, 0, 0)})
        p.update({'pelvis': (-10 * ext, 0, 0), 'spine': (10 * ext, 0, 0), 'loc': (0, 0, 0)}, )
        p.update(tail_pose(S, tl - 20, 10 * ext, 1.0))
        return p
    action(rig, S, 'Climb', cycle(10, climb, 10))


# ---------------------------------------------------------------------------
#  Eidechse: Liegestütz, Züngeln, Laufen mit S-Welle
# ---------------------------------------------------------------------------
def lizard_anims(rig, S):
    h = S['h']
    n = len(S['tail']) - 1
    def wave(t, amp, ph=0):
        w = {'pelvis': (0, 0, amp * s_(t * 2 * PI + ph)), 'spine': (0, 0, -amp * s_(t * 2 * PI + ph + 0.8)),
             'chest': (0, 0, -amp * 0.6 * s_(t * 2 * PI + ph + 1.6)), 'neck1': (0, 0, amp * 0.5 * s_(t * 2 * PI + ph + 2.2))}
        for i in range(n):
            w[f'tail{i + 1}'] = (0, 0, amp * 1.2 * s_(t * 2 * PI + ph - 1.0 - i * 0.7))
        return w
    def idle(t):
        b = s_(t * 2 * PI * 2)
        return add(wave(t, 2), {'chest': (1.5 * b, 0, 0), 'head': (0, 0, 4 * s_(t * 2 * PI))})
    action(rig, S, 'Idle', cycle(60, idle, 20))
    push = add({'loc': (0, 0, 0.5 * h), 'chest': (-12, 0, 0), 'neck1': (-10, 0, 0)},
               sym({'arm*': (0, 0, 0), 'farm*': (0, -35, 0)}))
    action(rig, S, 'IdleShift', [(0, {}), (5, push), (9, {}), (14, push), (18, {}), (23, push), (28, {}), (40, {})])
    look = [(0, {}), (6, {'neck1': (-10, 0, 25), 'head': (-6, 0, 15)}), (20, {'neck1': (-10, 0, 25)}), (24, {'neck1': (-10, 0, -25), 'head': (-6, 0, -15)}), (40, {})]
    action(rig, S, 'IdleLook', look)
    action(rig, S, 'Alert', [(0, {}), (4, add(push, {'neck1': (-20, 0, 0)})), (20, add(push, {'neck1': (-20, 0, 0)}))])
    def walk(n_, amp, swing, name):
        def f(t):
            p = wave(t, amp)
            for k, o in (('fL', 0), ('hR', 0), ('fR', 0.5), ('hL', 0.5)):
                sd = 1 if k[1] == 'L' else -1
                ph = (t + o) % 1
                st = ph < 0.55
                u = (ph / 0.55) if st else (1 - (ph - 0.55) / 0.45)
                yaw = swing * (u * 2 - 1) * (1 if k[0] == 'f' else -1)
                lift = 0 if st else 25 * s_((ph - 0.55) / 0.45 * PI)
                b = 'arm' if k[0] == 'f' else 'thigh'
                b2 = 'farm' if k[0] == 'f' else 'shin'
                p[f'{b}.{k[1]}'] = (0, -sd * lift, -sd * yaw)
                p[f'{b2}.{k[1]}'] = (0, sd * lift * 0.6, 0)
            return p
        action(rig, S, name, cycle(n_, f, 12))
    walk(16, 10, 30, 'Walk')
    walk(8, 16, 38, 'Run')


# ---------------------------------------------------------------------------
#  Vierbeiner bauen
# ---------------------------------------------------------------------------
def build_quad(S):
    body = meta_mesh(S['name'], S['shapes'](S), S['res'], S['tris_lod'] if LOD else S['tris'])
    paint(body, S['fur'], S['paint'](S))
    rigid, auto = [], []
    if S.get('ear'):
        for side in (1, -1):
            rigid.append((ear(S, side), 'ear.L' if side > 0 else 'ear.R'))
    rigid.append((eyes(S), 'head'))
    n = nose(S)
    if n:
        rigid.append((n, 'head'))
    for fn in S.get('extras', ()):
        for ob, bone in fn(S):
            (auto.append(ob) if bone == 'auto' else rigid.append((ob, bone)))
    if S.get('furs'):
        auto.append(fur_cards(S, S['furs'](S)))
    rig = make_rig(S['name'], quad_bones(S))
    S['_rest'] = {b.name: b.matrix_local.to_quaternion() for b in rig.data.bones}
    bind(rig, body, rigid, auto)
    S['family'](rig, S)
    parts = [body] + [r[0] for r in rigid] + auto
    tri = {p.name: sum(len(f.vertices) - 2 for f in p.data.polygons) for p in parts}
    print('Dreiecke:', tri, 'gesamt', sum(tri.values()))
    return rig


# =============================================================================
#  BAUPLÄNE
# =============================================================================
def side_rule(S, z_max):
    """Beine innen (für Farbregeln)"""
    return lambda c, n: c.z < z_max and abs(c.x) < S['leg_x'] - 0.004 and abs(c.x) > 0.01


# ----------------------------- Fuchs ----------------------------------------
def fox_spec(name='fuchs', variant='fox'):
    wolf, cat, dog = variant == 'wolf', variant == 'cat', variant == 'dog'
    J = {
        'hip': (0.22, 0.33), 'stifle': (0.15, 0.21), 'hock': (0.27, 0.115), 'hfet': (0.255, 0.024), 'htoe': (0.228, 0.0),
        'shoulder': (-0.17, 0.29), 'elbow': (-0.13, 0.185), 'carpus': (-0.148, 0.055), 'ffet': (-0.155, 0.02), 'ftoe': (-0.178, 0.0),
        'pelvis': (0.24, 0.37), 'mid': (0.03, 0.375), 'chest': (-0.15, 0.38), 'neck0': (-0.2, 0.37), 'neck1': (-0.265, 0.43),
        'head': (-0.305, 0.47), 'skull': (-0.325, 0.48), 'snout': (-0.46, 0.445), 'jaw': (-0.33, 0.445), 'chin': (-0.43, 0.43),
        'tail0': (0.27, 0.36), 'tail1': (0.38, 0.3), 'tail2': (0.5, 0.25), 'tail3': (0.63, 0.22),
    }
    if wolf:     # längere Beine, tiefer Brustkorb, breiter Kopf (Maßstab im Spiel ×1,9)
        J = {k: (v[0], v[1] * 1.08 if v[1] > 0.02 else v[1]) for k, v in J.items()}
        J.update({'tail1': (0.36, 0.3), 'tail2': (0.43, 0.22), 'tail3': (0.5, 0.15), 'neck0': (-0.2, 0.39), 'neck1': (-0.25, 0.43),
                  'head': (-0.285, 0.455), 'skull': (-0.305, 0.465), 'snout': (-0.44, 0.43), 'jaw': (-0.31, 0.435), 'chin': (-0.41, 0.415)})
    if cat:      # runder Kopf, kurze Schnauze, langer dünner Schwanz (Maßstab ×0,62)
        J.update({'skull': (-0.32, 0.5), 'head': (-0.3, 0.48), 'snout': (-0.39, 0.475), 'jaw': (-0.33, 0.46), 'chin': (-0.38, 0.455),
                  'neck1': (-0.26, 0.44), 'tail0': (0.27, 0.37), 'tail1': (0.36, 0.42), 'tail2': (0.43, 0.52), 'tail3': (0.45, 0.63)})
    if dog:      # Hofhund: kräftiger als der Fuchs, kürzere Schnauze, Schwanz nach oben gebogen (Maßstab ×1,7)
        J = {k: (v[0], v[1] * 1.05 if v[1] > 0.02 else v[1]) for k, v in J.items()}
        J.update({'snout': (-0.43, 0.455), 'chin': (-0.41, 0.435), 'tail1': (0.33, 0.42), 'tail2': (0.38, 0.5), 'tail3': (0.36, 0.57)})
    fur = {'fox': 'furFox', 'wolf': 'furWolf', 'cat': 'furCat', 'dog': 'furDog'}[variant]
    S = dict(name=name, J=J, leg_x=0.048, h=0.38 * (1.08 if wolf else 1), res=0.0042, tris=6500, tris_lod=2200, fur=fur,
             tail=['tail0', 'tail1', 'tail2', 'tail3'], family=quad_anims, variant=variant)

    def shapes(S):
        E = Shp(); P = lambda n, s=0: jp(S, n, s)
        E.ell((0, -0.11, 0.31), (0.074, 0.13, 0.094))          # Brustkorb (tief)
        E.ell((0, 0.04, 0.33), (0.062, 0.12, 0.066))           # Bauch (schlank)
        E.ell((0, 0.19, 0.33), (0.07, 0.085, 0.078))           # Keule
        E.ell((0, -0.2, 0.3), (0.05, 0.05, 0.075))             # Vorbrust
        for sx in (1, -1):
            E.ell((sx * 0.042, -0.16, 0.3), (0.035, 0.06, 0.07), (0.3, 0, 0))     # Schulter
            E.ell((sx * 0.04, 0.2, 0.29), (0.04, 0.075, 0.075), (-0.3, 0, 0))     # Oberschenkel
        E.cap(P('neck0') + Vector((0, 0.03, -0.035)), P('neck1'), 0.05)
        E.cap(P('neck1'), P('head') + Vector((0, 0.01, -0.01)), 0.042)
        sk = P('skull')
        v = S['variant']
        if v == 'cat':
            E.ell(sk + Vector((0, 0.008, 0.0)), (0.05, 0.05, 0.045))
            E.ell(sk + Vector((0, -0.028, -0.016)), (0.046, 0.032, 0.032))               # Wangen
            E.ell(P('snout') + Vector((0, 0.018, -0.006)), (0.022, 0.02, 0.018))          # kurze Schnauze
            E.cap(sk + Vector((0, -0.035, -0.032)), P('chin'), 0.011)
        else:
            w = 1.25 if v == 'wolf' else 1.0
            E.ell(sk + Vector((0, 0.012, 0.0)), (0.048 * w, 0.052, 0.042 * w))
            E.ell(sk + Vector((0, -0.03, -0.018)), (0.05 * w, 0.04, 0.034 * w))           # Wangen
            E.cap(sk + Vector((0, -0.05, -0.02)), P('snout') + Vector((0, 0.01, -0.004)), 0.017 * w ** 1.6)  # Schnauze
            E.cap(sk + Vector((0, -0.04, -0.038)), P('chin'), 0.012 * w)                  # Unterkiefer
        tl = [P(n) for n in S['tail']]
        if v == 'cat':
            E.tube([tl[0], tl[1], tl[2], tl[3], tl[3] + (tl[3] - tl[2]) * 0.3], [0.014, 0.013, 0.012, 0.011, 0.009])
        elif v == 'wolf':
            E.tube([tl[0], tl[1], tl[2], tl[3], tl[3] + (tl[3] - tl[2]) * 0.3], [0.02, 0.034, 0.036, 0.028, 0.01])
            E.cap(P('neck0') + Vector((0, 0.02, -0.03)), P('neck1') + Vector((0, 0.01, -0.01)), 0.072)   # kräftiger Nacken
            E.ell(P('neck1') + Vector((0, 0.02, -0.03)), (0.062, 0.05, 0.065))                            # Halskrause
            E.ell((0, -0.13, 0.3), (0.08, 0.12, 0.1))
        elif v == 'dog':
            E.tube([tl[0], tl[1], tl[2], tl[3]], [0.02, 0.024, 0.022, 0.012])
            E.ell((0, -0.13, 0.31), (0.08, 0.125, 0.1))                                          # breitere Brust
        else:   # buschiger Fuchsschwanz
            E.tube([tl[0], tl[1], tl[2], tl[3], tl[3] + (tl[3] - tl[2]) * 0.35], [0.022, 0.042, 0.046, 0.036, 0.012])
        for sx in (1, -1):
            Q = lambda n: P(n, sx)
            E.cap(Q('shoulder'), Q('elbow'), 0.026)
            E.cap(Q('elbow'), Q('carpus') + Vector((0, 0, 0.04)), 0.017)
            E.cap(Q('carpus') + Vector((0, 0, 0.04)), Q('ffet'), 0.011)
            E.ell(Q('ftoe') + Vector((0, 0.008, 0.011)), (0.015, 0.022, 0.011))    # Pfote
            E.cap(Q('hip'), Q('stifle'), 0.034)
            E.cap(Q('stifle'), Q('hock') + Vector((0, -0.01, 0.025)), 0.02)
            E.cap(Q('hock') + Vector((0, -0.01, 0.025)), Q('hock'), 0.013)
            E.cap(Q('hock'), Q('hfet'), 0.0115)
            E.ell(Q('htoe') + Vector((0, 0.01, 0.011)), (0.015, 0.024, 0.011))
        return E
    S['shapes'] = shapes

    def paint_rules(S):
        f0 = S['fur']
        v = S['variant']
        if v == 'cat':   # getigert: Streifen quer über Rücken und Flanken, Ringe am Schwanz, heller Bauch/Kinn
            return [
                (f0 + 'Light', lambda c, n: c.y < -0.25 and c.z < 0.47 and n.z < 0.1 and abs(c.x) < 0.04),
                (f0 + 'Light', lambda c, n: abs(c.y) < 0.2 and n.z < -0.5 and c.z < 0.3),
                (f0 + 'Light', lambda c, n: c.z < 0.06 and abs(c.x) > 0.02),
                (f0 + 'Stripe', lambda c, n: c.y > 0.27 and math.sin(c.z * 160 + c.y * 60) > 0.35),
                (f0 + 'Stripe', lambda c, n: -0.2 < c.y < 0.28 and c.z > 0.27 and math.sin(c.y * 90 + abs(c.x) * 40) > 0.3),
                (f0 + 'Stripe', lambda c, n: c.y < -0.27 and c.z > 0.49 and n.z > 0.4 and math.sin(c.x * 260) > 0.2),
                (f0 + 'Stripe', lambda c, n: c.z < 0.25 and c.z > 0.06 and math.sin(c.z * 150) > 0.5 and abs(c.x) > 0.02),
            ]
        if v == 'wolf':   # grau, dunkler Sattel und Rücken, helle Unterseite und Maske
            return [
                (f0 + 'Light', lambda c, n: c.y < -0.25 and c.z < 0.5 and n.z < 0.1 and c.y > -0.47 and abs(c.x) < 0.05),
                (f0 + 'Light', lambda c, n: abs(c.y) < 0.22 and n.z < -0.45 and c.z < 0.33),
                (f0 + 'Light', lambda c, n: c.z < 0.2 and abs(c.x) > 0.015 and n.x * (1 if c.x > 0 else -1) < 0.2),
                (f0 + 'Dark', lambda c, n: c.y > 0.46),
                (f0 + 'Back', lambda c, n: c.z > 0.34 and n.z > 0.55 and -0.3 < c.y < 0.5),
                (f0 + 'Back', lambda c, n: c.y < -0.3 and c.z > 0.5 and n.z > 0.6),
            ]
        if v == 'dog':   # braun, weiße Brust, Blesse und Pfoten
            return [
                (f0 + 'Sock', lambda c, n: c.z < 0.08),
                (f0 + 'Light', lambda c, n: c.y < -0.18 and c.y > -0.3 and c.z < 0.4 and n.y < 0.1 and abs(c.x) < 0.05),
                (f0 + 'Light', lambda c, n: c.y < -0.36 and abs(c.x) < 0.012 and n.z > 0.2),
                (f0 + 'Light', lambda c, n: c.y < -0.38 and c.z < 0.455),
                (f0 + 'Tip', lambda c, n: c.y > 0.3 and c.z > 0.55),
                (f0 + 'Back', lambda c, n: c.z > 0.37 and n.z > 0.6 and -0.2 < c.y < 0.3),
            ]
        sy = J['snout'][0]
        return [
            (f0 + 'Sock', lambda c, n: c.z < 0.15 and abs(c.y) > 0.08 and abs(c.y) < 0.32 and abs(c.x) > 0.02),
            (f0 + 'Tip', lambda c, n: c.y > 0.6),
            (f0 + 'Light', lambda c, n: c.y < -0.25 and c.z < 0.47 and n.z < 0.2 and c.y > -0.47 and abs(c.x) < 0.05),   # Kehle/Kinn/Wangen
            (f0 + 'Light', lambda c, n: c.y < -0.12 and c.y > -0.26 and c.z < 0.33 and n.y < 0.2 and n.z < 0.3),     # Brust
            (f0 + 'Light', lambda c, n: abs(c.y) < 0.2 and n.z < -0.55 and c.z < 0.3),                             # Bauch
            (f0 + 'Back', lambda c, n: c.z > 0.36 and n.z > 0.75 and -0.15 < c.y < 0.55),
        ]
    S['paint'] = paint_rules
    S['ear'] = dict(L=0.075, w=0.034, cup=0.35, shape='tri', base=(0.026, 0.02, 0.036), rot=(-12, 18, 15),
                    mat='furFoxBack', inner='furFoxLight', tip='furFoxSock', tip_from=0.62)
    S['eye'] = dict(off=(0.026, -0.03, 0.012), dir=(0.55, -0.82, 0.15), r=0.0085, iris='irisAmber', pupil=(0.18, 0.55), lid=False)
    S['nose'] = dict(off=(0, -0.004, 0.006), r=(0.0085, 0.007, 0.007))
    S['extras'] = [lambda S: [(claws(S, 0.008, 0.0018, 4, 0.006), 'auto')]]
    if wolf:
        S['ear'] = dict(L=0.072, w=0.042, cup=0.35, shape='tri', base=(0.032, 0.024, 0.036), rot=(-8, 14, 12),
                        mat='furWolfBack', inner='furWolfLight')
        S['eye'] = dict(off=(0.03, -0.032, 0.014), dir=(0.5, -0.85, 0.12), r=0.0085, iris='irisAmber', pupil=(0.42, 0.42))
        S['nose'] = dict(off=(0, -0.006, 0.008), r=(0.011, 0.009, 0.009))
        S['extras'] = [lambda S: [(claws(S, 0.009, 0.0022, 4, 0.007), 'auto')], wolf_leaves]
    if cat:
        S['ear'] = dict(L=0.045, w=0.032, cup=0.4, shape='tri', base=(0.03, 0.016, 0.033), rot=(-6, 12, 10),
                        mat='furCat', inner='nosePink')
        S['eye'] = dict(off=(0.025, -0.036, 0.012), dir=(0.42, -0.9, 0.05), r=0.011, iris='irisGreen', pupil=(0.14, 0.7))
        S['nose'] = dict(off=(0, -0.002, 0.007), r=(0.006, 0.004, 0.004), mat='nosePink')
        S['extras'] = []

    def furs(S):
        P = lambda n: jp(S, n)
        tl = [P(n) for n in S['tail']]
        sk = P('skull')
        return [
            dict(path=[P('neck0') + Vector((0, 0.03, -0.03)), P('neck1'), P('head')], r=[0.05, 0.045, 0.04], n=40, len=(0.022, 0.036),
                 ang=(-2.7, 2.7), back=1.0, droop=0.25, out=0.3, w=0.011, mat='furFox', sink=0.8),
            dict(path=[P('neck0') + Vector((0, -0.02, -0.06)), P('neck1') + Vector((0, 0, -0.04))], r=[0.03, 0.025], n=24, len=(0.022, 0.034),
                 ang=(2.2, 4.0), back=0.6, droop=0.6, out=0.35, w=0.011, mat='furFoxLight', sink=0.8),
            dict(path=[sk + Vector((0, -0.025, -0.022)), sk + Vector((0, 0.012, -0.03))], r=[0.045, 0.04], n=20,
                 len=(0.016, 0.026), ang=(1.4, 2.3), back=0.9, droop=0.4, out=0.35, w=0.009, mat='furFoxLight'),
            dict(path=[sk + Vector((0, -0.025, -0.022)), sk + Vector((0, 0.012, -0.03))], r=[0.045, 0.04], n=20,
                 len=(0.016, 0.026), ang=(-2.3, -1.4), back=0.9, droop=0.4, out=0.35, w=0.009, mat='furFoxLight'),
            dict(path=tl, r=[0.025, 0.045, 0.045, 0.03], n=70, len=(0.03, 0.05), ang=(-3.1, 3.1), back=1.2, droop=0.05, out=0.3,
                 w=0.012, mat='furFox', sink=0.75),
            dict(path=[tl[3] + Vector((0, -0.03, 0)), tl[3] + Vector((0, 0.04, -0.01))], r=[0.03, 0.015], n=20, len=(0.025, 0.04),
                 ang=(-3.1, 3.1), back=1.2, droop=0.05, out=0.3, w=0.011, mat='furFoxTip', sink=0.75),
        ]
    S['furs'] = furs
    if wolf:
        def furs_w(S):
            P = lambda n: jp(S, n)
            tl = [P(n) for n in S['tail']]
            sk = P('skull')
            return [
                dict(path=[P('neck0') + Vector((0, 0.03, -0.02)), P('neck1'), P('head')], r=[0.065, 0.06, 0.05], n=70, len=(0.03, 0.05),
                     ang=(-2.8, 2.8), back=1.0, droop=0.3, out=0.35, w=0.013, mat='furWolf', sink=0.8),
                dict(path=[P('chest') + Vector((0, 0, 0.0)), P('mid') + Vector((0, 0.05, 0.0))], r=[0.07, 0.06], n=40, len=(0.025, 0.04),
                     ang=(-0.9, 0.9), back=1.2, droop=0.15, out=0.25, w=0.013, mat='furWolfBack', sink=0.85),
                dict(path=[sk + Vector((0, -0.02, -0.025)), sk + Vector((0, 0.02, -0.035))], r=[0.055, 0.05], n=30,
                     len=(0.02, 0.032), ang=(-2.4, 2.4), back=0.9, droop=0.4, out=0.35, w=0.011, mat='furWolfLight'),
                dict(path=tl, r=[0.02, 0.034, 0.034, 0.024], n=50, len=(0.03, 0.05), ang=(-3.1, 3.1), back=1.2, droop=0.05, out=0.3,
                     w=0.012, mat='furWolf', sink=0.75),
            ]
        S['furs'] = furs_w
    if dog:
        S['ear'] = dict(L=0.06, w=0.04, cup=0.25, shape='leaf', base=(0.032, 0.02, 0.03), rot=(40, 30, 10),
                        mat='furDogBack', inner='furDogLight')        # Kippohren
        S['eye'] = dict(off=(0.028, -0.032, 0.012), dir=(0.5, -0.85, 0.12), r=0.0095, iris='irisBrown', pupil=(0.5, 0.5))
        S['nose'] = dict(off=(0, -0.004, 0.006), r=(0.0095, 0.008, 0.008))
        S['extras'] = [lambda S: [(claws(S, 0.008, 0.002, 4, 0.006), 'auto')]]
        S['furs'] = lambda S: [dict(path=[jp(S, 'neck0') + Vector((0, 0.03, -0.03)), jp(S, 'neck1')], r=[0.055, 0.05], n=30,
                                    len=(0.02, 0.03), ang=(-2.6, 2.6), back=1.0, droop=0.3, out=0.3, w=0.011, mat='furDog', sink=0.8)]
    if cat:
        def furs_c(S):
            P = lambda n: jp(S, n)
            sk = P('skull')
            return [dict(path=[sk + Vector((0, -0.02, -0.02)), sk + Vector((0, 0.01, -0.025))], r=[0.048, 0.045], n=24,
                         len=(0.012, 0.02), ang=(-2.4, 2.4), back=0.9, droop=0.4, out=0.35, w=0.008, mat='furCatLight')]
        S['furs'] = furs_c
    S['anim'] = dict(tail_rest=-8, tail_sway=6, graze_neck=(55, 30, 20), walk=(20, 45), trot=(26, 60), run=(42, 80),
                     walk_n=24, trot_n=14, run_n=11, flex=12, tail_alert=-15, tail_run=10,
                     sit=dict(tilt=38, dy=0.12, dz=-0.3, paw_dy=0.2, neck=6, head=14),
                     lie=dict(dz=0.62, arm=70, farm=12, fcan=50, thigh=72, shin=125, hcan=55),
                     curl=1.0, extra=(anim_sit, anim_sleep, anim_pounce, anim_bite))
    if dog:
        S['anim'].update(tail_rest=25, tail_sway=18, tail_alert=-40, tail_run=-10, extra=(anim_sit, anim_sleep, anim_bite))
    if wolf:
        S['anim'].update(tail_rest=10, tail_sway=4, tail_run=0, extra=(anim_sit, anim_sleep, anim_bite, anim_howl))
    if cat:
        S['anim'].update(tail_rest=-35, tail_sway=12, tail_alert=-30, tail_run=-20, extra=(anim_sit, anim_sleep, anim_pounce))
        S['anim']['lie'] = dict(S['anim']['lie'], tail=-40)   # Schwanz liegt beim Ruhen um den Körper
    return S


def wolf_leaves(S):
    """Waldwolf der Druidin: Moosblätter an Hals und Rücken, einige leuchten (Erkennungszeichen im Kampf)"""
    rnd = random.Random(5)
    bm = bmesh.new()
    P = lambda n: jp(S, n)
    spots = [(P('neck0').lerp(P('neck1'), u), 0.062) for u in (0.1, 0.4, 0.7)] + [(P('chest').lerp(P('pelvis'), u), 0.075) for u in (0.0, 0.25, 0.5, 0.75)]
    for c, r in spots:
        for k in range(3 if LOD else 5):
            ang = rnd.uniform(-1.3, 1.3)
            root = c + Vector((math.sin(ang) * r, 0, math.cos(ang) * r * 0.95)) + Vector((0, rnd.uniform(-0.02, 0.02), 0))
            d = Vector((math.sin(ang) * 0.5, rnd.uniform(0.6, 1.0), math.cos(ang) * 0.3)).normalized()
            sd = d.cross(Vector((math.sin(ang), 0, math.cos(ang)))).normalized()
            L, W = rnd.uniform(0.035, 0.055), rnd.uniform(0.012, 0.018)
            mi = 1 if rnd.random() < 0.35 else 0
            pts = [root, root + d * L * 0.3 + sd * W, root + d * L * 0.7 + sd * W * 0.8, root + d * L, root + d * L * 0.7 - sd * W * 0.8, root + d * L * 0.3 - sd * W]
            vs = [bm.verts.new(p) for p in pts]
            f = bm.faces.new(vs); f.material_index = mi
            vs2 = [bm.verts.new(p + Vector((0, 0, -0.0005))) for p in reversed(pts)]
            f = bm.faces.new(vs2); f.material_index = mi
    return [(bm_obj('leaves', bm, ['leafWolf', 'glowLeaf'], smooth=False), 'auto')]


def anim_howl(rig, S):
    sit = None
    h = S['h']
    A = S['anim'].get('sit', {})
    body = {'loc': (0, A.get('dy', 0.1) * h, A.get('dz', -0.3) * h), 'pelvis': (-A.get('tilt', 40), 0, 0),
            'spine': (2, 0, 0), 'chest': (-4, 0, 0), 'neck1': (-35, 0, 0), 'neck2': (-25, 0, 0), 'head': (-25, 0, 0), **ears(-25, -25, -5)}
    body.update(tail_pose(S, 20, 10, 1.0))
    hip = jp(S, 'hip')
    hind = {s: Vector((sx * S['leg_x'] * 1.1, hip.y, 0.012)) for s, sx in (('L', 1), ('R', -1))}
    front = {s: jp(S, 'ffet', sx) + Vector((0, A.get('paw_dy', 0.05) * h, 0)) for s, sx in (('L', 1), ('R', -1))}
    P = ground_legs(rig, S, body, front, hind, hind_flat=True)
    jaw = {'jaw': (-22, 0, 0)}
    action(rig, S, 'Howl', [(0, P), (10, add(P, jaw)), (40, add(P, jaw, {'head': (-4, 0, 0)})), (50, P)])


# ----------------------------- Hasen -----------------------------------------
def hare_spec(name='kaninchen', variant='rabbit'):
    """Kaninchen (Wald), Präriehase (Wüste, lange Ohren und Läufe), Schneehase (weiß, schwarze Ohrspitzen)"""
    jack, snow = variant == 'jack', variant == 'snow'
    J = {
        'hip': (0.105, 0.13), 'stifle': (0.04, 0.075), 'hock': (0.13, 0.022), 'hfet': (0.045, 0.008), 'htoe': (0.008, 0.0),
        'shoulder': (-0.085, 0.12), 'elbow': (-0.08, 0.072), 'carpus': (-0.098, 0.026), 'ffet': (-0.103, 0.008), 'ftoe': (-0.122, 0.0),
        'pelvis': (0.12, 0.165), 'mid': (0.02, 0.175), 'chest': (-0.065, 0.165), 'neck0': (-0.095, 0.165), 'neck1': (-0.125, 0.19),
        'head': (-0.145, 0.21), 'skull': (-0.155, 0.222), 'snout': (-0.222, 0.2), 'tail0': (0.15, 0.145), 'tail1': (0.172, 0.155),
    }
    if jack:   # längere Vorderläufe, schlanker
        J.update({'carpus': (-0.1, 0.03), 'elbow': (-0.082, 0.08)})
    fur = {'rabbit': 'furRabbit', 'jack': 'furJack', 'snow': 'furSnow'}[variant]
    S = dict(name=name, J=J, leg_x=0.032, h=0.2, res=0.0024, tris=5000, tris_lod=1800, fur=fur, tail=['tail0', 'tail1'],
             family=hare_anims, variant=variant)

    def shapes(S):
        E = Shp(); P = lambda n, s=0: jp(S, n, s)
        E.ell((0, 0.065, 0.12), (0.068, 0.085, 0.074))          # runde Keule
        E.ell((0, -0.02, 0.125), (0.056, 0.08, 0.06))           # Bauch
        E.ell((0, -0.07, 0.12), (0.05, 0.055, 0.058))           # Brust
        for sx in (1, -1):
            E.ell((sx * 0.036, 0.075, 0.085), (0.03, 0.065, 0.06), (-0.3, 0, 0))   # Oberschenkel
        E.cap(P('neck0') + Vector((0, 0.01, -0.02)), P('neck1'), 0.035)
        sk = P('skull')
        E.ell(sk + Vector((0, 0.006, 0)), (0.034, 0.042, 0.034))
        E.ell(sk + Vector((0, -0.035, -0.014)), (0.026, 0.032, 0.024))                 # Schnauze
        E.ell(sk + Vector((sx * 0, -0.02, -0.02)), (0.03, 0.025, 0.022))
        E.ell(P('tail1') + Vector((0, 0.004, 0.006)), (0.02, 0.018, 0.02))              # Blume (Schwanz)
        for sx in (1, -1):
            Q = lambda n: P(n, sx)
            E.cap(Q('shoulder'), Q('elbow'), 0.015)
            E.cap(Q('elbow'), Q('carpus'), 0.01)
            E.cap(Q('carpus'), Q('ftoe') + Vector((0, 0.004, 0.006)), 0.008)
            E.cap(Q('stifle'), Q('hock') + Vector((0, -0.01, 0.008)), 0.015)
            E.cap(Q('hock'), Q('htoe') + Vector((0, 0.004, 0.006)), 0.0105 if not snow else 0.014)  # langer Hinterfuß
        return E
    S['shapes'] = shapes

    def paint_rules(S):
        f0 = S['fur']
        return [
            (f0 + 'Tail', lambda c, n: c.y > 0.155 and c.z > 0.11),
            (f0 + 'Light', lambda c, n: n.z < -0.5 and c.z < 0.12 and abs(c.y) < 0.1),
            (f0 + 'Light', lambda c, n: c.y < -0.14 and c.z < 0.2 and n.z < 0.0),                  # Kinn/Kehle
            (f0 + 'Light', lambda c, n: c.y < -0.12 and abs(c.x) > 0.02 and abs(c.z - 0.215) < 0.012 and abs(n.x) > 0.6),   # Augenring
            ('nosePink' if variant != 'snow' else 'nosePink', lambda c, n: c.y < -0.222 and c.z > 0.2 and n.y < -0.75 and abs(c.x) < 0.008),
            (f0 + 'Back', lambda c, n: n.z > 0.7 and c.z > 0.17),
        ]
    S['paint'] = paint_rules
    L = 0.15 if jack else 0.09 if snow else 0.1
    S['ear'] = dict(L=L, w=0.024 if not jack else 0.03, cup=0.4, shape='leaf', base=(0.013, 0.025, 0.026), rot=(-18, 8, 10),
                    mat=fur + 'Back', inner='earInner', tip=(fur + 'Tip') if (jack or snow) else None, tip_from=0.82)
    S['eye'] = dict(off=(0.026, -0.016, 0.01), dir=(0.95, -0.25, 0.12), r=0.0085, flat=0.8)
    S['nose'] = None
    def furs(S):
        P = lambda n: jp(S, n)
        sk = P('skull')
        F = [dict(path=[sk + Vector((0, -0.01, -0.018)), sk + Vector((0, 0.02, -0.022))], r=[0.03, 0.03], n=26,
                  len=(0.01, 0.018), ang=(-2.5, 2.5), back=1.0, droop=0.4, out=0.3, w=0.006, mat=fur + 'Light'),
             ]
        if snow:   # buschige Pfoten
            for sx in (1, -1):
                F.append(dict(path=[jp(S, 'hock', sx), jp(S, 'htoe', sx)], r=[0.012, 0.012], n=16, len=(0.01, 0.016), ang=(-3, 3),
                              back=0.6, droop=0.5, out=0.4, w=0.006, mat=fur + 'Light'))
        return F
    S['furs'] = furs
    S['anim'] = dict(up_z=0.5, up_tilt=58, hop_h=0.22 if jack else 0.18, run_h=0.38 if jack else 0.3)
    return S


# ----------------------------- Nager -----------------------------------------
def rodent_spec(name='eichhoernchen', variant='squirrel'):
    """Eichhörnchen (Wald, buschiger Schwanz), Murmeltier (Frost, rundlich), Präriehund (Wüste, schlank)"""
    sq, mm, pd = variant == 'squirrel', variant == 'marmot', variant == 'prairie'
    J = {
        'hip': (0.068, 0.068), 'stifle': (0.03, 0.042), 'hock': (0.08, 0.013), 'hfet': (0.034, 0.005), 'htoe': (0.012, 0.0),
        'shoulder': (-0.058, 0.072), 'elbow': (-0.05, 0.04), 'carpus': (-0.064, 0.014), 'ffet': (-0.068, 0.005), 'ftoe': (-0.08, 0.0),
        'pelvis': (0.08, 0.098), 'mid': (0.01, 0.104), 'chest': (-0.048, 0.1), 'neck0': (-0.066, 0.1), 'neck1': (-0.085, 0.114),
        'head': (-0.098, 0.123), 'skull': (-0.106, 0.13), 'snout': (-0.152, 0.12), 'jaw': (-0.11, 0.118), 'chin': (-0.142, 0.112),
        'tail0': (0.09, 0.098), 'tail1': (0.13, 0.13), 'tail2': (0.145, 0.19), 'tail3': (0.125, 0.245), 'tail4': (0.095, 0.27),
    }
    if not sq:   # kurzer Schwanz, stumpfer runder Kopf
        J.update({'snout': (-0.14, 0.123), 'chin': (-0.133, 0.112), 'skull': (-0.104, 0.132), 'tail1': (0.115, 0.085), 'tail2': (0.14, 0.075), 'tail3': (0.16, 0.07), 'tail4': (0.175, 0.068)})
    fur = {'squirrel': 'furSquirrel', 'marmot': 'furMarmot', 'prairie': 'furPrairie'}[variant]
    fat = 1.3 if mm else 1.0
    S = dict(name=name, J=J, leg_x=0.024 * (1.25 if mm else 1), h=0.11, res=0.0016, tris=4500, tris_lod=1600, fur=fur,
             tail=['tail0', 'tail1', 'tail2', 'tail3', 'tail4'], family=rodent_anims, variant=variant)

    def shapes(S):
        E = Shp(); P = lambda n, s=0: jp(S, n, s)
        E.ell((0, 0.04, 0.07), (0.04 * fat, 0.06, 0.042 * fat))
        E.ell((0, -0.02, 0.072), (0.036 * fat, 0.055, 0.036 * fat))
        E.ell((0, -0.046, 0.072), (0.032 * fat, 0.035, 0.036))
        for sx in (1, -1):
            E.ell((sx * 0.022 * fat, 0.05, 0.05), (0.018, 0.04, 0.035), (-0.3, 0, 0))
        E.cap(P('neck0') + Vector((0, 0.01, -0.01)), P('neck1'), 0.026 * fat ** 0.5)
        sk = P('skull')
        if sq:
            E.ell(sk + Vector((0, 0.004, 0)), (0.026, 0.03, 0.024))
            E.ell(sk + Vector((0, -0.028, -0.008)), (0.017, 0.024, 0.016))
        else:
            E.ell(sk + Vector((0, 0.004, 0)), (0.029 * fat ** 0.5, 0.03, 0.027))
            E.ell(sk + Vector((0, -0.022, -0.008)), (0.02 * fat ** 0.5, 0.02, 0.018))
        E.ell(sk + Vector((0, -0.012, -0.012)), (0.024 * fat ** 0.5, 0.02, 0.017))          # Backen
        tl = [P(n) for n in S['tail']]
        if sq:
            E.tube(tl, [0.012, 0.022, 0.026, 0.024, 0.016])
        else:
            E.tube(tl[:3], [0.01, 0.009 if pd else 0.011, 0.006])
        for sx in (1, -1):
            Q = lambda n: P(n, sx)
            E.cap(Q('shoulder'), Q('elbow'), 0.009 * fat)
            E.cap(Q('elbow'), Q('carpus'), 0.006 * fat)
            E.cap(Q('carpus'), Q('ftoe') + Vector((0, 0.003, 0.004)), 0.0045 * fat)
            E.cap(Q('stifle'), Q('hock') + Vector((0, -0.006, 0.006)), 0.01 * fat)
            E.cap(Q('hock'), Q('htoe') + Vector((0, 0.003, 0.004)), 0.0055 * fat)
        return E
    S['shapes'] = shapes

    def paint_rules(S):
        f0 = S['fur']
        R = [
            (f0 + 'Light', lambda c, n: n.z < -0.45 and c.z < 0.085 and abs(c.y) < 0.07),
            (f0 + 'Light', lambda c, n: c.y < -0.06 and c.z < 0.12 and n.z < 0.1 and n.y < 0.3),
            (f0 + 'Light', lambda c, n: c.y < -0.09 and abs(c.x) > 0.012 and abs(c.z - 0.135) < 0.006 and abs(n.x) > 0.6),
        ]
        if mm:
            R.insert(0, (f0 + 'Dark', lambda c, n: c.y < -0.1 and c.z > 0.12 and n.z > 0.3))        # dunkle Kappe
            R.insert(0, (f0 + 'Dark', lambda c, n: c.y > 0.125))
        if pd:
            R.insert(0, (f0 + 'Dark', lambda c, n: c.y > 0.15))
        R.append((f0 + 'Back', lambda c, n: n.z > 0.75 and c.z > 0.095))
        sy = S['J']['snout'][0]
        R.append(('nose', lambda c, n: c.y < sy + 0.002 and n.y < -0.75 and abs(c.x) < 0.006))
        return R
    S['paint'] = paint_rules
    if sq:
        S['ear'] = dict(L=0.024, w=0.012, cup=0.35, shape='tri', base=(0.013, 0.012, 0.018), rot=(-8, 10, 12), mat=fur, inner='earInner')
    else:
        S['ear'] = dict(L=0.012, w=0.012, cup=0.4, shape='round', base=(0.019, 0.012, 0.012), rot=(-10, 30, 40), mat=fur + 'Back', inner='earInner')
    S['eye'] = dict(off=(0.019, -0.012, 0.008), dir=(0.9, -0.38, 0.15), r=0.0055, flat=0.85)
    S['nose'] = None
    S['extras'] = [lambda S: [(claws(S, 0.005, 0.0011, 4, 0.004, down=0.6), 'auto')]]
    def furs(S):
        P = lambda n: jp(S, n)
        tl = [P(n) for n in S['tail']]
        F = []
        if sq:
            F.append(dict(path=tl, r=[0.012, 0.022, 0.026, 0.024, 0.016], n=110, len=(0.016, 0.03), ang=(-3.1, 3.1), back=1.0, droop=0.0,
                          out=0.55, w=0.006, mat=fur, sink=0.7))
            for sx in (1, -1):   # Ohrpinsel
                b = ear_base(S, sx) + Vector((sx * 0.006, 0.002, 0.02))
                F.append(dict(path=[b, b + Vector((0, 0.002, 0.004))], r=[0.002, 0.002], n=6, len=(0.008, 0.012), ang=(-0.6, 0.6),
                              back=-0.2, droop=-1.0, out=0.3, w=0.0025, mat=fur + 'Back'))
        sk = P('skull')
        F.append(dict(path=[sk + Vector((0, -0.01, -0.012)), sk + Vector((0, 0.012, -0.014))], r=[0.022 * fat, 0.022 * fat], n=18,
                      len=(0.006, 0.01), ang=(-2.4, 2.4), back=1.0, droop=0.4, out=0.3, w=0.004, mat=fur + 'Light'))
        return F
    S['furs'] = furs
    S['anim'] = dict(tail_rest=0, up_z=0.62 if not mm else 0.55, up_tilt=72, up_tail=(20 if sq else 40), tail_run=-10)
    return S


# ----------------------------- Eidechse ----------------------------------------
def lizard_spec(name='eidechse'):
    J = {
        'pelvis': (0.03, 0.024), 'mid': (0.0, 0.026), 'chest': (-0.034, 0.026), 'neck0': (-0.046, 0.026), 'neck1': (-0.058, 0.028),
        'head': (-0.066, 0.029), 'skull': (-0.072, 0.03), 'snout': (-0.1, 0.022), 'jaw': (-0.07, 0.024), 'chin': (-0.096, 0.018),
        'tail0': (0.036, 0.023), 'tail1': (0.07, 0.019), 'tail2': (0.105, 0.014), 'tail3': (0.14, 0.009), 'tail4': (0.18, 0.006), 'tail5': (0.215, 0.004),
        'shoulder': (-0.03, 0.022, 0.0), 'elbow': (-0.03, 0.022, 0.017), 'carpus': (-0.034, 0.005, 0.022), 'ffet': (-0.038, 0.002, 0.025),
        'ftoe': (-0.046, 0.0, 0.028),
        'hip': (0.027, 0.021, 0.0), 'stifle': (0.028, 0.021, 0.019), 'hock': (0.034, 0.005, 0.026), 'hfet': (0.04, 0.002, 0.03),
        'htoe': (0.05, 0.0, 0.034),
    }
    S = dict(name=name, J=J, leg_x=0.011, h=0.03, res=0.0011, tris=3600, tris_lod=1300, fur='skinLizard',
             tail=['tail0', 'tail1', 'tail2', 'tail3', 'tail4', 'tail5'], family=lizard_anims, scap_dy=0.0)

    def shapes(S):
        E = Shp(); P = lambda n, s=0: jp(S, n, s)
        E.ell((0, -0.002, 0.024), (0.016, 0.042, 0.01))
        E.ell((0, -0.03, 0.025), (0.013, 0.02, 0.01))
        E.ell(P('skull') + Vector((0, 0.002, 0)), (0.011, 0.016, 0.0075))
        E.ell(P('skull') + Vector((0, -0.016, -0.003)), (0.008, 0.014, 0.0055))
        E.cap(P('neck0'), P('head'), 0.009)
        tl = [P(n) for n in S['tail']]
        E.tube(tl, [0.009, 0.0075, 0.006, 0.0045, 0.003, 0.0015])
        for sx in (1, -1):
            Q = lambda n: P(n, sx)
            E.cap(Q('shoulder'), Q('elbow'), 0.0042)
            E.cap(Q('elbow'), Q('carpus'), 0.0032)
            E.cap(Q('hip'), Q('stifle'), 0.005)
            E.cap(Q('stifle'), Q('hock'), 0.0036)
        return E
    S['shapes'] = shapes

    def spot(c):
        h = math.sin(c.x * 913 + c.y * 1747) * 43758.5
        return h - math.floor(h)
    def paint_rules(S):
        f0 = S['fur']
        return [
            (f0 + 'Light', lambda c, n: n.z < -0.3),
            (f0 + 'Stripe', lambda c, n: n.z > 0.3 and abs(abs(c.x) - 0.007) < 0.0018 and c.y > -0.06),   # zwei helle Rückenstreifen
            (f0 + 'Spot', lambda c, n: n.z > 0.2 and spot(c) > 0.72),
            (f0 + 'Back', lambda c, n: n.z > 0.6),
        ]
    S['paint'] = paint_rules
    S['ear'] = None
    S['eye'] = dict(off=(0.0095, -0.006, 0.003), dir=(0.9, -0.3, 0.3), r=0.0028, iris='irisOrange', pupil=(0.45, 0.45))
    S['nose'] = None

    def toes(S):
        bm = bmesh.new()
        for side in (1, -1):
            for lg, out in (('f', 1.0), ('h', 1.0)):
                base = jp(S, f'{lg}fet', side)
                for k in range(5):
                    a = D(-70 + k * 32) * (1 if lg == 'f' else -1)
                    d = Vector((side * math.cos(a) * 0.6, -math.sin(a) if lg == 'f' else math.sin(a) * -1, 0)).normalized()
                    if lg == 'h':
                        d = Vector((side * math.cos(D(-60 + k * 30)) , -math.sin(D(-60 + k * 30)) * 0.8 - 0.2, 0)).normalized()
                    L = 0.006 + 0.003 * (k == 3)
                    pts = [base + Vector((0, 0, 0.001)), base + d * L * 0.6 + Vector((0, 0, 0.0005)), base + d * L]
                    BA.tube(bm, pts, [0.0011, 0.0009, 0.0006], 0, 4)
        return [(bm_obj('toes', bm, ['skinLizardBack']), 'auto')]
    S['extras'] = [toes]
    S['anim'] = {}
    return S


# ----------------------------- Steinbock ---------------------------------------
def ibex_spec(name='steinbock'):
    J = {
        'hip': (0.3, 0.74), 'stifle': (0.22, 0.5), 'hock': (0.34, 0.29), 'hfet': (0.33, 0.075), 'htoe': (0.31, 0.0),
        'shoulder': (-0.3, 0.68), 'elbow': (-0.26, 0.48), 'carpus': (-0.285, 0.26), 'ffet': (-0.292, 0.075), 'ftoe': (-0.312, 0.0),
        'pelvis': (0.33, 0.84), 'mid': (0.0, 0.86), 'chest': (-0.27, 0.9), 'neck0': (-0.34, 0.86), 'neck1': (-0.42, 0.95),
        'head': (-0.47, 1.02), 'skull': (-0.5, 1.05), 'snout': (-0.68, 0.95), 'jaw': (-0.52, 0.99), 'chin': (-0.64, 0.92),
        'tail0': (0.38, 0.83), 'tail1': (0.42, 0.78),
    }
    S = dict(name=name, J=J, leg_x=0.095, h=0.85, res=0.0095, tris=7000, tris_lod=2600, fur='furIbex', tail=['tail0', 'tail1'],
             family=quad_anims)

    def shapes(S):
        E = Shp(); P = lambda n, s=0: jp(S, n, s)
        E.ell((0, -0.2, 0.72), (0.17, 0.21, 0.21))            # tiefe Brust
        E.ell((0, 0.05, 0.74), (0.17, 0.21, 0.18))            # Bauch
        E.ell((0, 0.27, 0.77), (0.15, 0.15, 0.16))            # Keule
        E.ell((0, -0.24, 0.88), (0.08, 0.14, 0.07))           # Widerrist
        E.ell((0, -0.36, 0.74), (0.1, 0.07, 0.13))            # Vorbrust
        for sx in (1, -1):
            E.ell((sx * 0.085, -0.28, 0.72), (0.065, 0.1, 0.15), (0.25, 0, 0))
            E.ell((sx * 0.075, 0.28, 0.7), (0.07, 0.13, 0.15), (-0.2, 0, 0))
        E.cap(P('neck0') + Vector((0, 0.03, -0.06)), P('neck1'), 0.115)
        E.cap(P('neck1'), P('head'), 0.075)
        sk = P('skull')
        E.ell(sk, (0.065, 0.08, 0.065), (0.5, 0, 0))
        E.ell(sk + Vector((0, -0.07, -0.05)), (0.05, 0.06, 0.045), (0.5, 0, 0))
        E.cap(sk + Vector((0, -0.08, -0.06)), P('snout'), 0.038)
        E.ell(P('snout') + Vector((0, 0.01, -0.002)), (0.034, 0.026, 0.03))
        E.cap(P('tail0'), P('tail1'), 0.03)
        for sx in (1, -1):
            Q = lambda n: P(n, sx)
            E.cap(Q('shoulder'), Q('elbow'), 0.056)
            E.cap(Q('elbow'), Q('carpus') + Vector((0, 0, 0.06)), 0.04)
            E.cap(Q('carpus') + Vector((0, 0, 0.06)), Q('carpus'), 0.032)
            E.ell(Q('carpus'), (0.03, 0.032, 0.03))
            E.cap(Q('carpus'), Q('ffet'), 0.023)
            E.ell(Q('ffet'), (0.026, 0.028, 0.026))
            E.ell(Q('ftoe') + Vector((0, 0.0, 0.026)), (0.03, 0.04, 0.028), (-0.3, 0, 0))
            E.cap(Q('hip'), Q('stifle'), 0.075)
            E.cap(Q('stifle'), Q('hock') + Vector((0, -0.03, 0.05)), 0.046)
            E.ell(Q('hock') + Vector((0, 0.015, 0)), (0.03, 0.036, 0.032))
            E.cap(Q('hock'), Q('hfet'), 0.023)
            E.ell(Q('hfet'), (0.026, 0.028, 0.026))
            E.ell(Q('htoe') + Vector((0, 0.0, 0.026)), (0.03, 0.04, 0.028), (-0.3, 0, 0))
        return E
    S['shapes'] = shapes

    def paint_rules(S):
        f0 = S['fur']
        return [
            ('hoof', lambda c, n: c.z < 0.055),
            (f0 + 'Dark', lambda c, n: c.z < 0.45 and c.z > 0.055 and abs(c.x) > 0.06 and n.y < 0.5),   # dunkle Läufe vorne
            (f0 + 'Light', lambda c, n: n.z < -0.5 and abs(c.y) < 0.3 and c.z < 0.65),
            (f0 + 'Light', lambda c, n: c.y > 0.38 and n.y > 0.3),
            (f0 + 'Dark', lambda c, n: c.y < -0.3 and c.y > -0.45 and c.z < 0.85 and n.y < -0.4),   # dunkle Brust
            ('nose', lambda c, n: c.y < -0.7 and n.y < -0.5),
            (f0 + 'Back', lambda c, n: n.z > 0.7 and c.z > 0.8),
        ]
    S['paint'] = paint_rules
    S['ear'] = dict(L=0.1, w=0.04, cup=0.35, shape='leaf', base=(0.055, 0.04, 0.03), rot=(-10, 75, -25), mat='furIbexBack', inner='furIbexLight')
    S['eye'] = dict(off=(0.054, -0.04, 0.018), dir=(0.9, -0.38, 0.15), r=0.014, iris='irisAmber', pupil=(0.6, 0.18), flat=0.8)
    S['nose'] = None

    def horns(S):
        bm = bmesh.new()
        sk = jp(S, 'skull')
        n = 26 if not LOD else 14
        for sx in (1, -1):
            base = sk + Vector((sx * 0.03, 0.03, 0.06))
            pts, radii = [], []
            R = 0.3
            for i in range(n):
                t = i / (n - 1)
                a = t * 2.35
                pts.append(base + Vector((sx * (0.012 + 0.09 * t), R * (1 - math.cos(a)) * 0.95, R * math.sin(a) * 1.05)))
                knob = 1.0 + (0.14 * max(0, math.sin(t * 2 * PI * 9)) if t < 0.85 else 0)
                radii.append((0.038 * (1 - t) ** 0.8 + 0.006) * knob)
            BA.tube(bm, pts, radii, 0, 8 if not LOD else 6)
        ob = bm_obj('horns', bm, ['horn', 'hornRidge'])
        for p in ob.data.polygons:   # Wülste heller
            pass
        beard = []
        return [(ob, 'head')]
    S['extras'] = [horns]

    def furs(S):
        P = lambda n: jp(S, n)
        ch = P('chin')
        return [dict(path=[ch + Vector((0, 0.05, -0.01)), ch + Vector((0, 0.0, -0.01))], r=[0.02, 0.015], n=40, len=(0.06, 0.1),
                     ang=(2.6, 3.7), back=0.1, droop=1.0, out=0.2, w=0.012, mat='furIbexDark'),
                dict(path=[P('neck0') + Vector((0, 0.03, -0.03)), P('neck1'), P('head')], r=[0.1, 0.09, 0.07], n=60, len=(0.04, 0.07),
                     ang=(-2.4, 2.4), back=1.0, droop=0.3, out=0.3, w=0.02, mat='furIbex', sink=0.8)]
    S['furs'] = furs
    S['anim'] = dict(graze_neck=(50, 30, 15), walk=(16, 40), trot=(22, 50), run=(34, 65), walk_n=30, trot_n=18, run_n=13,
                     jump_h=0.7, tail_rest=-10, tail_alert=-30)
    return S



def farm_spec(name='kuh'):
    """Kuh (gescheckt, Euter, kurze Hörner) und Pferd (schlank, lange Beine, Mähne und Schweif) – Vorlage Widerrist ≈ 0,9 m,
    im Spiel per Maßstab (models.js): Kuh ×1,45, Pferd ×1,7"""
    horse = name == 'pferd'
    if horse:
        J = {'hip': (0.32, 0.8), 'stifle': (0.27, 0.57), 'hock': (0.37, 0.34), 'hfet': (0.36, 0.09), 'htoe': (0.34, 0.0),
             'shoulder': (-0.3, 0.76), 'elbow': (-0.27, 0.56), 'carpus': (-0.29, 0.31), 'ffet': (-0.3, 0.09), 'ftoe': (-0.32, 0.0),
             'pelvis': (0.33, 0.92), 'mid': (0.0, 0.9), 'chest': (-0.28, 0.95), 'neck0': (-0.36, 0.98), 'neck1': (-0.48, 1.16),
             'head': (-0.56, 1.3), 'skull': (-0.58, 1.31), 'snout': (-0.8, 1.1), 'jaw': (-0.62, 1.2), 'chin': (-0.76, 1.08),
             'tail0': (0.41, 0.9), 'tail1': (0.47, 0.78), 'tail2': (0.5, 0.62), 'tail3': (0.51, 0.46)}
        fur = 'furHorse'
    else:
        J = {'hip': (0.34, 0.72), 'stifle': (0.28, 0.5), 'hock': (0.38, 0.29), 'hfet': (0.37, 0.08), 'htoe': (0.35, 0.0),
             'shoulder': (-0.32, 0.68), 'elbow': (-0.29, 0.47), 'carpus': (-0.31, 0.26), 'ffet': (-0.315, 0.08), 'ftoe': (-0.335, 0.0),
             'pelvis': (0.36, 0.88), 'mid': (0.0, 0.87), 'chest': (-0.3, 0.87), 'neck0': (-0.38, 0.84), 'neck1': (-0.48, 0.86),
             'head': (-0.54, 0.88), 'skull': (-0.57, 0.9), 'snout': (-0.76, 0.72), 'jaw': (-0.6, 0.8), 'chin': (-0.72, 0.69),
             'tail0': (0.43, 0.86), 'tail1': (0.47, 0.7), 'tail2': (0.48, 0.52), 'tail3': (0.48, 0.38)}
        fur = 'furCow'
    S = dict(name=name, J=J, leg_x=0.11 if not horse else 0.095, h=0.9, res=0.0105, tris=8000, tris_lod=2800, fur=fur,
             tail=['tail0', 'tail1', 'tail2', 'tail3'], family=quad_anims)

    def shapes(S):
        E = Shp(); P = lambda n, s=0: jp(S, n, s)
        if horse:
            E.ell((0, -0.18, 0.79), (0.17, 0.21, 0.19))         # Brustkorb
            E.ell((0, 0.06, 0.79), (0.17, 0.23, 0.17))          # Bauch
            E.ell((0, 0.28, 0.83), (0.17, 0.15, 0.16))          # Kruppe
            E.ell((0, -0.24, 0.93), (0.07, 0.13, 0.06))         # Widerrist
            E.ell((0, -0.34, 0.8), (0.1, 0.07, 0.12))           # Vorbrust
            for sx in (1, -1):
                E.ell((sx * 0.08, -0.27, 0.78), (0.06, 0.1, 0.15), (0.25, 0, 0))
                E.ell((sx * 0.07, 0.3, 0.76), (0.07, 0.13, 0.16), (-0.2, 0, 0))
            E.cap(P('neck0') + Vector((0, 0.04, -0.07)), P('neck1'), 0.1)
            E.cap(P('neck1'), P('head') + Vector((0, 0.02, -0.02)), 0.07)
            sk = P('skull')
            E.ell(sk, (0.06, 0.08, 0.06), (0.7, 0, 0))
            E.cap(sk + Vector((0, -0.04, -0.03)), P('snout'), 0.045)
            E.ell(P('snout') + Vector((0, 0.015, 0.0)), (0.045, 0.045, 0.045))     # Maul
            E.ell(P('jaw') + Vector((0, 0.0, -0.01)), (0.05, 0.05, 0.05))           # Ganasche
            E.cap(P('tail0'), P('tail1'), 0.03)
        else:
            E.ell((0, -0.16, 0.66), (0.21, 0.24, 0.22))         # Brustkorb
            E.ell((0, 0.1, 0.66), (0.23, 0.25, 0.23))           # dicker Bauch
            E.ell((0, 0.3, 0.75), (0.19, 0.14, 0.15))           # Becken (Hüfthöcker)
            for sx in (1, -1):
                E.ell((sx * 0.14, 0.35, 0.84), (0.05, 0.05, 0.04))   # Hüfthöcker
            E.ell((0, -0.25, 0.83), (0.1, 0.14, 0.06))          # Widerrist
            E.ell((0, -0.36, 0.6), (0.11, 0.08, 0.14))          # Vorbrust
            E.ell((0, -0.4, 0.55), (0.05, 0.09, 0.13), (0.4, 0, 0))   # Wamme
            E.ell((0, 0.2, 0.44), (0.085, 0.085, 0.06))         # Euter
            for sx in (1, -1):
                E.ell((sx * 0.09, -0.28, 0.66), (0.07, 0.1, 0.15), (0.25, 0, 0))
                E.ell((sx * 0.09, 0.3, 0.64), (0.08, 0.14, 0.17), (-0.2, 0, 0))
            E.cap(P('neck0') + Vector((0, 0.04, -0.06)), P('neck1'), 0.12)
            E.cap(P('neck1'), P('head'), 0.09)
            sk = P('skull')
            E.ell(sk, (0.08, 0.08, 0.075), (0.4, 0, 0))
            E.cap(sk + Vector((0, -0.04, -0.05)), P('snout') + Vector((0, 0.02, 0.0)), 0.058)
            E.ell(P('snout') + Vector((0, 0.01, 0.0)), (0.065, 0.045, 0.05))       # breites Flotzmaul
            E.cap(P('tail0'), P('tail1'), 0.022)
            E.cap(P('tail1'), P('tail3'), 0.013)
        for sx in (1, -1):
            Q = lambda n: P(n, sx)
            k = 1.0 if horse else 1.12
            E.cap(Q('shoulder'), Q('elbow'), 0.06 * k)
            E.cap(Q('elbow'), Q('carpus') + Vector((0, 0, 0.06)), 0.042 * k)
            E.ell(Q('carpus'), (0.032 * k, 0.034 * k, 0.034))
            E.cap(Q('carpus'), Q('ffet'), 0.026 * k)
            E.ell(Q('ffet'), (0.03 * k, 0.032 * k, 0.03))
            E.ell(Q('ftoe') + Vector((0, 0.0, 0.03)), (0.036 * k, 0.044 * k, 0.032), (-0.25, 0, 0))   # Huf
            E.cap(Q('hip'), Q('stifle'), 0.08 * k)
            E.cap(Q('stifle'), Q('hock') + Vector((0, -0.03, 0.05)), 0.05 * k)
            E.ell(Q('hock') + Vector((0, 0.015, 0)), (0.034 * k, 0.04, 0.036))
            E.cap(Q('hock'), Q('hfet'), 0.026 * k)
            E.ell(Q('hfet'), (0.03 * k, 0.032 * k, 0.03))
            E.ell(Q('htoe') + Vector((0, 0.0, 0.03)), (0.036 * k, 0.044 * k, 0.032), (-0.25, 0, 0))
        return E
    S['shapes'] = shapes

    def paint_rules(S):
        f0 = S['fur']
        if horse:
            sk = jp(S, 'skull')
            return [
                ('hoof', lambda c, n: c.z < 0.05),
                (f0 + 'Light', lambda c, n: c.z < 0.16 and c.y < 0 and c.x > 0),                 # weiße Fessel vorne links
                (f0 + 'Dark', lambda c, n: c.z < 0.34 and abs(c.x) > 0.05),                     # dunkle Beine
                (f0 + 'Light', lambda c, n: c.y < sk.y - 0.02 and abs(c.x) < 0.022 and n.y < -0.2 and c.z > 1.1),   # Blesse
                ('furHorseDark', lambda c, n: c.y < -0.78),                                      # dunkles Maul
                (f0 + 'Back', lambda c, n: n.z > 0.75 and c.z > 0.9 and c.y > -0.3),
                (f0 + 'Light', lambda c, n: n.z < -0.6 and abs(c.y) < 0.2 and c.z < 0.7),
            ]
        return [
            ('hoof', lambda c, n: c.z < 0.045),
            ('udder', lambda c, n: abs(c.y - 0.2) < 0.09 and c.z < 0.5 and abs(c.x) < 0.09),
            ('cowNose', lambda c, n: c.y < -0.73 and n.y < -0.2),
            (f0 + 'Patch', lambda c, n: c.z > 0.4 and math.sin(c.x * 9 + c.y * 13 + 1.0) * math.sin(c.y * 10 - c.z * 8 + 0.5) > 0.22),
            (f0 + 'Patch', lambda c, n: c.y < -0.5 and c.z > 0.82 and abs(c.x) > 0.04),          # brauner Kopf seitlich (Augen)
            (f0 + 'Dark', lambda c, n: c.y > 0.45 and c.z < 0.45),                                # Schwanzquaste
        ]
    S['paint'] = paint_rules
    if horse:
        S['ear'] = dict(L=0.1, w=0.035, cup=0.35, shape='leaf', base=(0.04, 0.05, 0.045), rot=(-15, 20, 5), mat='furHorseBack', inner='furHorseDark')
        S['eye'] = dict(off=(0.055, -0.05, 0.015), dir=(0.9, -0.38, 0.15), r=0.016, iris='irisBrown', pupil=(0.6, 0.25), flat=0.8)
    else:
        S['ear'] = dict(L=0.09, w=0.05, cup=0.3, shape='leaf', base=(0.07, 0.03, 0.02), rot=(-10, 85, -10), mat='furCowPatch', inner='cowNose')
        S['eye'] = dict(off=(0.07, -0.035, 0.02), dir=(0.9, -0.38, 0.12), r=0.016, iris='irisBrown', pupil=(0.6, 0.25), flat=0.8)
    S['nose'] = None

    def extras(S):
        if horse:
            return []
        bm = bmesh.new()
        sk = jp(S, 'skull')
        for sx in (1, -1):        # kurze, nach vorne-oben gebogene Hörner
            base = sk + Vector((sx * 0.07, 0.02, 0.05))
            pts = [base + Vector((sx * (0.04 * t + 0.03 * t * t), -0.03 * t * t, 0.07 * t)) for t in (0, 0.35, 0.7, 1.0)]
            BA.tube(bm, pts, [0.018, 0.015, 0.011, 0.004], 0, 6)
        return [(bm_obj('horns', bm, ['hornCow']), 'head')]
    S['extras'] = [extras]

    def furs(S):
        P = lambda n: jp(S, n)
        tl = [P(n) for n in S['tail']]
        if horse:
            return [dict(path=[P('neck0') + Vector((0, 0.06, 0.08)), P('neck1') + Vector((0, 0.05, 0.08)), P('head') + Vector((0, 0.05, 0.06))],
                         r=[0.05, 0.045, 0.035], n=160, len=(0.1, 0.15), ang=(0.2, 1.3), back=0.5, droop=1.0, out=0.4, w=0.03, mat='mane'),
                    dict(path=[P('skull') + Vector((0, -0.02, 0.06)), P('skull') + Vector((0, -0.06, 0.04))], r=[0.015, 0.01], n=20,
                         len=(0.05, 0.08), ang=(-0.6, 0.6), back=0.2, droop=1.0, out=0.1, w=0.02, mat='mane'),        # Stirnschopf
                    dict(path=[tl[0], tl[1], tl[2], tl[3]], r=[0.03, 0.035, 0.03, 0.02], n=120, len=(0.1, 0.18), ang=(-3.1, 3.1),
                         back=1.0, droop=1.0, out=0.15, w=0.025, mat='mane', sink=0.7)]
        return [dict(path=[tl[3] + Vector((0, 0, 0.04)), tl[3] + Vector((0, 0, -0.06))], r=[0.015, 0.01], n=30, len=(0.05, 0.08),
                     ang=(-3.1, 3.1), back=0.2, droop=1.0, out=0.2, w=0.015, mat='furCowDark'),                     # Schwanzquaste
                dict(path=[P('skull') + Vector((0, 0.02, 0.07)), P('skull') + Vector((0, -0.03, 0.06))], r=[0.03, 0.03], n=25,
                     len=(0.03, 0.05), ang=(-1.2, 1.2), back=0.4, droop=0.6, out=0.3, w=0.015, mat='furCowPatch')]       # Stirnlocke
    S['furs'] = furs
    if horse:
        S['anim'] = dict(graze_neck=(70, 40, 20), walk=(18, 42), trot=(26, 58), run=(40, 75), walk_n=30, trot_n=17, run_n=13,
                         jump_h=0.6, tail_rest=6, tail_sway=8, tail_alert=-25, tail_run=-40)
    else:
        S['anim'] = dict(graze_neck=(45, 35, 15), walk=(14, 34), trot=(20, 45), run=(30, 55), walk_n=36, trot_n=20, run_n=15,
                         jump_h=0.3, tail_rest=4, tail_sway=12, tail_alert=-10, tail_run=-30)
    return S


# =============================================================================
#  VÖGEL: Körper (Metaballs), Flügel aus einzelnen Federn, angelegter Flügel, Schwanzfächer
#  Gespreizter Flügel (Knochen wing1–3) und angelegter Flügel (fold) wechseln per Knochen-Skalierung:
#  am Boden ist der gespreizte Flügel auf 2 % zusammengezogen (im Körper), im Flug der angelegte.
# =============================================================================
def feather(bm, root, d, up, L, W, mi, bend=0.12, tipmi=None, tip_from=0.7, bands=0, bandmi=None, seg=4):
    """Eine Feder: lanzettförmige Fahne, leicht nach unten gebogen, doppelseitig"""
    d = d.normalized()
    sd = d.cross(up).normalized()
    nn = sd.cross(d).normalized()
    rows = []
    for i in range(seg + 1):
        t = i / seg
        # breite Fahne mit abgerundetem, stumpfem Ende (keine Sägezähne an der Hinterkante)
        w = W * (0.55 + 0.45 * math.sin(min(1.0, t * 1.6 + 0.12) * PI * 0.5)) * (1 - 0.45 * max(0.0, t - 0.7) / 0.3 * (t > 0.7))
        c = root + d * L * t - nn * L * bend * t * t
        rows.append((c - sd * w * 0.45, c + sd * w * 0.55))
    vs = [(bm.verts.new(a), bm.verts.new(b)) for a, b in rows]
    vb = [(bm.verts.new(a - nn * 0.0004), bm.verts.new(b - nn * 0.0004)) for a, b in rows]
    for i in range(seg):
        t = (i + 0.5) / seg
        m = mi
        if tipmi is not None and t > tip_from:
            m = tipmi
        if bands and bandmi is not None and math.sin(t * PI * bands * 2) > 0.3:
            m = bandmi
        f = bm.faces.new((vs[i][0], vs[i][1], vs[i + 1][1], vs[i + 1][0])); f.material_index = m
        f = bm.faces.new((vb[i + 1][0], vb[i + 1][1], vb[i][1], vb[i][0])); f.material_index = m


def bird_bones(S):
    P = lambda n, s=0: jp(S, n, s)
    W = S['wing']
    B = {'root': (Vector((0, 0.06, 0)), Vector((0, -0.06, 0)), None),
         'body': (P('pelvis'), P('chest'), 'root'),
         'neck': (P('neck0'), P('head'), 'body'),
         'head': (P('head'), P('beak'), 'neck'),
         'tail': (P('tail0'), P('tail1'), 'body')}
    for s_, sx in (('L', 1), ('R', -1)):
        sh = wing_pt(S, 'shoulder', sx)
        B[f'wing1.{s_}'] = (sh, wing_pt(S, 'elbow', sx), 'body')
        B[f'wing2.{s_}'] = (wing_pt(S, 'elbow', sx), wing_pt(S, 'wrist', sx), f'wing1.{s_}')
        B[f'wing3.{s_}'] = (wing_pt(S, 'wrist', sx), wing_pt(S, 'tip', sx), f'wing2.{s_}')
        B[f'fold.{s_}'] = (sh, sh + Vector((0, 0.08, -0.03)), 'body')
        B[f'thigh.{s_}'] = (P('hip', sx), P('knee', sx), 'body')
        B[f'shin.{s_}'] = (P('knee', sx), P('ankle', sx), f'thigh.{s_}')
        B[f'tars.{s_}'] = (P('ankle', sx), P('foot', sx), f'shin.{s_}')
        B[f'toe.{s_}'] = (P('foot', sx), P('toe', sx), f'tars.{s_}')
    return B


def wing_pt(S, n, sx):
    W = S['wing']
    sh = Vector((sx * W['x'], W['y'], W['z']))
    span = W['span']
    off = {'shoulder': (0, 0, 0), 'elbow': (0.28, 0.015, 0.005), 'wrist': (0.55, -0.005, 0.01), 'tip': (1.0, 0.07, 0.0)}[n]
    return sh + Vector((sx * off[0] * span, off[1] * span, off[2] * span))


def bird_wing(S, sx):
    """Gespreizter Flügel: Handschwingen, Armschwingen, Schirmfedern, Deckfedern – je Knochen ein Objekt"""
    W = S['wing']
    f0 = S['fur']
    mats = [f0 + 'Wing', f0 + 'Dark', f0 + 'Back', f0 + 'Light']
    up = Vector((0, 0, 1))
    sh, el, wr, tp = (wing_pt(S, n, sx) for n in ('shoulder', 'elbow', 'wrist', 'tip'))
    lod = 0.6 if LOD else 1.0
    out = []
    bands = W.get('bands', 0)
    # Handschwingen (wing3)
    bm = bmesh.new()
    n = max(5, int(W.get('np', 9) * lod))
    for i in range(n):
        u = i / (n - 1)
        a = D(W.get('p_a0', 12) + (W.get('p_a1', 72) - W.get('p_a0', 12)) * u ** 1.2)
        d = Vector((sx * math.sin(a), math.cos(a), -0.02))
        root = wr.lerp(tp, 0.85 * u) + Vector((0, 0.004, -0.002))
        L = W['chord_p'] * (0.78 + 0.3 * math.sin(u * PI * 0.8))
        feather(bm, root, d, up, L, W['fw'] * (1.15 - 0.3 * u), 0, W.get('bend', 0.1), 1, W.get('tip_from', 0.62), bands, 1)
    # Handdecken
    for i in range(max(3, int(5 * lod))):
        u = i / 4
        root = wr.lerp(tp, 0.6 * u) + Vector((0, -0.004, 0.004))
        feather(bm, root, Vector((sx * 0.4, 1, 0)), up, W['chord_p'] * 0.38, W['fw'] * 0.9, 2, 0.05)
    out.append((bm_obj(f'wingP_{sx}', bm, mats), f'wing3.{"L" if sx > 0 else "R"}'))
    # Armschwingen + Deckfedern (wing2)
    bm = bmesh.new()
    n = max(5, int(W.get('ns', 10) * lod))
    for i in range(n):
        u = i / (n - 1)
        root = el.lerp(wr, u) + Vector((0, 0.004, -0.001))
        d = Vector((sx * 0.08 * u, 1, -0.02))
        feather(bm, root, d, up, W['chord_s'] * (1.0 - 0.08 * u), W['fw'] * 1.35, 0, W.get('bend', 0.1) * 0.6,
                1 if W.get('sec_tip') else None, 0.8, bands, 1)
    for i in range(max(4, int(8 * lod))):
        u = i / 7
        root = el.lerp(wr, u) + Vector((0, -0.006, 0.005))
        feather(bm, root, Vector((sx * 0.05, 1, 0)), up, W['chord_s'] * 0.45, W['fw'] * 1.0, 2, 0.05)
    out.append((bm_obj(f'wingS_{sx}', bm, mats), f'wing2.{"L" if sx > 0 else "R"}'))
    # Schirmfedern + Schulterdecken (wing1)
    bm = bmesh.new()
    for i in range(max(3, int(5 * lod))):
        u = i / 4
        root = sh.lerp(el, 0.3 + 0.7 * u) + Vector((0, 0.002, 0.001))
        feather(bm, root, Vector((-sx * 0.05, 1, -0.02)), up, W['chord_s'] * (0.85 - 0.1 * u), W['fw'] * 1.1, 2, 0.06)
    for i in range(max(3, int(5 * lod))):
        u = i / 4
        root = sh.lerp(el, u) + Vector((0, -0.008, 0.006))
        feather(bm, root, Vector((0, 1, 0)), up, W['chord_s'] * 0.45, W['fw'] * 1.1, 2, 0.04)
    # Vorderkante (Flughaut-Wulst) über alle drei Abschnitte ist hier ein schmaler Schlauch je Abschnitt
    BA.tube(bm, [sh + Vector((0, -0.003, 0.002)), sh.lerp(el, 0.5) + Vector((0, -0.004, 0.003)), el + Vector((0, -0.002, 0.002))],
            [W['fw'] * 0.32, W['fw'] * 0.26, W['fw'] * 0.2], 2, 6)
    out.append((bm_obj(f'wingA_{sx}', bm, mats), f'wing1.{"L" if sx > 0 else "R"}'))
    bm = bmesh.new()
    BA.tube(bm, [el + Vector((0, -0.002, 0.002)), el.lerp(wr, 0.5) + Vector((0, -0.003, 0.003)), wr + Vector((0, -0.002, 0.002))],
            [W['fw'] * 0.2, W['fw'] * 0.18, W['fw'] * 0.15], 2, 6)
    out.append((bm_obj(f'wingE_{sx}', bm, mats), f'wing2.{"L" if sx > 0 else "R"}'))
    return out


def bird_fold(S, sx):
    """Angelegter Flügel: Federn liegen an der Körperseite, Handschwingen-Spitzen kreuzen über dem Schwanz"""
    W = S['wing']
    f0 = S['fur']
    mats = [f0 + 'Wing', f0 + 'Dark', f0 + 'Back']
    bm = bmesh.new()
    sh = wing_pt(S, 'shoulder', sx)
    F = S['fold']
    n = 7 if not LOD else 4
    for k in range(n):
        u = k / (n - 1)
        root = sh + Vector((sx * F.get('out', 0.004), F['len'] * 0.18 * u, -F['drop'] * u))
        tgt = Vector((sx * F.get('tip_x', 0.012) * (1 - u * 0.6), 1, -F.get('slope', 0.25) - 0.15 * u))
        L = F['len'] * (0.45 + 0.55 * u)
        mi = 2 if u < 0.3 else 0
        nrm = Vector((sx, 0, 0.35)).normalized()
        feather(bm, root, tgt, nrm.cross(tgt).cross(tgt).normalized() * -1 if False else Vector((sx * 1, 0, 0)).cross(tgt.normalized()).cross(tgt.normalized()) * -1,
                L, F['w'] * (1.15 - 0.3 * u), mi, 0.02, 1 if u > 0.55 else None, F.get('tip_from', 0.72), W.get('bands', 0) // 2, 1 if W.get('bands') else None)
    return (bm_obj(f'fold_{sx}', bm, mats), f'fold.{"L" if sx > 0 else "R"}')


def bird_tail(S):
    T = S['tailfan']
    f0 = S['fur']
    bm = bmesh.new()
    t0, t1 = jp(S, 'tail0'), jp(S, 'tail1')
    axis = (t1 - t0).normalized()
    side = axis.cross(Vector((0, 0, 1))).normalized()
    up = side.cross(axis).normalized() * -1
    n = T.get('n', 8) if not LOD else max(4, T.get('n', 8) // 2)
    for i in range(n):
        u = i / (n - 1) * 2 - 1
        d = (axis + side * u * T.get('spread', 0.25) + up * T.get('lift', 0.0) * (1 - abs(u))).normalized()
        L = (t1 - t0).length * (1 - 0.12 * abs(u) * T.get('fork', 0) + 0.1 * (1 - abs(u)) * T.get('round', 0))
        root = t0 + side * u * T.get('w', 0.01) + up * 0.002 * abs(u)
        feather(bm, root, d, up, L, T['fw'], 0, T.get('bend', 0.06) * (-1 if T.get('upcurl') else 1), 1 if T.get('tip') else None,
                0.78, T.get('bands', 0), 1 if T.get('bands') else None)
    return (bm_obj('tailfan', bm, [f0 + T.get('mat', 'Wing'), f0 + 'Dark']), 'tail')


def bird_legs(S):
    """Läufe (Lauf + Zehen mit Krallen) je Seite; befiedert bei Eule/Schneehuhn"""
    L = S['legs']
    out = []
    for s_, sx in (('L', 1), ('R', -1)):
        bm = bmesh.new()
        a, f = jp(S, 'ankle', sx), jp(S, 'foot', sx)
        r = L['r']
        BA.tube(bm, [a, a.lerp(f, 0.5), f], [r, r * 0.9, r * 0.85], 0, 6)
        out.append((bm_obj(f'tars_{s_}', bm, [L['mat']]), f'tars.{s_}'))
        bm = bmesh.new()
        ft = f + Vector((0, 0, r * 0.4))
        for ang, ln in ((-22, 1.0), (0, 1.15), (22, 1.0), (180, 0.6)):
            d = Vector((sx * math.sin(D(ang)), -math.cos(D(ang)), 0))
            pts = [ft, ft + d * L['toe'] * ln * 0.5 + Vector((0, 0, -r * 0.2)), ft + d * L['toe'] * ln + Vector((0, 0, -r * 0.35))]
            BA.tube(bm, pts, [r * 0.75, r * 0.6, r * 0.45], 0, 5)
            if L.get('talon'):
                tip = pts[-1]
                cone(bm, tip, tip + d * L['talon'] + Vector((0, 0, -L['talon'] * 0.7)), r * 0.42, 0, 5, 1)
        out.append((bm_obj(f'toes_{s_}', bm, [L['mat'], 'talon']), f'toe.{s_}'))
    return out


def bird_beak(S):
    Bk = S['beak']
    sk = jp(S, 'skull')
    tip = jp(S, 'beak')
    bm = bmesh.new()
    base = sk + Vector(Bk['base'])
    mats = [Bk['mat'], Bk.get('tipmat', Bk['mat']), 'cere', 'comb']
    if Bk['type'] == 'hook':
        mid = base.lerp(tip, 0.55) + Vector((0, 0, Bk['r'] * 0.35))
        hook = tip + Vector((0, 0.004, -Bk['r'] * 1.4))
        BA.tube(bm, [base, mid, tip, hook], [Bk['r'], Bk['r'] * 0.75, Bk['r'] * 0.42, Bk['r'] * 0.12], 0, 8)
        BA.tube(bm, [base + Vector((0, 0, -Bk['r'] * 0.5)), base.lerp(tip, 0.6) + Vector((0, 0, -Bk['r'] * 0.6))],
                [Bk['r'] * 0.75, Bk['r'] * 0.35], 0, 6)          # Unterschnabel
        if Bk.get('cere'):
            BA.ellipsoid(bm, base + Vector((0, -Bk['r'] * 0.2, Bk['r'] * 0.15)), (Bk['r'] * 1.05, Bk['r'] * 0.6, Bk['r'] * 0.85), seg=(8, 5), mi=2)
    else:
        cone(bm, base, tip, Bk['r'], Bk['r'] * 0.08, 8, 0)
        cone(bm, base + Vector((0, 0.002, -Bk['r'] * 0.45)), base.lerp(tip, 0.8) + Vector((0, 0, -Bk['r'] * 0.3)), Bk['r'] * 0.7, 0.0005, 6, 0)
    if Bk.get('comb'):
        top = sk + Vector((0, -0.01, S['head_r'] * 0.85))
        for k in range(5):
            u = k / 4
            p = top + Vector((0, -0.02 + 0.035 * u, 0.012 * math.sin(u * PI) + 0.004))
            BA.ellipsoid(bm, p, (0.0035, 0.008, 0.011 * (0.7 + 0.5 * math.sin(u * PI))), seg=(8, 5), mi=3)
        for sx in (1, -1):   # Kehllappen
            BA.ellipsoid(bm, base + Vector((sx * 0.004, 0.006, -0.018)), (0.004, 0.006, 0.01), seg=(8, 5), mi=3)
    return (bm_obj('beak', bm, mats), 'head')


def bird_eyes(S):
    E = S['eye']
    bm = bmesh.new()
    mats = ['pupil', 'eye_glint'] + ([E['iris']] if E.get('iris') else []) + [S['fur'] + 'Back']
    seg = (12, 8) if not LOD else (8, 6)
    for side in (1, -1):
        c = jp(S, 'skull') + Vector((side * E['off'][0], E['off'][1], E['off'][2]))
        d = Vector((side * E['dir'][0], E['dir'][1], E['dir'][2])).normalized()
        r = E['r']
        if E.get('iris'):
            ell_dir(bm, c, (r, r, r * 0.8), d, seg, mi=2)
            ell_dir(bm, c + d * r * 0.55, (r * E.get('pupil', 0.5), r * E.get('pupil', 0.5), r * 0.4), d, seg, mi=0)
        else:
            ell_dir(bm, c, (r, r, r * 0.8), d, seg, mi=0)
        up = Vector((0, 0, 1))
        g = c + d * r * 0.8 + (up - d * d.dot(up)).normalized() * r * 0.35
        BA.ellipsoid(bm, g, (r * 0.22, r * 0.22, r * 0.22), seg=(6, 4), mi=1)
        if E.get('brow'):   # Überaugenwulst (Greifvögel: strenger Blick)
            ell_dir(bm, c + up * r * 0.62 + d * r * 0.1 - Vector((0, -r * 0.1, 0)), (r * 1.25, r * 0.95, r * 0.42), up, (10, 5), mi=len(mats) - 1)
    return (bm_obj('eyes', bm, mats), 'head')


def bird_anims(rig, S):
    A = S['anim']
    h = S['h']
    fold = {'S:wing1.L': 0.02, 'S:wing1.R': 0.02, 'S:fold.L': 1.0, 'S:fold.R': 1.0}
    spread = {'S:wing1.L': 1.0, 'S:wing1.R': 1.0, 'S:fold.L': 0.02, 'S:fold.R': 0.02}
    tuck = sym({'thigh*': (A.get('tuck', 25), 0, 0), 'shin*': (-10, 0, 0), 'tars*': (35, 0, 0), 'toe*': (70, 0, 0)})

    def breathe(t, amt=1.0):
        b = s_(t * 2 * PI * 2)
        return {'body': (0.8 * b * amt, 0, 0), 'loc': (0, 0, 0.004 * h * b * amt)}
    # Ruhe: ruckartige Kopfdrehungen (Vögel halten den Kopf still und drehen schnell)
    jerk = A.get('jerk', 28)
    turns = [(0, 0), (10, 0), (12, jerk), (26, jerk), (28, -jerk * 0.6), (40, -jerk * 0.6), (42, 0), (60, 0)]
    def idle_frames(n=60):
        fr = []
        for f in range(0, n + 1, 2):
            yaw = 0
            for i in range(len(turns) - 1):
                if turns[i][0] <= f <= turns[i + 1][0]:
                    f0, y0 = turns[i]; f1, y1 = turns[i + 1]
                    yaw = y0 + (y1 - y0) * (f - f0) / max(1, f1 - f0)
            flick = 12 * max(0, s_(f / n * 2 * PI * 3)) ** 10
            fr.append((f, add(breathe(f / n), {'head': (0, 0, yaw), 'tail': (-flick, 0, 0)}, fold)))
        return fr
    action(rig, S, 'Idle', idle_frames())
    big = A.get('look', 70)
    look = [(0, fold), (6, add({'neck': (0, 0, big * 0.5), 'head': (0, 0, big * 0.5)}, fold)), (24, add({'neck': (0, 0, big * 0.5), 'head': (0, 0, big * 0.5)}, fold)),
            (30, add({'neck': (0, 0, -big * 0.5), 'head': (0, 0, -big * 0.5)}, fold)), (48, add({'neck': (0, 0, -big * 0.5), 'head': (0, 0, -big * 0.5)}, fold)), (54, fold)]
    action(rig, S, 'IdleLook', look)
    # Putzen / Aufplustern: Kopf in den Flügel, schütteln
    preen = [(0, fold), (6, add({'neck': (30, 0, 70), 'head': (20, 0, 50)}, fold)), (14, add({'neck': (32, 0, 75), 'head': (25, 0, 60)}, fold)),
             (20, add({'neck': (28, 0, 70), 'head': (20, 0, 50)}, fold)), (26, fold), (28, add({'body': (0, 8, 0)}, fold)),
             (30, add({'body': (0, -8, 0)}, fold)), (32, add({'body': (0, 6, 0)}, fold)), (36, fold)]
    action(rig, S, 'IdleShift', preen)
    # Picken
    pk = A.get('peck', (35, 30, 25))
    down = add({'body': (pk[0], 0, 0), 'neck': (pk[1], 0, 0), 'head': (pk[2], 0, 0), 'tail': (-15, 0, 0)}, fold)
    peck = [(0, fold), (5, add(down, {'neck': (-12, 0, 0)})), (7, down), (9, add(down, {'neck': (-12, 0, 0)})), (11, down),
            (16, add(down, {'neck': (-10, 0, 8)})), (18, down), (24, fold), (30, fold)]
    action(rig, S, 'Peck', peck)
    # Hüpfen (beide Beine)
    hop = [(0, fold), (3, add({'loc': (0, 0, -0.02 * h)}, sym({'shin*': (15, 0, 0), 'tars*': (-20, 0, 0)}), fold)),
           (6, add({'loc': (0, -0.15 * h, 0.12 * h), 'tail': (-15, 0, 0)}, sym({'tars*': (20, 0, 0), 'toe*': (30, 0, 0)}), fold)),
           (9, add({'loc': (0, -0.3 * h, 0.0)}, fold)), (12, fold)]
    action(rig, S, 'Hop', hop)
    # Gehen (Hühnervögel): Beine abwechselnd, Kopf nickt
    def walk(t):
        p = {}
        for s_n, o in (('L', 0), ('R', 0.5)):
            ph = (t + o) % 1
            st = ph < 0.55
            u = ph / 0.55 if st else (ph - 0.55) / 0.45
            sw = -25 + 50 * u if st else 25 - 50 * (0.5 - 0.5 * c_(u * PI))
            lift = 0 if st else s_(u * PI)
            p[f'thigh.{s_n}'] = (sw * 0.5 - 20 * lift, 0, 0)
            p[f'shin.{s_n}'] = (40 * lift, 0, 0)
            p[f'tars.{s_n}'] = (-30 * lift + sw * 0.3, 0, 0)
            p[f'toe.{s_n}'] = (50 * lift, 0, 0)
        bob = s_(t * 4 * PI)
        p.update(add({'loc': (0, 0, 0.012 * h * abs(s_(t * 2 * PI))), 'neck': (8 * bob, 0, 0), 'head': (-8 * bob, 0, 0),
                      'body': (0, 3 * s_(t * 2 * PI), 0)}, fold))
        return p
    action(rig, S, 'Walk', cycle(A.get('walk_n', 16), walk, 16))
    def run(t):
        p = walk(t)
        p.update({'body': (18, 4 * s_(t * 2 * PI), 0), 'neck': (-14, 0, 0), 'fold.L': (0, -25, 0), 'fold.R': (0, 25, 0)})
        return p
    action(rig, S, 'Run', cycle(max(8, A.get('walk_n', 16) // 2), run, 12))

    # Fliegen
    fl_body = A.get('fly_body', 45)
    def flap_pose(t, amp=1.0):
        ph = t * 2 * PI
        w1 = -12 + 50 * amp * c_(ph)           # >0 = Flügel unten
        w2 = 18 * amp * c_(ph - 0.7)
        w3 = 22 * amp * c_(ph - 1.3)
        sweep = 28 * amp * max(0, -s_(ph))       # Aufschlag: Hand nach hinten
        p = sym({'wing1*': (0, w1, -6 * amp * s_(ph)), 'wing2*': (0, w2, 0), 'wing3*': (0, w3, sweep)})
        p.update(add({'body': (fl_body, 0, 0), 'neck': (-fl_body * 0.7, 0, 0), 'head': (-fl_body * 0.25, 0, 0), 'tail': (-8, 0, 0),
                      'loc': (0, 0, -0.02 * h * c_(ph))}, tuck, spread))
        return p
    action(rig, S, 'Fly', cycle(A.get('fly_n', 10), flap_pose, 10))
    def glide(t):
        g = s_(t * 2 * PI)
        p = sym({'wing1*': (0, -A.get('dihedral', 8), 0), 'wing2*': (0, 3, 0), 'wing3*': (0, 4, 0)})
        p.update(add({'body': (fl_body, 4 * g, 0), 'neck': (-fl_body * 0.7, 0, 0), 'head': (-fl_body * 0.25, 0, 3 * g), 'tail': (-6, 0, 4 * g)},
                     tuck, spread))
        return p
    action(rig, S, 'Glide', cycle(50, glide, 10))
    # Auffliegen: ducken, Flügel auf, kräftige Schläge
    to = [(0, fold), (3, add({'loc': (0, 0, -0.06 * h), 'body': (15, 0, 0)}, sym({'shin*': (25, 0, 0), 'tars*': (-30, 0, 0)}), fold)),
          (5, add({'loc': (0, -0.05 * h, 0.05 * h), 'body': (25, 0, 0)}, sym({'wing1*': (0, -50, 0), 'wing3*': (0, -20, 20)}), spread))]
    for k in range(3):
        for j, t in enumerate((0.0, 0.25, 0.5, 0.75)):
            p = flap_pose(t, 1.2)
            p['loc'] = (0, -0.2 * h * (k + 1 + t), 0.35 * h * (k + 1 + t))
            to.append((7 + k * 6 + j * 1.5, p))
    to = [(int(round(f)), p) for f, p in to]
    action(rig, S, 'TakeOff', to)
    # Flattern am Boden (Schreck, Hühner)
    fl = []
    for k, t in enumerate([i / 8 for i in range(17)]):
        p = flap_pose(t * 2 % 1, 0.8)
        p.update({'body': (-10, 0, 0), 'neck': (-10, 0, 0), 'loc': (0, 0, 0.1 * h * s_(min(1, t) * PI))})
        for b in ('thigh', 'shin', 'tars', 'toe'):
            p.pop(b + '.L', None); p.pop(b + '.R', None)
        fl.append((k * 2, p))
    fl.append((36, fold))
    action(rig, S, 'Flap', fl)
    action(rig, S, 'Alert', [(0, fold), (4, add({'body': (-12, 0, 0), 'neck': (-15, 0, 0), 'head': (-5, 0, 0), 'tail': (-10, 0, 0)}, fold)),
                             (20, add({'body': (-12, 0, 0), 'neck': (-15, 0, 10), 'head': (-5, 0, 10)}, fold))])


def build_bird(S):
    body = meta_mesh(S['name'], S['shapes'](S), S['res'], S['tris_lod'] if LOD else S['tris'])
    paint(body, S['fur'], S['paint'](S))
    rigid = []
    for sx in (1, -1):
        rigid += bird_wing(S, sx)
        rigid.append(bird_fold(S, sx))
    rigid.append(bird_tail(S))
    rigid += bird_legs(S)
    rigid.append(bird_beak(S))
    rigid.append(bird_eyes(S))
    auto = []
    if S.get('furs'):
        auto.append(fur_cards(S, S['furs'](S), 'plumes'))
    B = bird_bones(S)
    rig = make_rig(S['name'], B)
    S['_rest'] = {b.name: b.matrix_local.to_quaternion() for b in rig.data.bones}
    S['scale_bones'] = ['wing1.L', 'wing1.R', 'fold.L', 'fold.R']
    S['scale_default'] = {'wing1.L': 0.02, 'wing1.R': 0.02, 'fold.L': 1.0, 'fold.R': 1.0}
    bind(rig, body, rigid, auto)
    # Körper darf nicht an Flügel-, Lauf- und Zehenknochen hängen (die werden skaliert/gedreht)
    for vg in list(body.vertex_groups):
        if vg.name.startswith(('wing', 'fold', 'tars', 'toe')):
            body.vertex_groups.remove(vg)
    fill_unweighted(body)
    for ob in auto:
        for vg in list(ob.vertex_groups):
            if vg.name.startswith(('wing', 'fold', 'tars', 'toe')):
                ob.vertex_groups.remove(vg)
        fill_unweighted(ob)
    bird_anims(rig, S)
    parts = [body] + [r[0] for r in rigid] + auto
    tri = {p.name: sum(len(f.vertices) - 2 for f in p.data.polygons) for p in parts}
    print('Dreiecke:', sum(tri.values()), {k: v for k, v in tri.items() if v > 300})
    return rig


def bird_spec(name, kind):
    """Vorlage ~0,3 m (Falkengröße); im Spiel per Maßstab: Singvogel 0,5, Eule 1,2, Falke 1, Adler 2,2, Schneehuhn 1,15, Huhn 1,4"""
    goose = kind == 'goose'
    raptor, owl, song, galli = kind in ('falcon', 'eagle'), kind == 'owl', kind == 'song', kind in ('hen', 'ptarmigan', 'goose')
    fur = {'goose': 'featherGoose', 'falcon': 'featherFalcon', 'eagle': 'featherEagle', 'owl': 'featherOwl', 'song': 'featherSong',
           'hen': 'featherHen', 'ptarmigan': 'featherPtarmigan'}[kind]
    J = {'pelvis': (0.06, 0.15), 'chest': (-0.045, 0.215), 'neck0': (-0.05, 0.225), 'head': (-0.062, 0.268), 'skull': (-0.066, 0.28),
         'beak': (-0.108, 0.272), 'tail0': (0.07, 0.15), 'tail1': (0.19, 0.09),
         'hip': (0.02, 0.15), 'knee': (0.0, 0.12), 'ankle': (0.022, 0.07), 'foot': (0.008, 0.008), 'toe': (-0.03, 0.0)}
    hr = 0.032
    if owl:
        J.update({'pelvis': (0.04, 0.12), 'chest': (-0.02, 0.22), 'neck0': (-0.02, 0.23), 'head': (-0.025, 0.27), 'skull': (-0.03, 0.29),
                  'beak': (-0.072, 0.27), 'tail0': (0.045, 0.12), 'tail1': (0.1, 0.04), 'knee': (0.0, 0.1), 'ankle': (0.012, 0.055)})
        hr = 0.05
    if galli:
        J.update({'pelvis': (0.07, 0.2), 'chest': (-0.07, 0.24), 'neck0': (-0.075, 0.25), 'head': (-0.1, 0.33), 'skull': (-0.105, 0.345),
                  'beak': (-0.14, 0.335), 'tail0': (0.09, 0.22), 'tail1': (0.16, 0.3) if kind == 'hen' else (0.17, 0.2),
                  'hip': (0.02, 0.17), 'knee': (0.01, 0.13), 'ankle': (0.03, 0.08), 'foot': (0.01, 0.008), 'toe': (-0.035, 0.0)})
        hr = 0.03
    if goose:   # Hausgans: lang gestreckter Körper, langer Hals, aufrecht getragener Kopf, kurze Beine
        J.update({'pelvis': (0.08, 0.16), 'chest': (-0.08, 0.19), 'neck0': (-0.1, 0.21), 'head': (-0.14, 0.38), 'skull': (-0.15, 0.39),
                  'beak': (-0.205, 0.38), 'tail0': (0.12, 0.18), 'tail1': (0.18, 0.21),
                  'hip': (0.03, 0.13), 'knee': (0.02, 0.1), 'ankle': (0.03, 0.06), 'foot': (0.015, 0.006), 'toe': (-0.03, 0.0)})
        hr = 0.026
    if song:
        J.update({'beak': (-0.1, 0.275), 'tail1': (0.18, 0.1)})
    if kind == 'ptarmigan':   # gedrungen, kurze befiederte Läufe
        for k in list(J):
            if k not in ('foot', 'toe'):
                J[k] = (J[k][0], J[k][1] - (0.045 if k not in ('knee', 'ankle') else 0.04 if k == 'knee' else 0.03))
    S = dict(name=name, kind='bird', bird=kind, J=J, leg_x=0.022 if not galli else 0.028, h=0.28, res=0.0022, tris=4500, tris_lod=1500,
             fur=fur, head_r=hr)
    bw = {'owl': 0.05, 'hen': 0.055, 'ptarmigan': 0.055, 'goose': 0.06}.get(kind, 0.042)

    def shapes(S):
        E = Shp(); P = lambda n, s=0: jp(S, n, s)
        pv, ch = P('pelvis'), P('chest')
        mid = pv.lerp(ch, 0.5)
        ax = (ch - pv).normalized()
        tilt = math.atan2(ax.z, -ax.y)
        L = (ch - pv).length
        E.ell(mid + Vector((0, -0.005, -0.008)), (bw, L * 0.8, bw * 1.0), (-tilt, 0, 0))                 # Rumpf (Tropfenform)
        E.ell(ch + Vector((0, 0.01, -0.03)), (bw * 0.95, bw * 0.85, bw * 1.0), (-tilt, 0, 0))            # Brust
        E.ell(pv.lerp(P('tail0'), 0.5) + Vector((0, 0, -0.004)), (bw * 0.55, bw * 0.7, bw * 0.45), (-tilt, 0, 0))
        if goose:   # S-förmiger langer Hals
            mid_n = P('neck0').lerp(P('head'), 0.5) + Vector((0, 0.02, 0))
            E.cap(P('neck0') + Vector((0, 0.012, -0.012)), mid_n, hr * 0.85)
            E.cap(mid_n, P('head'), hr * 0.7)
        else:
            E.cap(P('neck0') + Vector((0, 0.012, -0.012)), P('head'), hr * (0.75 if not owl else 0.9))
        sk = P('skull')
        E.ell(sk, (hr * (1.0 if not owl else 1.15), hr * (1.05 if not owl else 0.85), hr * (0.95 if not owl else 0.95)))
        if owl:
            E.ell(sk + Vector((0, -0.02, -0.005)), (hr * 0.95, hr * 0.5, hr * 0.9))                         # Gesichtsschleier
        E.ell(P('tail0') + Vector((0, -0.01, 0.0)), (bw * 0.5, bw * 0.6, bw * 0.4))
        for sx in (1, -1):
            Q = lambda n: P(n, sx)
            E.ell(Q('knee').lerp(Q('ankle'), 0.1) + Vector((-sx * 0.004, 0, 0)), (0.012 if not owl else 0.017, 0.014, 0.03))   # Unterschenkel (befiedert)
            if owl or kind == 'ptarmigan':
                E.cap(Q('ankle'), Q('foot') + Vector((0, 0, 0.006)), 0.0085)                               # befiederter Lauf
        return E
    S['shapes'] = shapes

    def paint_rules(S):
        f0 = S['fur']
        sk = jp(S, 'skull')
        R = []
        if owl:
            R += [(f0 + 'Disc', lambda c, n: c.z > sk.z - hr * 0.8 and n.y < -0.55 and c.y < sk.y - hr * 0.2),
                  (f0 + 'Dark', lambda c, n: c.z > sk.z - hr and n.y < -0.2 and n.y > -0.55 and c.y < sk.y)]
        if kind == 'falcon':
            R += [(f0 + 'Dark', lambda c, n: c.z > sk.z - hr * 0.9 and c.z < sk.z + hr * 0.1 and abs(c.x) > hr * 0.5 and n.y < 0.2 and c.y < sk.y + 0.01),
                  (f0 + 'Back', lambda c, n: c.z > sk.z - 0.005 and n.z > 0.2)]
        if kind == 'eagle':
            R += [(f0 + 'Head', lambda c, n: c.z > jp(S, 'head').z - 0.03)]
        if kind == 'song':
            R += [(f0 + 'Breast', lambda c, n: n.y < -0.3 and c.z < sk.z - 0.01 and c.z > 0.13)]
        if kind == 'hen':
            R += [(f0 + 'Light', lambda c, n: c.z > jp(S, 'neck0').z - 0.02 and c.z < sk.z - 0.02)]
        if kind == 'ptarmigan':
            R += [(f0 + 'Dark', lambda c, n: abs(c.z - (sk.z + 0.004)) < 0.006 and abs(c.x) > hr * 0.5 and c.y < sk.y)]
        if raptor or owl:
            # Brust: Tropfenflecken (Grundfarbe) in Reihen, dazwischen hell
            drop = lambda c: math.sin(c.z * 300) > 0.45 and math.sin(c.x * 260 + math.floor(c.z * 300 / 6.283) * 1.7) > 0.1
            R += [(f0, lambda c, n: n.y < -0.4 and c.z < sk.z - 0.05 and c.z > 0.09 and drop(c)),
                  (f0 + 'Light', lambda c, n: n.y < -0.4 and c.z < sk.z - 0.04 and c.z > 0.08)]
        R += [(f0 + 'Light', lambda c, n: n.z < -0.4 and c.z < 0.16),
              (f0 + 'Back', lambda c, n: n.z > 0.5 and c.z > 0.16)]
        return R
    S['paint'] = paint_rules
    span = {'falcon': 0.4, 'eagle': 0.4, 'owl': 0.36, 'song': 0.26, 'hen': 0.24, 'ptarmigan': 0.25, 'goose': 0.34}[kind]
    S['wing'] = dict(x=bw * 0.85, y=jp(S, 'chest').y + 0.02, z=jp(S, 'chest').z - 0.008, span=span,
                     chord_p={'falcon': 0.16, 'eagle': 0.15, 'owl': 0.15, 'song': 0.11, 'hen': 0.11, 'ptarmigan': 0.11, 'goose': 0.13}[kind],
                     chord_s={'falcon': 0.11, 'eagle': 0.13, 'owl': 0.13, 'song': 0.075, 'hen': 0.09, 'ptarmigan': 0.09, 'goose': 0.1}[kind],
                     fw={'falcon': 0.02, 'eagle': 0.026, 'owl': 0.026, 'song': 0.016, 'hen': 0.022, 'ptarmigan': 0.022, 'goose': 0.024}[kind],
                     np=9 if not galli else 8, ns=10, p_a0=8, p_a1=(70 if kind == 'eagle' else 48 if kind != 'falcon' else 34),
                     bands=(4 if owl or kind == 'falcon' else 0), tip_from=0.65 if kind != 'eagle' else 0.55, sec_tip=raptor)
    S['fold'] = dict(len={'owl': 0.15, 'hen': 0.17, 'ptarmigan': 0.16, 'song': 0.17, 'goose': 0.2}.get(kind, 0.2), drop=0.035, w=0.03 if not song else 0.026,
                     out=0.006, slope=0.35 if not galli else 0.1, tip_x=0.02)
    S['tailfan'] = dict(n=10 if not galli else 12, fw=0.02 if not song else 0.016, spread=0.25 if not owl else 0.3, w=0.012,
                        bands=3 if (owl or kind == 'falcon') else 0, tip=raptor or kind == 'ptarmigan', mat='Wing' if not galli else 'Tail',
                        upcurl=kind == 'hen', lift=0.3 if kind == 'hen' else 0, round=1 if owl else 0, fork=1 if song else 0)
    S['legs'] = dict(r=0.0045 if not galli else 0.006, toe=0.03 if not galli else 0.034, mat='birdLeg' if (raptor or kind == 'hen') else 'birdLegGrey',
                     talon=0.012 if (raptor or owl) else 0.004)
    if owl or kind == 'ptarmigan':
        S['legs']['mat'] = fur + 'Light'
    if goose:
        S['legs'].update(mat='legGoose', toe=0.04, r=0.008)
    S['beak'] = dict(type='hook' if (raptor or owl) else 'cone', r=0.009 if raptor else 0.007 if owl else 0.008 if galli else 0.006,
                     base=(0, -hr * 0.85, -hr * 0.12), mat='beakDark' if (kind == 'falcon' or owl) else 'beak', cere=raptor,
                     comb=kind == 'hen')
    if kind == 'eagle':
        S['beak'].update(mat='beak', r=0.011)
    if goose:
        S['beak'].update(mat='beakGoose', r=0.011, comb=False)
    S['eye'] = dict(off=(hr * 0.62, -hr * 0.55, hr * 0.12), dir=(0.75, -0.6, 0.1), r=hr * 0.22)
    if raptor:
        S['eye'].update(iris='irisBrown' if kind == 'falcon' else 'irisAmber', pupil=0.55, brow=True, dir=(0.55, -0.82, 0.1), r=hr * 0.26)
    if owl:
        S['eye'] = dict(off=(hr * 0.42, -hr * 0.9, hr * 0.12), dir=(0.22, -0.97, 0.04), r=hr * 0.26, iris='irisOrange', pupil=0.55)
        S['beak'].update(base=(0, -hr * 0.95, -hr * 0.2))
    if song:
        S['eye'].update(r=hr * 0.27)
    if galli:
        S['eye'].update(iris='irisOrange' if kind == 'hen' else None, pupil=0.5, r=hr * 0.2, dir=(0.95, -0.25, 0.1))
        if kind == 'ptarmigan':
            S['eye'].pop('iris', None)
    S['anim'] = dict(jerk=35 if song else 25, look=150 if owl else 70, fly_n=6 if song else 12 if (raptor or owl) else 7,
                     fly_body=55 if not owl else 60, walk_n=16, peck=(35, 30, 25) if not galli else (45, 40, 20), dihedral=10 if raptor else 4)

    def furs(S):
        P = lambda n: jp(S, n)
        F = []
        if kind == 'hen':
            F.append(dict(path=[P('neck0') + Vector((0, 0.01, -0.02)), P('head') + Vector((0, 0.01, -0.01))], r=[0.03, 0.025], n=40,
                          len=(0.03, 0.05), ang=(-2.2, 2.2), back=1.2, droop=0.8, out=0.25, w=0.01, mat=fur + 'Light'))
        if raptor or owl:
            F.append(dict(path=[P('knee'), P('ankle')], r=[0.012, 0.012], n=16, len=(0.015, 0.025), ang=(-3, 3), back=0.2, droop=1.0,
                          out=0.3, w=0.008, mat=fur + 'Light'))
        return F
    S['furs'] = furs
    return S


SPECS = {'fuchs': fox_spec, 'wolf': lambda: fox_spec('wolf', 'wolf'), 'katze': lambda: fox_spec('katze', 'cat'),
         'kaninchen': hare_spec, 'praeriehase': lambda: hare_spec('praeriehase', 'jack'), 'schneehase': lambda: hare_spec('schneehase', 'snow'),
         'eichhoernchen': rodent_spec, 'murmeltier': lambda: rodent_spec('murmeltier', 'marmot'),
         'praeriehund': lambda: rodent_spec('praeriehund', 'prairie'), 'eidechse': lizard_spec, 'steinbock': ibex_spec,
         'vogel': lambda: bird_spec('vogel', 'song'), 'eule': lambda: bird_spec('eule', 'owl'), 'falke': lambda: bird_spec('falke', 'falcon'),
         'adler': lambda: bird_spec('adler', 'eagle'), 'gans': lambda: bird_spec('gans', 'goose'),
         'kuh': farm_spec, 'pferd': lambda: farm_spec('pferd'), 'hund': lambda: fox_spec('hund', 'dog'), 'schneehuhn': lambda: bird_spec('schneehuhn', 'ptarmigan'), 'huhn': lambda: bird_spec('huhn', 'hen')}


# ---------------------------------------------------------------------------
#  Kontrollbilder
# ---------------------------------------------------------------------------
def render_preview(rig, folder, name, shots_anim=None):
    import os
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.display.shading.light = 'STUDIO'
    scene.display.shading.color_type = 'MATERIAL'
    scene.display.shading.show_shadows = True
    scene.render.resolution_x, scene.render.resolution_y = 700, 560
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    scene.collection.objects.link(cam)
    scene.camera = cam
    cam.data.lens = 50
    os.makedirs(folder, exist_ok=True)
    pts = [rig.matrix_world @ b.head_local for b in rig.data.bones]
    ys = [p.y for p in pts]; zs = [p.z for p in pts]
    L = max(max(ys) - min(ys), max(zs)) * 1.15
    cy = (max(ys) + min(ys)) / 2
    hz = max(zs) * 0.5
    head = rig.data.bones['head'].head_local
    shots = [('seite', Vector((L * 2.6, cy, hz + L * 0.25)), Vector((0, cy, hz))),
             ('vorne34', Vector((L * 1.5, cy - L * 2.1, hz + L * 0.6)), Vector((0, cy, hz))),
             ('kopf', head + Vector((L * 0.45, -L * 0.85, L * 0.25)), head + Vector((0, -L * 0.05, 0))),
             ('oben', Vector((L * 1.2, cy - L * 1.6, hz + L * 2.6)), Vector((0, cy, hz)))]
    tracks = {t.name: t for t in rig.animation_data.nla_tracks}
    todo = shots_anim or [('Idle', 0), ('Walk', 6), ('Run', 3), ('Alert', 14)]
    for an, fr in todo:
        if an not in tracks:
            continue
        for t in tracks.values():
            t.mute = t.name != an
        scene.frame_set(fr)
        for sn, pos, look in shots:
            if an != 'Idle' and sn != 'seite' and not (an in ('Fly', 'Glide') and sn == 'oben'):
                continue
            cam.location = pos
            cam.rotation_euler = (look - pos).to_track_quat('-Z', 'Y').to_euler()
            scene.render.filepath = os.path.join(folder, f'{name}_{an}{fr}_{sn}.png')
            bpy.ops.render.render(write_still=True)


def build(name):
    S = SPECS[name]()
    if S.get('kind') == 'bird':
        return build_bird(S)
    return build_quad(S)
