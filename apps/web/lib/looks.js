import { economy } from "@trailbuddies/content";
import { t } from "@trailbuddies/i18n";

/** RWD-10: memory card backs and trail decorations from the economy, each with its name. */
export const LOOKS = (economy.looks || []).map((l) => ({ ...l, name: t(`look.${l.id}`) }));
