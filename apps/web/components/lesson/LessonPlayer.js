"use client";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import { BUDDIES } from "@/lib/art";
import IconButton from "@mui/material/IconButton";
import Dialog from "@mui/material/Dialog";
import Typography from "@mui/material/Typography";
import { colors } from "@/lib/tokens";
import { t } from "@trailbuddies/i18n";
import { buddySays, economy, UNITS } from "@trailbuddies/content";
import {
  startLadder,
  answer,
  lessonOutcome,
  celebrationFor,
  restReason,
  soundLines,
} from "@trailbuddies/domain";
import { useFamily, useHydrated, useLearner } from "@/lib/store";
import { previewLearner } from "@/lib/learner";
import { planLesson, completionEvents } from "@/lib/session";
import { assignedLessons, isAssignedUnit } from "@/lib/classWork";
import { setSalvage, clearSalvageSoon } from "@/lib/salvage";
import { payable, badgeEvents } from "@/lib/rewards";
import { speak, stop, registerTextClip, clearTextClips, hasBuddyVoice } from "@/lib/speech";
import { mediaUrl } from "@/lib/media";
import { playSound } from "@/lib/sounds";
import Buddy from "@/components/art/Buddy";
import Bubble from "@/components/Bubble";
import Icon from "@/components/Icon";
import { SoundIcon } from "@/components/art/UiIcon";
import Loading from "@/components/Loading";
import RestScreen, { useRest } from "@/components/RestScreen";
import { EXERCISES } from "./Exercises";
import LessonComplete from "./LessonComplete";
import LessonProgress from "./LessonProgress";

/** Time to hear the buddy explain an answer (compare, odd one out) before moving on. */
const EXPLAIN_MS = 3400;

/** True when e2e tests asked for answer hints in the DOM (never set in normal use). */
/** e2e only: "tb_crash" in sessionStorage breaks the lesson after its first step (OFF-07 test). */
function readCrash() {
  try {
    return readE2E() && sessionStorage.getItem("tb_crash") === "1";
  } catch {
    return false;
  }
}

function readE2E() {
  try {
    return localStorage.getItem("tb_e2e") === "1";
  } catch {
    return false;
  }
}

/**
 * C06 Lesson player. Runs a lesson, trophy or review: intro, then exercises with the
 * three-step hint ladder, then the lesson-complete screen. All scoring is in
 * @trailbuddies/domain; this component only sequences steps and records events.
 * A custom lesson can also run as a grown-up's preview (BLD-07): same child screens, a
 * "Preview" banner, and nothing is recorded.
 * @param {{ where: { kind: "lesson" | "trophy" | "review" | "custom", unitId?: string, step?: string, subjectId?: string, id?: string, preview?: boolean, learnerId?: string } }} props
 */
export default function LessonPlayer({ where }) {
  const ready = useHydrated();
  const found = useLearner(where.preview ? where.learnerId : undefined);
  // CMS-04: staff preview drafts on any device, with or without a family on it.
  const [standIn] = useState(() => (where.admin ? previewLearner(where.band) : null));
  const learner = where.admin ? standIn : found;
  const router = useRouter();
  useEffect(() => {
    if (ready && !learner) router.replace("/play");
  }, [ready, learner, router]);
  if (!ready || !learner) return <Loading />;
  return <Player where={where} learner={learner} />;
}

