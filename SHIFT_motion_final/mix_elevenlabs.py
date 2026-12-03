"""Mix the ElevenLabs sound effects onto the SHIFT ride-story videos.

Needs: python3, numpy, ffmpeg on PATH.
1. Tries to download each sound from its ElevenLabs link into ./sfx/ (links expire 2026-12-03 17:00 Amman time).
   If a link has expired, download the sound from the ElevenLabs flow by hand and save it in ./sfx/ under the
   same file name (01_tap.mp3, 02_chime3.mp3, ...).
2. Places every sound on the 8-second timeline, masters to -14 LUFS, and writes 3 videos with sound to ./final/.

Run:  python3 mix_elevenlabs.py
"""
import os, subprocess, urllib.request, json
import numpy as np

SR = 48000
DUR = 8.0
HERE = os.path.dirname(os.path.abspath(__file__))
SFX = os.path.join(HERE, 'sfx')
OUT = os.path.join(HERE, 'final')

B = 'https://elevenlabsusercontent.com/database/workspace/351bb56aaf104b118633d73c53395321/content_generation/'
LINKS = {
    '01_tap.mp3':      B + 'O4FloQcvOl79QL7nPXNL/e9zP9S2aLmOvDulIgHwv/content.mp3?Expires=1796306400&KeyName=assets-cdn-key-1&Signature=ZFM11lbT4AyTwLcNkGmU748ZftI=',
    '02_chime3.mp3':   B + 'bJH0gLlWnqwDBIBBEqpX/ZGhS0wPyDz2Ec0GQVDxR/content.mp3?Expires=1796306400&KeyName=assets-cdn-key-1&Signature=Wosp31QucKNFaY2XjGZ1EPcnDJU=',
    '03_confirm.mp3':  B + 'A63kNf3sCtCaVAG5r49r/tXGTpQnT046EdO9XWPqM/content.mp3?Expires=1796306400&KeyName=assets-cdn-key-1&Signature=MQNU1yJXp10M5MBH7Ul_FPWQzP0=',
    '04_car.mp3':      B + 'SvEoKzK7dSatbpCLi5bp/ly6lyGGrgKqyJuGtLIx7/content.mp3?Expires=1796306400&KeyName=assets-cdn-key-1&Signature=HGV9_ugUb-b_eS8SdzIdSWvgPUw=',
    '05_whoosh.mp3':   B + 'HTqNqTe1wlm0PpfbRjE2/NvS1DtxpiRr1enSZMXFb/content.mp3?Expires=1796306400&KeyName=assets-cdn-key-1&Signature=ZJw7Sm-hGH4w988aFS8B4z6d7bw=',
    '06_shimmer.mp3':  B + 'prKuuRFlUH7V7JPjUy9s/WQY3MXhsTvTEQY7HlCsc/content.mp3?Expires=1796306400&KeyName=assets-cdn-key-1&Signature=M7bYoctNsl4wdonL6FkClnGCVLE=',
    '07_riser.mp3':    B + 'w1IvzJD2GD57Al4bQ2B2/OuSgutKYH3Ass1gA4wMv/content.mp3?Expires=1796306400&KeyName=assets-cdn-key-1&Signature=TbDNmAiuHP32vANblo2DyjjoPaA=',
    '08_impact.mp3':   B + 'mCQe6S7FeVhhrCgoi37s/6gzgTDvoJW3HY8QMkpdT/content.mp3?Expires=1796306400&KeyName=assets-cdn-key-1&Signature=5LA4by2ywZEVmqV1nXDahmjz7xs=',
    '09_bed.mp3':      B + 'i3ongkGvoNwenLWXHfWl/ET2f4EsCbTwVdGyIcXUv/content.mp3?Expires=1796306400&KeyName=assets-cdn-key-1&Signature=LgsOZgcgantBROklb87KToNP2Gc=',
}

