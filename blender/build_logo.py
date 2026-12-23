"""
Logo „Abenteuer in Kaladronien“ in Blender bauen und rendern.

  Wappen:   Wappenschild (Goldrand, gedämpftes Blaugrün) mit Bergkette und Schwert davor,
            eingerahmt von Bronze-Ranken mit Blättern
  Schrift:  „Abenteuer in“ klein, „Kaladronien“ groß – Alegreya Fett, als Metall-Relief
            (Gold mit dunkelbrauner Kontur)

Ergebnis (public/, im Spiel direkt nutzbar):
  public/logo/logo.webp                   ganzes Logo, durchsichtiger Hintergrund (Titelbildschirm)
  public/logo/wappen.webp                 nur das Wappen (Ladebildschirm, Weltkarte)
  public/icons/icon-192.png, icon-512.png, icon-maskable-512.png, apple-touch-icon.png   App-Symbol

Aufruf:  <python mit bpy> blender/build_logo.py
"""
import bpy, bmesh, math, os, sys, shutil, tempfile
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import hex_rgb, ROOT  # noqa: E402

FONT = os.environ.get('LOGO_FONT') or os.path.join(tempfile.gettempdir(), 'alegreya-700.ttf')
OUT = os.path.join(ROOT, 'public', 'logo')
ICONS = os.path.join(ROOT, 'public', 'icons')

# gedämpfte Farben (ART_STYLE.md): Altgold, Bronze, Messing, tiefes Blaugrün
COL = {
    'gold':    0xc9a253, 'goldDark': 0x8a6a33, 'bronze': 0x7d5f3a, 'leaf': 0x6f7d48,
    'field':   0x2f5157, 'field2': 0x264247, 'stone': 0x8d8b84, 'stoneDark': 0x66655f, 'snow': 0xe8e4da,
    'steel':   0xb9bec2, 'grip': 0x5a3a26, 'outline': 0x2a1a10,
}


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def mat(name, color, metal=0.0, rough=0.6, emit=0.0):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*hex_rgb(color), 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    if emit:
        b.inputs['Emission Color'].default_value = (*hex_rgb(color), 1)
        b.inputs['Emission Strength'].default_value = emit
    return m


def link(obj):
    bpy.context.scene.collection.objects.link(obj)
    return obj


def bevel(obj, w=0.02, seg=3):
    mod = obj.modifiers.new('bev', 'BEVEL'); mod.width = w; mod.segments = seg; mod.limit_method = 'ANGLE'
    obj.modifiers.new('wn', 'WEIGHTED_NORMAL')
    return obj


def prism(name, pts, depth, material, z=0.0, bev=0.02):
    """Flache Form aus 2D-Umriss (x, y in Bildebene), nach vorne (−Y in Blender) extrudiert."""
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    vs = [bm.verts.new((x, z, y)) for x, y in pts]
    face = bm.faces.new(vs)
    ex = bmesh.ops.extrude_face_region(bm, geom=[face])
    for v in ex['geom']:
        if isinstance(v, bmesh.types.BMVert):
            v.co.y -= depth
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    o = link(bpy.data.objects.new(name, me)); o.data.materials.append(material)
    if bev:
        bevel(o, bev)
    return o


def shield_outline(w, top, bottom, n=40):
    """Umriss eines Wappenschilds: oben gerade, Seiten gerade, unten zur Spitze gerundet."""
    pts = [(-w, top), (w, top)]
    shoulder = top - (top - bottom) * 0.42
    pts.append((w, shoulder))
    for i in range(1, n):
        t = i / n
        a = t * math.pi / 2
        x = w * math.cos(a) ** 1.15
        y = shoulder - (shoulder - bottom) * math.sin(a) ** 0.9
        pts.append((x, y))
    pts.append((0, bottom))
    for x, y in reversed(pts[2:-1]):
        pts.append((-x, y))
    pts.append((-w, shoulder))
    return pts


