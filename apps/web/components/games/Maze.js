"use client";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { art, colors, roles } from "@trailbuddies/tokens";
import { t } from "@trailbuddies/i18n";
import { exitAt, extendPath, mazeGame, rng, solveMaze } from "@trailbuddies/domain";
import { ItemFace } from "@/components/MediaImage";
import Buddy from "@/components/art/Buddy";
import { playSound } from "@/lib/sounds";

const CELL = 100;
const SIDE = 46; // grass beside the maze
const TOP = 160; // room above the maze for the answer bubbles
const BOTTOM = 130; // room below for the buddy at the entrance
const HEDGE = { dark: art.maze.hedgeDark, main: art.maze.hedge, leaf: art.maze.leaf };
const GRASS = art.maze.grass;
const SAND = art.maze.sand;
const words = (it) => it.say || it.label;
const isE2e = () => {
  try {
    return localStorage.getItem("tb_e2e") === "1";
  } catch {
    return false;
  }
};
/** Calm mode or reduced motion: the buddy jumps instead of walking. */
const calm = () => typeof document !== "undefined" && document.documentElement.hasAttribute("data-calm");
/** Numbers and letters show as themselves; everything else as its picture. */
const Face = ({ it }) => (typeof it.number === "number" || typeof it.letter === "string" ? it.label : <ItemFace it={it} fallback />);
const key = (it) => (typeof it.letter === "string" ? "maze.findLetter" : typeof it.number === "number" ? "maze.find" : "maze.findThe");
const ask = (it) => t(key(it), { what: it.label });
const askSay = (it) => t(key(it), { what: typeof it.letter === "string" ? words(it).split(",")[0] : words(it) });

/**
 * GAM-07 Maze to the answer: the buddy asks for something; the three exits show answers.
 * Trace a path from the buddy to an exit (finger, mouse, or arrow keys); the buddy walks it.
 * The right exit: a cheer and the next question. A wrong one: the buddy says what it is and
 * goes back to the start; after two, the way to the right exit glows. Mistakes never end it.
 */
