/**
 * RWD-07 sticker albums. A pack always holds the same stickers and shows them before you buy:
 * there are no random draws. Owning a pack (a "stickers" purchase) puts its stickers in the album.
 */

/** @typedef {{ id: string, price: number, stickers: string[] }} StickerPack */
/** @typedef {{ id: string, stickers: string[], packs: StickerPack[] }} Album */

/**
 * Check the albums: every pack's stickers belong to its album and every sticker is in exactly
 * one pack, so a child can always finish an album and never pays twice for a sticker.
 * @param {Album[]} albums
 * @returns {string[]} problems, empty when fine
 */
export function albumProblems(albums) {
  const out = [];
  for (const a of albums) {
    const seen = new Map();
    for (const p of a.packs)
      for (const s of p.stickers) {
        if (!a.stickers.includes(s)) out.push(`${p.id}: ${s} is not in the ${a.id} album`);
        if (seen.has(s)) out.push(`${s} is in both ${seen.get(s)} and ${p.id}`);
        seen.set(s, p.id);
      }
    for (const s of a.stickers) if (!seen.has(s)) out.push(`${s} is in no pack of ${a.id}`);
  }
  return out;
}

/**
 * Each album with the stickers the learner has.
 * @param {Album[]} albums
 * @param {string[]} owned item ids the learner bought (packs among them)
 * @returns {{ id: string, have: string[], total: number, full: boolean, packs: (StickerPack & { owned: boolean })[] }[]}
 */
export function albumProgress(albums, owned) {
  return albums.map((a) => {
    const packs = a.packs.map((p) => ({ ...p, owned: owned.includes(p.id) }));
    const have = a.stickers.filter((s) => packs.some((p) => p.owned && p.stickers.includes(s)));
    return { id: a.id, have, total: a.stickers.length, full: have.length === a.stickers.length, packs };
  });
}

/** Find a pack and its album. @param {Album[]} albums @param {string} packId */
export function findPack(albums, packId) {
  for (const a of albums) {
    const pack = a.packs.find((p) => p.id === packId);
    if (pack) return { album: a, pack };
  }
  return null;
}

/**
 * Would buying this pack finish its album?
 * @param {Album[]} albums @param {string[]} owned @param {string} packId
 */
export function packCompletesAlbum(albums, owned, packId) {
  const f = findPack(albums, packId);
  if (!f || owned.includes(packId)) return false;
  return albumProgress([f.album], [...owned, packId])[0].full;
}
