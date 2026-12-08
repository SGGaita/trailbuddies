"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import { colors } from "@trailbuddies/tokens";
import { t } from "@trailbuddies/i18n";
import { getUnit, buddySays } from "@trailbuddies/content";
import { bestQuiz, canMaze, canQuiz, canRace, gameTopics, customUnit, LESSON_GAMES, signatureGame, signatureOpen, trailOpen, trailUnit } from "@trailbuddies/domain";
import { useFamily, useHydrated, useLearner } from "@/lib/store";
import { gameEvents } from "@/lib/rewards";
import { speak } from "@/lib/speech";
import { playSound } from "@/lib/sounds";
import Buddy from "@/components/art/Buddy";
import Bubble from "@/components/Bubble";
import Icon from "@/components/Icon";
import Loading from "@/components/Loading";
import RestScreen, { useRest } from "@/components/RestScreen";
import CountUp from "@/components/rewards/CountUp";
import BadgeCelebration from "@/components/rewards/BadgeCelebration";
import Memory from "./Memory";
import Jigsaw from "./Jigsaw";
import Race from "./Race";
import Maze from "./Maze";
import Mixer from "./Mixer";
import Feed from "./Feed";
import Planets from "./Planets";
import Ladder from "./Ladder";
import Wear from "./Wear";
import Tangram from "./Tangram";
import Quiz, { allUnits } from "./Quiz";

const GAMES = { memory: Memory, jigsaw: Jigsaw, race: Race, maze: Maze, mixer: Mixer, feed: Feed, planets: Planets, ladder: Ladder, wear: Wear, tangram: Tangram, quiz: Quiz };
const TITLE = (game) => `games.${game}`;
const SUB = (game) => `games.${game}Sub`;

/**
 * Runs one game with one topic's items (GAM-05: any item set works), then pays out and
 * checks badges like a lesson does.
 * @param {{ game: "memory" | "jigsaw", unitId: string }} props
 */
export default function GamePlayer({ game, unitId }) {
  const ready = useHydrated();
  const learner = useLearner();
  const router = useRouter();
  const q = useSearchParams();
  // BLD-06: a family lesson's cards can be played in the games its grown-up switched on.
  const lesson = useFamily((s) => (unitId === "family" ? s.lessons.find((l) => l.id === q.get("lesson")) : null));
  const familyOpen =
    !!lesson &&
    !!learner &&
    (lesson.assigned || []).includes(learner.id) &&
    (lesson.options?.games ?? LESSON_GAMES).includes(game) &&
    lesson.cards.length >= 3;
  // BLD-11: a custom trail's checkpoint opens once the child has walked all its lessons.
  const trails = useFamily((s) => s.trails);
  const lessons = useFamily((s) => s.lessons);
  const trail = unitId === "trail" ? trails.find((x) => x.id === q.get("trail")) : null;
  const trailReady =
    !!trail && !!learner && trail.checkpoint === game && trailOpen(trails, lessons, learner, "checkpoint", trail.id);
  // GAM-09: the quiz show draws on every finished unit ("all").
  const unit =
    unitId === "all"
      ? { id: "all", title: t("quiz.allUnits") }
      : unitId === "family"
        ? familyOpen
          ? customUnit(lesson)
          : null
        : unitId === "trail"
          ? trailReady
            ? trailUnit(trail, lessons)
            : null
          : getUnit(unitId);
  const sig = signatureGame(game);
  const open =
    !!learner &&
    !!unit &&
    // GAM-08: a subject game opens once its unit's lessons are all played.
    (game === "quiz"
      ? unitId === "all" && canQuiz(allUnits(), learner.progress)
      : sig
        ? signatureOpen(sig, unit, learner.progress)
        : unitId === "family"
          ? familyOpen
          : unitId === "trail"
            ? trailReady
            : gameTopics([unit], learner.progress)[0].open) &&
    // GAM-06: the sorting race needs a topic whose items sort into homes.
    (game !== "race" || canRace(unit)) &&
    (game !== "maze" || canMaze(unit));
  useEffect(() => {
    if (ready && !learner) router.replace("/play");
    else if (ready && learner && !open) router.replace("/play/more/games");
  }, [ready, learner, open, router]);
  if (!ready || !learner || !open) return <Loading />;
  return <Play key={`${game}-${unitId}`} game={game} unit={unit} learner={learner} trail={unitId === "trail"} />;
}

