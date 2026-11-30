"use client";
import { useState } from "react";
import Box from "@mui/material/Box";
import { t } from "@trailbuddies/i18n";
import { ladderGame, parseTime, rng } from "@trailbuddies/domain";
import ClockArt from "@/components/art/ClockArt";
import OrderBoard from "./OrderBoard";

/** GAM-08 Timeline ladder (Time Tower): climb the day from waking up to bedtime. */
export default function Ladder({ learner, seed, say, onDone }) {
  const [game] = useState(() => ladderGame(learner.band, rng(seed)));
  return (
    <OrderBoard
      layout="ladder"
      order={game.order}
      tray={game.tray}
      ask={t("ladder.ask")}
      nameOf={(d) => d.label}
      factOf={(d) => (game.times ? t("ladder.factTime", { what: d.label, time: d.time, part: d.part }) : t("ladder.fact", { what: d.label, part: d.part }))}
      slotLabel={(i) => (i === 0 ? t("ladder.first") : i === game.order.length - 1 ? t("ladder.last") : t("ladder.rung", { n: i + 1 }))}
      say={say}
      onDone={onDone}
      face={(d, where) => (
        <Box sx={{ display: "flex", flexDirection: where === "slot" ? "row" : "column", alignItems: "center", gap: 1 }}>
          <Box component="span" aria-hidden="true" sx={{ fontSize: where === "slot" ? 30 : { xs: 36, sm: 44 }, lineHeight: 1 }}>
            {d.emoji}
          </Box>
          <Box component="span" sx={{ fontWeight: 800, fontSize: { xs: 14, sm: 16 } }}>
            {d.label}
          </Box>
          {game.times && where === "slot" && (
            <Box component="span" sx={{ display: "flex", alignItems: "center", gap: 0.5, ml: "auto", fontWeight: 700, color: "text.secondary" }}>
              <ClockArt time={parseTime(d.time)} size={34} />
              {d.time}
            </Box>
          )}
        </Box>
      )}
    />
  );
}
