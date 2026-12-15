"use client";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { alpha, colors, roles } from "@trailbuddies/tokens";
import { t } from "@trailbuddies/i18n";
import { raceFall, raceRound, raceStep, rng } from "@trailbuddies/domain";
import { ItemFace } from "@/components/MediaImage";
import { playSound } from "@/lib/sounds";

const words = (it) => it.say || it.label;
const isE2e = () => {
  try {
    return localStorage.getItem("tb_e2e") === "1";
  } catch {
    return false;
  }
};

/**
 * GAM-06 Sorting race: items fall one at a time; drag each into its basket (or tap the basket,
 * or press 1-3). Right sorts speed the fall up gently; a wrong basket, or an item that reaches
 * the ground, floats back up and falls again, a little slower. The race never ends on mistakes:
 * it ends when every item is sorted.
 */
export default function Race({ unit, learner, seed, say, onDone }) {
  const [round] = useState(() => raceRound(unit, learner.band, rng(seed)));
  const [e2e] = useState(isE2e);
  const [idx, setIdx] = useState(0);
  const [rs, setRs] = useState({ done: 0, misses: 0, pace: 0 });
  const [attempt, setAttempt] = useState(0);
  const [held, setHeld] = useState(/** @type {null | { dx: number, dy: number }} */ (null));
  const [wrongBin, setWrongBin] = useState(/** @type {string | null} */ (null));
  const [glowBin, setGlowBin] = useState(/** @type {string | null} */ (null));
  const drag = useRef(/** @type {any} */ (null));
  const { bins, queue } = round;
  const current = queue[idx];
  const fall = raceFall(learner.band, rs.pace);

  const sort = (binId) => {
    if (!current) return;
    const bin = bins.find((b) => b.id === binId);
    if (binId === current.bin) {
      playSound("right");
      say(words(current.item));
      setRs((s) => raceStep(s, true));
      setGlowBin(null);
      setWrongBin(null);
      const next = idx + 1;
      setIdx(next);
      setAttempt(0);
      if (next === queue.length) setTimeout(() => onDone(), 600);
      return;
    }
    // A wrong basket: it bounces back to the top and falls again, a little slower.
    playSound("miss");
    say(t("race.notThere", { item: words(current.item), bin: bin?.say || bin?.label || "" }));
    setRs((s) => raceStep(s, false));
    setWrongBin(binId);
    setTimeout(() => setWrongBin(null), 500);
    setAttempt((a) => a + 1);
  };

  // Reached the ground without a basket: float back up and show the right basket.
  const landed = () => {
    setRs((s) => raceStep(s, false));
    setGlowBin(current.bin);
    setAttempt((a) => a + 1);
  };

  // Keys 1-3 pick a basket for the falling item.
  const onKey = useEffectEvent((e) => {
    const n = Number(e.key);
    if (n >= 1 && n <= bins.length) sort(bins[n - 1].id);
  });
  useEffect(() => {
    const h = (e) => onKey(e);
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  const down = (e) => {
    if (!current) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { x0: e.clientX, y0: e.clientY, moved: false };
    setHeld({ dx: 0, dy: 0 });
  };
  const move = (e) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x0;
    const dy = e.clientY - d.y0;
    if (Math.hypot(dx, dy) > 6) d.moved = true;
    setHeld({ dx, dy });
  };
  const up = (e) => {
    const d = drag.current;
    drag.current = null;
    setHeld(null);
    if (!d?.moved) return;
    // Hide the item for a moment so the basket under the finger is found.
    const el = e.currentTarget;
    el.style.visibility = "hidden";
    const target = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-basket]");
    el.style.visibility = "";
    if (target) sort(target.getAttribute("data-basket"));
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 1.5, width: "100%", maxWidth: 760 }}>
      <Typography role="status" sx={{ fontWeight: 800, color: "text.secondary" }}>
        {t("race.sorted", { n: rs.done, total: queue.length })}
      </Typography>
      {/* The sky the items fall through. */}
      <Box
        data-race-sky
        sx={{
          position: "relative",
          width: "100%",
          height: { xs: "clamp(260px, 50dvh, 420px)", sm: 340 },
          borderRadius: 5.5,
          border: `3px solid ${colors.line}`,
          background: `linear-gradient(${colors.sky.soft}, ${colors.cream})`,
          overflow: "hidden",
          touchAction: "none",
          // The lane is as tall as the sky: it slides down one sky-height, carrying the item
          // from just above the top to the ground.
          "@keyframes tbFall": {
            from: { transform: "translateY(0)" },
            to: { transform: "translateY(100%)" },
          },
        }}
      >
        {current && (
          <Box
            key={`${current.key}-${attempt}`}
            onAnimationEnd={landed}
            sx={{
              position: "absolute",
              inset: 0,
              pointerEvents: "none",
              animation: `tbFall ${fall}ms linear forwards`,
              animationPlayState: held ? "paused" : "running",
            }}
          >
            <Box
              data-race-item={current.item.id}
              data-bin={e2e ? current.bin : undefined}
              role="img"
              aria-label={t("race.item", { item: current.item.label })}
              onPointerDown={down}
              onPointerMove={move}
              onPointerUp={up}
              onPointerCancel={() => {
                drag.current = null;
                setHeld(null);
              }}
              sx={{
                position: "absolute",
                left: "50%",
                top: 0,
                width: { xs: 92, sm: 112 },
                height: { xs: 92, sm: 112 },
                transform: held ? `translate(calc(-50% + ${held.dx}px), calc(-100% + ${held.dy}px))` : "translate(-50%, -100%)",
                display: "grid",
                placeItems: "center",
                borderRadius: 4.5,
                bgcolor: "background.paper",
                border: `3px solid ${colors.sun.main}`,
                boxShadow: `0 6px 14px ${alpha(roles.shadow, 0.15)}`,
                fontSize: { xs: 52, sm: 64 },
                cursor: held ? "grabbing" : "grab",
                userSelect: "none",
                pointerEvents: "auto",
                touchAction: "none",
              }}
            >
              <ItemFace it={current.item} fallback />
            </Box>
          </Box>
        )}
      </Box>
      {/* The baskets. */}
      <Box role="group" aria-label={t("race.baskets")} sx={{ display: "grid", gridTemplateColumns: `repeat(${bins.length}, minmax(0, 1fr))`, gap: { xs: 1, sm: 2 }, width: "100%" }}>
        {bins.map((b, i) => {
          const glow = glowBin === b.id;
          return (
            <Box
              key={b.id}
              component="button"
              type="button"
              data-basket={b.id}
              onClick={() => sort(b.id)}
              aria-label={t("race.putIn", { bin: b.label, n: i + 1 })}
              className={[wrongBin === b.id ? "shake" : "", glow ? "glow" : ""].join(" ").trim() || undefined}
              sx={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 0.5,
                py: { xs: 1.25, sm: 2 },
                px: 1,
                minHeight: 88,
                borderRadius: 5.5,
                border: `3px solid ${glow ? colors.sun.main : colors.leaf.main}`,
                bgcolor: glow ? colors.sun.soft : colors.leaf.soft,
                cursor: "pointer",
                font: "inherit",
                color: "text.primary",
              }}
            >
              <Box component="span" aria-hidden="true" sx={{ fontSize: { xs: 30, sm: 40 }, lineHeight: 1 }}>
                {b.emoji || "🧺"}
              </Box>
              <Box component="span" sx={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: { xs: 15, sm: 19 } }}>
                {b.label}
              </Box>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
