"""
Dorfbewohner aus Blender: Figur mit Skelett und vier Animationen.

  Idle  – atmen, leicht wippen (Schleife)
  Walk  – laufen (Beine und Arme schwingen gegeneinander)
  Wave  – rechte Hand winkt
  Work  – rechter Arm hebt und schlägt (Hammer, Besen, Kessel umrühren)

Jede Figur ist EIN Mesh, starr an die Knochen gebunden (jeder Körperteil folgt
genau einem Knochen – passt zum Low-Poly-Stil und ist billig im Spiel).
Materialien „skin“, „hair“, „cloth“ färbt das Spiel um (Charakterfarben).
Der Knochen „hand_R“ ist der Griffpunkt für Werkzeuge (Hammer, Besen, Krug).

Aufruf:  bl/bin/python blender/build_characters.py [vorschau.png]
"""
import bpy, bmesh, math, os, sys
from mathutils import Matrix, Vector, Quaternion

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import material, PAL, hex_rgb  # noqa: E402

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets', 'models')
FPS = 25

# Knochen: Name, Kopf, Ende, Eltern
BONES = [
    ('root',   (0, 0, 0),           (0, 0, 0.25),       None),
    ('hips',   (0, 0, 0.45),        (0, 0, 0.62),       'root'),
    ('spine',  (0, 0, 0.62),        (0, 0, 1.08),       'hips'),
    ('head',   (0, 0, 1.08),        (0, 0, 1.85),       'spine'),
    ('arm_L',  (0.40, 0, 1.0),      (0.45, 0, 0.62),    'spine'),
    ('arm_R',  (-0.40, 0, 1.0),     (-0.45, 0, 0.62),   'spine'),
    ('hand_R', (-0.45, 0, 0.62),    (-0.45, 0, 0.48),   'arm_R'),
    ('leg_L',  (0.15, 0, 0.46),     (0.15, 0, 0.06),    'hips'),
    ('leg_R',  (-0.15, 0, 0.46),    (-0.15, 0, 0.06),   'hips'),
]


class Body:
    """Sammelt Körperteile in einem bmesh; jedes Teil gehört zu einem Knochen."""
    def __init__(self):
        self.bm = bmesh.new()
        self.dl = self.bm.verts.layers.deform.verify()
        self.mats = []
        self.groups = [b[0] for b in BONES]

    def _put(self, tmp, mat, bone, M):
        bmesh.ops.transform(tmp, matrix=M, verts=tmp.verts)
        if mat not in self.mats:
            self.mats.append(mat)
        mi = self.mats.index(mat)
        gi = self.groups.index(bone)
        for f in tmp.faces:
            f.material_index = mi
            f.smooth = False
        me = bpy.data.meshes.new('tmp')
        tmp.to_mesh(me)
        tmp.free()
        off, foff = len(self.bm.verts), len(self.bm.faces)
        self.bm.from_mesh(me)
        self.bm.verts.ensure_lookup_table()
        self.bm.faces.ensure_lookup_table()
        for v in self.bm.verts[off:]:
            v[self.dl][gi] = 1.0
        for f in self.bm.faces[foff:]:
            f.material_index = mi
            f.smooth = False
        bpy.data.meshes.remove(me)

    def ball(self, mat, bone, loc, r, scale=(1, 1, 1), sub=2, rot=(0, 0, 0)):
        tmp = bmesh.new()
        bmesh.ops.create_icosphere(tmp, subdivisions=sub, radius=r)
        M = Matrix.Translation(loc) @ Matrix.LocRotScale(None, Quaternion((1, 0, 0), rot[0]) @ Quaternion((0, 1, 0), rot[1]) @ Quaternion((0, 0, 1), rot[2]), None) @ Matrix.Diagonal((*scale, 1))
        self._put(tmp, mat, bone, M)

    def cyl(self, mat, bone, loc, r1, r2, h, seg=10, rot=(0, 0, 0), scale=(1, 1, 1)):
        tmp = bmesh.new()
        bmesh.ops.create_cone(tmp, cap_ends=True, segments=seg, radius1=r1, radius2=r2, depth=h)
        M = Matrix.Translation(loc) @ Matrix.LocRotScale(None, Quaternion((1, 0, 0), rot[0]) @ Quaternion((0, 1, 0), rot[1]) @ Quaternion((0, 0, 1), rot[2]), None) @ Matrix.Diagonal((*scale, 1))
        self._put(tmp, mat, bone, M)

    def box(self, mat, bone, loc, size, rot=(0, 0, 0)):
        tmp = bmesh.new()
        bmesh.ops.create_cube(tmp, size=1)
        M = Matrix.Translation(loc) @ Matrix.LocRotScale(None, Quaternion((1, 0, 0), rot[0]) @ Quaternion((0, 1, 0), rot[1]) @ Quaternion((0, 0, 1), rot[2]), None) @ Matrix.Diagonal((*size, 1))
        self._put(tmp, mat, bone, M)

    def torus(self, mat, bone, loc, R, r, seg=14):
        for i in range(seg):
            a = i / seg * math.tau
            self.ball(mat, bone, (loc[0] + math.cos(a) * R, loc[1] + math.sin(a) * R, loc[2]), r, sub=1)


