"use client";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Box from "@mui/material/Box";
import { ItemFace } from "@/components/MediaImage";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import LinearProgress from "@mui/material/LinearProgress";
import Dialog from "@mui/material/Dialog";
import Snackbar from "@mui/material/Snackbar";
import { alpha, art as artTokens, colors, roles, subjectFills } from "@/lib/tokens";
import { t } from "@trailbuddies/i18n";
import { getSubject, getUnit, getReadyUnits, buddyLine, buddySays } from "@trailbuddies/content";
import { layoutTrail, smoothPathData, subjectProgress, currentUnit, newlyOpened, nodesNear, legendaryOpen, legendaryId, decorationSpots, lookInUse } from "@trailbuddies/domain";
import { useFamily, useHydrated, useLearner } from "@/lib/store";
import { childSubjects, childTrail, lessonHref } from "@/lib/trail";
import { speak } from "@/lib/speech";
import { playSound } from "@/lib/sounds";
import { readMemory, writeMemory } from "@/lib/memory";
import LearnerShell from "@/components/shell/LearnerShell";
import Buddy from "@/components/art/Buddy";
import LookArt from "@/components/rewards/LookArt";
import { LOOKS } from "@/lib/looks";
import SubjectArt, { SUBJECT_ART, artWidth } from "@/components/art/SubjectArt";
import Bubble from "@/components/Bubble";
import Loading from "@/components/Loading";
import RestScreen, { useRest } from "@/components/RestScreen";
import { useSpokenPrompt } from "@/lib/nonReader";
import { useOnline } from "@/lib/online";
import CalmError from "@/components/CalmError";

const W = 600; // virtual layout width; the trail scales to the screen
const ITEM_PREVIEW = 8;

/** Items shown on the start card: the lesson's focus items, or the whole unit for trophies. */
function lessonItems({ node, unit }) {
  if (node.kind !== "lesson") return unit.items.slice(0, ITEM_PREVIEW);
  const l = unit.lessons[node.n - 1];
  const ids = l?.focus?.length ? l.focus : l?.review || [];
  return unit.items.filter((i) => ids.includes(i.id));
}

const stoneSx = (node) => {
  const big = node.state === "next";
  const size = node.kind === "trophy" ? (big ? 96 : 84) : big ? 92 : 72;
  const base = {
    position: "absolute",
    transform: "translate(-50%, -50%)",
    width: { xs: size * 0.8, sm: size },
    height: { xs: size * 0.8, sm: size },
    borderRadius: node.kind === "trophy" ? 5.5 : "50%",
    border: `4px solid ${colors.line}`,
    bgcolor: "background.paper",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    fontFamily: "var(--font-display)",
    fontWeight: 800,
    fontSize: { xs: 20, sm: 24 },
    lineHeight: 1,
    color: "text.primary",
    cursor: "pointer",
    p: 0,
  };
  if (node.state === "done")
    Object.assign(base, { bgcolor: colors.leaf.soft, borderColor: colors.leaf.main });
  if (node.state === "next")
    Object.assign(base, {
      bgcolor: colors.leaf.deep,
      borderColor: colors.leaf.deep,
      color: roles.onAccent,
      boxShadow: `0 0 0 10px ${alpha(colors.leaf.main, 0.28)}`,
    });
  if (node.state === "locked") Object.assign(base, { opacity: 0.5 });
  if (node.state === "planned") Object.assign(base, { opacity: 0.4, borderStyle: "dashed" });
  return base;
};

/** Bronze stars mark units a placement skipped (ADP-05, ONB-09). */
const BRONZE = artTokens.metals.trophy;

