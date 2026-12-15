"use client";
import Link from "next/link";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { colors, roles } from "@trailbuddies/tokens";
import { t } from "@trailbuddies/i18n";
import { trailState } from "@trailbuddies/domain";
import Icon from "@/components/Icon";

/** Stops zig-zag across the card so the trail winds down it. */
const XS = [18, 50, 82, 50];
const ROW = 92;

/**
 * BLD-11 on Family Island (C22): a custom trail as a winding path of stones. Lessons open one
 * after another, then the checkpoint game, then the trophy.
 */
export default function TrailPath({ trail, lessons, learner }) {
  const st = trailState(trail, lessons, learner.progress, learner.games || []);
  const points = st.stops.map((_, i) => [XS[i % XS.length], i * ROW + 36]);
  const height = (st.stops.length - 1) * ROW + 90;
  // A smooth curve through the stones (x in %, y in px; the SVG stretches sideways only).
  const d = points
    .map(([x, y], i) => {
      if (!i) return `M ${x} ${y}`;
      const [px, py] = points[i - 1];
      return `C ${px} ${py + ROW / 2}, ${x} ${y - ROW / 2}, ${x} ${y}`;
    })
    .join(" ");
  let lessonNo = 0;
  return (
    <Box
      component="section"
      aria-label={t("trail.onIsland", { title: trail.title })}
      data-custom-trail={trail.title}
      data-finished={st.finished ? "yes" : "no"}
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: 1,
        p: { xs: 1.5, sm: 2 },
        borderRadius: 5.5,
        border: `3px dashed ${st.finished ? colors.leaf.main : colors.sun.main}`,
        bgcolor: "background.paper",
      }}
    >
      <Box sx={{ display: "flex", alignItems: "baseline", gap: 1, flexWrap: "wrap" }}>
        <Typography component="h3" sx={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: { xs: 20, sm: 24 } }}>
          {t("trail.onIsland", { title: trail.title })}
        </Typography>
        <Typography sx={{ color: "text.secondary", fontSize: 14 }}>{t("trail.progress", { done: st.done, n: st.total })}</Typography>
      </Box>
      <Box sx={{ position: "relative", height, mx: "auto", width: "100%", maxWidth: 420 }}>
        <Box
          component="svg"
          aria-hidden="true"
          viewBox={`0 0 100 ${height}`}
          preserveAspectRatio="none"
          sx={{ position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible" }}
        >
          <path d={d} fill="none" stroke={colors.line} strokeWidth="10" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          <path
            d={d}
            fill="none"
            stroke={roles.surface}
            strokeWidth="3"
            strokeDasharray="2 12"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </Box>
        {st.stops.map((s, i) => {
          const [x, y] = points[i];
          const n = s.kind === "lesson" ? ++lessonNo : 0;
          return (
            <Stop key={s.id} stop={s} n={n} trail={trail} style={{ left: `${x}%`, top: y }} />
          );
        })}
      </Box>
    </Box>
  );
}

function Stop({ stop, n, trail, style }) {
  const done = stop.state === "done";
  const next = stop.state === "next";
  const locked = stop.state === "locked";
  const game = stop.kind === "checkpoint" ? t(`trail.cp.${stop.game}`) : "";
  const label =
    stop.kind === "lesson"
      ? t(done ? "trail.stopDone" : locked ? "trail.stopLocked" : "trail.stop", { n, title: stop.lesson.title })
      : stop.kind === "checkpoint"
        ? t(locked ? "trail.checkpointLocked" : "trail.checkpointStop", { game })
        : t(done ? "trail.trophyWon" : "trail.trophy");
  const href =
    locked || stop.kind === "trophy"
      ? null
      : stop.kind === "lesson"
        ? `/play/custom?id=${stop.id}`
        : `/play/game/${stop.game}/trail?trail=${encodeURIComponent(trail.id)}`;
  const size = stop.kind === "trophy" ? 76 : 64;
  const face =
    stop.kind === "trophy" ? (
      <span style={{ fontSize: 40, filter: done ? "none" : "grayscale(1)", opacity: done ? 1 : 0.5 }}>🏆</span>
    ) : locked ? (
      <Icon name="lock" size={24} />
    ) : stop.kind === "checkpoint" ? (
      <span style={{ fontSize: 30 }}>{stop.game === "memory" ? "🃏" : "🧩"}</span>
    ) : done ? (
      <Icon name="check" size={28} />
    ) : (
      n
    );
  return (
    <Box
      sx={{
        position: "absolute",
        transform: `translate(-50%, -${size / 2}px)`,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 0.25,
        width: 104,
      }}
      style={style}
    >
      <Box
        component={href ? Link : "div"}
        href={href || undefined}
        aria-label={label}
        role={href ? undefined : "img"}
        data-stop={stop.kind}
        data-state={stop.state}
        className={next ? "glow" : undefined}
        sx={{
          width: size,
          height: size,
          borderRadius: "50%",
          display: "grid",
          placeItems: "center",
          fontFamily: "var(--font-display)",
          fontWeight: 800,
          fontSize: 26,
          textDecoration: "none",
          border: `4px solid ${done ? colors.leaf.main : next ? colors.sun.main : colors.line}`,
          bgcolor: done ? colors.leaf.soft : next ? colors.sun.soft : "background.default",
          color: done ? colors.leaf.deep : locked ? "text.secondary" : "text.primary",
          boxShadow: next ? `0 4px 0 ${colors.sun.main}` : "none",
        }}
      >
        {face}
      </Box>
      {stop.kind === "lesson" && (
        <Typography
          aria-hidden="true"
          sx={{
            fontSize: 13,
            fontWeight: 700,
            lineHeight: 1.15,
            textAlign: "center",
            color: locked ? "text.secondary" : "text.primary",
            bgcolor: "background.paper",
            px: 0.75,
            borderRadius: 2,
            maxWidth: 104,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {stop.lesson.title}
        </Typography>
      )}
    </Box>
  );
}