def build(name, o):
    """o: Optionen (beard, apron, skirt, longHair, hat, bun, shawl, scarf, belly)"""
    B = Body()
    s = o.get('belly', 1.0)
    # Beine + Stiefel
    for side, bone in ((1, 'leg_L'), (-1, 'leg_R')):
        B.cyl('woodDark', bone, (0.15 * side, 0, 0.3), 0.09, 0.09, 0.36, seg=8)
        B.ball('woodDark', bone, (0.15 * side, -0.05, 0.08), 0.13, scale=(0.9, 1.3, 0.65), sub=1)
    # Rumpf (leicht bauchig), Gürtel
    B.cyl('cloth', 'spine', (0, 0, 0.78), 0.36 * s, 0.30, 0.56, seg=12)
    B.ball('cloth', 'spine', (0, 0, 0.98), 0.31, scale=(1, 0.9, 0.45), sub=2)
    B.cyl('wood', 'hips', (0, 0, 0.55), 0.38 * s, 0.38 * s, 0.1, seg=12)
    B.box('gold', 'hips', (0, -0.37 * s, 0.55), (0.12, 0.04, 0.09))
    if o.get('skirt'):
        B.cyl('cloth', 'hips', (0, 0, 0.36), 0.48, 0.37 * s, 0.36, seg=12)
    else:
        B.cyl('cloth', 'hips', (0, 0, 0.44), 0.36 * s, 0.36 * s, 0.16, seg=12)
    if o.get('apron'):
        B.box(o['apron'], 'spine', (0, -0.33 * s, 0.72), (0.5, 0.06, 0.62))
        B.box(o['apron'], 'spine', (0, -0.27, 1.02), (0.36, 0.05, 0.2))
    if o.get('shawl'):
        B.cyl(o['shawl'], 'spine', (0, 0, 1.0), 0.42, 0.26, 0.18, seg=12)
    # Arme (Ärmel + Hände)
    for side, bone in ((1, 'arm_L'), (-1, 'arm_R')):
        B.cyl('cloth', bone, (0.43 * side, 0, 0.82), 0.1, 0.085, 0.42, seg=8, rot=(0, 0.12 * side, 0))
        B.ball('skin', bone if side > 0 else 'hand_R', (0.46 * side, 0, 0.56), 0.105, sub=1)
    # Kopf: groß, rund, Kulleraugen, rosige Wangen
    B.ball('skin', 'head', (0, 0, 1.42), 0.37, scale=(1, 0.96, 0.96), sub=2)
    B.ball('skin', 'head', (0, -0.36, 1.38), 0.06, sub=1)                     # Näschen
    for side in (1, -1):
        B.ball('ink', 'head', (0.13 * side, -0.32, 1.46), 0.07, scale=(1, 0.6, 1.15), sub=1)
        B.ball('cream', 'head', (0.13 * side + 0.025, -0.37, 1.49), 0.022, sub=1)
        B.ball('pink', 'head', (0.23 * side, -0.29, 1.35), 0.055, scale=(1, 0.4, 0.7), sub=1)
        B.ball('skin', 'head', (0.37 * side, 0, 1.42), 0.07, scale=(0.6, 1, 1), sub=1)  # Ohren
    # Haare
    if not o.get('bald'):
        B.ball('hair', 'head', (0, 0.04, 1.55), 0.39, scale=(1.02, 1.0, 0.72), sub=2)
        B.ball('hair', 'head', (0, -0.18, 1.7), 0.17, scale=(1.6, 0.8, 0.5), sub=1)   # Pony
    if o.get('longHair'):
        B.ball('hair', 'head', (0, 0.22, 1.25), 0.3, scale=(1.15, 0.6, 1.25), sub=2)
    if o.get('bun'):
        B.ball('hair', 'head', (0, 0.18, 1.86), 0.17, sub=2)
    if o.get('beard'):
        B.ball('hair', 'head', (0, -0.24, 1.2), 0.24, scale=(1.2, 0.7, 0.95), sub=2)
        B.ball('hair', 'head', (0, -0.36, 1.32), 0.09, scale=(1.8, 0.6, 0.5), sub=1)   # Schnurrbart
    hat = o.get('hat')
    if hat == 'wizard':
        B.cyl(o.get('hatMat', 'cloth'), 'head', (0, 0, 1.73), 0.58, 0.58, 0.05, seg=16)
        B.cyl(o.get('hatMat', 'cloth'), 'head', (0, 0.06, 2.12), 0.35, 0.02, 0.78, seg=12, rot=(-0.25, 0, 0))
        B.cyl('gold', 'head', (0, 0, 1.79), 0.355, 0.35, 0.08, seg=16)
    elif hat == 'wreath':
        B.torus('leaf', 'head', (0, 0.02, 1.7), 0.33, 0.07)
        for i in range(5):
            a = i / 5 * math.tau + 0.3
            B.ball('pink' if i % 2 else 'gold', 'head', (math.cos(a) * 0.33, math.sin(a) * 0.33 + 0.02, 1.76), 0.06, sub=1)
    elif hat == 'scarf':
        B.ball(o.get('hatMat', 'roofRed'), 'head', (0, 0.05, 1.6), 0.4, scale=(1.04, 1.02, 0.62), sub=2)
        B.ball(o.get('hatMat', 'roofRed'), 'head', (0, 0.36, 1.5), 0.1, sub=1)
    elif hat == 'cap':
        B.ball(o.get('hatMat', 'roofGreen'), 'head', (0, 0.02, 1.62), 0.38, scale=(1.02, 1.02, 0.55), sub=2)
        B.box(o.get('hatMat', 'roofGreen'), 'head', (0, -0.36, 1.62), (0.4, 0.2, 0.04), rot=(0.15, 0, 0))

    # --- Mesh + Skelett ---
    me = bpy.data.meshes.new(name)
    B.bm.to_mesh(me)
    B.bm.free()
    for m in B.mats:
        me.materials.append(material(m))
    obj = bpy.data.objects.new(name + '_body', me)
    bpy.context.scene.collection.objects.link(obj)
    for g in B.groups:
        obj.vertex_groups.new(name=g)

    arm = bpy.data.armatures.new(name + '_rig')
    rig = bpy.data.objects.new(name, arm)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    for bn, h, t, p in BONES:
        eb = arm.edit_bones.new(bn)
        eb.head, eb.tail = Vector(h), Vector(t)
        eb.roll = 0
        if p:
            eb.parent = arm.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT')
    obj.parent = rig
    mod = obj.modifiers.new('rig', 'ARMATURE')
    mod.object = rig
    for pb in rig.pose.bones:
        pb.rotation_mode = 'QUATERNION'
    return rig


