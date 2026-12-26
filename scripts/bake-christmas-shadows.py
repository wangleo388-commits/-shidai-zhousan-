"""一次性把柔和投影烘焙进 14 张圣诞水彩 WebP，去掉运行期 CSS drop-shadow 开销。"""
from pathlib import Path
from PIL import Image, ImageFilter

ASSETS = Path(__file__).resolve().parents[1] / "client" / "src" / "assets" / "christmas"

for path in sorted(ASSETS.glob("*.webp")):
    im = Image.open(path).convert("RGBA")
    # 放入稍大画布，给底部投影留空间
    canvas = Image.new("RGBA", (im.width, im.height), (0, 0, 0, 0))
    canvas.paste(im, (0, 0), im)

    alpha = canvas.getchannel("A")
    # 阴影层：alpha 偏移并高斯模糊
    shadow_alpha = alpha.filter(ImageFilter.GaussianBlur(radius=5))
    shadow_layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    dark = Image.new("RGBA", canvas.size, (20, 48, 32, 255))
    shifted_alpha = Image.new("L", canvas.size, 0)
    shifted_alpha.paste(shadow_alpha, (0, 5))
    dark.putalpha(shifted_alpha.point(lambda v: int(v * 0.26)))
    shadow_layer.alpha_composite(dark)
    shadow_layer.alpha_composite(canvas)

    # 裁剪回内容包围盒（留少量边距），保证原图视觉位置不偏移太多
    bbox = shadow_layer.getbbox()
    if bbox:
        pad = 8
        left = max(0, bbox[0] - pad)
        top = max(0, bbox[1] - pad)
        right = min(shadow_layer.width, bbox[2] + pad)
        bottom = min(shadow_layer.height, bbox[3] + pad)
        cropped = shadow_layer.crop((left, top, right, bottom))
        # 重新放回 256x256 居中画布（底部略偏下以保留投影空间）
        out = Image.new("RGBA", (256, 256), (0, 0, 0, 0))
        ox = (256 - cropped.width) // 2
        oy = max(0, (250 - cropped.height) // 2)
        out.paste(cropped, (ox, oy), cropped)
        shadow_layer = out

    shadow_layer.save(path, "WEBP", quality=88, method=6)
    print("baked", path.name)
