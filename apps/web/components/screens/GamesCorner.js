"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { colors } from "@trailbuddies/tokens";
import { t } from "@trailbuddies/i18n";
import { getSubject, getSubjects, getReadyUnits, getUnit, buddyLine } from "@trailbuddies/content";
import { bestQuiz, canMaze, canQuiz, canRace, gameTopics, lessonsFor, LESSON_GAMES, QUIZ_UNITS, quizUnits, SIGNATURE_GAMES, signatureOpen } from "@trailbuddies/domain";
import { useFamily, useHydrated, useLearner } from "@/lib/store";
import { speak } from "@/lib/speech";
import LearnerShell from "@/components/shell/LearnerShell";
import Loading from "@/components/Loading";
import SectionLabel from "@/components/SectionLabel";

const GAMES = [
  { id: "memory", emoji: "🃏", title: "games.memory", sub: "games.memorySub", color: "sky" },
  { id: "jigsaw", emoji: "🧩", title: "games.jigsaw", sub: "games.jigsawSub", color: "berry" },
  { id: "race", emoji: "🧺", title: "games.race", sub: "games.raceSub", color: "leaf" },
  { id: "maze", emoji: "🌀", title: "games.maze", sub: "games.mazeSub", color: "sun" },
];

/**
 * C19 Games corner (GAM-04): pick a game, then a topic. A topic opens after its first
 * lesson; a locked one says which lesson opens it.
 */
