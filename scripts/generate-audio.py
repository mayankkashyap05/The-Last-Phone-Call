#!/usr/bin/env python3
"""
Phase 6: Complete Hindi Narration, Dialogue, Lip-Sync & Suspense Sound Design pipeline
for THE LAST PHONE CALL (60.000s, 30 FPS, 1800 frames, 48 kHz stereo).

- Uses edge-tts (hi-IN-MadhurNeural) for deep, natural 25-30yo Indian male Hindi speech.
- Distinct narrator vs Aarav vocal timbre; EXACT SAME master audio recording of
  "Main kal ka Aarav hoon. Kal isi waqt light band mat karna." used in Scene 02
  (telephone bandpass + static) and Scene 12 (room presence + subtle supernatural echo).
- Auto-fits every line into its 5-second scene slot with natural pauses.
- Extracts deterministic 30 FPS viseme/jaw lip-sync curves from Scene 12 dialogue ONLY
  into src/audio/lipsync.json (mouth never moves during narration or remote phone calls).
- Procedurally synthesizes all requested SFX & evolving dark suspense soundtrack at 48kHz.
- Exports output/narration.wav, output/soundtrack.wav, output/master_mix.wav (-14 LUFS),
  output/subtitles.srt, and src/subtitles/subtitleData.ts.
"""

import asyncio
import json
import math
import os
import subprocess
import numpy as np
import soundfile as sf
from scipy import signal
import edge_tts

ROOT = "/home/user/the-last-phone-call"
VOICE_DIR = os.path.join(ROOT, "public/voices")
SFX_DIR = os.path.join(ROOT, "public/sfx")
OUT_DIR = os.path.join(ROOT, "output")
SRC_AUDIO = os.path.join(ROOT, "src/audio")
SRC_SUBS = os.path.join(ROOT, "src/subtitles")

for d in (VOICE_DIR, SFX_DIR, OUT_DIR, SRC_AUDIO, SRC_SUBS):
    os.makedirs(d, exist_ok=True)

SR = 48000
DURATION = 60.0
TOTAL_SAMPLES = int(SR * DURATION)
FPS = 30
VOICE_ID = "hi-IN-MadhurNeural"

# Each entry: (id, role, start_sec, max_dur_sec, devanagari_tts, base_rate_pct, pitch_hz, hinglish_subtitle, emphasis_words)
LINES = [
    (
        "s01_narr", "narrator", 0.30, 4.35,
        "रात ग्यारह सैंतालीस पर आरव को अपने ही नंबर से कॉल आया।",
        +12, -13,
        "Raat 11:47 par Aarav ko apne hi number se call aaya.",
        ["11:47", "apne", "hi", "number"],
    ),
    (
        "aarav_warning_master", "aarav", 5.45, 4.20,
        "मैं कल का आरव हूँ। कल इसी वक़्त लाइट बंद मत करना।",
        +8, -3,
        "Main kal ka Aarav hoon. Kal isi waqt light band mat karna.",
        ["kal", "light", "band", "mat", "karna."],
    ),
    (
        "s03_narr", "narrator", 10.25, 4.20,
        "उसकी आवाज़ बिल्कुल आरव जैसी थी। बस साँस किसी और की थी।",
        +12, -13,
        "Uski awaaz bilkul Aarav jaisi thi. Bas saans kisi aur ki thi.",
        ["saans", "kisi", "aur"],
    ),
    (
        "s04_narr", "narrator", 15.35, 4.25,
        "अगले दिन, ग्यारह छियालीस पर, कमरे की लाइट झपकने लगी।",
        +10, -13,
        "Agle din, 11:46 par, kamre ki light jhapakne lagi.",
        ["11:46", "light", "jhapakne"],
    ),
    # Scene 05: MUST have 1 full second of complete silence (20.0 - 21.0)!
    (
        "s05_narr", "narrator", 21.15, 3.60,
        "अंधेरे में दीवार पर बना साया गायब हो गया।",
        +10, -14,
        "Andhere mein deewar par bana saaya gaayab ho gaya.",
        ["saaya", "gaayab"],
    ),
    (
        "s06_narr", "narrator", 25.45, 4.20,
        "डर के मारे आरव ने तुरंत इमरजेंसी लैंप जला दिया।",
        +8, -13,
        "Darr ke maare Aarav ne turant emergency lamp jala diya.",
        ["emergency", "lamp"],
    ),
    (
        "s07_narr", "narrator", 30.25, 4.35,
        "वो बिल्कुल स्थिर था... लेकिन उसका साया हिल रहा था।",
        +4, -14,
        "Woh bilkul sthir tha... lekin uska saaya hil raha tha.",
        ["sthir", "saaya", "hil"],
    ),
    (
        "s08_narr", "narrator", 35.30, 4.25,
        "उसने स्विच बंद करना चाहा। उसका हाथ रुक गया।",
        +6, -13,
        "Usne switch band karna chaha. Uska haath ruk gaya.",
        ["haath", "ruk", "gaya."],
    ),
    (
        "s09_narr", "narrator", 40.30, 4.35,
        "ग्यारह सैंतालीस। फ़ोन पर आउटगोइंग कॉल था... तारीख़ कल रात की।",
        +10, -14,
        "11:47. Phone par outgoing call tha... tareekh kal raat ki.",
        ["11:47.", "outgoing", "kal", "raat"],
    ),
    (
        "s10_phone", "aarav_past", 45.45, 1.55,
        "हेलो? कौन?",
        -2, -2,
        "\"Hello? Kaun?\"",
        ["\"Hello?", "Kaun?\""],
    ),
    (
        "s10_narr", "narrator", 47.15, 2.65,
        "दूसरी तरफ़ से उसकी अपनी आवाज़ आई।",
        +12, -13,
        "Doosri taraf se uski apni awaaz aayi.",
        ["apni", "awaaz"],
    ),
    (
        "s11_narr", "narrator", 50.25, 4.35,
        "आरव चिल्लाना चाहता था, पर उसके होंठ ख़ुद बोलने लगे।",
        +10, -14,
        "Aarav chillana chahta tha, par uske hoth khud bolne lage.",
        ["hoth", "khud", "bolne"],
    ),
]