def crest(cx=0.0, cy=0.0, s=1.0):
    """Wappen um (cx, cy) in Bildebene (x, z in Blender). Größe ~ 2 x 2.5 * s."""
    gold = mat('gold', COL['gold'], 1.0, 0.32)
    goldD = mat('goldDark', COL['goldDark'], 1.0, 0.45)
    field = mat('field', COL['field'], 0.1, 0.55)
    stone = mat('stone', COL['stone'], 0.0, 0.8)
    stoneD = mat('stoneDark', COL['stoneDark'], 0.0, 0.85)
    snow = mat('snow', COL['snow'], 0.0, 0.5)
    steel = mat('steel', COL['steel'], 1.0, 0.22)
    grip = mat('grip', COL['grip'], 0.0, 0.7)
    bronze = mat('bronze', COL['bronze'], 1.0, 0.4)
    leaf = mat('leaf', COL['leaf'], 0.3, 0.5)
    outline = mat('outline', COL['outline'], 0.0, 0.9)
    P = lambda pts: [(cx + x * s, cy + y * s) for x, y in pts]

    # dunkle Kontur, Goldrand, Feld
    prism('crest_outline', P(shield_outline(1.08, 1.12, -1.55)), 0.06 * s, outline, z=0.10 * s, bev=0)
    prism('crest_rim', P(shield_outline(1.0, 1.05, -1.45)), 0.14 * s, gold, z=0.06 * s, bev=0.03 * s)
    prism('crest_field', P(shield_outline(0.86, 0.93, -1.28)), 0.1 * s, field, z=-0.04 * s, bev=0.015 * s)
    # Querband oben (dunkleres Gold) mit drei Nieten
    prism('crest_band', P([(-0.86, 0.93), (0.86, 0.93), (0.86, 0.68), (-0.86, 0.68)]), 0.1 * s, goldD, z=-0.08 * s, bev=0.01 * s)
    for x in (-0.55, 0.0, 0.55):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.07 * s, location=(cx + x * s, -0.2 * s, cy + 0.805 * s), segments=16, ring_count=8)
        o = bpy.context.object; o.scale.y = 0.6; o.data.materials.append(gold)
        bpy.ops.object.shade_smooth()

    # Bergkette (zwei Gipfel, Schatten- und Lichtseite, Schneekappen)
    def peak(px, py, w, h, name):
        prism(name + '_l', P([(px - w, py), (px, py + h), (px, py)]), 0.05 * s, stone, z=-0.16 * s, bev=0.006 * s)
        prism(name + '_r', P([(px, py), (px, py + h), (px + w, py)]), 0.05 * s, stoneD, z=-0.16 * s, bev=0.006 * s)
        k = 0.34
        prism(name + '_snow', P([(px - w * k, py + h * (1 - k)), (px, py + h), (px + w * k, py + h * (1 - k)),
                                 (px + w * k * 0.4, py + h * (1 - k) - 0.06), (px, py + h * (1 - k) + 0.02),
                                 (px - w * k * 0.5, py + h * (1 - k) - 0.07)]), 0.05 * s, snow, z=-0.2 * s, bev=0.005 * s)
    peak(0.42, -0.62, 0.48, 0.95, 'peak_b')
    peak(-0.32, -0.62, 0.6, 1.2, 'peak_a')
    # Hügel / Grund vor den Bergen (unterhalb laufen sie in die Schildspitze aus)
    prism('crest_ground', P([(-0.86, -0.62), (0.86, -0.62), (0.7, -0.78), (-0.7, -0.78)]), 0.05 * s, mat('leafDark', 0x4d5a35, 0.0, 0.8), z=-0.17 * s, bev=0.006 * s)

    # Schwert senkrecht vor allem
    zf = -0.28 * s
    blade = [(-0.085, 0.55), (0.085, 0.55), (0.085, -1.05), (0.0, -1.32), (-0.085, -1.05)]
    prism('sword_blade', P(blade), 0.07 * s, steel, z=zf, bev=0.025 * s)
    prism('sword_fuller', P([(-0.018, 0.5), (0.018, 0.5), (0.018, -0.9), (-0.018, -0.9)]), 0.02 * s, mat('steelDark', 0x7d8287, 1.0, 0.35), z=zf - 0.07 * s, bev=0)
    prism('sword_guard', P([(-0.5, 0.66), (0.5, 0.66), (0.42, 0.53), (-0.42, 0.53)]), 0.11 * s, gold, z=zf + 0.02 * s, bev=0.03 * s)
    for x in (-0.5, 0.5):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.075 * s, location=(cx + x * s, zf - 0.035 * s, cy + 0.6 * s), segments=16, ring_count=8)
        o = bpy.context.object; o.data.materials.append(gold); bpy.ops.object.shade_smooth()
    prism('sword_grip', P([(-0.06, 1.12), (0.06, 1.12), (0.06, 0.66), (-0.06, 0.66)]), 0.09 * s, grip, z=zf + 0.01 * s, bev=0.03 * s)
    for i in range(5):
        y = 0.72 + i * 0.09
        prism(f'sword_wrap{i}', P([(-0.068, y), (0.068, y + 0.035), (0.068, y + 0.055), (-0.068, y + 0.02)]), 0.1 * s, mat('gripLight', 0x7a5236, 0.0, 0.6), z=zf + 0.005 * s, bev=0)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.12 * s, location=(cx, zf - 0.04 * s, cy + 1.22 * s), segments=24, ring_count=12)
    o = bpy.context.object; o.data.materials.append(gold); bpy.ops.object.shade_smooth()
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.055 * s, location=(cx, zf - 0.13 * s, cy + 1.22 * s), segments=16, ring_count=8)
    o = bpy.context.object; o.data.materials.append(mat('gem', 0x8a3b32, 0.2, 0.2, 0.15)); bpy.ops.object.shade_smooth()

    # Ranken links und rechts (Bronze), mit Blättern und Spiralenden
    for side in (-1, 1):
        pts = []
        for i in range(48):
            t = i / 47
            ang = -1.95 + t * 3.1
            r = 1.32 + 0.18 * math.sin(t * math.pi)
            x = side * (0.05 + r * math.cos(ang) * 0.95)
            y = -0.15 + r * math.sin(ang) * 1.12
            pts.append((x, y))
        # Spirale oben am Ende
        ex, ey = pts[-1]
        for i in range(1, 22):
            a = i / 21 * math.pi * 1.6
            rr = 0.22 * (1 - i / 26)
            pts.append((ex - side * (0.22 - rr * math.cos(a)), ey + rr * math.sin(a)))
        curve(f'vine_{side}', P(pts), 0.07 * s, bronze, z=0.02 * s, taper=True)
        # Blätter entlang der Ranke
        for k, i in enumerate(range(5, 46, 6)):
            x, y = pts[i]; x2, y2 = pts[i + 1]
            ang = math.atan2(y2 - y, x2 - x) + side * (0.9 if k % 2 else -0.9) + (math.pi if k % 2 else 0)
            leaf_obj(f'leaf_{side}_{k}', cx + x * s, cy + y * s, ang, (0.27 if k % 2 else 0.22) * s, leaf, z=0.0)
            if k % 3 == 1:
                bpy.ops.mesh.primitive_uv_sphere_add(radius=0.06 * s, location=(cx + x * s, -0.06 * s, cy + y * s), segments=12, ring_count=6)
                o = bpy.context.object; o.data.materials.append(mat('berry', 0x8a3b32, 0.2, 0.35)); bpy.ops.object.shade_smooth()


