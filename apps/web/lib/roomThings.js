import { economy } from "@trailbuddies/content";
import { t } from "@trailbuddies/i18n";

/** RWD-06: treasure room things from the economy, each with its name. */
export const ROOM_THINGS = (economy.room || []).map((r) => ({ ...r, name: t(`room.thing.${r.id}`) }));
export const roomThing = (id) => ROOM_THINGS.find((r) => r.id === id) || null;
