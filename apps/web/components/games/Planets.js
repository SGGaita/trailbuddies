"use client";
import { useState } from "react";
import Box from "@mui/material/Box";
import { t } from "@trailbuddies/i18n";
import { planetsGame, rng } from "@trailbuddies/domain";
import OrderBoard from "./OrderBoard";
import { art, roles } from "@trailbuddies/tokens";

const ORD = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th"];

/** A planet, drawn (sizes roughly in proportion, Saturn with its rings). */
function Planet({ p, px }) {
  const r = (px / 2) * (0.45 + 0.55 * p.size);
  return (
    <svg width={px} height={px} viewBox={`0 0 ${px} ${px}`} aria-hidden="true">
      {p.rings && <ellipse cx={px / 2} cy={px / 2} rx={r * 1.55} ry={r * 0.45} fill="none" stroke={art.space.ring} strokeWidth={Math.max(2, px / 22)} />}
      <circle cx={px / 2} cy={px / 2} r={r} fill={p.colour} />
      {p.id === "earth" && <path d={`M${px / 2 - r * 0.5} ${px / 2 - r * 0.2} q${r * 0.3} ${-r * 0.5} ${r * 0.6} ${-r * 0.1} q${r * 0.1} ${r * 0.5} ${-r * 0.3} ${r * 0.6} z`} fill={art.space.land} />}
      {p.id === "jupiter" && <rect x={px / 2 - r} y={px / 2 - r * 0.15} width={r * 2} height={r * 0.3} fill={art.space.band} opacity="0.6" />}
      <circle cx={px / 2 - r * 0.35} cy={px / 2 - r * 0.35} r={r * 0.25} fill={roles.surface} opacity="0.25" />
    </svg>
  );
}

/** GAM-08 Planet line-up (Space Station): put the planets in order from the Sun. */
export default function Planets({ learner, seed, say, onDone }) {
  const [game] = useState(() => planetsGame(learner.band, rng(seed)));
  return (
    <OrderBoard
      order={game.order}
      tray={game.tray}
      ask={t("planets.ask")}
      nameOf={(p) => p.label}
      factOf={(p) => p.fact}
      slotLabel={(i) => t("planets.slot", { n: ORD[i] })}
      say={say}
      onDone={onDone}
      anchor={
        <Box role="img" aria-label={t("planets.sun")} sx={{ display: "grid", placeItems: "center", width: { xs: 70, sm: 100 }, height: { xs: 70, sm: 100 }, borderRadius: "50%", background: `radial-gradient(${art.space.sunCore}, ${art.space.sunEdge})`, boxShadow: `0 0 24px ${art.space.sunGlow}`, fontWeight: 800 }}>
          {t("planets.sunShort")}
        </Box>
      }
      face={(p, where) => (
        <>
          <Planet p={p} px={where === "slot" ? 52 : 60} />
          <Box component="span" sx={{ fontWeight: 800, fontSize: { xs: 14, sm: 16 } }}>
            {p.label}
          </Box>
        </>
      )}
    />
  );
}