def curve(name, pts2d, radius, material, z=0.0, taper=False):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'
    sp = cu.splines.new('POLY'); sp.points.add(len(pts2d) - 1)
    n = len(pts2d)
    for i, (x, y) in enumerate(pts2d):
        sp.points[i].co = (x, z, y, 1)
        sp.points[i].radius = (1.0 - 0.75 * i / n) if taper else 1.0
    cu.bevel_depth = radius; cu.bevel_resolution = 4; cu.use_fill_caps = True
    o = link(bpy.data.objects.new(name, cu)); o.data.materials.append(material)
    return o


def leaf_obj(name, x, y, ang, size, material, z=0.0):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, location=(x, z, y), segments=16, ring_count=8)
    o = bpy.context.object; o.name = name
    o.scale = (size, size * 0.18, size * 0.42)
    o.rotation_euler = (0, -ang, 0)
    # Blattspitze: vordere Hälfte etwas spitzer ziehen
    for v in o.data.vertices:
        if v.co.x > 0:
            v.co.z *= 1 - 0.55 * v.co.x
        v.co.x += 0.6
    o.data.materials.append(material); bpy.ops.object.shade_smooth()
    return o


def text(body, size, cx, cy, extrude=0.06, name='txt', spacing=1.0):
    font = bpy.data.fonts.load(FONT)
    gold = mat('textGold', COL['gold'], 1.0, 0.3)
    outline = mat('outline', COL['outline'], 0.0, 0.9)
    objs = []
    for layer, (m, off, ext, bev, zz) in enumerate([(outline, 0.045, extrude * 0.5, 0.0, 0.1), (gold, 0.0, extrude, 0.022, 0.0)]):
        cu = bpy.data.curves.new(f'{name}{layer}', 'FONT'); cu.body = body; cu.font = font
        cu.size = size; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.space_character = spacing
        cu.extrude = ext; cu.bevel_depth = bev * size; cu.bevel_resolution = 3; cu.offset = off * size
        o = link(bpy.data.objects.new(f'{name}{layer}', cu))
        o.rotation_euler = (math.radians(90), 0, 0)
        o.location = (cx, zz * size, cy)
        o.data.materials.append(m)
        objs.append(o)
    return objs


