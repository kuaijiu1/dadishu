#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
把打地鼠原型的 6 个界面导出成 SVG，用于导入 Figma 重建。

设计基准：390 x 844 画板，9:16 舞台（390 x 693.3）垂直居中。
所有尺寸由项目真实 WXSS 的 vw 值换算：1vw = 3.9px。

导入 Figma 后：
  - <text> 保留为文本层（字体 PingFang SC，缺失时回退）
  - <g id="..."> 保留为分组名
  - <rect id="..."> 保留为矩形层名
  - 背景图位置留了占位矩形，需在 Figma 里替换为真实图片
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _bg_b64 import BG  # noqa: E402

W, H = 390, 844
STAGE_W, STAGE_H = 390.0, 693.3
STAGE_Y = (H - STAGE_H) / 2          # 75.35
PX = 3.9                              # 1vw

FONT = "PingFang SC, Hiragino Sans GB, Microsoft YaHei, sans-serif"

# ---------- 颜色令牌（取自 app.wxss） ----------
C = {
    "text1":  "#5B3517",
    "text2":  "#8A5F32",
    "onDark": "#FFFDF2",
    "woodL":  "#E7BE8A",
    "woodM":  "#D3A169",
    "woodD":  "#B98649",
    "woodLn": "#6E4420",
    "creamL": "#FFF8E8",
    "creamM": "#F7E6C6",
    "creamD": "#EBD3AA",
    "greenL": "#A8D84F",
    "greenM": "#74B22C",
    "greenD": "#4E7D1B",
    "greenLn":"#2C6A14",
    "goldL":  "#FFE07A",
    "goldM":  "#F5B41E",
    "goldD":  "#C1810A",
    "berry":  "#E2553F",
    "fur":    "#B2743F",
    "furLn":  "#5C3318",
    "goldFur":"#FFD24A",
    "goldLn": "#8A5206",
    "bombFur":"#6B645C",
    "bombLn": "#1E1A18",
    "sky":    "#8FD3F4",
    "grass":  "#A8D84F",
    "shadow": "rgba(30,18,6,.38)",
}

# ---------- 字号（vw -> px） ----------
FS = {
    "score":  9.6 * PX,   # 37.4
    "h1":     7.6 * PX,   # 29.6
    "h1b":    7.2 * PX,   # 28.1
    "btn":    5.4 * PX,   # 21.1
    "card":   4.4 * PX,   # 17.2
    "hud":    3.7 * PX,   # 14.4
    "label":  3.4 * PX,   # 13.3
    "label2": 3.1 * PX,   # 12.1
    "note":   2.9 * PX,   # 11.3
    "chip":   2.25 * PX,  # 8.8
}


def x_of(pct):
    return pct / 100.0 * STAGE_W


def y_of(pct):
    return STAGE_Y + pct / 100.0 * STAGE_H