function Play({ game, unit, learner, trail }) {
  // BLD-11: a trail's checkpoint comes back to the trail, and winning it wins the trophy.
  const back = trail ? { href: "/play/more/island", label: t("trail.backToIsland") } : { href: "/play/more/games", label: t("games.backToGames") };
  const voice = useFamily((s) => s.settings.voice);
  const goal = useFamily((s) => s.settings.goal);
  const record = useFamily((s) => s.record);
  const restNow = useRest(learner);
  const [rest] = useState(restNow);
  const [seed] = useState(() => Date.now());
  // CMS-11/12: the game's start sound, once.
  useEffect(() => {
    playSound("game-start");
  }, []);
  const [round, setRound] = useState(0);
  const [result, setResult] = useState(/** @type {any} */ (null));
  const [celebrate, setCelebrate] = useState(false);
  const say = (text) => speak(text, { band: learner.band, buddy: learner.buddy, enabled: voice });

  /** @param {string | { score: number, total: number }} [arg] a line to say, or a quiz score */
  const finish = (arg) => {
    const st = useFamily.getState();
    const profile = st.learners.find((l) => l.id === learner.id);
    const quiz = arg && typeof arg === "object" ? arg : null;
    const best = bestQuiz(learner.games);
    const r = gameEvents(learner, profile, st.events, { game, unitId: unit.id, settings: st.settings, goal, score: quiz?.score, total: quiz?.total });
    record(r.events);
    playSound(trail ? "trophy" : "game-win");
    const newBest = quiz && (best === null || quiz.score > best);
    const line = quiz
      ? `${t("quiz.final", { n: quiz.score, total: quiz.total })} ${newBest ? t("quiz.newBest") : t("quiz.best", { n: best })}`
      : typeof arg === "string"
        ? arg
        : null;
    say(line || buddySays(trail ? "trail.trophy" : "game.done", { buddy: learner.voice, vars: { name: learner.name, trail: unit.title } }));
    setResult({ ...r, quiz: quiz && { ...quiz, best: newBest ? quiz.score : best, record: newBest } });
    if (r.badges.length) setTimeout(() => setCelebrate(true), 1600);
  };

  if (rest) return <RestScreen reason={rest} learner={learner} />;
  const Game = GAMES[game];
  const title = t(TITLE(game));

  return (
    <Box component="main" sx={{ minHeight: "100dvh", display: "flex", flexDirection: "column", bgcolor: "background.default" }}>
      <Box
        component="header"
        sx={{ display: "flex", alignItems: "center", gap: 1.5, px: { xs: 1.5, sm: 3.75 }, pt: "calc(env(safe-area-inset-top, 0px) + 12px)", pb: 1.25 }}
      >
        <IconButton
          component={Link}
          href={back.href}
          aria-label={back.label}
          sx={{ border: `2px solid ${colors.line}`, borderRadius: 4, width: 52, height: 52, bgcolor: "background.paper" }}
        >
          <Icon name="back" size={24} />
        </IconButton>
        <Typography variant="h5" component="h1" sx={{ fontSize: { xs: 22, sm: 28 } }}>
          {title} · {unit.title}
        </Typography>
      </Box>
      <Box sx={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 2, px: { xs: 1.5, sm: 3.75 }, pb: 3 }}>
        {result ? (
          <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, textAlign: "center", mt: 2 }}>
            <Buddy id={learner.buddy} outfit={learner.outfit} mood="cheer" size={130} />
            <Typography variant="h3" component="h2" sx={{ fontSize: { xs: 32, sm: 40 } }}>
              {t("games.done")}
            </Typography>
            {result.quiz && (
              <Box data-quiz-result sx={{ display: "flex", flexDirection: "column", gap: 0.5, alignItems: "center" }}>
                <Typography sx={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: { xs: 26, sm: 32 } }}>
                  {t("quiz.final", { n: result.quiz.score, total: result.quiz.total })}
                </Typography>
                <Typography data-quiz-best sx={{ fontWeight: 800, color: result.quiz.record ? colors.leaf.deep : "text.secondary", fontSize: 18 }}>
                  {result.quiz.record ? `🏅 ${t("quiz.newBest")}` : t("quiz.best", { n: result.quiz.best })}
                </Typography>
              </Box>
            )}
            {trail && (
              <Typography data-trophy sx={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 26, color: colors.leaf.deep }}>
                🏆 {t("trail.trophyWon")}
              </Typography>
            )}
            {result.treasures > 0 && (
              <Box sx={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 24 }} aria-label={`+${result.treasures} treasures`}>
                💎 <CountUp value={result.treasures} prefix="+" />
              </Box>
            )}
            <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap", justifyContent: "center" }}>
              <Button component={Link} href={back.href} variant="outlined" sx={{ borderWidth: 2 }}>
                {back.label}
              </Button>
              <Button
                variant="contained"
                onClick={() => {
                  setResult(null);
                  setRound(round + 1);
                }}
              >
                {t("games.again")}
              </Button>
            </Box>
          </Box>
        ) : (
          <>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, alignSelf: "stretch" }}>
              <Buddy id={learner.buddy} outfit={learner.outfit} size={72} />
              <Bubble small sx={{ flex: 1, maxWidth: 560 }}>
                {t(SUB(game))}
              </Bubble>
            </Box>
            <Game key={round} unit={unit} learner={learner} seed={seed + round} say={say} onDone={finish} />
          </>
        )}
      </Box>
      {celebrate && result && (
        <BadgeCelebration badges={result.badges} learner={learner} voice={voice} onDone={() => setCelebrate(false)} />
      )}
    </Box>
  );
}
