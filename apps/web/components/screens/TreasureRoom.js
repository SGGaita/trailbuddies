"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { alpha, colors, roles } from "@/lib/tokens";
import { t } from "@trailbuddies/i18n";
import { ROOM_SPOTS, clearSpot, placeThing, roomLayout, setSurface, spotsFor } from "@trailbuddies/domain";
import { useFamily, useHydrated, useLearner } from "@/lib/store";
import { canEdit } from "@/lib/account";
import { speak } from "@/lib/speech";
import { playSound } from "@/lib/sounds";
import { BUDDIES } from "@/lib/art";
import { roomBackdropSvg } from "@/lib/roomArt";
import { ROOM_THINGS } from "@/lib/roomThings";
import LearnerShell from "@/components/shell/LearnerShell";
import Buddy from "@/components/art/Buddy";
import Loading from "@/components/Loading";
import RoomThingArt from "@/components/rewards/RoomThingArt";
import StickerAlbums from "@/components/rewards/StickerAlbums";

const byId = Object.fromEntries(ROOM_THINGS.map((r) => [r.id, r]));

/** How far a press must move before it counts as a drag (px). */
const DRAG = 8;

/**
 * C19 Treasure room (RWD-06): decorate the buddy's room with things bought in the shop. Tap a
 * thing, then a spot (or drag it there); tap a placed thing to take it back. Wallpaper and floors
 * change the whole room. The layout is saved on the learner and syncs to other devices.
 */
