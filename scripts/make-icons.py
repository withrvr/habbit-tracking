"""Render the PNG app icons from the same design as public/icons/icon.svg.

Run once when the icon changes: python3 scripts/make-icons.py (needs Pillow).
"""
from PIL import Image, ImageDraw

ACCENT = (99, 102, 241, 255)
WHITE = (255, 255, 255, 255)


def draw(size: int, maskable: bool) -> Image.Image:
    scale = 4  # draw large, then downsample for smooth edges
    s = size * scale
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if maskable:
        d.rectangle([0, 0, s, s], fill=ACCENT)  # full bleed; the OS applies the mask
        inset = 0.2  # keep the tick inside the 80% safe zone
    else:
        d.rounded_rectangle([0, 0, s - 1, s - 1], radius=int(s * 112 / 512), fill=ACCENT)
        inset = 0.0
    k = s * (1 - 2 * inset) / 512
    o = s * inset
    pts = [(o + 146 * k, o + 268 * k), (o + 224 * k, o + 346 * k), (o + 372 * k, o + 176 * k)]
    w = int(56 * k)
    d.line(pts, fill=WHITE, width=w, joint="curve")
    for x, y in (pts[0], pts[-1]):
        d.ellipse([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill=WHITE)
    return img.resize((size, size), Image.LANCZOS)


for size, maskable, name in [
    (192, False, "icon-192.png"),
    (512, False, "icon-512.png"),
    (512, True, "icon-maskable-512.png"),
]:
    draw(size, maskable).save(f"public/icons/{name}", optimize=True)
    print("wrote", name)
