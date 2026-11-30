"use client";
import { useEffect, useEffectEvent, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { colors } from "@trailbuddies/tokens";
import { t } from "@trailbuddies/i18n";
import { fitShape, rng, tangramGame } from "@trailbuddies/domain";
import { playSound } from "@/lib/sounds";

const isE2e = () => {
  try {
    return localStorage.getItem("tb_e2e") === "1";
  } catch {
    return false;
  }
};

/** A shape drawn in the box x, y, w, h (SVG units). */
export function ShapeSvg({ shape, x, y, w, h, dir, ...rest }) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  if (shape === "circle" || shape === "oval") return <ellipse cx={cx} cy={cy} rx={w / 2} ry={h / 2} {...rest} />;
  if (shape === "square" || shape === "rectangle") return <rect x={x} y={y} width={w} height={h} rx={Math.min(w, h) * 0.06} {...rest} />;
  if (shape === "triangle") {
    const pts = dir === "left" ? [[x, cy], [x + w, y], [x + w, y + h]] : [[cx, y], [x + w, y + h], [x, y + h]];
    return <polygon points={pts.map((p) => p.join(",")).join(" ")} strokeLinejoin="round" {...rest} />;
  }
  if (shape === "star") {
    const pts = Array.from({ length: 10 }, (_, i) => {
      const a = (Math.PI / 5) * i - Math.PI / 2;
      const r = i % 2 ? 0.4 : 1;
      return [cx + (w / 2) * r * Math.cos(a), cy + (h / 2) * r * Math.sin(a)];
    });
    return <polygon points={pts.map((p) => p.join(",")).join(" ")} strokeLinejoin="round" {...rest} />;
  }
  if (shape === "heart")
    return (
      <path
        d={`M${cx} ${y + h} C${x - w * 0.1} ${y + h * 0.55} ${x + w * 0.05} ${y} ${cx} ${y + h * 0.3} C${x + w * 0.95} ${y} ${x + w * 1.1} ${y + h * 0.55} ${cx} ${y + h} Z`}
        {...rest}
      />
    );
  return null;
}

const TRAY_COLOUR = { circle: "#8ecae6", square: "#f4a261", triangle: "#e63946", rectangle: "#43aa3b", oval: "#ffb703", star: "#ffd60a", heart: "#ff8fab" };
const DIMS = { circle: [70, 70], square: [70, 70], triangle: [76, 70], rectangle: [86, 52], oval: [86, 56], star: [76, 76], heart: [72, 68] };

/**
 * GAM-08 Tangram (Shape Town): a picture made of shape outlines; tap the shape that fits the
 * next part ("the roof is a triangle"). A shape the picture doesn't need gets "look again";
 * after two misses the next part and its shape glow.
 */
