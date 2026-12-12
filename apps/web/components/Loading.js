"use client";
import Box from "@mui/material/Box";
import LinearProgress from "@mui/material/LinearProgress";
import { loadProgress } from "@trailbuddies/domain";
import { t } from "@trailbuddies/i18n";
import { colors } from "@trailbuddies/tokens";
import Buddy from "@/components/art/Buddy";
import { useBoot } from "@/lib/boot";

/**
 * ONB-15: the one loading view for every area. The child's own buddy (Zip for grown-ups) over
 * three trail stones that light up in turn, and progress in the theme colour while lessons
 * download.
 */
export default function Loading({ label = "Loading" }) {
  const progress = loadProgress(useBoot().progress);
  return (
    <Box
      sx={{ minHeight: "100dvh", display: "grid", placeItems: "center", alignContent: "center", gap: 1.5, px: 2 }}
      role="status"
      aria-busy="true"
      aria-label={label}
      data-loading
    >
      <Buddy fallback="zip" size={90} />
      <Box aria-hidden="true" sx={{ display: "flex", gap: 1 }}>
        {[0, 1, 2].map((i) => (
          <Box key={i} className="stone-pulse" style={{ animationDelay: `${i * 0.2}s` }} sx={{ width: 14, height: 14, borderRadius: "50%", bgcolor: colors.primary.main }} />
        ))}
      </Box>
      {progress && (
        <Box sx={{ width: "min(280px, 80vw)", display: "grid", gap: 0.75, justifyItems: "center" }}>
          <LinearProgress
            variant="determinate"
            value={Math.round(progress.value * 100)}
            aria-label={t(progress.key, progress.vars)}
            sx={{ width: "100%", height: 10, borderRadius: 5, bgcolor: colors.primary.soft, "& .MuiLinearProgress-bar": { bgcolor: colors.primary.deep, borderRadius: 5 } }}
          />
          <Box sx={{ fontWeight: 800, color: "text.secondary" }}>{t(progress.key, progress.vars)}</Box>
        </Box>
      )}
      {label !== "Loading" && <Box sx={{ fontWeight: 800, color: "text.secondary" }}>{label}</Box>}
    </Box>
  );
}
