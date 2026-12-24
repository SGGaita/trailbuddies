"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import LinearProgress from "@mui/material/LinearProgress";
import Typography from "@mui/material/Typography";
import { colors } from "@/lib/tokens";
import { t } from "@trailbuddies/i18n";
import { economy, buddyLine } from "@trailbuddies/content";
import { createEvent } from "@trailbuddies/sync";
import { useFamily, useHydrated, useLearner } from "@/lib/store";
import { canEdit } from "@/lib/account";
import { speak } from "@/lib/speech";
import { playSound } from "@/lib/sounds";
import { OUTFITS } from "@/lib/art";
import { ROOM_THINGS } from "@/lib/roomThings";
import RoomThingArt from "@/components/rewards/RoomThingArt";
import StickerArt from "@/components/rewards/StickerArt";
import LookArt from "@/components/rewards/LookArt";
import { PACKS, stickerName } from "@/lib/albums";
import { LOOKS } from "@/lib/looks";
import { lookInUse, packCompletesAlbum, withLook } from "@trailbuddies/domain";
import LearnerShell from "@/components/shell/LearnerShell";
import Buddy from "@/components/art/Buddy";
import Loading from "@/components/Loading";

const TABS = ["hat", "eyes", "neck", "room", "stickers", "looks", "mine"];
const ITEMS = economy.shop.filter((i) => OUTFITS[i.id]).map((i) => ({ ...i, name: OUTFITS[i.id].name }));
// RWD-06: room things are sold here too, under "Room"; they go in the treasure room, not on the buddy.
const ROOM = ROOM_THINGS.map((r) => ({ ...r, slot: "room", room: true }));
// RWD-07: sticker packs, each showing exactly which stickers are inside (no random draws).
// RWD-10: memory card backs and trail decorations; one of each is in use at a time.
const EXTRAS = LOOKS.map((l) => ({ ...l, slot: "looks", look: true }));
const byId = Object.fromEntries([...ITEMS, ...ROOM, ...PACKS, ...EXTRAS].map((i) => [i.id, i]));

/** A pack's stickers in a little grid (on its card and, larger, in the preview). */
function PackArt({ pack, size = 120 }) {
  const s = Math.round(size / 2.3);
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 0.5, p: 0.5 }} data-pack={pack.id}>
      {pack.stickers.map((id) => (
        <Box key={id} title={stickerName(id)} data-sticker={id}>
          <StickerArt id={id} size={s} />
        </Box>
      ))}
    </Box>
  );
}

/** An outfit drawn on its own for the item card (same art the buddy wears), or a room thing. */
function ItemArt({ id, size = 120 }) {
  const it = byId[id];
  if (it.room) return <RoomThingArt id={id} size={Math.round(size * 0.62)} />;
  if (it.pack) return <PackArt pack={it} size={size} />;
  if (it.look) return <LookArt id={id} size={Math.round(size * 0.62)} sx={{ borderRadius: 3 }} />;
  const svg = OUTFITS[id].svg({ hatY: it.slot === "hat" ? 92 : 0, eyeY: 60, neckY: 60, headW: 104 });
  return (
    <svg
      viewBox="0 0 200 120"
      width={size}
      height={(size * 120) / 200}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

/** Saving goal (the "wish" from the shop): progress toward an item. */
export function SavingGoal({ learner, compact = false }) {
  const it = learner.wish && byId[learner.wish];
  if (!it || learner.owned.includes(it.id)) return null;
  const have = Math.min(learner.treasures, it.price);
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5, minWidth: compact ? 160 : 220 }}>
      <Typography sx={{ fontWeight: 800, fontSize: compact ? 13 : 15 }}>
        {t("shop.savingFor", { item: it.name })} · {have} / {it.price}
      </Typography>
      <LinearProgress
        variant="determinate"
        value={(have / it.price) * 100}
        aria-label={t("shop.savingFor", { item: it.name })}
        sx={{ height: 8, borderRadius: 1, bgcolor: colors.sand, "& .MuiLinearProgress-bar": { bgcolor: colors.berry.main } }}
      />
    </Box>
  );
}

/**
 * C18 Buddy shop (RWD-05, RWD-02, BUD-09): try things on, buy with treasures (stars are
 * never spent), wear them everywhere, or save up for something.
 */
