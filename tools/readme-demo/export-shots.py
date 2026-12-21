#!/usr/bin/env python3
"""从 record.mjs 保留的录制帧导出官网静态截图（site/public/assets/demo/）。

用法：python3 tools/readme-demo/export-shots.py <帧根目录> <官网assets目录> <README assets目录>

按帧标签挑帧：Admin 已登录帧 → admin-session；打开网址未登录帧 → signin-session；
末尾切到 Reviewer 的帧 → reviewer-session 与 hero-preview（官网首页用，内容与
reviewer-session 相同）。合成指针后存 RGBA PNG（1120x680，圆角外透明，与旧图同格式），
再用 Pillow 转 webp（动图由 README 的 GIF 转出），并把 README 目录的三语 GIF 同步成
官网的 session-switching.*。

依赖 Pillow（PATH 上的 python3 需装 Pillow）。结果核对通过才写文件。
"""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from assemble import composite, ring_sprite  # noqa: E402
from PIL import Image  # noqa: E402

LANGS = ("zh-CN", "zh-TW", "en-US")
# 帧 → 官网截图文件名的映射（值相同键不同的两份 = 同一帧导出两个文件）
LABEL_FILES = {
    "Admin 会话已登录": ["admin-session"],
    "新会话打开同一网址，尚未登录": ["signin-session"],
    "切到 Reviewer 会话": ["reviewer-session", "hero-preview"],
}

def export_lang(lang_dir, site_dir, github_dir):
    """导出一种语言的四张静态截图，返回写出的文件路径列表。"""
    meta = json.loads((lang_dir / "meta.json").read_text(encoding="utf-8"))
    entries = meta["frames"]
    cursor = Image.open(Path(__file__).with_name("cursor.png")).convert("RGBA")
    ring = ring_sprite()
    written = []
    for label, names in LABEL_FILES.items():
        matches = [entry for entry in entries if entry["label"] == label]
        if len(matches) != 1:
            raise SystemExit(f"[{lang_dir.name}] 标签「{label}」找到 {len(matches)} 帧，应为 1 帧")
        entry = matches[0]
        raw = Image.open(lang_dir / "raw" / f"f{entry['index']:03d}.png").convert("RGBA")
        shot = composite(raw, entry, cursor, ring)
        for name in names:
            out = site_dir / f"{name}.{lang_dir.name}.png"
            shot.save(out)
            written.append(out)
    return written


def to_webp(png_path):
    """PNG 转 webp（有损，画质 88），返回 webp 路径。"""
    webp_path = png_path.with_suffix(".webp")
    Image.open(png_path).convert("RGBA").save(webp_path, "WEBP", quality=88, method=6)
    return webp_path


def sync_gifs(site_dir, github_dir):
    """README 目录的三语 GIF 同步到官网 assets（同名 gif 与 webp 各一份）。"""
    names = {
        "zh-CN": "session-switching.gif",
        "zh-TW": "session-switching.zh-TW.gif",
        "en-US": "session-switching.en-US.gif",
    }
    written = []
    for lang, name in names.items():
        gif = github_dir / name
        if not gif.exists():
            raise SystemExit(f"缺 README GIF：{gif}")
        site_gif = site_dir / f"session-switching.{lang}.gif"
        site_gif.write_bytes(gif.read_bytes())
        webp = site_dir / f"session-switching.{lang}.webp"
        source = Image.open(gif)
        frames = []
        for index in range(getattr(source, "n_frames", 1)):
            source.seek(index)
            frames.append(source.convert("RGBA"))
        frames[0].save(
            webp,
            "WEBP",
            save_all=True,
            append_images=frames[1:],
            quality=80,
            method=6,
            loop=0,
        )
        written += [site_gif, webp]
    return written


def main():
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    frames_root, site_dir, github_dir = (Path(arg) for arg in sys.argv[1:])
    written = []
    for lang in LANGS:
        lang_dir = frames_root / lang
        if not (lang_dir / "meta.json").exists():
            raise SystemExit(f"缺 meta.json：{lang_dir}")
        written += export_lang(lang_dir, site_dir, github_dir)
    written += sync_gifs(site_dir, github_dir)
    for png in [p for p in written if p.suffix == ".png"]:
        written.append(to_webp(png))
    print(f"已写出 {len(written)} 个文件：")
    for path in written:
        print(f"  {path}")


if __name__ == "__main__":
    main()
