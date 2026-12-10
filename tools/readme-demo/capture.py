#!/usr/bin/env python3
"""常驻的窗口抓取助手：record.mjs 从标准输入逐行下发抓取请求，这里抓窗口画面、存 PNG，
并把指定坐标的像素值回给调用方当场核对。

直接调用 CoreGraphics，不用 screencapture 命令——那个命令行工具在部分系统状态下每次
调用要等约 50 秒，而系统接口本身只要几十毫秒。

请求（一行 JSON）：
  {"windowId": 220140, "file": "/tmp/f000.png", "probes": [[20, 20], [300, 600]]}
应答（一行 JSON）：
  {"width": 1120, "height": 680, "pixels": [[255, 69, 58, 255], [235, 240, 236, 255]]}
  {"error": "未取到窗口图像（窗口可能不在屏幕上）"}

画面含原生窗口框（红绿灯）与窗口自己的 alpha（圆角外透明），不含阴影。
依赖 Pillow（pip install Pillow）。
"""

import ctypes
import json
import sys
from ctypes import POINTER, Structure, c_double, c_long, c_size_t, c_ubyte, c_uint32, c_void_p

from PIL import Image

CORE_GRAPHICS = "/System/Library/Frameworks/CoreGraphics.framework/CoreGraphics"
CORE_FOUNDATION = "/System/Library/Frameworks/CoreFoundation.framework/CoreFoundation"


class CGRect(Structure):
    _fields_ = [("x", c_double), ("y", c_double), ("width", c_double), ("height", c_double)]


def bind(library, name, result, *arguments):
    function = getattr(library, name)
    function.restype = result
    function.argtypes = arguments
    return function


cg = ctypes.CDLL(CORE_GRAPHICS)
cf = ctypes.CDLL(CORE_FOUNDATION)
create_image = bind(cg, "CGWindowListCreateImage", c_void_p, CGRect, c_uint32, c_uint32, c_uint32)
image_width = bind(cg, "CGImageGetWidth", c_size_t, c_void_p)
image_height = bind(cg, "CGImageGetHeight", c_size_t, c_void_p)
image_stride = bind(cg, "CGImageGetBytesPerRow", c_size_t, c_void_p)
image_bitmap_info = bind(cg, "CGImageGetBitmapInfo", c_uint32, c_void_p)
image_provider = bind(cg, "CGImageGetDataProvider", c_void_p, c_void_p)
provider_copy_data = bind(cg, "CGDataProviderCopyData", c_void_p, c_void_p)
data_length = bind(cf, "CFDataGetLength", c_long, c_void_p)
data_bytes = bind(cf, "CFDataGetBytePtr", POINTER(c_ubyte), c_void_p)
release = bind(cf, "CFRelease", None, c_void_p)

# CGRectNull 表示不按屏幕区域裁剪；只取指定窗口、不含阴影、用屏幕原生分辨率
RECT_NULL = CGRect(float("inf"), float("inf"), 0, 0)
OPTION_INCLUDING_WINDOW = 1 << 3
OPTION_BEST_RESOLUTION = 1 << 3
OPTION_BOUNDS_IGNORE_FRAMING = 1 << 0
# 位图信息：低 5 位是 alpha 排布，第 12–13 位是字节序
ALPHA_PREMULTIPLIED_LAST = 1
ALPHA_PREMULTIPLIED_FIRST = 2
BYTE_ORDER_LITTLE = 2 << 12


def raw_mode(image):
    """按位图信息给出 Pillow 的原始像素排列名。"""
    info = image_bitmap_info(image)
    little = info & (3 << 12) == BYTE_ORDER_LITTLE
    alpha = info & 0x1F
    if alpha == ALPHA_PREMULTIPLIED_FIRST:
        return "BGRA" if little else "ARGB"
    if alpha == ALPHA_PREMULTIPLIED_LAST:
        return "ABGR" if little else "RGBA"
    raise RuntimeError(f"未处理的位图排布（alpha={alpha}），无法解码像素")


def capture(window_id):
    """抓一张窗口画面，返回直通 alpha 的 RGBA 图像。"""
    image = create_image(
        RECT_NULL,
        OPTION_INCLUDING_WINDOW,
        window_id,
        OPTION_BEST_RESOLUTION | OPTION_BOUNDS_IGNORE_FRAMING,
    )
    if not image:
        raise RuntimeError("未取到窗口图像（窗口可能不在屏幕上）")
    data = None
    try:
        size = (image_width(image), image_height(image))
        stride = image_stride(image)
        mode = raw_mode(image)
        data = provider_copy_data(image_provider(image))
        raw = ctypes.string_at(data_bytes(data), data_length(data))
    finally:
        if data:
            release(data)
        release(image)
    # 按真实字节排列解码成 RGBA。位图每行末尾有填充，Pillow 的步长参数对不齐，
    # 直接逐行截掉填充
    row_bytes = size[0] * 4
    rows = b"".join(raw[offset : offset + row_bytes] for offset in range(0, size[1] * stride, stride))
    straight = Image.frombuffer("RGBA", size, rows, "raw", mode, 0, 1)
    # CoreGraphics 给的是预乘 alpha：把同样的字节重新按预乘模式 RGBa 读入，再转 RGBA
    # 即还原成直通 alpha（圆角边缘才正确）
    premultiplied = Image.frombuffer("RGBa", size, straight.tobytes(), "raw", "RGBa", 0, 1)
    return premultiplied.convert("RGBA")


def main():
    for line in sys.stdin:
        request = json.loads(line)
        try:
            frame = capture(request["windowId"])
            frame.save(request["file"], compress_level=1)
            answer = {
                "width": frame.width,
                "height": frame.height,
                "pixels": [list(frame.getpixel(point)) for point in request.get("probes", [])],
            }
        except Exception as error:  # 单帧失败如实回报，由调用方决定是否中止
            answer = {"error": str(error)}
        sys.stdout.write(json.dumps(answer) + "\n")
        sys.stdout.flush()


if __name__ == "__main__":
    main()
