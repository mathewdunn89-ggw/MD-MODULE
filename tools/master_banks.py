"""Masters the sampler banks in place: md442/samples/md187/*.wav and md442/samples/md888/*.wav.
usage: python3 tools/master_banks.py <samples dir> [target LUFS]     (numpy only)

Every bank comes out at the same loudness, so turning the LOOP knob never jumps in level:
  1. DC and rumble out: 2nd-order high-pass at 22 Hz (under the lowest kick)
  2. gain to the target integrated loudness (ITU-R BS.1770, default -13 LUFS)
  3. look-ahead peak limiter to a -1.3 dBFS sample ceiling (-1 dBTP), 1.5 ms look-ahead, 60 ms release, so nothing clips at 16 bits
The sample rate, length and slice points stay exactly as they were. Run it again and nothing moves (it measures first)."""
import sys, os, glob, wave
import numpy as np

def biquad(x, b, a):
    y = np.zeros_like(x); x1 = x2 = y1 = y2 = 0.0; b0, b1, b2 = b; a1, a2 = a[1], a[2]
    for i in range(len(x)):
        xi = x[i]; yi = b0 * xi + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2, x1, y2, y1 = x1, xi, y1, yi; y[i] = yi
    return y

def rbj(kind, f, sr, q=0.7071, gain_db=0.0):
    w = 2 * np.pi * f / sr; c, s = np.cos(w), np.sin(w); al = s / (2 * q); A = 10 ** (gain_db / 40)
    if kind == 'hp': b = [(1 + c) / 2, -(1 + c), (1 + c) / 2]; a = [1 + al, -2 * c, 1 - al]
    elif kind == 'hs':
        sq = 2 * np.sqrt(A) * al
        b = [A * ((A + 1) + (A - 1) * c + sq), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - sq)]
        a = [(A + 1) - (A - 1) * c + sq, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - sq]
    b = np.array(b) / a[0]; a = np.array(a) / a[0]; return b, a

def lufs(x, sr):
    """BS.1770-4 integrated loudness of a mono signal: K-weighting, 400 ms blocks, absolute and relative gates."""
    y = biquad(x, *rbj('hs', 1681.97, sr, .7071, 4.0)); y = biquad(y, *rbj('hp', 38.13, sr, .5003))
    n, hop = int(.4 * sr), int(.1 * sr)
    if len(y) < n: y = np.pad(y, (0, n - len(y)))
    z = np.array([np.mean(y[i:i + n] ** 2) for i in range(0, len(y) - n + 1, hop)])
    l = -0.691 + 10 * np.log10(z + 1e-12); z = z[l > -70]
    if not len(z): return -70.0
    rel = -0.691 + 10 * np.log10(z.mean()) - 10; zl = -0.691 + 10 * np.log10(z + 1e-12)
    return float(-0.691 + 10 * np.log10(z[zl > rel].mean()))

def limit(x, sr, ceil=10 ** (-1.3 / 20), look=.0015, rel=.06):
    la = max(1, int(look * sr)); need = np.minimum(1, ceil / np.maximum(np.abs(x), 1e-9))
    pad = np.concatenate([need, np.ones(la)]); g = np.array([pad[i:i + la + 1].min() for i in range(len(x))])   # look ahead: start turning down before the peak
    r = np.exp(-1 / (rel * sr)); out = np.empty_like(g); cur = 1.0
    for i in range(len(g)): cur = g[i] if g[i] < cur else g[i] + (cur - g[i]) * r; out[i] = cur
    return x * out

def master(path, target):
    with wave.open(path) as w:
        p = w.getparams(); x = np.frombuffer(w.readframes(p.nframes), dtype='<i2').astype(np.float64) / 32768
    assert p.nchannels == 1 and p.sampwidth == 2
    before = lufs(x, p.framerate); y = biquad(x, *rbj('hp', 22, p.framerate, .7071))
    g = target - lufs(y, p.framerate)
    for _ in range(4):   # the limiter takes a little loudness off a peaky bank: measure again and give it back
        z = limit(y * 10 ** (g / 20), p.framerate); miss = target - lufs(z, p.framerate)
        if abs(miss) < .1: break
        g += miss
    y = z; after = lufs(y, p.framerate)
    q = np.clip(np.round(y * 32767), -32768, 32767).astype('<i2')
    with wave.open(path, 'wb') as w: w.setparams(p); w.writeframes(q.tobytes())
    print(f'{os.path.basename(path):12s} {before:6.1f} -> {after:6.1f} LUFS, peak {20 * np.log10(np.abs(y).max()):5.1f} dBFS')

if __name__ == '__main__':
    d = sys.argv[1]; target = float(sys.argv[2]) if len(sys.argv) > 2 else -13.0
    for f in sorted(glob.glob(os.path.join(d, 'md*', '*.wav'))): master(f, target)
