# Cuts textures out of the concept render: the skyline backdrop, wall prints and screen art.
# Run: Blender -b --factory-startup --python blender/textures.py
import bpy, os, numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "room")
TEX = os.path.join(ROOT, "blender", "tex")
os.makedirs(OUT, exist_ok=True)
os.makedirs(TEX, exist_ok=True)

img = bpy.data.images.load(os.path.join(ROOT, "art", "blue-hour-v1.png"))
W, H = img.size
src = np.array(img.pixels[:], dtype=np.float32).reshape(H, W, 4)[::-1, :, :3].copy()  # top row first


def save(array, path, quality=88):
    h, w = array.shape[:2]
    out = bpy.data.images.new("out", w, h, alpha=False)
    rgba = np.ones((h, w, 4), np.float32)
    rgba[..., :3] = np.clip(array[::-1], 0, 1)
    out.pixels.foreach_set(rgba.ravel())
    out.filepath_raw = path
    out.file_format = "JPEG"
    out.save(quality=quality)
    bpy.data.images.remove(out)


def feather(h, w, edge, open_top):
    ramp = lambda n: np.clip(np.minimum(np.arange(n), np.arange(n)[::-1]) / edge, 0, 1)
    rows = ramp(h)
    if open_top:  # nothing above to blend into at the picture edge
        rows[: h // 2] = 1
    return (rows[:, None] * ramp(w)[None, :])[..., None].astype(np.float32)


def smooth(a, n=15):
    pad = np.pad(a, ((n, n), (0, 0)), mode="edge")
    kernel = np.ones(2 * n + 1) / (2 * n + 1)
    return np.stack([np.convolve(pad[:, c], kernel, "valid") for c in range(3)], axis=1)


def blend(dst, box, patch, edge=14, match=None):
    u0, u1, v0, v1 = box
    if match:  # bring the patch to the tone of clean sky beside it, row by row
        gain = smooth(dst[v0:v1, match[0]:match[1]].mean(axis=1)) / np.maximum(smooth(patch.mean(axis=1)), 0.02)
        patch = patch * gain[:, None, :].astype(np.float32)
    m = feather(v1 - v0, u1 - u0, edge, v0 == 0)
    dst[v0:v1, u0:u1] = dst[v0:v1, u0:u1] * (1 - m) + patch * m


# ---------- skyline backdrop ----------
clean = src.copy()

# Paint out the window mullions by cross-fading mirrored neighbours.
for a, b in ((560, 626), (1060, 1134)):
    n = b - a
    t = (np.arange(n) / (n - 1))[None, :, None].astype(np.float32)
    left = clean[:, a - n:a][:, ::-1]
    right = clean[:, b:b + n][:, ::-1]
    clean[:, a:b] = left * (1 - t) + right * t

# Paint out the hanging plant (top left) and the drawn blueprint (top right).
sky = clean[0:192, 1140:1322].copy()
patch = np.concatenate([sky[:, ::-1], sky], axis=1)[:, :330]
blend(clean, (1312, 1642, 0, 192), patch, 22)
# The plant and the left mullion: distant city below, then open sky laid over it.
far = clean[150:342, 628:700].copy()
blend(clean, (344, 636, 150, 342), np.concatenate([far[:, ::-1], far] * 3, axis=1)[:, -292:], 8)
blend(clean, (344, 636, 0, 196), np.concatenate([sky, sky[:, ::-1]], axis=1)[:, :292][np.minimum(np.arange(196), 191)], 26, match=(636, 700))
low = clean[148:192, 1322:1642][::-1].copy()
blend(clean, (1322, 1642, 182, 236), np.concatenate([low, low[::-1]], axis=0)[:54], 9)

U0, U1, V0, V1 = -900, 2572, -300, 760
back = np.zeros((V1 - V0, U1 - U0, 3), np.float32)

# Window area of the render, mirrored outwards in both directions.
L, R = 368, 1668
span = R - L
us = np.arange(U0, U1)
folded = np.mod(us - L, 2 * span)
folded = np.where(folded >= span, 2 * span - 1 - folded, folded) + L

HORIZON, CUT = 352, 357
vs = np.arange(V0, V1)
ripple = np.mod(-vs, 220)
top = np.where(vs < 0, np.where(ripple > 110, 220 - ripple, ripple), vs)
upper = vs < CUT
back[upper] = clean[np.clip(top[upper], 0, H - 1)][:, folded]
dark = np.clip(1 + np.minimum(vs, 0) / 520.0, 0.35, 1)[:, None, None]
back *= dark.astype(np.float32)

# Water below the monitor line is hidden in the render, so reflect the skyline into it.
rng = np.random.default_rng(4)
for i, v in enumerate(vs):
    if v < CUT:
        continue
    depth = v - HORIZON
    row = int(np.clip(HORIZON - depth * 0.78, 40, HORIZON - 2))
    wobble = (np.sin(v * 0.83) * 2.4 + np.sin(v * 0.31 + 1.7) * 3.1) * min(1, depth / 60)
    cols = np.clip(folded + (wobble + np.sin(us * 0.045 + v * 0.5) * 1.6).astype(int), L, R - 1)
    line = clean[max(row - 2, 0):row + 3][:, cols].mean(axis=0)
    shade = 0.78 - 0.4 * min(1, depth / 330) + rng.normal(0, 0.012)
    water = line * shade * np.array([0.82, 0.9, 1.06], np.float32)
    k = min(1, (v - CUT) / 8)
    original = clean[min(v, CUT - 1)][folded]
    back[i] = original * (1 - k) + water * k
save(back, os.path.join(OUT, "sky.jpg"), 90)


# ---------- flat art lifted from the render ----------
def quad(points, w, h):
    """Straighten a four-cornered patch: top-left, top-right, bottom-right, bottom-left."""
    tl, tr, br, bl = (np.array(p, np.float32) for p in points)
    s = np.linspace(0, 1, w, dtype=np.float32)[None, :, None]
    t = np.linspace(0, 1, h, dtype=np.float32)[:, None, None]
    pos = (tl * (1 - s) + tr * s) * (1 - t) + (bl * (1 - s) + br * s) * t
    px, py = pos[..., 0], pos[..., 1]
    x0, y0 = px.astype(int), py.astype(int)
    fx, fy = (px - x0)[..., None], (py - y0)[..., None]
    x1, y1 = np.minimum(x0 + 1, W - 1), np.minimum(y0 + 1, H - 1)
    return (src[y0, x0] * (1 - fx) * (1 - fy) + src[y0, x1] * fx * (1 - fy)
            + src[y1, x0] * (1 - fx) * fy + src[y1, x1] * fx * fy)


def muted(a):  # the prints in the render are near-monochrome
    grey = a @ np.array([0.30, 0.59, 0.11], np.float32)
    return (a * 0.28 + grey[..., None] * 0.72) * np.array([1.0, 0.98, 0.97], np.float32)


save(muted(quad([(144, 315), (225, 329), (229, 640), (147, 654)], 256, 928)), os.path.join(TEX, "print_tall.jpg"))
save(muted(quad([(31, 525), (93, 515), (103, 668), (41, 690)], 256, 600)), os.path.join(TEX, "print_small.jpg"))
save(quad([(535, 394), (1180, 394), (1180, 590), (535, 590)], 1294, 394), os.path.join(OUT, "screen_main.jpg"), 92)
save(quad([(1197, 369), (1339, 369), (1339, 630), (1197, 630)], 284, 522), os.path.join(OUT, "screen_side.jpg"), 92)
print("TEXTURES DONE")