def esc(s):
    return (s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;"))


def text(x, y, s, size, color, weight=900, anchor="middle", ls=0.0, lid=None):
    """y 为文字视觉中心，内部折算 baseline 偏移"""
    base = y + size * 0.355
    idattr = ' id="%s"' % lid if lid else ""
    lsattr = ' letter-spacing="%.2f"' % ls if ls else ""
    return ('<text%s x="%.1f" y="%.1f" font-family="%s" font-size="%.1f" '
            'font-weight="%d" fill="%s" text-anchor="%s"%s>%s</text>'
            % (idattr, x, base, FONT, size, weight, color, anchor, lsattr, esc(s)))


def rect(x, y, w, h, fill="none", r=0, lid=None, stroke=None, sw=0, op=None, dash=None):
    parts = ['<rect']
    if lid:
        parts.append(' id="%s"' % lid)
    parts.append(' x="%.1f" y="%.1f" width="%.1f" height="%.1f"' % (x, y, w, h))
    if r:
        parts.append(' rx="%.1f"' % r)
    parts.append(' fill="%s"' % fill)
    if stroke:
        parts.append(' stroke="%s" stroke-width="%.2f"' % (stroke, sw))
    if dash:
        parts.append(' stroke-dasharray="%s"' % dash)
    if op is not None:
        parts.append(' opacity="%.2f"' % op)
    parts.append('/>')
    return "".join(parts)


def circle(cx, cy, r, fill, lid=None, stroke=None, sw=0):
    parts = ['<circle']
    if lid:
        parts.append(' id="%s"' % lid)
    parts.append(' cx="%.1f" cy="%.1f" r="%.1f" fill="%s"' % (cx, cy, r, fill))
    if stroke:
        parts.append(' stroke="%s" stroke-width="%.2f"' % (stroke, sw))
    parts.append('/>')
    return "".join(parts)


def ellipse(cx, cy, rx, ry, fill, lid=None, stroke=None, sw=0):
    parts = ['<ellipse']
    if lid:
        parts.append(' id="%s"' % lid)
    parts.append(' cx="%.1f" cy="%.1f" rx="%.1f" ry="%.1f" fill="%s"' % (cx, cy, rx, ry, fill))
    if stroke:
        parts.append(' stroke="%s" stroke-width="%.2f"' % (stroke, sw))
    parts.append('/>')
    return "".join(parts)


DEFS = """<defs>
  <linearGradient id="g-wood" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="%s"/><stop offset=".46" stop-color="%s"/><stop offset="1" stop-color="%s"/>
  </linearGradient>
  <linearGradient id="g-cream" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="%s"/><stop offset=".58" stop-color="%s"/><stop offset="1" stop-color="%s"/>
  </linearGradient>
  <linearGradient id="g-green" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="%s"/><stop offset=".55" stop-color="%s"/><stop offset="1" stop-color="%s"/>
  </linearGradient>
  <linearGradient id="g-gold" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="%s"/><stop offset=".5" stop-color="%s"/><stop offset="1" stop-color="%s"/>
  </linearGradient>
  <linearGradient id="g-skygrass" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s"/>
  </linearGradient>
</defs>""" % (C["woodL"], C["woodM"], C["woodD"],
              C["creamL"], C["creamM"], C["creamD"],
              C["greenL"], C["greenM"], C["greenD"],
              C["goldL"], C["goldM"], C["goldD"],
              C["sky"], C["grass"])


def canvas(body, title):
    return ('<?xml version="1.0" encoding="UTF-8"?>\n'
            '<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" '
            'viewBox="0 0 %d %d">\n<title>%s</title>\n%s\n%s\n</svg>\n'
            % (W, H, W, H, esc(title), DEFS, body))


def frame(inner, name, bg="game-bg.jpg"):
    """外框：设备留边 + 舞台背景图（已内嵌，导入即可见）"""
    out = []
    out.append(rect(0, 0, W, H, "url(#g-skygrass)", lid="device"))
    out.append('<image id="bg-%s" x="0" y="%.1f" width="%.1f" height="%.1f" '
               'preserveAspectRatio="xMidYMid slice" href="data:image/jpeg;base64,%s"/>'
               % (bg.replace(".jpg", "").replace("-bg", ""), STAGE_Y, STAGE_W, STAGE_H, BG[bg]))
    out.append(rect(0, STAGE_Y, STAGE_W, STAGE_H, "none", lid="stage"))
    out.append(inner)
    return '<g id="%s">\n%s\n</g>' % (name, "\n".join(out))


def dark_overlay():
    return rect(0, 0, W, H, "#140C04", lid="overlay", op=0.55)


def wood_panel(px, py, pw, ph, lid="panel"):
    """木牌外壳 + 内嵌奶白牌面"""
    g = []
    g.append(rect(px, py, pw, ph, "url(#g-wood)", r=16.4, lid=lid,
                  stroke=C["woodLn"], sw=2.7))
    iw, ih = pw - 39, ph - 44.2
    g.append(rect(px + 19.5, py + 21, iw, ih, "url(#g-cream)", r=10.9, lid=lid + "-plate"))
    return "\n".join(g)


def solid_btn(x, y, w, h, label, kind="green", lid="btn"):
    fill = "url(#g-green)" if kind == "green" else "url(#g-cream)"
    ln = C["greenLn"] if kind == "green" else "#8B5A2B"
    txt = "#3F6D14" if kind == "green" else C["text1"]
    return "\n".join([
        rect(x, y, w, h, fill, r=13.3, lid=lid, stroke=ln, sw=2),
        text(x + w / 2, y + h / 2, label, FS["btn"], txt, 900, "middle", 4.2),
    ])


# =====================================================================
# 01 首页
# =====================================================================
def page_home():
    g = []
    # 标题（牌面由背景图提供，这里只放文字层）
    g.append(text(STAGE_W / 2, y_of(15.75), "欢乐打地鼠", FS["h1"], C["text1"], 900, "middle", 5.9, "title"))

    # 三张难度卡热区 + 标签
    cards = [("easy", "简单", 4.65), ("normal", "普通", 35.7), ("hard", "困难", 66.3)]
    card_w = STAGE_W * 0.286
    card_h = 36.3 * PX
    card_top = y_of(59.6)
    for key, label, left in cards:
        cx = x_of(left)
        g.append('<g id="card-%s">' % key)
        g.append(rect(cx, card_top, card_w, card_h, "none", r=16.4, lid="hit"))
        g.append(rect(cx, card_top, card_w, card_h, C["goldL"], r=16.4, lid="glow",
                      stroke=C["goldM"], sw=2, op=0.0))
        g.append(text(cx + card_w / 2, card_top + card_h * 0.755, label, FS["card"], C["text1"], 900, "middle", 2.4, "label"))
        g.append('</g>')

    # 开始按钮 + 声音热区
    g.append(solid_btn(x_of(26), y_of(84), STAGE_W * 0.48, 48.5, "开始游戏", "green", "btn-start"))
    g.append(rect(x_of(76), y_of(84), STAGE_W * 0.18, 90.4, "none", r=20, lid="hit-sound"))
    return g


# =====================================================================
# 03 游戏页
# =====================================================================
HOLE_POS = [
    (22.36, 41.09), (48.75, 38.44), (80.14, 41.33),
    (18.19, 53.98), (51.39, 54.92), (82.64, 54.30),
    (19.44, 68.98), (50.97, 69.06), (83.47, 69.06),
]


def mole(cx, cy, kind):
    """简化矢量地鼠：3 类型 × 基础坐姿，导入 Figma 后可继续细化"""
    fur, ln = {
        "normal": (C["fur"], C["furLn"]),
        "gold":   (C["goldFur"], C["goldLn"]),
        "bomb":   (C["bombFur"], C["bombLn"]),
    }[kind]
    mw, mh = 18.6 * PX, 17.3 * PX          # 72.5 x 67.5
    x0, y0 = cx - mw / 2, cy - mh + 6
    g = ['<g id="mole-%s">' % kind]
    # 耳
    g.append(circle(x0 + mw * 0.16, y0 + mh * 0.16, mw * 0.15, fur, "ear-l", ln, 1.6))
    g.append(circle(x0 + mw * 0.84, y0 + mh * 0.16, mw * 0.15, fur, "ear-r", ln, 1.6))
    g.append(circle(x0 + mw * 0.16, y0 + mh * 0.16, mw * 0.08, "#E58E8C"))
    g.append(circle(x0 + mw * 0.84, y0 + mh * 0.16, mw * 0.08, "#E58E8C"))
    # 头
    g.append(ellipse(x0 + mw / 2, y0 + mh * 0.55, mw / 2, mh * 0.45, fur, "body", ln, 2))
    # 口鼻区
    g.append(ellipse(x0 + mw / 2, y0 + mh * 0.72, mw * 0.36, mh * 0.24, "#F9E3C4" if kind != "bomb" else "#C79A76"))
    # 眼
    eye_y = y0 + mh * 0.42
    g.append(circle(x0 + mw * 0.34, eye_y, mw * 0.095, "#452510", "eye-l"))
    g.append(circle(x0 + mw * 0.66, eye_y, mw * 0.095, "#452510", "eye-r"))
    g.append(circle(x0 + mw * 0.32, eye_y - mw * 0.03, mw * 0.032, "#FFFFFF"))
    g.append(circle(x0 + mw * 0.64, eye_y - mw * 0.03, mw * 0.032, "#FFFFFF"))
    # 鼻 + 嘴
    g.append(ellipse(x0 + mw / 2, y0 + mh * 0.62, mw * 0.08, mh * 0.05, "#E2868C", "nose"))
    g.append(ellipse(x0 + mw / 2, y0 + mh * 0.78, mw * 0.12, mh * 0.08, "#8E2E3A", "mouth"))
    # 类型配件
    if kind == "normal":
        g.append(rect(x0 + mw * 0.24, y0 - mh * 0.14, mw * 0.52, mh * 0.2,
                      "url(#g-green)", r=8, lid="cap", stroke=C["greenLn"], sw=1.6))
    elif kind == "gold":
        g.append(rect(x0 + mw * 0.09, y0 + mh * 0.3, mw * 0.82, mh * 0.16,
                      "#1A1511", r=6, lid="mask"))
        g.append(text(x0 + mw * 0.98, y0 - mh * 0.02, "★", 15, C["goldL"], 900, "middle", lid="star"))
    else:
        g.append(rect(x0 + mw * 0.12, y0 - mh * 0.02, mw * 0.76, mh * 0.15,
                      "#322D28", r=6, lid="bandana"))
        g.append(circle(x0 + mw * 0.5, y0 - mh * 0.18, mw * 0.16, "#3E3E3E", "shell", "#0A0A0A", 1.6))
        g.append(circle(x0 + mw * 0.62, y0 - mh * 0.26, mw * 0.05, "#FFD54F", "fuse-spark"))
    g.append('</g>')
    return "\n".join(g)


def page_game(with_overlay=None):
    g = []
    # 返回
    back_cy = y_of(3.6) + 23.4
    g.append(circle(x_of(3) + 23.4, back_cy, 23.4, "url(#g-wood)", "btn-back", C["woodLn"], 2.4))
    g.append(text(x_of(3) + 23.4, back_cy, "\u2039", 22, C["text1"], 900, "middle", lid="back-icon"))

    # 主状态栏三槽
    hud = [("score", 18.19, 15.84, "130"), ("time", 43.89, 17.22, "38"), ("lives", 73.19, 15.56, "3")]
    for key, left, w, val in hud:
        g.append('<g id="hud-%s">' % key)
        g.append(rect(x_of(left), y_of(8.44), x_of(w), 17.9, "none", r=6, lid="slot"))
        g.append(text(x_of(left) + x_of(w) / 2, y_of(8.44) + 9, val, FS["hud"], C["text1"], 900, "middle", lid="value"))
        g.append('</g>')

    # 副状态栏：连击 + 进度
    g.append('<g id="sub-combo">')
    g.append(text(x_of(29.5) + x_of(12) / 2, y_of(16.35), "5 连击", FS["label2"], C["text1"], 900, "middle", lid="value"))
    g.append('</g>')
    g.append('<g id="sub-level">')
    g.append(rect(x_of(50.8), y_of(16.1), x_of(25), 7, C["creamD"], r=3.5, lid="track"))
    g.append(rect(x_of(50.8), y_of(16.1), x_of(25) * 0.5, 7, "url(#g-green)", r=3.5, lid="fill"))
    g.append('</g>')
    # 关卡木签
    g.append('<g id="level-chip">')
    chip_w, chip_h = 46, 15
    chip_x = x_of(50.8) + (x_of(25) - chip_w) / 2
    g.append(rect(chip_x, y_of(16.1) - 4, chip_w, chip_h, "url(#g-cream)", r=6.2, lid="bg",
                  stroke=C["woodLn"], sw=1.1))
    g.append(text(chip_x + chip_w / 2, y_of(16.1) + 3.5, "第 2 关", FS["chip"], C["text1"], 900, "middle", lid="label"))
    g.append('</g>')

    # 九洞 + 三只地鼠
    moles = {0: "normal", 4: "gold", 8: "bomb"}
    for i, (hx, hy) in enumerate(HOLE_POS):
        cx, cy = x_of(hx), y_of(hy)
        g.append('<g id="hole-%d">' % (i + 1))
        g.append(rect(cx - 39, cy - 45, 78, 90.1, "none", r=16, lid="hit"))
        if i in moles:
            g.append(mole(cx, cy, moles[i]))
        g.append('</g>')

    # 工具栏
    g.append('<g id="toolbar">')
    for i, name in enumerate(["lightning", "hammer", "shield"]):
        tx = 30 + i * 122
        g.append(rect(tx, y_of(81.5), 86, 86, "none", r=16, lid="hit-" + name))
    g.append('</g>')

    if with_overlay:
        g.append(dark_overlay())
        g.append(with_overlay())
    return g


# =====================================================================
# 02 难度说明 / 04 暂停 / 06 声音设置（弹层）
# =====================================================================
def overlay_tip():
    g = []
    pw, ph = 288.6, 236
    px, py = (W - pw) / 2, (H - ph) / 2
    g.append(wood_panel(px, py, pw, ph, "tip-panel"))
    g.append(text(W / 2, py + 34, "难度说明", FS["h1b"], C["text1"], 900, "middle", 5.0, "title"))
    g.append(text(W / 2, py + 92, "当心炸弹捣蛋鬼", FS["label"], C["text2"], 700, "middle", lid="line-1"))
    g.append(text(W / 2, py + 118, "敲到会扣 20 分并减 1 条命", FS["note"], C["text2"], 400, "middle", lid="line-2"))
    g.append('<g id="actions">')
    g.append(solid_btn(px + 19.5, py + ph - 66, pw - 39, 45, "开始吧", "green", "btn-ok"))
    g.append('</g>')
    return g


def overlay_pause():
    g = []
    pw, ph = 265.2, 252
    px, py = (W - pw) / 2, (H - ph) / 2
    g.append(wood_panel(px, py, pw, ph, "pause-panel"))
    g.append(text(W / 2, py + 36, "游戏暂停", FS["h1b"], C["text1"], 900, "middle", 5.0, "title"))
    g.append(text(W / 2, py + 88, "已获得 130 分", FS["label"], C["text1"], 900, "middle", lid="score-line"))
    g.append(text(W / 2, py + 110, "点击空白处也可继续", FS["note"], C["text2"], 400, "middle", lid="hint"))
    g.append('<g id="actions">')
    g.append(solid_btn(px + 19.5, py + 128, pw - 39, 45, "继续游戏", "green", "btn-resume"))
    g.append(solid_btn(px + 19.5, py + 185, pw - 39, 45, "退出游戏", "cream", "btn-quit"))
    g.append('</g>')
    return g


def overlay_sound():
    g = []
    pw, ph = 288.6, 372
    px, py = (W - pw) / 2, (H - ph) / 2
    g.append(wood_panel(px, py, pw, ph, "sound-panel"))
    g.append(text(W / 2, py + 36, "声音", FS["h1b"], C["text1"], 900, "middle", 5.0, "title"))

    row_x = px + 19.5
    row_w = pw - 39
    rows = [("row-bgm", "背景音乐"), ("row-sfx", "击中音效")]
    for i, (rid, label) in enumerate(rows):
        ry = py + 80 + i * 40
        g.append('<g id="%s">' % rid)
        g.append(text(row_x + 8, ry + 14, label, FS["label2"], C["text2"], 700, "start", 1.8, "label"))
        # 开关
        sx = row_x + row_w - 62
        g.append(rect(sx, ry + 1, 62, 31, "url(#g-green)", r=15.5, lid="switch"))
        g.append(circle(sx + 46, ry + 16.5, 12.5, "#FFFDF4", "knob"))
        g.append('</g>')

    # 音量行
    g.append('<g id="row-volume">')
    vy = py + 162
    g.append(text(row_x + 8, vy + 10, "音量", FS["label2"], C["text2"], 700, "start", 1.8, "label"))
    g.append(text(row_x + row_w - 8, vy + 10, "60%", FS["note"], C["text1"], 900, "end", lid="value"))
    # 步进按钮 - / +
    by = vy + 30
    g.append(rect(row_x + 4, by, 39, 39, "url(#g-cream)", r=19.5, lid="btn-down", stroke="#8B5A2B", sw=1.6))
    g.append(text(row_x + 23.5, by + 19.5, "−", 18, C["text1"], 900, "middle"))
    g.append(rect(row_x + row_w - 43, by, 39, 39, "url(#g-cream)", r=19.5, lid="btn-up", stroke="#8B5A2B", sw=1.6))
    g.append(text(row_x + row_w - 23.5, by + 19.5, "+", 18, C["text1"], 900, "middle"))
    # 滑杆
    tx0 = row_x + 55
    tx1 = row_x + row_w - 55
    g.append(rect(tx0, by + 16, tx1 - tx0, 7, C["creamD"], r=3.5, lid="track"))
    g.append(rect(tx0, by + 16, (tx1 - tx0) * 0.6, 7, "url(#g-green)", r=3.5, lid="fill"))
    g.append(circle(tx0 + (tx1 - tx0) * 0.6, by + 19.5, 10.5, "#FFFDF4", "knob", "#C09A6A", 1.4))
    g.append('</g>')

    g.append('<g id="actions">')
    g.append(solid_btn(row_x, py + 250, row_w, 45, "暂停播放", "cream", "btn-play"))
    g.append(solid_btn(row_x, py + 307, row_w, 45, "完成", "green", "btn-done"))
    g.append('</g>')
    return g


# =====================================================================
# 05 结算页
# =====================================================================
def page_result():
    g = []
    g.append(text(STAGE_W / 2, y_of(15.4), "游戏结束", FS["h1b"], C["text1"], 900, "middle", 5.6, "title"))
    g.append(text(STAGE_W / 2, y_of(42.95), "本局得分", FS["label"], C["text2"], 900, "middle", 3.4, "score-label"))
    g.append(text(STAGE_W / 2, y_of(48.9), "260", FS["score"], C["text1"], 900, "middle", 2.2, "score-value"))
    g.append(text(STAGE_W / 2, y_of(55.65), "新纪录", FS["label"], C["berry"], 900, "middle", 4.4, "ribbon-text"))

    # 成绩卡双列
    for lid, left, label, val in [("stat-best", 25.3, "最高分", "480"),
                                  ("stat-combo", 66.7, "连击", "12")]:
        g.append('<g id="%s">' % lid)
        g.append(text(x_of(left) + x_of(17.4) / 2, y_of(63.35), label, FS["label2"], C["text2"], 700, "middle", lid="label"))
        g.append(text(x_of(left) + x_of(17.4) / 2, y_of(66.05), val, FS["card"], C["text1"], 900, "middle", lid="value"))
        g.append('</g>')

    # 木签
    tag_w, tag_h = 110, 20
    g.append(rect(STAGE_W / 2 - tag_w / 2, y_of(70.1), tag_w, tag_h, "url(#g-cream)", r=10, lid="tag-extra", stroke=C["woodLn"], sw=1.2))
    g.append(text(STAGE_W / 2, y_of(70.1) + tag_h / 2, "普通 · 60 秒", FS["chip"], C["text1"], 900, "middle"))

    g.append(solid_btn(x_of(26), y_of(74.2), STAGE_W * 0.48, 44.4, "再来一局", "green", "btn-again"))
    g.append(solid_btn(x_of(26), y_of(84.2), STAGE_W * 0.48, 41.6, "返回首页", "cream", "btn-home"))
    return g


# =====================================================================
# 输出
# =====================================================================
def build():
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "design")
    out = os.path.normpath(out)
    os.makedirs(out, exist_ok=True)

    files = {
        "01-首页.svg": canvas(frame("\n".join(page_home()), "01-home", "home-bg.jpg"), "打地鼠 01 首页"),
        "02-难度说明.svg": canvas(frame(dark_overlay() + "\n" + "\n".join(overlay_tip()), "02-tip"), "打地鼠 02 难度说明"),
        "03-游戏页.svg": canvas(frame("\n".join(page_game()), "03-game"), "打地鼠 03 游戏页"),
        "04-暂停.svg": canvas(frame("\n".join(page_game()) + "\n" + dark_overlay() + "\n" + "\n".join(overlay_pause()), "04-pause"), "打地鼠 04 暂停"),
        "05-结算页.svg": canvas(frame("\n".join(page_result()), "05-result", "result-bg.jpg"), "打地鼠 05 结算页"),
        "06-声音设置.svg": canvas(frame("\n".join(page_game()) + "\n" + dark_overlay() + "\n" + "\n".join(overlay_sound()), "06-sound"), "打地鼠 06 声音设置"),
    }
    for name, svg in files.items():
        path = os.path.join(out, name)
        with open(path, "w", encoding="utf-8") as f:
            f.write(svg)
        print("%-18s %6.1f KB" % (name, os.path.getsize(path) / 1024))
    print("输出目录:", out)


if __name__ == "__main__":
    build()
