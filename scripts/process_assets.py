"""Build or verify the Chapter 7 WebP manifest. Requires Pillow (pip install Pillow==12.2.0)."""

import argparse
from hashlib import sha256
import json
from math import ceil
from pathlib import Path
import tempfile

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps


ROLES = ("npc_boss", "npc_waiter", "npc_swordsman", "npc_guard")
FACES = ("neutral", "smile", "fear", "anger", "alert")
POSES = ("player_hero_draw", "npc_boss_cower", "npc_boss_testify", "npc_swordsman_guard", "npc_guard_inquire")
SPRITES = ("player_hero", *ROLES, "npc_civilian_scholar", "npc_civilian_merchant", "npc_civilian_woman")
PROPS = ("counter", "table", "brazier_lit", "brazier_fire", "brazier_extinguished", "rumor_board")
REQUIRED = {
    "bg_teahouse": "backgrounds/teahouse_night_ground",
    **{f"prop_{p}": f"props/prop_{p}" for p in PROPS},
    **{f"sprite_{s}": f"sprites/{s}" for s in (*SPRITES, *POSES)},
    **{f"portrait_{r}_{f}": f"portraits/{r}_{f}" for r in ROLES for f in FACES},
}
OPTIONAL = {"prop_well": "props/prop_well", "teahouse_eaves_overlay": "props/teahouse_eaves_overlay"}
CATALOG = REQUIRED | OPTIONAL
FOOT = (0.5, 0.94)


