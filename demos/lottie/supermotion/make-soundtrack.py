import math
import struct
import sys

import numpy as np

RATE = 48000.0
TAU = 2.0 * math.pi
BEAT = 0.5
FPS = 60
HOOK = 0.0
GRID = 8.0
CODE = 16.0
ZOOM = 24.0
OUTRO = 28.0
END = 36.0
WORD_NOW = 1.0
LETTERS = 2.0
LETTER_STEP = 0.06
TILE_POP = GRID + 0.5
TILE_STEP = 0.25
TILES = 12
TYPE_START = CODE + 0.5
CHARS_PER_BEAT = 30.0
FEATURE_TYPE_START = OUTRO + 1.0
FEATURE_CHARS_PER_BEAT = 16.0
FEATURE_LINE = 'features = ["lottie"]'
CODE_LINES = [
    [("frame", 0), (".", 0), ("play_lottie", 0), ("(", 0), ("ctx", 0), (", ", 0), ('"tiger.json"', 0), (",", 0)],
    [("    ", 0), ("LottieOptions", 0), (" {", 0)],
    [("        ", 0), ("looping", 0), (": ", 0), ("true", 0), (",", 0)],
    [("        ", 0), ("..", 0), ("Default", 0), ("::", 0), ("default", 0), ("()", 0)],
    [("    ", 0), ("}", 0)],
]
LOW, HIGH, BAND = 0, 1, 2


def beat_time(beat):
    return beat * BEAT


def sample(seconds):
    return int(seconds * RATE)


def midi(note):
    return 440.0 * 2.0 ** ((note - 69.0) / 12.0)


class Noise:
    def __init__(self, seed):
        self.x = seed & 0xFFFFFFFF

    def next(self):
        x = self.x
        x ^= (x << 13) & 0xFFFFFFFF
        x ^= x >> 17
        x ^= (x << 5) & 0xFFFFFFFF
        self.x = x
        return (x / 4294967295.0) * 2.0 - 1.0


class Biquad:
    def __init__(self, kind, freq, q):
        self.b0 = self.b1 = self.b2 = 0.0
        self.a0 = self.a1 = 0.0
        self.x1 = self.x2 = 0.0
        self.y1 = self.y2 = 0.0
        self.set(kind, freq, q)

    def set(self, kind, freq, q):
        w = TAU * min(max(freq, 10.0), RATE * 0.45) / RATE
        sin_w = math.sin(w)
        cos_w = math.cos(w)
        alpha = sin_w / (2.0 * q)
        a0 = 1.0 + alpha
        if kind == LOW:
            b = [(1.0 - cos_w) / 2.0, 1.0 - cos_w, (1.0 - cos_w) / 2.0]
        elif kind == HIGH:
            b = [(1.0 + cos_w) / 2.0, -(1.0 + cos_w), (1.0 + cos_w) / 2.0]
        else:
            b = [alpha, 0.0, -alpha]
        self.b0, self.b1, self.b2 = (v / a0 for v in b)
        self.a0 = -2.0 * cos_w / a0
        self.a1 = (1.0 - alpha) / a0

    def run(self, x):
        y = self.b0 * x + self.b1 * self.x1 + self.b2 * self.x2 - self.a0 * self.y1 - self.a1 * self.y2
        self.x2 = self.x1
        self.x1 = x
        self.y2 = self.y1
        self.y1 = y
        return y


class Saw:
    def __init__(self, phase=0.0):
        self.phase = phase

    def next(self, freq):
        dt = freq / RATE
        self.phase += dt
        if self.phase >= 1.0:
            self.phase -= 1.0
        t = self.phase
        if t < dt:
            u = t / dt
            blep = u + u - u * u - 1.0
        elif t > 1.0 - dt:
            u = (t - 1.0) / dt
            blep = u * u + u + u + 1.0
        else:
            blep = 0.0
        return 2.0 * t - 1.0 - blep


