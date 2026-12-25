"use client";
import { createClient, ApiError } from "@trailbuddies/api-client";
import { createSyncer, newer } from "@trailbuddies/sync";
import { consentState } from "@trailbuddies/domain";
import { useFamily, onLocalChange, dbName } from "./store";
import { familyDb, outbox, cursor, saveEvents, loadEvents, pendingCount, forget } from "./db";
import { uploadMedia, refreshUploadStatus } from "./media";
import { loadClassWork } from "./classWork";

/** The API, through the web app's own /api proxy (same-origin session cookie). */
export const api = createClient({ baseUrl: "/api" });
export { ApiError };

const get = () => useFamily.getState();

/** Store learner ↔ API learner. Children's records hold only these fields. */
export const learnerToApi = (l) => ({
  name: l.name,
  // ONB-08: an adult added with "Add me too" may have no birth date.
  birth_year: l.birth?.year ?? null,
  birth_month: l.birth?.month ?? null,
  avatar_color: l.color,
  buddy: l.buddy || null,
  outfit: l.outfit || {},
  interests: l.interests || [],
  placement: l.placement || {},
  difficulty: l.difficulty || "auto",
  levels: l.levels || {},
  bands: l.bands || {},
  lesson_plan: { hidden: [], skipped: [], order: {}, ...(l.lessonPlan || {}) },
  wish: l.wish || null,
  removing_at: l.removing_at || null,
  picture_lock: l.picture_lock || null,
  buddy_mode: l.buddyMode || null,
  // RWD-06: the treasure room layout.
  // RWD-10: plus the memory card back and trail decoration in use.
  room: { spots: {}, wallpaper: null, floor: null, cards: null, trail: null, ...(l.room || {}) },
  updated_at: l.updated_at,
});
export const learnerFromApi = (a) => ({
  id: a.id,
  name: a.name,
  birth: a.birth_year ? { year: a.birth_year, month: a.birth_month } : null,
  color: a.avatar_color,
  buddy: a.buddy,
  outfit: a.outfit,
  interests: a.interests,
  placement: a.placement,
  difficulty: a.difficulty,
  levels: a.levels || {},
  bands: a.bands || {},
  lessonPlan: a.lesson_plan || { hidden: [], skipped: [], order: {} },
  wish: a.wish ?? null,
  removing_at: a.removing_at || null,
  picture_lock: a.picture_lock || null,
  buddyMode: a.buddy_mode || null,
  room: a.room || { spots: {}, wallpaper: null, floor: null, cards: null, trail: null },
  updated_at: a.updated_at,
});

/** Store lesson ↔ API lesson (Lesson Builder). */
export const lessonToApi = (l) => ({
  title: l.title,
  template: l.template,
  question: l.question ?? null,
  puzzle_card: l.puzzleCard ?? null,
  cards: l.cards,
  assigned: l.assigned,
  version: l.version || 1,
  options: l.options || {},
  updated_at: l.updated_at,
});
export const lessonFromApi = (a) => ({
  id: a.id,
  title: a.title,
  template: a.template,
  ...(a.question ? { question: a.question } : {}),
  ...(a.puzzle_card ? { puzzleCard: a.puzzle_card } : {}),
  cards: a.cards,
  assigned: a.assigned,
  version: a.version,
  options: a.options || {},
  ...(a.source_share ? { sourceShare: a.source_share } : {}),
  updated_at: a.updated_at,
});

/** Merge the server's lessons: a dirty local edit wins only if it's newer. */
function applyLessons(remote) {
  const s = get();
  const local = new Map(s.lessons.map((l) => [l.id, l]));
  const lessons = remote
    .filter((a) => !s.removedLessons.includes(a.id))
    .map((a) => {
      const theirs = lessonFromApi(a);
      const mine = local.get(a.id);
      local.delete(a.id);
      return mine?.dirty ? newer(theirs, mine) : { ...theirs, by: mine?.by };
    });
  for (const l of local.values()) if (l.dirty) lessons.push(l);
  useFamily.setState({ lessons });
}

