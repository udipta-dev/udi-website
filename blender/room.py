# The Blue Hour studio: a night-shift deck above the bay, laid out on art/blue-hour-v1.png.
#   Blender -b --factory-startup --python blender/room.py -- preview out.png [samples]
#   Blender -b --factory-startup --python blender/room.py -- bake [samples] [size]
import bpy, bmesh, json, math, os, random, sys, time
from mathutils import Vector, Matrix

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "room")
TEX = os.path.join(ROOT, "blender", "tex")
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else ["preview", "/tmp/preview.png"]
random.seed(7)

# The render's camera: level, 1.35 m high, horizon on pixel row 340.
F, CU, HV, EYE, IW, IH = 1448.0, 836.0, 340.0, 1.35, 1672, 941
DESK = 0.76
X = lambda u, d: (u - CU) * d / F
Z = lambda v, d: EYE - (v - HV) * d / F
ON_DESK = lambda v: (EYE - DESK) * F / (v - HV)  # depth of something whose foot is on row v

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


# ---------------------------------------------------------------- materials
def material(name, color=(0.5, 0.5, 0.5), rough=0.5, metal=0.0, emit=None, strength=0.0, image=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = strength
    if image:
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(image)
        nt.links.new(t.outputs["Color"], b.inputs["Base Color"])
        if emit:
            nt.links.new(t.outputs["Color"], b.inputs["Emission Color"])
    return m


def grained(name, dark, light, scale, rough, bump=0.0, metal=0.0):
    """Noise stretched along an axis: brushed metal, fabric, leather."""
    m = material(name, dark, rough, metal)
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    co = nt.nodes.new("ShaderNodeNewGeometry")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = scale
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 1.0
    noise.inputs["Detail"].default_value = 6.0
    noise.inputs["Roughness"].default_value = 0.62
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.34
    ramp.color_ramp.elements[0].color = (*dark, 1)
    ramp.color_ramp.elements[1].position = 0.68
    ramp.color_ramp.elements[1].color = (*light, 1)
    nt.links.new(co.outputs["Position"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    if bump:
        bm = nt.nodes.new("ShaderNodeBump")
        bm.inputs["Strength"].default_value = bump
        bm.inputs["Distance"].default_value = 0.01
        nt.links.new(noise.outputs["Fac"], bm.inputs["Height"])
        nt.links.new(bm.outputs["Normal"], b.inputs["Normal"])
    return m


carbon = material("carbon", (0.028, 0.035, 0.050), 0.24, 0.55)
hull = material("hull", (0.030, 0.037, 0.054), 0.40, 0.40)
gunmetal = grained("gunmetal", (0.070, 0.082, 0.110), (0.098, 0.113, 0.146), (1.4, 60, 60), 0.34, 0.0, 0.65)
pearl = material("pearl", (0.50, 0.55, 0.64), 0.28, 0.25)
fabric = grained("fabric", (0.030, 0.038, 0.056), (0.062, 0.076, 0.104), (160, 160, 160), 0.78, 0.3)
floor_dark = material("floor", (0.012, 0.016, 0.025), 0.16, 0.45)
wall = grained("wall_panel", (0.088, 0.102, 0.136), (0.110, 0.126, 0.165), (2.4, 2.4, 2.4), 0.72, 0.12)
leather = grained("leather", (0.030, 0.017, 0.011), (0.062, 0.036, 0.022), (90, 90, 90), 0.42, 0.2)
black = material("black", (0.010, 0.010, 0.013), 0.34, 0.5)
satin = material("satin", (0.016, 0.017, 0.022), 0.55, 0.2)
matte = material("mat", (0.011, 0.014, 0.022), 0.78)
titan = material("titan", (0.46, 0.52, 0.64), 0.24, 0.9)
silver = material("silver", (0.40, 0.39, 0.37), 0.30, 0.8)
steel = material("steel", (0.10, 0.105, 0.115), 0.38, 0.75)
cream = material("cream", (0.74, 0.69, 0.58), 0.7)
crimson = material("crimson", (0.20, 0.016, 0.012), 0.42)
gold = material("gold", (0.80, 0.55, 0.18), 0.3, 0.7)
green = material("green", (0.08, 0.34, 0.13), 0.5)
amber = material("amber", (0.75, 0.50, 0.05), 0.5)
orange = material("orange", (0.76, 0.22, 0.03), 0.5)
red = material("red", (0.55, 0.035, 0.02), 0.5)
ink = material("ink", (0.012, 0.012, 0.016), 0.6)
leaf_a = material("leaf_a", (0.030, 0.115, 0.022), 0.45)
leaf_b = material("leaf_b", (0.070, 0.190, 0.035), 0.45)
leaf_c = material("leaf_c", (0.140, 0.260, 0.040), 0.40)
leaf_d = material("leaf_d", (0.016, 0.068, 0.018), 0.50)
stem = material("stem", (0.045, 0.075, 0.020), 0.7)
ceramic = material("ceramic", (0.045, 0.040, 0.038), 0.35)
led = material("glow_led", (0, 0, 0), 1, 0, (0.56, 0.78, 1.0), 4.0)
edge_glow = material("glow_edge", (0, 0, 0), 1, 0, (0.22, 0.58, 1.0), 3.2)
ice = material("glow_ice", (0, 0, 0), 1, 0, (0.50, 0.80, 1.0), 2.4)
bulb = material("glow_bulb", (0, 0, 0), 1, 0, (1.0, 0.86, 0.68), 7.0)
spark = material("glow_core", (0, 0, 0), 1, 0, (0.30, 0.66, 1.0), 1.7)
node_glow = material("glow_node", (0, 0, 0), 1, 0, (0.55, 0.82, 1.0), 3.0)
lens_glow = material("glow_lens", (0, 0, 0), 1, 0, (1.0, 0.85, 0.60), 3.0)
glass_dark = material("lens", (0.02, 0.04, 0.09), 0.08, 0.6)


# ---------------------------------------------------------------- geometry
PARTS = []  # (object, atlas, group)


def register(ob, atlas, group):
    scene.collection.objects.link(ob)
    PARTS.append((ob, atlas, group))
    return ob


def from_bmesh(name, bm, mat, atlas, group, bevel=0.0, segments=2, smooth=False):
    me = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    ob = register(bpy.data.objects.new(name, me), atlas, group)
    if bevel:
        mod = ob.modifiers.new("bevel", "BEVEL")
        mod.width = bevel
        mod.segments = segments
        mod.limit_method = "ANGLE"
        smooth = True
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
        if hasattr(me, "set_sharp_from_angle"):
            me.set_sharp_from_angle(angle=math.radians(40))
    return ob


def box(name, x0, x1, y0, y1, z0, z1, mat, atlas="props", group=None, bevel=0.003, rot=None, segments=2):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    c = Vector(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))
    bmesh.ops.scale(bm, vec=(abs(x1 - x0), abs(y1 - y0), abs(z1 - z0)), verts=bm.verts)
    if rot:
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=rot, verts=bm.verts)
    bmesh.ops.translate(bm, vec=c, verts=bm.verts)
    return from_bmesh(name, bm, mat, atlas, group, bevel, segments)


def lathe(name, profile, centre, mat, atlas="props", group=None, steps=40):
    """Spin a list of (radius, height) points about a vertical axis."""
    bm = bmesh.new()
    rings = []
    for r, h in profile:
        rings.append([bm.verts.new((centre[0] + r * math.cos(a), centre[1] + r * math.sin(a), centre[2] + h))
                      for a in (i / steps * math.tau for i in range(steps))])
    for lower, upper in zip(rings, rings[1:]):
        for i in range(steps):
            j = (i + 1) % steps
            bm.faces.new((lower[i], lower[j], upper[j], upper[i]))
    return from_bmesh(name, bm, mat, atlas, group, smooth=True)


def cylinder(name, p0, p1, r0, mat, atlas="props", group=None, r1=None, steps=24):
    p0, p1 = Vector(p0), Vector(p1)
    axis = p1 - p0
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=steps, radius1=r0, radius2=r0 if r1 is None else r1, depth=axis.length)
    bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=axis.to_track_quat("Z", "Y").to_matrix(), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(p0 + p1) / 2, verts=bm.verts)
    return from_bmesh(name, bm, mat, atlas, group, smooth=True)


