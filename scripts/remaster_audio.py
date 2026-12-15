#!/usr/bin/env python3
"""
Wudang Qingyun — Audiophile Audio Remastering & Physical-Modeling SFX Pipeline
==============================================================================
Reproducibly builds all remastered soundtrack stems, seamless stereo ambience
loops, and physically modeled Wudang Daoist SFX from the repo's CC BY 4.0 / CC0
sources + 100% original NumPy/SciPy synthesis.

What this script solves:
  1. Harmonic Key Unification across all 4 active CC BY 4.0 acts:
       - Prologue (Meditation Impromptu 01: C#/F#)  -> -1 semitone -> C / F / G
       - Act 1    (Ripples: C major / A minor)      ->  0 semitone -> C / Am
       - Act 2-3  (Meditation Impromptu 02: Db/Bbm) -> -1 semitone -> C / Am
       - Act 4    (Water Lily: C minor)             -> +2 semitones -> D minor
     Acts 1-3 share C/Am natural diatonic tones (C-D-E-F-G-A-B); Act 4 (D minor, D-E-F-G-A-Bb-C)
     shares 100% of its D-minor pentatonic core (D-F-G-A-C) with C/Am, while keeping Bb strictly
     separate from B natural across act crossfades and pentatonic water chimes.
  2. Dead-Silence Trimming & Two-Pass Linear EBU R128 Mastering (-16.0 LUFS, <= -1.5 dBTP):
     Removes the 2.2s lead-in + 18.9s trailing dead air on Act 4 Water Lily and
     balances all 4 acts to uniform loudness without dynamic pumping.
  3. Seamless Constant-Power Stereo Ambience Loops (stream_lite / wind_lite):
     Rebuilt from the 128 kbps CC0 originals in git commit 1ad03c8 using equal-power
     sin/cos crossfade splicing (eliminating the 15-20 dB loop breathing hole) and
     gentle mono-compatible stereo dispersion on the mountain brook.
  4. Physically Modeled Wudang SFX (100% original DSP, zero copyright risk):
       - bell_lite.mp3   : Deep Ming bronze temple bell (C3 130.8 Hz hum, 9.5s tail)
       - chime_lite.mp3  : Crisp Daoist bronze qing chime (G4/D5 open fifth, 5.2s)
       - wood_mortise.mp3: Aged nanmu hardwood mortise-and-tenon slide & lock foley
       - seal_stamp.mp3  : Heavy stone seal thud onto Xuan paper + subtle qing veil
       - paper_flip.mp3  : Layered fibrous handmade Xuan paper flip foley

Usage:
  python scripts/remaster_audio.py --originals-dir <dir_with_untouched_sources>
"""

import argparse
import json
import math
import os
import re
import subprocess
import sys
import tempfile
import wave
import numpy as np
try:
    from scipy import signal
    from scipy.io import wavfile
except Exception:
    signal = None
    wavfile = None

SR = 44100


def run_cmd(cmd, capture=False):
    res = subprocess.run(
        cmd,
        capture_output=True,
        text=True,
        encoding='utf-8',
        errors='replace',
    )
    if res.returncode != 0:
        raise RuntimeError(f'Command failed ({res.returncode}): {" ".join(cmd)}\n{res.stderr}')
    return res if capture else None


def read_wav_float64(path):
    """Read PCM16/PCM32/float32 WAV cleanly without requiring SciPy."""
    if wavfile is not None:
        sr, data = wavfile.read(path)
        if data.dtype != np.float64:
            if np.issubdtype(data.dtype, np.integer):
                data = data.astype(np.float64) / float(np.iinfo(data.dtype).max)
            else:
                data = data.astype(np.float64)
        if data.ndim == 1:
            data = np.stack([data, data], axis=1)
        return sr, data
    with wave.open(path, 'rb') as wv:
        sr = wv.getframerate()
        ch = wv.getnchannels()
        sw = wv.getsampwidth()
        raw = wv.readframes(wv.getnframes())
    if sw == 2:
        arr = np.frombuffer(raw, dtype=np.int16).astype(np.float64) / 32768.0
    elif sw == 4:
        arr = np.frombuffer(raw, dtype=np.int32).astype(np.float64) / 2147483648.0
    else:
        raise ValueError(f'Unsupported WAV sample width: {sw}')
    if ch == 1:
        arr = np.stack([arr, arr], axis=1)
    else:
        arr = arr.reshape(-1, ch)[:, :2]
    return sr, arr


def write_wav_stereo(path, audio_lr, sr=SR):
    """Write float64 stereo array (N, 2) in [-1, 1] as 16-bit PCM WAV."""
    peak = np.max(np.abs(audio_lr)) + 1e-12
    if peak > 0.999:
        audio_lr = audio_lr * (0.999 / peak)
    pcm = np.clip(np.round(audio_lr * 32767.0), -32768, 32767).astype(np.int16)
    if wavfile is not None:
        wavfile.write(path, sr, pcm)
    else:
        with wave.open(path, 'wb') as wv:
            wv.setnchannels(2)
            wv.setsampwidth(2)
            wv.setframerate(sr)
            wv.writeframes(pcm.tobytes())


def encode_mp3(wav_path, mp3_path, bitrate='160k', title=None, artist=None, comment=None):
    os.makedirs(os.path.dirname(mp3_path), exist_ok=True)
    cmd = [
        'ffmpeg', '-y', '-v', 'error',
        '-i', wav_path,
        '-c:a', 'libmp3lame',
        '-b:a', bitrate,
        '-joint_stereo', '1',
        '-ar', str(SR),
        '-map_metadata', '-1',
    ]
    if title:
        cmd += ['-metadata', f'title={title}']
    if artist:
        cmd += ['-metadata', f'artist={artist}']
    if comment:
        cmd += ['-metadata', f'comment={comment}']
    cmd.append(mp3_path)
    run_cmd(cmd)


