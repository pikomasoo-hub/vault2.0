#!/usr/bin/env python3
"""Generate the Android app icon and splash screen for YungAdz Vault.

Outputs (in ./assets, then used by @capacitor/assets):
  icon-only.png, icon-foreground.png, icon-background.png, splash.png

Needs Pillow:  python3 -m pip install pillow
"""
import os
from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets")
os.makedirs(OUT, exist_ok=True)

DARK = (12, 10, 9)
TEAL_LIGHT = (125, 227, 208)
TEAL = (45, 212, 191)
TEAL_DARK = (13, 148, 136)
KEY = (10, 26, 24)


def lerp(a, b, t):
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


def gradient(size, c1, c2):
    """Diagonal gradient image."""
    img = Image.new("RGB", (size, size))
    px = img.load()
    for y in range(size):
        for x in range(size):
            px[x, y] = lerp(c1, c2, (x + y) / (2 * size - 2))
    return img


def bezier(p0, p1, p2, p3, n=40):
    pts = []
    for i in range(n + 1):
        t = i / n
        mt = 1 - t
        x = mt**3 * p0[0] + 3 * mt**2 * t * p1[0] + 3 * mt * t**2 * p2[0] + t**3 * p3[0]
        y = mt**3 * p0[1] + 3 * mt**2 * t * p1[1] + 3 * mt * t**2 * p2[1] + t**3 * p3[1]
        pts.append((x, y))
    return pts


def shield_points(size, scale=1.0, cx=0.5, cy=0.5):
    """Return shield outline points in pixels, centred on (cx, cy)."""
    half = []
    half += bezier((0.50, 0.10), (0.60, 0.14), (0.76, 0.17), (0.88, 0.20))
    half += bezier((0.88, 0.20), (0.90, 0.34), (0.90, 0.44), (0.88, 0.54))
    half += bezier((0.88, 0.54), (0.86, 0.74), (0.68, 0.88), (0.50, 0.95))
    right = half
    left = [(1 - x, y) for (x, y) in reversed(half[:-1])]

    def tr(p):
        x = cx + (p[0] - 0.5) * scale
        y = cy + (p[1] - 0.52) * scale
        return (x * size, y * size)

    return [tr(p) for p in right + left]


def draw_shield(canvas, size, scale=0.66, cx=0.5, cy=0.5, glow=True):
    """Draw the teal shield with a keyhole on an RGBA canvas (supersampled)."""
    pts = shield_points(size, scale, cx, cy)
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).polygon(pts, fill=255)

    minx = min(p[0] for p in pts)
    maxx = max(p[0] for p in pts)
    miny = min(p[1] for p in pts)
    maxy = max(p[1] for p in pts)

    if glow:
        g = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        gd = ImageDraw.Draw(g)
        pad = (maxx - minx) * 0.22
        gd.ellipse((minx - pad, miny - pad, maxx + pad, maxy + pad), fill=(45, 212, 191, 95))
        g = g.filter(ImageFilter.GaussianBlur(size * 0.045))
        canvas.alpha_composite(g)

    grad = gradient(size, TEAL_LIGHT, TEAL_DARK).convert("RGBA")

    # Lighter left half + soft top highlight, like the web brand mark.
    hl = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    hd = ImageDraw.Draw(hl)
    cx_px, cy_px = cx * size, cy * size
    hd.polygon([(cx_px, miny), (minx, miny), (minx, maxy), (cx_px, maxy)], fill=(255, 255, 255, 34))
    hd.polygon(pts, outline=(190, 250, 238, 220))
    grad.alpha_composite(hl)

    layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    layer.paste(grad, (0, 0), mask)

    # Inner rim
    inner = shield_points(size, scale * 0.86, cx, cy + 0.004)
    rim = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(rim).polygon(inner, outline=(204, 251, 241, 180))
    ImageDraw.Draw(rim).line(inner + [inner[0]], fill=(204, 251, 241, 190), width=max(2, int(size * 0.006)))
    layer.alpha_composite(rim)

    # Keyhole
    k = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    kd = ImageDraw.Draw(k)
    kr = size * scale * 0.070
    ky = cy * size - size * scale * 0.055
    kd.ellipse((cx_px - kr, ky - kr, cx_px + kr, ky + kr), fill=KEY + (255,))
    kd.polygon([
        (cx_px - kr * 0.52, ky + kr * 0.55),
        (cx_px + kr * 0.52, ky + kr * 0.55),
        (cx_px + kr * 0.82, ky + kr * 2.15),
        (cx_px - kr * 0.82, ky + kr * 2.15),
    ], fill=KEY + (255,))
    layer.alpha_composite(k)
    canvas.alpha_composite(layer)