async function pushLessons() {
  const s = get();
  const fam = s.family;
  if (!fam?.id || !fam.consent || fam.role === "viewer") return;
  for (const id of s.removedLessons) {
    try {
      await api.deleteLesson(fam.id, id);
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 404)) throw e;
    }
    useFamily.setState((st) => ({ removedLessons: st.removedLessons.filter((x) => x !== id) }));
  }
  for (const l of s.lessons.filter((x) => x.dirty)) {
    await api.putLesson(fam.id, l.id, lessonToApi(l));
    useFamily.setState((st) => ({
      lessons: st.lessons.map((x) =>
        x.id === l.id && x.updated_at === l.updated_at ? { ...x, dirty: false } : x,
      ),
    }));
  }
}

/** Store badge ↔ API badge (Badge Studio). */
export const badgeToApi = (b) => ({
  name: b.name,
  shape: b.shape,
  colour: b.colour,
  icon: b.icon,
  photo: b.photo || null,
  note: b.note || null,
  voice: b.voice || null,
  rule: b.rule,
  treasures: b.treasures,
  reward: b.reward || null,
  audience: b.audience,
  updated_at: b.updated_at,
});
export const wishToApi = (w) => ({
  learner_id: w.learner_id,
  title: w.title,
  price: w.price,
  emoji: w.emoji || null,
  updated_at: w.updated_at,
});

/** BLD-11: a trail as the API takes it. */
export const trailToApi = (x) => ({
  title: x.title,
  lessons: x.lessons,
  checkpoint: x.checkpoint,
  assigned: x.assigned,
  updated_at: x.updated_at,
});

/**
 * Merge a list from the server (badges, wishes, trails): a dirty local edit wins only if it's newer,
 * and things deleted on this device stay deleted.
 * @param {"customBadges" | "wishes" | "trails"} field @param {"removedBadges" | "removedWishes" | "removedTrails"} removedField
 */
function applyList(field, removedField, remote) {
  const s = get();
  const local = new Map(s[field].map((x) => [x.id, x]));
  const merged = remote
    .filter((a) => !s[removedField].includes(a.id))
    .map((theirs) => {
      const mine = local.get(theirs.id);
      local.delete(theirs.id);
      return mine?.dirty ? newer(theirs, mine) : theirs;
    });
  for (const x of local.values()) if (x.dirty) merged.push(x);
  useFamily.setState({ [field]: merged });
}

/** Send badges or wishes changed on this device, then deletions. */
async function pushList(field, removedField, put, del, toApi) {
  const s = get();
  const fam = s.family;
  if (!fam?.id || !fam.consent || fam.role === "viewer") return;
  for (const id of s[removedField]) {
    try {
      await del(fam.id, id);
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 404)) throw e;
    }
    useFamily.setState((st) => ({ [removedField]: st[removedField].filter((x) => x !== id) }));
  }
  for (const x of s[field].filter((y) => y.dirty)) {
    await put(fam.id, x.id, toApi(x));
    useFamily.setState((st) => ({
      [field]: st[field].map((y) => (y.id === x.id && y.updated_at === x.updated_at ? { ...y, dirty: false } : y)),
    }));
  }
}

/** Merge the server's copy into the store: dirty local edits win only if they are newer. */
/** The plan's id, and the name staff gave it (PAY-01). */
const planOf = (fam) => ({ plan_id: fam.plan, plan: fam.plan_name || (fam.plan === "free" ? "Free" : fam.plan === "family" ? "Family" : fam.plan) });