async def synth_tts(text: str, out_mp3: str, rate_pct: int, pitch_hz: int):
    if os.path.exists(out_mp3) and os.path.getsize(out_mp3) > 1500:
        return
    rate_str = f"{rate_pct:+d}%"
    pitch_str = f"{pitch_hz:+d}Hz"
    last_err = None
    for attempt in range(5):
        try:
            comm = edge_tts.Communicate(text, VOICE_ID, rate=rate_str, pitch=pitch_str)
            await asyncio.wait_for(comm.save(out_mp3), timeout=15.0)
            if os.path.exists(out_mp3) and os.path.getsize(out_mp3) > 1500:
                await asyncio.sleep(0.55)
                return
        except Exception as e:
            last_err = e
            wait_s = 1.0 + attempt * 1.0
            print(f"    [retry {attempt+1}/5 after {e.__class__.__name__}, waiting {wait_s:.1f}s]", flush=True)
            await asyncio.sleep(wait_s)
    # Fallback to gTTS Hindi only if edge-tts repeatedly fails
    print(f"    [fallback gTTS for line after edge-tts error: {last_err}]")
    from gtts import gTTS
    gTTS(text=text, lang="hi", tld="co.in").save(out_mp3)


def mp3_to_mono_f32(mp3_path: str) -> np.ndarray:
    wav_tmp = mp3_path + ".tmp.wav"
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", mp3_path, "-ar", str(SR), "-ac", "1", wav_tmp],
        check=True,
    )
    data, _ = sf.read(wav_tmp, dtype="float32")
    os.remove(wav_tmp)
    # Trim leading/trailing silence tightly
    thr = 0.008
    nz = np.where(np.abs(data) > thr)[0]
    if len(nz) > 0:
        pad = int(0.03 * SR)
        data = data[max(0, nz[0] - pad):min(len(data), nz[-1] + pad)]
    return data


def apply_narrator_fx(x: np.ndarray) -> np.ndarray:
    """Deep cinematic close-mic thriller narrator EQ + subtle dark room reverb."""
    # High-pass 65Hz to remove rumble
    b, a = signal.butter(2, 65 / (SR / 2), btype="high")
    y = signal.lfilter(b, a, x)
    # Warm low-shelf boost ~160Hz
    b_lo, a_lo = signal.butter(2, 220 / (SR / 2), btype="low")
    y = y + 0.28 * signal.lfilter(b_lo, a_lo, y)
    # Gentle presence lift ~3kHz
    b_p, a_p = signal.butter(2, [2200 / (SR / 2), 4500 / (SR / 2)], btype="band")
    y = y + 0.16 * signal.lfilter(b_p, a_p, y)
    # Subtle soft compression
    y = np.tanh(y * 1.45) / np.tanh(1.45)
    # Very subtle short dark room reflection
    ir_len = int(0.18 * SR)
    out = np.zeros(len(y) + ir_len, dtype=np.float32)
    out[:len(y)] += y
    for d_ms, gain in [(23, 0.09), (47, 0.06), (89, 0.035), (131, 0.02)]:
        d = int(d_ms * 0.001 * SR)
        out[d:d + len(y)] += y * gain
    # Normalize peak to 0.88
    pk = np.max(np.abs(out)) + 1e-6
    return (out / pk * 0.88).astype(np.float32)


def apply_telephone_fx(x: np.ndarray, add_static: float = 0.018) -> np.ndarray:
    """Authentic smartphone earpiece/caller bandpass (340-3100Hz) + gentle saturation + faint line crackle."""
    sos = signal.butter(4, [340, 3100], btype="band", fs=SR, output="sos")
    y = signal.sosfilt(sos, x)
    # Mild mid peak ~1.4kHz for nasal telephone realism
    sos_m = signal.butter(2, [1050, 1950], btype="band", fs=SR, output="sos")
    y = y + 0.45 * signal.sosfilt(sos_m, y)
    # Subtle overdrive/codec grit
    pk = np.max(np.abs(y)) + 1e-6
    y = y / pk
    y = np.tanh(y * 2.4) / np.tanh(2.4)
    # Faint carrier static + occasional micro-interference dropout
    rng = np.random.default_rng(77)
    static = signal.sosfilt(sos, rng.normal(0, 1, len(y)).astype(np.float32))
    static = static / (np.max(np.abs(static)) + 1e-6) * add_static
    # Tiny 12ms dropout glitch mid-call
    env = np.ones(len(y), dtype=np.float32)
    if len(y) > int(1.8 * SR):
        g0 = int(len(y) * 0.56)
        env[g0:g0 + int(0.014 * SR)] = 0.35
    y = y * env + static
    # Very slight room bleed
    pk2 = np.max(np.abs(y)) + 1e-6
    return (y / pk2 * 0.82).astype(np.float32)


def apply_possessed_room_fx(x: np.ndarray) -> np.ndarray:
    """
    Scene 12: EXACT SAME master recording as Scene 02, now spoken LIVE in the dark apartment
    by Aarav under the Shadow's control — crisp room voice + eerie quiet low shadow double +
    subtle phone mic bleed echo connecting directly to Scene 02!
    """
    sos_hp = signal.butter(2, 70, btype="high", fs=SR, output="sos")
    dry = signal.sosfilt(sos_hp, x)
    dry = dry / (np.max(np.abs(dry)) + 1e-6)

    # Tiny pitch-dark low-passed shadow undertone (slightly offset 18ms)
    sos_lp = signal.butter(3, 420, btype="low", fs=SR, output="sos")
    shadow_bed = signal.sosfilt(sos_lp, dry)

    # Subtle telephone mic bleed ghost (ties acoustically to Scene 02!)
    sos_tel = signal.butter(3, [450, 2700], btype="band", fs=SR, output="sos")
    tel_ghost = signal.sosfilt(sos_tel, dry)

    pad = int(0.28 * SR)
    out = np.zeros(len(dry) + pad, dtype=np.float32)
    out[:len(dry)] += dry * 0.86
    d_sh = int(0.018 * SR)
    out[d_sh:d_sh + len(dry)] += shadow_bed * 0.22
    d_tel = int(0.065 * SR)
    out[d_tel:d_tel + len(dry)] += tel_ghost * 0.14
    # Subtle haunting apartment reverb
    for d_ms, g in [(31, 0.10), (74, 0.065), (140, 0.035)]:
        dd = int(d_ms * 0.001 * SR)
        out[dd:dd + len(dry)] += dry * g

    pk = np.max(np.abs(out)) + 1e-6
    return (out / pk * 0.90).astype(np.float32)


def time_stretch_ffmpeg(x: np.ndarray, target_dur: float) -> np.ndarray:
    """Clean pitch-preserving FFmpeg atempo adjustment when a line is slightly over budget."""
    cur_dur = len(x) / SR
    tempo = cur_dur / target_dur
    if abs(tempo - 1.0) < 0.02:
        return x
    in_w = "/tmp/_ts_in.wav"
    out_w = "/tmp/_ts_out.wav"
    sf.write(in_w, x, SR)
    tempo_clamped = max(0.75, min(1.45, tempo))
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", in_w, "-filter:a", f"atempo={tempo_clamped:.4f}", "-ar", str(SR), out_w],
        check=True,
    )
    y, _ = sf.read(out_w, dtype="float32")
    os.remove(in_w)
    os.remove(out_w)
    return y