# ---------------------------------------------------------------------------
#  Animationen. Drehungen werden in WELT-Achsen angegeben und in Knochen-
#  Achsen umgerechnet: X+ (Gliedmaßen nach hinten / Rumpf nach vorne),
#  Y+ (rechter Arm seitlich hoch), Z (drehen um die Hochachse).
# ---------------------------------------------------------------------------
def wq(pb, rx=0, ry=0, rz=0):
    inv = pb.bone.matrix_local.to_3x3().inverted()
    q = Quaternion()
    for axis, a in (((1, 0, 0), rx), ((0, 1, 0), ry), ((0, 0, 1), rz)):
        if a:
            q = Quaternion(inv @ Vector(axis), a) @ q
    return q


def key(rig, frame, poses):
    """poses: {bone: (rx, ry, rz)} – alle übrigen Knochen in Grundstellung."""
    for pb in rig.pose.bones:
        r = poses.get(pb.name, (0, 0, 0))
        pb.rotation_quaternion = wq(pb, *r)
        pb.keyframe_insert('rotation_quaternion', frame=frame)


def action(rig, name, frames):
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig.animation_data_create()
    rig.animation_data.action = act
    for f, poses in frames:
        key(rig, f, poses)
    # Als NLA-Spur ablegen, damit der Export alle Aktionen mitnimmt
    track = rig.animation_data.nla_tracks.new()
    track.name = name
    track.strips.new(name, int(frames[0][0]), act)
    rig.animation_data.action = None
    return act