def sphere(name, c, r, mat, atlas="props", group=None, scale=(1, 1, 1), sub=3):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
    bmesh.ops.translate(bm, vec=c, verts=bm.verts)
    return from_bmesh(name, bm, mat, atlas, group, smooth=True)


def tube(name, points, r, mat, atlas="props", group=None, closed=False, smooth_path=True):
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = r
    cu.bevel_resolution = 3
    cu.resolution_u = 8
    cu.use_fill_caps = True
    sp = cu.splines.new("BEZIER" if smooth_path else "POLY")
    if smooth_path:
        sp.bezier_points.add(len(points) - 1)
        for bp, p in zip(sp.bezier_points, points):
            bp.co = p
            bp.handle_left_type = bp.handle_right_type = "AUTO"
    else:
        sp.points.add(len(points) - 1)
        for bp, p in zip(sp.points, points):
            bp.co = (*p, 1)
    sp.use_cyclic_u = closed
    tmp = bpy.data.objects.new(name, cu)
    scene.collection.objects.link(tmp)
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp)
    me.materials.clear()
    me.materials.append(mat)
    for p in me.polygons:
        p.use_smooth = True
    return register(bpy.data.objects.new(name, me), atlas, group)


def ring(name, c, r, thick, mat, atlas="props", group=None, normal=(0, 1, 0), arc=(0, math.tau), n=36):
    q = Vector(normal).normalized().to_track_quat("Z", "Y")
    full = abs(arc[1] - arc[0] - math.tau) < 1e-4
    count = n if full else n + 1
    pts = [Vector(c) + q @ Vector((r * math.cos(arc[0] + (arc[1] - arc[0]) * i / n), r * math.sin(arc[0] + (arc[1] - arc[0]) * i / n), 0)) for i in range(count)]
    return tube(name, [tuple(p) for p in pts], thick, mat, atlas, group, full, False)


def panel(name, corners, mat, atlas="props", group=None):
    """Quad from bottom-left, bottom-right, top-right, top-left, with 0..1 UVs for art."""
    bm = bmesh.new()
    vs = [bm.verts.new(c) for c in corners]
    face = bm.faces.new(vs)
    uv = bm.loops.layers.uv.new("art")
    for loop, c in zip(face.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
        loop[uv].uv = c
    return from_bmesh(name, bm, mat, atlas, group)


def text(name, body, size, matrix, mat, atlas="props", group=None, extrude=0.0006):
    cu = bpy.data.curves.new(name, "FONT")
    cu.body = body
    cu.size = size
    cu.align_x = "CENTER"
    cu.align_y = "CENTER"
    cu.extrude = extrude
    tmp = bpy.data.objects.new(name, cu)
    scene.collection.objects.link(tmp)
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp)
    me.transform(matrix)
    me.materials.clear()
    me.materials.append(mat)
    return register(bpy.data.objects.new(name, me), atlas, group)


FACING = Matrix.Rotation(math.radians(90), 4, "X")  # text standing up, readable from the camera


def pivoted(ob, pivot):
    """Move an object's origin, for parts the website animates."""
    ob.data.transform(Matrix.Translation(-Vector(pivot)))
    ob.location = pivot
    return ob


# ---------------------------------------------------------------- room shell
box("floor", -3.2, 3.4, -1.0, 3.2, -0.05, 0.0, floor_dark, "far", bevel=0)
box("ceiling", -3.2, 3.4, -1.0, 3.2, 2.75, 2.8, satin, "far", bevel=0)
box("wall_left", -2.4, X(307, 2.95), 2.95, 3.15, 0, 2.75, wall, "shell", bevel=0)
box("wall_left_side", -2.5, -2.4, -1.0, 3.15, 0, 2.75, wall, "far", bevel=0)
box("post", X(307, 2.9), X(358, 2.9), 2.9, 3.14, 0, 2.75, gunmetal, "shell", bevel=0.004)
box("wall_right", 2.46, 3.3, 2.98, 3.15, 0, 2.75, wall, "shell", bevel=0)
box("wall_right_side", 3.3, 3.4, -1.0, 3.15, 0, 2.75, wall, "far", bevel=0)
box("post_right", 2.38, 2.47, 2.9, 3.14, 0, 2.75, gunmetal, "shell", bevel=0.004)
for a, b in ((564, 621), (1066, 1127)):
    box("mullion", X(a, 3.07), X(b, 3.07), 3.065, 3.13, 0, 2.6, black, "shell", bevel=0.006)
    box("mullion_lip", X(a + 20, 3.05), X(b - 20, 3.05), 3.045, 3.065, 0, 2.6, steel, "shell", bevel=0.002)
box("sill", X(358, 3.06), 2.38, 3.05, 3.13, 0.70, Z(627, 3.05), black, "shell", bevel=0.004)
box("low_wall", X(358, 3.06), 2.38, 3.07, 3.12, 0, 0.70, satin, "shell", bevel=0)
box("head", X(358, 3.06), 2.38, 3.04, 3.15, 2.52, 2.75, black, "shell", bevel=0.004)

# panel joints and light lines on the walls
for z in (0.845, 1.675, 2.22):
    box("joint", -2.39, X(307, 2.95) - 0.004, 2.9485, 2.951, z, z + 0.004, black, "shell", bevel=0)
    box("joint_right", 2.48, 3.29, 2.9785, 2.981, z, z + 0.004, black, "shell", bevel=0)
for x in (-1.93, -1.52):
    box("joint_up", x, x + 0.004, 2.9485, 2.951, 0.8, 2.75, black, "shell", bevel=0)
for u in (331, 2.425):
    x = X(u, 2.9) if u > 10 else u
    box("post_light", x - 0.0035, x + 0.0035, 2.8955, 2.9005, 0.80, 2.50, edge_glow, "glow", bevel=0)
box("head_light", X(358, 3.06), 2.38, 3.036, 3.041, 2.515, 2.521, edge_glow, "glow", bevel=0)

# ---------------------------------------------------------------- desk and cabinets
box("desk_top", -1.55, 2.05, 2.075, 3.0, DESK - 0.030, DESK, carbon, "desk", bevel=0.010, segments=3)
box("desk_core", -1.53, 2.03, 2.115, 2.98, DESK - 0.062, DESK - 0.030, black, "desk", bevel=0)
box("desk_trim", -1.538, 2.038, 2.0728, 2.0756, DESK - 0.0165, DESK - 0.0135, edge_glow, "glow", bevel=0)
for side, x0, x1 in (("left", -1.52, X(570, 2.12)), ("right", X(1448, 2.12), 2.02)):
    box("pod_" + side, x0, x1, 2.14, 2.95, 0.055, DESK - 0.062, gunmetal, "desk", bevel=0.026, segments=4)
    box("pod_foot_" + side, x0 + 0.05, x1 - 0.05, 2.19, 2.90, 0.0, 0.055, black, "desk", bevel=0.004)
    box("pod_glow_" + side, x0 + 0.045, x1 - 0.045, 2.178, 2.186, 0.040, 0.050, edge_glow, "glow", bevel=0)
    inner = x1 - 0.020 if side == "left" else x0 + 0.020
    box("pod_edge_" + side, inner - 0.003, inner + 0.003, 2.1355, 2.1405, 0.10, DESK - 0.105, ice, "glow", bevel=0)
    for z0, z1 in ((0.545, 0.672), (0.395, 0.535), (0.085, 0.385)):
        a, b = (x0 + 0.040, x1 - 0.055) if side == "left" else (x0 + 0.055, x1 - 0.040)
        box("drawer", a, b, 2.128, 2.142, z0, z1, gunmetal, "desk", bevel=0.006, segments=3)
        box("pull", (a + b) / 2 - 0.075, (a + b) / 2 + 0.075, 2.1245, 2.129, z1 - 0.024, z1 - 0.019, black, "desk", bevel=0.001)
