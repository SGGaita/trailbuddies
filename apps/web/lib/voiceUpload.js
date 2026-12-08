"use client";
import { SOUND_RULES, VOICE_RULES, encodeWav, loudness, soundProblem, trimQuiet, voiceFileProblem } from "@trailbuddies/domain";
import { t } from "@trailbuddies/i18n";
import { ulid } from "@trailbuddies/sync";
import { api } from "./account";

/**
 * CMS-10: make a staff recording ready and upload it. The file is checked (MP3, M4A, WAV, OGG
 * or WebM, at most 2 MB), decoded on this device, made mono at 22 kHz, trimmed of quiet ends
 * and checked again (at most 30 seconds), then re-encoded as a plain WAV with nothing but
 * the sound. The server checks it once more and keeps only its sound.
 * A sound effect (CMS-11) is checked more strictly: at most 3 seconds, and never loud enough
 * to startle a child.
 * @param {File} file
 * @param {string} label the line's words, for the staff log
 * @param {{ kind?: "voice" | "sound" }} [opts]
 * @returns {Promise<{ id: string, seconds: number }>}
 */
export async function uploadRecording(file, label, { kind = "voice" } = {}) {
  const problem = voiceFileProblem(file);
  if (problem) throw new Error(t(`voices.problem.${problem}`));
  const Ctx = window.AudioContext || window.webkitAudioContext;
  const ctx = new Ctx();
  let decoded;
  try {
    decoded = await ctx.decodeAudioData(await file.arrayBuffer());
  } catch {
    throw new Error(t("voices.problem.decode"));
  } finally {
    ctx.close?.();
  }
  const limit = kind === "sound" ? SOUND_RULES.maxSeconds : VOICE_RULES.maxSeconds;
  if (decoded.duration > limit + 0.05) throw new Error(t(kind === "sound" ? "sfx.problem.long" : "voices.problem.long"));
  const rate = VOICE_RULES.rate;
  const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(decoded.duration * rate)), rate);
  const src = off.createBufferSource();
  src.buffer = decoded;
  src.connect(off.destination);
  src.start();
  const mono = (await off.startRendering()).getChannelData(0);
  const trimmed = trimQuiet(mono, rate);
  if (kind === "sound") {
    const problem = soundProblem({ seconds: trimmed.length / rate, ...loudness(trimmed, rate) });
    if (problem) throw new Error(t(`sfx.problem.${problem}`));
  }
  const wav = new Blob([encodeWav(trimmed, rate)], { type: "audio/wav" });
  const id = ulid();
  const r = await api.startVoiceUpload({ id, bytes: wav.size, label: label.slice(0, 80) });
  if (r.upload) {
    const put = await fetch(r.upload.url, { method: "PUT", body: wav, headers: r.upload.headers });
    if (!put.ok) throw new Error(t("cms.pic.uploadFailed"));
  }
  const done = await api.finishVoiceUpload(id, kind);
  return { id, seconds: done.seconds };
}
