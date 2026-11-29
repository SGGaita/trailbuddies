"use client";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { colors } from "@trailbuddies/tokens";
import { t } from "@trailbuddies/i18n";
import { exitAt, extendPath, mazeGame, rng, solveMaze } from "@trailbuddies/domain";
import { ItemFace } from "@/components/MediaImage";
import Buddy from "@/components/art/Buddy";
import { playSound } from "@/lib/sounds";

const CELL = 100;
const PAD = 90; // room outside the maze for the answers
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
  const tracing = useRef(false);
  const T = maze.n * CELL + 2 * PAD;
  const pct = (v) => `${(v / T) * 100}%`;
  const centre = ([x, y]) => [PAD + x * CELL + CELL / 2, PAD + y * CELL + CELL / 2];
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

  const extend = (cell) => {
    if (busy) return;
    const next = extendPath(maze, path, cell);
    if (next === path) return;
    setPath(next);
    if (exitAt(maze, next[next.length - 1]) >= 0) {
      tracing.current = false;
      setWalk(calm() ? next.length - 1 : 0);
    }
  };
  const cellAt = (e) => {
    const r = board.current.getBoundingClientRect();
    const u = ((e.clientX - r.left) / r.width) * T - PAD;
    const v = ((e.clientY - r.top) / r.height) * T - PAD;
    const x = Math.floor(u / CELL);
    const y = Math.floor(v / CELL);
    return x >= 0 && y >= 0 && x < maze.n && y < maze.n ? [x, y] : null;
  };
  const down = (e) => {
    const c = cellAt(e);
    if (!c || busy) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    tracing.current = true;
    extend(c);
  };
  const move = (e) => {
    if (!tracing.current) return;
    const c = cellAt(e);
    if (c) extend(c);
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

  // Walls: the outside edge (with openings at the exits and the start) and the inside walls.
  const openSet = new Set(maze.open);
  const isOpen = (a, b) => openSet.has([a.join(), b.join()].sort().join("|"));
  const lines = [];
  for (let x = 0; x < maze.n; x++)
    for (let y = 0; y < maze.n; y++) {
      const X = PAD + x * CELL;
      const Y = PAD + y * CELL;
      if (x < maze.n - 1 && !isOpen([x, y], [x + 1, y])) lines.push([X + CELL, Y, X + CELL, Y + CELL]);
      if (y < maze.n - 1 && !isOpen([x, y], [x, y + 1])) lines.push([X, Y + CELL, X + CELL, Y + CELL]);
    }
  const gapAt = (side, i) => maze.exits.some((e) => e.side === side && (side === "top" ? e.cell[0] : e.cell[1]) === i);
  for (let i = 0; i < maze.n; i++) {
    const A = PAD + i * CELL;
    const B = PAD + maze.n * CELL;
    if (!gapAt("top", i)) lines.push([A, PAD, A + CELL, PAD]);
    if (i !== maze.start[0]) lines.push([A, B, A + CELL, B]);
    if (!gapAt("left", i)) lines.push([PAD, A, PAD, A + CELL]);
    if (!gapAt("right", i)) lines.push([B, A, B, A + CELL]);
  }
  const hint = misses >= 2 && !busy ? solveMaze(maze, maze.start, maze.exits[q.answer].cell) : null;
  const shown = walk === null ? path : path.slice(0, walk + 1);
  const at = centre(walk === null ? maze.start : path[Math.min(walk, path.length - 1)]);
  const where = (e) => {
    const [cx, cy] = centre(e.cell);
    if (e.side === "top") return [cx, PAD / 2];
    if (e.side === "left") return [PAD / 2, cy];
    return [T - PAD / 2, cy];
  };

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
        data-pad={PAD / T}
        data-route={e2e ? JSON.stringify(solveMaze(maze, maze.start, maze.exits[q.answer].cell)) : undefined}
        data-wrong={e2e ? JSON.stringify(solveMaze(maze, maze.start, maze.exits[(q.answer + 1) % 3].cell)) : undefined}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={() => (tracing.current = false)}
        onPointerCancel={() => (tracing.current = false)}
        sx={{ position: "relative", width: { xs: "min(94vw, 420px)", sm: "min(62vh, 540px)" }, aspectRatio: "1", touchAction: "none", userSelect: "none" }}
      >
        <svg viewBox={`0 0 ${T} ${T}`} width="100%" height="100%" style={{ position: "absolute", inset: 0 }} aria-hidden="true">
          <rect x={PAD} y={PAD} width={maze.n * CELL} height={maze.n * CELL} rx={18} fill={colors.leaf.soft} />
          {hint && (
            <polyline points={hint.map((c) => centre(c).join(",")).join(" ")} fill="none" stroke={colors.sun.main} strokeWidth={30} strokeLinecap="round" strokeLinejoin="round" opacity={0.55} data-maze-hint />
          )}
          <polyline points={shown.map((c) => centre(c).join(",")).join(" ")} fill="none" stroke={colors.sky.main} strokeWidth={22} strokeLinecap="round" strokeLinejoin="round" />
          {lines.map(([x1, y1, x2, y2], i) => (
            <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={colors.leaf.deep} strokeWidth={12} strokeLinecap="round" />
          ))}
        </svg>
        {/* The answers at the exits. */}
        {maze.exits.map((e, i) => {
          const [x, y] = where(e);
          return (
            <Box
              key={e.side}
              data-exit={i}
              data-right={e2e ? String(i === q.answer) : undefined}
              aria-label={t("maze.exit", { what: q.answers[i].label })}
              role="img"
              sx={{
                position: "absolute",
                left: pct(x),
                top: pct(y),
                transform: "translate(-50%, -50%)",
                width: pct(PAD * 0.95),
                aspectRatio: "1",
                display: "grid",
                placeItems: "center",
                bgcolor: "background.paper",
                border: `3px solid ${colors.sun.main}`,
                borderRadius: 4,
                fontFamily: "var(--font-display)",
                fontWeight: 800,
                fontSize: { xs: 24, sm: 34 },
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
          sx={{ position: "absolute", left: pct(at[0]), top: pct(at[1]), transform: "translate(-50%, -62%)", width: pct(CELL * 1.05), pointerEvents: "none", transition: "left .13s linear, top .13s linear", "& > *": { width: "100%", height: "auto" } }}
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