def flourish(cx, cy, side, length, s=1.0):
    """Zierlinie neben einer Schriftzeile: gerade Linie, am inneren Ende eine Spirale, außen eine Raute."""
    gold = mat('textGold', COL['gold'], 1.0, 0.3)
    pts = [(cx + side * (length - i / 30 * length), cy + 0.06 * math.sin(i / 30 * math.pi * 2)) for i in range(31)]
    ex, ey = pts[-1]
    for i in range(1, 24):
        a = i / 23 * math.pi * 1.7
        rr = 0.16 * s * (1 - i / 30)
        pts.append((ex - side * rr * math.sin(a), ey + 0.16 * s - rr * math.cos(a) - 0.16 * s + rr))
    curve(f'flourish_{side}_{cy}', pts, 0.035 * s, gold, taper=False)
    d = 0.13 * s; ox = cx + side * length
    prism(f'diamond_{side}_{cy}', [(ox - d, cy), (ox, cy + d), (ox + d, cy), (ox, cy - d)], 0.06, gold, z=0.03, bev=0.02)


def autocrop(path, pad=12):
    from PIL import Image
    im = Image.open(path); bb = im.getchannel('A').getbbox()
    if bb:
        im.crop((max(0, bb[0] - pad), max(0, bb[1] - pad), min(im.width, bb[2] + pad), min(im.height, bb[3] + pad))).save(path)