/** C05 Subject trail. Units are stages, lessons are stones, each unit ends with a trophy. */
export default function Trail({ subjectId }) {
  const ready = useHydrated();
  const learner = useLearner();
  const voice = useFamily((s) => s.settings.voice);
  const goal = useFamily((s) => s.settings.goal);
  const router = useRouter();
  const nextRef = useRef(null);
  const [lesson, setLesson] = useState(null);
  const [toast, setToast] = useState("");
  // The trophy a locked stone is waiting for (MAP-03): the buddy points at it.
  const [pointAt, setPointAt] = useState(/** @type {string | null} */ (null));
  const trophyRefs = useRef(/** @type {Record<string, HTMLElement | null>} */ ({}));
  // Which units were open when this learner last saw the trail (read once at mount).
  const [memory] = useState(() => (typeof window === "undefined" ? null : readMemory()));

  const subject = getSubject(subjectId);
  // MAP-04: arriving from a signpost (?unit=…), show that unit. Read after hydration, when the
  // address is the new page's.
  const focusUnit = ready ? new URLSearchParams(window.location.search).get("unit") : null;
  // PAR-09/10: this child's plan (hidden units, skipped lessons, the grown-up's order).
  const { units, progress, skipped, start } = useMemo(() => childTrail(subjectId, learner), [subjectId, learner]);
  const review = !!learner && learner.reviewDue(subjectId).length > 0;
  const trail = useMemo(
    () => layoutTrail(units, progress, { width: W, review, start, skipped }),
    [units, progress, review, start, skipped],
  );

  // RWD-10: places beside the path for the decoration in use.
  const decorSpots = useMemo(() => decorationSpots(trail), [trail]);

  // PAR-09: a trail a grown-up hid for this child isn't reachable from an old link either.
  const hiddenHere = !!learner?.lessonPlan?.hidden?.includes(subjectId);
  useEffect(() => {
    if (ready && !learner) router.replace("/play");
    else if (hiddenHere) router.replace("/play/map");
  }, [ready, learner, router, hiddenHere]);
  // Scroll to the next stone, and again when it changes: coming back from a trophy, the
  // result can land just after the trail first renders, and the newly opened unit must be in view.
  const nextId = trail.next?.id || "";
  useEffect(() => {
    if (!ready) return;
    const focus = focusUnit && document.querySelector(`[data-banner="${CSS.escape(focusUnit)}"]`);
    if (focus) focus.scrollIntoView({ block: "center" });
    else if (nextRef.current) nextRef.current.scrollIntoView({ block: "center" });
  }, [ready, nextId, focusUnit]);

  // MAP-05: only stones near the screen are mounted, so long trails stay smooth on budget
  // tablets. `win` is the visible part of the trail in layout units (null until measured).
  const scrollRef = useRef(/** @type {HTMLElement | null} */ (null));
  const trailRef = useRef(/** @type {HTMLElement | null} */ (null));
  const [win, setWin] = useState(/** @type {{ top: number, bottom: number } | null} */ (null));
  const trailHeight = trail.height;
  useEffect(() => {
    if (!ready) return undefined;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const sc = scrollRef.current;
      const tr = trailRef.current;
      if (!sc || !tr || !tr.offsetHeight) return;
      const scale = tr.offsetHeight / trailHeight;
      const box = tr.getBoundingClientRect();
      const view = sc.getBoundingClientRect();
      const top = (Math.max(0, view.top) - box.top) / scale;
      const bottom = (Math.min(window.innerHeight, view.bottom) - box.top) / scale;
      setWin((w) => (w && Math.abs(w.top - top) < 40 && Math.abs(w.bottom - bottom) < 40 ? w : { top, bottom }));
    };
    const soon = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    soon();
    window.addEventListener("scroll", soon, true);
    window.addEventListener("resize", soon);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", soon, true);
      window.removeEventListener("resize", soon);
    };
  }, [ready, trailHeight]);
  // A locked stone points at its trophy: scroll there once it's mounted.
  useEffect(() => {
    if (pointAt) trophyRefs.current[pointAt]?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [pointAt]);

  const memKey = learner ? `${learner.id}:${subjectId}` : "";
  const openUnits = trail.nodes.filter((n) => n.kind === "banner" && n.state === "open").map((n) => n.unitId);
  const fresh = learner && memory ? newlyOpened(openUnits, memory.open[memKey] ?? null) : [];
  const freshKey = fresh.join(",");
  const openKey = openUnits.join(",");
  // Unlock moment: chime and the buddy's line, then remember what's open now.
  const celebrateUnlock = useEffectEvent(() => {
    if (freshKey) {
      playSound("unlock");
      speak(buddySays("trail.unlocked", { buddy: learner.voice }), {
        band: learner.band,
        buddy: learner.buddy,
        enabled: voice,
      });
    }
    writeMemory((m) => {
      m.open[memKey] = openKey ? openKey.split(",") : [];
    });
  });
  useEffect(() => {
    if (ready && memKey) celebrateUnlock();
  }, [ready, memKey, freshKey]);

  const online = useOnline();
  const rest = useRest(learner);
  useSpokenPrompt(ready && learner && !rest ? buddyLine("trail.start", {}, 0, learner?.voice) : "", learner?.band);
  if (!ready || !learner || !subject) return <Loading />;
  if (rest) return <RestScreen reason={rest} learner={learner} />;
  // OFF-07: a subject with nothing on this device yet needs the internet: offer the others.
  if (!online && !getReadyUnits(subjectId).length) {
    const here = childSubjects(learner).filter((s) => s.id !== subjectId && getReadyUnits(s.id).length);
    return (
      <CalmError line="calm.offline">
        <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap", justifyContent: "center", maxWidth: 560 }}>
          {here.map((s) => (
            <Button key={s.id} variant="contained" size="large" onClick={() => router.push(`/play/trail/${s.id}`)}>
              {s.place}
            </Button>
          ))}
        </Box>
      </CalmError>
    );
  }

  const sp = subjectProgress(units, learner.progress);
  const keep = [trail.next?.id, pointAt, focusUnit && `${focusUnit}-banner`].filter(Boolean);
  const near = { ...(win || { top: 0, bottom: 1600 }), margin: 600 };
  const shown = nodesNear(trail.nodes, { ...near, keep });
  const decoration = lookInUse(learner.room, "trail", learner.owned, LOOKS);
  const decor = decoration ? nodesNear(decorSpots, near) : [];
  const art = SUBJECT_ART[subjectId];
  const unit = currentUnit(units, learner.progress, start) || units[0];
  const content = getUnit(unit.id);

  const open = (node) => {
    if (node.state === "planned") return say(t("trail.planned"));
    if (node.state === "locked") {
      // MAP-04: this unit needs one from another trail first: the signpost says where.
      const need = units.find((u) => u.id === node.unitId)?.needs?.[0];
      if (need) {
        const line = t("trail.signpost", { place: getSubject(need.subjectId)?.place || need.title });
        setToast(line);
        return speak(line, { band: learner.band, buddy: learner.buddy, enabled: voice });
      }
      // Point at the trophy that opens this unit: the one at the end of the unit before.
      const i = units.findIndex((u) => u.id === node.unitId);
      const before = units[i - 1];
      if (before) {
        const tid = `${before.id}-trophy`;
        setPointAt(tid);
      }
      return say(buddySays("trail.locked", { buddy: learner.voice }));
    }
    const u = getUnit(node.unitId);
    const title =
      node.kind === "review"
        ? t("trail.review")
        : node.kind === "trophy"
          ? `${units.find((x) => x.id === node.unitId).title} trophy`
          : u?.lessons[node.n - 1]?.title || `Lesson ${node.n}`;
    const href =
      node.kind === "review"
        ? `/play/review/${subjectId}`
        : lessonHref(node.unitId, node.kind === "trophy" ? "trophy" : node.n);
    setLesson({ node, title, unit: u, href });
    speak(title, { enabled: voice });
  };
  const say = (msg) => {
    setToast(msg);
    speak(msg, { band: learner.band, buddy: learner.buddy, enabled: voice });
  };
  const goNext = () => (trail.next ? open(trail.next) : say(t("trail.allDone")));
  // ADP-05: a child can skip what they already know (offered up front the first time).
  const goPlace = () =>
    router.push(`/play/placement?learner=${encodeURIComponent(learner.id)}&subject=${subjectId}`);
  const firstVisit =
    !start &&
    getReadyUnits(subjectId).length > 1 &&
    !units.some((u) => u.lessonIds.some((id) => learner.progress[id]));

  return (
    <LearnerShell learner={learner} title={subject.place} back="/play/map" goal={goal} nav={false}>
      <Box sx={{ flex: 1, display: "flex", minHeight: 0 }}>
        <Box
          sx={{
            flex: 1,
            minWidth: 0,
            background: `linear-gradient(${subjectFills[subject.island]}, ${colors.cream})`,
            overflowY: "auto",
            px: 1,
          }}
          ref={scrollRef}
        >
          {subjectId === "shapes" && (
            <Box sx={{ maxWidth: 520, mx: "auto", mt: 2, textAlign: "center" }}>
              <Button href="/play/shape-hunt" variant="contained" size="large">
                Play Shape Hunt
              </Button>
            </Box>
          )}
          {firstVisit && (
            <Box
              sx={{
                maxWidth: 520,
                mx: "auto",
                mt: { xs: 1.5, sm: 2.5 },
                display: "flex",
                alignItems: "center",
                gap: 1.5,
                p: 1.5,
                bgcolor: "background.paper",
                border: `2px solid ${colors.line}`,
                borderRadius: 4.5,
              }}
            >
              <Box aria-hidden="true" sx={{ fontSize: 34 }}>
                🎯
              </Box>
              <Typography sx={{ flex: 1, fontWeight: 800 }}>{t("trail.knowIt")}</Typography>
              <Button variant="contained" onClick={goPlace}>
                {t("trail.showWhatYouKnow")}
              </Button>
            </Box>
          )}
          {art && (
            <SubjectArt
              id={subjectId}
              spots
              band={learner.band}
              buddy={learner.buddy}
              width={{ xs: artWidth(subjectId, 200), sm: artWidth(subjectId, 260) }}
              sx={{ mx: "auto", mt: { xs: 1.5, sm: 2.5 } }}
            />
          )}
          <Box
            ref={trailRef}
            data-stones={trail.nodes.length}
            sx={{
              position: "relative",
              width: "100%",
              maxWidth: W,
              mx: "auto",
              aspectRatio: `${W} / ${trail.height}`,
              ...(art && {
                "&::before": {
                  content: '""',
                  position: "absolute",
                  inset: 0,
                  backgroundImage: `url(${art.src})`,
                  backgroundRepeat: "repeat-y",
                  backgroundSize: "100% auto",
                  backgroundPosition: "center 40px",
                  opacity: 0.08,
                  filter: "blur(1px)",
                  pointerEvents: "none",
                },
              }),
            }}
          >
            <svg
              viewBox={`0 0 ${W} ${trail.height}`}
              width="100%"
              height="100%"
              style={{ position: "absolute", inset: 0 }}
              aria-hidden="true"
            >
              <path
                d={smoothPathData(trail.path)}
                fill="none"
                stroke={roles.surface}
                strokeWidth="26"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={smoothPathData(trail.path)}
                fill="none"
                stroke={colors.leaf.main}
                strokeWidth="6"
                strokeDasharray="2 16"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            {decor.map((s) => (
              <Box
                key={s.id}
                aria-hidden="true"
                data-decoration={decoration}
                sx={{
                  position: "absolute",
                  left: `${(s.x / W) * 100}%`,
                  top: `${(s.y / trail.height) * 100}%`,
                  width: `${(46 / W) * 100}%`,
                  aspectRatio: "1",
                  transform: "translate(-50%, -50%)",
                  pointerEvents: "none",
                }}
              >
                <LookArt id={decoration} size="100%" />
              </Box>
            ))}
            {shown.map((node) => {
              const pos = { left: `${(node.x / W) * 100}%`, top: `${(node.y / trail.height) * 100}%` };
              // ADP-07: a finished unit's banner offers a Legendary replay.
              const unitHere = node.kind === "banner" ? units.find((u) => u.id === node.unitId) : null;
              const legend = !!unitHere && node.state === "open" && legendaryOpen(unitHere, progress);
              const legendStars = legend ? progress[legendaryId(node.unitId)] || 0 : 0;
              const tall = (node.needs && node.state === "locked") || legend;
              if (node.kind === "banner")
                return (
                  <Box
                    key={node.id}
                    data-banner={node.unitId}
                    className={[fresh.includes(node.unitId) ? "unlock-in" : "", focusUnit === node.unitId ? "glow" : ""].join(" ").trim() || undefined}
                    sx={{
                      position: "absolute",
                      ...pos,
                      // With a signpost the banner is taller: it grows upwards, clear of the first stone.
                      transform: tall ? "translate(-50%, -78%)" : "translate(-50%, -50%)",
                      bgcolor: "background.paper",
                      border: `3px solid ${colors.line}`,
                      borderRadius: 4,
                      px: 1.75,
                      py: 0.75,
                      fontFamily: "var(--font-display)",
                      fontWeight: 800,
                      fontSize: { xs: 14, sm: 17 },
                      whiteSpace: "nowrap",
                      opacity: node.state === "open" || node.needs ? 1 : 0.6,
                      textAlign: "center",
                    }}
                  >
                    {node.title}
                    {node.state === "planned" ? " · soon" : node.state === "locked" ? " · locked" : ""}
                    {node.state === "locked" &&
                      node.needs?.slice(0, 1).map((need) => (
                        <Button
                          key={need.unitId}
                          component={Link}
                          href={`/play/trail/${need.subjectId}?unit=${encodeURIComponent(need.unitId)}`}
                          data-signpost={need.unitId}
                          size="small"
                          variant="contained"
                          color="secondary"
                          aria-label={`${t("trail.signpost", { place: getSubject(need.subjectId)?.place || need.title })} ${need.title}`}
                          sx={{ display: "flex", mt: 0.5, mx: "auto", borderRadius: 3, fontWeight: 800, fontSize: { xs: 13, sm: 15 }, whiteSpace: "nowrap", pointerEvents: "auto" }}
                        >
                          🪧 {t("trail.signpost", { place: getSubject(need.subjectId)?.place || need.title })}
                        </Button>
                      ))}
                    {legend && (
                      <Button
                        component={Link}
                        href={lessonHref(node.unitId, "legendary")}
                        data-legendary={node.unitId}
                        size="small"
                        variant="contained"
                        aria-label={`${t("legendary.play", { title: node.title })}${legendStars ? `. ${t("legendary.best", { stars: legendStars })}` : ""}`}
                        sx={{
                          display: "flex",
                          mt: 0.5,
                          mx: "auto",
                          borderRadius: 3,
                          fontWeight: 800,
                          fontSize: { xs: 13, sm: 15 },
                          whiteSpace: "nowrap",
                          pointerEvents: "auto",
                          bgcolor: colors.berry.main,
                          "&:hover": { bgcolor: colors.berry.deep },
                        }}
                      >
                        👑 {t("legendary.button")}
                        {legendStars ? ` ${"★".repeat(legendStars)}` : ""}
                      </Button>
                    )}
                  </Box>
                );
              const label =
                node.kind === "trophy"
                  ? "Trophy"
                  : node.kind === "review"
                    ? t("trail.review")
                    : `Lesson ${node.n}`;
              return (
                <Box
                  key={node.id}
                  component="button"
                  type="button"
                  ref={(el) => {
                    if (node.state === "next") nextRef.current = el;
                    if (node.kind === "trophy") trophyRefs.current[node.id] = el;
                  }}
                  onClick={() => open(node)}
                  className={
                    [fresh.includes(node.unitId) ? "unlock-in" : "", pointAt === node.id ? "glow" : ""].join(
                      " ",
                    ) || undefined
                  }
                  data-unit={node.unitId}
                  aria-label={`${label}${node.skipped ? `, ${t("trail.skipped")}` : node.bronze ? ", skipped, bronze star" : node.stars ? `, ${node.stars} stars` : ""}${node.state === "locked" ? ", locked" : node.state === "planned" ? ", coming soon" : ""}`}
                  sx={{
                    ...stoneSx(node),
                    ...pos,
                    ...(fresh.includes(node.unitId) ? { animationDelay: `${0.15 * (node.n || 7)}s` } : {}),
                  }}
                >
                  {node.kind === "trophy" ? "🏆" : node.kind === "review" ? "🔁" : node.n}
                  {node.stars ? (
                    <Box
                      component="small"
                      sx={{ fontSize: 11, color: node.bronze ? BRONZE : colors.sun.deep }}
                    >
                      {"★".repeat(node.stars)}
                    </Box>
                  ) : node.skipped ? (
                    <Box component="small" data-skipped sx={{ fontSize: 11, color: "text.secondary", fontWeight: 700 }}>
                      {t("trail.skippedShort")}
                    </Box>
                  ) : node.state === "next" ? (
                    <Box component="small" sx={{ fontSize: 11, color: colors.sun.main }}>
                      Start
                    </Box>
                  ) : null}
                </Box>
              );
            })}
          </Box>
        </Box>

        {/* tablet + web side panel */}
        <Box
          component="aside"
          sx={{
            display: { xs: "none", sm: "flex" },
            position: "sticky",
            top: 74, // LearnerShell header height on tablet and web
            alignSelf: "flex-start",
            height: "calc(100dvh - 74px)",
            overflowY: "auto",
            width: { sm: 280, lg: 310 },
            flex: "none",
            flexDirection: "column",
            gap: 1.5,
            p: 2.5,
            bgcolor: "background.paper",
            borderLeft: `2px solid ${colors.line}`,
          }}
        >
          <Typography sx={{ fontWeight: 800, color: "text.secondary" }}>
            {t("trail.lessons", { done: sp.done, total: sp.total })}
          </Typography>
          <LinearProgress
            variant="determinate"
            value={sp.pct * 100}
            sx={{ height: 10, borderRadius: 5, bgcolor: colors.sand }}
          />
          <Typography variant="h5" component="h2">
            {unit.title}
          </Typography>
          {content && (
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
              {content.items.slice(0, ITEM_PREVIEW).map((it) => (
                <Box
                  key={it.id}
                  title={it.say || it.label}
                  sx={{
                    width: 52,
                    height: 52,
                    borderRadius: 3.5,
                    bgcolor: colors.sand,
                    display: "grid",
                    placeItems: "center",
                    fontSize: 28,
                  }}
                >
                  <ItemFace it={it} fallback />
                </Box>
              ))}
            </Box>
          )}
          <Button variant="contained" onClick={goNext}>
            {t("trail.next")}
          </Button>
          <Button variant="outlined" sx={{ borderWidth: 2 }} onClick={goPlace}>
            {t("trail.showWhatYouKnow")}
          </Button>
          <Box sx={{ flex: 1 }} />
          <Box sx={{ display: "flex", alignItems: "flex-end", gap: 1 }}>
            <Buddy id={learner.buddy} outfit={learner.outfit} size={80} mood={pointAt ? "point" : "happy"} />
            <Bubble small>{buddyLine("trail.start", {}, 0, learner?.voice)}</Bubble>
          </Box>
        </Box>
      </Box>

      {/* phone bottom bar */}
      <Box
        sx={{
          display: { xs: "flex", sm: "none" },
          flexDirection: "column",
          gap: 1,
          position: "sticky",
          bottom: 0,
          bgcolor: "background.paper",
          borderTop: `2px solid ${colors.line}`,
          px: 1.75,
          pt: 1.25,
          pb: "calc(env(safe-area-inset-bottom, 0px) + 14px)",
        }}
      >
        <Box sx={{ display: "flex", justifyContent: "space-between" }}>
          <Typography sx={{ fontFamily: "var(--font-display)", fontWeight: 800 }}>{unit.title}</Typography>
          <Typography sx={{ color: "text.secondary" }}>
            {sp.done} of {sp.total}
          </Typography>
        </Box>
        <LinearProgress
          variant="determinate"
          value={sp.pct * 100}
          sx={{ height: 8, borderRadius: 4, bgcolor: colors.sand }}
        />
        <Button variant="contained" onClick={goNext}>
          {t("trail.next")}
        </Button>
      </Box>

      <Dialog
        open={!!lesson}
        onClose={() => setLesson(null)}
        slotProps={{
          paper: {
            sx: {
              borderRadius: 5.5,
              p: 2.5,
              maxWidth: 460,
              textAlign: "center",
              alignItems: "center",
              gap: 1.5,
            },
          },
        }}
      >
        {lesson && (
          <>
            <Buddy id={learner.buddy} outfit={learner.outfit} size={100} mood="cheer" />
            <Typography variant="h5" component="h2">
              {lesson.title}
            </Typography>
            {lesson.unit && (
              <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", justifyContent: "center" }}>
                {lessonItems(lesson).map((it) => (
                  <Box
                    key={it.id}
                    sx={{
                      width: 56,
                      height: 56,
                      borderRadius: 3.5,
                      bgcolor: colors.sand,
                      display: "grid",
                      placeItems: "center",
                      fontSize: 30,
                    }}
                  >
                    <ItemFace it={it} />
                  </Box>
                ))}
              </Box>
            )}
            <Typography sx={{ color: "text.secondary" }}>
              {lesson.node.kind === "review"
                ? t("trail.reviewSub")
                : lesson.node.kind === "trophy"
                  ? t("trail.trophySub")
                  : t("trail.level", { level: learner.levelFor(subjectId) })}
            </Typography>
            <Box sx={{ display: "flex", gap: 1.5 }}>
              <Button variant="outlined" sx={{ borderWidth: 2 }} onClick={() => setLesson(null)}>
                {t("common.notNow")}
              </Button>
              <Button variant="contained" onClick={() => router.push(lesson.href)} autoFocus>
                {t("trail.start")}
              </Button>
            </Box>
          </>
        )}
      </Dialog>
      <Snackbar
        open={!!toast}
        autoHideDuration={2600}
        onClose={() => setToast("")}
        message={toast}
        anchorOrigin={{ vertical: "top", horizontal: "center" }}
      />
    </LearnerShell>
  );
}
