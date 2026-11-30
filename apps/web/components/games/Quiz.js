"use client";
import { useEffect, useEffectEvent, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { colors } from "@trailbuddies/tokens";
import { t } from "@trailbuddies/i18n";
import { buddySays, getReadyUnits, getSubjects } from "@trailbuddies/content";
import { QUIZ_LENGTH, quizGame, quizUnits, rng, startLadder } from "@trailbuddies/domain";
import { EXERCISES } from "@/components/lesson/Exercises";
import { useFamily } from "@/lib/store";
import { playSound } from "@/lib/sounds";

const isE2e = () => {
  try {
    return localStorage.getItem("tb_e2e") === "1";
  } catch {
    return false;
  }
};

/** Every ready unit (the quiz draws from the finished ones). */
export const allUnits = () => getSubjects().flatMap((s) => getReadyUnits(s.id));

/**
 * GAM-09 Quiz show: the buddy hosts 10 mixed questions from the units the learner has
 * finished. One answer each (it's a quiz): a right answer scores a point; a wrong one shows
 * the right answer. At the end, the score and the personal best.
 */
export default function Quiz({ learner, seed, say, onDone }) {
  const voice = useFamily((s) => s.settings.voice);
  const [steps] = useState(() => quizGame(quizUnits(allUnits(), learner.progress), learner.band, rng(seed)));
  const [e2e] = useState(isE2e);
  const [qi, setQi] = useState(0);
  const [score, setScore] = useState(0);
  const [answered, setAnswered] = useState(/** @type {null | boolean} */ (null));
  const [heard, setHeard] = useState(/** @type {string[]} */ ([]));
  const step = steps[qi];
  const Exercise = EXERCISES[step.type];
  // After a wrong answer the right one glows (the hint ladder's "reveal").
  const hint = answered === false ? { ...startLadder(), misses: 2, revealed: true } : startLadder();

  const ask = useEffectEvent(() => say(qi === 0 ? `${t("quiz.welcome", { n: QUIZ_LENGTH })} ${step.say}` : step.say));
  useEffect(() => {
    ask();
  }, [qi]);

  const onTry = ({ correct }) => {
    if (answered !== null) return;
    setAnswered(correct);
    const total = score + (correct ? 1 : 0);
    if (correct) {
      setScore(total);
      playSound("right");
      say(t("quiz.right"));
    } else {
      playSound("miss");
      say(t("quiz.wrong", { answer: step.target.say || step.target.label }));
    }
    setTimeout(
      () => {
        if (qi + 1 >= steps.length) return onDone({ score: total, total: steps.length });
        setQi(qi + 1);
        setAnswered(null);
      },
      correct ? 1300 : 2200,
    );
  };

  return (
    <Box data-quiz sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: { xs: 1.25, sm: 2 }, width: "100%", maxWidth: 1000 }}>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", maxWidth: 640, gap: 1 }}>
        <Typography role="status" sx={{ fontWeight: 800, color: "text.secondary" }}>
          {t("maze.question", { n: qi + 1, total: steps.length })}
        </Typography>
        <Box data-quiz-score aria-label={t("quiz.score", { n: score })} sx={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 22, px: 1.5, py: 0.25, borderRadius: 999, bgcolor: colors.sun.soft, border: `2px solid ${colors.sun.main}` }}>
          ⭐ {score}
        </Box>
      </Box>
      <Typography sx={{ fontWeight: 700, color: "text.secondary", fontSize: 14 }}>{t("quiz.from", { unit: step.unitTitle })}</Typography>
      <Typography component="p" data-quiz-ask sx={{ m: 0, fontFamily: "var(--font-display)", fontWeight: 800, fontSize: { xs: 22, sm: 30 }, textAlign: "center" }}>
        {step.prompt}
      </Typography>
      <Box sx={{ width: "100%", display: "flex", justifyContent: "center" }}>
        <Exercise
          key={step.id}
          step={step}
          hint={hint}
          done={answered !== null}
          onTry={onTry}
          e2e={e2e}
          band={learner.band}
          voice={voice}
          buddy={learner.buddy}
          heard={heard}
          onHeard={(id) => setHeard((h) => (h.includes(id) ? h : [...h, id]))}
          say={(event, vars = {}) => buddySays(event, { buddy: learner.buddy, vars })}
        />
      </Box>
      <Typography aria-live="polite" data-quiz-note sx={{ minHeight: 28, fontWeight: 800 }}>
        {answered === true ? t("quiz.right") : answered === false ? t("quiz.wrong", { answer: step.target.label }) : ""}
      </Typography>
    </Box>
  );
}
