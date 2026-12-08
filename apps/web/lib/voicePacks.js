"use client";
import { ALL_UNITS_LIST, buddyScripts, getUnit } from "@trailbuddies/content";
import { audioPlan, voiceIndex, voiceLines } from "@trailbuddies/domain";
import { en } from "@trailbuddies/i18n";
import { UPLOADS_BASE } from "@trailbuddies/content";
import { api } from "./account";
import { registerBuddyVoice } from "./speech";
import { registerSound } from "./sounds";

/**
 * CMS-12: the published recordings and sound effects on this device. The manifest names one
 * small file per buddy and one for the sounds; the audio is downloaded by asset id into
 * IndexedDB (only the children's buddies, and words for subjects the device keeps), so it
 * plays offline. Like packs, new recordings take effect on the next launch.
 */

/** Blob URLs for the audio kept here, by asset id. */
const urls = new Map();
const urlFor = (id, blob) => {
  if (!urls.has(id)) urls.set(id, URL.createObjectURL(blob));
  return urls.get(id);
};

let lines = null;
const allLines = () => (lines = lines || voiceLines({ scripts: buddyScripts("en"), units: ALL_UNITS_LIST, screens: en }));

/**
 * Register what's kept: each buddy's recordings by their words, and the sound overrides.
 * @param {import("dexie").Dexie} db
 */
export async function installVoices(db) {
  const meta = Object.fromEntries((await db.meta.where("key").startsWith("voices:").toArray()).map((m) => [m.key.slice(7), m.value.doc]));
  const sounds = (await db.meta.get("sounds"))?.value?.doc;
  const audio = new Map((await db.audio.toArray()).map((a) => [a.id, a.blob]));
  for (const [buddy, doc] of Object.entries(meta)) {
    const index = voiceIndex(allLines(), doc?.recordings || {});
    const playable = new Map([...index].filter(([, id]) => audio.has(id)).map(([words, id]) => [words, urlFor(id, audio.get(id))]));
    registerBuddyVoice(buddy, playable);
  }
  for (const [slot, s] of Object.entries(sounds?.sounds || {})) if (audio.has(s.asset)) registerSound(slot, urlFor(s.asset, audio.get(s.asset)));
}

/**
 * Bring the device up to date with the manifest: the voice files for these buddies, the sounds
 * file, then the audio this device should keep (and drop what it no longer needs). Never throws.
 * @param {import("dexie").Dexie} db @param {any} manifest @param {string[]} buddies
 * @param {string[]} subjects the subjects this device keeps @param {number} free bytes free on the device
 */
export async function syncVoices(db, manifest, buddies, subjects, free) {
  try {
    const voices = {};
    for (const b of buddies) {
      const entry = manifest.voices?.[b];
      const kept = await db.meta.get(`voices:${b}`);
      if (!entry) {
        if (kept) await db.meta.delete(`voices:${b}`);
        continue;
      }
      let doc = kept?.value?.doc;
      if (kept?.value?.hash !== entry.hash) {
        doc = await api.contentPack(entry.file);
        await db.meta.put({ key: `voices:${b}`, value: { hash: entry.hash, doc } });
      }
      voices[b] = doc.recordings;
    }
    let sounds = (await db.meta.get("sounds"))?.value;
    if (!manifest.sounds && sounds) await db.meta.delete("sounds");
    if (manifest.sounds && sounds?.hash !== manifest.sounds.hash) {
      sounds = { hash: manifest.sounds.hash, doc: await api.contentPack(manifest.sounds.file) };
      await db.meta.put({ key: "sounds", value: sounds });
    }
    const have = (await db.audio.toCollection().primaryKeys()).map(String);
    const plan = audioPlan({
      voices,
      sounds: manifest.sounds ? sounds?.doc?.sounds : {},
      buddies,
      unitSubject: (u) => getUnit(u)?.subject || null,
      subjects,
      have,
    });
    await db.audio.bulkDelete(plan.drop);
    // About 45 KB a second of recording: leave plenty of room for everything else.
    if (plan.seconds * 45_000 * 2 > free) return { noRoom: true, fetched: 0 };
    let fetched = 0;
    for (const id of plan.fetch) {
      const r = await fetch(`${UPLOADS_BASE}${encodeURIComponent(id)}`);
      if (!r.ok) continue;
      await db.audio.put({ id, blob: await r.blob() });
      fetched++;
    }
    return { noRoom: false, fetched };
  } catch {
    return { noRoom: false, fetched: 0 }; // offline or no room: the device voice keeps working
  }
}