# (file, start_sec, gain_dB, pan -1..1, fade_in, fade_out)  -- synced to the animation's story beats
CUES = [
    ('09_bed.mp3',     0.00, -14,  0.0, 0.8, 1.2),   # ambient bed under the app story
    ('01_tap.mp3',     0.55,  -9, -0.2, 0.0, 0.05),  # tap: confirm pickup
    ('01_tap.mp3',     1.00,  -9,  0.2, 0.0, 0.05),  # tap: choose destination
    ('01_tap.mp3',     1.90,  -8,  0.0, 0.0, 0.05),  # tap: Request ride
    ('02_chime3.mp3',  2.10, -10,  0.0, 0.0, 0.3),   # searching: three dots loader
    ('04_car.mp3',     2.95, -13,  0.4, 0.15, 0.4),  # matched driver drives to pickup
    ('03_confirm.mp3', 3.02,  -9,  0.0, 0.0, 0.3),   # "Driver matched"
    ('05_whoosh.mp3',  3.90,  -8,  0.0, 0.05, 0.3),  # camera pushes into the city map
    ('06_shimmer.mp3', 4.90, -14,  0.0, 0.3, 0.5),   # map becomes the network
    ('07_riser.mp3',   6.05, -10,  0.0, 0.05, 0.05), # car dissolves into the three dots
    ('02_chime3.mp3',  6.78,  -8,  0.0, 0.0, 0.4),   # dots land above the i
    ('08_impact.mp3',  7.05,  -5,  0.0, 0.0, 0.25),  # logo complete
]


def download():
    os.makedirs(SFX, exist_ok=True)
    for name, url in LINKS.items():
        path = os.path.join(SFX, name)
        if os.path.exists(path) and os.path.getsize(path) > 0:
            continue
        try:
            urllib.request.urlretrieve(url, path)
            print('downloaded', name)
        except Exception as e:
            print(f'!! could not download {name} ({e}). Save it by hand into sfx/{name}')


def load(name):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(SFX, name), '-f', 'f32le', '-ac', '2',
                          '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)


def mix():
    n = int(SR * DUR)
    bus = np.zeros((n, 2))
    for name, t0, db, pan, fi, fo in CUES:
        if not os.path.exists(os.path.join(SFX, name)):
            print('skip (missing)', name); continue
        x = load(name)
        x = x[:n - int(t0 * SR)]
        k = len(x)
        env = np.ones(k)
        if fi > 0: env[:int(fi * SR)] = np.linspace(0, 1, int(fi * SR))[:k]
        if fo > 0:
            m = min(k, int(fo * SR)); env[k - m:] *= np.linspace(1, 0, m)
        g = 10 ** (db / 20)
        l, r = np.cos((pan + 1) * np.pi / 4) * 1.414, np.sin((pan + 1) * np.pi / 4) * 1.414
        i = int(t0 * SR)
        bus[i:i + k, 0] += x[:, 0] * env * g * l
        bus[i:i + k, 1] += x[:, 1] * env * g * r
    t = np.arange(n) / SR
    bus *= np.minimum(1, (DUR - t) / 0.3)[:, None]
    bus /= max(1e-9, np.abs(bus).max()) / 0.9
    raw = os.path.join(HERE, 'mix_raw.wav')
    _write_wav(raw, bus)
    # master to -14 LUFS, true peak -1.5 dB
    # The limiter lowers loudness after the gain stage, so re-measure and correct the gain until we land on target.
    # Limiting runs at 4x sample rate so inter-sample (true) peaks are caught too.
    final = os.path.join(HERE, 'mix_master.wav')
    gain = -14 - _lufs(raw)
    for _ in range(6):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', raw, '-af',
                        f'volume={gain:.2f}dB,aresample={SR * 4},alimiter=limit=0.80:attack=1:release=60:level=false,'
                        f'aresample={SR}', '-c:a', 'pcm_s24le', final], check=True)
        err = -14 - _lufs(final)
        if abs(err) < 0.1:
            break
        gain += err
    return final


def _lufs(path):
    # ebur128 = BS.1770 integrated loudness (loudnorm's input_i reads ~1 LU high on an 8 s clip)
    err = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'ebur128', '-f', 'null', '-'],
                         capture_output=True, text=True).stderr
    summary = err[err.rindex('Summary:'):]
    return float(summary.split('I:')[1].split('LUFS')[0])


def _write_wav(path, x):
    import wave
    d = (np.clip(x, -1, 1) * 32767).astype('<i2')
    with wave.open(path, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(d.tobytes())


def mux(audio):
    os.makedirs(OUT, exist_ok=True)
    src = os.path.join(HERE, 'videos_silent')
    for f in sorted(os.listdir(src)):
        if not f.endswith('.mp4'): continue
        out = os.path.join(OUT, f.replace('.mp4', '_elevenlabs_sound.mp4'))
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(src, f), '-i', audio, '-map', '0:v', '-map', '1:a',
                        '-c:v', 'copy', '-c:a', 'aac', '-b:a', '320k', '-shortest', '-movflags', '+faststart', out], check=True)
        print('wrote', out)


if __name__ == '__main__':
    download()
    mux(mix())
