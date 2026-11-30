"use client";
import { useEffect, useEffectEvent, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { colors } from "@trailbuddies/tokens";
import { t } from "@trailbuddies/i18n";
import { WEATHERS, rng, wearGame } from "@trailbuddies/domain";
import Buddy from "@/components/art/Buddy";
import { playSound } from "@/lib/sounds";

const isE2e = () => {
  try {
    return localStorage.getItem("tb_e2e") === "1";
  } catch {
    return false;
  }
};
const SKY = { sunny: "linear-gradient(#ffe58a, #fff7d6)", rainy: "linear-gradient(#9fb4c7, #e3ecf3)", cold: "linear-gradient(#cfe8ff, #f4fbff)" };

/**
 * GAM-08 What to wear (Weather Valley): dress your buddy for the weather. Tap clothes; the ones
 * that suit the day go on, the others get a gentle "let's choose something else"; after two
 * misses one that suits it glows.
 */
export default function Wear({ learner, seed, say, onDone }) {
  const [game] = useState(() => wearGame(learner.band, rng(seed)));
  const [e2e] = useState(isE2e);
  const [round, setRound] = useState(0);
  const [worn, setWorn] = useState(/** @type {string[]} */ ([]));
  const [misses, setMisses] = useState(0);
  const [wrong, setWrong] = useState(/** @type {string | null} */ (null));
  const [note, setNote] = useState("");
  const day = game[round];
  const w = WEATHERS[day.weather];
  const ready = worn.length >= day.need;

  const ask = useEffectEvent(() => say(t("wear.ask", { day: w.label, n: day.need })));
  useEffect(() => {
    ask();
  }, [round]);

  const put = (c) => {
    if (ready || worn.includes(c.id)) return;
    if (!c.weathers.includes(day.weather)) {
      playSound("miss");
      const line = t("wear.wrong", { item: c.label, day: w.label });
      setNote(line);
      say(line);
      setMisses((m) => m + 1);
      setWrong(c.id);
      setTimeout(() => setWrong(null), 500);
      return;
    }
    playSound("right");
    const next = [...worn, c.id];
    setWorn(next);
    setMisses(0);
    const done = next.length >= day.need;
    const line = done ? t("wear.ready", { day: w.label }) : t("wear.right", { item: c.label, day: w.label });
    setNote(line);
    say(line);
    if (done)
      setTimeout(() => {
        if (round + 1 >= game.length) return onDone();
        setRound(round + 1);
        setWorn([]);
        setNote("");
      }, 1800);
  };

  const byId = Object.fromEntries(day.tray.map((c) => [c.id, c]));
  return (
    <Box data-wear data-fits={e2e ? JSON.stringify(day.tray.filter((c) => c.weathers.includes(day.weather)).map((c) => c.id)) : undefined} sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: { xs: 1.25, sm: 2 }, width: "100%", maxWidth: 900 }}>
      <Typography role="status" sx={{ fontWeight: 800, color: "text.secondary" }}>
        {t("maze.question", { n: round + 1, total: game.length })}
      </Typography>
      <Typography component="p" data-wear-ask sx={{ m: 0, fontFamily: "var(--font-display)", fontWeight: 800, fontSize: { xs: 22, sm: 30 }, textAlign: "center" }}>
        {w.emoji} {t("wear.askShort", { day: w.label, n: day.need })}
      </Typography>
      <Typography aria-live="polite" data-wear-note sx={{ minHeight: 28, fontWeight: 800, textAlign: "center" }}>
        {note}
      </Typography>
      <Box sx={{ display: "flex", flexDirection: { xs: "column", md: "row" }, gap: { xs: 1.5, md: 3 }, alignItems: "center", width: "100%" }}>
        {/* The buddy, in the weather, with what they've put on. */}
        <Box
          role="img"
          aria-label={t("wear.wearing", { items: worn.map((id) => byId[id]?.label).join(", ") || t("wear.nothing") })}
          sx={{ position: "relative", flex: "0 0 auto", width: { xs: "min(86vw, 300px)", md: 320 }, aspectRatio: "1", borderRadius: 5.5, background: SKY[day.weather], border: `3px solid ${colors.line}`, overflow: "hidden", display: "grid", placeItems: "center" }}
        >
          <Box aria-hidden="true" sx={{ position: "absolute", top: 10, right: 14, fontSize: 44 }}>
            {w.emoji}
          </Box>
          <Buddy id={learner.buddy} outfit={learner.outfit} mood={ready ? "cheer" : "happy"} size={170} still />
          <Box data-worn sx={{ position: "absolute", bottom: 8, left: 0, right: 0, display: "flex", justifyContent: "center", gap: 1 }}>
            {worn.map((id) => (
              <Box key={id} className="popin" sx={{ fontSize: 40, bgcolor: "rgba(255,255,255,.8)", borderRadius: 3, px: 0.75 }}>
                {byId[id].emoji}
              </Box>
            ))}
          </Box>
        </Box>
        <Box role="group" aria-label={t("wear.clothes")} sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: { xs: 1, sm: 1.5 }, flex: 1, width: "100%" }}>
          {day.tray.map((c) => {
            const on = worn.includes(c.id);
            const glow = misses >= 2 && !on && c.weathers.includes(day.weather) && !ready;
            return (
              <Box
                key={c.id}
                component="button"
                type="button"
                data-cloth={c.id}
                disabled={on || ready}
                onClick={() => put(c)}
                aria-label={t("wear.put", { item: c.label })}
                className={[glow ? "glow" : "", wrong === c.id ? "shake" : ""].join(" ").trim() || undefined}
                sx={{
                  visibility: on ? "hidden" : "visible",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 0.5,
                  p: { xs: 1, sm: 1.5 },
                  borderRadius: 4.5,
                  border: `3px solid ${glow ? colors.sun.main : colors.line}`,
                  bgcolor: "background.paper",
                  cursor: "pointer",
                  font: "inherit",
                  color: "text.primary",
                }}
              >
                <Box component="span" aria-hidden="true" sx={{ fontSize: { xs: 40, sm: 52 }, lineHeight: 1 }}>
                  {c.emoji}
                </Box>
                <Box component="span" sx={{ fontWeight: 800, fontSize: { xs: 14, sm: 17 } }}>
                  {c.label}
                </Box>
              </Box>
            );
          })}
        </Box>
      </Box>
    </Box>
  );
}