function applyMe(me) {
  const s = get();
  const fam = me.families[0] || null;
  const local = new Map([...s.learners, ...s.removing].map((l) => [l.id, l]));
  const all = (fam?.learners || [])
    .filter((a) => !s.removed.includes(a.id))
    .map((a) => {
      const remote = learnerFromApi(a);
      const mine = local.get(a.id);
      local.delete(a.id);
      return mine?.dirty ? newer(remote, mine) : remote;
    });
  // Learners made on this device that the server hasn't seen yet.
  for (const l of local.values()) if (l.dirty) all.push(l);
  // FAM-03: learners being removed stay out of the children's screens for the undo window.
  const learners = all.filter((l) => !l.removing_at);
  const removing = all.filter((l) => l.removing_at);
  const keepLocalFamily = s.family?.dirty && fam && newer(fam, s.family) === s.family;
  const family = fam
    ? keepLocalFamily
      ? {
          ...s.family,
          consent: fam.consent,
          role: fam.role,
          ...planOf(fam),
          learner_limit: fam.learner_limit,
          device_limit: fam.device_limit,
          region: fam.region,
          country: fam.country,
          flags: fam.flags || {},
          cohorts: fam.cohorts || [],
          deletion: fam.deletion || null,
        }
      : {
          id: fam.id,
          name: fam.name,
          country: fam.country,
          ...planOf(fam),
          learner_limit: fam.learner_limit,
          device_limit: fam.device_limit,
          region: fam.region,
          role: fam.role,
          pin: fam.pin,
          consent: fam.consent,
          flags: fam.flags || {},
          cohorts: fam.cohorts || [],
          deletion: fam.deletion || null,
          updated_at: fam.updated_at,
          parent: me.user.name || "",
        }
    : null;
  // LES-19: the family's recordings, with changes from this device that haven't synced yet.
  const sounds = { ...(fam?.sounds || {}) };
  for (const [k, v] of Object.entries(s.soundEdits || {})) {
    if (v) sounds[k] = v;
    else delete sounds[k];
  }
  // A family loaded on this device for the first time: celebrate grown-ups' awards from now.
  const firstLoad = !s.celebrateFrom || s.family?.id !== fam?.id;
  useFamily.setState({
    ...(firstLoad && { celebrateFrom: Date.now(), celebrated: {} }),
    sounds,
    teacher: me.teacher || null,
    mode: "account",
    user: me.user,
    family: family && { ...family, parent: me.user.name || "" },
    settings: keepLocalFamily ? s.settings : fam ? fam.settings : s.settings,
    learners,
    removing,
    waiting: [],
    activeId: learners.some((l) => l.id === s.activeId) ? s.activeId : null,
  });
}

/**
 * Fetch the account. Returns "signed-out", "offline" or "ok". Offline keeps whatever is
 * on the device, so a family can keep playing without a connection.
 */
export async function refreshAccount() {
  try {
    applyMe(await api.me());
    await get().loadEvents();
    return "ok";
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) {
      if (get().mode === "account") get().patch({ user: null });
      return "signed-out";
    }
    return "offline";
  }
}

/** After the magic link or Google: load the account and its events. */
export async function signedIn() {
  if (get().mode === "demo") get().clear();
  const r = await refreshAccount();
  if (r === "ok") syncNow();
  return r;
}

/** Sign out of every device, then this one. */
export async function signOutEverywhere() {
  await api.logoutAll();
  await signOut();
}

/** A carer can view progress but never changes anything. */
export const canEdit = (s) => s.mode !== "account" || s.family?.role !== "viewer";

export async function signOut() {
  const name = dbName(get());
  try {
    await api.logout();
  } catch {
    /* offline: the cookie expires on its own */
  }
  get().clear();
  if (name && name !== "demo") await forget(name);
}

/** Where a grown-up should be in onboarding, or null when set up. */
export function setupStep(s, policyVersion) {
  if (s.mode === "demo" || s.mode === "class") return null;
  if (s.mode !== "account") return "/start";
  if (!s.user) return "/start"; // signed out (here or from another device): back to the welcome
  if (!s.family) return "/start/about";
  if (s.family.role === "viewer") return null; // carers join a family that's already set up
  if (!s.family.consent || (policyVersion && s.family.consent.policy_version !== policyVersion))
    return "/start/consent";
  // ONB-05: after moving to a country with different privacy rules, agree again.
  if (s.family.region && s.family.consent.region && s.family.region !== s.family.consent.region)
    return "/start/consent";
  if (!s.learners.length) return "/start/learners";
  return null;
}