box("desk_back", -0.4, 0.92, 2.93, 2.95, 0.0, DESK - 0.062, carbon, "desk", bevel=0)
for i in range(9):
    x = -0.34 + i * 0.145
    box("back_fin", x, x + 0.012, 2.915, 2.931, 0.08, DESK - 0.10, gunmetal, "desk", bevel=0.002)

# ---------------------------------------------------------------- chair
CHX, CHD = 0.172, 1.76


def soft(name, x0, x1, y0, y1, z0, z1, radius, mat=leather, bend=0.0):
    ob = box(name, x0, x1, y0, y1, z0, z1, mat, "desk", "tour", radius, None, 5)
    if bend:
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if abs(e.verts[0].co.x - e.verts[1].co.x) > 0.05], cuts=10)
        mid = (x0 + x1) / 2
        for v in bm.verts:
            v.co.y -= bend * ((v.co.x - mid) / ((x1 - x0) / 2)) ** 2
        bm.to_mesh(ob.data)
        bm.free()
    return ob


def curve(rows, z):
    """Half width of a moulded part at height z, smoothly between the given rows."""
    for (za, wa), (zb, wb) in zip(rows, rows[1:]):
        if za <= z <= zb:
            t = (z - za) / (zb - za)
            return wa + (wb - wa) * t * t * (3 - 2 * t)
    return rows[-1][1] if z > rows[-1][0] else rows[0][1]