def make_icon_only():
    S = 2048
    canvas = Image.new("RGBA", (S, S), DARK + (255,))
    glow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse((S * 0.10, S * 0.10, S * 0.90, S * 0.90), fill=(45, 212, 191, 55))
    glow = glow.filter(ImageFilter.GaussianBlur(S * 0.12))
    canvas.alpha_composite(glow)
    draw_shield(canvas, S, scale=0.72)
    canvas.resize((1024, 1024), Image.LANCZOS).convert("RGB").save(
        os.path.join(OUT, "icon-only.png"), optimize=True)


def make_icon_foreground():
    S = 2048
    canvas = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    draw_shield(canvas, S, scale=0.62, glow=False)
    canvas.resize((1024, 1024), Image.LANCZOS).save(
        os.path.join(OUT, "icon-foreground.png"), optimize=True)


def make_icon_background():
    Image.new("RGB", (1024, 1024), DARK).save(
        os.path.join(OUT, "icon-background.png"), optimize=True)


def find_font(bold=False, size=120):
    names = (
        ["Poppins-Bold.ttf", "DejaVuSans-Bold.ttf", "LiberationSans-Bold.ttf", "NotoSans-Bold.ttf"]
        if bold else
        ["Poppins-Medium.ttf", "DejaVuSans.ttf", "LiberationSans-Regular.ttf", "NotoSans-Regular.ttf"]
    )
    roots = ["/usr/share/fonts", "/usr/local/share/fonts"]
    extra = os.environ.get("BRAND_FONT_DIR")
    if extra:
        roots = [extra] + roots
    for root in roots:
        for dirpath, _dirs, files in os.walk(root):
            for n in names:
                if n in files:
                    try:
                        return ImageFont.truetype(os.path.join(dirpath, n), size)
                    except Exception:
                        pass
    return ImageFont.load_default()


def make_splash():
    W = 2732
    spl = Image.new("RGBA", (W, W), DARK + (255,))
    glow = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse((W * 0.24, W * 0.20, W * 0.76, W * 0.64), fill=(45, 212, 191, 90))
    glow = glow.filter(ImageFilter.GaussianBlur(140))
    spl.alpha_composite(glow)

    # Rounded app tile
    size = 700
    tile = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    td = ImageDraw.Draw(tile)
    td.rounded_rectangle((0, 0, size - 1, size - 1), radius=150, fill=(18, 18, 19, 255))
    tile_mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(tile_mask).rounded_rectangle((0, 0, size - 1, size - 1), radius=150, fill=255)
    tile.putalpha(tile_mask)
    big = Image.new("RGBA", (2048, 2048), (0, 0, 0, 0))
    draw_shield(big, 2048, scale=0.74, glow=True)
    tile_art = big.resize((size, size), Image.LANCZOS)
    tile.alpha_composite(tile_art)

    # Soft shadow under the tile
    sh = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    tx, ty = (W - size) // 2, int(W * 0.245)
    ImageDraw.Draw(sh).rounded_rectangle((tx, ty + 24, tx + size, ty + size + 24), radius=150, fill=(0, 0, 0, 170))
    sh = sh.filter(ImageFilter.GaussianBlur(36))
    spl.alpha_composite(sh)
    spl.alpha_composite(tile, (tx, ty))

    draw = ImageDraw.Draw(spl)
    f1 = find_font(bold=True, size=168)
    f2 = find_font(bold=False, size=76)
    t1 = "YungAdz Vault"
    bb = draw.textbbox((0, 0), t1, font=f1)
    draw.text(((W - (bb[2] - bb[0])) / 2 - bb[0], int(W * 0.535)), t1, font=f1, fill=(250, 250, 249, 255))
    t2 = "Private file encryption"
    bb2 = draw.textbbox((0, 0), t2, font=f2)
    draw.text(((W - (bb2[2] - bb2[0])) / 2 - bb2[0], int(W * 0.60)), t2, font=f2, fill=TEAL + (255,))

    spl.convert("RGB").save(os.path.join(OUT, "splash.png"), optimize=True)


if __name__ == "__main__":
    make_icon_only()
    make_icon_foreground()
    make_icon_background()
    make_splash()
    for f in sorted(os.listdir(OUT)):
        print("wrote assets/" + f, os.path.getsize(os.path.join(OUT, f)), "bytes")
