import { economy } from "@trailbuddies/content";
import { t } from "@trailbuddies/i18n";

/** RWD-07: the sticker albums from the economy, with names. */
export const ALBUMS = (economy.albums || []).map((a) => ({
  ...a,
  name: t(`album.${a.id}`),
  packs: a.packs.map((p, i) => ({ ...p, name: t("album.pack", { album: t(`album.${a.id}`), n: i + 1 }) })),
}));
/** Packs as shop items: slot "stickers". */
export const PACKS = ALBUMS.flatMap((a) => a.packs.map((p) => ({ ...p, slot: "stickers", pack: true, album: a.id })));
/** A sticker's name, e.g. "Whale". @param {string} id */
export const stickerName = (id) => t(`sticker.${id}`);