async function pushProfiles() {
  const s = get();
  const fam = s.family;
  if (!fam?.id || !fam.consent || fam.role === "viewer") return;
  if (fam.dirty) {
    const body = { settings: s.settings, updated_at: fam.updated_at };
    if (fam.pin) body.pin = fam.pin;
    else body.clear_pin = true;
    await api.patchFamily(fam.id, body);
    useFamily.setState((st) => ({
      family: st.family.updated_at === fam.updated_at ? { ...st.family, dirty: false } : st.family,
    }));
  }
  for (const id of s.removed) {
    try {
      await api.deleteLearner(fam.id, id);
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 404)) throw e;
    }
    useFamily.setState((st) => ({ removed: st.removed.filter((x) => x !== id) }));
  }
  for (const l of [...s.learners, ...s.removing].filter((x) => x.dirty && !x.overLimit)) {
    try {
      await api.putLearner(fam.id, l.id, learnerToApi(l));
    } catch (e) {
      // Over the plan's learner limit (e.g. added offline): keep it on this device, flagged.
      if (e instanceof ApiError && e.code === "plan_limit") {
        useFamily.setState((st) => ({
          learners: st.learners.map((x) => (x.id === l.id ? { ...x, overLimit: true } : x)),
        }));
        continue;
      }
      throw e;
    }
    const clean = (x) => (x.id === l.id && x.updated_at === l.updated_at ? { ...x, dirty: false } : x);
    useFamily.setState((st) => ({ learners: st.learners.map(clean), removing: st.removing.map(clean) }));
  }
}

/** LES-19: send letter-sound changes once their clips have uploaded. */
async function pushSounds() {
  const s = get();
  const fam = s.family;
  if (!fam?.id || fam.role === "viewer") return;
  for (const [sound, media] of Object.entries(s.soundEdits || {})) {
    try {
      await api.putSound(fam.id, sound, media);
    } catch (e) {
      // The clip hasn't reached the server yet (offline, or waiting to upload): try next sync.
      if (e instanceof ApiError && e.status === 422) continue;
      throw e;
    }
    useFamily.setState((st) => {
      const soundEdits = { ...st.soundEdits };
      if (soundEdits[sound] === media) delete soundEdits[sound];
      return { soundEdits };
    });
  }
}

let syncer = null;
let syncerFor = null;
let queued = null;

/** Push profile edits and events, pull other devices' events. Safe to call often. */
export async function syncNow() {
  if (get().mode === "class") return syncClass();
  const s = get();
  if (s.mode !== "account" || !s.family?.id || !s.family.consent) return;
  // ONB-06b: nothing about the children leaves the device until a signed form is approved.
  if (consentState(s.family.consent) !== "approved") {
    await refreshAccount();
    if (consentState(get().family?.consent) !== "approved") {
      useFamily.setState({ sync: { ...get().sync, state: "waiting-consent" } });
      return;
    }
  }
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    useFamily.setState({ sync: { ...s.sync, state: "offline" } });
    return;
  }
  const db = familyDb(s.family.id);
  if (syncerFor !== s.family.id) {
    syncerFor = s.family.id;
    syncer = createSyncer({
      api,
      familyId: s.family.id,
      outbox: outbox(db),
      cursor: cursor(db),
      onPulled: async (events) => {
        await saveEvents(db, events, 1);
        useFamily.setState({ events: await loadEvents(db) });
      },
    });
  }
  useFamily.setState({ sync: { ...get().sync, state: "syncing" } });
  try {
    await pushProfiles();
    // Photos and clips first, then the lessons that use them (a card works locally meanwhile).
    await uploadMedia(api);
    await pushSounds();
    await pushLessons();
    await pushList("customBadges", "removedBadges", api.putBadge, api.deleteBadge, badgeToApi);
    await pushList("wishes", "removedWishes", api.putWish, api.deleteWish, wishToApi);
    await pushList("trails", "removedTrails", api.putTrail, api.deleteTrail, trailToApi);
    // Carers only read: their devices pull progress but never upload.
    if (get().family?.role === "viewer") await syncer.pull();
    else await syncer.syncOnce();
    applyMe(await api.me());
    applyLessons((await api.lessons(s.family.id)).lessons);
    applyList("customBadges", "removedBadges", (await api.badges(s.family.id)).badges);
    applyList("wishes", "removedWishes", (await api.wishes(s.family.id)).wishes);
    applyList("trails", "removedTrails", (await api.trails(s.family.id)).trails);
    useFamily.setState({ hiddenMedia: (await api.hiddenMedia(s.family.id)).hidden });
    await loadClassWork(api); // MAP-06b: work from the children's teachers
    useFamily.setState({ sync: { state: "idle", at: Date.now(), pending: await pendingCount(db) } });
  } catch (e) {
    const signedOut = e instanceof ApiError && e.status === 401;
    if (signedOut) useFamily.setState({ user: null });
    useFamily.setState({
      sync: {
        state: signedOut ? "signed-out" : "offline",
        at: get().sync.at,
        pending: await pendingCount(db),
      },
    });
  }
  await refreshUploadStatus();
}