def compute_lipsync_frames(audio: np.ndarray, start_sec: float, total_frames: int = 1800):
    """Extract deterministic 30fps lip-sync viseme weights strictly during Scene 12 dialogue."""
    # Pre-filter into low vowel (200-800Hz), mid vowel (800-2200Hz), sibilant/high (2800-7000Hz)
    low = signal.sosfilt(signal.butter(2, [200, 800], btype="band", fs=SR, output="sos"), audio)
    mid = signal.sosfilt(signal.butter(2, [800, 2200], btype="band", fs=SR, output="sos"), audio)
    hi = signal.sosfilt(signal.butter(2, [2800, 7000], btype="band", fs=SR, output="sos"), audio)

    rms_all = np.sqrt(np.mean(audio ** 2)) + 1e-6
    win = int(SR / FPS)
    frames = {}
    start_f = int(round(start_sec * FPS))
    dur_f = int(math.ceil(len(audio) / SR * FPS))

    raw_jaw = []
    raw_aa = []
    raw_o = []
    raw_e = []
    raw_ss = []
    for k in range(dur_f):
        i0 = k * win
        i1 = min(len(audio), i0 + int(win * 1.4))
        if i0 >= len(audio):
            break
        seg = audio[i0:i1]
        r = float(np.sqrt(np.mean(seg ** 2))) / (rms_all * 2.1)
        rl = float(np.sqrt(np.mean(low[i0:i1] ** 2))) / (rms_all * 1.9)
        rm = float(np.sqrt(np.mean(mid[i0:i1] ** 2))) / (rms_all * 1.5)
        rh = float(np.sqrt(np.mean(hi[i0:i1] ** 2))) / (rms_all * 1.1)
        gate = 1.0 if r > 0.14 else 0.0
        # Possessed calm delivery -> controlled jaw amplitude (not exaggerated yelling!)
        raw_jaw.append(min(0.42, r * 0.48) * gate)
        raw_aa.append(min(0.48, rl * 0.45) * gate)
        raw_o.append(min(0.36, max(0.0, rl - rm * 0.7) * 0.55) * gate)
        raw_e.append(min(0.38, rm * 0.42) * gate)
        raw_ss.append(min(0.32, rh * 0.45) * gate)

    # Smooth slightly with 3-frame moving kernel for natural film lip inertia
    def smooth(arr):
        if not arr:
            return []
        a = np.array(arr, dtype=np.float32)
        ker = np.array([0.25, 0.5, 0.25], dtype=np.float32)
        return np.convolve(a, ker, mode="same").tolist()

    sj, saa, so, se, sss = map(smooth, (raw_jaw, raw_aa, raw_o, raw_e, raw_ss))
    for k in range(len(sj)):
        fidx = start_f + k
        if 1650 <= fidx < total_frames:
            frames[str(fidx)] = {
                "jaw": round(sj[k], 3),
                "aa": round(saa[k], 3),
                "o": round(so[k], 3),
                "e": round(se[k], 3),
                "ss": round(sss[k], 3),
            }
    return frames


def place_stereo(buf: np.ndarray, mono: np.ndarray, start_sec: float, gain: float = 1.0, pan: float = 0.0):
    """Mix mono signal into stereo buffer buf (N, 2) with equal-power pan in [-1, 1]."""
    i0 = int(round(start_sec * SR))
    if i0 < 0:
        mono = mono[-i0:]
        i0 = 0
    n = min(len(mono), len(buf) - i0)
    if n <= 0:
        return
    ang = (pan + 1.0) * 0.25 * math.pi
    gl = math.cos(ang) * gain
    gr = math.sin(ang) * gain
    buf[i0:i0 + n, 0] += mono[:n] * gl
    buf[i0:i0 + n, 1] += mono[:n] * gr


def synth_breath(dur: float, seed: int, pitch_shift: float = 1.0, raspy: float = 0.2) -> np.ndarray:
    """Realistic organic inhale + exhale breath using formant-filtered noise."""
    rng = np.random.default_rng(seed)
    n = int(dur * SR)
    t = np.linspace(0, dur, n, dtype=np.float32)
    noise = rng.normal(0, 1, n).astype(np.float32)
    # Inhale first 42%, brief hold, exhale 50%
    inh = np.exp(-((t - dur * 0.22) / (dur * 0.14)) ** 2) * 0.85
    exh = np.exp(-((t - dur * 0.68) / (dur * 0.18)) ** 2) * 1.0
    # Dual vocal-tract formants
    f1 = signal.sosfilt(signal.butter(2, [320 * pitch_shift, 780 * pitch_shift], btype="band", fs=SR, output="sos"), noise)
    f2 = signal.sosfilt(signal.butter(2, [1100 * pitch_shift, 2200 * pitch_shift], btype="band", fs=SR, output="sos"), noise)
    f3 = signal.sosfilt(signal.butter(2, [2600 * pitch_shift, 4400 * pitch_shift], btype="band", fs=SR, output="sos"), noise)
    y = (f1 * 0.55 + f2 * 0.35 + f3 * (0.18 + raspy * 0.25)) * (inh + exh)
    pk = np.max(np.abs(y)) + 1e-6
    return (y / pk).astype(np.float32)


def synth_heartbeat(intensity: float = 1.0) -> np.ndarray:
    """Deep cinematic sub-bass lub-dub heartbeat."""
    dur = 0.65
    n = int(dur * SR)
    t = np.linspace(0, dur, n, dtype=np.float32)
    # Lub at 0.04s, Dub at 0.23s
    lub_t = np.maximum(0, t - 0.04)
    lub_f = 58.0 * np.exp(-lub_t * 14.0) + 32.0
    lub = np.sin(2 * np.pi * np.cumsum(lub_f) / SR) * np.exp(-lub_t * 18.0) * (t >= 0.04)

    dub_t = np.maximum(0, t - 0.23)
    dub_f = 50.0 * np.exp(-dub_t * 16.0) + 28.0
    dub = np.sin(2 * np.pi * np.cumsum(dub_f) / SR) * np.exp(-dub_t * 21.0) * (t >= 0.23) * 0.72

    y = (lub + dub) * intensity
    return y.astype(np.float32)


