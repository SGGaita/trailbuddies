import { Suspense } from "react";
import { notFound } from "next/navigation";
import Loading from "@/components/Loading";
import { getSubjects, getReadyUnits, getUnit } from "@trailbuddies/content";
import { GAMES, SIGNATURE_GAMES, SIGNATURE_IDS, canMaze, canRace } from "@trailbuddies/domain";
import GamePlayer from "@/components/games/GamePlayer";

export const dynamicParams = false;
/** Every game with every unit that has content (GAM-05: any item set). */
export const generateStaticParams = () =>
  GAMES.flatMap((game) => [
    ...getSubjects().flatMap((s) =>
      getReadyUnits(s.id)
        .filter((u) => game !== "race" || canRace(getUnit(u.id))) // GAM-06: sortable topics only
        .filter((u) => game !== "maze" || canMaze(getUnit(u.id))) // GAM-07: three different answers
        .map((u) => ({ game, unit: u.id })),
    ),
    // A family lesson's cards (BLD-06): /play/game/memory/family?lesson=<id>
    { game, unit: "family" },
    // A custom trail's checkpoint (BLD-11): /play/game/jigsaw/trail?trail=<id>
    ...(game === "jigsaw" || game === "memory" ? [{ game, unit: "trail" }] : []),
  ])
    .concat(SIGNATURE_GAMES.filter((g) => getUnit(g.unit)).map((g) => ({ game: g.id, unit: g.unit }))) // GAM-08
    .concat([{ game: "quiz", unit: "all" }]); // GAM-09

export async function generateMetadata({ params }) {
  const { game, unit } = await params;
  const what = unit === "family" ? "Family lesson" : unit === "trail" ? "Family trail" : unit === "all" ? "Everything I know" : getUnit(unit)?.title || "";
  const name = { memory: "Memory flip", jigsaw: "Jigsaw", race: "Sorting race", maze: "Maze", mixer: "Colour mixer", feed: "Feed the animal", planets: "Planet line-up", ladder: "Timeline ladder", wear: "What to wear", tangram: "Tangram", quiz: "Quiz show" }[game] || "Game";
  return { title: `${name} · ${what} · Trailbuddies` };
}

export default async function GamePage({ params }) {
  const { game, unit } = await params;
  const quiz = game === "quiz" && unit === "all";
  if (!quiz && ((unit !== "family" && unit !== "trail" && !getUnit(unit)) || !(GAMES.includes(game) || SIGNATURE_IDS.includes(game)))) notFound();
  return (
    <Suspense fallback={<Loading />}>
      <GamePlayer game={game} unitId={unit} />
    </Suspense>
  );
}