def animate(rig, work='hammer'):
    sin = math.sin
    # Idle: 2 s, atmen + leichtes Schwanken
    fr = []
    for i in range(0, 51, 5):
        t = i / 50 * math.tau
        fr.append((i, {'spine': (0.03 * sin(t), 0, 0.02 * sin(t)), 'head': (0.04 * sin(t + 1), 0, 0.05 * sin(t * 0.5)),
                       'arm_L': (0, -0.08 - 0.03 * sin(t), 0), 'arm_R': (0, 0.08 + 0.03 * sin(t), 0)}))
    action(rig, 'Idle', fr)
    # Walk: 0,8 s pro Doppelschritt
    fr = []
    for i in range(0, 21, 2):
        t = i / 20 * math.tau
        fr.append((i, {'leg_L': (-0.55 * sin(t), 0, 0), 'leg_R': (0.55 * sin(t), 0, 0),
                       'arm_L': (0.5 * sin(t), -0.1, 0), 'arm_R': (-0.5 * sin(t), 0.1, 0),
                       'spine': (0.06, 0, 0.08 * sin(t)), 'head': (-0.04, 0, -0.06 * sin(t))}))
    action(rig, 'Walk', fr)
    # Wave: 1 s, rechter Arm oben, Hand winkt hin und her
    fr = []
    for i in range(0, 26, 3):
        t = i / 25 * math.tau * 2
        fr.append((i, {'arm_R': (0, 2.55 + 0.25 * sin(t), 0), 'hand_R': (0, 0.3 * sin(t), 0),
                       'head': (0, 0.12, 0), 'spine': (0, 0.06, 0), 'arm_L': (0, -0.12, 0)}))
    action(rig, 'Wave', fr)
    # Work: 0,8 s – Hammer heben (langsam) und zuschlagen (schnell, bei Bild 15)
    if work == 'hammer':
        fr = [(0, {'arm_R': (-0.5, 0.1, 0), 'spine': (0.12, 0, 0)}),
              (6, {'arm_R': (-1.6, 0.15, 0), 'spine': (0.02, 0, 0), 'head': (-0.08, 0, 0)}),
              (11, {'arm_R': (-2.5, 0.15, 0), 'spine': (-0.06, 0, 0), 'head': (-0.12, 0, 0)}),
              (15, {'arm_R': (-0.45, 0.1, 0), 'spine': (0.16, 0, 0), 'head': (0.05, 0, 0)}),
              (20, {'arm_R': (-0.5, 0.1, 0), 'spine': (0.12, 0, 0)})]
    else:  # rühren: Arm vorne, kreist
        fr = []
        for i in range(0, 21, 2):
            t = i / 20 * math.tau
            fr.append((i, {'arm_R': (-0.9 + 0.2 * sin(t), 0.25 * math.cos(t), 0), 'arm_L': (-0.4, -0.1, 0),
                           'spine': (0.14, 0, 0.08 * sin(t))}))
    action(rig, 'Work', fr)