def synth_phone_vibration(dur: float = 0.68) -> np.ndarray:
    """Authentic smartphone ERM/haptic buzz rattling against a dark wooden desk."""
    n = int(dur * SR)
    t = np.linspace(0, dur, n, dtype=np.float32)
    # Smooth fast attack/release envelope
    att = np.clip(t / 0.025, 0, 1)
    rel = np.clip((dur - t) / 0.035, 0, 1)
    env = att * rel * (0.92 + 0.08 * np.sin(2 * np.pi * 24.0 * t))
    # Motor fundamental ~165Hz + wooden table rattle harmonics
    buzz = (
        0.55 * np.sin(2 * np.pi * 158.0 * t)
        + 0.30 * np.sin(2 * np.pi * 316.0 * t + 0.4)
        + 0.16 * np.sin(2 * np.pi * 474.0 * t)
        + 0.22 * np.sin(2 * np.pi * 79.0 * t)  # desk cavity thump
    )
    rng = np.random.default_rng(12)
    rattle = signal.sosfilt(signal.butter(2, [220, 1400], btype="band", fs=SR, output="sos"), rng.normal(0, 1, n).astype(np.float32))
    rattle = rattle / (np.max(np.abs(rattle)) + 1e-6) * 0.28
    y = np.tanh((buzz + rattle) * 1.4) * env
    return (y / (np.max(np.abs(y)) + 1e-6)).astype(np.float32)


