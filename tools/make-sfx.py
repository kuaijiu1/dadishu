# -*- coding: utf-8 -*-
"""生成三种击中音效（WAV，16kHz / 16bit / 单声道）。

  sfx-normal.wav  普通地鼠：木槌敲土的「咚」，音高快速下滑 + 噪声点击
  sfx-gold.wav    金色地鼠：明亮的铃铛「叮」，三个音向上琶音
  sfx-bomb.wav    炸弹地鼠：爆炸，噪声爆点 + 低频轰鸣

环境里没有 ffmpeg，只能出 WAV。三个文件合计约 50KB。
"""
import math
import os

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import struct
import wave

import numpy as np

SR = 16000
OUT_DIRS = [
    os.path.normpath(os.path.join(ROOT, 'miniprogram', 'assets')),
    os.path.normpath(os.path.join(ROOT, 'web', 'assets')),
]


def save(name, sig, peak=0.9):
    sig = np.asarray(sig, dtype=np.float64)
    m = np.max(np.abs(sig)) or 1.0
    sig = sig / m * peak
    # 末尾 5ms 淡出，避免截断爆音
    fade = int(SR * 0.005)
    if len(sig) > fade:
        sig[-fade:] *= np.linspace(1, 0, fade)
    data = np.clip(sig * 32767, -32768, 32767).astype('<i2').tobytes()
    for d in OUT_DIRS:
        path = os.path.join(d, name)
        w = wave.open(path, 'w')
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data)
        w.close()
        print('%-16s %5.1f KB  %s' % (name, os.path.getsize(path) / 1024.0, d))


def t_axis(dur):
    return np.arange(int(SR * dur)) / SR


# ---------- 普通地鼠：短短的「咚」 ----------
def normal():
    dur = 0.20
    t = t_axis(dur)
    # 音高从 430Hz 迅速滑到 95Hz，像敲在湿土上
    freq = 95 + 335 * np.exp(-26 * t)
    phase = 2 * np.pi * np.cumsum(freq) / SR
    body = np.sin(phase) * np.exp(-20 * t)
    # 起手的一点木头/泥土噪声
    rng = np.random.RandomState(7)
    click = rng.randn(len(t)) * np.exp(-95 * t) * 0.5
    return body * 0.85 + click


# ---------- 金色地鼠：向上的三连「叮」 ----------
def gold():
    dur = 0.75
    t = t_axis(dur)
    out = np.zeros(len(t))
    notes = [1046.50, 1318.51, 1567.98]      # C6 E6 G6
    for i, f in enumerate(notes):
        start = int(SR * 0.055 * i)
        seg = t[:len(t) - start]
        # 基频 + 两个泛音，分别用不同衰减，听起来更"金属"
        tone = (np.sin(2 * np.pi * f * seg) * np.exp(-6.5 * seg) * 0.6
                + np.sin(2 * np.pi * f * 2.01 * seg) * np.exp(-11 * seg) * 0.22
                + np.sin(2 * np.pi * f * 3.02 * seg) * np.exp(-16 * seg) * 0.10)
        out[start:] += tone
    # 起始的一点点闪光噪声
    rng = np.random.RandomState(11)
    out += rng.randn(len(t)) * np.exp(-70 * t) * 0.12
    return out


# ---------- 炸弹：噪声爆点 + 低频轰鸣 ----------
def bomb():
    dur = 0.80
    t = t_axis(dur)
    rng = np.random.RandomState(3)
    noise = rng.randn(len(t))
    # 一阶低通，让噪声变"闷"
    a = 0.18
    lp = np.zeros_like(noise)
    prev = 0.0
    for i in range(len(noise)):
        prev += a * (noise[i] - prev)
        lp[i] = prev
    blast = lp * np.exp(-5.0 * t)
    # 低频轰鸣：60Hz 往下掉
    freq = 26 + 62 * np.exp(-9 * t)
    boom = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-3.4 * t)
    # 高频爆点
    crack = rng.randn(len(t)) * np.exp(-45 * t) * 0.55
    return blast * 1.0 + boom * 0.95 + crack


save('sfx-normal.wav', normal(), 0.88)
save('sfx-gold.wav', gold(), 0.80)
save('sfx-bomb.wav', bomb(), 0.95)
