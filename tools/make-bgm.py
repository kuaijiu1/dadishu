# -*- coding: utf-8 -*-
"""生成一段可循环的占位背景音乐（WAV）。

环境里没有 ffmpeg / lameenc，只能输出 WAV：
16kHz / 16bit / 单声道，8 秒，约 256KB，微信 InnerAudioContext 与浏览器都支持。
用真实音乐替换时，把同名文件覆盖掉即可，或改 utils/bgm.js 里的 BGM_SRC。

结构：C - Am - F - G 四个和弦，每个 2 秒；底下铺 pad，上面走 8 分音符琶音，
再加一个低音根音。整体音量压得比较低，避免盖住游戏音效。
"""
import math
import struct
import wave
import os

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))

SR = 16000
CHORD_SEC = 2.0
CHORDS = [
    # 根音(低八度) + 三个和弦音
    (130.81, [261.63, 329.63, 392.00]),   # C
    (110.00, [220.00, 261.63, 329.63]),   # Am
    (87.31,  [174.61, 220.00, 261.63]),   # F
    (98.00,  [196.00, 246.94, 293.66]),   # G
]

TOTAL = int(SR * CHORD_SEC * len(CHORDS))
buf = [0.0] * TOTAL


def add(buf, start, samples, gain=1.0):
    for i, v in enumerate(samples):
        idx = start + i
        if 0 <= idx < len(buf):
            buf[idx] += v * gain


def pad_note(freq, dur):
    """柔和铺底：基频 + 两个泛音，慢起慢落"""
    n = int(SR * dur)
    out = []
    for i in range(n):
        t = i / SR
        env = math.sin(math.pi * min(1.0, t / dur)) ** 1.6   # 平滑进出
        s = (math.sin(2 * math.pi * freq * t) * 0.62
             + math.sin(2 * math.pi * freq * 2 * t) * 0.18
             + math.sin(2 * math.pi * freq * 3 * t) * 0.08)
        out.append(s * env)
    return out


def pluck_note(freq, dur=0.9):
    """短促的拨弦音，指数衰减"""
    n = int(SR * dur)
    out = []
    for i in range(n):
        t = i / SR
        env = math.exp(-4.2 * t)
        s = (math.sin(2 * math.pi * freq * t) * 0.7
             + math.sin(2 * math.pi * freq * 2 * t) * 0.22
             + math.sin(2 * math.pi * freq * 3 * t) * 0.08)
        out.append(s * env)
    return out


def bass_note(freq, dur):
    n = int(SR * dur)
    out = []
    for i in range(n):
        t = i / SR
        env = math.exp(-1.8 * t)
        out.append(math.sin(2 * math.pi * freq * t) * env)
    return out


for ci, (root, tones) in enumerate(CHORDS):
    base = int(SR * CHORD_SEC * ci)
    # 铺底
    for f in tones:
        add(buf, base, pad_note(f, CHORD_SEC * 0.98), 0.16)
    # 低音
    add(buf, base, bass_note(root, CHORD_SEC * 0.92), 0.34)
    # 琶音：一拍两个音，走 根-五-三-高 的顺序
    seq = [tones[0] * 2, tones[2] * 2, tones[1] * 2, tones[0] * 4]
    for step in range(8):
        note = seq[step % len(seq)]
        add(buf, base + int(SR * 0.25 * step), pluck_note(note), 0.17)

# 归一化到 0.55，两端各 25ms 淡入淡出（避免循环点爆音）
peak = max(abs(v) for v in buf) or 1.0
gain = 0.55 / peak
buf = [v * gain for v in buf]
fade = int(SR * 0.025)
for i in range(fade):
    k = i / fade
    buf[i] *= k
    buf[-1 - i] *= k

frames = b''.join(struct.pack('<h', max(-32768, min(32767, int(v * 32767)))) for v in buf)

targets = [
    os.path.join(ROOT, 'miniprogram', 'assets', 'bgm.wav'),
    os.path.join(ROOT, 'web', 'assets', 'bgm.wav'),
]
for path in targets:
    w = wave.open(path, 'w')
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(frames)
    w.close()
    print('写入 %s  %.1f KB' % (path, os.path.getsize(path) / 1024.0))

print('时长 %.2fs  峰值 %.2f' % (len(buf) / SR, max(abs(v) for v in buf)))