def moulded(name, rows, y, thick, bend, mat, atlas="desk", group="tour", bevel=0.012, cols=26, steps=30, dx=0.0):
    """A curved shell seen from behind: outline from (height, half width) rows, wrapped round the sitter."""
    bm = bmesh.new()
    z0, z1 = rows[0][0], rows[-1][0]
    grid = {}
    for side, offset in enumerate((-thick / 2, thick / 2)):
        for j in range(steps + 1):
            z = z0 + (z1 - z0) * j / steps
            w = curve(rows, z)
            for i in range(cols + 1):
                k = i / cols * 2 - 1
                x = CHX + dx + k * w
                wrap = bend * ((x - CHX) / 0.262) ** 2
                grid[side, j, i] = bm.verts.new((x, y + offset - wrap, z))
    for j in range(steps):
        for i in range(cols):
            bm.faces.new((grid[0, j, i], grid[0, j, i + 1], grid[0, j + 1, i + 1], grid[0, j + 1, i]))
            bm.faces.new((grid[1, j, i], grid[1, j + 1, i], grid[1, j + 1, i + 1], grid[1, j, i + 1]))
        bm.faces.new((grid[0, j, 0], grid[0, j + 1, 0], grid[1, j + 1, 0], grid[1, j, 0]))
        bm.faces.new((grid[0, j, cols], grid[1, j, cols], grid[1, j + 1, cols], grid[0, j + 1, cols]))
    for i in range(cols):
        bm.faces.new((grid[0, 0, i], grid[1, 0, i], grid[1, 0, i + 1], grid[0, 0, i + 1]))
        bm.faces.new((grid[0, steps, i], grid[0, steps, i + 1], grid[1, steps, i + 1], grid[1, steps, i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return from_bmesh(name, bm, mat, atlas, group, bevel, 3)


TOP = Z(749, CHD)


def back_y(x, y, bend=0.062):
    return y - bend * ((x - CHX) / 0.262) ** 2


SHELL = [(0.545, 0.150), (0.640, 0.196), (0.770, 0.262), (TOP - 0.030, 0.232), (TOP - 0.008, 0.188), (TOP, 0.150)]
moulded("chair_shell", SHELL, CHD, 0.040, 0.062, hull)
# upholstered wings standing proud of the shell, left and right of the spine
for sgn in (-1, 1):
    moulded("chair_pad", [(0.575, 0.050), (0.700, 0.068), (0.780, 0.078), (TOP - 0.040, 0.060), (TOP - 0.028, 0.040)], CHD - 0.026, 0.016, 0.062, fabric, dx=sgn * 0.108, bevel=0.007, cols=12)
moulded("chair_spine_plate", [(0.560, 0.020), (0.700, 0.026), (TOP - 0.060, 0.034), (TOP - 0.026, 0.046), (TOP - 0.014, 0.040)], CHD - 0.027, 0.018, 0.062, pearl, bevel=0.006, cols=8)
box("chair_slot", CHX - 0.0045, CHX + 0.0045, CHD - 0.0385, CHD - 0.0355, 0.585, TOP - 0.050, ice, "glow", "tour", bevel=0)
# a line of light round the top of the shell
rim = []
for i in range(121):
    t = i / 120
    z = 0.640 + (TOP - 0.003 - 0.640) * min(1.0, math.sin(t * math.pi) * 1.9)
    side = -1 if t < 0.5 else 1
    w = curve(SHELL, z) - 0.004
    if abs(t - 0.5) < 0.24:
        x = CHX + (t - 0.5) / 0.24 * (curve(SHELL, TOP - 0.003) - 0.004)
        z = TOP - 0.002
    else:
        k = (t / 0.26) if t < 0.5 else ((1 - t) / 0.26)
        z = 0.640 + (TOP - 0.003 - 0.640) * k
        x = CHX + side * (curve(SHELL, z) - 0.004)
    rim.append((x, back_y(x, CHD - 0.022), z))
tube("chair_rim", rim, 0.0026, edge_glow, "glow", "tour", smooth_path=False)
for sgn in (-1, 1):  # vent slashes
    for k in range(3):
        xa, xb = CHX + sgn * 0.055, CHX + sgn * 0.150
        z = 0.665 + k * 0.016
        tube("chair_vent", [(xa, back_y(xa, CHD - 0.0355), z), (xb, back_y(xb, CHD - 0.0355), z + 0.020)], 0.0018, black, "desk", "tour", smooth_path=False)

soft("chair_seat", CHX - 0.25, CHX + 0.25, 1.40, 1.78, 0.41, 0.475, 0.030, fabric)
box("seat_pan", CHX - 0.235, CHX + 0.235, 1.41, 1.77, 0.385, 0.413, pearl, "desk", "tour", 0.012, None, 3)
cylinder("chair_spine", (CHX, CHD + 0.012, 0.40), (CHX, CHD + 0.012, 0.60), 0.030, gunmetal, "desk", "tour")
cylinder("chair_post", (CHX, 1.62, 0.07), (CHX, 1.62, 0.39), 0.036, titan, "desk", "tour")
lathe("chair_base", [(0.0, 0.012), (0.255, 0.012), (0.270, 0.024), (0.255, 0.040), (0.085, 0.064), (0.048, 0.090), (0.0, 0.090)], (CHX, 1.62, 0), carbon, "desk", "tour", steps=64)
ring("base_light", (CHX, 1.62, 0.014), 0.262, 0.0045, edge_glow, "glow", "tour", normal=(0, 0, 1), n=72)
for u0, u1 in ((672, 742), (1198, 1280)):
    x0, x1 = X(u0, 1.72), X(u1, 1.72)
    top = Z(851, 1.72)
    soft("armrest", x0, x1, 1.55, 1.80, top - 0.020, top, 0.009, fabric)
    box("arm_shell", x0 + 0.003, x1 - 0.003, 1.545, 1.795, top - 0.036, top - 0.022, pearl, "desk", "tour", 0.006, None, 3)
    box("arm_light", x0 + 0.012, x1 - 0.012, 1.5425, 1.5455, top - 0.031, top - 0.027, ice, "glow", "tour", 0)
    inner = x1 - 0.015 if u0 < 900 else x0 + 0.015
    tube("arm_post", [(inner, 1.72, top - 0.034), (inner, 1.74, 0.52), (CHX + (inner - CHX) * 0.7, 1.74, 0.43)], 0.015, titan, "desk", "tour")

# ---------------------------------------------------------------- monitor, side screen, desk tools
MD = 2.72
box("monitor", X(527, MD), X(1187, MD), MD, MD + 0.035, Z(608, MD), Z(386, MD), black, group="index", bevel=0.004)
box("monitor_hump", -0.22, 0.30, MD + 0.035, MD + 0.07, 0.93, 1.16, satin, group="index", bevel=0.012)
box("neck", X(857, 2.75), X(894, 2.75), 2.75, 2.785, DESK, Z(606, 2.75), black, group="index", bevel=0.004)
box("foot", X(802, 2.69), X(949, 2.69), 2.64, 2.80, DESK, DESK + 0.012, black, group="index", bevel=0.004)
SD = 2.83
box("side_screen", X(1191, SD), X(1346, SD), SD, SD + 0.03, DESK + 0.012, Z(362, SD), black, group="btc", bevel=0.004)
box("side_foot", X(1200, SD), X(1340, SD), SD - 0.05, SD + 0.06, DESK, DESK + 0.012, black, group="btc", bevel=0.003)

box("desk_mat", -0.405, 0.775, 2.30, 2.62, DESK, DESK + 0.006, matte, "desk", bevel=0.002)
box("keyboard", -0.106, 0.346, 2.40, 2.525, DESK + 0.006, DESK + 0.027, satin, group="keys", bevel=0.005)
for row in range(5):
    cols = 15
    for c in range(cols):
        x = -0.096 + c * 0.0292
        y = 2.410 + row * 0.022
        if row == 0 and 4 <= c <= 9:
            if c == 4:
                box("space", x, x + 0.172, y, y + 0.018, DESK + 0.026, DESK + 0.035, ceramic, group="keys", bevel=0.002)
            continue
        hot = (row == 4 and c == 0) or (row == 1 and c == 14)  # escape and return
        box("key", x, x + 0.025, y, y + 0.018, DESK + 0.026, DESK + 0.035, pearl if hot else ceramic, group="keys", bevel=0.0018, segments=1)
box("key_light", -0.100, 0.340, 2.3975, 2.4000, DESK + 0.009, DESK + 0.013, edge_glow, "glow", "keys", bevel=0)
for x in (-0.397, 0.763):
    box("mat_light", x, x + 0.004, 2.315, 2.605, DESK + 0.0062, DESK + 0.0072, edge_glow, "glow", "keys", bevel=0)
puck_d = 2.48
lathe("puck", [(0.0, 0), (0.038, 0), (0.040, 0.006), (0.040, 0.030), (0.035, 0.036), (0.0, 0.036)], (X(680, puck_d), puck_d, DESK + 0.006), satin, group="sound")
ring("puck_light", (X(680, puck_d), puck_d, DESK + 0.0428), 0.027, 0.0017, material("glow_puck", (0, 0, 0), 1, 0, (0.35, 0.8, 1.0), 2.5), "glow", "sound", normal=(0, 0, 1))
for k in range(3):
    ring("puck_mesh", (X(680, puck_d), puck_d, DESK + 0.0122 + k * 0.007), 0.0403, 0.0009, steel, group="sound", normal=(0, 0, 1))
sphere("mouse", (X(1129, 2.44), 2.44, DESK + 0.012), 0.045, satin, group="keys", scale=(1.0, 0.7, 0.55))
cylinder("wheel", (X(1129, 2.44) - 0.004, 2.432, DESK + 0.034), (X(1129, 2.44) + 0.004, 2.432, DESK + 0.034), 0.008, steel, group="keys")

# ---------------------------------------------------------------- lamp (the light switch)
LD = 2.69
LX = X(1542.5, LD)
lathe("lamp_base", [(0.0, 0), (0.066, 0), (0.070, 0.007), (0.060, 0.018), (0.016, 0.026), (0.0, 0.026)], (LX, LD, DESK), pearl, group="plain", steps=56)
ring("lamp_base_light", (LX, LD, DESK + 0.0225), 0.044, 0.0020, ice, "glow", "plain", normal=(0, 0, 1), n=56)
lathe("lamp_column", [(0.0, 0.024), (0.015, 0.024), (0.0105, 0.12), (0.0065, 0.345), (0.0, 0.345)], (LX, LD, DESK), titan, group="plain")
for h, r in ((0.115, 0.022), (0.145, 0.018)):
    ring("lamp_collar", (LX, LD, DESK + h), r, 0.0016, ice, "glow", "plain", normal=(0, 0, 1))
dome = [(0.176, 1.100), (0.178, 1.106), (0.168, 1.113), (0.110, 1.126), (0.040, 1.134), (0.0, 1.135)]
inside = [(0.0, 1.104), (0.100, 1.101), (0.165, 1.097), (0.176, 1.100)]
lathe("lamp_dome", dome, (LX, LD, 0), pearl, group="plain", steps=72)
lathe("lamp_inner", inside, (LX, LD, 0), titan, group="plain", steps=72)
ring("lamp_halo", (LX, LD, 1.0955), 0.136, 0.0042, bulb, "glow", "plain", normal=(0, 0, 1), n=72)
lathe("lamp_bulb", [(0.0, 0), (0.060, 0.001), (0.048, 0.008), (0.0, 0.010)], (LX, LD, 1.088), bulb, "glow", "plain")

# ---------------------------------------------------------------- whisky coaster
GD = 2.47
box("coaster", X(1374, GD), X(1466, GD), GD - 0.075, GD + 0.075, DESK, DESK + 0.014, carbon, group="contact", bevel=0.004)
ring("coaster_trim", (X(1420, GD), GD, DESK + 0.0152), 0.064, 0.0018, ice, "glow", "contact", normal=(0, 0, 1))

# ---------------------------------------------------------------- the globe stand
TD = 2.80
GX, GZ, GR = X(381, TD), Z(500, TD), 77 * TD / F
lathe("globe_base", [(0.0, 0), (0.100, 0), (0.106, 0.008), (0.094, 0.024), (0.052, 0.030), (0.044, 0.022), (0.0, 0.022)], (GX, TD, DESK), carbon, group="travel", steps=64)
ring("globe_field", (GX, TD, DESK + 0.0285), 0.073, 0.0028, ice, "glow", "travel", normal=(0, 0, 1), n=64)
ring("globe_field_core", (GX, TD, DESK + 0.0235), 0.024, 0.0016, ice, "glow", "travel", normal=(0, 0, 1))
ring("orbit_track", (GX, TD, GZ), GR + 0.022, 0.0030, titan, group="travel", normal=(-0.42, -0.30, 0.86), n=96)
sphere("satellite", tuple(Vector((GX, TD, GZ)) + Vector((-0.42, -0.30, 0.86)).normalized().to_track_quat("Z", "Y") @ Vector((GR + 0.022, 0, 0))), 0.008, ice, "glow", "travel", sub=2)

# ---------------------------------------------------------------- sealed cube base
CD = 2.566
QX = X(273, CD)
CUBE = 0.162
box("cube_base", QX - 0.092, QX + 0.092, CD - 0.092, CD + 0.092, DESK, DESK + 0.008, carbon, group="chain", bevel=0.003)
box("cube_base_light", QX - 0.080, QX + 0.080, CD - 0.0935, CD - 0.092, DESK + 0.0025, DESK + 0.0050, edge_glow, "glow", "chain", bevel=0)
core_c = (QX, CD, DESK + 0.075)
for k in range(3):  # nested rings holding the light
    ring("orbit", (QX, CD, DESK + 0.082), 0.050 + k * 0.008, 0.0008, titan, "props", "chain", normal=(math.sin(k * 2.1), math.cos(k * 1.3) - 0.2, 0.55 + 0.2 * k))
for i in range(26):
    a, b = random.uniform(0, math.tau), random.uniform(0.2, 1.0)
    end = (core_c[0] + math.cos(a) * 0.062 * b, core_c[1] + math.sin(a) * 0.062 * b, core_c[2] + random.uniform(-0.06, 0.06))
    start = core_c if i < 9 else prev
    prev = end
    tube("filament", [start, end], 0.00036, spark, "glow", "chain", smooth_path=False)
    sphere("mote", end, 0.0019, spark, "glow", "chain", sub=1)
sphere("core", core_c, 0.009, spark, "glow", "chain", sub=2)

# ---------------------------------------------------------------- the script book: Mind Decoded
BD0, BD1 = 2.272, 2.468
bx0, bx1 = X(325, BD0), X(512, BD0)
box("book_bottom", bx0, bx1, BD0, BD1, DESK, DESK + 0.006, black, group="mindbook", bevel=0.002)
box("pages", bx0 + 0.004, bx1 - 0.006, BD0 + 0.003, BD1 - 0.004, DESK + 0.006, DESK + 0.031, cream, group="mindbook", bevel=0.001)
box("book_spine", bx0, bx0 + 0.006, BD0, BD1, DESK, DESK + 0.037, black, group="mindbook", bevel=0.002)
box("book_top", bx0, bx1, BD0, BD1, DESK + 0.031, DESK + 0.038, black, group="mindbook", bevel=0.002)
text("title", "MIND", 0.040, Matrix.Translation(((bx0 + bx1) / 2, (BD0 + BD1) / 2 + 0.036, DESK + 0.0385)), gold, group="mindbook")
text("title2", "DECODED", 0.040, Matrix.Translation(((bx0 + bx1) / 2, (BD0 + BD1) / 2 - 0.010, DESK + 0.0385)), gold, group="mindbook")
box("rule", (bx0 + bx1) / 2 - 0.07, (bx0 + bx1) / 2 + 0.07, 2.322, 2.324, DESK + 0.038, DESK + 0.0388, gold, group="mindbook", bevel=0)


# ---------------------------------------------------------------- framed prints (career)
POSTERS = {}  # where the website prints the career wall


def framed(name, u0, u1, v0, v1, depth, group):
    """An upright frame hung square to the viewer, placed by its edges in the concept art."""
    x0, x1, z0, z1 = X(u0, depth), X(u1, depth), Z(v1, depth), Z(v0, depth)
    rail = 0.012
    box(name + "_back", x0, x1, depth + 0.004, depth + 0.018, z0, z1, black, group=group, bevel=0.0012)
    panel(name + "_mat", [(x0 + rail, depth + 0.002, z0 + rail), (x1 - rail, depth + 0.002, z0 + rail), (x1 - rail, depth + 0.002, z1 - rail), (x0 + rail, depth + 0.002, z1 - rail)], cream, "props", group)
    for xa, xb, za, zb in ((x0, x0 + rail, z0, z1), (x1 - rail, x1, z0, z1), (x0 + rail, x1 - rail, z0, z0 + rail), (x0 + rail, x1 - rail, z1 - rail, z1)):
        box(name + "_rail", xa, xb, depth - 0.008, depth + 0.006, za, zb, titan if group == "about" else black, group=group, bevel=0.0016)
    POSTERS[group] = [(x0 + rail, depth + 0.0008, z0 + rail), (x1 - rail, depth + 0.0008, z0 + rail), (x1 - rail, depth + 0.0008, z1 - rail), (x0 + rail, depth + 0.0008, z1 - rail)]


framed("me", 6, 136, 282, 478, 2.928, "about")
framed("cv", 150, 292, 266, 562, 2.928, "career")

# ---------------------------------------------------------------- shelf, cameras, plant
box("shelf", -1.75, X(180, 1.55), 1.56, 2.96, 1.512, 1.600, gunmetal, "shell", bevel=0.014, segments=3)
box("shelf_post", -1.20, -1.15, 2.90, 2.95, 1.60, 2.75, black, "shell", bevel=0.003)
box("shelf_lip", -1.74, X(180, 1.55) + 0.0012, 1.5575, 1.5605, 1.553, 1.559, edge_glow, "glow", bevel=0)
box("led_strip", -0.935, -0.924, 1.74, 2.80, 1.507, 1.513, led, "glow")


def camera_prop(name, cx, cd, z, w, h, angle):
    r = Matrix.Rotation(angle, 4, "Z")
    place = lambda x, y, dz: tuple(Vector((cx, cd, z)) + r @ Vector((x, y, dz)))
    rot = r.to_3x3()

    def slab(n, x, y, dz, sx, sy, sz, mat, bevel):
        c = place(x, y, dz)
        box(n, c[0] - sx / 2, c[0] + sx / 2, c[1] - sy / 2, c[1] + sy / 2, c[2] - sz / 2, c[2] + sz / 2, mat, group="photos", bevel=bevel, rot=rot)

    slab(name + "_body", 0, 0, h * 0.40, w, 0.052, h * 0.78, black, 0.007)
    slab(name + "_top", 0, 0, h * 0.86, w * 0.98, 0.050, h * 0.17, silver, 0.004)
    slab(name + "_finder", -w * 0.22, 0, h * 1.02, w * 0.26, 0.036, h * 0.17, black, 0.004)
    for x in (0.26, 0.38):
        cylinder(name + "_dial", place(w * x, 0, h * 0.94), place(w * x, 0, h * 1.03), 0.009, silver, group="photos")
    lx = w * 0.08
    slab(name + "_grip", -w * 0.40, -0.027, h * 0.40, w * 0.17, 0.012, h * 0.72, leather, 0.004)
    slab(name + "_leather", w * 0.30, -0.027, h * 0.36, w * 0.34, 0.003, h * 0.55, leather, 0.001)
    slab(name + "_shoe", w * 0.05, 0, h * 0.965, w * 0.14, 0.022, h * 0.04, black, 0.001)
    slab(name + "_window", w * 0.33, -0.026, h * 0.86, w * 0.13, 0.003, h * 0.09, glass_dark, 0.001)
    cylinder(name + "_release", place(-w * 0.40, 0, h * 0.945), place(-w * 0.40, 0, h * 1.00), 0.0055, titan, group="photos")
    sphere(name + "_dot", place(w * 0.43, -0.029, h * 0.66), 0.0042, red, group="photos", sub=2)
    for depth, radius, thick in ((-0.047, 0.355, 0.0022), (-0.062, 0.315, 0.0016), (-0.076, 0.305, 0.0020)):
        ring(name + "_knurl", place(lx, depth, h * 0.42), h * radius, thick, silver, group="photos", normal=tuple(rot @ Vector((0, 1, 0))))
    for side in (-1, 1):
        tube(name + "_strap", [place(side * w * 0.50, 0, h * 0.74), place(side * w * 0.62, -0.012, h * 0.42), place(side * w * 0.56, -0.050, 0.006), place(side * w * 0.30, -0.095, 0.004)], 0.0032, leather, "props", "photos")
    cylinder(name + "_mount", place(lx, -0.024, h * 0.42), place(lx, -0.044, h * 0.42), h * 0.34, silver, group="photos")
    cylinder(name + "_barrel", place(lx, -0.044, h * 0.42), place(lx, -0.078, h * 0.42), h * 0.30, black, group="photos")
    cylinder(name + "_glass", place(lx, -0.078, h * 0.42), place(lx, -0.080, h * 0.42), h * 0.19, glass_dark, group="photos")


camera_prop("cam_a", -0.775, 1.72, 1.600, 0.15, 0.082, math.radians(24))
camera_prop("cam_b", -0.815, 2.20, 1.600, 0.115, 0.080, math.radians(34))

_half = [(0.14, -0.05), (0.31, 0.02), (0.43, 0.16), (0.46, 0.33), (0.40, 0.51), (0.29, 0.68), (0.15, 0.83), (0.06, 0.93)]
LEAF = [(0, 0.06)] + _half + [(0.0, 1.06)] + [(-x, y) for x, y in reversed(_half)]


def leaf(p, size, mat, group=None, facing=None):
    bm = bmesh.new()
    mid = bm.verts.new((0, 0.5, -0.07))
    rim = [bm.verts.new((x, y, 0.16 * abs(x) - 0.05 * y * y)) for x, y in LEAF]
    for i in range(len(rim)):
        bm.faces.new((mid, rim[i], rim[(i + 1) % len(rim)]))
    # Mostly face the camera, tip pointing down, each one a little different.
    face = Matrix.Rotation(math.radians(90) + random.uniform(-0.7, 0.5), 4, "X")
    spin = Matrix.Rotation(math.pi + random.uniform(-1.1, 1.1), 4, "Y")
    yaw = Matrix.Rotation(random.uniform(-0.8, 0.8), 4, "Z")
    m = Matrix.Translation(p) @ yaw @ spin @ face @ Matrix.Scale(size, 4)
    bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
    from_bmesh("leaf", bm, mat, "plant", group, smooth=True)


lathe("pot", [(0.0, 0), (0.05, 0), (0.072, 0.10), (0.078, 0.115), (0.066, 0.115), (0.0, 0.10)], (-0.90, 2.62, 1.60), pearl, "plant")
for _ in range(170):  # crown
    p = Vector((random.gauss(-0.82, 0.10), random.gauss(2.62, 0.09), random.gauss(1.86, 0.10)))
    if p.z > 1.69:
        leaf(p, random.uniform(0.040, 0.082), random.choice((leaf_a, leaf_a, leaf_b, leaf_c, leaf_d)))
for u_pts in ([(380, 70), (430, 130), (438, 215), (428, 280), (436, 330)], [(395, 100), (468, 55), (505, 20), (540, -30)], [(370, 150), (400, 205), (462, 232), (466, 262)], [(300, 60), (250, -10), (200, -60)]):
    d0 = 2.55 + random.uniform(-0.12, 0.18)
    pts = [Vector((X(u, d0), d0 + i * 0.015, Z(v, d0))) for i, (u, v) in enumerate(u_pts)]
    tube("vine", [tuple(p) for p in pts], 0.0032, stem, "plant")
    for a, b in zip(pts, pts[1:]):
        for k in range(5):
            p = a.lerp(b, (k + random.random()) / 5) + Vector((random.uniform(-0.03, 0.03), random.uniform(-0.03, 0.03), random.uniform(-0.01, 0.02)))
            leaf(p, random.uniform(0.030, 0.062), random.choice((leaf_a, leaf_b, leaf_c, leaf_d)))

# ---------------------------------------------------------------- card deck: 18 Days
KD = 2.17
KX = X(556, KD)
for i in range(14):
    r = Matrix.Rotation(math.radians(-14) + random.uniform(-0.04, 0.04), 3, "Z")
    box("card", KX - 0.036, KX + 0.036, KD - 0.052, KD + 0.052, DESK + i * 0.0022, DESK + i * 0.0022 + 0.0019, cream if i % 2 else crimson, group="days", bevel=0.0006, rot=r, segments=1)
top = DESK + 14 * 0.0022
box("card_face", KX - 0.036, KX + 0.036, KD - 0.052, KD + 0.052, top, top + 0.002, crimson, group="days", bevel=0.001, rot=Matrix.Rotation(math.radians(-14), 3, "Z"))
for rr, th in ((0.022, 0.0016), (0.007, 0.0016)):
    ring("chakra", (KX, KD, top + 0.0025), rr, th, gold, group="days", normal=(0, 0, 1))
for i in range(8):
    a = i / 8 * math.tau
    tube("spoke", [(KX + math.cos(a) * 0.007, KD + math.sin(a) * 0.007, top + 0.0025), (KX + math.cos(a) * 0.022, KD + math.sin(a) * 0.022, top + 0.0025)], 0.0012, gold, group="days", smooth_path=False)
for i in (-1, 0, 1):  # three held upright behind the stack
    lean = Matrix.Rotation(math.radians(-8), 3, "X") @ Matrix.Rotation(i * math.radians(17), 3, "Y")
    cx, cz, cy = KX + i * 0.040, DESK + 0.074 - abs(i) * 0.006, KD + 0.085 + abs(i) * 0.008 + i * 0.002
    box("held", cx - 0.032, cx + 0.032, cy - 0.001, cy + 0.001, cz - 0.050, cz + 0.050, gold, group="days", bevel=0.0008, rot=lean)
    box("held_face", cx - 0.028, cx + 0.028, cy - 0.0026, cy - 0.0012, cz - 0.046, cz + 0.046, crimson, group="days", bevel=0.0004, rot=lean)
    ring("held_mark", (cx, cy - 0.004, cz), 0.014, 0.0012, gold, group="days", normal=(0, 1, -0.14))
box("card_stand", KX - 0.075, KX + 0.075, KD + 0.072, KD + 0.104, DESK, DESK + 0.024, black, group="days", bevel=0.004)

# ---------------------------------------------------------------- exposure gauge: Is My Job Screwed
AD = 2.20
AX = X(1325, AD)
AZ = DESK + 0.026
box("gauge_base", AX - 0.082, AX + 0.082, AD - 0.028, AD + 0.040, DESK, AZ, black, group="jobs", bevel=0.005)


def arc_face(name, r0, r1, a0, a1, y, mat, n=18):
    bm = bmesh.new()
    inner = [bm.verts.new((AX + r0 * math.cos(a0 + (a1 - a0) * i / n), y, AZ + r0 * math.sin(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
    outer = [bm.verts.new((AX + r1 * math.cos(a0 + (a1 - a0) * i / n), y, AZ + r1 * math.sin(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
    for i in range(n):
        bm.faces.new((inner[i], inner[i + 1], outer[i + 1], outer[i]))
    bm.normal_update()
    for face in bm.faces:  # the dial must be lit from the front, so it has to face the room
        if face.normal.y > 0:
            face.normal_flip()
    from_bmesh(name, bm, mat, "props", "jobs")


arc_face("dial", 0.0, 0.074, 0, math.pi, AD, cream, 40)
arc_face("dial_back", 0.0, 0.074, 0, math.pi, AD + 0.022, black, 40)
for i, m in enumerate((red, orange, amber, green)):
    arc_face("zone", 0.054, 0.068, math.pi * i / 4 + 0.015, math.pi * (i + 1) / 4 - 0.015, AD - 0.001, m)
ring("bezel", (AX, AD + 0.008, AZ), 0.078, 0.0058, titan, group="jobs", arc=(0, math.pi))
text("gauge_label", "AI EXPOSURE", 0.0125, Matrix.Translation((AX, AD - 0.0015, AZ + 0.034)) @ FACING, ink, group="jobs")
needle = box("needle", AX - 0.0018, AX + 0.0018, AD - 0.0062, AD - 0.0042, AZ + 0.004, AZ + 0.062, red, "glow", "jobs", 0.0006)
pivoted(needle, (AX, AD - 0.005, AZ + 0.006))
sphere("hub", (AX, AD - 0.006, AZ + 0.006), 0.0075, titan, group="jobs", sub=2)

# ---------------------------------------------------------------- film machine: Mind Decoded
PD = 2.155
PX = X(158, PD)
box("proj_body", PX - 0.068, PX + 0.062, PD - 0.032, PD + 0.032, DESK + 0.018, DESK + 0.100, steel, group="mind", bevel=0.010, segments=3)
box("proj_plinth", PX - 0.080, PX + 0.075, PD - 0.040, PD + 0.040, DESK, DESK + 0.018, black, group="mind", bevel=0.004)
cylinder("proj_lens", (PX + 0.062, PD, DESK + 0.064), (PX + 0.108, PD, DESK + 0.064), 0.022, black, group="mind", r1=0.027)
cylinder("proj_ring", (PX + 0.100, PD, DESK + 0.064), (PX + 0.110, PD, DESK + 0.064), 0.029, titan, group="mind")
cylinder("proj_beam", (PX + 0.1105, PD, DESK + 0.064), (PX + 0.112, PD, DESK + 0.064), 0.019, lens_glow, "glow", "mind")
for dx in (-0.025, 0.015, 0.045):
    cylinder("knob", (PX + dx, PD - 0.032, DESK + 0.050), (PX + dx, PD - 0.040, DESK + 0.050), 0.008, titan, group="mind")
REELS = []
for tag, dx, dz, r in (("a", -0.046, 0.168, 0.052), ("b", 0.050, 0.155, 0.040)):
    c = (PX + dx, PD + 0.004, DESK + dz)
    tube("reel_arm", [(PX + dx * 0.5, PD + 0.012, DESK + 0.098), (c[0], PD + 0.012, c[2])], 0.005, black, group="mind", smooth_path=False)
    parts = [ring("reel_rim", c, r, 0.0048, silver, "props", "reel_" + tag)]
    parts.append(ring("reel_inner", c, r * 0.62, 0.002, silver, "props", "reel_" + tag))
    for i in range(3):
        a = i / 3 * math.pi
        parts.append(tube("reel_spoke", [(c[0] - math.cos(a) * r, c[1], c[2] - math.sin(a) * r), (c[0] + math.cos(a) * r, c[1], c[2] + math.sin(a) * r)], 0.003, silver, "props", "reel_" + tag, smooth_path=False))
    parts.append(cylinder("reel_hub", (c[0], c[1] - 0.008, c[2]), (c[0], c[1] + 0.006, c[2]), 0.011, titan, "props", "reel_" + tag))
    REELS.append(("reel_" + tag, c))

# ---------------------------------------------------------------- node sculpture: Nexus
ND = 2.135
NX = X(1612, ND)
lathe("nexus_base", [(0.0, 0), (0.046, 0), (0.048, 0.006), (0.040, 0.016), (0.006, 0.022), (0.0, 0.022)], (NX, ND, DESK), black, group="nexus")
cylinder("nexus_stem", (NX, ND, DESK + 0.018), (NX, ND, DESK + 0.058), 0.0045, titan, group="nexus")
NC = Vector((NX, ND, DESK + 0.132))
bm = bmesh.new()
bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.076)
verts = [NC + v.co for v in bm.verts]
edges = [(e.verts[0].index, e.verts[1].index) for e in bm.edges]
bm.free()
for a, b in edges:
    tube("strut", [tuple(verts[a]), tuple(verts[b])], 0.0017, titan, "props", "web", smooth_path=False)
for i, p in enumerate(verts):
    sphere("node", tuple(p), 0.0065, node_glow, "glow", "web", sub=2)
    if i % 3 == 0:
        tube("ray", [tuple(NC), tuple(p)], 0.0008, titan, "props", "web", smooth_path=False)
sphere("heart", tuple(NC), 0.013, node_glow, "glow", "web", sub=2)

# ---------------------------------------------------------------- microphone and lanyard: talks
ID = 2.15
IX = X(1468, ID)
lathe("mic_base", [(0.0, 0), (0.048, 0), (0.050, 0.006), (0.040, 0.014), (0.0, 0.016)], (IX, ID, DESK), black, group="talks")
cylinder("mic_stem", (IX, ID, DESK + 0.012), (IX, ID, DESK + 0.102), 0.006, silver, group="talks")
ring("mic_yoke", (IX, ID, DESK + 0.150), 0.036, 0.0036, silver, group="talks", arc=(math.pi, math.tau))
lathe("mic_body", [(0.0, 0), (0.022, 0.002), (0.027, 0.012), (0.027, 0.048), (0.024, 0.052)], (IX, ID, DESK + 0.120), black, group="talks")
lathe("mic_grille", [(0.026, 0), (0.028, 0.006), (0.028, 0.030), (0.022, 0.046), (0.012, 0.054), (0.0, 0.056)], (IX, ID, DESK + 0.170), silver, group="talks")
for h in (0.176, 0.188, 0.200):
    ring("mic_band", (IX, ID, DESK + h), 0.0285, 0.001, steel, group="talks", normal=(0, 0, 1))
tube("lanyard", [(IX - 0.026, ID - 0.004, DESK + 0.150), (IX - 0.050, ID - 0.045, DESK + 0.075), (IX - 0.070, ID - 0.072, DESK + 0.008), (IX - 0.015, ID - 0.082, DESK + 0.004), (IX + 0.040, ID - 0.055, DESK + 0.006), (IX + 0.040, ID - 0.030, DESK + 0.070), (IX + 0.027, ID - 0.004, DESK + 0.150)], 0.0033, material("lanyard_blue", (0.03, 0.22, 0.62), 0.45), group="talks")
badge_rot = Matrix.Rotation(math.radians(12), 3, "Z")
box("badge", IX - 0.055, IX + 0.008, ID - 0.118, ID - 0.060, DESK, DESK + 0.005, cream, group="talks", bevel=0.001, rot=badge_rot)
box("badge_band", IX - 0.050, IX + 0.002, ID - 0.082, ID - 0.070, DESK + 0.005, DESK + 0.0058, steel, group="talks", bevel=0, rot=badge_rot)

# ---------------------------------------------------------------- beyond the render: the right wall
for z in (1.35, 1.82):
    box("r_shelf", 2.50, 3.25, 2.74, 2.98, z, z + 0.04, gunmetal, "shell", bevel=0.010)
    box("r_shelf_light", 2.51, 3.24, 2.737, 2.741, z + 0.016, z + 0.021, edge_glow, "glow", bevel=0)
    x = 2.56
    while x < 3.12:
        w, h = random.uniform(0.025, 0.055), random.uniform(0.17, 0.27)
        box("r_book", x, x + w - 0.004, 2.80, 2.94, z + 0.04, z + 0.04 + h, random.choice((pearl, steel, titan, ceramic, black)), "shell", bevel=0.003)
        x += w
lathe("floor_pot", [(0.0, 0), (0.13, 0), (0.19, 0.38), (0.20, 0.41), (0.17, 0.41), (0.0, 0.38)], (2.55, 2.55, 0), gunmetal, "plant")
for _ in range(120):
    p = Vector((random.gauss(2.55, 0.13), random.gauss(2.55, 0.11), random.gauss(0.80, 0.19)))
    if p.z > 0.45:
        leaf(p, random.uniform(0.08, 0.15), random.choice((leaf_a, leaf_a, leaf_b)))


# ---------------------------------------------------------------- clapperboard: NK BigStar
SBD = 2.37
SBX = X(1214, SBD)
HALF = 0.064
CLAP_OPEN = math.radians(22)
white = material("slate_white", (0.80, 0.77, 0.70), 0.55)
z0 = DESK + 0.018
z1 = z0 + 0.082
box("slate_stand", SBX - 0.072, SBX + 0.072, SBD - 0.018, SBD + 0.030, DESK + 0.006, z0, black, group="bigstar", bevel=0.003)
box("slate", SBX - HALF, SBX + HALF, SBD - 0.004, SBD + 0.006, z0, z1, satin, group="bigstar", bevel=0.0016)
CLAP_PIVOT = (SBX - HALF + 0.004, SBD, z1 + 0.0165)


def clap_bar(name, za, zb, group, lean=1):
    parts = [box(name, SBX - HALF, SBX + HALF, SBD - 0.005, SBD + 0.007, za, zb, black, group=group, bevel=0.0012)]
    for i in range(5):
        x = SBX - HALF + 0.006 + i * 0.026
        low, high = (x, x + 0.009) if lean > 0 else (x + 0.009, x)
        y = SBD - 0.0056
        parts.append(panel(name + "_stripe", [(low, y, za + 0.001), (low + 0.012, y, za + 0.001), (high + 0.012, y, zb - 0.001), (high, y, zb - 0.001)], white, "props", group))
    return parts


clap_bar("bar_low", z1, z1 + 0.0155, "bigstar", 1)
for ob in clap_bar("bar_top", z1 + 0.017, z1 + 0.0325, "clap", -1):
    swing = Matrix.Translation(CLAP_PIVOT) @ Matrix.Rotation(-CLAP_OPEN, 4, "Y") @ Matrix.Translation(-Vector(CLAP_PIVOT))
    ob.data.transform(swing)
cylinder("hinge", (CLAP_PIVOT[0], SBD - 0.009, CLAP_PIVOT[2]), (CLAP_PIVOT[0], SBD - 0.002, CLAP_PIVOT[2]), 0.0055, titan, group="bigstar")
bm = bmesh.new()
pts = []
for i in range(10):
    r = 0.0115 if i % 2 == 0 else 0.0048
    a = math.pi / 2 + i * math.pi / 5
    pts.append(bm.verts.new((SBX + r * math.cos(a), SBD - 0.0052, z0 + 0.064 + r * math.sin(a))))
bm.faces.new(pts)
from_bmesh("star", bm, gold, "props", "bigstar")
text("bigstar_name", "NK BIGSTAR", 0.0172, Matrix.Translation((SBX, SBD - 0.0052, z0 + 0.039)) @ FACING, white, group="bigstar")
text("bigstar_line", "STREAMING  ·  NORTHEAST INDIA", 0.0064, Matrix.Translation((SBX, SBD - 0.0052, z0 + 0.019)) @ FACING, gold, group="bigstar")
box("slate_rule", SBX - 0.052, SBX + 0.052, SBD - 0.0052, SBD - 0.0044, z0 + 0.0265, z0 + 0.0278, white, group="bigstar", bevel=0)

# ---------------------------------------------------------------- screens and backdrop (light only)
def emitter(name, image, strength):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    t = nt.nodes.new("ShaderNodeTexImage")
    t.image = bpy.data.images.load(image)
    t.extension = "EXTEND"
    e = nt.nodes.new("ShaderNodeEmission")
    e.inputs["Strength"].default_value = strength
    o = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(t.outputs["Color"], e.inputs["Color"])
    nt.links.new(e.outputs["Emission"], o.inputs["Surface"])
    return m


def upright(u0, u1, v0, v1, d):
    return [(X(u0, d), d, Z(v1, d)), (X(u1, d), d, Z(v1, d)), (X(u1, d), d, Z(v0, d)), (X(u0, d), d, Z(v0, d))]


SCREEN_MAIN = (534, 1181, 393, 594, MD - 0.0015)
SCREEN_SIDE = (1197, 1339, 369, 630, SD - 0.0015)
BACK = (-900, 2572, -300, 760, 30.0)
helpers = [
    panel("screen_main", upright(*SCREEN_MAIN), emitter("m_main", os.path.join(OUT, "screen_main.jpg"), 0.9), "helper"),
    panel("screen_side", upright(*SCREEN_SIDE), emitter("m_side", os.path.join(OUT, "screen_side.jpg"), 0.9), "helper"),
]
backdrop = panel("backdrop", upright(*BACK), emitter("m_sky", os.path.join(OUT, "sky.jpg"), 0.70), "helper")
backdrop.visible_diffuse = False
backdrop.visible_shadow = False


# ---------------------------------------------------------------- glass: preview only, drawn live on the web
def glass(name, color, rough=0.02, ior=1.45):
    m = material(name, color, rough)
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Transmission Weight"].default_value = 1.0
    b.inputs["IOR"].default_value = ior
    return m


preview_only = [
    box("cube_glass", QX - CUBE / 2, QX + CUBE / 2, CD - CUBE / 2, CD + CUBE / 2, DESK + 0.008, DESK + 0.008 + CUBE, glass("g_cube", (0.66, 0.84, 1.0), 0.06, 1.15), "helper", bevel=0.008),
    lathe("tumbler", [(0.0, 0), (0.048, 0), (0.052, 0.006), (0.056, 0.105), (0.052, 0.105), (0.048, 0.016), (0.0, 0.016)], (X(1420, GD), GD, DESK + 0.014), glass("g_tum", (1, 1, 1)), "helper"),
    lathe("whisky", [(0.0, 0), (0.047, 0), (0.049, 0.036), (0.0, 0.036)], (X(1420, GD), GD, DESK + 0.031), glass("g_whisky", (0.9, 0.42, 0.08), 0.02, 1.33), "helper"),
    sphere("globe_ball", (GX, TD, GZ), GR, grained("g_globe", (0.010, 0.024, 0.060), (0.10, 0.22, 0.42), (22, 22, 22), 0.30), "helper", sub=4),
]
for ob in preview_only[:3]:
    ob.visible_shadow = False


# ---------------------------------------------------------------- light
def light(kind, name, loc, power, color, size=0.1, rot=None, size_y=None, radius=0.03):
    l = bpy.data.lights.new(name, kind)
    l.energy = power
    l.color = color
    if kind == "AREA":
        l.shape = "RECTANGLE"
        l.size = size
        l.size_y = size_y or size
    else:
        l.shadow_soft_size = radius
    ob = bpy.data.objects.new(name, l)
    ob.location = loc
    if rot:
        ob.rotation_euler = rot
    scene.collection.objects.link(ob)
    ob.visible_camera = False
    return ob


WARM = (1.0, 0.78, 0.56)
ICE = (0.42, 0.68, 1.0)
light("POINT", "lamp", (LX, LD, 1.070), 13.0, WARM, radius=0.06)
light("POINT", "lamp_up", (LX, LD - 0.02, 1.20), 0.35, WARM, radius=0.08)
light("POINT", "cube", (QX, CD - 0.11, DESK + 0.10), 0.7, ICE, radius=0.05)
light("POINT", "cube_top", (QX, CD, DESK + 0.23), 0.25, ICE, radius=0.05)
light("AREA", "shelf", (-0.93, 2.28, 1.495), 4.6, (0.62, 0.80, 1.0), 0.06, (0, math.radians(18), 0), 1.05)
light("AREA", "shelf_face", (-1.25, 2.45, 1.47), 3.2, (1.0, 0.86, 0.72), 0.35, (math.radians(25), 0, 0), 0.25)
light("AREA", "window", (0.35, 2.98, 1.75), 14.0, (0.30, 0.48, 1.0), 2.9, (math.radians(-100), 0, 0), 1.5)
light("AREA", "ceiling", (-0.1, 1.25, 2.55), 32.0, (0.88, 0.90, 1.0), 1.3, (math.radians(24), 0, 0), 0.7)
light("AREA", "fill", (1.5, 0.2, 1.5), 12.0, (0.74, 0.74, 0.86), 1.2, (math.radians(88), math.radians(36), 0), 0.9)
light("AREA", "cameras", (-0.45, 1.55, 2.05), 2.2, (0.90, 0.92, 1.0), 0.3, (math.radians(55), math.radians(48), 0), 0.3)
light("AREA", "desk_pool", (-0.2, 1.9, 1.95), 4.8, (1.0, 0.92, 0.84), 0.7, (math.radians(30), 0, 0), 0.35)
light("AREA", "low", (-1.0, 0.7, 0.9), 4.0, (0.40, 0.55, 1.0), 0.8, (math.radians(86), math.radians(-30), 0), 0.5)
light("AREA", "under_desk", (0.25, 2.20, DESK - 0.075), 1.6, (0.24, 0.55, 1.0), 3.3, (0, 0, 0), 0.06)
light("AREA", "chair_rim", (0.9, 1.25, 1.25), 2.0, (0.50, 0.66, 1.0), 0.5, (math.radians(62), math.radians(52), 0), 0.3)
light("POINT", "right", (2.75, 2.35, 2.35), 6.0, (0.60, 0.74, 1.0), radius=0.15)
light("POINT", "corner", (-1.55, 2.2, 2.2), 5.0, (0.70, 0.68, 1.0), radius=0.12)

world = bpy.data.worlds.new("w")
scene.world = world
world.use_nodes = True
bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
bg.inputs["Color"].default_value = (0.012, 0.016, 0.034, 1)

cam = bpy.data.cameras.new("cam")
cam.sensor_width = 36
cam.sensor_fit = "HORIZONTAL"
cam.lens = F * 36 / IW
cam.shift_y = -(IH / 2 - HV) / IW
camera = bpy.data.objects.new("cam", cam)
camera.location = (0, 0, EYE)
camera.rotation_euler = (math.radians(90), 0, 0)
scene.collection.objects.link(camera)
scene.camera = camera


# ---------------------------------------------------------------- cycles
def setup(samples):
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = True
    scene.cycles.device = "GPU"
    scene.cycles.samples = samples
    scene.cycles.sample_clamp_indirect = 4.0
    scene.cycles.max_bounces = 6
    for view in ("Khronos PBR Neutral", "Standard"):
        try:
            scene.view_settings.view_transform = view
            break
        except TypeError:
            pass
    scene.view_settings.exposure = 0.30


def apply_modifiers():
    deps = bpy.context.evaluated_depsgraph_get()
    for ob, _, _ in PARTS:
        if ob.modifiers:
            me = bpy.data.meshes.new_from_object(ob.evaluated_get(deps))
            ob.modifiers.clear()
            ob.data = me


# ---------------------------------------------------------------- run
mode = ARGS[0]
start = time.time()
if mode == "preview":
    setup(int(ARGS[2]) if len(ARGS) > 2 else 48)
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = IW, IH
    scene.render.filepath = ARGS[1]
    bpy.ops.render.render(write_still=True)
    print("PREVIEW", ARGS[1], round(time.time() - start, 1), "s")
else:
    exec(open(os.path.join(ROOT, "blender", "bake.py")).read())