export default function GamesCorner() {
  const ready = useHydrated();
  const learner = useLearner();
  const voice = useFamily((s) => s.settings.voice);
  const goal = useFamily((s) => s.settings.goal);
  const lessons = useFamily((s) => s.lessons);
  const router = useRouter();
  const [game, setGame] = useState("memory");
  useEffect(() => {
    if (ready && !learner) router.replace("/play");
  }, [ready, learner, router]);
  if (!ready || !learner) return <Loading />;
  // GAM-06: the sorting race lists only topics whose items sort into homes.
  const topics = gameTopics(
    getSubjects()
      .flatMap((s) => getReadyUnits(s.id))
      .filter((u) => game !== "race" || canRace(u))
      .filter((u) => game !== "maze" || canMaze(u)),
    learner.progress,
  );
  const say = (text) => speak(text, { band: learner.band, buddy: learner.buddy, enabled: voice });
  // BLD-06: family lessons whose grown-up switched this game on.
  const family = lessonsFor(lessons, learner.id).filter(
    (l) => l.cards.length >= 3 && (l.options?.games ?? LESSON_GAMES).includes(game),
  );

  return (
    <LearnerShell learner={learner} title={t("games.title")} back="/play/map" active="/play/more/games" goal={goal}>
      <Box sx={{ px: { xs: 1.5, sm: 3.25 }, py: { xs: 1.5, sm: 2.25 }, display: "flex", flexDirection: "column", gap: 2.5 }}>
        <Box role="radiogroup" aria-label={t("games.title")} sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(4, minmax(0, 1fr))" }, gap: { xs: 1, sm: 2 }, maxWidth: 1200 }}>
          {GAMES.map((g) => {
            const on = game === g.id;
            return (
              <Box
                key={g.id}
                component="button"
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => {
                  setGame(g.id);
                  say(t(g.sub));
                }}
                sx={{
                  display: "flex",
                  flexDirection: { xs: "column", md: "row" },
                  alignItems: "center",
                  gap: { xs: 0.75, sm: 1.75 },
                  p: { xs: 1.25, sm: 2.25 },
                  textAlign: { xs: "center", md: "left" },
                  borderRadius: 7,
                  border: `3px solid ${on ? colors[g.color].main : colors.line}`,
                  bgcolor: on ? colors[g.color].soft : "background.paper",
                  cursor: "pointer",
                  color: "text.primary",
                  font: "inherit",
                }}
              >
                <Box component="span" aria-hidden="true" sx={{ fontSize: { xs: 36, sm: 52 }, lineHeight: 1 }}>
                  {g.emoji}
                </Box>
                <Box component="span" sx={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                  <Box component="span" sx={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: { xs: 18, sm: 24 } }}>
                    {t(g.title)}
                  </Box>
                  <Box component="span" sx={{ color: "text.secondary", fontWeight: 700, fontSize: { xs: 13, sm: 16 } }}>
                    {t(g.sub)}
                  </Box>
                </Box>
              </Box>
            );
          })}
        </Box>
        <SectionLabel>
          {t("games.topic")}
        </SectionLabel>
        <Box
          component="ul"
          sx={{
            listStyle: "none",
            m: 0,
            p: 0,
            display: "grid",
            gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(3, minmax(0, 1fr))", lg: "repeat(4, minmax(0, 1fr))" },
            gap: { xs: 1.25, sm: 1.75 },
          }}
        >
          {topics.map((tp) => (
            <li key={tp.unitId}>
              {tp.open ? (
                <Box
                  component={Link}
                  href={`/play/game/${game}/${tp.unitId}`}
                  aria-label={`${tp.title}${tp.finished ? `, ${t("games.finished")}` : ""}`}
                  sx={tile(true)}
                >
                  <TopicFace tp={tp} />
                </Box>
              ) : (
                <Box
                  component="button"
                  type="button"
                  aria-label={`${tp.title}, ${t("games.locked")}`}
                  onClick={() => say(buddyLine("games.locked", { topic: tp.title }, 0, learner.voice))}
                  sx={tile(false)}
                >
                  <TopicFace tp={tp} locked />
                </Box>
              )}
            </li>
          ))}
          {family.map((l) => (
            <li key={l.id}>
              <Box
                component={Link}
                href={`/play/game/${game}/family?lesson=${encodeURIComponent(l.id)}`}
                aria-label={`${l.title}, ${t("games.fromFamily")}`}
                sx={tile(true)}
              >
                <Box component="span" aria-hidden="true" sx={{ fontSize: 34, lineHeight: 1 }}>
                  🏡
                </Box>
                <Box component="span" sx={{ fontWeight: 800, fontSize: { xs: 15, sm: 17 } }}>
                  {l.title}
                </Box>
                <Box component="span" sx={{ fontWeight: 700, fontSize: 13, color: "text.secondary" }}>
                  {t("games.fromFamily")}
                </Box>
              </Box>
            </li>
          ))}
        </Box>
        <QuizShow learner={learner} say={say} />
        <SubjectGames learner={learner} say={say} />
      </Box>
    </LearnerShell>
  );
}

/** GAM-09 Quiz show: opens after 3 finished units; shows the personal best. */
function QuizShow({ learner, say }) {
  const units = getSubjects().flatMap((s) => getReadyUnits(s.id));
  const open = canQuiz(units, learner.progress);
  const done = Math.min(QUIZ_UNITS, quizUnits(units, learner.progress).length);
  const best = bestQuiz(learner.games);
  const face = (
    <>
      <Box component="span" aria-hidden="true" sx={{ fontSize: 44, lineHeight: 1 }}>
        {open ? "🎤" : "🔒"}
      </Box>
      <Box component="span" sx={{ display: "flex", flexDirection: "column", alignItems: { xs: "center", sm: "flex-start" } }}>
        <Box component="span" sx={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: { xs: 20, sm: 24 } }}>
          {t("games.quiz")}
        </Box>
        <Box component="span" sx={{ fontWeight: 700, fontSize: 14, color: "text.secondary" }}>
          {open ? (best === null ? t("games.quizSub") : t("games.quizBest", { n: best })) : t("games.quizLocked", { n: done })}
        </Box>
      </Box>
    </>
  );
  const sx = { ...tile(open), flexDirection: { xs: "column", sm: "row" }, gap: 2, maxWidth: 640, minHeight: 96 };
  return open ? (
    <Box component={Link} href="/play/game/quiz/all" data-quiz-tile sx={sx} aria-label={`${t("games.quiz")}${best === null ? "" : `, ${t("games.quizBest", { n: best })}`}`}>
      {face}
    </Box>
  ) : (
    <Box component="button" type="button" data-quiz-tile onClick={() => say(t("games.quizLockedSay", { n: done }))} sx={sx} aria-label={`${t("games.quiz")}, ${t("games.quizLocked", { n: done })}`}>
      {face}
    </Box>
  );
}

