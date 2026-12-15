"use client";
import { useEffect, useEffectEvent, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { alpha, colors, roles } from "@trailbuddies/tokens";
import { t } from "@trailbuddies/i18n";
import { PAINTS, mixPaints, mixerGame, recipeFor, rng } from "@trailbuddies/domain";
import { playSound } from "@/lib/sounds";

const isE2e = () => {
  try {
    return localStorage.getItem("tb_e2e") === "1";
  } catch {
    return false;
  }
};

/** A splodge of paint. */
const Blob = ({ colour, size }) => (
  <Box
    aria-hidden="true"
    sx={{
      width: size,
      height: size,
      borderRadius: "50%",
      bgcolor: PAINTS[colour] || colors.sand,
      border: `4px solid ${colour === "white" || colour === "light yellow" ? colors.line : alpha(roles.shade, 0.08)}`,
      boxShadow: `inset -8px -10px 0 ${alpha(roles.shade, 0.08)}`,
    }}
  />
);

/**
 * GAM-08 Colour mixer (Colour Garden): make the colour shown by pouring two paints into the
 * bowl. The bowl shows what they make; a wrong mix says what it made and empties; after two
 * misses the right pots glow.
 */
export default function Mixer({ learner, seed, say, onDone }) {
  const [game] = useState(() => mixerGame(learner.band, rng(seed)));
  const [e2e] = useState(isE2e);
  const [round, setRound] = useState(0);
  const [bowl, setBowl] = useState(/** @type {string[]} */ ([]));
  const [misses, setMisses] = useState(0);
  const [note, setNote] = useState("");
  const target = game.targets[round];
  const made = bowl.length === 2 ? mixPaints(bowl[0], bowl[1]) : null;
  const hint = misses >= 2 ? recipeFor(target) : [];

  const ask = useEffectEvent(() => say(t("mixer.make", { colour: target })));
  useEffect(() => {
    ask();
  }, [round]);

  const pour = (pot) => {
    if (bowl.length >= 2) return;
    const next = [...bowl, pot];
    setBowl(next);
    if (next.length < 2) return say(pot);
    const result = mixPaints(next[0], next[1]);
    if (result === target) {
      playSound("right");
      const line = t("mixer.right", { a: next[0], b: next[1], colour: target });
      setNote(line);
      say(line);
      setTimeout(() => {
        if (round + 1 >= game.targets.length) return onDone();
        setRound(round + 1);
        setBowl([]);
        setMisses(0);
        setNote("");
      }, 1600);
    } else {
      playSound("miss");
      const line = t("mixer.wrong", { a: next[0], b: next[1], colour: result || next[0], target });
      setNote(line);
      say(line);
      setMisses((m) => m + 1);
      setTimeout(() => {
        setBowl([]);
        setNote("");
      }, 1800);
    }
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: { xs: 1.5, sm: 2.5 }, width: "100%", maxWidth: 760 }} data-mixer data-recipe={e2e ? recipeFor(target).join(",") : undefined}>
      <Typography role="status" sx={{ fontWeight: 800, color: "text.secondary" }}>
        {t("maze.question", { n: round + 1, total: game.targets.length })}
      </Typography>
      <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
        <Blob colour={target} size={{ xs: 64, sm: 84 }} />
        <Typography component="p" data-mixer-ask sx={{ m: 0, fontFamily: "var(--font-display)", fontWeight: 800, fontSize: { xs: 26, sm: 36 } }}>
          {t("mixer.makeShort", { colour: target })}
        </Typography>
      </Box>
      {/* The bowl. */}
      <Box
        aria-label={made ? t("mixer.bowlMade", { colour: made }) : t("mixer.bowl", { n: bowl.length })}
        role="img"
        sx={{
          position: "relative",
          width: { xs: 180, sm: 240 },
          height: { xs: 100, sm: 130 },
          borderRadius: "0 0 120px 120px",
          border: `5px solid ${colors.ink}`,
          borderTop: "none",
          bgcolor: roles.paper,
          overflow: "hidden",
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "center",
        }}
      >
        <Box
          data-bowl={made || bowl.join("+")}
          sx={{
            width: "100%",
            height: bowl.length ? `${bowl.length * 45}%` : 0,
            transition: "height .35s ease, background .4s ease",
            background: made ? PAINTS[made] : bowl.length ? PAINTS[bowl[0]] : "transparent",
          }}
        />
      </Box>
      <Typography aria-live="polite" data-mixer-note sx={{ minHeight: 28, fontWeight: 800, textAlign: "center" }}>
        {note || t("mixer.how")}
      </Typography>
      {/* The pots. */}
      <Box role="group" aria-label={t("mixer.pots")} sx={{ display: "flex", gap: { xs: 1.25, sm: 2.5 }, flexWrap: "wrap", justifyContent: "center" }}>
        {game.pots.map((pot) => (
          <Box
            key={pot}
            component="button"
            type="button"
            data-pot={pot}
            onClick={() => pour(pot)}
            disabled={bowl.length >= 2}
            className={hint.includes(pot) ? "glow" : undefined}
            aria-label={t("mixer.pour", { colour: pot })}
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 0.75,
              p: { xs: 1, sm: 1.5 },
              minWidth: { xs: 76, sm: 104 },
              borderRadius: 4.5,
              border: `3px solid ${hint.includes(pot) ? colors.sun.main : colors.line}`,
              bgcolor: "background.paper",
              cursor: "pointer",
              font: "inherit",
              color: "text.primary",
            }}
          >
            <Blob colour={pot} size={{ xs: 46, sm: 60 }} />
            <Box component="span" sx={{ fontWeight: 800, fontSize: { xs: 15, sm: 18 } }}>
              {pot}
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