export default function Tangram({ learner, seed, say, onDone }) {
  const [game] = useState(() => tangramGame(learner.band, rng(seed)));
  const [e2e] = useState(isE2e);
  const [round, setRound] = useState(0);
  const [filled, setFilled] = useState(/** @type {number[]} */ ([]));
  const [misses, setMisses] = useState(0);
  const [wrong, setWrong] = useState(/** @type {string | null} */ (null));
  const [note, setNote] = useState("");
  const pic = game[round];
  const done = filled.length === pic.pieces.length;
  const nextIdx = pic.pieces.findIndex((_, i) => !filled.includes(i));

  const ask = useEffectEvent(() => say(t("tangram.ask", { what: pic.label })));
  useEffect(() => {
    ask();
  }, [round]);

  const tap = (shape) => {
    if (done) return;
    const i = fitShape(pic, filled, shape);
    if (i < 0) {
      playSound("miss");
      const line = t("tangram.wrong", { shape, what: pic.label });
      setNote(line);
      say(line);
      setMisses((m) => m + 1);
      setWrong(shape);
      setTimeout(() => setWrong(null), 500);
      return;
    }
    playSound("right");
    const next = [...filled, i];
    setFilled(next);
    setMisses(0);
    const finished = next.length === pic.pieces.length;
    const line = finished ? t("tangram.made", { what: pic.label }) : t("tangram.right", { part: pic.pieces[i].part.replace(/^./, (c) => c.toUpperCase()), shape });
    setNote(line);
    say(line);
    if (finished)
      setTimeout(() => {
        if (round + 1 >= game.length) return onDone();
        setRound(round + 1);
        setFilled([]);
        setNote("");
      }, 1800);
  };

  const hintShape = misses >= 2 && nextIdx >= 0 ? pic.pieces[nextIdx].shape : null;
  return (
    <Box data-tangram data-needs={e2e ? JSON.stringify(pic.pieces.map((p) => p.shape)) : undefined} sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: { xs: 1.25, sm: 2 }, width: "100%", maxWidth: 900 }}>
      <Typography role="status" sx={{ fontWeight: 800, color: "text.secondary" }}>
        {t("maze.question", { n: round + 1, total: game.length })}
      </Typography>
      <Typography component="p" data-tangram-ask sx={{ m: 0, fontFamily: "var(--font-display)", fontWeight: 800, fontSize: { xs: 22, sm: 30 }, textAlign: "center" }}>
        {t("tangram.askShort", { what: pic.label })}
      </Typography>
      <Typography aria-live="polite" data-tangram-note sx={{ minHeight: 28, fontWeight: 800, textAlign: "center" }}>
        {note}
      </Typography>
      <Box sx={{ display: "flex", flexDirection: { xs: "column", md: "row" }, gap: { xs: 1.5, md: 3 }, alignItems: "center", width: "100%", justifyContent: "center" }}>
        <Box
          component="svg"
          viewBox="0 0 100 100"
          role="img"
          aria-label={t("tangram.picture", { what: pic.label, n: filled.length, total: pic.pieces.length })}
          className={done ? "popin" : undefined}
          sx={{ width: { xs: "min(80vw, 300px)", md: 340 }, aspectRatio: "1", bgcolor: "background.paper", border: `3px solid ${colors.line}`, borderRadius: 5.5 }}
        >
          {pic.pieces.map((p, i) => {
            const on = filled.includes(i);
            return (
              <ShapeSvg
                key={i}
                {...p}
                data-piece={i}
                data-filled={on ? "1" : undefined}
                className={!on && hintShape && i === nextIdx ? "glow" : undefined}
                fill={on ? p.colour : "none"}
                stroke={on ? "#264653" : "#9a8f7a"}
                strokeWidth={on ? 1.2 : 1.6}
                strokeDasharray={on ? undefined : "3 2.5"}
              />
            );
          })}
        </Box>
        <Box role="group" aria-label={t("tangram.shapes")} sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: { xs: 1, sm: 1.5 }, maxWidth: 420, width: "100%" }}>
          {pic.tray.map((shape) => {
            const [w, h] = DIMS[shape];
            const glow = hintShape === shape;
            return (
              <Box
                key={shape}
                component="button"
                type="button"
                data-shape={shape}
                onClick={() => tap(shape)}
                disabled={done}
                aria-label={t("tangram.use", { shape })}
                className={[glow ? "glow" : "", wrong === shape ? "shake" : ""].join(" ").trim() || undefined}
                sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 0.5, p: 1, borderRadius: 4.5, border: `3px solid ${glow ? colors.sun.main : colors.line}`, bgcolor: "background.paper", cursor: "pointer", font: "inherit", color: "text.primary" }}
              >
                <svg viewBox="0 0 100 100" width="56" height="56" aria-hidden="true">
                  <ShapeSvg shape={shape} x={(100 - w) / 2} y={(100 - h) / 2} w={w} h={h} fill={TRAY_COLOUR[shape]} stroke="#264653" strokeWidth={3} />
                </svg>
                <Box component="span" sx={{ fontWeight: 800, fontSize: { xs: 14, sm: 16 } }}>
                  {shape}
                </Box>
              </Box>
            );
          })}
        </Box>
      </Box>
    </Box>
  );
}