# ---------------------------------------------------------------------------
#  Bewohner (Farben skin/hair/cloth setzt das Spiel; hier nur Vorschau-Farben)
# ---------------------------------------------------------------------------
CHARACTERS = {
    'schmied':      dict(beard=True, apron='woodDark', belly=1.12, work='hammer'),
    'kraeuterhexe': dict(hat='wizard', longHair=True, skirt=True, work='stir'),
    'oma_linde':    dict(bun=True, hat='wreath', skirt=True, shawl='cream', longHair=False, work='stir'),
    'wirtin':       dict(hat='scarf', hatMat='roofRed', apron='cream', skirt=True, belly=1.08, work='stir'),
    'dorf_mann':    dict(work='hammer'),
    'dorf_frau':    dict(longHair=True, skirt=True, work='stir'),
}
PREVIEW_COLORS = {
    'skin': 0xf2c29b, 'hair': 0x6e4126, 'cloth': 0x6a8fd0,
}


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = FPS


def export(rig, path):
    bpy.ops.object.select_all(action='DESELECT')
    for o in [rig, *rig.children_recursive]:
        o.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True,
                              export_yup=True, export_extras=False, export_animations=True,
                              export_animation_mode='NLA_TRACKS', export_force_sampling=True,
                              export_def_bones=False, export_skins=True)


def preview(path):
    """Alle Figuren nebeneinander; Reihen von vorne nach hinten: Idle, Walk, Wave, Work."""
    clear()
    for i, (name, o) in enumerate(CHARACTERS.items()):
        for j, (act, frame) in enumerate((('Idle', 0), ('Walk', 5), ('Wave', 6), ('Work', 11))):
            rig = build(f'{name}_{j}', o)
            animate(rig, o.get('work', 'hammer'))
            rig.location = (i * 1.6, j * 2.4, 0)
            for tr in rig.animation_data.nla_tracks:
                if tr.name != act:
                    tr.mute = True
                else:
                    st = tr.strips[0]
                    st.frame_end_ui = st.frame_end_ui - frame
                    st.frame_start_ui = st.frame_start_ui - frame
    for mname, col in PREVIEW_COLORS.items():
        m = bpy.data.materials.get(mname)
        if m:
            m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*hex_rgb(col), 1)
    scene = bpy.context.scene
    bpy.ops.mesh.primitive_plane_add(size=60, location=(4, 4, 0))
    bpy.context.active_object.data.materials.append(material('grass'))
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 4; sun.color = hex_rgb(PAL['sunlight'])
    so = bpy.data.objects.new('sun', sun); scene.collection.objects.link(so)
    so.rotation_euler = (math.radians(50), 0, math.radians(-40))
    world = bpy.data.worlds.new('w'); scene.world = world; world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (*hex_rgb(PAL['skyFill']), 1)
    cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = 11
    co = bpy.data.objects.new('cam', cam); scene.collection.objects.link(co)
    tgt = Vector((4, 3.6, 0.9))
    co.location = tgt + Vector((0, -14, 9))
    co.rotation_euler = (tgt - co.location).to_track_quat('-Z', 'Y').to_euler()
    scene.camera = co
    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x, scene.render.resolution_y = 1600, 1100
    scene.view_settings.view_transform = 'Standard'
    scene.frame_set(0)
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for name, o in CHARACTERS.items():
        clear()
        rig = build(name, o)
        animate(rig, o.get('work', 'hammer'))
        export(rig, os.path.join(OUT, name + '.glb'))
        print('exportiert', name)
    if len(sys.argv) > 1:
        preview(sys.argv[1])
        print('Vorschau', sys.argv[1])
