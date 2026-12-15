"use client";
import { useEffect, useEffectEvent, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { alpha, art, colors, roles } from "@trailbuddies/tokens";
import { t } from "@trailbuddies/i18n";
import { placeNext } from "@trailbuddies/domain";
import { playSound } from "@/lib/sounds";

const isE2e = () => {
  try {
    return localStorage.getItem("tb_e2e") === "1";
  } catch {
    return false;
  }
};

/**
 * GAM-08 Putting things in order (planet line-up, timeline ladder): tap the one that comes
 * next. The right one moves into its place and the buddy says something about it; anything
 * else gets "Not yet!" and, after two misses for the same place, the right one glows.
 * `layout` "row" fills left to right after `anchor` (the Sun); "ladder" climbs from the
 * bottom rung up.
 */
export default function OrderBoard({ order, tray, face, slotLabel, factOf, ask, nameOf, anchor, layout = "row", say, onDone }) {
  const [e2e] = useState(isE2e);
  const [placed, setPlaced] = useState(/** @type {string[]} */ ([]));
  const [misses, setMisses] = useState(0);
  const [wrong, setWrong] = useState(/** @type {string | null} */ (null));
  const [note, setNote] = useState("");
  const byId = Object.fromEntries(order.map((o) => [o.id, o]));
  const next = order[placed.length];

  const intro = useEffectEvent(() => say(ask));
  useEffect(() => {
    intro();
  }, []);

  const tap = (id) => {
    if (placed.includes(id) || !next) return;
    const after = placeNext(
      order.map((o) => o.id),
      placed,
      id,
    );
    if (after === placed) {
      playSound("miss");
      const line = t("order.notYet", { what: nameOf(byId[id]) });
      setNote(line);
      say(line);
      setMisses((m) => m + 1);
      setWrong(id);
      setTimeout(() => setWrong(null), 500);
      return;
    }
    playSound("right");
    setPlaced(after);
    setMisses(0);
    const fact = factOf(byId[id]);
    setNote(fact);
    say(fact);
    if (after.length === order.length) setTimeout(() => onDone(), 1800);
  };

  const slots = order.map((o, i) => {
    const filled = placed[i] ? byId[placed[i]] : null;
    return (
      <Box
        key={o.id}
        data-slot={i}
        data-filled={filled ? filled.id : undefined}
        aria-label={filled ? `${slotLabel(i)}: ${nameOf(filled)}` : slotLabel(i)}
        role="img"
        className={filled && placed.length - 1 === i ? "popin" : undefined}
        sx={{
          display: "flex",
          flexDirection: layout === "ladder" ? "row" : "column",
          alignItems: "center",
          justifyContent: layout === "ladder" ? "flex-start" : "center",
          gap: 1,
          minWidth: layout === "ladder" ? 0 : { xs: 70, sm: 92 },
          minHeight: layout === "ladder" ? { xs: 54, sm: 62 } : { xs: 96, sm: 118 },
          px: 1,
          py: 0.5,
          borderRadius: 4,
          border: `3px ${filled ? "solid" : "dashed"} ${i === placed.length ? colors.sun.main : colors.line}`,
          bgcolor: filled ? "background.paper" : alpha(roles.surface, 0.5),
          // On the ladder each step sits on a wooden rung.
          ...(layout === "ladder" && {
            position: "relative",
            "&::after": { content: '""', position: "absolute", left: -14, right: -14, bottom: -12, height: 7, borderRadius: 2, bgcolor: art.wood.light, zIndex: -1 },
          }),
        }}
      >
        {filled ? face(filled, "slot") : (
          <Box component="span" sx={{ fontWeight: 800, color: "text.secondary", fontSize: { xs: 13, sm: 15 } }}>
            {slotLabel(i)}
          </Box>
        )}
      </Box>
    );
  });

  return (
    <Box data-order-board data-order={e2e ? JSON.stringify(order.map((o) => o.id)) : undefined} sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: { xs: 1.5, sm: 2 }, width: "100%", maxWidth: 1100 }}>
      <Typography component="p" data-order-ask sx={{ m: 0, fontFamily: "var(--font-display)", fontWeight: 800, fontSize: { xs: 22, sm: 30 }, textAlign: "center" }}>
        {ask}
      </Typography>
      <Typography aria-live="polite" data-order-note sx={{ minHeight: 28, fontWeight: 800, textAlign: "center", maxWidth: 640 }}>
        {note}
      </Typography>
      <Box sx={{ display: "flex", flexDirection: { xs: "column", md: layout === "ladder" ? "row" : "column" }, gap: { xs: 1.5, md: 3 }, alignItems: { xs: "stretch", md: layout === "ladder" ? "flex-start" : "stretch" }, width: "100%" }}>
        {layout === "ladder" ? (
          // Rails and rungs: the first thing of the day on the bottom rung.
          <Box
            data-ladder
            sx={{
              display: "flex",
              flexDirection: "column-reverse",
              gap: 2.25,
              px: 1.5,
              pt: 1.25,
              pb: 2.25,
              flex: 1,
              position: "relative",
              zIndex: 0,
              borderLeft: `10px solid ${art.wood.dark}`,
              borderRight: `10px solid ${art.wood.dark}`,
              borderRadius: 3,
            }}
          >
            {slots}
          </Box>
        ) : (
          <Box data-row sx={{ display: "flex", flexWrap: "wrap", gap: { xs: 0.75, sm: 1.25 }, alignItems: "center", justifyContent: "center" }}>
            {anchor}
            {slots}
          </Box>
        )}
        <Box role="group" aria-label={t("order.tray")} data-tray-group sx={{ display: "flex", flexWrap: "wrap", gap: { xs: 1, sm: 1.5 }, justifyContent: "center", alignContent: "flex-start", flex: layout === "ladder" ? 1 : undefined, order: { xs: layout === "ladder" ? -1 : 0, md: 0 } }}>
          {tray.map((o) => {
            const done = placed.includes(o.id);
            const glow = misses >= 2 && next?.id === o.id;
            return (
              <Box
                key={o.id}
                component="button"
                type="button"
                data-tray={o.id}
                disabled={done}
                onClick={() => tap(o.id)}
                aria-label={nameOf(o)}
                className={[glow ? "glow" : "", wrong === o.id ? "shake" : ""].join(" ").trim() || undefined}
                sx={{
                  visibility: done ? "hidden" : "visible",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 0.5,
                  p: { xs: 1, sm: 1.5 },
                  minWidth: { xs: 84, sm: 108 },
                  borderRadius: 4.5,
                  border: `3px solid ${glow ? colors.sun.main : colors.line}`,
                  bgcolor: "background.paper",
                  cursor: "pointer",
                  font: "inherit",
                  color: "text.primary",
                }}
              >
                {face(o, "tray")}
              </Box>
            );
          })}
        </Box>
      </Box>
    </Box>
  );
}