def measure_ebur128(path):
    res = run_cmd(
        ['ffmpeg', '-hide_banner', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'],
        capture=True,
    )
    m_i = re.findall(r'I:\s+(-?\d+\.\d+)\s+LUFS', res.stderr)
    m_tp = re.findall(r'Peak:\s+(-?\d+\.\d+)\s+dBFS', res.stderr)
    m_lra = re.findall(r'LRA:\s+(\d+\.\d+)\s+LU', res.stderr)
    return (
        float(m_i[-1]) if m_i else -99.0,
        float(m_tp[-1]) if m_tp else -99.0,
        float(m_lra[-1]) if m_lra else 0.0,
    )


# EBU R128 integrated loudness at/below this is the absolute-gate floor
# (ffmpeg reports -70 LUFS for digital silence), not a real programme:
# applying target-minus-measured gain there would amplify the noise floor
# by 50+ dB and overwrite a good asset with loud hiss while reporting success.
MIN_MEASURABLE_LUFS = -60.0


def require_measurable_loudness(cur_i, src_path):
    if cur_i <= MIN_MEASURABLE_LUFS:
        raise ValueError(
            f'{src_path}: measured {cur_i:.1f} LUFS (silence/noise floor); '
            'refusing to apply makeup gain or overwrite the destination. '
            'Check that the source file is the intended, non-silent original.'
        )


def _estimate_true_peak(audio):
    if signal is not None:
        up = signal.resample_poly(audio, 4, 1, axis=0)
        return float(np.max(np.abs(up)))
    # Fast 4x cubic Catmull-Rom inter-sample peak estimator (pure NumPy fallback)
    a0 = np.roll(audio, 1, axis=0)
    a1 = audio
    a2 = np.roll(audio, -1, axis=0)
    a3 = np.roll(audio, -2, axis=0)
    tp = float(np.max(np.abs(audio)))
    for t in (0.25, 0.5, 0.75):
        t2, t3 = t * t, t * t * t
        interp = 0.5 * ((2 * a1) + (-a0 + a2) * t + (2 * a0 - 5 * a1 + 4 * a2 - a3) * t2 + (-a0 + 3 * a1 - 3 * a2 + a3) * t3)
        tp = max(tp, float(np.max(np.abs(interp))))
    return tp


def soft_true_peak_limit(audio, ceiling_db=-1.5):
    """Oversampled gentle soft-clipper / brickwall limiter protecting true peaks."""
    ceiling = 10.0 ** (ceiling_db / 20.0)
    tp = _estimate_true_peak(audio)
    if tp <= ceiling:
        return audio
    # Soft-knee tanh limiting only above threshold (ceiling * 0.86)
    thresh = ceiling * 0.86
    out = audio.copy()
    mag = np.abs(out)
    over = mag > thresh
    if np.any(over):
        headroom = ceiling - thresh
        out[over] = np.sign(out[over]) * (thresh + headroom * np.tanh((mag[over] - thresh) / headroom))
    # Final safety guard on 4x oversampled true peak
    tp2 = _estimate_true_peak(out)
    if tp2 > ceiling:
        out *= (ceiling / tp2) * 0.995
    return out


def trim_silence_and_fade(audio, sr=SR, lead_db=-48.0, trail_db=-45.0,
                          pre_roll=0.06, tail_pad=1.1, fade_in=0.05, fade_out=1.2):
    """Trim dead leading/trailing silence while keeping natural musical breath."""
    mono = np.mean(audio, axis=1) if audio.ndim == 2 else audio
    win = int(sr * 0.05)
    n_win = len(mono) // win
    if n_win < 4:
        return audio
    blocks = mono[:n_win * win].reshape(n_win, win)
    rms_db = 20.0 * np.log10(np.sqrt(np.mean(blocks ** 2, axis=1) + 1e-18))

    lead_hits = np.where(rms_db > lead_db)[0]
    trail_hits = np.where(rms_db > trail_db)[0]
    if len(lead_hits) == 0 or len(trail_hits) == 0:
        return audio

    i0 = max(0, int(lead_hits[0] * win - pre_roll * sr))
    i1 = min(len(audio), int((trail_hits[-1] + 1) * win + tail_pad * sr))
    trimmed = audio[i0:i1].copy()

    # Smooth cosine fades so loop wraparound never clicks
    fi = min(int(fade_in * sr), len(trimmed) // 8)
    fo = min(int(fade_out * sr), len(trimmed) // 4)
    if fi > 0:
        w_in = 0.5 * (1.0 - np.cos(np.pi * np.linspace(0.0, 1.0, fi)))
        trimmed[:fi] *= w_in[:, None]
    if fo > 0:
        w_out = 0.5 * (1.0 + np.cos(np.pi * np.linspace(0.0, 1.0, fo)))
        trimmed[-fo:] *= w_out[:, None]
    return trimmed


def remaster_soundtrack(src_path, dst_path, semitones, target_lufs=-16.0,
                        target_tp=-1.5, bitrate='160k', title=''):
    """High-quality pitch-unify, trim dead silence, and linear EBU R128 master."""
    with tempfile.TemporaryDirectory() as tmp:
        raw_wav = os.path.join(tmp, 'step1.wav')
        af_parts = ['highpass=f=28:poles=2']
        if abs(semitones) > 1e-6:
            pitch_ratio = 2.0 ** (semitones / 12.0)
            af_parts.append(
                f'rubberband=pitch={pitch_ratio:.8f}:tempo=1.0'
                f':transients=smooth:pitchq=quality:formant=preserved'
            )
        run_cmd([
            'ffmpeg', '-y', '-v', 'error',
            '-i', src_path,
            '-af', ','.join(af_parts),
            '-ac', '2', '-ar', str(SR),
            '-c:a', 'pcm_s16le',
            raw_wav,
        ])

        sr, data = read_wav_float64(raw_wav)

        trimmed = trim_silence_and_fade(data, sr=sr)

        # Pass 1: measure loudness of trimmed audio
        trim_wav = os.path.join(tmp, 'trimmed.wav')
        write_wav_stereo(trim_wav, trimmed, sr)
        cur_i, cur_tp, _ = measure_ebur128(trim_wav)
        require_measurable_loudness(cur_i, src_path)

        # Pure linear gain adjustment (preserves 100% organic dynamics, zero pumping!)
        gain_db = target_lufs - cur_i
        mastered = trimmed * (10.0 ** (gain_db / 20.0))
        mastered = soft_true_peak_limit(mastered, ceiling_db=target_tp)

        # Fine pass 2 verify & nudge within +/-0.2 LU
        master_wav = os.path.join(tmp, 'master.wav')
        write_wav_stereo(master_wav, mastered, sr)
        fin_i, _, _ = measure_ebur128(master_wav)
        err_db = target_lufs - fin_i
        if abs(err_db) > 0.2:
            mastered = soft_true_peak_limit(
                mastered * (10.0 ** (err_db / 20.0)),
                ceiling_db=target_tp,
            )
            write_wav_stereo(master_wav, mastered, sr)

        encode_mp3(
            master_wav,
            dst_path,
            bitrate=bitrate,
            title=title,
            artist='Kevin MacLeod (CC BY 4.0) — Remastered for Wudang Qingyun',
            comment=f'Key-unified ({semitones:+d}st), {target_lufs:.1f} LUFS, <= {target_tp:.1f} dBTP',
        )
        i_m, tp_m, lra_m = measure_ebur128(dst_path)
        print(f'  [Track] {os.path.basename(dst_path):34s} | shift={semitones:+d}st | '
              f'I={i_m:5.1f} LUFS | TP={tp_m:5.1f} dBTP | LRA={lra_m:4.1f} | dur={len(mastered)/sr:5.1f}s')


def make_equal_power_loop(audio_lr, crossfade_sec, sr=SR):
    """Splice stereo audio into a mathematically constant-energy seamless loop."""
    cf = int(crossfade_sec * sr)
    if len(audio_lr) < cf * 3:
        raise ValueError('Audio too short for requested crossfade')
    body = audio_lr[cf:-cf].copy()
    head = audio_lr[:cf]
    tail = audio_lr[-cf:]
    t = np.linspace(0.0, 1.0, cf, endpoint=False)[:, None]
    w_in = np.sin(0.5 * np.pi * t)
    w_out = np.cos(0.5 * np.pi * t)
    seam = tail * w_out + head * w_in
    # Place blended seam at the end so the loop wraps cleanly from end->0
    return np.vstack([body, seam])


def decorrelate_mono_to_stereo(mono, sr=SR):
    """Convert mono brook recording into natural, comb-free, mono-compatible stereo space.
    Uses a 2nd-order all-pass phase shift + 180ms velvet-noise diffusion for the Side channel
    so L+R sums cleanly to 2*mono with zero 11ms/90.9Hz metallic comb filtering."""
    # 1. Band-limit side energy to warm water sparkle (320 Hz .. 5200 Hz)
    b_bp, a_bp = signal.butter(2, [320.0 / (sr / 2), 5200.0 / (sr / 2)], btype='band')
    side_band = signal.lfilter(b_bp, a_bp, mono)

    # 2. 2nd-order all-pass phase decorrelation (unity magnitude at all frequencies!)
    r_ap = 0.72
    w0 = 2.0 * np.pi * 1180.0 / sr
    a_ap = np.array([1.0, -2.0 * r_ap * np.cos(w0), r_ap * r_ap], dtype=np.float64)
    b_ap = a_ap[::-1].copy()
    ap_side = signal.lfilter(b_ap, a_ap, side_band)

    # 3. 180ms deterministic velvet-noise diffuse impulse response (sparse +/-1 pulses, zero tonal comb!)
    rng = np.random.default_rng(14122026)
    vn_len = int(0.180 * sr)
    grid = 36  # ~1225 pulses/sec — lush silk diffusion
    vn = np.zeros(vn_len, dtype=np.float64)
    for k in range(vn_len // grid):
        pos = k * grid + int(rng.integers(0, grid))
        if pos < vn_len:
            env = np.exp(-3.4 * (pos / vn_len))
            vn[pos] = (1.0 if rng.random() > 0.5 else -1.0) * env
    vn /= (np.sqrt(np.sum(vn ** 2)) + 1e-12)
    diffused = signal.fftconvolve(ap_side, vn, mode='full')[:len(mono)]

    side = (ap_side * 0.14 + diffused * 0.22)
    left = mono + side
    right = mono - side
    return np.stack([left, right], axis=1)


def remaster_ambience(src_path, dst_path, trim_start, trim_end, crossfade_sec,
                      highpass_hz, target_lufs=-18.0, target_tp=-2.0,
                      widen_mono=False, bitrate='160k', title=''):
    with tempfile.TemporaryDirectory() as tmp:
        wav_in = os.path.join(tmp, 'in.wav')
        run_cmd([
            'ffmpeg', '-y', '-v', 'error',
            '-i', src_path,
            '-af', f'highpass=f={highpass_hz}:poles=2',
            '-ar', str(SR),
            '-c:a', 'pcm_f32le',
            wav_in,
        ])
        sr, data = wavfile.read(wav_in)
        data = data.astype(np.float64)
        i0 = int(trim_start * sr)
        i1 = len(data) - int(trim_end * sr)
        seg = data[i0:i1]
        if seg.ndim == 1:
            if widen_mono:
                seg = decorrelate_mono_to_stereo(seg, sr)
            else:
                seg = np.stack([seg, seg], axis=1)
        elif seg.shape[1] == 1:
            seg = decorrelate_mono_to_stereo(seg[:, 0], sr) if widen_mono else np.repeat(seg, 2, axis=1)

        looped = make_equal_power_loop(seg, crossfade_sec, sr)

        # Calibrate loudness cleanly
        tmp_wav = os.path.join(tmp, 'loop.wav')
        write_wav_stereo(tmp_wav, looped, sr)
        cur_i, _, _ = measure_ebur128(tmp_wav)
        require_measurable_loudness(cur_i, src_path)
        looped = soft_true_peak_limit(looped * (10.0 ** ((target_lufs - cur_i) / 20.0)), ceiling_db=target_tp)

        write_wav_stereo(tmp_wav, looped, sr)
        fin_i, _, _ = measure_ebur128(tmp_wav)
        if abs(target_lufs - fin_i) > 0.25:
            looped = soft_true_peak_limit(
                looped * (10.0 ** ((target_lufs - fin_i) / 20.0)),
                ceiling_db=target_tp,
            )
            write_wav_stereo(tmp_wav, looped, sr)

        encode_mp3(
            tmp_wav,
            dst_path,
            bitrate=bitrate,
            title=title,
            artist='Wikimedia CC0 — Seamless Stereo Loop Remaster',
            comment=f'Equal-power {crossfade_sec:.1f}s seamless loop, {target_lufs:.1f} LUFS',
        )
        i_m, tp_m, lra_m = measure_ebur128(dst_path)
        # Check start/mid/end RMS flatness
        s_n = sr
        m0 = len(looped) // 2 - s_n // 2
        rs = 20 * np.log10(np.sqrt(np.mean(looped[:s_n] ** 2) + 1e-18))
        rm = 20 * np.log10(np.sqrt(np.mean(looped[m0:m0 + s_n] ** 2) + 1e-18))
        re_ = 20 * np.log10(np.sqrt(np.mean(looped[-s_n:] ** 2) + 1e-18))
        print(f'  [Amb]   {os.path.basename(dst_path):34s} | dur={len(looped)/sr:4.1f}s | '
              f'I={i_m:5.1f} LUFS | TP={tp_m:5.1f} | s/m/e={rs:5.1f}/{rm:5.1f}/{re_:5.1f} dB')


def apply_light_courtyard_ir(audio_lr, sr=SR, wet=0.14, seed=42):
    """Subtle early-reflection courtyard breath baked into metallic hits."""
    rng = np.random.default_rng(seed)
    ir_len = int(1.35 * sr)
    t = np.arange(ir_len) / sr
    ir = np.zeros((ir_len, 2), dtype=np.float64)
    # Discrete stone courtyard early reflections
    taps = [
        (0.017, 0.36, 0.22),
        (0.029, 0.21, 0.33),
        (0.044, 0.24, 0.19),
        (0.067, 0.16, 0.21),
        (0.093, 0.12, 0.10),
    ]
    for sec, gl, gr in taps:
        idx = int(sec * sr)
        ir[idx, 0] += gl
        ir[idx, 1] += gr
    # Smooth warm diffuse tail
    tail_l = rng.standard_normal(ir_len) * np.exp(-t * 4.2) * (1.0 - np.exp(-t * 35.0))
    tail_r = rng.standard_normal(ir_len) * np.exp(-t * 4.2) * (1.0 - np.exp(-t * 35.0))
    b, a = signal.butter(2, 3400.0 / (sr / 2), btype='low')
    ir[:, 0] += signal.lfilter(b, a, tail_l) * 0.11
    ir[:, 1] += signal.lfilter(b, a, tail_r) * 0.11
    ir /= (np.sqrt(np.sum(ir ** 2)) + 1e-12)

    wet_l = signal.fftconvolve(audio_lr[:, 0], ir[:, 0], mode='full')[:len(audio_lr)]
    wet_r = signal.fftconvolve(audio_lr[:, 1], ir[:, 1], mode='full')[:len(audio_lr)]
    return audio_lr * (1.0 - wet) + np.stack([wet_l, wet_r], axis=1) * wet


def synth_ming_bronze_bell(dst_path):
    """
    Physically modeled Wudang Ming Yongle bronze temple bell (洪钟):
    - Tuned to C3 (130.81 Hz) open-fifth harmonic series (consonant with C/Am/Dm!)
    - Heavy wooden log striker impact (撞木) -> warm bronze modal bloom -> 9.5s beating tail
    """
    dur = 9.5
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    rng = np.random.default_rng(1412)

    # 1. Heavy hanging wooden striker thump (soft 4ms attack, deep woody chest)
    strike_env = (1.0 - np.exp(-t / 0.0035)) * np.exp(-t / 0.028)
    wood_noise = rng.standard_normal(n)
    b_low, a_low = signal.butter(2, [65 / (SR / 2), 260 / (SR / 2)], btype='band')
    b_mid, a_mid = signal.butter(2, [380 / (SR / 2), 1450 / (SR / 2)], btype='band')
    thump_l = signal.lfilter(b_low, a_low, wood_noise) * strike_env * 2.2
    thump_r = signal.lfilter(b_low, a_low, rng.standard_normal(n)) * strike_env * 2.2
    knock = signal.lfilter(b_mid, a_mid, wood_noise) * (1.0 - np.exp(-t / 0.002)) * np.exp(-t / 0.011) * 0.65
    # Low chest pitch drop from wooden striker contact
    striker_sine = np.sin(2.0 * np.pi * (108.0 * np.exp(-t * 14.0) + 68.0) * t) * np.exp(-t / 0.032) * 0.28

    sig_l = thump_l + knock + striker_sine
    sig_r = thump_r + knock * 0.94 + striker_sine

    # 2. Authentic thick-cast Ming bronze bell partials (azimuthal doublet beating + cast-bronze strike ring!)
    # (freq_hz, amp, decay_tau_s, beat_hz, pan[-1..1], attack_s)
    f0 = 130.8128  # C3 hum tone (open-fifth consonance across all 4 acts!)
    partials = [
        (f0 * 1.000, 0.54, 4.00, 0.46,  0.00, 0.016),  # C3 deep hum (长鸣底韵)
        (f0 * 2.000, 0.40, 2.75, 0.74, -0.08, 0.009),  # C4 prime
        (f0 * 2.425, 0.16, 0.62, 1.85,  0.14, 0.003),  # Cast-bronze minor-tierce strike body (真铜钟泛音)
        (f0 * 2.996, 0.25, 2.05, 1.06,  0.10, 0.006),  # G4 open fifth (宫徵和鸣)
        (f0 * 3.565, 0.12, 0.42, 2.35, -0.18, 0.002),  # Thick-rim inharmonic bronze mode
        (f0 * 4.008, 0.15, 1.40, 1.38, -0.14, 0.004),  # C5 nominal octave
        (f0 * 4.492, 0.095, 1.08, 1.65, 0.16, 0.003),  # D5 open ninth
        (f0 * 5.185, 0.085, 0.30, 2.95, 0.22, 0.002),  # Cast-bronze metallic clapper ring 1
        (f0 * 5.995, 0.075, 0.78, 2.10, -0.18, 0.003), # G5 upper fifth
        (f0 * 6.840, 0.060, 0.22, 3.60, -0.24, 0.001), # Cast-bronze metallic clapper ring 2
        (f0 * 9.180, 0.036, 0.15, 4.40,  0.26, 0.001), # Rim shimmer 1
        (f0 * 12.40, 0.022, 0.09, 5.50, -0.28, 0.001), # Rim shimmer 2
        (f0 * 16.80, 0.012, 0.05, 6.80,  0.30, 0.001), # Initial cast-bronze sparkle
    ]

    for freq, amp, tau, beat, pan, atk in partials:
        env = (1.0 - np.exp(-t / atk)) * np.exp(-t / tau)
        # Subtle initial pitch-bloom glide characteristic of heavy bronze strike
        phi_a = 2.0 * np.pi * (freq * t + 0.35 * (1.0 - np.exp(-t * 18.0)))
        phi_b = 2.0 * np.pi * ((freq + beat) * t) + 0.65
        # Orthogonal stereo azimuthal doublet (spatial beating around the bell rim!)
        mode_l = (0.62 * np.sin(phi_a) + 0.38 * np.sin(phi_b)) * env * amp
        mode_r = (0.62 * np.sin(phi_a + 0.25) + 0.38 * np.sin(phi_b + 1.45)) * env * amp
        gl = math.cos((pan + 1.0) * 0.25 * math.pi)
        gr = math.sin((pan + 1.0) * 0.25 * math.pi)
        sig_l += mode_l * gl * 1.414
        sig_r += mode_r * gr * 1.414

    out = np.stack([sig_l, sig_r], axis=1)
    out = apply_light_courtyard_ir(out, SR, wet=0.14, seed=1412)

    # Gentle tail fade over final 0.8s so tail reaches true zero smoothly
    fo = int(0.8 * SR)
    out[-fo:] *= (0.5 * (1.0 + np.cos(np.pi * np.linspace(0.0, 1.0, fo))))[:, None]

    # Peak normalize to -1.5 dBTP
    peak = np.max(np.abs(out)) + 1e-12
    out = soft_true_peak_limit(out * (10.0 ** (-1.5 / 20.0) / peak), ceiling_db=-1.5)

    with tempfile.TemporaryDirectory() as tmp:
        w = os.path.join(tmp, 'bell.wav')
        write_wav_stereo(w, out, SR)
        encode_mp3(w, dst_path, bitrate='192k', title='Wudang Ming Bronze Bell (C3)',
                   artist='Wudang Qingyun Procedural Acoustic Model (Original)')
    i_m, tp_m, _ = measure_ebur128(dst_path)
    print(f'  [SFX]   {os.path.basename(dst_path):34s} | dur={dur:4.1f}s | I={i_m:5.1f} LUFS | TP={tp_m:5.1f} dBTP')


def synth_daoist_qing_chime(dst_path):
    """
    Physically modeled Daoist bronze Qing (道家铜磬):
    - Delicate lacquered-wood mallet tap + crystalline G4/D5/G5 open-fifth shimmer
    - Distinct from Tibetan singing bowls (crisper, lighter, restrained Daoist elegance)
    """
    dur = 5.4
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    rng = np.random.default_rng(1424)

    # Delicate slim-wood mallet click
    tap_noise = rng.standard_normal(n)
    b_t, a_t = signal.butter(2, [1100 / (SR / 2), 4200 / (SR / 2)], btype='band')
    tap = signal.lfilter(b_t, a_t, tap_noise) * (1.0 - np.exp(-t / 0.0008)) * np.exp(-t / 0.005) * 0.42
    sig_l = tap.copy()
    sig_r = tap * 0.95

    # Open Daoist qing modes rooted on G4 (392 Hz) + D5 (587.33 Hz) + C6 (1046.5 Hz)
    # plus brief hammered-rim metallic overtones (2.76x, 4.18x) for unmistakable bronze vessel attack
    partials = [
        (392.00,  0.40, 1.85, 0.95, -0.06, 0.004),  # G4 warm clear fundamental
        (587.33,  0.24, 1.45, 1.25,  0.10, 0.003),  # D5 crisp fifth
        (784.00,  0.32, 1.55, 1.42, -0.10, 0.003),  # G5 luminous octave
        (1082.00, 0.15, 0.26, 2.40,  0.16, 0.0015), # Hammered bronze rim ping 1 (2.76x)
        (1046.50, 0.14, 1.05, 1.90,  0.14, 0.002),  # C6 pure fourth above G5
        (1568.00, 0.11, 0.70, 2.35, -0.16, 0.002),  # G6 silver overtone
        (1638.50, 0.09, 0.18, 3.15, -0.20, 0.001),  # Hammered bronze rim ping 2 (4.18x)
        (2349.32, 0.062, 0.42, 3.10, 0.20, 0.001),  # D7 airy bell gleam
        (3520.00, 0.032, 0.20, 3.90, -0.22, 0.001), # High bronze sparkle
        (4890.00, 0.016, 0.09, 4.80, 0.24, 0.001),  # Initial mallet sheen
    ]
    for freq, amp, tau, beat, pan, atk in partials:
        env = (1.0 - np.exp(-t / atk)) * np.exp(-t / tau)
        p1 = 2.0 * np.pi * freq * t
        p2 = 2.0 * np.pi * (freq + beat) * t + 0.5
        ml = (0.65 * np.sin(p1) + 0.35 * np.sin(p2)) * env * amp
        mr = (0.65 * np.sin(p1 + 0.22) + 0.35 * np.sin(p2 + 1.35)) * env * amp
        gl = math.cos((pan + 1.0) * 0.25 * math.pi)
        gr = math.sin((pan + 1.0) * 0.25 * math.pi)
        sig_l += ml * gl * 1.414
        sig_r += mr * gr * 1.414

    out = np.stack([sig_l, sig_r], axis=1)
    out = apply_light_courtyard_ir(out, SR, wet=0.12, seed=1424)
    fo = int(0.5 * SR)
    out[-fo:] *= (0.5 * (1.0 + np.cos(np.pi * np.linspace(0.0, 1.0, fo))))[:, None]
    peak = np.max(np.abs(out)) + 1e-12
    out = soft_true_peak_limit(out * (10.0 ** (-2.0 / 20.0) / peak), ceiling_db=-2.0)

    with tempfile.TemporaryDirectory() as tmp:
        w = os.path.join(tmp, 'chime.wav')
        write_wav_stereo(w, out, SR)
        encode_mp3(w, dst_path, bitrate='192k', title='Wudang Daoist Bronze Qing (G4/D5)',
                   artist='Wudang Qingyun Procedural Acoustic Model (Original)')
    i_m, tp_m, _ = measure_ebur128(dst_path)
    print(f'  [SFX]   {os.path.basename(dst_path):34s} | dur={dur:4.1f}s | I={i_m:5.1f} LUFS | TP={tp_m:5.1f} dBTP')


def synth_wood_mortise(dst_path):
    """
    Subtle, restrained aged-nanmu mortise-and-tenon shift foley (全木榫卯轻移归位):
    1. Warm low-passed silky wood-grain glide (0-240ms, zero harsh FM buzz)
    2. Single deeply damped low-register timber seat thud at 205ms (no hollow toy-block ringing)
    3. Gentle courtyard air decay so it sits naturally inside the serene Wudang soundscape
    """
    dur = 0.68
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    rng = np.random.default_rng(1208)

    # 1. Warm velvety wood-on-wood slide (smooth pink-sloped low-mid friction, zero FM rasp)
    white_l = rng.standard_normal(n)
    white_r = rng.standard_normal(n)
    b_lo, a_lo = signal.butter(2, [140 / (SR / 2), 620 / (SR / 2)], btype='band')
    b_mid, a_mid = signal.butter(2, [520 / (SR / 2), 1180 / (SR / 2)], btype='band')
    slide_env = np.sin(np.pi * np.clip(t / 0.24, 0.0, 1.0)) ** 1.6 * (t < 0.24)
    slide_l = (signal.lfilter(b_lo, a_lo, white_l) * 0.72 + signal.lfilter(b_mid, a_mid, white_l) * 0.18) * slide_env
    slide_r = (signal.lfilter(b_lo, a_lo, white_r) * 0.72 + signal.lfilter(b_mid, a_mid, white_r) * 0.18) * slide_env

    # 2. Single muted heavy nanmu timber settle (warm low-Q damped body resonance, no cartoon knock)
    t0 = 0.195
    dt = np.maximum(0.0, t - t0)
    active = (t >= t0).astype(np.float64)
    # Soft damped broadband wooden thud (filtered noise burst + subtle low warm cavity mode)
    thud_env = active * (1.0 - np.exp(-dt / 0.004)) * np.exp(-dt / 0.022)
    b_thud, a_thud = signal.butter(2, [95 / (SR / 2), 420 / (SR / 2)], btype='band')
    thud_l = signal.lfilter(b_thud, a_thud, rng.standard_normal(n)) * thud_env * 0.95
    thud_r = signal.lfilter(b_thud, a_thud, rng.standard_normal(n)) * thud_env * 0.95

    # Gentle warm beam body undertone (strongly damped so it never rings like a marimba/woodblock)
    body = active * (1.0 - np.exp(-dt / 0.003)) * (
        0.26 * np.sin(2.0 * np.pi * 138.0 * dt) * np.exp(-dt / 0.018)
        + 0.14 * np.sin(2.0 * np.pi * 246.0 * dt) * np.exp(-dt / 0.011)
    )

    sig_l = slide_l * 0.58 + thud_l * 0.85 + body * 0.55
    sig_r = slide_r * 0.58 + thud_r * 0.85 + body * 0.52

    out = np.stack([sig_l, sig_r], axis=1)
    out = apply_light_courtyard_ir(out, SR, wet=0.14, seed=1208)
    b_smooth, a_smooth = signal.butter(2, 1900 / (SR / 2), btype='low')
    out[:, 0] = signal.lfilter(b_smooth, a_smooth, out[:, 0])
    out[:, 1] = signal.lfilter(b_smooth, a_smooth, out[:, 1])
    fo = int(0.12 * SR)
    out[-fo:] *= (0.5 * (1.0 + np.cos(np.pi * np.linspace(0.0, 1.0, fo))))[:, None]
    peak = np.max(np.abs(out)) + 1e-12
    out = soft_true_peak_limit(out * (10.0 ** (-4.5 / 20.0) / peak), ceiling_db=-3.0)

    with tempfile.TemporaryDirectory() as tmp:
        w = os.path.join(tmp, 'wood.wav')
        write_wav_stereo(w, out, SR)
        encode_mp3(w, dst_path, bitrate='160k', title='Wudang Aged Nanmu Mortise & Tenon Foley',
                   artist='Wudang Qingyun Procedural Acoustic Model (Original)')
    i_m, tp_m, _ = measure_ebur128(dst_path)
    print(f'  [SFX]   {os.path.basename(dst_path):34s} | dur={dur:4.1f}s | I={i_m:5.1f} LUFS | TP={tp_m:5.1f} dBTP')


def synth_seal_stamp(dst_path):
    """
    Physically modeled Shoushan stone seal stamped onto Xuan paper (落印石章):
    - Heavy damped stone-on-paper-and-lacquer-table thud (0-80ms)
    - Subtle tacky cinnabar ink-paste lift micro-texture (~145ms)
    - Delicate low-level C5/G5 Daoist qing harmonic aura (zero cheesy 528Hz beep!)
    """
    dur = 1.35
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    rng = np.random.default_rng(1612)

    # 1. Heavy stone seal press onto stacked Xuan paper + antique wooden desk (no electronic pitch sweep!)
    thud_env = (1.0 - np.exp(-t / 0.0018)) * np.exp(-t / 0.022)
    b_chest, a_chest = signal.butter(2, [65 / (SR / 2), 230 / (SR / 2)], btype='band')
    desk_impulse = signal.lfilter(b_chest, a_chest, rng.standard_normal(n)) * (1.0 - np.exp(-t / 0.0015)) * np.exp(-t / 0.028) * 1.9
    desk_body = (
        desk_impulse
        + 0.36 * np.sin(2.0 * np.pi * 92.0 * t) * (1.0 - np.exp(-t / 0.002)) * np.exp(-t / 0.026)
        + 0.34 * np.sin(2.0 * np.pi * 188.0 * t) * (1.0 - np.exp(-t / 0.0015)) * np.exp(-t / 0.017)
        + 0.26 * np.sin(2.0 * np.pi * 440.0 * t) * (1.0 - np.exp(-t / 0.001)) * np.exp(-t / 0.009)
    )
    stone_n = rng.standard_normal(n)
    b_p, a_p = signal.butter(2, [280 / (SR / 2), 1950 / (SR / 2)], btype='band')
    paper_cushion = signal.lfilter(b_p, a_p, stone_n) * thud_env * 1.05

    # 2. Subtle tacky cinnabar-paste lift micro-click at 150ms
    dt2 = np.maximum(0.0, t - 0.148)
    lift_env = (t >= 0.148) * np.exp(-dt2 / 0.009)
    b_l, a_l = signal.butter(2, [1400 / (SR / 2), 4600 / (SR / 2)], btype='band')
    lift = signal.lfilter(b_l, a_l, rng.standard_normal(n)) * lift_env * 0.22

    # 3. Museum-subtle Daoist bronze qing aura (C5 523.25 Hz + G5 783.99 Hz, -16 dB under thud)
    dt3 = np.maximum(0.0, t - 0.018)
    aura_env = (t >= 0.018) * (1.0 - np.exp(-dt3 / 0.025)) * np.exp(-dt3 / 0.42)
    aura_l = (0.14 * np.sin(2.0 * np.pi * 523.25 * dt3) + 0.08 * np.sin(2.0 * np.pi * 783.99 * dt3 + 0.4)) * aura_env
    aura_r = (0.14 * np.sin(2.0 * np.pi * 524.10 * dt3 + 0.3) + 0.08 * np.sin(2.0 * np.pi * 785.10 * dt3 + 1.1)) * aura_env

    sig_l = desk_body + paper_cushion + lift + aura_l
    sig_r = desk_body * 0.97 + paper_cushion * 0.92 + lift * 1.06 + aura_r

    out = np.stack([sig_l, sig_r], axis=1)
    out = apply_light_courtyard_ir(out, SR, wet=0.08, seed=1612)
    fo = int(0.12 * SR)
    out[-fo:] *= (0.5 * (1.0 + np.cos(np.pi * np.linspace(0.0, 1.0, fo))))[:, None]
    peak = np.max(np.abs(out)) + 1e-12
    out = soft_true_peak_limit(out * (10.0 ** (-2.0 / 20.0) / peak), ceiling_db=-2.0)

    with tempfile.TemporaryDirectory() as tmp:
        w = os.path.join(tmp, 'seal.wav')
        write_wav_stereo(w, out, SR)
        encode_mp3(w, dst_path, bitrate='160k', title='Wudang Shoushan Stone Seal Stamp Foley',
                   artist='Wudang Qingyun Procedural Acoustic Model (Original)')
    i_m, tp_m, _ = measure_ebur128(dst_path)
    print(f'  [SFX]   {os.path.basename(dst_path):34s} | dur={dur:4.1f}s | I={i_m:5.1f} LUFS | TP={tp_m:5.1f} dBTP')


def synth_paper_flip(dst_path):
    """
    Physically modeled handmade Xuan-paper postcard flip foley (宣纸翻笺):
    - Layered pink-tilted fibrous rustle + soft card-turn air whoosh + gentle paper settle
    """
    dur = 0.34
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    rng = np.random.default_rng(2026)

    # Generate warm fibrous noise (gentle -3dB/oct pink tilt)
    def pink_noise():
        w = rng.standard_normal(n)
        spec = np.fft.rfft(w)
        freqs = np.fft.rfftfreq(n, 1.0 / SR)
        scale = 1.0 / np.maximum(freqs, 80.0) ** 0.45
        y = np.fft.irfft(spec * scale, n)
        return y / (np.std(y) + 1e-12)

    pn_l = pink_noise()
    pn_r = pink_noise()

    # Stage 1: Initial thumb lift & paper fiber flex (0..130ms)
    e1 = np.exp(-((t - 0.058) / 0.038) ** 2)
    b1, a1 = signal.butter(2, [950 / (SR / 2), 4200 / (SR / 2)], btype='band')
    s1_l = signal.lfilter(b1, a1, pn_l) * e1 * 0.72
    s1_r = signal.lfilter(b1, a1, pn_r) * e1 * 0.65

    # Stage 2: Smooth heavy gilded-card flip swoosh (90..260ms, subtle L->R pan)
    e2 = np.exp(-((t - 0.165) / 0.056) ** 2)
    b2, a2 = signal.butter(2, [420 / (SR / 2), 2100 / (SR / 2)], btype='band')
    pan_lr = np.clip((t - 0.08) / 0.18, 0.0, 1.0)
    s2_l = signal.lfilter(b2, a2, pn_l) * e2 * (1.15 - 0.45 * pan_lr) * 0.85
    s2_r = signal.lfilter(b2, a2, pn_r) * e2 * (0.70 + 0.45 * pan_lr) * 0.85

    # Stage 3: Soft paper settle onto silk desk (230..310ms)
    e3 = np.exp(-((t - 0.252) / 0.022) ** 2)
    b3, a3 = signal.butter(2, [240 / (SR / 2), 1100 / (SR / 2)], btype='band')
    s3_l = signal.lfilter(b3, a3, pn_l) * e3 * 0.42
    s3_r = signal.lfilter(b3, a3, pn_r) * e3 * 0.46

    out = np.stack([s1_l + s2_l + s3_l, s1_r + s2_r + s3_r], axis=1)
    # Soft fade edges
    fi = int(0.012 * SR)
    fo = int(0.045 * SR)
    out[:fi] *= np.linspace(0.0, 1.0, fi)[:, None]
    out[-fo:] *= (0.5 * (1.0 + np.cos(np.pi * np.linspace(0.0, 1.0, fo))))[:, None]

    peak = np.max(np.abs(out)) + 1e-12
    out = soft_true_peak_limit(out * (10.0 ** (-3.0 / 20.0) / peak), ceiling_db=-3.0)

    with tempfile.TemporaryDirectory() as tmp:
        w = os.path.join(tmp, 'paper.wav')
        write_wav_stereo(w, out, SR)
        encode_mp3(w, dst_path, bitrate='160k', title='Wudang Handmade Xuan Paper Flip Foley',
                   artist='Wudang Qingyun Procedural Acoustic Model (Original)')
    i_m, tp_m, _ = measure_ebur128(dst_path)
    print(f'  [SFX]   {os.path.basename(dst_path):34s} | dur={dur:4.1f}s | I={i_m:5.1f} LUFS | TP={tp_m:5.1f} dBTP')


def main():
    parser = argparse.ArgumentParser(description='Remaster Wudang Qingyun audio assets.')
    parser.add_argument('--repo-root', default=os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    parser.add_argument('--originals-dir', default='', help='Folder containing untouched source MP3s')
    parser.add_argument('--sfx-only', action='store_true', help='Only regenerate procedural SFX files')
    parser.add_argument('--stream-src', default='', help='Only rebuild stream_lite.mp3 from the given mono source MP3')
    parser.add_argument('--act3-src', default='', help='Only build dedicated Act 3 Nanyan Cliff stem (oss_act3_eastern_thought.mp3)')
    args = parser.parse_args()

    repo = args.repo_root
    orig = args.originals_dir
    st_dir = os.path.join(repo, 'public', 'soundtrack')
    lite_dir = os.path.join(repo, 'public', 'opening_candidates', 'audio_lite')

    if args.act3_src:
        print('=== Building Dedicated Act 3 Nanyan Cliff Stem (Eastern Thought, D Dorian/Am, -16 LUFS) ===')
        remaster_soundtrack(
            args.act3_src,
            os.path.join(st_dir, 'oss_act3_eastern_thought.mp3'),
            semitones=0, target_lufs=-16.0, target_tp=-1.5, bitrate='112k',
            title='Eastern Thought (Act 3 Nanyan Cliff Remaster - D Dorian / Am)',
        )
        print('\nDone! Built oss_act3_eastern_thought.mp3 cleanly.')
        return

    if args.stream_src:
        print('=== Rebuilding Comb-Free Stereo Mountain Brook Loop (All-Pass + 180ms Velvet Noise) ===')
        remaster_ambience(
            args.stream_src,
            os.path.join(lite_dir, 'stream_lite.mp3'),
            trim_start=0.7, trim_end=0.8, crossfade_sec=3.0, highpass_hz=90,
            target_lufs=-18.0, target_tp=-2.0, widen_mono=True, bitrate='160k',
            title='Wudang Mountain Brook (Seamless Stereo Loop)',
        )
        print('\nDone! Rebuilt stream_lite.mp3 cleanly.')
        return

    if not args.sfx_only:
        if not orig:
            parser.error('--originals-dir is required unless --sfx-only is set')
        print('=== 1. Remastering 4 Active CC BY 4.0 Soundtracks (Unified C/Am/Dm Diatonic + -16 LUFS) ===')
        remaster_soundtrack(
            os.path.join(orig, 'oss_prologue_meditation01_62s.mp3'),
            os.path.join(st_dir, 'oss_prologue_meditation01_62s.mp3'),
            semitones=-1, target_lufs=-16.0, target_tp=-1.5, bitrate='160k',
            title='Meditation Impromptu 01 (Prologue Remaster - C/F/G)',
        )
        remaster_soundtrack(
            os.path.join(orig, 'oss_act1_ripples.mp3'),
            os.path.join(st_dir, 'oss_act1_ripples.mp3'),
            semitones=0, target_lufs=-16.0, target_tp=-1.5, bitrate='160k',
            title='Ripples (Act 1 Remaster - C/Am)',
        )
        remaster_soundtrack(
            os.path.join(orig, 'oss_act23_meditation02.mp3'),
            os.path.join(st_dir, 'oss_act23_meditation02.mp3'),
            semitones=-1, target_lufs=-16.0, target_tp=-1.5, bitrate='160k',
            title='Meditation Impromptu 02 (Act 2-3 Remaster - C/Am)',
        )
        remaster_soundtrack(
            os.path.join(orig, 'oss_act4_waterlily.mp3'),
            os.path.join(st_dir, 'oss_act4_waterlily.mp3'),
            semitones=+2, target_lufs=-16.0, target_tp=-1.5, bitrate='160k',
            title='Water Lily (Act 4 Summit Remaster - Dm Diatonic)',
        )

        print('\n=== 2. Building Seamless Constant-Power Stereo Ambience Loops (160 kbps) ===')
        remaster_ambience(
            os.path.join(orig, 'mountain_stream.mp3'),
            os.path.join(lite_dir, 'stream_lite.mp3'),
            trim_start=0.7, trim_end=0.8, crossfade_sec=3.0, highpass_hz=90,
            target_lufs=-18.0, target_tp=-2.0, widen_mono=True, bitrate='160k',
            title='Wudang Mountain Brook (Seamless Stereo Loop)',
        )
        remaster_ambience(
            os.path.join(orig, 'pine_forest_wind.mp3'),
            os.path.join(lite_dir, 'wind_lite.mp3'),
            trim_start=1.8, trim_end=2.2, crossfade_sec=4.0, highpass_hz=45,
            target_lufs=-18.0, target_tp=-2.0, widen_mono=False, bitrate='160k',
            title='Wudang High-Altitude Pine Wind (Seamless Stereo Loop)',
        )

    print('\n=== 3. Synthesizing Physically Modeled Wudang Daoist SFX & Foley ===')
    synth_ming_bronze_bell(os.path.join(lite_dir, 'bell_lite.mp3'))
    synth_daoist_qing_chime(os.path.join(lite_dir, 'chime_lite.mp3'))
    synth_wood_mortise(os.path.join(lite_dir, 'wood_mortise.mp3'))
    synth_seal_stamp(os.path.join(lite_dir, 'seal_stamp.mp3'))
    synth_paper_flip(os.path.join(lite_dir, 'paper_flip.mp3'))

    print('\nDone! All remastered tracks & synthesized SFX generated cleanly.')


if __name__ == '__main__':
    main()
