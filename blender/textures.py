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
patch = np.concatenate([sky[:, ::-1], sky], axis=1)[:, :360]
blend(clean, (1312, 1672, 0, 192), patch, 22)
low = clean[148:192, 1322:1642][::-1].copy()
blend(clean, (1322, 1642, 182, 236), np.concatenate([low, low[::-1]], axis=0)[:54], 9)

# the last trace of the drawn blueprint: melt that band into the cloud around it
band = clean[100:244, 1300:1672]
soft = band.copy()
for _ in range(2):
    pad = np.pad(soft, ((7, 7), (11, 11), (0, 0)), mode="edge")
    csum = np.pad(pad.cumsum(0).cumsum(1), ((1, 0), (1, 0), (0, 0)))
    soft = ((csum[15:, 23:] - csum[:-15, 23:] - csum[15:, :-23] + csum[:-15, :-23]) / (15 * 23)).astype(np.float32)
mix = feather(144, 372, 36, False) * 0.92
clean[100:244, 1300:1672] = band * (1 - mix) + soft * mix

# ---------- widen the view without repeating any landmark ----------
# There is one Marina Bay Sands and one Flyer. Everything beyond the render is
# built only from open sky and anonymous distant blocks.
U0, U1, V0, V1 = -900, 2572, -300, 760
HORIZON, CUT = 352, 357
EDGE_L, EDGE_R = 636, 1672  # left of this the plant hid the view; right of this the render ends


paint = np.random.default_rng(11)