/**
 * GAM-08 Subject games: each subject's signature game, opened by finishing its unit (all its
 * lessons). A locked one says which unit opens it.
 */
function SubjectGames({ learner, say }) {
  const games = SIGNATURE_GAMES.map((g) => ({ game: g, unit: getUnit(g.unit) })).filter((x) => x.unit);
  if (!games.length) return null;
  return (
    <>
      <SectionLabel sx={{ mt: 1 }}>
        {t("games.subject")}
      </SectionLabel>
      <Box component="ul" data-subject-games sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(3, minmax(0, 1fr))", lg: "repeat(4, minmax(0, 1fr))" }, gap: { xs: 1.25, sm: 1.75 } }}>
        {games.map(({ game: g, unit }) => {
          const open = signatureOpen(g, unit, learner.progress);
          const place = getSubject(g.subject)?.place || "";
          const face = (
            <>
              <Box component="span" aria-hidden="true" sx={{ fontSize: 40, lineHeight: 1 }}>
                {open ? g.emoji : "🔒"}
              </Box>
              <Box component="span" sx={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: { xs: 16, sm: 19 } }}>
                {t(`games.${g.id}`)}
              </Box>
              <Box component="span" sx={{ fontWeight: 700, fontSize: 13, color: "text.secondary" }}>
                {open ? place : t("games.finishUnit", { unit: unit.title })}
              </Box>
            </>
          );
          return (
            <li key={g.id}>
              {open ? (
                <Box component={Link} href={`/play/game/${g.id}/${unit.id}`} data-subject-game={g.id} aria-label={`${t(`games.${g.id}`)}, ${place}`} sx={tile(true)}>
                  {face}
                </Box>
              ) : (
                <Box
                  component="button"
                  type="button"
                  data-subject-game={g.id}
                  aria-label={`${t(`games.${g.id}`)}, ${t("games.finishUnit", { unit: unit.title })}`}
                  onClick={() => say(t("games.finishUnitSay", { unit: unit.title, game: t(`games.${g.id}`) }))}
                  sx={tile(false)}
                >
                  {face}
                </Box>
              )}
            </li>
          );
        })}
      </Box>
    </>
  );
}

const tile = (open) => ({
  width: "100%",
  minHeight: 120,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: 0.75,
  p: 1.75,
  textAlign: "center",
  textDecoration: "none",
  color: "text.primary",
  font: "inherit",
  borderRadius: 4.5,
  border: `2px solid ${colors.line}`,
  bgcolor: open ? "background.paper" : colors.sand,
  cursor: "pointer",
  // Locked tiles look different by background and the lock, never by fading the text (ACC-07).
});

function TopicFace({ tp, locked = false }) {
  return (
    <>
      <Box component="span" aria-hidden="true" sx={{ fontSize: 34, lineHeight: 1 }}>
        {locked ? "🔒" : tp.finished ? "🏆" : "⭐"}
      </Box>
      <Box component="span" sx={{ fontWeight: 800, fontSize: { xs: 15, sm: 17 } }}>
        {tp.title}
      </Box>
      <Box component="span" sx={{ fontWeight: 700, fontSize: 13, color: "text.secondary" }}>
        {locked ? t("games.locked") : tp.finished ? t("games.finished") : " "}
      </Box>
    </>
  );
}
