# Bakes Cycles lighting into texture atlases and exports the room for the web.
# Runs inside room.py (shares its globals).  Args: bake [samples] [size]
import numpy as np

SAMPLES = int(ARGS[1]) if len(ARGS) > 1 else 192
SIZE = int(ARGS[2]) if len(ARGS) > 2 else 2048
ONLY = ARGS[3].split(",") if len(ARGS) > 3 else None  # re-bake just these atlases
ATLASES = {"desk": SIZE, "shell": SIZE, "props": SIZE, "plant": SIZE // 2, "far": SIZE // 2}
PARENT = {"reel_a": "mind", "reel_b": "mind", "web": "nexus", "clap": "bigstar"}
PIVOTS = dict(REELS + [("web", tuple(NC)), ("clap", CLAP_PIVOT)])
WORK = os.path.join(ROOT, "blender", "tex", "bake")
os.makedirs(WORK, exist_ok=True)

setup(SAMPLES)
apply_modifiers()


def to_web(p):
    return [round(p[0], 4), round(p[2], 4), round(-p[1], 4)]


# ---------- where everything clickable is, for the website ----------
bpy.context.view_layer.update()
bounds = {}
for ob, atlas, group in PARTS:
    if not group or atlas == "helper":
        continue
    key = PARENT.get(group, group)
    pts = [ob.matrix_world @ Vector(c) for c in ob.bound_box]
    lo, hi = bounds.get(key, (Vector((9, 9, 9)), Vector((-9, -9, -9))))
    bounds[key] = (Vector(min(lo[i], *(p[i] for p in pts)) for i in range(3)), Vector(max(hi[i], *(p[i] for p in pts)) for i in range(3)))

# The globe and the cube glass are drawn live, so widen their boxes to include them.
bounds["travel"][1].z = max(bounds["travel"][1].z, GZ + GR)
bounds["travel"][0].x = min(bounds["travel"][0].x, GX - GR)
bounds["chain"][1].z = DESK + 0.008 + CUBE
bounds["contact"][1].z = NOTE[3]  # the hologram is drawn live
bounds["contact"][0].x = min(bounds["contact"][0].x, NOTE[0])
bounds["contact"][1].x = max(bounds["contact"][1].x, NOTE[1])

hotspots = {}
for key, (lo, hi) in bounds.items():
    mid = (lo + hi) / 2
    hotspots[key] = {"center": to_web(mid), "size": [round(hi.x - lo.x, 4), round(hi.z - lo.z, 4), round(hi.y - lo.y, 4)], "dot": to_web((mid.x, lo.y, hi.z + 0.025))}
hotspots["blueprints"] = {"center": to_web((X(1476, 3.04), 3.04, Z(125, 3.04))), "size": [0.6, 0.42, 0.02], "dot": to_web((X(1450, 3.04), 3.04, Z(205, 3.04)))}


def screen_info(u0, u1, v0, v1, d):
    return {"center": to_web((X((u0 + u1) / 2, d), d - 0.001, Z((v0 + v1) / 2, d))), "w": round((u1 - u0) * d / F, 4), "h": round((v1 - v0) * d / F, 4)}


layout = {
    "camera": {"f": F, "cu": CU, "hv": HV, "eye": EYE, "w": IW, "h": IH},
    "hotspots": hotspots,
    "screens": {"main": screen_info(*SCREEN_MAIN), "side": screen_info(*SCREEN_SIDE)},
    "backdrop": {"center": to_web((X((BACK[0] + BACK[1]) / 2, BACK[4]), BACK[4], Z((BACK[2] + BACK[3]) / 2, BACK[4]))), "w": (BACK[1] - BACK[0]) * BACK[4] / F, "h": (BACK[3] - BACK[2]) * BACK[4] / F,
                 "flyer": {"center": to_web((X(1618, 29.9), 29.9, Z(298, 29.9))), "r": 50 * 29.9 / F}},
    "globe": {"center": to_web((GX, TD, GZ)), "r": round(GR, 4)},
    "cube": {"center": to_web((QX, CD, DESK + 0.008 + CUBE / 2)), "size": CUBE, "core": to_web(core_c)},
    "note": {"center": to_web(((NOTE[0] + NOTE[1]) / 2, HD - 0.01, (NOTE[2] + NOTE[3]) / 2)), "w": round(NOTE[1] - NOTE[0], 4), "h": round(NOTE[3] - NOTE[2], 4)},
    "lamp": {"bulb": to_web((LX, LD, 1.095))},
    "window": {"z": -3.085, "x0": round(X(368, 3.085), 4), "x1": 2.38, "y0": round(Z(627, 3.085), 4), "y1": 2.5},
    "needle": {"pivot": to_web((AX, AD - 0.005, AZ + 0.006))},
    "posters": {key: [to_web(p) for p in quad] for key, quad in POSTERS.items()},
}
with open(os.path.join(OUT, "layout.json"), "w") as f:
    json.dump(layout, f, indent=1)

# Glass, globe and backdrop are live on the web; the screens stay only as light sources.
for ob, atlas, _ in list(PARTS):
    if atlas == "helper" and not ob.name.startswith("screen_"):
        PARTS.remove((ob, atlas, _))
        bpy.data.objects.remove(ob)


# ---------- unwrap ----------
def only(objects):
    bpy.ops.object.select_all(action="DESELECT")
    for ob in objects:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]


