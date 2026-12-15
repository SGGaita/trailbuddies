"use client";
import { useState } from "react";
import Box from "@mui/material/Box";
import { hotspotBox, missLine, tapHotspot } from "@trailbuddies/domain";
import { alpha, colors, roles } from "@/lib/tokens";
import { t } from "@trailbuddies/i18n";
import { speak } from "@/lib/speech";
import { ItemFace } from "@/components/MediaImage";

/** Hotspots are never smaller than this to tap, whatever the screen (Scenario 4). */
const MIN_TAP = 44;

/**
 * LES-21 Scene hunt: a busy picture with a button over every region (hotspot), and the
 * things to find beside it (below on a phone). The buddy asks for one at a time; a find
 * sparkles and ticks its card, a miss says what was tapped. After two misses the right
 * region glows (the player's hint ladder).
 * @param {{ step: any, hint: any, done: boolean, onTry: Function, e2e: boolean, band: string, voice: boolean, buddy: string }} props
 */
export default function SceneHunt({ step, hint, done, onTry, e2e, band, voice, buddy }) {
  const { scene, targets, asks, spots: places = [] } = step.extra;
  const [found, setFound] = useState(/** @type {string[]} */ ([]));
  const [spots, setSpots] = useState(/** @type {string[]} */ ([])); // hotspots found, for their ring
  const want = targets[found.length];
  // CNT-11: a position word is found at one spot ("the cat under the table").
  const wantSpot = places[found.length] || null;
  const isAnswer = (h) => h.item === want && (!wantSpot || h.id === wantSpot);
  const glow = !done && want && (hint.misses >= 2 || hint.revealed);
  const say = (text) => speak(text, { band, buddy, enabled: voice });

  const tap = (h) => {
    if (done || !want) return;
    const res = tapHotspot({ scene, targets, spots: places }, found, h.id);
    if (res.correct) {
      const next = [...found, res.item];
      setFound(next);
      setSpots([...spots, h.id]);
      if (!res.finished) say(asks[next.length]);
      onTry({ correct: true, finished: res.finished, chosenId: res.item });
    } else {
      const item = step.items.find((i) => i.id === want);
      const message = missLine({ scene, spots: places }, found.length, h.id, item.say || item.label);
      onTry({ correct: false, finished: false, wrongIds: [], message });
    }
  };

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: { xs: "column", md: "row" },
        alignItems: { xs: "center", md: "flex-start" },
        gap: { xs: 1.5, md: 3 },
        width: "100%",
        maxWidth: 1100,
      }}
    >
      <Box
        data-scene={scene.id}
        sx={{
          position: "relative",
          width: "100%",
          maxWidth: { xs: "100%", md: 820 },
          aspectRatio: "16 / 10",
          borderRadius: 4.5,
          overflow: "hidden",
          border: `3px solid ${colors.sand}`,
          bgcolor: colors.sky.soft,
          flex: { md: "1 1 auto" },
        }}
      >
        {scene.imageSrc && (
          <Box
            component="img"
            src={scene.imageSrc}
            alt={scene.alt}
            loading="lazy"
            draggable={false}
            sx={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", userSelect: "none" }}
          />
        )}
        {scene.hotspots.map((h) => {
          const b = hotspotBox(h);
          const isFound = spots.includes(h.id);
          const lit = glow && isAnswer(h);
          return (
            <Box
              key={h.id}
              component="button"
              type="button"
              aria-label={h.label}
              onClick={() => tap(h)}
              {...(e2e ? { "data-hotspot": h.id, "data-item": h.item || "", "data-answer": isAnswer(h) ? "yes" : "no", "data-glow": lit ? "yes" : "no" } : {})}
              sx={{
                position: "absolute",
                left: `${b.left + b.width / 2}%`,
                top: `${b.top + b.height / 2}%`,
                width: `max(${MIN_TAP}px, ${b.width}%)`,
                height: `max(${MIN_TAP}px, ${b.height}%)`,
                transform: "translate(-50%, -50%)",
                p: 0,
                m: 0,
                border: 0,
                borderRadius: b.round ? "50%" : 2,
                background: "transparent",
                cursor: "pointer",
                outline: lit ? `4px solid ${colors.sun.main}` : "none",
                boxShadow: lit ? `0 0 0 8px ${alpha(colors.sun.main, 0.33)}` : isFound ? `0 0 0 4px ${colors.leaf.main}` : "none",
                animation: lit ? "tbPulse 1.1s ease-in-out infinite" : isFound ? "tbSparkle .7s ease-out" : "none",
                "&:focus-visible": { outline: `4px solid ${colors.sky.main}` },
                "@keyframes tbPulse": { "50%": { boxShadow: `0 0 0 14px ${alpha(colors.sun.main, 0.13)}` } },
                "@keyframes tbSparkle": { "0%": { boxShadow: `0 0 0 0 ${colors.sun.main}` }, "100%": { boxShadow: `0 0 0 18px ${alpha(colors.sun.main, 0.0)}` } },
              }}
            />
          );
        })}
      </Box>

      <Box
        component="ul"
        aria-label={t("hunt.list")}
        sx={{
          listStyle: "none",
          p: 0,
          m: 0,
          display: "flex",
          flexDirection: { xs: "row", md: "column" },
          flexWrap: "wrap",
          justifyContent: "center",
          gap: 1,
          flex: { md: "0 0 190px" },
        }}
      >
        {step.items.map((it) => {
          const got = found.includes(it.id);
          const now = it.id === want && !done;
          return (
            <Box
              component="li"
              key={it.id}
              data-target={it.id}
              data-found={got ? "yes" : "no"}
              aria-current={now ? "step" : undefined}
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1,
                minWidth: { xs: 0, md: 170 },
                px: 1.25,
                py: 0.75,
                borderRadius: 4.5,
                bgcolor: got ? colors.leaf.soft : roles.surface,
                border: `3px solid ${now ? colors.sun.main : got ? colors.leaf.main : colors.sand}`,
                fontWeight: 700,
                fontSize: { xs: 14, sm: 16 },
              }}
            >
              <Box sx={{ width: 36, height: 36, fontSize: 28, display: "grid", placeItems: "center" }}>
                <ItemFace it={it} />
              </Box>
              <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
                {it.label}
              </Box>
              {got && (
                <Box component="span" aria-label={t("hunt.found")} sx={{ ml: "auto", color: colors.leaf.main, fontSize: 20 }}>
                  ✓
                </Box>
              )}
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