def world_and_lights():
    sc = bpy.context.scene
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    nt = w.node_tree; bg = nt.nodes['Background']
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position = 0.35; ramp.color_ramp.elements[0].color = (*hex_rgb(0x2a1c12), 1)
    ramp.color_ramp.elements[1].position = 0.62; ramp.color_ramp.elements[1].color = (*hex_rgb(0xfff0d0), 1)
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = -1; mr.inputs['From Max'].default_value = 1
    nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    nt.links.new(sep.outputs['Z'], mr.inputs['Value'])
    nt.links.new(mr.outputs['Result'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = 0.9

    def light(kind, loc, energy, color, size=4):
        L = bpy.data.lights.new(kind, 'AREA'); L.energy = energy; L.color = color; L.size = size
        o = link(bpy.data.objects.new(kind, L)); o.location = loc
        o.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    light('key', (-5, -7, 6), 900, (1.0, 0.9, 0.75), 5)
    light('fill', (6, -6, -1), 250, (0.75, 0.82, 1.0), 6)
    light('rim', (0, 5, 4), 500, (1.0, 0.95, 0.85), 6)


def render(path, res, ortho, center, transparent=True):
    sc = bpy.context.scene
    cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = ortho
    co = link(bpy.data.objects.new('cam', cam)); co.location = (center[0], -20, center[1])
    co.rotation_euler = (math.radians(90), 0, 0)
    sc.camera = co
    eng = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items]
    sc.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in eng else 'BLENDER_EEVEE'
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.film_transparent = transparent
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
    sc.render.filepath = path
    try:
        sc.eevee.taa_render_samples = 64
    except AttributeError:
        pass
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(co)
    print('gerendert', path)


def to_webp(png, quality=92):
    from PIL import Image
    Image.open(png).save(png.replace('.png', '.webp'), 'WEBP', quality=quality, method=6)


def app_icons(crest_png):
    """App-Symbol: Wappen auf dunklem Holz-Braun mit feinem Goldrand (normal + maskable)."""
    from PIL import Image, ImageDraw, ImageFilter
    crest_img = Image.open(crest_png).convert('RGBA')

    def make(size, crest_frac, rounded):
        im = Image.new('RGBA', (size, size), (0, 0, 0, 0))
        bg = Image.new('RGBA', (size, size))
        d = ImageDraw.Draw(bg)
        for y in range(size):  # sanfter Verlauf, oben wärmer
            t = y / size
            c = tuple(int(a + (b - a) * t) for a, b in zip((74, 52, 36), (34, 23, 16)))
            d.line([(0, y), (size, y)], fill=(*c, 255))
        mask = Image.new('L', (size, size), 0)
        md = ImageDraw.Draw(mask)
        r = int(size * 0.2) if rounded else 0
        md.rounded_rectangle([0, 0, size - 1, size - 1], r, fill=255)
        im.paste(bg, (0, 0), mask)
        if rounded:
            ImageDraw.Draw(im).rounded_rectangle([size * 0.035, size * 0.035, size * 0.965, size * 0.965], int(r * 0.85),
                                                 outline=(201, 162, 83, 255), width=max(2, size // 90))
        ch = int(size * crest_frac)
        cw = int(crest_img.width * ch / crest_img.height)
        c = crest_img.resize((cw, ch), Image.LANCZOS)
        shadow = Image.new('RGBA', c.size, (0, 0, 0, 0)); shadow.putalpha(c.getchannel('A').point(lambda a: a * 0.55))
        shadow = shadow.filter(ImageFilter.GaussianBlur(size / 80))
        ox, oy = (size - cw) // 2, (size - ch) // 2
        im.alpha_composite(shadow, (ox + size // 100, oy + size // 60))
        im.alpha_composite(c, (ox, oy))
        return im

    os.makedirs(ICONS, exist_ok=True)
    big = make(1024, 0.82, True)
    for name, px in (('icon-512.png', 512), ('icon-192.png', 192), ('apple-touch-icon.png', 180)):
        big.resize((px, px), Image.LANCZOS).save(os.path.join(ICONS, name))
    make(1024, 0.62, False).resize((512, 512), Image.LANCZOS).save(os.path.join(ICONS, 'icon-maskable-512.png'))
    big.resize((64, 64), Image.LANCZOS).save(os.path.join(ICONS, 'favicon-64.png'))


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    tmp = tempfile.mkdtemp()
    # 1) nur Wappen
    clear(); world_and_lights(); crest(0, 0, 1.0)
    render(os.path.join(tmp, 'wappen.png'), (1100, 1100), 3.7, (0, -0.12))
    # 2) ganzes Logo: Wappen oben, Schrift darunter
    clear(); world_and_lights(); crest(0, 1.78, 0.78)
    text('Abenteuer in', 0.62, 0, -0.08, name='t_small', spacing=1.05)
    for side in (-1, 1):
        flourish(side * 1.78, -0.02, side, 0.9)
    text('Kaladronien', 1.55, 0, -1.2, name='t_big', spacing=1.02)
    render(os.path.join(tmp, 'logo.png'), (2400, 1600), 9.6, (0, 0.6))
    for n in ('wappen', 'logo'):
        autocrop(os.path.join(tmp, n + '.png'))
        shutil.copy(os.path.join(tmp, n + '.png'), os.path.join(OUT, n + '.png'))
        to_webp(os.path.join(OUT, n + '.png'))
    app_icons(os.path.join(OUT, 'wappen.png'))
    for n in ('wappen', 'logo'):   # im Spiel reicht WebP (PNG wäre 1 MB groß)
        os.remove(os.path.join(OUT, n + '.png'))
    print('fertig')
