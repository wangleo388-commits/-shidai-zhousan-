import os
from collections import deque
import numpy as np
from PIL import Image

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(BASE, 'scripts', 'christmas-raw')
OUT = os.path.join(BASE, 'client', 'src', 'assets', 'christmas')
os.makedirs(OUT, exist_ok=True)


def remove_bg(img: Image.Image, tol: float = 38.0) -> Image.Image:
    rgb = np.asarray(img.convert('RGB'), dtype=np.float32)
    h, w, _ = rgb.shape
    # distance from pure white
    dist = np.sqrt(((255.0 - rgb) ** 2).sum(axis=2))
    # "background candidate" = close to white/light neutral
    cand = dist < tol

    visited = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if cand[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if cand[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))

    while q:
        y, x = q.popleft()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and cand[ny, nx] and not visited[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    alpha = np.full((h, w), 255.0, dtype=np.float32)
    alpha[visited] = 0.0

    # soft transition on bright pixels adjacent to removed area (anti-halo)
    near_removed = np.zeros_like(visited)
    near_removed[1:, :] |= visited[:-1, :]
    near_removed[:-1, :] |= visited[1:, :]
    near_removed[:, 1:] |= visited[:, :-1]
    near_removed[:, :-1] |= visited[:, 1:]
    soft_zone = near_removed & (~visited) & (dist < 60.0)
    ratio = np.clip(dist / 60.0, 0.0, 1.0)
    alpha[soft_zone] = np.minimum(alpha[soft_zone], (ratio[soft_zone] ** 1.5) * 255.0)

    rgba = np.dstack([rgb.astype(np.uint8), alpha.astype(np.uint8)])
    return Image.fromarray(rgba, 'RGBA')


def keep_largest_component(img: Image.Image) -> Image.Image:
    arr = np.array(img)
    alpha = arr[:, :, 3]
    mask = alpha > 40
    h, w = mask.shape
    visited = np.zeros_like(mask)
    best = None
    for y in range(h):
        for x in range(w):
            if mask[y, x] and not visited[y, x]:
                q = deque([(y, x)])
                visited[y, x] = True
                comp = []
                while q:
                    cy, cx = q.popleft()
                    comp.append((cy, cx))
                    for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                        if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not visited[ny, nx]:
                            visited[ny, nx] = True
                            q.append((ny, nx))
                if best is None or len(comp) > len(best):
                    best = comp
    keep = np.zeros_like(mask)
    if best:
        ys, xs = zip(*best)
        keep[ys, xs] = True
    out = arr.copy()
    out[~keep, 3] = 0
    return Image.fromarray(out, 'RGBA')


def trim_and_save(img: Image.Image, name: str, max_size: int = 256, single: bool = False) -> None:
    arr = np.asarray(img)[:, :, 3]
    ys, xs = np.where(arr > 24)
    if len(xs) == 0:
        print('EMPTY', name)
        return
    x0, x1 = max(int(xs.min()) - 4, 0), min(int(xs.max()) + 5, img.width)
    y0, y1 = max(int(ys.min()) - 4, 0), min(int(ys.max()) + 5, img.height)
    cropped = img.crop((x0, y0, x1, y1))
    # uniform square-ish canvas padding (keep aspect)
    scale = max_size / max(cropped.width, cropped.height)
    nw, nh = max(1, int(round(cropped.width * scale))), max(1, int(round(cropped.height * scale)))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new('RGBA', (max_size, max_size), (0, 0, 0, 0))
    canvas.paste(resized, ((max_size - nw) // 2, (max_size - nh) // 2), resized)
    path = os.path.join(OUT, f'{name}.png')
    canvas.save(path, 'PNG', optimize=True)
    print('SAVED', name, canvas.size, os.path.getsize(path), 'bytes')


# Individual illustrations
jobs = [
    ('santa.png', 'santa', None, 44.0),
    ('santa-sack.png', 'santa-sack', None, 42.0),
    ('tree.png', 'tree', None, 40.0),
    ('reindeer.png', 'reindeer', None, 44.0),
    ('snowman.png', 'snowman', None, 40.0),
    ('gift.png', 'gift', None, 50.0),
]
for fname, out_name, box, tol in jobs:
    im = Image.open(os.path.join(RAW, fname))
    print(fname, 'orig size', im.size)
    if box:
        im = im.crop(box)
    trim_and_save(remove_bg(im, tol), out_name)

# Sheet A: 5 columns x 2 rows
sa = Image.open(os.path.join(RAW, 'sheet-a.png'))
W, H = sa.size
print('sheet-a size', sa.size)
cw, ch = W / 5.0, H / 2.0
sa_cells = {
    'deer-gold': (2, 0),
    'wreath': (3, 0),
    'snowflake': (4, 0),
    'stocking': (1, 1),
    'candy-cane': (3, 1),
    'bell': (4, 1),
}
for name, (cx, cy) in sa_cells.items():
    x0 = int(cx * cw + cw * 0.04)
    x1 = int((cx + 1) * cw - cw * 0.04)
    y0 = int(cy * ch + ch * 0.03)
    y1 = int((cy + 1) * ch - ch * 0.07)
    cell = sa.crop((x0, y0, x1, y1))
    cleaned = remove_bg(cell, 46.0)
    if name != 'deer-gold':
        cleaned = keep_largest_component(cleaned)
    trim_and_save(cleaned, name)

# Sheet B: cocoa (bottom-left) and star (top-center)
sb = Image.open(os.path.join(RAW, 'sheet-b.png'))
W, H = sb.size
print('sheet-b size', sb.size)
cocoa = sb.crop((int(W * 0.09), int(H * 0.66), int(W * 0.40), int(H * 0.90)))
star = sb.crop((int(W * 0.37), int(H * 0.12), int(W * 0.60), int(H * 0.33)))
trim_and_save(remove_bg(cocoa, 42.0), 'cocoa')
trim_and_save(remove_bg(star, 42.0), 'star')

# Contact sheet preview on cream background
names = [
    'santa', 'santa-sack', 'tree', 'reindeer', 'snowman', 'gift',
    'deer-gold', 'wreath', 'snowflake', 'stocking', 'candy-cane', 'bell', 'cocoa', 'star',
]
sheet = Image.new('RGBA', (256 * 5, 256 * 3), (246, 239, 225, 255))
for i, n in enumerate(names):
    im = Image.open(os.path.join(OUT, f'{n}.png'))
    sheet.paste(im, ((i % 5) * 256, (i // 5) * 256), im)
sheet.convert('RGB').save(os.path.join(BASE, 'scripts', 'christmas-contact-sheet.png'))
print('CONTACT SHEET SAVED')
