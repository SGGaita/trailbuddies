"use client";
import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import LinearProgress from "@mui/material/LinearProgress";
import Typography from "@mui/material/Typography";
import { loadProgress, splashPhase } from "@trailbuddies/domain";
import { t } from "@trailbuddies/i18n";
import { colors } from "@trailbuddies/tokens";
import { useBoot } from "@/lib/boot";
import { useBrandImage } from "@/lib/brand";
import { BUDDY_ART } from "@/lib/art";
import Logo from "./Logo";

const SEEN = "tb_splashed";
const seenThisVisit = () => {
  try {
    return sessionStorage.getItem(SEEN) === "1";
  } catch {
    return false;
  }
};

/**
 * ONB-15: the launch splash. It's in the first HTML, so there's never a blank page: the trail,
 * the logo (or the four buddies and the name) and, while lessons download, progress in the theme
 * colour. It stays at least 0.8 s, hands over once the app has started, offers Try again after
 * 8 s, and shows once per visit. Calm mode and reduced motion: no hopping, just a fade.
 */
export default function Splash() {
  const boot = useBoot();
  const [phase, setPhase] = useState(/** @type {"show" | "slow" | "leaving" | "gone"} */ ("show"));
  const art = useBrandImage("splash");

  useEffect(() => {
    // Already shown in this visit (a reload or another page): get out of the way at once.
    if (seenThisVisit()) {
      const id = setTimeout(() => setPhase("gone"), 0);
      return () => clearTimeout(id);
    }
    // Time on screen is counted in ticks, not from the clock, so a device whose clock jumps or
    // stands still (time zones, tests) never keeps the splash up.
    let shown = 0;
    const tick = setInterval(() => {
      shown += 100;
      const p = splashPhase({ ready: boot.ready, elapsed: shown });
      if (p === "done") {
        clearInterval(tick);
        try {
          sessionStorage.setItem(SEEN, "1");
        } catch {
          /* private mode: it shows again next time, that's fine */
        }
        setPhase("leaving");
        setTimeout(() => setPhase("gone"), 300);
      } else setPhase(p);
    }, 100);
    return () => clearInterval(tick);
  }, [boot.ready]);

  if (phase === "gone") return null;
  const progress = loadProgress(boot.progress);
  return (
    <Box
      role="status"
      aria-busy={phase !== "leaving"}
      aria-label={t("splash.loading")}
      data-splash={phase}
      sx={{
        position: "fixed",
        inset: 0,
        zIndex: 2000,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 3,
        px: 2,
        bgcolor: colors.cream,
        background: `linear-gradient(180deg, ${colors.cream}e6, ${colors.cream}66 55%, ${colors.cream}00), url("${art || `${BUDDY_ART}/trail.webp`}") center 70% / cover no-repeat, ${colors.cream}`,
        opacity: phase === "leaving" ? 0 : 1,
        transition: "opacity .3s ease",
        pointerEvents: phase === "leaving" ? "none" : "auto",
      }}
    >
      <Logo width={360} hop />
      <Box sx={{ width: "min(320px, 80vw)", minHeight: 56, display: "flex", flexDirection: "column", gap: 1, alignItems: "center" }}>
        {progress && (
          <>
            <LinearProgress
              variant="determinate"
              value={Math.round(progress.value * 100)}
              aria-label={t(progress.key, progress.vars)}
              sx={{ width: "100%", height: 12, borderRadius: 6, bgcolor: colors.primary.soft, "& .MuiLinearProgress-bar": { bgcolor: colors.primary.deep, borderRadius: 6 } }}
            />
            <Typography aria-live="polite" sx={{ fontWeight: 800, color: colors.ink }}>
              {t(progress.key, progress.vars)}
            </Typography>
          </>
        )}
        {phase === "slow" && (
          <>
            <Typography aria-live="polite" sx={{ fontWeight: 800, color: colors.ink }}>
              {t("splash.slow")}
            </Typography>
            <Button variant="contained" onClick={() => window.location.reload()}>
              {t("splash.retry")}
            </Button>
          </>
        )}
      </Box>
    </Box>
  );
}
