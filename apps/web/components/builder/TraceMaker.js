"use client";
import { useRef, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { DRAW_LIMITS, GLYPHS, LIMITS, TRACE_LIBRARY, normaliseStrokes, textGlyph, traceStrokesOf, traceTolerance } from "@trailbuddies/domain";
import { t } from "@trailbuddies/i18n";
import { colors, roles } from "@trailbuddies/tokens";
import Trace from "@/components/lesson/Trace";
import { ChoiceChip } from "./parts";

const MODES = ["none", "draw", "shape", "text"];
const modeOf = (tr) => (!tr ? "none" : "strokes" in tr ? "draw" : "shape" in tr ? "shape" : "text");
const pathD = (pts) => pts.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join(" ");

/** A small drawing of strokes, for the shapes library and the saved drawing. */
function Strokes({ strokes, size = 64 }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      {strokes.map((s, i) => (
        <path key={i} d={pathD(s)} fill="none" stroke={colors.ink} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </svg>
  );
}

/**
 * BLD-17: a grown-up gives a card something to trace. Draw it stroke by stroke on a square pad
 * (smoothed and fitted to the box when saved, each stroke keeping its start and direction), pick
 * a ready-made shape, or type a name or word to trace from the app's letters. A preview lets the
 * grown-up try it with the same start dot, arrows and retries as a child. Only points are kept.
 * @param {{ value: any, label: string, onChange: (trace: any) => void }} props
 */
export default function TraceMaker({ value, label, onChange }) {
  const [mode, setMode] = useState(modeOf(value));
  const [raw, setRaw] = useState(/** @type {number[][][]} */ ([]));
  const [pen, setPen] = useState(/** @type {number[][] | null} */ (null));
  const [problem, setProblem] = useState("");
  const [text, setText] = useState(value && "text" in value ? value.text : "");
  const [tries, setTries] = useState(0);
  const pad = useRef(/** @type {SVGSVGElement | null} */ (null));
  const strokes = traceStrokesOf(value);

  const at = (e) => {
    const r = pad.current.getBoundingClientRect();
    return [Math.round(((e.clientX - r.left) / r.width) * 1000) / 10, Math.round(((e.clientY - r.top) / r.height) * 1000) / 10];
  };
  const down = (e) => {
    if (raw.length >= DRAW_LIMITS.strokes) return setProblem("many");
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setPen([at(e)]);
    setProblem("");
  };
  const move = (e) => pen && setPen([...pen, at(e)]);
  const up = () => {
    if (pen && pen.length > 1) setRaw((r) => [...r, pen]);
    setPen(null);
  };
  const useDrawing = () => {
    const res = normaliseStrokes(raw);
    if ("error" in res) return setProblem(res.error);
    onChange({ strokes: res.strokes });
    setTries((n) => n + 1);
  };
  const pick = (m) => {
    setMode(m);
    setProblem("");
    if (m === "none") onChange(undefined);
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1.25 }} data-testid="trace-maker">
      <Box role="group" aria-label={t("builder.trace")} sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
        {MODES.map((m) => (
          <ChoiceChip key={m} on={mode === m} onClick={() => pick(m)}>
            {t(`builder.trace.${m}`)}
          </ChoiceChip>
        ))}
      </Box>

      {mode === "draw" && (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1, alignItems: "flex-start" }}>
          <Typography sx={{ fontSize: 13, color: "text.secondary" }}>{t("builder.trace.drawHow", { n: DRAW_LIMITS.strokes })}</Typography>
          <Box
            component="svg"
            ref={pad}
            viewBox="0 0 100 100"
            role="img"
            aria-label={t("builder.trace.pad", { n: raw.length })}
            data-testid="trace-pad"
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            sx={{ width: { xs: 240, sm: 280 }, height: { xs: 240, sm: 280 }, bgcolor: roles.surface, border: `2px dashed ${colors.line}`, borderRadius: 4.5, touchAction: "none", cursor: "crosshair" }}
          >
            {[...raw, ...(pen ? [pen] : [])].map((s, i) => (
              <path key={i} d={pathD(s)} fill="none" stroke={colors.sky.main} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
            ))}
            {raw.map((s, i) => (
              <g key={`n${i}`}>
                <circle cx={s[0][0]} cy={s[0][1]} r={3.5} fill={colors.leaf.main} />
                <text x={s[0][0]} y={s[0][1] + 1.4} fontSize={4} textAnchor="middle" fill={roles.onAccent} fontWeight="bold">
                  {i + 1}
                </text>
              </g>
            ))}
          </Box>
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
            <Button size="small" variant="outlined" disabled={!raw.length} onClick={() => setRaw(raw.slice(0, -1))}>
              {t("builder.trace.undo")}
            </Button>
            <Button size="small" variant="outlined" disabled={!raw.length} onClick={() => setRaw([])}>
              {t("builder.trace.clear")}
            </Button>
            <Button size="small" variant="contained" disabled={!raw.length} onClick={useDrawing}>
              {t("builder.trace.use")}
            </Button>
          </Box>
        </Box>
      )}

      {mode === "shape" && (
        <Box role="group" aria-label={t("builder.trace.shapes")} sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
          {Object.entries(TRACE_LIBRARY).map(([name, s]) => {
            const on = value && "shape" in value && value.shape === name;
            return (
              <Box
                key={name}
                component="button"
                type="button"
                aria-pressed={on}
                aria-label={t(`builder.trace.shape.${name}`)}
                onClick={() => {
                  onChange({ shape: name });
                  setTries((n) => n + 1);
                }}
                sx={{ p: 0.5, bgcolor: roles.surface, border: `3px solid ${on ? colors.leaf.main : colors.line}`, borderRadius: 4, cursor: "pointer", display: "grid", placeItems: "center" }}
              >
                <Strokes strokes={s} size={52} />
              </Box>
            );
          })}
        </Box>
      )}

      {mode === "text" && (
        <TextField
          size="small"
          label={t("builder.trace.textLabel")}
          value={text}
          onChange={(e) => {
            const v = e.target.value.replace(/[^A-Za-z ]/g, "").slice(0, LIMITS.traceText);
            setText(v);
            onChange(textGlyph(v.trim()) ? { text: v.trim() } : undefined);
          }}
          helperText={t("builder.trace.textHelp")}
          slotProps={{ htmlInput: { maxLength: LIMITS.traceText, autoComplete: "off" } }}
          sx={{ maxWidth: 280 }}
        />
      )}

      {problem && (
        <Typography role="alert" sx={{ color: colors.bad.main, fontWeight: 700, fontSize: 13 }}>
          {t(`builder.trace.problem.${problem}`)}
        </Typography>
      )}

      {value && "text" in value && mode === "text" && (
        <Box data-testid="trace-preview" sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
          <Typography sx={{ fontWeight: 700, fontSize: 14 }}>{t("builder.trace.letters")}</Typography>
          <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap" }}>
            {[...value.text].map((ch, i) =>
              GLYPHS[ch] || GLYPHS[ch.toUpperCase()] ? (
                <Box key={i} sx={{ bgcolor: roles.surface, border: `2px solid ${colors.line}`, borderRadius: 3, p: 0.25 }}>
                  <Strokes strokes={GLYPHS[ch] || GLYPHS[ch.toUpperCase()]} size={44} />
                </Box>
              ) : null,
            )}
          </Box>
        </Box>
      )}

      {strokes && mode !== "none" && mode !== "text" && (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5 }} data-testid="trace-preview">
          <Typography sx={{ fontWeight: 700, fontSize: 14 }}>{t("builder.trace.try")}</Typography>
          <Box sx={{ maxWidth: 300 }}>
            <Trace
              key={`${JSON.stringify(strokes).length}-${tries}`}
              step={{ target: { label }, extra: { strokes, tolerance: traceTolerance("sprout") } }}
              hint={{ misses: 0, revealed: false }}
              done={false}
              onTry={() => {}}
              e2e={false}
            />
          </Box>
        </Box>
      )}
    </Box>
  );
}
