#!/usr/bin/env python3
"""把 record.mjs 抓到的窗口帧合成指针，组装成 README 演示 GIF，并对存盘的帧再核对一遍。

用法：python3 tools/readme-demo/assemble.py <语言帧目录> <输出.gif>
帧目录里有 record.mjs 写下的 meta.json 与 raw/fNNN.png；结果以 JSON 打印到标准输出，
核对不通过以非零状态退出（GIF 仍会写出，便于排查）。

核对依据（成片尺寸、关闭钮位置、演示站页面底色）由 record.mjs 写在 meta.json 里，这里
不另存一份。依赖 Pillow（pip install Pillow）。
"""

import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw

# 系统箭头指针的热点（cursor.png 左上角起 5,5 点）与点击环半径
HOTSPOT = 5
RING_RADIUS = 11
PAGE_BG_TOLERANCE = 12
TRANSPARENT_INDEX = 255
PALETTE_COLORS = 255


def ring_sprite():
    """点击环：4 倍采样绘制后缩回 1x，得到抗锯齿的圆环贴片。"""
    size = RING_RADIUS * 2 + 4
    scale = 4
    layer = Image.new("RGBA", (size * scale, size * scale), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    center = size * scale / 2
    box = [
        center - RING_RADIUS * scale,
        center - RING_RADIUS * scale,
        center + RING_RADIUS * scale,
        center + RING_RADIUS * scale,
    ]
    draw.ellipse(box, outline=(255, 255, 255, 178), width=4 * scale)
    draw.ellipse(box, outline=(20, 24, 28, 140), width=2 * scale)
    return layer.resize((size, size), Image.LANCZOS)


def composite(raw, entry, cursor, ring):
    """在窗口抓取帧上叠点击环与指针；指针热点对准记录的指针位置。"""
    frame = raw.convert("RGBA")
    x, y = round(entry["x"]), round(entry["y"])
    if entry.get("ring"):
        layer = Image.new("RGBA", frame.size, (0, 0, 0, 0))
        layer.paste(ring, (x - RING_RADIUS - 2, y - RING_RADIUS - 2), ring)
        frame = Image.alpha_composite(frame, layer)
    pointer = Image.new("RGBA", frame.size, (0, 0, 0, 0))
    pointer.paste(cursor, (x - HOTSPOT, y - HOTSPOT), cursor)
    return Image.alpha_composite(frame, pointer)


def build_palette(frames):
    """全部帧缩小后拼成一张采样图统一量化，得到一张全局调色板（留一个索引给透明）。"""
    width, height = frames[0].width // 2, frames[0].height // 2
    sample = Image.new("RGB", (width, height * len(frames)))
    for index, frame in enumerate(frames):
        thumb = frame.convert("RGB").resize((width, height), Image.BOX)
        sample.paste(thumb, (0, index * height))
    return sample.quantize(colors=PALETTE_COLORS, method=Image.Quantize.MEDIANCUT)


def to_indexed(frame, palette):
    """按全局调色板量化一帧；圆角以外的透明像素写入保留的透明索引。"""
    indexed = frame.convert("RGB").quantize(palette=palette, dither=Image.Dither.NONE)
    transparent = frame.getchannel("A").point(lambda alpha: 255 if alpha < 128 else 0)
    indexed.paste(TRANSPARENT_INDEX, mask=transparent)
    return indexed


def check_frames(raws, entries, meta):
    """对存盘的帧逐项核对：画面尺寸、窗口活动（关闭钮点亮）、带网页的帧网页层确实出了帧。

    返回「问题 → 帧数」，同类问题只记一条并附首个出现的位置。
    """
    canvas = tuple(meta["canvas"])
    close_button = tuple(meta["closeButton"])
    problems = {}
    for entry, raw in zip(entries, raws):
        label = f"第 {entry['index']} 帧（{entry['label']}）"
        found = []
        if raw.size != canvas:
            found.append(f"尺寸 {raw.width}x{raw.height}，应为 {canvas[0]}x{canvas[1]}")
        red = raw.getpixel(close_button)
        # 点亮时是柔和的红（红绿分量差大），未点亮是灰色
        if not (red[0] > 150 and red[0] - red[1] > 60):
            found.append(f"关闭钮未点亮 {red[:3]}，窗口不是活动窗口")
        if entry.get("pagePoint"):
            page_bg = entry.get("pageBg") or meta["pageBg"]
            color = raw.getpixel(tuple(entry["pagePoint"]))
            if any(
                abs(channel - target) > PAGE_BG_TOLERANCE
                for channel, target in zip(color[:3], page_bg)
            ):
                found.append(
                    f"网页区 {tuple(entry['pagePoint'])} 处颜色 {color[:3]}，"
                    "不是演示站底色，网页层没出帧"
                )
        for problem in found:
            count, first = problems.get(problem, (0, label))
            problems[problem] = (count + 1, first)
    return [f"{problem}（{count} 帧，首个出现在 {first}）" for problem, (count, first) in problems.items()]


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    frames_dir, output = Path(sys.argv[1]), Path(sys.argv[2])
    meta = json.loads((frames_dir / "meta.json").read_text(encoding="utf-8"))
    entries = meta["frames"]
    raws = [
        Image.open(frames_dir / "raw" / f"f{entry['index']:03d}.png").convert("RGBA")
        for entry in entries
    ]
    problems = check_frames(raws, entries, meta)

    cursor = Image.open(Path(__file__).with_name("cursor.png")).convert("RGBA")
    ring = ring_sprite()
    composited = [composite(raw, entry, cursor, ring) for raw, entry in zip(raws, entries)]
    palette = build_palette(composited)
    indexed = [to_indexed(frame, palette) for frame in composited]
    durations = [entry["duration"] for entry in entries]
    output.parent.mkdir(parents=True, exist_ok=True)
    indexed[0].save(
        output,
        save_all=True,
        append_images=indexed[1:],
        duration=durations,
        loop=0,
        disposal=1,
        transparency=TRANSPARENT_INDEX,
        optimize=False,
    )

    report = {
        "output": str(output),
        "frames": len(entries),
        "durationMs": sum(durations),
        "bytes": output.stat().st_size,
        "size": list(indexed[0].size),
        "problems": problems,
    }
    print(json.dumps(report, ensure_ascii=False))
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
