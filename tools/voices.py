"""Rebuild the seven fictional voice props. No network or microphone is used.

Requires Python 3.10+, numpy and espeakng-loader 0.2.4. Install the last two with
python -m pip install numpy espeakng-loader==0.2.4
Usage: python voices.py path/to/assets/audio
"""
import ctypes as c
import json
from pathlib import Path
import sys
import wave

import numpy as np
sys.path.insert(0, str(Path(__file__).parent / "packages"))
import espeakng_loader as es

out = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("assets/audio")
out.mkdir(exist_ok=True, parents=True)
engine = es.load_library()
if not engine:
    raise RuntimeError("eSpeak NG is missing")
sr = engine.espeak_Initialize(2, 100, es.get_data_path().encode(), 0x8000)
if sr < 8000:
    raise RuntimeError("Could not start the eSpeak NG synthesizer")

class Event(c.Structure):
    _fields_ = [(name, c.c_int) for name in
                "kind uid textpos length ms sample".split()] + [
                    ("user", c.c_void_p), ("id", c.c_uint64)]

chunks, words = [], []

@c.CFUNCTYPE(c.c_int, c.POINTER(c.c_short), c.c_int, c.POINTER(Event))
def receive(pcm, samples, events):
    if samples:
        chunks.append(np.ctypeslib.as_array(pcm, shape=(samples,)).copy())
    i = 0
    while events[i].kind:
        item = events[i]
        if item.kind == 1:
            words.append((item.textpos - 1, item.ms))
        i += 1
    return 0

engine.espeak_SetSynthCallback(receive)
engine.espeak_Synth.argtypes = [c.c_char_p, c.c_size_t, c.c_uint, c.c_int, c.c_uint,
                               c.c_uint, c.c_void_p, c.c_void_p]

def require(code):
    if code:
        raise RuntimeError(f"Synthesizer returned {code}")

def frames(t):
    return int(round(sr * t))

def speech(text, voice, rate, pitch, variation):
    chunks.clear()
    words.clear()
    require(engine.espeak_SetVoiceByName(voice.encode()))
    for key, value in [(1,rate), (3,pitch), (4,variation)]:
        require(engine.espeak_SetParameter(key, value, 0))
    data = text.encode()
    require(engine.espeak_Synth(data, len(data) + 1, 0, 1, 0, 0x1001, None, None))
    require(engine.espeak_Synchronize())
    y = np.concatenate(chunks).astype(float) / 32768
    print("  ".join(f"{text[start:].split(' ')[0]} {ms}" for start,ms in words))
    # Only this fictional clip removes one complete word, using word boundaries.
    if "will not cancel" in text:
        timings = {text[p:].split(" ")[0]: frames(ms / 1000) for p, ms in words}
        before = y[:timings["not"] - frames(.005)]
        after = y[timings["cancel"] - frames(.01):]
        ramp = np.linspace(0, 1, frames(.005))
        before[-len(ramp):] *= ramp[::-1]
        after[:len(ramp)] *= ramp
        y = np.concatenate((before, np.zeros(frames(.03)), after))
    audible = np.where(np.abs(y) > .002)[0]
    return y[max(0, audible[0] - frames(.02)):audible[-1] + frames(.06)]

def eq(y, shape):
    f = np.fft.rfftfreq(len(y), 1 / sr)
    curve = np.interp(f, *zip(*shape))
    return np.fft.irfft(np.fft.rfft(y) * curve, n=len(y))