export default function Maze({ unit, learner, seed, say, onDone }) {
  const [game] = useState(() => mazeGame(unit, learner.band, rng(seed)));
  const [e2e] = useState(isE2e);
  const [qi, setQi] = useState(0);
  const q = game[qi];
  const { maze } = q;
  const [path, setPath] = useState(() => [maze.start]);
  const [walk, setWalk] = useState(/** @type {number | null} */ (null)); // index the buddy has reached
  const [misses, setMisses] = useState(0);
  const [mood, setMood] = useState("happy");
  const [note, setNote] = useState("");
  const board = useRef(/** @type {HTMLElement | null} */ (null));
  const tracing = useRef(/** @type {null | [number, number]} */ (null)); // last pointer point while drawing
  const W = maze.n * CELL + 2 * SIDE;
  const H = TOP + maze.n * CELL + BOTTOM;
  const px = (v) => `${(v / W) * 100}%`;
  const py = (v) => `${(v / H) * 100}%`;
  const centre = ([x, y]) => [SIDE + x * CELL + CELL / 2, TOP + y * CELL + CELL / 2];
  const entrance = [centre(maze.start)[0], TOP + maze.n * CELL + BOTTOM * 0.42];
  const busy = walk !== null;

  // Say each question as it appears.
  const askNow = useEffectEvent(() => say(askSay(q.target)));
  useEffect(() => {
    askNow();
  }, [qi]);

  // The buddy walks the traced path, then reacts at the exit.
  const arrive = useEffectEvent(() => {
    const exit = exitAt(maze, path[path.length - 1]);
    const chosen = q.answers[exit];
    if (exit === q.answer) {
      playSound("right");
      setMood("cheer");
      setNote(t("maze.right", { what: chosen.label }));
      say(t("maze.right", { what: words(chosen) }));
      setTimeout(() => {
        if (qi + 1 >= game.length) return onDone();
        setQi(qi + 1);
        setPath([game[qi + 1].maze.start]);
        setWalk(null);
        setMisses(0);
        setMood("happy");
        setNote("");
      }, 1400);
    } else {
      playSound("miss");
      setMood("think");
      setNote(t("maze.wrong", { what: chosen.label, target: q.target.label }));
      say(t("maze.wrong", { what: words(chosen), target: words(q.target) }));
      setMisses((m) => m + 1);
      setTimeout(() => {
        setPath([maze.start]);
        setWalk(null);
        setMood("happy");
        setNote("");
      }, 2200);
    }
  });
  const step = useEffectEvent(() => setWalk((w) => (w === null ? w : w + 1)));
  useEffect(() => {
    if (walk === null) return undefined;
    if (walk >= path.length - 1) {
      const id = setTimeout(arrive, 250);
      return () => clearTimeout(id);
    }
    const id = setTimeout(step, 140);
    return () => clearTimeout(id);
  }, [walk, path.length]);

  /** Trace through several cells at once (a quick finger can cross more than one). */
  const extendAll = (cells) => {
    if (busy || !cells.length) return;
    let next = path;
    for (const c of cells) {
      let after = extendPath(maze, next, c);
      // A quick sweep can cut a corner across a hedge: if the cell is a few steps away along
      // the paths, fill those steps in (a real finger loosely following the way).
      if (after === next && !next.some((p) => p[0] === c[0] && p[1] === c[1])) {
        const bridge = solveMaze(maze, next[next.length - 1], c);
        if (bridge.length >= 2 && bridge.length <= 4) for (const b of bridge.slice(1)) after = extendPath(maze, after, b);
      }
      next = after;
      if (exitAt(maze, next[next.length - 1]) >= 0) break;
    }
    if (next === path) return;
    setPath(next);
    if (exitAt(maze, next[next.length - 1]) >= 0) {
      tracing.current = null;
      setWalk(calm() ? next.length - 1 : 0);
    }
  };
  const extend = (cell) => extendAll([cell]);
  /** Pointer position in board units. */
  const pointAt = (e) => {
    const r = board.current.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
  };
  const cellOf = ([u, v]) => {
    const x = Math.floor((u - SIDE) / CELL);
    const y = Math.floor((v - TOP) / CELL);
    if (x >= 0 && y >= 0 && x < maze.n && y < maze.n) return [x, y];
    // Below the maze, by the entrance (where the buddy waits): the start.
    if (v >= TOP + maze.n * CELL && Math.abs(u - centre(maze.start)[0]) < CELL) return maze.start;
    return null;
  };
  /** The cells along the line between two pointer positions, in order. */
  const cellsBetween = (a, b) => {
    const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (CELL / 5)));
    const out = [];
    for (let i = 1; i <= steps; i++) {
      const c = cellOf([a[0] + ((b[0] - a[0]) * i) / steps, a[1] + ((b[1] - a[1]) * i) / steps]);
      if (c && !(out.length && out[out.length - 1][0] === c[0] && out[out.length - 1][1] === c[1])) out.push(c);
    }
    return out;
  };
  const down = (e) => {
    if (busy) return;
    // Pressing anywhere on the board starts drawing, the buddy and entrance included.
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const p = pointAt(e);
    tracing.current = p;
    const c = cellOf(p);
    if (c) extend(c);
  };
  const move = (e) => {
    if (!tracing.current) return;
    const p = pointAt(e);
    extendAll(cellsBetween(tracing.current, p));
    if (tracing.current) tracing.current = p;
  };

  // Arrow keys trace from the end of the path.
  const onKey = useEffectEvent((e) => {
    const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (!d) return;
    e.preventDefault();
    const [x, y] = path[path.length - 1];
    extend([x + d[0], y + d[1]]);
  });
  useEffect(() => {
    const h = (e) => onKey(e);
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  // Hedges: the outside edge (with gates at the exits and the entrance) and the inside walls.
  const openSet = new Set(maze.open);
  const isOpen = (a, b) => openSet.has([a.join(), b.join()].sort().join("|"));
  const lines = [];
  for (let x = 0; x < maze.n; x++)
    for (let y = 0; y < maze.n; y++) {
      const X = SIDE + x * CELL;
      const Y = TOP + y * CELL;
      if (x < maze.n - 1 && !isOpen([x, y], [x + 1, y])) lines.push([X + CELL, Y, X + CELL, Y + CELL]);
      if (y < maze.n - 1 && !isOpen([x, y], [x, y + 1])) lines.push([X, Y + CELL, X + CELL, Y + CELL]);
    }
  const gate = (i) => maze.exits.some((e) => e.cell[0] === i);
  const R = SIDE + maze.n * CELL;
  const B = TOP + maze.n * CELL;
  for (let i = 0; i < maze.n; i++) {
    if (!gate(i)) lines.push([SIDE + i * CELL, TOP, SIDE + (i + 1) * CELL, TOP]);
    if (i !== maze.start[0]) lines.push([SIDE + i * CELL, B, SIDE + (i + 1) * CELL, B]);
    lines.push([SIDE, TOP + i * CELL, SIDE, TOP + (i + 1) * CELL]);
    lines.push([R, TOP + i * CELL, R, TOP + (i + 1) * CELL]);
  }
  const hint = misses >= 2 && !busy ? solveMaze(maze, maze.start, maze.exits[q.answer].cell) : null;
  const shown = walk === null ? path : path.slice(0, walk + 1);
  // The buddy waits at the entrance while the path is drawn, then walks it.
  const at = walk === null ? entrance : centre(path[Math.min(walk, path.length - 1)]);
  const bubbleAt = (e) => [centre(e.cell)[0], TOP * 0.46];
  const BUBBLE = Math.min(CELL * 1.15, TOP * 0.82);
  const hedge = (stroke, width, dash) =>
    lines.map(([x1, y1, x2, y2], i) => (
      <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={stroke} strokeWidth={width} strokeLinecap="round" strokeDasharray={dash} />
    ));
  const flower = (x, y, k) => (
    <g key={k} transform={`translate(${x} ${y})`}>
      {[0, 72, 144, 216, 288].map((a) => (
        <circle key={a} cx={9 * Math.sin((a * Math.PI) / 180)} cy={-9 * Math.cos((a * Math.PI) / 180)} r={7} fill={k % 2 ? art.maze.petal : roles.surface} />
      ))}
      <circle r={5} fill={colors.sun.main} />
    </g>
  );

  return (
    <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 1.25, width: "100%" }}>
      <Typography role="status" sx={{ fontWeight: 800, color: "text.secondary" }}>
        {t("maze.question", { n: qi + 1, total: game.length })}
      </Typography>
      <Typography component="p" sx={{ m: 0, fontFamily: "var(--font-display)", fontWeight: 800, fontSize: { xs: 24, sm: 32 } }} data-maze-ask>
        {ask(q.target)}
      </Typography>
      <Box
        ref={board}
        key={q.id}
        data-maze
        data-n={maze.n}
        data-geom={JSON.stringify({ left: SIDE / W, top: TOP / H, cw: CELL / W, ch: CELL / H })}
        data-route={e2e ? JSON.stringify(solveMaze(maze, maze.start, maze.exits[q.answer].cell)) : undefined}
        data-wrong={e2e ? JSON.stringify(solveMaze(maze, maze.start, maze.exits[(q.answer + 1) % 3].cell)) : undefined}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={() => (tracing.current = null)}
        onPointerCancel={() => (tracing.current = null)}
        sx={{
          position: "relative",
          width: { xs: "min(94vw, 430px)", sm: `min(${((66 * W) / H).toFixed(1)}vh, 560px)` },
          aspectRatio: `${W} / ${H}`,
          touchAction: "none",
          userSelect: "none",
          borderRadius: 5.5,
          overflow: "hidden",
          cursor: "crosshair",
          // Pictures inside mustn't start a browser image drag.
          "& img": { WebkitUserDrag: "none", userDrag: "none", pointerEvents: "none" },
        }}
      >
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" style={{ position: "absolute", inset: 0 }} aria-hidden="true">
          <defs>
            <pattern id="tb-hedge-leaves" width="26" height="26" patternUnits="userSpaceOnUse">
              <rect width="26" height="26" fill={HEDGE.main} />
              <circle cx="6" cy="7" r="4" fill={HEDGE.leaf} />
              <circle cx="19" cy="18" r="4" fill={HEDGE.leaf} />
              <circle cx="20" cy="5" r="2.5" fill={HEDGE.leaf} opacity="0.8" />
              <circle cx="7" cy="20" r="2.5" fill={HEDGE.leaf} opacity="0.8" />
            </pattern>
          </defs>
          {/* grass, tufts and flowers */}
          <rect width={W} height={H} fill={GRASS} />
          {[
            [0.12, 0.06],
            [0.42, 0.04],
            [0.86, 0.07],
            [0.3, 0.97],
            [0.7, 0.95],
          ].map(([fx, fy], i) => (
            <path key={i} d={`M${fx * W - 10} ${fy * H + 8} l5 -14 l5 14 l5 -12 l5 12`} fill="none" stroke={HEDGE.dark} strokeWidth="3" strokeLinecap="round" opacity="0.45" />
          ))}
          {flower(26, 26, 1)}
          {flower(W - 28, 30, 2)}
          {flower(30, H - 30, 3)}
          {flower(W - 30, H - 34, 4)}
          {/* the sandy paths */}
          <rect x={SIDE} y={TOP} width={maze.n * CELL} height={maze.n * CELL} fill={SAND} />
          <rect x={centre(maze.start)[0] - CELL * 0.32} y={B} width={CELL * 0.64} height={BOTTOM * 0.42} fill={SAND} />
          {maze.exits.map((e) => (
            <rect key={e.side} x={centre(e.cell)[0] - CELL * 0.32} y={TOP * 0.6} width={CELL * 0.64} height={TOP * 0.4} fill={SAND} />
          ))}
          {hint && (
            <polyline points={hint.map((c) => centre(c).join(",")).join(" ")} fill="none" stroke={colors.sun.main} strokeWidth={34} strokeLinecap="round" strokeLinejoin="round" opacity={0.6} data-maze-hint />
          )}
          <polyline points={shown.map((c) => centre(c).join(",")).join(" ")} fill="none" stroke={colors.sky.main} strokeWidth={24} strokeLinecap="round" strokeLinejoin="round" opacity={0.85} />
          {/* hedges: bumpy bush edges, a dark edge, the bush, then leaves */}
          {hedge(HEDGE.dark, 56, "0 17")}
          {hedge(HEDGE.main, 50, "0 17")}
          {hedge(HEDGE.dark, 46)}
          {hedge("url(#tb-hedge-leaves)", 40)}
          {/* scalloped bubbles for the answers */}
          {maze.exits.map((e) => {
            const [cx, cy] = bubbleAt(e);
            const rr = BUBBLE / 2;
            return (
              <g key={e.side}>
                {Array.from({ length: 14 }, (_, k) => {
                  const a = (k / 14) * 2 * Math.PI;
                  return <circle key={k} cx={cx + rr * Math.cos(a)} cy={cy + rr * Math.sin(a)} r={rr * 0.24} fill={roles.surface} stroke={colors.sun.main} strokeWidth="5" />;
                })}
                <circle cx={cx} cy={cy} r={rr} fill={roles.surface} />
              </g>
            );
          })}
        </svg>
        {/* The answers at the gates. */}
        {maze.exits.map((e, i) => {
          const [x, y] = bubbleAt(e);
          return (
            <Box
              key={e.side}
              data-exit={i}
              data-right={e2e ? String(i === q.answer) : undefined}
              aria-label={t("maze.exit", { what: q.answers[i].label })}
              role="img"
              sx={{
                position: "absolute",
                left: px(x),
                top: py(y),
                transform: "translate(-50%, -50%)",
                width: px(BUBBLE * 0.9),
                aspectRatio: "1",
                display: "grid",
                placeItems: "center",
                fontFamily: "var(--font-display)",
                fontWeight: 800,
                fontSize: { xs: 26, sm: 38 },
                lineHeight: 1,
                pointerEvents: "none",
              }}
            >
              <Face it={q.answers[i]} />
            </Box>
          );
        })}
        {/* The buddy. */}
        <Box
          aria-hidden="true"
          sx={{ position: "absolute", left: px(at[0]), top: py(at[1]), transform: "translate(-50%, -62%)", width: px(CELL * 1.05), pointerEvents: "none", transition: "left .13s linear, top .13s linear", "& > *": { width: "100%", height: "auto" } }}
        >
          <Buddy id={learner.buddy} outfit={learner.outfit} mood={mood} size={64} still />
        </Box>
      </Box>
      <Typography aria-live="polite" data-maze-note sx={{ minHeight: 28, fontWeight: 800, textAlign: "center", color: note ? "text.primary" : "text.secondary" }}>
        {note || t("maze.how")}
      </Typography>
    </Box>
  );
}