let classSyncer = null;
let classSyncerFor = null;

/** Class play on a teacher's device (S9): the class's own events, kept apart from any family. */
async function syncClass() {
  const s = get();
  const classId = s.family?.classId;
  if (!classId || (typeof navigator !== "undefined" && navigator.onLine === false)) return;
  const db = familyDb(dbName(s));
  if (classSyncerFor !== classId) {
    classSyncerFor = classId;
    classSyncer = createSyncer({
      api: { pushEvents: api.pushClassEvents, pullEvents: api.pullClassEvents },
      familyId: classId,
      outbox: outbox(db),
      cursor: cursor(db),
      onPulled: async (events) => {
        await saveEvents(db, events, 1);
        useFamily.setState({ events: await loadEvents(db) });
      },
    });
  }
  try {
    await classSyncer.syncOnce();
    // CRM-01: a device the teacher removed signs out completely (its class play is uploaded
    // above), so nobody on it can reach the teacher's screens.
    const room = get().family?.classroom;
    if (room && !(await api.checkDevice(classId, room.deviceId)).active) {
      await signOut();
      return;
    }
    await loadClassWork(api);
    if (room) import("./packs").then((m) => m.syncPacks()); // CRM-05: assigned subjects stay on the device
    useFamily.setState({ sync: { state: "idle", at: Date.now(), pending: await pendingCount(db) } });
  } catch {
    useFamily.setState({ sync: { ...get().sync, state: "offline", pending: await pendingCount(db) } });
  }
}

/** A grown-up pressed Retry on the "waiting to upload" banner (BLD-16). */
export async function retryUploads() {
  await uploadMedia(api, { retry: true });
  syncNow();
}

/** Debounced sync after local changes. */
function soon() {
  clearTimeout(queued);
  queued = setTimeout(syncNow, 800);
}
onLocalChange(soon);

/**
 * ONB-05: change the family's country (online only). Returns "consent" when the new country
 * has different privacy rules, so the grown-up is asked to agree again.
 * @param {string} country ISO code
 */
export async function changeCountry(country) {
  const fam = get().family;
  if (!fam?.id) return "ok";
  await api.patchFamily(fam.id, { country, updated_at: new Date().toISOString() });
  await refreshAccount();
  const f = get().family;
  return f?.region && f.consent?.region && f.region !== f.consent.region ? "consent" : "ok";
}

/** FAM-08: this family's signed-in devices. */
export const listDevices = () => api.devices(get().family.id);
/** FAM-08: sign out one device. */
export const signOutDevice = (id) => api.signOutDevice(get().family.id, id);

/** SAF-03: build the export and email the link; returns it (also listed in Settings). */
export const requestExport = () => api.requestExport(get().family.id);
export const listExports = () => api.exports(get().family.id);

/** SAF-04: email the owner a link to confirm deleting the family. */
export const requestDeletion = () => api.requestDeletion(get().family.id);
/** SAF-04: keep the family after all. */
export async function undoDeletion() {
  await api.undoDeletion(get().family.id);
  await refreshAccount();
}

/** Closed beta: grown-ups' feedback (names of children are replaced on the server too). */
export const sendFeedback = (body) => api.sendFeedback(get().family.id, body);