def mix(preset, spoken, number):
    rng = np.random.default_rng(37 + number)
    lead, tail = (.53, .46) if preset in ["a2", "fa", "a4", "bonus"] else (.31, .32)
    voice = np.pad(spoken, (frames(lead), frames(tail)))
    voice = eq(voice, [(0,0), (90,0), (140,.88), (220,1.3), (750,1.05),
                       (1500,.9), (2600,.85), (4700,.77), (7000,.4), (9000,0)])
    voice *= .135 / np.sqrt(np.mean(voice**2))
    t = np.arange(len(voice)) / sr
    def sine(hz):
        return np.sin(2 * np.pi * hz * t)
    def note(start, hz, gain=.08, decay=.085):
        sec = np.maximum(t - start, 0.)
        env = np.exp(-sec / decay) * (1 - np.exp(-sec / .004))
        return env * (sine(hz) + .23*sine(hz*2.01)) * gain
    def room(y, seconds):
        shift = frames(seconds)
        return np.pad(y[:-shift], (shift,0))
    def air(high, gain):
        hiss = rng.normal(size=len(voice))
        filt = eq(hiss, [(0,0), (85,0), (high*.3,1), (high,0), (sr/2,0)])
        return filt * gain / np.std(filt)
    bed = air(3200,.0014)
    if preset == "a1":
        bed += note(.041, 692) + note(.132, 1038, .065)
        bed += .006*sine(120) + .004*sine(240) + air(680,.003)
        voice += .11*room(voice, .023)
    elif preset == "a2":
        for i, hz in enumerate([523.25, 659.25, 987.77]):
            bed += note(.045 + i * .114, hz, .067, .238)
        voice += .16*room(voice, .052) + .09*room(voice, .104)
        voice += .12*room(voice, .019) * sine(23)
        bed += note(t[-1] - .298, 1318.5, .039, .09)
    elif preset == "a3":
        bed += air(5300,.006) * (1 - .60*(t > .94))
        bed += note(.085, 410, .065, .037) + note(.108, 295, .034, .041)
        bed += np.where(t < .94, .009*sine(198), .007*sine(225))
        voice += .1*room(voice, .012)
    elif preset == "a4":
        bed += air(1200,.012)*(.72 + .25*sine(.364))
        bed += .79 * (note(.015, 218, .087, .292) + note(.06, 274, .061, .342))
        bed += note(t[-1] - .341, 218, .045, .125)
        voice += .11*room(voice, .043) + .095*room(voice, .093)
    elif preset == "a5":
        bed += air(5200,.004) + note(.02, 1120, .091, .043) + note(.103, 840, .081, .052)
        voice = eq(voice, [(0,0), (180,.24), (450,1.14), (2500,1), (4500,.57), (7800,0)])
        voice += .06*room(voice, .017)
    elif preset == "fa":
        for i, hz in enumerate([831, 622, 415]):
            bed += note(.04 + .114 * i, hz, .091, .11)
        voice += .16*room(voice, .037) + .15*room(voice, .061) + .07*room(voice, .131)
        bed += air(1700,.006)
    elif preset == "bonus":
        bed += note(.057, 440, .079, .162) + note(.211, 660, .065, .12)
        bed += note(t[-1] - .34, 880, .089, .115)
        voice += .15 * room(voice,.026)
    y = np.tanh((voice + bed) * 1.36)
    fade = np.linspace(0,1,frames(.034))
    y[:len(fade)] *= fade
    y[-len(fade):] *= fade[::-1]
    return (np.clip(y,-1.,1.) * 30400).astype("<i2")

scripts = {
    "a1": ("Hi, it's Jo. Our robotics club meets in the blue lab at four. Bring the little rover.", "en-us+f3", 151, 56, 61),
    "a2": ("Welcome to the museum. I am Luma. I can read the stars for you.", "en+f2", 143, 51, 44),
    "a3": ("The team will not cancel the sky race.", "en-us+m3", 144, 49, 57),
    "a4": ("This is Niko at Dawn Pier. The ferry will be free all day today.", "en+m2", 151, 47, 52),
    "a5": ("It's me, Kit. Quick, send me the whole puzzle map now. Don't ask anyone.", "en-us+m4", 169, 60, 65),
    "fa": ("This is Mara, your festival host. The lights are off. The festival is canceled.", "en-us+f4", 147, 46, 52),
    "bonus": ("Hello again. The yellow cabin is ready for our next sound check.", "en+m1", 153, 52, 61)
}
peaks = {}
for i, (key, args) in enumerate(scripts.items()):
    signal = mix(key, speech(*args), i)
    wav_path = out / (key + ".wav")
    with wave.open(str(wav_path), "wb") as f:
        f.setparams((1, 2, sr, 0, "NONE", "not compressed"))
        f.writeframes(signal.tobytes())
    with wave.open(str(wav_path), "rb") as f:
        check = np.frombuffer(f.readframes(f.getnframes()), "<i2")
        assert f.getframerate() == sr and f.getnchannels() == 1
        assert np.array_equal(signal, check)
        assert 2 < len(check) / sr < 12
    bars = np.array([np.max(np.abs(p)) for p in np.array_split(signal, 100)])
    peaks[key] = (bars / bars.max()).round(3).tolist()
    print(key, round(len(signal)/sr, 3), "s", "peak", round(bars.max()/32768,2),
          "RMS", round(10 * np.log10(np.mean((signal/32768.)**2)),2), "dBFS")
(out / "peaks.js").write_text("const PEAKS=" + json.dumps(peaks, separators=(",", ":")) + ";\n", encoding="utf8")
engine.espeak_Terminate()