def noise(h, w, sy, sx):
    """Smooth value noise, stretched to suit clouds."""
    grid = paint.random((h // sy + 3, w // sx + 3)).astype(np.float32)
    y, x = np.arange(h) / sy, np.arange(w) / sx
    y0, x0 = y.astype(int), x.astype(int)
    fy, fx = (y - y0)[:, None], (x - x0)[None, :]
    fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
    top = grid[y0][:, x0] * (1 - fx) + grid[y0][:, x0 + 1] * fx
    bottom = grid[y0 + 1][:, x0] * (1 - fx) + grid[y0 + 1][:, x0 + 1] * fx
    return (top * (1 - fy) + bottom * fy).astype(np.float32)


us = np.arange(U0, U1)
n = U1 - U0
# open sky: the render's own colour at every height, with fresh clouds and rain
profile = smooth(np.median(np.concatenate([clean[:CUT, 640:736], clean[:CUT, 1140:1320]], axis=1), axis=1), 3)
for row in range(268, CUT):  # below the clouds, ignore the buildings that darkened the sample
    profile[row] = profile[267] * (1 - 0.22 * (row - 267) / (CUT - 267))
clouds = noise(CUT, n, 46, 230) * 0.55 + noise(CUT, n, 18, 74) * 0.3 + noise(CUT, n, 7, 24) * 0.15 - 0.5
calm = np.clip((330 - np.arange(CUT)) / 150, 0, 1)[:, None]
city = profile[:, None, :] * (1 + clouds * 0.62 * calm)[..., None]
streak = noise(CUT, n, 14, 1)
city += (np.clip(streak - 0.72, 0, 1) * 0.16 * (paint.random(n) > 0.55))[..., None] * np.array([0.7, 0.82, 1.0], np.float32)
city = city.astype(np.float32)


def block(x, width, height, base, body, lit, haze):
    top = base - height
    tone = body * (1 - haze) + profile[np.clip(top, 0, CUT - 1)] * haze
    city[top:base, x:x + width] = tone
    for row in range(top + 3, base - 2, 4):
        for col in range(x + 1, min(x + width - 2, n - 2), 3):
            if paint.random() < lit:
                warm = np.array([1.0, 0.80, 0.54] if paint.random() > 0.3 else [0.66, 0.84, 1.0], np.float32)
                k = (0.25 + paint.random() * 0.6) * (1 - haze * 0.7)
                city[row:row + 2, col:col + 2] = city[row:row + 2, col:col + 2] * (1 - k) + warm * k


# two ranks of anonymous distant blocks: nothing tall, nothing that reads as a landmark
for base, lo, hi, haze, lit, gap in ((347, 8, 44, 0.52, 0.10, 3), (350, 6, 30, 0.22, 0.16, 7)):
    x = 0
    while x < n - 40:
        width = int(paint.integers(7, 24))
        height = int(paint.integers(lo, hi)) + (int(paint.integers(14, 34)) if paint.random() > 0.93 else 0)
        block(x, width, height, base, np.array([0.045, 0.085, 0.17], np.float32), lit, haze)
        x += width + int(paint.integers(0, gap * 3))
# shoreline and its lamps
city[346:CUT] = np.array([0.04, 0.07, 0.12], np.float32)
for x in paint.integers(0, n - 3, n // 5):
    row = int(paint.integers(346, 354))
    city[row:row + 2, x:x + 2] = np.array([1.0, 0.76, 0.46], np.float32) * (0.45 + paint.random() * 0.5)



def match_tone(mask, distance, sample):
    """Tint the painted city to the render where they meet, relaxing further out."""
    target = smooth(clean[:CUT, sample[0]:sample[1]].mean(axis=1), 6)
    current = smooth(city[:, mask][:, np.argsort(distance)[:90]].mean(axis=1), 6)
    gain = np.clip(target / np.maximum(current, 0.02), 0.6, 1.9)[:, None, :]
    city[:, mask] *= (1 + (gain - 1) * np.exp(-distance / 620.0)[None, :, None]).astype(np.float32)


match_tone(us < EDGE_L, (EDGE_L - us[us < EDGE_L]).astype(np.float32), (638, 700))
match_tone(us >= EDGE_R, (us[us >= EDGE_R] - EDGE_R).astype(np.float32), (1450, 1540))

wide = city.copy()
inside = (us >= EDGE_L) & (us < EDGE_R)
wide[:, inside] = clean[:CUT, us[inside]]

def join(mask, column, distance, length):
    """Fade from the render's edge into the painted city."""
    k = np.clip(distance / length, 0, 1)[None, :, None].astype(np.float32)
    wide[:, mask] = clean[:CUT, column] * (1 - k) + city[:, mask] * k


past = EDGE_L - 1 - us
near = (past >= 0) & (past < 110)
join(near, EDGE_L + np.minimum(past[near], 59), past[near], 110)  # mirrored sky and low roofs beside the edge
past = us - EDGE_R
near = (past >= 0) & (past < 36)
join(near, np.full(near.sum(), EDGE_R - 1), past[near], 36)

back = np.zeros((V1 - V0, U1 - U0, 3), np.float32)
vs = np.arange(V0, V1)
ripple = np.mod(-vs, 220)
top = np.where(vs < 0, np.where(ripple > 110, 220 - ripple, ripple), vs)
upper = vs < CUT
back[upper] = wide[np.clip(top[upper], 0, CUT - 1)]
dark = np.clip(1 + np.minimum(vs, 0) / 520.0, 0.35, 1)[:, None, None]
back *= dark.astype(np.float32)

# Water below the monitor line is hidden in the render, so reflect the skyline into it.
rng = np.random.default_rng(4)
columns = np.arange(U1 - U0)
for i, v in enumerate(vs):
    if v < CUT:
        continue
    depth = v - HORIZON
    row = int(np.clip(HORIZON - depth * 0.78, 40, HORIZON - 2))
    wobble = (np.sin(v * 0.83) * 2.4 + np.sin(v * 0.31 + 1.7) * 3.1) * min(1, depth / 60)
    cols = np.clip(columns + (wobble + np.sin(us * 0.045 + v * 0.5) * 1.6).astype(int), 0, U1 - U0 - 1)
    line = wide[max(row - 2, 0):row + 3][:, cols].mean(axis=0)
    shade = 0.78 - 0.4 * min(1, depth / 330) + rng.normal(0, 0.012)
    water = line * shade * np.array([0.82, 0.9, 1.06], np.float32)
    k = min(1, (v - CUT) / 8)
    back[i] = wide[CUT - 1] * (1 - k) + water * k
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