/** Plans once at mount: later store changes (our own events) must not regenerate the lesson. */
function Player({ where, learner }) {
  const voice = useFamily((s) => s.settings.voice);
  const goal = useFamily((s) => s.settings.goal);
  const record = useFamily((s) => s.record);
  const router = useRouter();
  // Checked when the lesson opens only, so finishing a lesson always shows its stars.
  const restNow = useRest(learner);
  const preview = !!where.preview;
  const [rest, setRest] = useState(preview ? null : restNow);
  const settings = useFamily((s) => s.settings);

  const [plan] = useState(() => {
    const { lessons: own, trails } = useFamily.getState();
    const p = planLesson(where, learner, Date.now(), [...own, ...assignedLessons(learner.id)], {
      trails,
      assigned: where.kind === "lesson" && isAssignedUnit(learner.id, where.unitId),
    });
    if (p.blocked) return p;
    return {
      ...p,
      back: p.back || `/play/trail/${p.lesson.subjectId}`,
      todayBefore: learner.today,
      band: learner.band,
      startedAt: Date.now(),
      e2e: readE2E(),
      crash: readCrash(),
    };
  });
  useEffect(() => {
    if (plan.blocked) router.replace(plan.blocked);
  }, [plan, router]);

  const [index, setIndex] = useState(0);
  const [ladders, setLadders] = useState(/** @type {Record<string, any>} */ ({}));
  // Feedback for the current step only; a new step starts from its own prompt.
  const [feedback, setFeedback] = useState(
    /** @type {{ stepId: string, bubble: string, mood: "happy" | "cheer" | "think", done: boolean, ms?: number } | null} */ (
      null
    ),
  );
  const [heard, setHeard] = useState(/** @type {string[]} */ ([]));
  const [leaving, setLeaving] = useState(false);
  // BUD-10: the step a quiet buddy was asked to help with.
  const [asked, setAsked] = useState(/** @type {string | null} */ (null));
  const [outcome, setOutcome] = useState(/** @type {any} */ (null));
  const results = useRef(/** @type {Record<string, { firstTry: boolean, misses: number }>} */ ({}));

  const lesson = plan.lesson;
  const step = lesson?.steps[index];
  if (plan.crash && index > 0) throw new Error(`e2e crash for ${learner.name}`);
  const fb = feedback && step && feedback.stepId === step.id ? feedback : null;
  const bubble = fb?.bubble ?? step?.prompt ?? "";
  const mood = fb?.mood ?? "happy";
  const stepDone = fb?.done ?? false;
  const hint = (step && ladders[step.id]) || startLadder();
  const band = plan.band;
  const buddy = learner.buddy;
  const lastLine = useRef(/** @type {Record<string, string>} */ ({}));
  /** A line for an event in this learner's buddy's words, never the same twice in a row. */
  const line = (event, vars = {}) => {
    const text = buddySays(event, { buddy: learner.voice, vars, last: lastLine.current[event] });
    lastLine.current[event] = text;
    return text;
  };

  const say = (text) => speak(text, { band, buddy, enabled: voice });

  // Each new step: say its prompt.
  useEffect(() => {
    if (step && !outcome && step.type !== "intro") speak(step.say, { band, buddy, enabled: voice });
  }, [step, band, buddy, voice, outcome]);

  useEffect(() => stop, []);

  // A grown-up's recordings say the card words in their own voice (BLD-01), and the letter
  // sounds they recorded play wherever this lesson says one (LES-19).
  useEffect(() => {
    let live = true;
    const made = [];
    const clips = [
      ...(plan.custom?.cards || [])
        // BLD-05: a spelling word is said by the buddy's own recording when there is one.
        .filter((c) => c.voice && !(plan.custom.template === "spell" && hasBuddyVoice(c.label, buddy)))
       .map((c) => ({ text: c.label, media: c.voice })),
      ...soundLines(Object.values(UNITS), useFamily.getState().sounds || {}),
    ];
    clips.forEach((c) =>
      mediaUrl(c.media).then((url) => {
        if (!live || !url) return;
        made.push(url);
        registerTextClip(c.text, url);
      }),
    );
    return () => {
      live = false;
      clearTextClips();
      made.filter((u) => u.startsWith("blob:")).forEach((u) => URL.revokeObjectURL(u));
    };
  }, [plan, buddy]);

  const finish = () => {
    if (preview) {
      // BLD-07: a preview plays exactly like the real thing but records nothing.
      const o = lessonOutcome(lesson, results.current, {
        lessonsToday: plan.todayBefore,
        goal,
        rules: economy.earn,
      });
      setOutcome({ ...o, treasures: 0, badges: [], reachedGoal: false, preview: true });
      return;
    }
    const o = lessonOutcome(lesson, results.current, {
      lessonsToday: plan.todayBefore,
      goal,
      rules: economy.earn,
    });
    // RWD-03: treasures under the daily cap; stars always count.
    const paid = payable(learner, o.treasures, useFamily.getState().settings);
    const durationSec = Math.max(1, Math.round((Date.now() - plan.startedAt) / 1000));
    const events = completionEvents(learner.id, lesson, { ...o, treasures: paid }, { durationSec });
    // BDG-01: badges are checked on the device straight after the lesson.
    const st = useFamily.getState();
    const profile = st.learners.find((l) => l.id === learner.id);
    const won = badgeEvents(profile, st.events, events, { goal });
    record([...events, ...won.events]);
    setOutcome({ ...o, treasures: paid, badges: won.badges });
  };

  /** Keep the answers given so far (leaving early, or resting mid-lesson). */
  const keepAnswers = () => {
    if (preview || !lesson) return;
    const o = lessonOutcome(lesson, results.current, { lessonsToday: plan.todayBefore, goal });
    const events = completionEvents(learner.id, lesson, { ...o, complete: false }, { durationSec: 0 });
    if (events.length) record(events);
  };

  // OFF-07: if something breaks, the error screen keeps the answers given so far.
  useEffect(() => {
    const fn = outcome ? null : keepAnswers;
    setSalvage(fn);
    return () => clearSalvageSoon(fn);
  });

  const advance = () => {
    if (index + 1 >= lesson.steps.length) return finish();
    // PAR-03: when the time limit or bedtime arrives mid-lesson, the activity that was
    // playing finishes first, then the buddy says goodbye and the break screen shows.
    const elapsed = (Date.now() - plan.startedAt) / 60_000;
    const due = preview || learner.adult ? null : restReason(settings, learner.minutes + elapsed);
    if (due) {
      keepAnswers();
      const vars = { name: learner.name };
      say(buddySays(due === "bedtime" ? "rest.bedtime" : "rest.goodbye", { buddy: learner.voice, vars }));
      setRest(due);
      return;
    }
    setIndex(index + 1);
  };

  // After a right answer, move on once the praise has shown. Tied to state (not a
  // fire-and-forget timer) so it re-arms if React pauses and resumes this screen.
  const advanceLater = useEffectEvent(() => advance());
  useEffect(() => {
    if (!stepDone || outcome) return undefined;
    const id = setTimeout(advanceLater, fb?.ms ?? 1100);
    return () => clearTimeout(id);
  }, [stepDone, outcome, index, fb?.ms]);

  const onTry = ({ correct, finished, chosenId, wrongIds, message }) => {
    if (stepDone) return;
    if (correct && !finished) return; // a correct part of a match or sequence
    const cur = ladders[step.id] || startLadder();
    const res = answer(cur, correct, { wrongOptionIds: wrongIds, chosenId, hints: lesson.hints });
    setLadders((l) => ({ ...l, [step.id]: res.state }));
    if (res.effect === "correct") {
      playSound("right");
      results.current[step.id] = { firstTry: res.firstTry, misses: cur.misses };
      // BUD-06: varied praise; quick and silent for Explorers and up. Compare and odd one
      // out explain the answer instead (LES-06, LES-09).
      const cel = celebrationFor(band);
      const explain = step.explain ? line(step.explain.event, step.explain.vars) : null;
      const praise = explain || (cel.speak ? line("lesson.correct") : t("lesson.quickRight"));
      setFeedback({
        stepId: step.id,
        bubble: praise,
        mood: "cheer",
        done: true,
        ms: explain ? EXPLAIN_MS : cel.ms,
      });
      if (explain || cel.speak) say(praise);
    } else if (res.effect === "repeat" && message) {
      // LES-21: the step says what went wrong itself ("That's a bench. Can you find a circle?").
      playSound("miss");
      setFeedback({ stepId: step.id, bubble: message, mood: "think", done: false });
      say(message);
    } else if (res.effect === "repeat") {
      playSound("miss");
      setFeedback({ stepId: step.id, bubble: step.prompt, mood: "think", done: false });
      say(`${line("lesson.repeat")} ${step.say}`);
    } else if (res.effect === "eliminate" || res.effect === "reveal") {
      playSound("miss");
      const msg = [message, line(`lesson.${res.effect}`)].filter(Boolean).join(" ");
      setFeedback({ stepId: step.id, bubble: msg, mood: "think", done: false });
      say(msg);
    }
  };

  // Space repeats the question.
  const repeat = useEffectEvent(() => step && say(step.say));
  useEffect(() => {
    if (outcome || leaving) return undefined;
    const h = (e) => {
      if (e.key === " " && e.target === document.body) {
        e.preventDefault();
        repeat();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [outcome, leaving]);

  const leave = () => {
    stop();
    keepAnswers();
    router.push(plan.back || "/play/map");
  };

  if (rest) return <RestScreen reason={rest} learner={learner} />;
  if (plan.blocked) return <Loading />;
  if (outcome)
    return (
      <LessonComplete
        lesson={lesson}
        outcome={outcome}
        learner={learner}
        goal={goal}
        back={plan.back}
        preview={preview}
      />
    );

  const Exercise = EXERCISES[step.type];
  const intro = step.type === "intro";

  return (
    <Box
      component="main"
      sx={{ minHeight: "100dvh", display: "flex", flexDirection: "column", bgcolor: "background.default" }}
    >
      {preview && <PreviewBanner />}
      <Box
        component="header"
        sx={{
          display: "flex",
          alignItems: "center",
          gap: { xs: 1.25, sm: 2 },
          px: { xs: 1.5, sm: 3.75 },
          pt: {
            xs: "calc(env(safe-area-inset-top, 0px) + 10px)",
            sm: "calc(env(safe-area-inset-top, 0px) + 18px)",
          },
          pb: { xs: 1.25, sm: 1.75 },
        }}
      >
        <IconButton
          onClick={() => setLeaving(true)}
          aria-label={t("lesson.leave")}
          sx={{
            border: `2px solid ${colors.line}`,
            borderRadius: 4,
            width: 52,
            height: 52,
            bgcolor: "background.paper",
          }}
        >
          <Icon name="x" size={24} />
        </IconButton>
        <LessonProgress index={index} total={lesson.steps.length} />
      </Box>

      <Box
        sx={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: { xs: 2, sm: 3 },
          // Same side padding as the header, full width, so the buddy row lines up
          // under the close button (prototype: padding 18px 30px, left-aligned).
          px: { xs: 1.5, sm: 3.75 },
          pb: "calc(env(safe-area-inset-bottom, 0px) + 20px)",
          width: "100%",
        }}
      >
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: { xs: 1, sm: 2 },
            alignSelf: "stretch",
            minHeight: { xs: 70, sm: 120 },
          }}
        >
          {learner.quietBuddy && asked !== step.id ? (
            // BUD-10: a quiet buddy stays away until asked; questions are still read out.
            <Button
              variant="outlined"
              onClick={() => {
                setAsked(step.id);
                say(bubble);
              }}
              data-ask-buddy
              sx={{ flex: "none", minHeight: 48, borderWidth: 2, fontWeight: 800 }}
            >
              {t("buddies.ask", { buddy: BUDDIES[learner.buddy]?.name || BUDDIES.zip.name })}
            </Button>
          ) : (
            <>
              <Box sx={{ display: { xs: "block", sm: "none" }, flex: "none" }}>
                <Buddy id={learner.buddy} outfit={learner.outfit} mood={mood} size={72} />
              </Box>
              <Box sx={{ display: { xs: "none", sm: "block" }, flex: "none" }}>
                <Buddy id={learner.buddy} outfit={learner.outfit} mood={mood} size={100} />
              </Box>
            </>
          )}
          <Bubble key={bubble} sx={{ flex: 1, minWidth: 0, maxWidth: 680 }}>
            <span role="status">{bubble}</span>
          </Bubble>
          <IconButton
            onClick={() => say(step.say)}
            aria-label={t("lesson.hear")}
            sx={{
              width: { xs: 48, sm: 56 },
              height: { xs: 48, sm: 56 },
              flex: "none",
              border: `3px solid ${colors.primary.deep}`,
              color: colors.primary.deep,
              bgcolor: "background.paper",
            }}
          >
            <SoundIcon size={{ xs: 30, sm: 34 }} />
          </IconButton>
        </Box>

        <Box sx={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", width: "100%" }}>
          <Exercise
            key={step.id}
            step={step}
            hint={hint}
            done={stepDone}
            onTry={onTry}
            e2e={plan.e2e}
            band={band}
            voice={voice}
            buddy={buddy}
            heard={heard}
            onHeard={(id) => setHeard((h) => (h.includes(id) ? h : [...h, id]))}
            say={line}
          />
        </Box>

        {stepDone && (
          <Button
            variant="contained"
            size="large"
            onClick={() => {
              stop();
              advance();
            }}
            autoFocus
            sx={{ minWidth: 200, minHeight: 56, fontSize: 20 }}
          >
            {t("lesson.next")}
          </Button>
        )}

        {intro && (
          <Button
            variant="contained"
            size="large"
            onClick={advance}
            className={heard.length >= step.items.length ? "glow" : undefined}
            sx={{ minWidth: 220, minHeight: 64, fontSize: 24 }}
          >
            {t("lesson.letsPlay")}
          </Button>
        )}
      </Box>

      <Dialog
        open={leaving}
        onClose={() => setLeaving(false)}
        slotProps={{
          paper: {
            sx: {
              borderRadius: 5.5,
              p: 3,
              maxWidth: 420,
              textAlign: "center",
              alignItems: "center",
              gap: 1.5,
            },
          },
        }}
      >
        <Buddy id={learner.buddy} outfit={learner.outfit} mood="think" size={96} />
        <Typography variant="h5" component="h2">
          {t("lesson.leaveTitle")}
        </Typography>
        <Typography sx={{ color: "text.secondary" }}>{t("lesson.leaveSub")}</Typography>
        <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap", justifyContent: "center" }}>
          <Button variant="outlined" sx={{ borderWidth: 2 }} onClick={leave}>
            {t("lesson.stop")}
          </Button>
          <Button variant="contained" onClick={() => setLeaving(false)} autoFocus>
            {t("lesson.keepPlaying")}
          </Button>
        </Box>
      </Dialog>
    </Box>
  );
}

/** BLD-07: shown over a grown-up's preview so it's never mistaken for a child's session. */
export function PreviewBanner() {
  return (
    <Box
      role="note"
      sx={{
        bgcolor: colors.sun.main,
        color: colors.ink,
        textAlign: "center",
        fontWeight: 800,
        py: 0.75,
        px: 2,
        fontSize: 15,
      }}
    >
      {t("builder.previewBanner")}
    </Box>
  );
}
