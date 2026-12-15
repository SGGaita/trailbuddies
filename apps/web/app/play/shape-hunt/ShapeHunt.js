"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { speak, stop } from "@/lib/speech";
import { useFamily } from "@/lib/store";
import { levels, shapes, streetObjects } from "./activities";
import styles from "./shape-hunt.module.css";
import { art } from "@trailbuddies/tokens";

const corners = [
  [65, 52],
  [295, 52],
  [295, 178],
  [65, 178],
];
const sides = corners.map((start, index) => [start, corners[(index + 1) % corners.length]]);

function nearSegment([x, y], [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const length = dx * dx + dy * dy;
  const fraction = length ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / length)) : 0;
  return Math.hypot(x - ax - fraction * dx, y - ay - fraction * dy) <= 9;
}

function countTracedSides(strokes) {
  return sides.filter(([[ax, ay], [bx, by]]) => {
    const samples = Array.from({ length: 9 }, (_, index) => {
      const fraction = (index + 1) / 10;
      return [ax + (bx - ax) * fraction, ay + (by - ay) * fraction];
    });
    return (
      samples.filter((point) =>
        strokes.some((stroke) =>
          stroke.some((end, index) => index > 0 && nearSegment(point, stroke[index - 1], end)),
        ),
      ).length >= 7
    );
  }).length;
}

function Picture({ type }) {
  return <span aria-hidden="true" className={styles[type]} />;
}

function Street({ found, missed, choose }) {
  return (
    <div className={styles.street} aria-label="Shape Town street">
      <span className={styles.cloud} aria-hidden="true" />
      <span className={styles.shop} aria-hidden="true" />
      <span className={styles.tree} aria-hidden="true" />
      <span className={styles.bus} aria-hidden="true" />
      <span className={styles.signpost} aria-hidden="true" />
      {streetObjects.map((object) => (
        <button
          key={object.id}
          type="button"
          className={styles.hotspot}
          data-found={found.includes(object.id)}
          data-missed={missed === object.id}
          aria-label={object.name}
          aria-pressed={found.includes(object.id)}
          onClick={() => choose(object)}
          style={{ left: object.left + "%", top: object.top + "%" }}
        >
          <Picture type={object.id} />
        </button>
      ))}
    </div>
  );
}

