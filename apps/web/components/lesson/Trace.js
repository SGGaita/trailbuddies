"use client";
import { useRef, useState } from "react";
import Box from "@mui/material/Box";
import { checkStroke } from "@trailbuddies/domain";
import { t } from "@trailbuddies/i18n";
import { colors } from "@trailbuddies/tokens";

const pathD = (pts) => pts.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join(" ");

/** Where the direction arrow sits on a stroke, and which way it points. */
function arrowFor(stroke) {
  const i = Math.min(stroke.length - 1, 4);
  const a = stroke[Math.max(0, i - 1)];
  const b = stroke[i];
  const deg = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
  return { x: b[0], y: b[1], deg };
}

/**
 * LES-12 Trace: the letter, number or shape as a wide outline with a dotted centre line. The
 * stroke to draw now has a green start dot and an arrow; finished strokes fill in. A stroke
 * that wanders off, starts in the wrong place or goes the wrong way is wiped with a gentle
 * retry (the player's hint ladder then shows a dot running along the path).
 */
export default function Trace({ step, hint, done, onTry, e2e }) {
  const { strokes, tolerance } = step.extra;
  const [n, setN] = useState(0);
  const [drawing, setDrawing] = useState(/** @type {[number, number][] | null} */ (null));
  const [retry, setRetry] = useState("");
  const box = useRef(/** @type {SVGSVGElement | null} */ (null));
  const current = strokes[n];
  const guide = hint.misses >= 2 || hint.revealed;

  const at = (e) => {
    const r = box.current.getBoundingClientRect();
    return /** @type {[number, number]} */ ([((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100]);
  };
  const down = (e) => {
    if (done || !current) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setRetry("");
    setDrawing([at(e)]);
  };
  const move = (e) => {
    if (!drawing) return;
    const p = at(e);
    const last = drawing[drawing.length - 1];
    if (Math.hypot(p[0] - last[0], p[1] - last[1]) >= 1.5) setDrawing([...drawing, p]);
  };
  const up = () => {
    if (!drawing) return;
    const res = checkStroke(drawing, current, tolerance);
    setDrawing(null);
    if (!res.ok) {
      setRetry(res.why === "start" ? t("trace.start") : res.why === "end" ? t("trace.direction") : t("trace.follow"));
      return onTry({ correct: false, finished: false, wrongIds: [] });
    }
    const next = n + 1;
    setN(next);
    if (next === strokes.length) onTry({ correct: true, finished: true });
  };

  const arrow = current ? arrowFor(current) : null;
  return (
    <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 1.5 }}>
      <Box
        component="svg"
        ref={box}
        viewBox="0 0 100 100"
        role="img"
        aria-label={t("trace.label", { what: step.target.label, n: Math.min(n + 1, strokes.length), total: strokes.length })}
        data-trace={e2e ? JSON.stringify(strokes) : undefined}
        data-stroke={n}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => setDrawing(null)}
        sx={{
          width: { xs: "min(78vw, 300px)", sm: "min(48vh, 380px)" },
          aspectRatio: "1",
          bgcolor: "background.paper",
          border: `3px solid ${colors.line}`,
          borderRadius: 7,
          touchAction: "none",
          userSelect: "none",
          cursor: done ? "default" : "crosshair",
        }}
      >
        {/* the outline: wide and soft, like a groove to follow */}
        {strokes.map((s, i) => (
          <path key={`o${i}`} d={pathD(s)} fill="none" stroke={colors.sand} strokeWidth={15} strokeLinecap="round" strokeLinejoin="round" />
        ))}
        {/* finished strokes */}
        {strokes.slice(0, done ? strokes.length : n).map((s, i) => (
          <path key={`d${i}`} d={pathD(s)} fill="none" stroke={colors.leaf.main} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
        ))}
        {/* the stroke to draw now: dotted centre line, start dot, arrow */}
        {current && !done && (
          <>
            <path d={pathD(current)} fill="none" stroke={colors.muted} strokeWidth={1.4} strokeDasharray="2.5 3" strokeLinecap="round" />
            <circle cx={current[0][0]} cy={current[0][1]} r={5.5} fill={colors.leaf.main} className="pulse" data-start />
            <g transform={`translate(${arrow.x} ${arrow.y}) rotate(${arrow.deg})`}>
              <path d="M -3 -3.2 L 3 0 L -3 3.2 Z" fill={colors.sun.main} stroke={colors.ink} strokeWidth={0.6} />
            </g>
            {guide && (
              <circle r={3.5} fill={colors.sun.main} data-guide>
                <animateMotion dur="2.2s" repeatCount="indefinite" path={pathD(current)} />
              </circle>
            )}
          </>
        )}
        {/* the child's finger */}
        {drawing && drawing.length > 1 && (
          <path d={pathD(drawing)} fill="none" stroke={colors.sun.deep} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" opacity={0.85} />
        )}
      </Box>
      <Box role="status" aria-live="polite" sx={{ minHeight: 24, fontWeight: 800, color: "text.secondary", textAlign: "center" }}>
        {retry || (strokes.length > 1 && !done ? t("trace.strokeN", { n: Math.min(n + 1, strokes.length), total: strokes.length }) : "")}
      </Box>
    </Box>
  );
}
