"use client";
import { useEffect, useEffectEvent, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { colors } from "@trailbuddies/tokens";
import { t } from "@trailbuddies/i18n";
import { feedGame, rng } from "@trailbuddies/domain";
import { playSound } from "@/lib/sounds";

const isE2e = () => {
  try {
    return localStorage.getItem("tb_e2e") === "1";
  } catch {
    return false;
  }
};

/**
 * GAM-08 Feed the animal (Animal Safari): a hungry animal and three foods; tap the food it eats.
 * Right: it munches and says why. Wrong: it shakes its head; after two misses its food glows.
 */
export default function Feed({ learner, seed, say, onDone }) {
  const [game] = useState(() => feedGame(learner.band, rng(seed)));
  const [e2e] = useState(isE2e);
  const [round, setRound] = useState(0);
  const [misses, setMisses] = useState(0);
  const [note, setNote] = useState("");
  const [munch, setMunch] = useState(false);
  const [wrong, setWrong] = useState(/** @type {string | null} */ (null));
  const a = game[round];

  const ask = useEffectEvent(() => say(t("feed.ask", { animal: a.animal })));
  useEffect(() => {
    ask();
  }, [round]);

  const give = (food) => {
    if (munch) return;
    if (food === a.food) {
      playSound("right");
      setMunch(true);
      const line = t("feed.right", { animal: a.animal, food: a.food });
      setNote(line);
      say(line);
      setTimeout(() => {
        if (round + 1 >= game.length) return onDone();
        setRound(round + 1);
        setMisses(0);
        setMunch(false);
        setNote("");
      }, 1600);
    } else {
      playSound("miss");
      const line = t("feed.wrong", { animal: a.animal, food });
      setNote(line);
      say(line);
      setMisses((m) => m + 1);
      setWrong(food);
      setTimeout(() => setWrong(null), 500);
    }
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: { xs: 1.5, sm: 2.5 }, width: "100%", maxWidth: 760 }} data-feed data-food={e2e ? a.food : undefined}>
      <Typography role="status" sx={{ fontWeight: 800, color: "text.secondary" }}>
        {t("maze.question", { n: round + 1, total: game.length })}
      </Typography>
      <Box
        role="img"
        aria-label={t("feed.hungry", { animal: a.animal })}
        key={`${a.animal}-${munch}`}
        className={munch ? "popin" : wrong ? "shake" : undefined}
        sx={{
          fontSize: { xs: 110, sm: 150 },
          lineHeight: 1,
          width: { xs: 170, sm: 220 },
          height: { xs: 170, sm: 220 },
          display: "grid",
          placeItems: "center",
          borderRadius: "50%",
          bgcolor: colors.leaf.soft,
          border: `4px solid ${colors.leaf.main}`,
        }}
      >
        {a.emoji}
      </Box>
      <Typography component="p" data-feed-ask sx={{ m: 0, fontFamily: "var(--font-display)", fontWeight: 800, fontSize: { xs: 24, sm: 32 }, textAlign: "center" }}>
        {t("feed.ask", { animal: a.animal })}
      </Typography>
      <Typography aria-live="polite" data-feed-note sx={{ minHeight: 28, fontWeight: 800, textAlign: "center" }}>
        {note}
      </Typography>
      <Box role="group" aria-label={t("feed.foods")} sx={{ display: "flex", gap: { xs: 1.25, sm: 2.5 }, justifyContent: "center", flexWrap: "wrap" }}>
        {a.foods.map((f) => {
          const glow = misses >= 2 && f.food === a.food;
          return (
            <Box
              key={f.food}
              component="button"
              type="button"
              data-food-choice={f.food}
              onClick={() => give(f.food)}
              aria-label={t("feed.give", { food: f.food })}
              className={[glow ? "glow" : "", wrong === f.food ? "shake" : ""].join(" ").trim() || undefined}
              sx={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 0.5,
                p: { xs: 1.25, sm: 2 },
                minWidth: { xs: 96, sm: 130 },
                borderRadius: 5.5,
                border: `3px solid ${glow ? colors.sun.main : colors.line}`,
                bgcolor: "background.paper",
                cursor: "pointer",
                font: "inherit",
                color: "text.primary",
              }}
            >
              <Box component="span" aria-hidden="true" sx={{ fontSize: { xs: 46, sm: 60 }, lineHeight: 1 }}>
                {f.emoji}
              </Box>
              <Box component="span" sx={{ fontWeight: 800, fontSize: { xs: 15, sm: 18 } }}>
                {f.food}
              </Box>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