export default function Shop() {
  const ready = useHydrated();
  const learner = useLearner();
  const voice = useFamily((s) => s.settings.voice);
  const goal = useFamily((s) => s.settings.goal);
  const record = useFamily((s) => s.record);
  const updateLearner = useFamily((s) => s.updateLearner);
  const router = useRouter();
  // ?tab=room from the treasure room's "Shop for room things".
  const asked = useSearchParams().get("tab");
  const [tab, setTab] = useState(["room", "stickers", "looks"].includes(asked) ? asked : "hat");
  const [tryOn, setTryOn] = useState(/** @type {string | null} */ (null));
  const editable = useFamily(canEdit);
  const [dialog, setDialog] = useState(/** @type {null | "buy" | "need"} */ (null));
  useEffect(() => {
    if (ready && !learner) router.replace("/play");
  }, [ready, learner, router]);
  if (!ready || !learner) return <Loading />;

  const say = (text) => speak(text, { band: learner.band, buddy: learner.buddy, enabled: voice });
  const items =
    tab === "mine" ? learner.owned.map((id) => byId[id]).filter(Boolean) : tab === "room"
        ? ROOM
        : tab === "stickers"
          ? PACKS
          : tab === "looks"
            ? EXTRAS
            : ITEMS.filter((i) => i.slot === tab);
  const sel = tryOn && byId[tryOn];
  const owned = sel && learner.owned.includes(sel.id);
  const notOutfit = sel && (sel.room || sel.pack || sel.look);
  const inUse = (it) => it.look && lookInUse(learner.room, it.kind, learner.owned, LOOKS) === it.id;
  const wearing = sel && !notOutfit && learner.outfit[sel.slot] === sel.id;
  const preview = { ...learner.outfit, ...(sel && !notOutfit ? { [sel.slot]: sel.id } : {}) };
  const need = sel ? sel.price - learner.treasures : 0;

  const pick = (it) => {
    setTryOn(it.id);
    say(`${it.name}! ${it.price} treasures.`);
  };
  const buy = () => {
    if (need > 0) {
      setDialog("need");
      return say(buddyLine("shop.need-more", { n: need }, 0, learner.voice));
    }
    setDialog("buy");
  };
  const confirmBuy = () => {
    const finishes = sel.pack && packCompletesAlbum(economy.albums || [], learner.owned, sel.id);
    record([
      createEvent("treasure_spent", learner.id, { amount: sel.price, itemId: sel.id, kind: sel.room ? "room" : sel.pack ? "stickers" : sel.look ? sel.kind : "outfit" }),
    ]);
    updateLearner(learner.id, {
      // A card back or trail decoration is in use straight away, like an outfit (RWD-10).
      ...(sel.look ? { room: withLook(learner.room, sel.kind, sel.id) } : {}),
      // Room things wait in "My things" and stickers go in their album; an outfit goes on straight away.
      ...(notOutfit ? {} : { outfit: { ...learner.outfitChosen, [sel.slot]: sel.id } }),
      ...(learner.wish === sel.id ? { wish: null } : {}),
    });
    setDialog(null);
    playSound("done");
    say(finishes ? t("album.completeSay") : notOutfit ? t("shop.boughtThing", { item: sel.name }) : buddyLine("shop.bought", { item: sel.name }, 0, learner.voice));
  };
  const wear = () => {
    const outfit = { ...learner.outfitChosen };
    if (wearing) delete outfit[sel.slot];
    else outfit[sel.slot] = sel.id;
    updateLearner(learner.id, { outfit });
  };
  /** RWD-10: use a card back or trail decoration, or go back to the built-in look. */
  const toggleLook = () => {
    updateLearner(learner.id, { room: withLook(learner.room, sel.kind, inUse(sel) ? null : sel.id) });
    playSound("tap");
  };
  const saveFor = () => {
    updateLearner(learner.id, { wish: sel.id });
    setDialog(null);
    say(buddyLine("shop.saving", { item: sel.name }, 0, learner.voice));
  };

  return (
    <LearnerShell learner={learner} title={t("shop.title")} back="/play/map" active="/play/more/shop" goal={goal}>
      <Box
        sx={{
          flex: 1,
          display: "flex",
          flexDirection: { xs: "column", sm: "row" },
          gap: { xs: 1.5, sm: 2.75 },
          px: { xs: 1.5, sm: 3.25 },
          py: { xs: 1.5, sm: 2.25 },
          minHeight: 0,
        }}
      >
        <Box
          component="section"
          aria-label={tryOn ? "Trying on" : "Your buddy"}
          sx={{
            width: { xs: "100%", sm: 300, lg: 330 },
            flex: "none",
            display: "flex",
            flexDirection: { xs: "row", sm: "column" },
            alignItems: "center",
            justifyContent: "space-between",
            gap: 1.25,
            p: { xs: 1.5, sm: 2.25 },
            bgcolor: "background.paper",
            border: `2px solid ${colors.line}`,
            borderRadius: 7,
          }}
        >
          {sel?.pack ? (
            <Box sx={{ width: { xs: 110, sm: 200 }, flex: "none" }}>
              <PackArt pack={sel} size={200} />
            </Box>
          ) : sel?.look ? (
            <Box sx={{ width: { xs: 96, sm: 180 }, aspectRatio: "1", flex: "none" }}>
              <LookArt id={sel.id} size="100%" sx={{ borderRadius: 5 }} />
            </Box>
          ) : sel?.room ? (
            <Box sx={{ width: { xs: 96, sm: 180 }, "& > *": { width: "100% !important", height: "auto !important" } }}>
              <RoomThingArt id={sel.id} size={180} />
            </Box>
          ) : (
            <>
              <Box sx={{ display: { xs: "block", sm: "none" } }}>
                <Buddy id={learner.buddy} outfit={preview} mood={tryOn ? "cheer" : "happy"} size={96} />
              </Box>
              <Box sx={{ display: { xs: "none", sm: "block" } }}>
                <Buddy id={learner.buddy} outfit={preview} mood={tryOn ? "cheer" : "happy"} size={200} />
              </Box>
            </>
          )}
          <Box sx={{ display: "flex", flexDirection: "column", alignItems: { xs: "flex-start", sm: "center" }, gap: 1, flex: 1 }}>
            {sel ? (
              <>
                <Typography sx={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: { xs: 20, sm: 26 } }}>
                  {sel.name}
                </Typography>
                <Typography sx={{ fontWeight: 800, fontSize: 18 }}>💎 {sel.price}</Typography>
                {sel.pack && (
                  // RWD-07: every sticker named before buying; no random draws.
                  <Typography sx={{ color: "text.secondary", fontSize: 14, textAlign: { sm: "center" } }} data-pack-contents="">
                    {t("album.packHas", { stickers: sel.stickers.map(stickerName).join(", ") })}
                  </Typography>
                )}
                {sel.look && (
                  <Typography sx={{ color: "text.secondary", fontSize: 14, textAlign: { sm: "center" } }}>{t(`look.${sel.kind}Hint`)}</Typography>
                )}
                {owned && sel.look ? (
                  editable && (
                    <Button variant="contained" onClick={toggleLook}>
                      {t(inUse(sel) ? "look.stop" : "look.use")}
                    </Button>
                  )
                ) : owned && sel.pack ? (
                  <Button variant="contained" component={Link} href="/play/more/room#albums">
                    {t("album.see")}
                  </Button>
                ) : owned && sel.room ? (
                  <Button variant="contained" component={Link} href="/play/more/room">
                    {t("shop.toRoom")}
                  </Button>
                ) : owned ? (
                  <Button variant="contained" onClick={wear}>
                    {wearing ? t("shop.takeOff") : t("shop.wear")}
                  </Button>
                ) : editable ? (
                  <Button variant="contained" color="secondary" onClick={buy}>
                    {t("shop.buyFor", { price: sel.price })}
                  </Button>
                ) : (
                  // FAM-06: a view-only carer's device can't spend a child's treasures.
                  <Typography sx={{ fontWeight: 700, textAlign: "center" }}>{t("shop.viewerOnly")}</Typography>
                )}
              </>
            ) : (
              <Typography sx={{ color: "text.secondary", textAlign: "center" }}>{buddyLine("shop.try", {}, 0, learner.voice)}</Typography>
            )}
            <SavingGoal learner={learner} compact />
            <Typography sx={{ color: "text.secondary", fontSize: 13 }}>⭐ {learner.stars} · stars are always kept</Typography>
          </Box>
        </Box>

        <Box sx={{ flex: 1, display: "flex", flexDirection: "column", gap: 1.75, minWidth: 0 }}>
          <Box role="tablist" aria-label={t("shop.title")} sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
            {TABS.map((k) => (
              <Button
                key={k}
                role="tab"
                aria-selected={tab === k}
                variant={tab === k ? "contained" : "outlined"}
                onClick={() => {
                  setTab(k);
                  setTryOn(null);
                }}
                sx={{ borderRadius: 999, borderWidth: 2, minHeight: 48 }}
              >
                {k === "mine" ? t("shop.wardrobe") : t(`shop.slot.${k}`)}
              </Button>
            ))}
          </Box>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(3, minmax(0, 1fr))", lg: "repeat(4, minmax(0, 1fr))" },
              gridAutoRows: { xs: 150, sm: 170 },
              gap: { xs: 1.25, sm: 1.75 },
              alignContent: "start",
            }}
          >
            {items.map((it) => {
              const own = learner.owned.includes(it.id);
              const short = it.price - learner.treasures;
              return (
                <Box
                  key={it.id}
                  component="button"
                  type="button"
                  onClick={() => pick(it)}
                  aria-label={t(it.room || it.pack || it.look ? "shop.look" : "shop.tryOn", { item: it.name })}
                  aria-pressed={tryOn === it.id}
                  sx={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 0.5,
                    bgcolor: "background.paper",
                    border: `3px solid ${tryOn === it.id ? colors.berry.main : colors.line}`,
                    borderRadius: 5.5,
                    cursor: "pointer",
                    color: "text.primary",
                    p: 1,
                  }}
                >
                  <ItemArt id={it.id} size={120} />
                  <Typography sx={{ fontWeight: 800 }}>{it.name}</Typography>
                  {own ? (
                    <Box component="span" sx={{ px: 1.25, borderRadius: 999, bgcolor: colors.leaf.soft, color: colors.leaf.deep, fontWeight: 800, fontSize: 14 }}>
                      {inUse(it) ? t("look.using") : !it.room && !it.pack && !it.look && learner.outfit[it.slot] === it.id ? t("shop.wearing") : t("shop.owned")}
                    </Box>
                  ) : (
                    <Typography sx={{ fontWeight: 800, fontSize: 15 }}>
                      💎 {it.price}
                      {short > 0 && (
                        <Box component="span" sx={{ color: "text.secondary", fontWeight: 700 }}>
                          {" "}
                          · {short} more
                        </Box>
                      )}
                    </Typography>
                  )}
                </Box>
              );
            })}
          </Box>
        </Box>
      </Box>

      <Dialog
        open={!!dialog && !!sel}
        onClose={() => setDialog(null)}
        slotProps={{ paper: { sx: { borderRadius: 5.5, p: 3, textAlign: "center", alignItems: "center", gap: 1.5, maxWidth: 420 } } }}
      >
        {sel && dialog === "buy" && (
          <>
            <Buddy id={learner.buddy} outfit={preview} mood="cheer" size={110} />
            <Typography variant="h5" component="h2">
              {t("shop.confirm", { item: sel.name, price: sel.price })}
            </Typography>
            <Box sx={{ display: "flex", gap: 1.5 }}>
              <Button variant="outlined" sx={{ borderWidth: 2 }} onClick={() => setDialog(null)}>
                {t("shop.no")}
              </Button>
              <Button variant="contained" color="secondary" onClick={confirmBuy} autoFocus>
                {t("shop.yes")}
              </Button>
            </Box>
          </>
        )}
        {sel && dialog === "need" && (
          <>
            <Buddy id={learner.buddy} outfit={learner.outfit} mood="think" size={100} />
            <Typography variant="h5" component="h2">
              {buddyLine("shop.need-more", { n: need }, 0, learner.voice)}
            </Typography>
            <Box sx={{ display: "flex", gap: 1.5 }}>
              <Button variant="outlined" sx={{ borderWidth: 2 }} onClick={() => setDialog(null)}>
                {t("shop.no")}
              </Button>
              <Button variant="contained" onClick={saveFor} autoFocus>
                {t("shop.saveFor")}
              </Button>
            </Box>
          </>
        )}
      </Dialog>
    </LearnerShell>
  );
}