export default function TreasureRoom() {
  const ready = useHydrated();
  const learner = useLearner();
  const router = useRouter();
  const voice = useFamily((s) => s.settings.voice);
  const goal = useFamily((s) => s.settings.goal);
  const updateLearner = useFamily((s) => s.updateLearner);
  const editable = useFamily(canEdit);
  const [picked, setPicked] = useState(/** @type {string | null} */ (null));
  const [drag, setDrag] = useState(/** @type {null | { id: string, x: number, y: number }} */ (null));
  const press = useRef(/** @type {null | { id: string, from: string | null, x: number, y: number, moved: boolean }} */ (null));
  // The click that follows a drop must not also count as a tap.
  const dropped = useRef(false);
  useEffect(() => {
    if (ready && !learner) router.replace("/play");
  }, [ready, learner, router]);
  if (!ready || !learner) return <Loading />;

  const say = (text) => speak(text, { band: learner.band, buddy: learner.buddy, enabled: voice });
  const layout = roomLayout(learner.room, learner.owned, ROOM_THINGS);
  const mine = ROOM_THINGS.filter((r) => learner.owned.includes(r.id));
  const placed = new Set(Object.values(layout.spots));
  const lit = new Set(picked ? spotsFor(byId[picked]) : drag ? spotsFor(byId[drag.id]) : []);
  const buddyName = BUDDIES[learner.buddy || "zip"]?.name || "Zip";

  const save = (next) => {
    if (!editable) return;
    // Keep what else is stored with the room (RWD-10 card back and trail decoration).
    updateLearner(learner.id, { room: { ...learner.room, ...next } });
  };
  /** Put a thing in a spot (from My things, or moved from another spot). */
  const put = (id, spotId) => {
    const next = placeThing(layout, byId[id], spotId);
    if (next === layout) return say(t("room.notHere"));
    save(next);
    setPicked(null);
    playSound("tap");
    say(t("room.lovely"));
  };
  const pick = (thing) => {
    if (thing.kind === "wallpaper" || thing.kind === "floor") {
      save(setSurface(layout, thing));
      setPicked(null);
      playSound("tap");
      return say(thing.name);
    }
    setPicked(picked === thing.id ? null : thing.id);
    say(t("room.nowSpot"));
  };
  const tapSpot = (spotId) => {
    if (picked) return put(picked, spotId);
    if (layout.spots[spotId]) {
      save(clearSpot(layout, spotId));
      return say(t("room.backToMine"));
    }
    say(t("room.pickFirst"));
  };

  // Drag and drop with any pointer (mouse, finger, pen); a press that doesn't move is a tap.
  const down = (e, id, from) => {
    if (!editable || (byId[id]?.kind !== "furniture" && byId[id]?.kind !== "pet")) return;
    press.current = { id, from, x: e.clientX, y: e.clientY, moved: false };
  };
  const move = (e) => {
    const p = press.current;
    if (!p) return;
    if (!p.moved && Math.hypot(e.clientX - p.x, e.clientY - p.y) < DRAG) return;
    p.moved = true;
    setDrag({ id: p.id, x: e.clientX, y: e.clientY });
  };
  const up = (e) => {
    const p = press.current;
    press.current = null;
    if (!p?.moved) return;
    setDrag(null);
    dropped.current = true;
    setTimeout(() => (dropped.current = false), 0);
    const spot = /** @type {HTMLElement | null} */ (document.elementFromPoint(e.clientX, e.clientY))?.closest?.("[data-spot]");
    if (spot) put(p.id, spot.getAttribute("data-spot"));
    else if (p.from) save(clearSpot(layout, p.from));
  };
  const wasDrag = () => dropped.current;

  return (
    <LearnerShell learner={learner} title={t("room.title")} back="/play/map" active="/play/more/room" goal={goal}>
      <Box
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => ((press.current = null), setDrag(null))}
        sx={{
          flex: 1,
          display: "flex",
          flexDirection: { xs: "column", md: "row" },
          gap: { xs: 1.5, sm: 2.5 },
          p: { xs: 1.5, sm: 2.5 },
          minHeight: 0,
          touchAction: drag ? "none" : "auto",
        }}
      >
        <Box
          role="region"
          aria-label={t("room.of", { buddy: buddyName })}
          data-room=""
          data-wallpaper={layout.wallpaper || "default"}
          data-floor={layout.floor || "default"}
          sx={{
            position: "relative",
            flex: { md: 1 },
            width: "100%",
            maxWidth: 980,
            aspectRatio: "1000 / 620",
            alignSelf: "flex-start",
            borderRadius: 7,
            overflow: "hidden",
            border: `3px solid ${colors.line}`,
            boxShadow: `0 6px 0 ${alpha(roles.shadow, 0.08)}`,
          }}
        >
          <Box
            component="svg"
            viewBox="0 0 1000 620"
            preserveAspectRatio="none"
            aria-hidden="true"
            sx={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
            dangerouslySetInnerHTML={{ __html: roomBackdropSvg(layout.wallpaper, layout.floor) }}
          />
          <Box sx={{ position: "absolute", left: "50%", top: "44%", transform: "translateX(-50%)", width: "18%" }}>
            <Buddy id={learner.buddy} outfit={learner.outfit} size={170} />
          </Box>
          {ROOM_SPOTS.map((s) => {
            const id = layout.spots[s.id];
            const on = lit.has(s.id);
            return (
              <Box
                key={s.id}
                component="button"
                type="button"
                data-spot={s.id}
                data-thing={id || ""}
                aria-label={id ? t("room.spotWith", { n: Number(s.id) + 1, thing: byId[id].name }) : t("room.spot", { n: Number(s.id) + 1 })}
                onClick={() => !wasDrag() && tapSpot(s.id)}
                onPointerDown={(e) => id && down(e, id, s.id)}
                sx={{
                  position: "absolute",
                  left: `${s.x}%`,
                  top: `${(s.y / 100) * 100}%`,
                  width: "14%",
                  aspectRatio: "1",
                  p: 0.5,
                  borderRadius: 5,
                  cursor: "pointer",
                  display: "grid",
                  placeItems: "center",
                  touchAction: "none",
                  bgcolor: on ? alpha(colors.sky.main, 0.18) : "transparent",
                  border: id && !on ? "3px solid transparent" : `3px dashed ${on ? colors.sky.deep : alpha(roles.shadow, 0.22)}`,
                  "&:focus-visible": { outline: `3px solid ${colors.primary.deep}`, outlineOffset: 2 },
                  "& > *": { width: "100% !important", height: "100% !important", pointerEvents: "none" },
                }}
              >
                {id && <RoomThingArt id={id} size={96} />}
              </Box>
            );
          })}
        </Box>

        <Box component="section" aria-labelledby="room-mine" sx={{ width: { md: 280 }, flex: "none", display: "flex", flexDirection: "column", gap: 1.25 }}>
          <Typography id="room-mine" component="h2" sx={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 22 }}>
            {t("room.mine")}
          </Typography>
          {mine.length === 0 && <Typography sx={{ color: "text.secondary" }}>{t("room.empty")}</Typography>}
          <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: 1, gridTemplateColumns: { xs: "repeat(3, 1fr)", sm: "repeat(4, 1fr)", md: "1fr 1fr" } }}>
            {mine.map((r) => {
              const surface = r.kind === "wallpaper" || r.kind === "floor";
              const using = surface && (layout.wallpaper === r.id || layout.floor === r.id);
              const inRoom = placed.has(r.id);
              const sel = picked === r.id;
              return (
                <Box component="li" key={r.id}>
                  <Box
                    component="button"
                    type="button"
                    data-room-thing={r.id}
                    aria-pressed={surface ? using : sel}
                    onClick={() => !wasDrag() && pick(r)}
                    onPointerDown={(e) => down(e, r.id, null)}
                    sx={{
                      width: "100%",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 0.25,
                      p: 1,
                      borderRadius: 4.5,
                      cursor: "pointer",
                      touchAction: surface ? "auto" : "none",
                      font: "inherit",
                      color: "text.primary",
                      bgcolor: sel ? colors.sky.soft : roles.surface,
                      border: `3px solid ${sel || using ? colors.sky.deep : colors.line}`,
                    }}
                  >
                    <RoomThingArt id={r.id} size={56} />
                    <Typography sx={{ fontSize: 13, fontWeight: 800, lineHeight: 1.15, textAlign: "center" }}>{r.name}</Typography>
                    {(inRoom || using) && (
                      <Typography sx={{ fontSize: 11, fontWeight: 700, color: colors.leaf.deep }}>{t("room.inRoom")}</Typography>
                    )}
                  </Box>
                </Box>
              );
            })}
          </Box>
          <Button component={Link} href="/play/more/shop?tab=room" variant="outlined" sx={{ borderWidth: 2 }}>
            {t("room.shop")}
          </Button>
          <Typography sx={{ color: "text.secondary", fontSize: 14 }}>{t("room.how")}</Typography>
        </Box>
      </Box>
      {/* RWD-07: sticker albums, under the room. */}
      <StickerAlbums owned={learner.owned} />
      {drag && (
        <Box aria-hidden="true" sx={{ position: "fixed", left: drag.x - 36, top: drag.y - 36, zIndex: 2000, pointerEvents: "none", opacity: 0.9 }}>
          <RoomThingArt id={drag.id} size={72} />
        </Box>
      )}
    </LearnerShell>
  );
}