class Mix:
    def __init__(self, n):
        self.left = np.zeros(n, dtype=np.float64)
        self.right = np.zeros(n, dtype=np.float64)

    def add(self, at, value, pan):
        if at < len(self.left):
            angle = (min(max(pan, -1.0), 1.0) + 1.0) * math.pi / 4.0
            self.left[at] += value * math.cos(angle)
            self.right[at] += value * math.sin(angle)

    def voice(self, start, length, pan, fn):
        first = sample(start)
        cos_a = math.cos((min(max(pan, -1.0), 1.0) + 1.0) * math.pi / 4.0)
        sin_a = math.sin((min(max(pan, -1.0), 1.0) + 1.0) * math.pi / 4.0)
        for i in range(sample(length)):
            at = first + i
            if at >= len(self.left):
                break
            v = fn(i / RATE)
            self.left[at] += v * cos_a
            self.right[at] += v * sin_a


def chord(beat):
    bar = int(beat / 4.0)
    if bar in (1, 5):
        return 41.0, (57.0, 60.0, 65.0, 69.0)
    if bar == 2:
        return 48.0, (55.0, 60.0, 64.0, 67.0)
    if bar in (3, 6):
        return 43.0, (55.0, 59.0, 62.0, 67.0)
    return 45.0, (57.0, 60.0, 64.0, 69.0)