function TraceWindow({ say, onComplete }) {
  const [mode, setMode] = useState("corners");
  const [marked, setMarked] = useState([]);
  const [strokes, setStrokes] = useState([]);
  const [covered, setCovered] = useState(0);
  const [message, setMessage] = useState("Tap the four corners.");
  const active = useRef(null);
  const complete = marked.length === 4 && covered === 4;

  function changeMode(next) {
    setMode(next);
    setMessage(
      next === "corners" ? "Tap the four corners." : "Follow the dotted lines with your finger or mouse.",
    );
  }

  function mark(index) {
    if (marked.includes(index)) return;
    const next = [...marked, index];
    setMarked(next);
    if (next.length < 4) {
      setMessage(next.length + " of 4 corners marked.");
    } else if (covered === 4) {
      finish();
    } else {
      changeMode("trace");
      say("You found four corners. Now trace the four sides.");
    }
  }

  function point(event) {
    const svg = event.currentTarget;
    const location = svg.createSVGPoint();
    location.x = event.clientX;
    location.y = event.clientY;
    const matrix = svg.getScreenCTM();
    if (!matrix) return null;
    const { x, y } = location.matrixTransform(matrix.inverse());
    return [x, y];
  }

  function start(event) {
    if (mode !== "trace" || complete || active.current || event.button !== 0) return;
    const startPoint = point(event);
    if (!startPoint) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    active.current = { id: event.pointerId, points: [startPoint] };
    setStrokes((previous) => [...previous, [startPoint]]);
  }

  function move(event) {
    if (active.current?.id !== event.pointerId) return;
    const nextPoint = point(event);
    if (!nextPoint) return;
    active.current.points.push(nextPoint);
    const nextStroke = [...active.current.points];
    setStrokes((previous) => [...previous.slice(0, -1), nextStroke]);
  }

  function finish() {
    const explanation = "It has four straight sides and four square corners.";
    setMessage(explanation);
    say(explanation);
    onComplete();
  }

  function end(event) {
    if (active.current?.id !== event.pointerId) return;
    const nextPoint = event.type === "pointerup" ? point(event) : null;
    const lastStroke = nextPoint ? [...active.current.points, nextPoint] : [...active.current.points];
    active.current = null;
    const nextStrokes = [...strokes.slice(0, -1), lastStroke];
    setStrokes(nextStrokes);
    const nextCovered = countTracedSides(nextStrokes);
    setCovered(nextCovered);
    if (nextCovered === 4 && marked.length === 4) {
      finish();
    } else if (nextCovered === 4) {
      changeMode("corners");
    } else {
      setMessage(nextCovered + " of 4 sides traced. Follow each dotted side.");
    }
  }

  function clear() {
    active.current = null;
    setStrokes([]);
    setCovered(0);
    setMarked([]);
    changeMode("corners");
  }

  return (
    <>
      <div className={styles.tools} aria-label="Window tools">
        <button type="button" aria-pressed={mode === "corners"} onClick={() => changeMode("corners")}>
          Tap corners
        </button>
        <button type="button" aria-pressed={mode === "trace"} onClick={() => changeMode("trace")}>
          Trace sides
        </button>
        <button type="button" onClick={clear} disabled={complete}>
          Clear
        </button>
      </div>
      <div className={styles.traceBoard}>
        <svg
          viewBox="0 0 360 230"
          className={styles.traceCanvas}
          data-drawing={mode === "trace"}
          role="img"
          aria-label="A rectangular window with four dotted sides"
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
          onLostPointerCapture={end}
        >
          <rect x="58" y="45" width="244" height="140" rx="5" fill={art.wood.frame} />
          <rect x="65" y="52" width="230" height="126" fill={art.window.glass} />
          <path d="M180 52V178M65 115H295" stroke={art.window.bar} strokeWidth="5" />
          <rect
            x="65"
            y="52"
            width="230"
            height="126"
            fill="none"
            stroke={art.window.outline}
            strokeWidth="3"
            strokeDasharray="5 6"
          />
          {strokes.map((stroke, index) => (
            <polyline
              key={index}
              points={stroke.map((pair) => pair.join(",")).join(" ")}
              fill="none"
              stroke={art.window.found}
              strokeWidth="6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
        </svg>
        {corners.map(([x, y], index) => (
          <button
            key={index}
            type="button"
            className={styles.corner}
            data-marked={marked.includes(index)}
            disabled={mode !== "corners"}
            aria-label={
              ["Top left corner", "Top right corner", "Bottom right corner", "Bottom left corner"][index]
            }
            aria-pressed={marked.includes(index)}
            onClick={() => mark(index)}
            style={{ left: x / 3.6 + "%", top: y / 2.3 + "%" }}
          >
            {marked.includes(index) ? "✓" : "•"}
          </button>
        ))}
      </div>
      <p className={styles.feedback} role="status">
        {message}
      </p>
    </>
  );
}

function Round({ round, level, say, onNext, onComplete, last }) {
  const [found, setFound] = useState([]);
  const [missed, setMissed] = useState(null);
  const [feedback, setFeedback] = useState("");
  const [done, setDone] = useState(false);
  const target = shapes[round.shape];
  const objects = streetObjects.filter((object) => object.id !== "sign");
  const choices = level.id === "seedling" && round.shape === "rectangle" ? [...objects].reverse() : objects;

  function choose(object) {
    if (done || found.includes(object.id)) return;
    if (object.shape !== round.shape) {
      setMissed(object.id);
      const hint = round.shape === "circle" ? "Look for a round edge." : "Look for four straight sides.";
      setFeedback(hint);
      say(hint);
      return;
    }
    setMissed(null);
    const next = [...found, object.id];
    setFound(next);
    const finished =
      !round.scene || next.length === streetObjects.filter((item) => item.shape === round.shape).length;
    setDone(finished);
    if (finished && last) onComplete();
    const message = finished ? target.feature : "You found one! Can you find another?";
    setFeedback(message);
    say(message);
  }

  return (
    <section className={styles.activity} aria-label={level.action}>
      <div className={styles.prompt}>
        {!round.trace && <Picture type={round.shape} />}
        <h2>{round.prompt}</h2>
        <button type="button" className={styles.listen} onClick={() => say(round.prompt)}>
          Listen
        </button>
      </div>
      {round.trace ? (
        <TraceWindow say={say} onComplete={onComplete} />
      ) : (
        <>
          {round.scene ? (
            <Street found={found} missed={missed} choose={choose} />
          ) : (
            <div className={styles.choices}>
              {choices.map((object) => (
                <button
                  key={object.id}
                  type="button"
                  data-found={found.includes(object.id)}
                  data-missed={missed === object.id}
                  onClick={() => choose(object)}
                >
                  <Picture type={object.id} />
                  <span>{object.name}</span>
                </button>
              ))}
            </div>
          )}
          <p className={styles.feedback} role="status">
            {feedback || (round.scene ? "0 of 2 circles found" : "Tap one picture.")}
          </p>
          {done && !last && (
            <button type="button" className={styles.primary} onClick={onNext}>
              Next shape
            </button>
          )}
        </>
      )}
    </section>
  );
}

export default function ShapeHunt() {
  const voice = useFamily((state) => state.settings.voice);
  const [levelIndex, setLevelIndex] = useState(0);
  const [roundIndex, setRoundIndex] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [completed, setCompleted] = useState([]);
  const [attemptComplete, setAttemptComplete] = useState(false);
  const level = levels[levelIndex];
  const round = level.rounds[roundIndex];

  useEffect(() => () => stop(), []);

  function say(text, band = level.id) {
    speak(text, { band, enabled: voice });
  }

  function select(index) {
    setLevelIndex(index);
    setRoundIndex(0);
    setAttemptComplete(false);
    setAttempt((previous) => previous + 1);
    say(levels[index].rounds[0].prompt, levels[index].id);
  }

  function nextRound() {
    setRoundIndex(roundIndex + 1);
    say(level.rounds[roundIndex + 1].prompt);
  }

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <Link className={styles.back} href="/play/trail/shapes">
          Shape Town trail
        </Link>
        <header className={styles.hero}>
          <div>
            <p>SHAPE TOWN</p>
            <h1>Shape Hunt</h1>
          </div>
        </header>
        <nav className={styles.levels} aria-label="Choose a level">
          {levels.map((item, index) => (
            <button
              key={item.id}
              type="button"
              aria-current={index === levelIndex ? "step" : undefined}
              onClick={() => select(index)}
            >
              <strong>
                {item.name}
                {completed.includes(item.id) ? " ✓" : ""}
              </strong>
              <span>{item.action}</span>
            </button>
          ))}
        </nav>
        <Round
          key={level.id + ":" + roundIndex + ":" + attempt}
          round={round}
          level={level}
          say={say}
          last={roundIndex === level.rounds.length - 1}
          onNext={nextRound}
          onComplete={() => {
            setAttemptComplete(true);
            setCompleted((previous) => (previous.includes(level.id) ? previous : [...previous, level.id]));
          }}
        />
        {attemptComplete && (
          <div className={styles.complete}>
            <strong>{level.name} complete!</strong>
            <button
              type="button"
              className={styles.primary}
              onClick={() => select(levelIndex < levels.length - 1 ? levelIndex + 1 : 0)}
            >
              {levelIndex < levels.length - 1 ? "Play " + levels[levelIndex + 1].name : "Play from the start"}
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