def remove_gray(image: Image.Image, overlay: bool) -> Image.Image:
    """Key only gray connected to the exterior (or the opening of an eaves overlay)."""
    if image.getchannel("A").getextrema()[0] < 255:
        return image
    rgb = image.convert("RGB")
    r, g, b = ImageChops.difference(rgb, Image.new("RGB", image.size, "#808080")).split()
    distance = ImageChops.lighter(r, ImageChops.lighter(g, b))
    mask = distance.point(lambda d: 255 if d <= 8 else 0)
    if overlay:
        seed = (image.width // 2, image.height // 2)
        if mask.getpixel(seed) != 255:
            raise ValueError("屋檐中心应为透明或中性灰")
        ImageDraw.floodfill(mask, seed, 128)
    else:
        mask = ImageOps.expand(mask, 1, fill=255)
        ImageDraw.floodfill(mask, (0, 0), 128)
        mask = ImageOps.crop(mask, 1)
    outside = mask.point(lambda v: 255 if v == 128 else 0)
    # Soften the one-pixel matte boundary without erasing gray inside the subject.
    edge = ImageChops.subtract(outside.filter(ImageFilter.MaxFilter(3)), outside)
    feather = distance.point(lambda d: max(0, 255 - max(0, d - 8) * 7))
    transparency = ImageChops.add(outside, ImageChops.multiply(edge, feather))
    image.putalpha(ImageOps.invert(transparency))
    return image


def read_anchor(path: Path, default: tuple[float, float]) -> tuple[float, float]:
    """Optional foo.meta.json holds the normalized ground point in the original PNG."""
    sidecar = path.with_suffix(".meta.json")
    if not sidecar.exists():
        return default
    values = json.loads(sidecar.read_text(encoding="utf-8"))["anchor"]
    if not isinstance(values, list) or len(values) != 2 or not all(
        type(v) in (float, int) and 0 <= v <= 1 for v in values
    ):
        raise ValueError(f"{sidecar} 的 anchor 应为归一化的 [x, y]")
    return tuple(values)


def sprite(image: Image.Image, path: Path, bounds: tuple[int, ...]) -> Image.Image:
    left, top, right, bottom = bounds
    x, y = read_anchor(path, ((left + right) / (2 * image.width), bottom / image.height))
    x, y = x * image.width, y * image.height
    # The *source canvas* determines scale. A crouch must stay shorter than a standing pose.
    scale = 118 / image.height
    half = ceil(max(x - left, right - x) * scale) + 2
    canvas = Image.new("RGBA", (2 * half, 128))
    cutout = image.crop(bounds).resize((max(1, round((right - left) * scale)),
                                        max(1, round((bottom - top) * scale))), Image.Resampling.LANCZOS)
    dx = round(half + (left - x) * scale)
    dy = round(128 * FOOT[1] + (top - y) * scale)
    if dy < 0 or dy + cutout.height > canvas.height:
        raise ValueError(f"{path} 脚底锚点会裁掉主体，请调整同名 .meta.json")
    canvas.paste(cutout, (dx, dy))
    return canvas


def convert(asset_id: str, path: Path, placeholder: bool) -> tuple[Image.Image, tuple | None]:
    overlay = asset_id == "teahouse_eaves_overlay"
    ground = asset_id == "bg_teahouse"
    is_sprite = asset_id.startswith("sprite_")
    expected = (2048, 1536) if ground or overlay else (768, 1024) if is_sprite else (1024, 1024)
    with Image.open(path, formats=["PNG"]) as src:
        if src.size != expected and (not placeholder or ground or overlay):
            raise ValueError(f"{path} 尺寸应为 {expected}，实际 {src.size}")
        image = src.convert("RGBA")
    if ground:
        return image, None
    if asset_id.startswith("portrait_"):
        return ImageOps.fit(image, (512, 512), method=Image.Resampling.LANCZOS), None
    image = remove_gray(image, overlay)
    bounds = image.getchannel("A").getbbox()
    if not bounds or image.getchannel("A").getextrema()[0] != 0:
        raise ValueError(f"{path} 需要透明背景和可见主体")
    if overlay:
        return image, None
    if is_sprite:
        return sprite(image, path, bounds), FOOT
    return image, read_anchor(path, FOOT)


def require_catalog(ids: set[str], placeholder: bool) -> None:
    if not ids:
        raise ValueError("目录中没有按第七章命名的素材")
    if ids - CATALOG.keys():
        raise ValueError(f"未知资源 ID {sorted(ids - CATALOG.keys())}")
    missing = REQUIRED.keys() - ids
    if missing and not placeholder:
        raise ValueError(f"缺少 {len(missing)} 张必需图 {'、'.join(sorted(missing))}")


def verify(folder: Path, placeholder: bool) -> int:
    manifest = json.loads((folder / "manifest.json").read_text(encoding="utf-8"))
    status = "placeholder" if placeholder else "production"
    if manifest["status"] != status:
        raise ValueError(f"应为 {status} 清单")
    entries = manifest["assets"]
    ids = {entry["id"] for entry in entries}
    require_catalog(ids, placeholder)
    if len(ids) != len(entries):
        raise ValueError("清单 ID 重复")
    digests = {}
    brazier = None
    for entry in entries:
        key = entry["id"]
        filename = CATALOG[key] + ".webp"
        if entry["url"] != "/assets/" + filename or entry["category"] != filename.split("/")[0]:
            raise ValueError(f"{key} 路径或分类不符")
        with Image.open(folder / filename, formats=["WEBP"]) as file:
            image = file.convert("RGBA")
        if image.size != (entry["width"], entry["height"]):
            raise ValueError(f"{key} 实际尺寸与清单不符")
        if key in ("bg_teahouse", "teahouse_eaves_overlay") and image.size != (2048, 1536):
            raise ValueError(f"{key} 画布应为 2048 × 1536")
        if key.startswith("portrait_") and image.size != (512, 512):
            raise ValueError(f"{key} 立绘应为 512 × 512")
        if key.startswith("sprite_") and (image.height != 128 or entry["anchor"] != list(FOOT)):
            raise ValueError(f"{key} 小人高度或脚底锚点不符")
        if key.startswith("prop_"):
            anchor = entry["anchor"]
            if len(anchor) != 2 or not all(type(v) in (int, float) and 0 <= v <= 1 for v in anchor):
                raise ValueError(f"{key} 锚点无效")
            if key.startswith("prop_brazier_"):
                if brazier and anchor != brazier:
                    raise ValueError("火盆三态应共用锚点")
                brazier = anchor
        lo, hi = image.getchannel("A").getextrema()
        if hi == 0 or (lo != 0 and key.startswith(("sprite_", "prop_", "teahouse_eaves_"))):
            raise ValueError(f"{key} 主体或背景透明度不符")
        digest = sha256(image.tobytes()).digest()
        if digest in digests and not placeholder:
            raise ValueError(f"{key} 与 {digests[digest]} 使用了相同画面")
        digests[digest] = key
    return len(ids & REQUIRED.keys())


def build(source: Path, output: Path, placeholder: bool) -> int:
    files = {key: source / (name + ".png") for key, name in CATALOG.items()}
    available = {key for key, path in files.items() if path.is_file()}
    require_catalog(available, placeholder)
    output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output) as tmp:
        stage = Path(tmp)
        entries = []
        for key in sorted(available):
            image, anchor = convert(key, files[key], placeholder)
            filename = CATALOG[key] + ".webp"
            target = stage / filename
            target.parent.mkdir(exist_ok=True)
            image.save(target, "WEBP", quality=92, method=5)
            entry = dict(id=key, category=filename.split("/")[0], url="/assets/" + filename,
                         width=image.width, height=image.height)
            if anchor:
                entry["anchor"] = anchor
            entries.append(entry)
        manifest = {"status": "placeholder" if placeholder else "production", "assets": entries}
        (stage / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
        count = verify(stage, placeholder)
        # Publish only after the whole candidate set has been decoded and checked.
        for entry in entries:
            path = CATALOG[entry["id"]] + ".webp"
            (output / path).parent.mkdir(exist_ok=True)
            (stage / path).replace(output / path)
        (stage / "manifest.json").replace(output / "manifest.json")
    return count


def main():
    parser = argparse.ArgumentParser(description="处理或核验《雨夜清风茶馆》正式分层素材")
    parser.add_argument("--input", type=Path, default=Path("raw_assets"))
    parser.add_argument("--output", type=Path, default=Path("frontend/public/assets"))
    parser.add_argument("--check", action="store_true", help="仅读取并校验已经生成的清单和 WebP")
    parser.add_argument("--placeholder", action="store_true", help="占位输入可缺图，必须指定独立的输出目录")
    args = parser.parse_args()
    if args.placeholder and args.output.resolve() == Path("frontend/public/assets").resolve():
        parser.error("占位图请指定单独的 --output")
    try:
        count = (verify(args.output, args.placeholder) if args.check
                 else build(args.input, args.output, args.placeholder))
    except (OSError, KeyError, ValueError, TypeError) as exc:
        parser.error(str(exc))
    print(f"{'占位' if args.placeholder else '正式'}清单通过文件校验，覆盖 {count}/{len(REQUIRED)} 个必需 ID。")


if __name__ == "__main__":
    main()