def pentatonic(step):
    scale = (0.0, 3.0, 5.0, 7.0, 10.0)
    return 69.0 + scale[step % 5] + 12.0 * (step // 5)


def kick_beats():
    return [float(b) for b in range(24)] + [float(b) for b in range(28, 34)]


def kick(mix, at, gain):
    def voice(t):
        phase = TAU * (45.0 * t + 110.0 / 32.0 * (1.0 - math.exp(-t * 32.0)))
        body = math.sin(phase) * math.exp(-t * 7.0)
        click = (1.0 - t / 0.004) * 0.6 if t < 0.004 else 0.0
        return math.tanh(body + click) * gain

    mix.voice(at, 0.5, 0.0, voice)


def clap(mix, noise, at, gain):
    band = Biquad(BAND, 1400.0, 1.2)
    first = sample(at)
    for i in range(sample(0.3)):
        t = i / RATE
        bursts = 0.0
        for s in (0.0, 0.011, 0.022):
            if t >= s:
                bursts += math.exp(-(t - s) * 180.0)
        env = bursts * 0.5 + math.exp(-t * 18.0) * 0.6
        mix.add(first + i, band.run(noise.next()) * env * gain, 0.1)


def hat(mix, noise, at, gain, pan):
    high = Biquad(HIGH, 8000.0, 0.8)
    first = sample(at)
    for i in range(sample(0.06)):
        t = i / RATE
        mix.add(first + i, high.run(noise.next()) * math.exp(-t * 70.0) * gain, pan)


def impact(mix, noise, at, gain):
    def voice(t):
        phase = TAU * (38.0 * t + 70.0 / 9.0 * (1.0 - math.exp(-t * 9.0)))
        return math.tanh(math.sin(phase) * math.exp(-t * 2.2) * 1.2) * gain

    mix.voice(at, 2.5, 0.0, voice)
    low = Biquad(LOW, 3000.0, 0.7)
    first = sample(at)
    for i in range(sample(1.5)):
        t = i / RATE
        low.set(LOW, 300.0 + 5000.0 * math.exp(-t * 4.0), 0.7)
        mix.add(first + i, low.run(noise.next()) * math.exp(-t * 3.0) * gain * 0.5, -0.3 if i % 2 == 0 else 0.3)


def whoosh(mix, noise, end, length, gain):
    band = Biquad(BAND, 400.0, 1.5)
    total = sample(length)
    start = sample(end - length)
    for i in range(total):
        p = i / total
        band.set(BAND, 300.0 * 20.0 ** p, 1.5)
        pan = math.sin((i / RATE) * 3.0) * 0.6
        mix.add(start + i, band.run(noise.next()) * p * p * gain, pan)


def pluck(mix, at, note, gain, pan):
    a = Saw(0.0)
    b = Saw(0.37)
    low = Biquad(LOW, 4000.0, 2.0)
    freq = midi(note)

    def voice(t):
        low.set(LOW, 400.0 + 5000.0 * math.exp(-t * 14.0), 2.0)
        x = a.next(freq) + b.next(freq * 1.006)
        return low.run(x) * math.exp(-t * 5.0) * gain

    mix.voice(at, 0.8, pan, voice)


def key(mix, noise, at, gain, pan):
    band = Biquad(BAND, 3500.0, 2.0)
    first = sample(at)
    for i in range(sample(0.025)):
        t = i / RATE
        mix.add(first + i, band.run(noise.next()) * math.exp(-t * 250.0) * gain, pan)


def code_chars():
    total = 0
    for line in CODE_LINES:
        for column, (text, _) in enumerate(line):
            total += len(text.strip()) if column == 0 else len(text)
    return total


def key_beats():
    beats = [TYPE_START + i / CHARS_PER_BEAT for i in range(code_chars())]
    beats += [FEATURE_TYPE_START + i / FEATURE_CHARS_PER_BEAT for i in range(len(FEATURE_LINE))]
    return beats


def music(path):
    total = beat_time(END)
    n = sample(total)
    mix = Mix(n)
    noise = Noise(0x9E3779B9)
    kicks = kick_beats()

    for b in kicks:
        kick(mix, beat_time(b), 0.9)
    for b in list(range(8, 24)) + list(range(29, 34)):
        if b % 2 == 1:
            clap(mix, noise, beat_time(float(b)), 0.55)
    for i in range(int(END * 4.0)):
        b = i / 4.0
        offbeat = abs((b % 1.0) - 0.5) < 0.01
        sixteenth = 16.0 <= b < 24.0 and (b % 1.0) != 0.0
        on = (4.0 <= b < 24.0 or 28.0 <= b < 34.0) and (offbeat or sixteenth)
        if on:
            hat(mix, noise, beat_time(b), 0.22 if offbeat else 0.08, 0.25 if offbeat else -0.25)
    b = ZOOM
    while b < OUTRO - 0.1:
        progress = (b - ZOOM) / (OUTRO - ZOOM)
        clap(mix, noise, beat_time(b), 0.15 + 0.35 * progress)
        b += 0.5 if progress < 0.5 else 0.25 if progress < 0.75 else 0.125

    bass = Saw(0.0)
    bass2 = Saw(0.5)
    bass_filter = Biquad(LOW, 500.0, 1.0)
    pad = [(Saw(i * 0.21), Saw(i * 0.13 + 0.5)) for i in range(4)]
    pad_filter = [Biquad(LOW, 2000.0, 0.7), Biquad(LOW, 2000.0, 0.7)]
    kick_times = [beat_time(b) for b in kicks]
    kick_index = 0
    last_kick = -math.inf
    left = mix.left
    right = mix.right
    for i in range(n):
        t = i / RATE
        b = t / BEAT
        while kick_index < len(kick_times) and kick_times[kick_index] <= t:
            last_kick = kick_times[kick_index]
            kick_index += 1
        root, notes = chord(b)
        duck = 1.0 - 0.7 * math.exp(-(t - last_kick) * 9.0) if last_kick > -math.inf else 1.0
        silent = OUTRO - 0.05 <= b < OUTRO
        eighth = (b * 2.0) % 1.0
        offbeat_note = int(b * 2.0) % 2 == 1
        bass_env = math.exp(-eighth * 2.5) if offbeat_note else 0.0
        bass_on = b < ZOOM or OUTRO <= b < END - 2.0
        f = midi(root)
        bass_value = bass.next(f) + bass2.next(f * 2.0) * 0.4
        bass_value = bass_filter.run(bass_value) * bass_env * (0.32 if bass_on else 0.0)
        sweep = (b - ZOOM) / (OUTRO - ZOOM) if ZOOM <= b < OUTRO else 0.0
        cutoff = (1400.0 if b < GRID else 2200.0) + 5000.0 * sweep * sweep
        pad_filter[0].set(LOW, cutoff, 0.9)
        pad_filter[1].set(LOW, cutoff, 0.9)
        if b < GRID:
            pad_gain = 0.05
        elif b < ZOOM:
            pad_gain = 0.07
        elif b < OUTRO:
            pad_gain = 0.05 + 0.08 * sweep
        elif b < END - 2.0:
            pad_gain = 0.08
        else:
            pad_gain = 0.0
        l = 0.0
        r = 0.0
        for voice, note in zip(pad, notes):
            freq = midi(note)
            l += voice[0].next(freq * 0.997)
            r += voice[1].next(freq * 1.003)
        l = pad_filter[0].run(l) * pad_gain * duck
        r = pad_filter[1].run(r) * pad_gain * duck
        if not silent:
            left[i] += l + bass_value * duck
            right[i] += r + bass_value * duck

    impact(mix, noise, beat_time(HOOK), 0.8)
    kick(mix, beat_time(WORD_NOW), 0.5)
    pluck(mix, beat_time(WORD_NOW), 57.0, 0.25, 0.0)
    for i, note in enumerate((69.0, 72.0, 74.0, 76.0, 79.0, 81.0)):
        pluck(mix, beat_time(LETTERS + i * LETTER_STEP), note, 0.18, -0.5 + i * 0.2)

    for cut in (GRID, CODE):
        whoosh(mix, noise, beat_time(cut), 0.6, 0.35)
    whoosh(mix, noise, beat_time(OUTRO), beat_time(OUTRO - ZOOM), 0.3)
    impact(mix, noise, beat_time(OUTRO), 1.0)
    impact(mix, noise, beat_time(END - 2.0), 0.7)

    for i in range(TILES):
        pluck(mix, beat_time(TILE_POP + i * TILE_STEP), pentatonic(i + 2), 0.16, ((i % 3) - 1.0) * 0.6)
    for i in range(int((ZOOM - CODE) * 2.0)):
        b = CODE + i * 0.5
        _, notes = chord(b)
        pluck(mix, beat_time(b), notes[i % 4] + 12.0, 0.05, -0.4 if i % 2 == 0 else 0.4)
    for i, b in enumerate(key_beats()):
        if i % 3 == 0:
            key(mix, noise, beat_time(b), 0.25, -0.2 if i % 4 == 0 else 0.2)
    kick(mix, beat_time(ZOOM + 0.5), 0.6)
    for i, note in enumerate((57.0, 60.0, 64.0, 69.0, 72.0)):
        pluck(mix, beat_time(END - 2.0) + i * 0.02, note, 0.12, -0.4 + i * 0.2)

    fade = sample(0.3)
    gains = 1.0 - np.arange(fade) / fade
    left[n - fade:] *= gains
    right[n - fade:] *= gains
    peak = max(np.abs(left).max(), np.abs(right).max())
    gain = 10.0 ** (-1.0 / 20.0) / peak
    left *= gain
    right *= gain

    inter = np.empty(n * 2, dtype="<f4")
    inter[0::2] = left
    inter[1::2] = right
    data = inter.tobytes()
    header = b"RIFF" + struct.pack("<I", 36 + len(data)) + b"WAVE"
    header += b"fmt " + struct.pack("<IHHIIHH", 16, 3, 2, int(RATE), int(RATE) * 8, 8, 32)
    header += b"data" + struct.pack("<I", len(data))
    with open(path, "wb") as out:
        out.write(header)
        out.write(data)
    print("peak dBFS before normalisation", 20.0 * math.log10(peak), "samples", n)


if __name__ == "__main__":
    music(sys.argv[1])