def synth_soundtrack() -> np.ndarray:
    """Build complete 60.000s stereo atmospheric thriller score & frame-synced SFX."""
    st = np.zeros((TOTAL_SAMPLES, 2), dtype=np.float32)
    t = np.linspace(0, DURATION, TOTAL_SAMPLES, endpoint=False, dtype=np.float32)
    rng = np.random.default_rng(2026)

    # --- 1. CONTINUOUS EVOLVING DARK ATMOSPHERIC DRONE ---
    # Deep D1 / Eb1 / A1 moody psychological thriller drone (muted during Scene 05 silence & Scene 10 reveal!)
    f_base = 36.71  # D1
    drone_l = (
        0.48 * np.sin(2 * np.pi * f_base * t + 0.2 * np.sin(0.35 * t))
        + 0.28 * np.sin(2 * np.pi * (f_base * 1.501) * t + 0.4)
        + 0.16 * np.sin(2 * np.pi * (f_base * 2.003) * t + 0.3 * np.sin(0.22 * t))
        + 0.10 * np.sin(2 * np.pi * (f_base * 2.118) * t)  # eerie minor 2nd tension above octave
    )
    drone_r = (
        0.48 * np.sin(2 * np.pi * (f_base * 0.998) * t + 0.2 * np.cos(0.31 * t))
        + 0.28 * np.sin(2 * np.pi * (f_base * 1.498) * t + 1.1)
        + 0.16 * np.sin(2 * np.pi * (f_base * 1.997) * t + 0.3 * np.cos(0.19 * t))
        + 0.10 * np.sin(2 * np.pi * (f_base * 2.124) * t + 0.8)
    )
    # Filtered dark pink air pad
    air = signal.sosfilt(signal.butter(2, [90, 460], btype="band", fs=SR, output="sos"), rng.normal(0, 1, TOTAL_SAMPLES).astype(np.float32))
    air = air / (np.max(np.abs(air)) + 1e-6) * 0.18

    # Dynamic drama envelope across all 12 scenes (0-60s)
    env_pts_t = [0.0, 4.8, 5.2, 9.8, 10.2, 14.5, 15.0, 19.6, 19.95, 20.02, 21.02, 21.6, 24.8, 25.6, 29.8, 30.2, 34.8, 35.2, 39.8, 40.2, 44.7, 45.1, 49.6, 50.1, 54.8, 55.2, 59.3, 60.0]
    env_pts_v = [0.22, 0.25, 0.20, 0.24, 0.26, 0.32, 0.05, 0.42, 0.02,  0.00,  0.00,  0.14, 0.16, 0.22, 0.30, 0.36, 0.48, 0.50, 0.54, 0.48, 0.52, 0.07, 0.09, 0.44, 0.50, 0.36, 0.24, 0.22]
    drone_env = np.interp(t, env_pts_t, env_pts_v).astype(np.float32)

    st[:, 0] += (drone_l + air) * drone_env * 0.42
    st[:, 1] += (drone_r - air * 0.7) * drone_env * 0.42

    # --- 2. SCENE 01 (0-5s): Phone vibration, ticking clock ---
    vib = synth_phone_vibration(0.68)
    for vt in [0.08, 1.58, 3.08]:
        place_stereo(st, vib, vt, gain=0.40, pan=-0.05)
    # Match vibration phase at VERY END of Scene 12 (loop bridge into 0.08s!)
    vib_loop = synth_phone_vibration(0.32)
    place_stereo(st, vib_loop, 59.68, gain=0.22, pan=-0.05)

    # Crisp soft clock tick (Scenes 01, 04, 09)
    def make_tick(hi=True):
        tn = int(0.035 * SR)
        tt = np.linspace(0, 0.035, tn, dtype=np.float32)
        f = 2400.0 if hi else 1950.0
        tk = np.sin(2 * np.pi * f * tt) * np.exp(-tt * 190.0)
        tk += rng.normal(0, 0.35, tn).astype(np.float32) * np.exp(-tt * 260.0)
        return tk

    tick_hi, tick_lo = make_tick(True), make_tick(False)
    for sec in range(0, 60):
        if sec in range(0, 5) or sec in range(15, 20) or sec in range(40, 45):
            gain_tk = 0.14 if sec < 5 else (0.11 if sec < 20 else 0.16)
            place_stereo(st, tick_hi if sec % 2 == 0 else tick_lo, sec + 0.02, gain=gain_tk, pan=0.28)

    # --- 3. SCENE 02 (5-10s): Call connect click, interference, faint double breathing ---
    # Soft phone answer swipe/connect chirp at 5.10s
    cn = int(0.09 * SR)
    ct = np.linspace(0, 0.09, cn, dtype=np.float32)
    conn = np.sin(2 * np.pi * 680 * ct) * np.exp(-ct * 42) * 0.25
    place_stereo(st, conn, 5.12, gain=0.35, pan=0.1)
    # Faint interference bed during call
    int_n = int(4.6 * SR)
    interf = signal.sosfilt(signal.butter(2, [700, 3400], btype="band", fs=SR, output="sos"), rng.normal(0, 1, int_n).astype(np.float32))
    interf = interf / (np.max(np.abs(interf)) + 1e-6)
    place_stereo(st, interf, 5.2, gain=0.045, pan=0.15)
    # Subtle overlapping breath under Scene 02
    b_a = synth_breath(1.65, seed=31, pitch_shift=1.0, raspy=0.15)
    b_s = synth_breath(1.90, seed=32, pitch_shift=0.72, raspy=0.55)
    place_stereo(st, b_a, 6.4, gain=0.11, pan=-0.12)
    place_stereo(st, b_s, 6.75, gain=0.10, pan=0.22)

    # --- 4. SCENE 03 (10-15s): TWO OVERLAPPING BREATHS, heartbeat, abrupt disconnect tone ---
    double_breath_a = synth_breath(1.55, seed=41, pitch_shift=1.05, raspy=0.20)
    double_breath_s = synth_breath(1.85, seed=42, pitch_shift=0.68, raspy=0.65)
    # Save reusable double-breath motif for Scene 11 callback!
    sf.write(os.path.join(SFX_DIR, "double_breath_aarav.wav"), double_breath_a, SR)
    sf.write(os.path.join(SFX_DIR, "double_breath_shadow.wav"), double_breath_s, SR)

    place_stereo(st, double_breath_a, 10.4, gain=0.22, pan=-0.18)
    place_stereo(st, double_breath_s, 10.75, gain=0.25, pan=0.28)
    place_stereo(st, double_breath_a, 12.15, gain=0.24, pan=-0.16)
    place_stereo(st, double_breath_s, 12.48, gain=0.28, pan=0.30)

    hb = synth_heartbeat(1.0)
    for ht in [10.6, 11.55, 12.45, 13.30]:
        place_stereo(st, hb, ht, gain=0.36, pan=0.0)

    # Abrupt Indian telephone disconnect tone (3 short 425Hz beeps + cutoff click) at 13.85s
    for bi in range(3):
        bt0 = 13.88 + bi * 0.30
        bn = int(0.18 * SR)
        bt = np.linspace(0, 0.18, bn, dtype=np.float32)
        beep = np.sin(2 * np.pi * 425.0 * bt) * np.clip(bt / 0.005, 0, 1) * np.clip((0.18 - bt) / 0.005, 0, 1)
        place_stereo(st, beep, bt0, gain=0.28, pan=0.08)

    # --- 5. SCENE 04 (15-20s): Electrical 50Hz ceiling light flicker buzz + power-out clunk ---
    fl_t_ranges = [
        (15.40, 15.65, 0.18),
        (16.10, 16.48, 0.24),
        (16.90, 17.05, 0.22),
        (17.55, 18.05, 0.30),
        (18.30, 18.45, 0.28),
        (18.85, 19.35, 0.36),
    ]
    for t0, t1, g in fl_t_ranges:
        dn = int((t1 - t0) * SR)
        tt = np.linspace(0, t1 - t0, dn, dtype=np.float32)
        buzz50 = (
            0.45 * np.sin(2 * np.pi * 100 * tt)
            + 0.32 * np.sin(2 * np.pi * 200 * tt)
            + 0.22 * np.sin(2 * np.pi * 300 * tt)
            + 0.18 * np.sin(2 * np.pi * 500 * tt)
        )
        crackle = signal.sosfilt(signal.butter(2, [1800, 6500], btype="band", fs=SR, output="sos"), rng.normal(0, 1, dn).astype(np.float32))
        crackle = crackle / (np.max(np.abs(crackle)) + 1e-6) * 0.45
        env_f = np.clip(tt / 0.008, 0, 1) * np.clip((t1 - t0 - tt) / 0.008, 0, 1)
        place_stereo(st, (buzz50 + crackle) * env_f, t0, gain=g, pan=0.0)
    # Sharp power cutoff thump at 19.45s
    pn = int(0.28 * SR)
    pt = np.linspace(0, 0.28, pn, dtype=np.float32)
    pow_drop = np.sin(2 * np.pi * (120 * np.exp(-pt * 18) + 28) * pt) * np.exp(-pt * 12)
    pow_click = rng.normal(0, 1, pn).astype(np.float32) * np.exp(-pt * 140) * 0.55
    place_stereo(st, pow_drop + pow_click, 19.45, gain=0.45, pan=0.0)

    # --- 6. SCENE 05 (20-25s): STRICT 1.0s COMPLETE SILENCE (20.00-21.00), then wind & nervous breath ---
    i_s5_0, i_s5_1 = int(20.00 * SR), int(21.00 * SR)
    st[i_s5_0:i_s5_1, :] = 0.0
    # Distant hollow night wind 21.05 - 24.95
    wn = int(3.9 * SR)
    wt = np.linspace(0, 3.9, wn, dtype=np.float32)
    w_noise = rng.normal(0, 1, wn).astype(np.float32)
    w1 = signal.sosfilt(signal.butter(3, [180, 380], btype="band", fs=SR, output="sos"), w_noise)
    w2 = signal.sosfilt(signal.butter(3, [420, 680], btype="band", fs=SR, output="sos"), w_noise)
    w_env = np.clip(wt / 0.6, 0, 1) * np.clip((3.9 - wt) / 0.4, 0, 1) * (0.65 + 0.35 * np.sin(2 * np.pi * 0.38 * wt))
    wind = (w1 * 0.7 + w2 * 0.3)
    wind = wind / (np.max(np.abs(wind)) + 1e-6) * w_env
    place_stereo(st, wind, 21.05, gain=0.20, pan=-0.35)
    # Nervous shallow breathing
    place_stereo(st, synth_breath(1.15, seed=51, pitch_shift=1.12, raspy=0.18), 21.7, gain=0.16, pan=0.05)
    place_stereo(st, synth_breath(1.05, seed=52, pitch_shift=1.16, raspy=0.22), 23.3, gain=0.18, pan=0.05)

    # --- 7. SCENE 06 (25-30s): Crisp lantern switch click (25.80s), warm hum, barely audible whisper ---
    sn = int(0.06 * SR)
    st_t = np.linspace(0, 0.06, sn, dtype=np.float32)
    sw_click = (
        rng.normal(0, 1, sn).astype(np.float32) * np.exp(-st_t * 280) * 0.9
        + np.sin(2 * np.pi * 1450 * st_t) * np.exp(-st_t * 160) * 0.6
        + np.sin(2 * np.pi * 320 * st_t) * np.exp(-st_t * 95) * 0.5
    )
    place_stereo(st, sw_click, 25.80, gain=0.72, pan=-0.10)
    # Warm LED lantern hum (25.82 - 40.0)
    hn = int(14.0 * SR)
    ht_arr = np.linspace(0, 14.0, hn, dtype=np.float32)
    hum = (0.6 * np.sin(2 * np.pi * 100 * ht_arr) + 0.25 * np.sin(2 * np.pi * 200 * ht_arr)) * np.clip(ht_arr / 0.25, 0, 1)
    place_stereo(st, hum, 25.82, gain=0.045, pan=-0.15)
    # Barely audible eerie supernatural whisper when shadow emerges (27.6 - 29.7)
    wh = synth_breath(2.1, seed=61, pitch_shift=1.45, raspy=0.85) * (0.5 + 0.5 * np.sin(2 * np.pi * 5.2 * np.linspace(0, 2.1, int(2.1 * SR))))
    place_stereo(st, wh.astype(np.float32), 27.6, gain=0.12, pan=0.45)

    # --- 8. SCENE 07 (30-35s): Deep heartbeat & RISING DISSONANT STRINGS (Critical reveal!) ---
    for ht, hg in [(30.3, 0.42), (31.2, 0.46), (32.05, 0.50), (32.85, 0.54), (33.60, 0.58), (34.30, 0.62)]:
        place_stereo(st, hb, ht, gain=hg, pan=0.0)

    # Rising dissonant bowed string cluster (minor 2nd + tritone glissando!)
    str_dur = 4.95
    str_n = int(str_dur * SR)
    str_t = np.linspace(0, str_dur, str_n, dtype=np.float32)
    str_env = np.power(str_t / str_dur, 1.55) * np.clip((str_dur - str_t) / 0.15, 0, 1)
    freqs = [293.66, 311.13, 415.30, 587.33, 622.25]  # D4, Eb4, Ab4, D5, Eb5 horror cluster
    str_l = np.zeros(str_n, dtype=np.float32)
    str_r = np.zeros(str_n, dtype=np.float32)
    for fi, f0 in enumerate(freqs):
        # Slow ominous upward pitch bend + trembling vibrato
        f_inst = f0 * (1.0 + 0.045 * (str_t / str_dur) ** 1.8) + 2.8 * np.sin(2 * np.pi * (5.2 + fi * 0.4) * str_t)
        ph = 2 * np.pi * np.cumsum(f_inst) / SR
        # Sawtooth-like bowed wave (first 6 harmonics)
        wave = sum((1.0 / k) * np.sin(k * ph) for k in range(1, 7))
        if fi % 2 == 0:
            str_l += wave
            str_r += wave * 0.55
        else:
            str_r += wave
            str_l += wave * 0.55
    sos_str = signal.butter(2, [260, 3200], btype="band", fs=SR, output="sos")
    str_l = signal.sosfilt(sos_str, str_l)
    str_r = signal.sosfilt(sos_str, str_r)
    spk = max(np.max(np.abs(str_l)), np.max(np.abs(str_r))) + 1e-6
    i30 = int(30.05 * SR)
    st[i30:i30 + str_n, 0] += (str_l / spk) * str_env * 0.28
    st[i30:i30 + str_n, 1] += (str_r / spk) * str_env * 0.28

    # --- 9. SCENE 08 (35-40s): Strained breathing, distorted whisper, deep bass rumble ---
    place_stereo(st, synth_breath(1.10, seed=81, pitch_shift=1.18, raspy=0.35), 35.5, gain=0.22, pan=-0.1)
    place_stereo(st, synth_breath(0.95, seed=82, pitch_shift=1.22, raspy=0.45), 37.1, gain=0.25, pan=-0.1)
    place_stereo(st, synth_breath(1.05, seed=83, pitch_shift=1.15, raspy=0.40), 38.6, gain=0.24, pan=-0.1)
    wh2 = synth_breath(2.6, seed=84, pitch_shift=0.82, raspy=0.95) * (0.4 + 0.6 * np.sin(2 * np.pi * 6.8 * np.linspace(0, 2.6, int(2.6 * SR))))
    wh2 = np.tanh(wh2 * 2.5)
    place_stereo(st, wh2.astype(np.float32), 36.2, gain=0.16, pan=0.42)
    # Sub bass rumble
    rn = int(4.6 * SR)
    rt = np.linspace(0, 4.6, rn, dtype=np.float32)
    rumble = signal.sosfilt(signal.butter(3, [28, 85], btype="band", fs=SR, output="sos"), rng.normal(0, 1, rn).astype(np.float32))
    rumble = rumble / (np.max(np.abs(rumble)) + 1e-6) * np.clip(rt / 0.5, 0, 1) * np.clip((4.6 - rt) / 0.4, 0, 1)
    place_stereo(st, rumble, 35.2, gain=0.38, pan=0.0)

    # --- 10. SCENE 09 (40-45s): Outgoing call tone, digital temporal glitch, accelerating heartbeat ---
    # Indian outgoing ringback (400Hz + 425Hz dual-pulse: 0.4s ON, 0.2s OFF, 0.4s ON)
    for rt0 in [41.15, 41.75, 43.35, 43.95]:
        rn_t = int(0.36 * SR)
        rtt = np.linspace(0, 0.36, rn_t, dtype=np.float32)
        ring = (0.5 * np.sin(2 * np.pi * 400 * rtt) + 0.5 * np.sin(2 * np.pi * 425 * rtt))
        ring *= np.clip(rtt / 0.01, 0, 1) * np.clip((0.36 - rtt) / 0.01, 0, 1)
        place_stereo(st, ring, rt0, gain=0.20, pan=0.05)

    # Digital temporal distortion glitch bursts (synced with Manim overlay!)
    for gt0, gd in [(40.45, 0.14), (41.95, 0.18), (43.10, 0.12), (44.40, 0.22)]:
        gn = int(gd * SR)
        g_raw = rng.normal(0, 1, gn).astype(np.float32)
        # Bit-crushed / stepped glitch sweeps
        step = max(8, int(SR / 1800))
        g_step = np.repeat(g_raw[::step], step)[:gn]
        gt_arr = np.linspace(0, gd, gn, dtype=np.float32)
        sweep = np.sin(2 * np.pi * (1600 - 1200 * gt_arr / gd) * gt_arr) * 0.45
        genv = np.sin(np.pi * gt_arr / gd)
        place_stereo(st, (g_step * 0.55 + sweep) * genv, gt0, gain=0.22, pan=float(rng.uniform(-0.4, 0.4)))

    # Accelerating heartbeat
    for ht in [40.4, 41.20, 41.92, 42.58, 43.18, 43.72, 44.22, 44.68]:
        place_stereo(st, hb, ht, gain=0.45, pan=0.0)

    # --- 11. SCENE 10 (45-50s): Most background music REMOVED to spotlight "Hello? Kaun?" ---
    # Soft phone pickup rustle at 45.10s, tiny line click at 45.35s
    place_stereo(st, conn * 0.6, 45.35, gain=0.22, pan=-0.05)
    # Single faint low heartbeat after the realization
    place_stereo(st, hb, 47.6, gain=0.28, pan=0.0)
    place_stereo(st, hb, 48.6, gain=0.34, pan=0.0)

    # --- 12. SCENE 11 (50-55s): EXACT SAME overlapping breaths from Scene 03, reversed strings, bass impact ---
    place_stereo(st, double_breath_a, 50.35, gain=0.24, pan=-0.18)
    place_stereo(st, double_breath_s, 50.70, gain=0.28, pan=0.28)
    place_stereo(st, double_breath_a, 52.35, gain=0.24, pan=-0.16)
    place_stereo(st, double_breath_s, 52.68, gain=0.30, pan=0.30)

    # Reversed strings swell building into a deep cinematic bass impact at 54.65s!
    rev_l = (str_l / spk)[::-1][:int(4.2 * SR)]
    rev_r = (str_r / spk)[::-1][:int(4.2 * SR)]
    rev_env = np.power(np.linspace(0, 1, len(rev_l), dtype=np.float32), 2.2)
    i50 = int(50.45 * SR)
    st[i50:i50 + len(rev_l), 0] += rev_l * rev_env * 0.30
    st[i50:i50 + len(rev_r), 1] += rev_r * rev_env * 0.30

    # Controlled cinematic bass impact at 54.65s (transition to Scene 12 twist!)
    imp_dur = 1.35
    imp_n = int(imp_dur * SR)
    imp_t = np.linspace(0, imp_dur, imp_n, dtype=np.float32)
    imp_f = 95.0 * np.exp(-imp_t * 6.5) + 28.0
    imp = np.sin(2 * np.pi * np.cumsum(imp_f) / SR) * np.exp(-imp_t * 3.1)
    imp += rng.normal(0, 0.25, imp_n).astype(np.float32) * np.exp(-imp_t * 32.0)
    imp = np.tanh(imp * 1.4)
    place_stereo(st, imp, 54.65, gain=0.60, pan=0.0)

    # --- 13. SCENE 12 (55-60s): Eerie temporal warp shimmer + seamless loop back to Scene 01 ---
    for gt0, gd in [(58.55, 0.16), (59.25, 0.24)]:
        gn = int(gd * SR)
        gt_arr = np.linspace(0, gd, gn, dtype=np.float32)
        warp = np.sin(2 * np.pi * (420 + 900 * (gt_arr / gd) ** 2) * gt_arr) * np.sin(np.pi * gt_arr / gd)
        place_stereo(st, warp, gt0, gain=0.14, pan=0.0)
    # Soft fade-in first 20ms & fade-out last 15ms to guarantee zero click at loop seam
    fi = int(0.02 * SR)
    st[:fi] *= np.linspace(0, 1, fi, dtype=np.float32)[:, None]
    st[-fi:] *= np.linspace(1, 0, fi, dtype=np.float32)[:, None]

    # Soft peak limit
    pk = np.max(np.abs(st)) + 1e-6
    if pk > 0.92:
        st = st / pk * 0.92
    return st