def trim_hidden(ob):
    """Drop faces nobody can ever see, so the texture goes where it counts."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    m = ob.matrix_world
    gone = []
    for f in bm.faces:
        c = m @ f.calc_center_median()
        n = f.normal
        if (n.y > 0.95 and c.y > 2.92) or (n.z < -0.95 and c.z < 0.03):
            gone.append(f)
    if gone and len(gone) < len(bm.faces):
        bmesh.ops.delete(bm, geom=gone, context="FACES")
        bm.to_mesh(ob.data)
    bm.free()


def merge():
    """One mesh per clickable thing per atlas, keeping every material for the bake."""
    groups = {}
    for ob, atlas, group in PARTS:
        if atlas == "helper":
            continue
        me = ob.data
        for layer in [l.name for l in me.uv_layers if l.name != "art"]:
            me.uv_layers.remove(me.uv_layers[layer])
        kind = atlas if atlas in ATLASES else me.materials[0].name
        groups.setdefault((group or "static", kind), []).append(ob)
    merged = []
    for (group, kind), objects in groups.items():
        # lead with an object that carries artwork UVs, so the join keeps them
        objects.sort(key=lambda o: "art" not in o.data.uv_layers)
        only(objects)
        if len(objects) > 1:
            bpy.ops.object.join()
        ob = bpy.context.view_layer.objects.active
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        ob.name = f"{group}__{kind}"
        merged.append((ob, group, kind))
    return merged


def unwrap(objects):
    for ob in objects:
        me = ob.data
        had_art = "art" in me.uv_layers
        layer = me.uv_layers.new(name="bake")
        me.uv_layers.active = layer
        if had_art:
            me.uv_layers["art"].active_render = True
    only(objects)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.0)
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(rotate=True, margin_method="FRACTION", margin=0.0022)
    bpy.ops.object.mode_set(mode="OBJECT")


# ---------- bake ----------
def target_node(mat, image):
    nt = mat.node_tree
    node = nt.nodes.get("BAKE") or nt.nodes.new("ShaderNodeTexImage")
    node.name = "BAKE"
    node.image = image
    for n in nt.nodes:
        n.select = False
    node.select = True
    nt.nodes.active = node


def denoise(a):
    """Gentle edge-aware smoothing of path tracing grain (alpha-free float image)."""
    out = np.zeros_like(a)
    weight = np.zeros(a.shape[:2] + (1,), np.float32)
    lum = np.sqrt(np.maximum(a, 0) @ np.array([0.3, 0.6, 0.1], np.float32))
    # a local median is a clean guide for what counts as an edge
    stack = np.stack([np.roll(lum, (dy, dx), (0, 1)) for dy in (-1, 0, 1) for dx in (-1, 0, 1)])
    guide = np.median(stack, axis=0).astype(np.float32)
    del stack
    for dy in range(-2, 3):
        for dx in range(-2, 3):
            other = np.roll(a, (dy, dx), (0, 1))
            diff = np.roll(guide, (dy, dx), (0, 1)) - guide
            w = np.exp(-(dx * dx + dy * dy) / 4.5 - (diff * diff) / 0.0045)[..., None].astype(np.float32)
            # fireflies: never trust a sample far brighter than its surroundings
            w *= (np.roll(lum, (dy, dx), (0, 1)) < np.roll(guide, (dy, dx), (0, 1)) * 1.8 + 0.12)[..., None]
            out += other * w
            weight += w
    return np.where(weight > 1e-4, out / np.maximum(weight, 1e-4), a)


for ob, atlas, _ in PARTS:
    if atlas in ("desk", "shell", "far"):
        trim_hidden(ob)
merged = merge()
print("MERGED", len(merged), "meshes", flush=True)
scene.render.bake.margin = 6
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = 0.012
for atlas, size in ATLASES.items():
    objects = [ob for ob, _, kind in merged if kind == atlas]
    unwrap(objects)
    if ONLY and atlas not in ONLY:
        continue
    image = bpy.data.images.new("atlas_" + atlas, size, size, alpha=True, float_buffer=True)
    for ob in objects:
        for mat in ob.data.materials:
            target_node(mat, image)
    only(objects)
    t = time.time()
    bpy.ops.object.bake(type="COMBINED", use_clear=True)
    px = np.empty(size * size * 4, np.float32)
    image.pixels.foreach_get(px)
    px = px.reshape(size, size, 4)
    px[..., :3] = denoise(px[..., :3])
    px[..., 3] = 1
    image.pixels.foreach_set(px.ravel())
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.quality = 90
    image.save_render(os.path.join(OUT, "atlas_" + atlas + ".jpg"), scene=scene)
    print("BAKED", atlas, len(objects), "objects", round(time.time() - t), "s", flush=True)

# ---------- hand over to the web ----------
screens = [ob for ob, atlas, _ in PARTS if atlas == "helper"]
for ob in screens:
    bpy.data.objects.remove(ob)

flat = {atlas: bpy.data.materials.new("atlas_" + atlas) for atlas in ATLASES}
exported = []
for ob, group, kind in merged:
    me = ob.data
    keep = "bake" if kind in ATLASES else None
    for layer in [l.name for l in me.uv_layers if l.name != keep]:
        me.uv_layers.remove(me.uv_layers[layer])
    if kind in ATLASES:
        me.materials.clear()
        me.materials.append(flat[kind])
        for p in me.polygons:
            p.material_index = 0
    if group == "jobs" and kind == "red":  # the needle swings on its own pivot
        pivoted(ob, (AX, AD - 0.005, AZ + 0.006))
        ob.name = "needle__red"
    elif group in PIVOTS:
        pivoted(ob, PIVOTS[group])
    exported.append(ob)

only(exported)
bpy.ops.export_scene.gltf(
    filepath=os.path.join(OUT, "room.glb"), export_format="GLB", use_selection=True,
    export_normals=False, export_texcoords=True, export_materials="EXPORT", export_yup=True, export_animations=False,
)
print("EXPORTED", len(exported), "meshes", round(os.path.getsize(os.path.join(OUT, "room.glb")) / 1024), "KB in", round(time.time() - start), "s")
print("NAMES", sorted(o.name for o in exported))
