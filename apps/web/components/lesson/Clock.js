"use client";
import { useRef, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import { angleOf, checkClock, formatTime, handAngles, hourAt, minuteAt, stepClock } from "@trailbuddies/domain";
import { t } from "@trailbuddies/i18n";
import { colors } from "@trailbuddies/tokens";

const C = 100; // centre of the 200 x 200 face
const HOUR_LEN = 46;
const MIN_LEN = 62;
const tip = (deg, len) => [C + len * Math.sin((deg * Math.PI) / 180), C - len * Math.cos((deg * Math.PI) / 180)];
const gap = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

/**
 * LES-13 Clock setter (C26): drag the hands to show the time, or use the buttons. The long
 * hand snaps to 5-minute steps and carries the hour round, like a real clock; Done checks it.
 * A miss says which hand to look at; the hint ladder then shows where both hands go.
 */
export default function Clock({ step, hint, done, onTry, e2e }) {
  const want = step.extra.time;
  const [set, setSet] = useState(step.extra.start);
  const [hand, setHand] = useState(/** @type {"h" | "m" | null} */ (null));
  const [retry, setRetry] = useState("");
  const [shake, setShake] = useState(0);
  const face = useRef(/** @type {SVGSVGElement | null} */ (null));
  const angles = handAngles(set);
  const showHint = hint.misses >= 2 || hint.revealed;

  const pointer = (e) => {
    const r = face.current.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 200;
    const y = ((e.clientY - r.top) / r.height) * 200;
    return { deg: angleOf(x, y, C, C), dist: Math.hypot(x - C, y - C) };
  };
  const moveTo = (which, deg) =>
    setSet((cur) => {
      if (which === "h") return { h: hourAt(deg, cur.m), m: cur.m };
      const m = minuteAt(deg);
      // Past 12 the hour moves on (or back), as on a real clock.
      const d = cur.m >= 45 && m <= 15 ? 1 : cur.m <= 15 && m >= 45 ? -1 : 0;
      return { h: stepClock(cur, "h", d).h, m };
    });
  const down = (e) => {
    if (done) return;
    const p = pointer(e);
    if (p.dist > 96) return;
    // A touch on a hand grabs it; elsewhere the inner ring moves the short hand and the outer
    // ring the long hand (so a tap also works).
    const onH = gap(p.deg, angles.hour) < 14 && p.dist <= HOUR_LEN + 10;
    const onM = gap(p.deg, angles.minute) < 14 && p.dist <= MIN_LEN + 12;
    const inner = p.dist < 52;
    const which = onH && onM ? (inner ? "h" : "m") : onH ? "h" : onM ? "m" : inner ? "h" : "m";
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setHand(which);
    setRetry("");
    moveTo(which, p.deg);
  };
  const move = (e) => hand && moveTo(hand, pointer(e).deg);
  const nudge = (which, d) => {
    setRetry("");
    setSet((cur) => stepClock(cur, which, d));
  };
  const check = () => {
    const res = checkClock(set, want);
    if (res.ok) return onTry({ correct: true, finished: true });
    setRetry(t(res.why === "minute" ? "clock.longHand" : "clock.shortHand"));
    setShake((n) => n + 1);
    onTry({ correct: false, finished: false, wrongIds: [] });
  };

  const [hx, hy] = tip(angles.hour, HOUR_LEN);
  const [mx, my] = tip(angles.minute, MIN_LEN);
  const goal = handAngles(want);
  const [gx, gy] = tip(goal.minute, MIN_LEN);
  const [ghx, ghy] = tip(goal.hour, HOUR_LEN);
  const btn = { borderRadius: 3, fontWeight: 800, flex: 1, minHeight: { xs: 44, md: 48 }, whiteSpace: "nowrap", px: 1 };

  return (
    <Box sx={{ display: "flex", flexDirection: { xs: "column", md: "row" }, gap: { xs: 1, md: 5 }, alignItems: "center", justifyContent: "center" }}>
      <Box key={shake} className={shake ? "shake" : undefined}>
        <Box
          component="svg"
          ref={face}
          viewBox="0 0 200 200"
          role="img"
          aria-label={t("clock.label", { time: formatTime(set) })}
          data-clock={e2e ? formatTime(want) : undefined}
          data-set={formatTime(set)}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={() => setHand(null)}
          onPointerCancel={() => setHand(null)}
          sx={{ width: { xs: "min(60vw, 230px)", sm: "min(40vh, 300px)", md: "min(46vh, 380px)" }, aspectRatio: "1", display: "block", touchAction: "none", userSelect: "none", cursor: done ? "default" : hand ? "grabbing" : "grab" }}
        >
          <circle cx={C} cy={C} r={94} fill="#fff" stroke={colors.ink} strokeWidth={6} />
          {Array.from({ length: 60 }, (_, i) => {
            const [x1, y1] = tip(i * 6, i % 5 ? 88 : 84);
            const [x2, y2] = tip(i * 6, 90);
            return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={colors.muted} strokeWidth={i % 5 ? 0.8 : 2} />;
          })}
          {Array.from({ length: 12 }, (_, i) => {
            const [x, y] = tip((i + 1) * 30, 72);
            return (
              <text key={i} x={x} y={y + 7} textAnchor="middle" fontFamily="var(--font-display), 'Baloo 2', sans-serif" fontWeight={800} fontSize={20} fill={colors.ink}>
                {i + 1}
              </text>
            );
          })}
          {/* hint: ghost hands where the answer goes */}
          {showHint && !done && (
            <g opacity={0.35} data-hint-hands>
              <line x1={C} y1={C} x2={ghx} y2={ghy} stroke={colors.sun.deep} strokeWidth={9} strokeLinecap="round" />
              <line x1={C} y1={C} x2={gx} y2={gy} stroke={colors.sun.deep} strokeWidth={6} strokeLinecap="round" />
            </g>
          )}
          <line x1={C} y1={C} x2={hx} y2={hy} stroke={colors.ink} strokeWidth={9} strokeLinecap="round" data-hand="hour" />
          <line x1={C} y1={C} x2={mx} y2={my} stroke={colors.sky.main} strokeWidth={6} strokeLinecap="round" data-hand="minute" />
          <circle cx={mx} cy={my} r={hand === "m" ? 8 : 6} fill={colors.sky.main} />
          <circle cx={hx} cy={hy} r={hand === "h" ? 8 : 6} fill={colors.ink} />
          <circle cx={C} cy={C} r={7} fill={colors.ink} />
        </Box>
      </Box>

      <Box sx={{ display: "flex", flexDirection: "column", gap: { xs: 1, md: 1.5 }, width: { xs: "min(100%, 340px)", md: 300 } }}>
        <Box sx={{ fontFamily: "var(--font-display), 'Baloo 2', sans-serif", fontWeight: 800, fontSize: { xs: 30, md: 44 }, textAlign: "center", fontVariantNumeric: "tabular-nums", lineHeight: 1.1 }} aria-hidden>
          {formatTime(set)}
        </Box>
        <Box sx={{ bgcolor: "background.paper", border: `2px solid ${colors.line}`, borderRadius: 4.5, p: { xs: 1, md: 1.5 } }}>
          <Box sx={{ fontWeight: 800, mb: 0.75 }}>{t("clock.short")}</Box>
          <Box sx={{ display: "flex", gap: 1 }}>
            <Button variant="outlined" color="inherit" sx={btn} disabled={done} onClick={() => nudge("h", -1)} aria-label={t("clock.hourBack")}>
              {t("clock.back")}
            </Button>
            <Button variant="outlined" color="inherit" sx={btn} disabled={done} onClick={() => nudge("h", 1)} aria-label={t("clock.hourForward")}>
              {t("clock.forward")}
            </Button>
          </Box>
        </Box>
        <Box sx={{ bgcolor: "background.paper", border: `2px solid ${colors.line}`, borderRadius: 4.5, p: { xs: 1, md: 1.5 } }}>
          <Box sx={{ fontWeight: 800, mb: 0.75, color: colors.sky.deep }}>{t("clock.long")}</Box>
          <Box sx={{ display: "flex", gap: 1 }}>
            <Button variant="outlined" color="inherit" sx={btn} disabled={done} onClick={() => nudge("m", -5)} aria-label={t("clock.minuteBack")}>
              {t("clock.back5")}
            </Button>
            <Button variant="outlined" color="inherit" sx={btn} disabled={done} onClick={() => nudge("m", 5)} aria-label={t("clock.minuteForward")}>
              {t("clock.forward5")}
            </Button>
          </Box>
        </Box>
        <Button variant="contained" size="large" disabled={done} onClick={check} sx={{ borderRadius: 4, fontWeight: 800, minHeight: { xs: 50, md: 56 }, fontSize: 20 }}>
          {t("clock.done")}
        </Button>
        <Box role="status" aria-live="polite" sx={{ minHeight: 24, fontWeight: 800, color: "text.secondary", textAlign: "center" }}>
          {retry}
          {showHint && !done ? ` ${step.extra.hint}` : ""}
        </Box>
      </Box>
    </Box>
  );
}