def fmt_srt_time(sec: float) -> str:
    sec = max(0.0, sec)
    ms = int(round((sec - int(sec)) * 1000))
    s = int(sec) % 60
    m = (int(sec) // 60) % 60
    h = int(sec) // 3600
    if ms >= 1000:
        ms = 0
        s += 1
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


async def main():
    print("=== Synthesizing Hindi Narration & Dialogue via edge-tts (hi-IN-MadhurNeural) ===")
    narr_track = np.zeros((TOTAL_SAMPLES, 2), dtype=np.float32)
    speech_mask = np.zeros(TOTAL_SAMPLES, dtype=np.float32)
    subtitle_entries = []
    aarav_master_raw = None
    aarav_master_dur = 0.0

    for item in LINES:
        lid, role, start_s, max_dur, text_hi, rate_pct, pitch_hz, sub_text, emph = item
        mp3_path = os.path.join(VOICE_DIR, f"{lid}.mp3")
        await synth_tts(text_hi, mp3_path, rate_pct, pitch_hz)
        raw = mp3_to_mono_f32(mp3_path)
        dur = len(raw) / SR
        if dur > max_dur:
            print(f"  {lid}: {dur:.2f}s > {max_dur:.2f}s, gentle pitch-preserving atempo fit...")
            raw = time_stretch_ffmpeg(raw, max_dur - 0.05)
            dur = len(raw) / SR
        print(f"  {lid:22s} | role={role:10s} | start={start_s:5.2f}s | dur={dur:4.2f}s (max {max_dur:.2f}s)")

        if lid == "aarav_warning_master":
            # Save the clean master recording reused in BOTH Scene 02 & Scene 12!
            aarav_master_raw = raw.copy()
            aarav_master_dur = dur
            sf.write(os.path.join(VOICE_DIR, "aarav_warning_master.wav"), raw, SR)

            # Scene 02: Telephone-processed version!
            s02_proc = apply_telephone_fx(raw, add_static=0.020)
            sf.write(os.path.join(VOICE_DIR, "scene02_dialogue.wav"), s02_proc, SR)
            place_stereo(narr_track, s02_proc, start_s, gain=0.92, pan=0.04)
            i0 = int(start_s * SR)
            i1 = min(TOTAL_SAMPLES, i0 + len(s02_proc))
            speech_mask[i0:i1] = np.maximum(speech_mask[i0:i1], np.abs(s02_proc[:i1 - i0]))
            subtitle_entries.append({
                "id": "s02",
                "scene": 2,
                "speaker": "phone",
                "startSec": round(start_s, 3),
                "endSec": round(start_s + len(s02_proc) / SR, 3),
                "startFrame": int(round(start_s * FPS)),
                "endFrame": int(round((start_s + len(s02_proc) / SR) * FPS)),
                "text": sub_text,
                "emphasis": emph,
            })
        elif role == "aarav_past":
            proc = apply_telephone_fx(raw, add_static=0.016)
            sf.write(os.path.join(VOICE_DIR, f"{lid}.wav"), proc, SR)
            place_stereo(narr_track, proc, start_s, gain=0.95, pan=0.04)
            i0 = int(start_s * SR)
            i1 = min(TOTAL_SAMPLES, i0 + len(proc))
            speech_mask[i0:i1] = np.maximum(speech_mask[i0:i1], np.abs(proc[:i1 - i0]))
            subtitle_entries.append({
                "id": lid,
                "scene": 10,
                "speaker": "phone",
                "startSec": round(start_s, 3),
                "endSec": round(start_s + len(proc) / SR, 3),
                "startFrame": int(round(start_s * FPS)),
                "endFrame": int(round((start_s + len(proc) / SR) * FPS)),
                "text": sub_text,
                "emphasis": emph,
            })
        else:
            proc = apply_narrator_fx(raw)
            sf.write(os.path.join(VOICE_DIR, f"{lid}.wav"), proc, SR)
            place_stereo(narr_track, proc, start_s, gain=0.96, pan=0.0)
            i0 = int(start_s * SR)
            i1 = min(TOTAL_SAMPLES, i0 + len(proc))
            speech_mask[i0:i1] = np.maximum(speech_mask[i0:i1], np.abs(proc[:i1 - i0]))
            scene_num = int(start_s // 5) + 1
            subtitle_entries.append({
                "id": lid,
                "scene": scene_num,
                "speaker": "narrator",
                "startSec": round(start_s, 3),
                "endSec": round(start_s + len(proc) / SR, 3),
                "startFrame": int(round(start_s * FPS)),
                "endFrame": int(round((start_s + len(proc) / SR) * FPS)),
                "text": sub_text,
                "emphasis": emph,
            })

    # Scene 12: EXACT SAME master audio recording as Scene 02, live possessed spatial processing!
    s12_start = 55.20
    # Ensure it ends cleanly by 59.15s so final 0.85s match-cut into Scene 01 breathes visually
    s12_src = aarav_master_raw
    if len(s12_src) / SR > 3.85:
        s12_src = time_stretch_ffmpeg(s12_src, 3.80)
    s12_proc = apply_possessed_room_fx(s12_src)
    sf.write(os.path.join(VOICE_DIR, "scene12_dialogue.wav"), s12_proc, SR)
    place_stereo(narr_track, s12_proc, s12_start, gain=0.98, pan=0.0)
    i0 = int(s12_start * SR)
    i1 = min(TOTAL_SAMPLES, i0 + len(s12_proc))
    speech_mask[i0:i1] = np.maximum(speech_mask[i0:i1], np.abs(s12_proc[:i1 - i0]))
    subtitle_entries.append({
        "id": "s12",
        "scene": 12,
        "speaker": "aarav_possessed",
        "startSec": round(s12_start, 3),
        "endSec": round(min(59.15, s12_start + len(s12_src) / SR), 3),
        "startFrame": int(round(s12_start * FPS)),
        "endFrame": int(round(min(59.15, s12_start + len(s12_src) / SR) * FPS)),
        "text": "Main kal ka Aarav hoon. Kal isi waqt light band mat karna.",
        "emphasis": ["kal", "light", "band", "mat", "karna."],
    })
    print(f"  s12_dialogue (SAME MASTER) | start={s12_start:.2f}s | dur={len(s12_src)/SR:.2f}s")

    # Extract 30fps lip-sync JSON strictly for Scene 12 (Aarav speaking!)
    lipsync = compute_lipsync_frames(s12_src, s12_start, total_frames=1800)
    with open(os.path.join(SRC_AUDIO, "lipsync.json"), "w", encoding="utf-8") as f:
        json.dump(lipsync, f, separators=(",", ":"))
    print(f"  Lip-sync frames exported for Scene 12: {len(lipsync)} active frames")

    # Save output/narration.wav
    narr_wav = os.path.join(OUT_DIR, "narration.wav")
    sf.write(narr_wav, np.clip(narr_track, -0.98, 0.98), SR, subtype="PCM_16")

    # Build soundtrack + SFX
    print("=== Synthesizing 60s Suspense Soundtrack & SFX ===")
    soundtrack = synth_soundtrack()
    st_wav = os.path.join(OUT_DIR, "soundtrack.wav")
    sf.write(st_wav, np.clip(soundtrack, -0.98, 0.98), SR, subtype="PCM_16")

    # Smooth sidechain ducking envelope so narration & dialogue are crystal clear!
    win_duck = int(0.18 * SR)
    duck_smooth = np.convolve(
        (speech_mask > 0.025).astype(np.float32),
        np.ones(win_duck, dtype=np.float32) / win_duck,
        mode="same",
    )
    duck_gain = 1.0 - 0.42 * np.clip(duck_smooth * 2.4, 0.0, 1.0)
    raw_mix = narr_track * 0.95 + soundtrack * duck_gain[:, None] * 0.78
    # Keep Scene 05 first 1.0 second strictly silent (20.00-21.00s)!
    raw_mix[int(20.00 * SR):int(21.00 * SR), :] = 0.0
    raw_mix_wav = "/tmp/raw_mix_48k.wav"
    sf.write(raw_mix_wav, np.clip(raw_mix, -0.99, 0.99), SR, subtype="PCM_24")

    # Loudness-normalize final master mix to -14 LUFS integrated, -1.0 dBTP max true peak via FFmpeg!
    master_wav = os.path.join(OUT_DIR, "master_mix.wav")
    subprocess.run(
        [
            "ffmpeg", "-y", "-loglevel", "error", "-i", raw_mix_wav,
            "-af", "loudnorm=I=-14:TP=-1.0:LRA=9",
            "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s16le",
            master_wav,
        ],
        check=True,
    )
    os.remove(raw_mix_wav)

    # Export SRT subtitle file (output/subtitles.srt)
    srt_path = os.path.join(OUT_DIR, "subtitles.srt")
    with open(srt_path, "w", encoding="utf-8") as f:
        for idx, e in enumerate(subtitle_entries, 1):
            f.write(f"{idx}\n")
            f.write(f"{fmt_srt_time(e['startSec'])} --> {fmt_srt_time(e['endSec'])}\n")
            f.write(f"{e['text']}\n\n")

    # Export TypeScript subtitle data for Remotion overlay
    ts_path = os.path.join(SRC_SUBS, "subtitleData.ts")
    with open(ts_path, "w", encoding="utf-8") as f:
        f.write("export interface SubtitleItem {\n")
        f.write("  id: string;\n")
        f.write("  scene: number;\n")
        f.write("  speaker: 'narrator' | 'phone' | 'aarav_possessed';\n")
        f.write("  startSec: number;\n")
        f.write("  endSec: number;\n")
        f.write("  startFrame: number;\n")
        f.write("  endFrame: number;\n")
        f.write("  text: string;\n")
        f.write("  emphasis: string[];\n")
        f.write("}\n\n")
        f.write("export const SUBTITLES: SubtitleItem[] = ")
        f.write(json.dumps(subtitle_entries, indent=2, ensure_ascii=False))
        f.write(";\n")

    print("=== Audio files generated ===")
    for p in (narr_wav, st_wav, master_wav, srt_path):
        print(f"  {p} ({os.path.getsize(p)//1024} KB)")


if __name__ == "__main__":
    asyncio.run(main())
